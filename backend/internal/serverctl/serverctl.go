// Package serverctl performs the actions on game servers: power, console commands, reinstall,
// suspend, transfer and storage migration. The REST API, the console websocket and the schedule
// runner share it.
package serverctl

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"sigs.k8s.io/controller-runtime/pkg/client"

	"app/api/v1alpha1"
	"app/base/kube"
	"app/internal/console"
	"app/internal/files"
	"app/internal/gameserver"
)

// Errors of the actions on game servers.
var (
	// Power actions and commands.
	ErrOffline   = errors.New("server is not running")
	ErrSuspended = errors.New("this server is suspended by an administrator")
	ErrRemoving  = errors.New("this server is being removed")
	ErrRunning   = errors.New("stop the server first")
	// Transfers and storage migrations.
	ErrSameOwner = errors.New("the server already belongs to this user")
	ErrFilesBusy = errors.New("a backup, restore, download or archive job is running, wait until it has finished")
	ErrNoVolume  = errors.New("the server has no bound data volume yet")
	// Storage migrations.
	ErrMigrating        = errors.New("the server files are moving to another storage class")
	ErrSameStorageClass = errors.New("the server already uses this storage class")
	ErrInstalling       = errors.New("wait until the installation has finished")
	ErrNotMigrating     = errors.New("no storage migration is running")
	ErrSwitching        = errors.New("the files are copied already, the migration finishes in a moment")
)

// busyJobs are the file jobs that read or write the whole volume: a transfer or a storage
// migration waits until they have finished.
var busyJobs = []string{files.JobPull, files.JobBackup, files.JobRestore, files.JobCompress, files.JobDecompress}

// Signals are the power actions.
var Signals = []string{"start", "stop", "restart", "kill"}

// Ops performs the actions on game servers.
type Ops struct {
	Client client.Client
	// Reader reads uncached (transfers wait for objects to be gone).
	Reader client.Reader
	Kube   *kube.Client
	Hub    *console.Hub
	// Namespace is the panel namespace, which holds the eggs.
	Namespace string
	// Files reports running restores (a server must not start while its files are replaced).
	Files *files.Service
	// Trigger asks the controller to reconcile a changed server at once.
	Trigger func(namespace, server string)
}

// save applies change to the server, stores it and asks the controller for an immediate reconcile.
func (o *Ops) save(ctx context.Context, gs *v1alpha1.GameServer, change func()) error {
	patch := client.MergeFrom(gs.DeepCopy())
	change()
	if err := o.Client.Patch(ctx, gs, patch); err != nil {
		return err
	}
	o.Trigger(gs.Namespace, gs.Name)
	return nil
}

// Power applies start, stop, restart or kill. A kill deletes the pod before the controller is triggered, so it
// does not start a graceful stop.
func (o *Ops) Power(ctx context.Context, gs *v1alpha1.GameServer, signal string) error {
	if signal == "start" || signal == "restart" {
		if gs.Spec.Suspended {
			return ErrSuspended
		}
		if gameserver.Migrating(gs) {
			return ErrMigrating
		}
		if o.Files != nil && o.Files.Busy(files.RefOf(gs), files.JobRestore) {
			return files.ErrRestoring
		}
	}
	patch := client.MergeFrom(gs.DeepCopy())
	switch signal {
	case "start":
		gs.Spec.State = v1alpha1.PowerRunning
	case "stop":
		gs.Spec.State = v1alpha1.PowerStopped
	case "restart":
		if gs.Status.PodUID != "" {
			metav1.SetMetaDataAnnotation(
				&gs.ObjectMeta, gameserver.AnnotationRestart, time.Now().UTC().Format(time.RFC3339),
			)
		}
		gs.Spec.State = v1alpha1.PowerRunning
	case "kill":
		gs.Spec.State = v1alpha1.PowerStopped
		delete(gs.Annotations, gameserver.AnnotationRestart)
	default:
		return fmt.Errorf("unknown power signal %q", signal)
	}
	if err := o.Client.Patch(ctx, gs, patch); err != nil {
		return err
	}
	if signal == "kill" {
		o.Hub.Daemon(gs.Name, "Server marked as stopping...")
		pod := &corev1.Pod{
			ObjectMeta: metav1.ObjectMeta{Name: gameserver.GamePodName(gs.Name), Namespace: gs.Namespace},
		}
		if err := o.Client.Delete(ctx, pod, client.GracePeriodSeconds(0)); client.IgnoreNotFound(err) != nil {
			return err
		}
	}
	o.Trigger(gs.Namespace, gs.Name)
	return nil
}

// Command writes a command to the server console. Sending the egg stop command is
// treated as a stop request.
func (o *Ops) Command(ctx context.Context, gs *v1alpha1.GameServer, command string) error {
	if gs.Spec.Suspended {
		return ErrSuspended
	}
	if gs.Status.PodUID == "" ||
		(gs.Status.Phase != v1alpha1.PhaseRunning && gs.Status.Phase != v1alpha1.PhaseStarting) {
		return ErrOffline
	}
	command = strings.TrimRight(command, "\r\n")
	// Eggs live in the panel namespace, not in the namespace of the server.
	e := &v1alpha1.Egg{}
	if err := o.Client.Get(ctx, client.ObjectKey{Namespace: o.Namespace, Name: gs.Spec.EggRef}, e); err == nil &&
		e.Spec.Stop != "" && !strings.HasPrefix(e.Spec.Stop, "^") && command == e.Spec.Stop {
		if err := o.save(ctx, gs, func() {
			gs.Spec.State = v1alpha1.PowerStopped
			metav1.SetMetaDataAnnotation(&gs.ObjectMeta, gameserver.AnnotationStopSent, gs.Status.PodUID)
		}); err != nil {
			return err
		}
	}
	return o.Kube.AttachWrite(
		ctx, gs.Namespace, gameserver.GamePodName(gs.Name), gameserver.ContainerName, []byte(command+"\n"),
	)
}

// Reinstall stops the server and runs the egg's install script again (new install revision).
func (o *Ops) Reinstall(ctx context.Context, gs *v1alpha1.GameServer) error {
	return o.save(ctx, gs, func() {
		gs.Spec.InstallRevision = max(gs.Spec.InstallRevision, gs.Status.InstalledRevision) + 1
		gs.Spec.State = v1alpha1.PowerStopped
	})
}

// Suspend stops and locks a server for its owner (suspended=true) or unlocks it.
func (o *Ops) Suspend(ctx context.Context, gs *v1alpha1.GameServer, suspended bool) error {
	msg := "Server unsuspended."
	if err := o.save(ctx, gs, func() {
		gs.Spec.Suspended = suspended
		if suspended {
			gs.Spec.State = v1alpha1.PowerStopped
			msg = "Server suspended by an administrator."
		}
	}); err != nil {
		return err
	}
	o.Hub.Daemon(gs.Name, msg)
	return nil
}

// Locked returns why nothing may run on the server now (ErrRemoving, ErrMigrating, ErrSuspended),
// nil when it is not locked.
func Locked(gs *v1alpha1.GameServer) error {
	switch {
	case gs.DeletionTimestamp != nil:
		return ErrRemoving
	case gameserver.Migrating(gs):
		return ErrMigrating
	case gs.Spec.Suspended:
		return ErrSuspended
	}
	return nil
}

// filesBusy reports whether a file job of busyJobs runs for the server.
func (o *Ops) filesBusy(gs *v1alpha1.GameServer) bool {
	return o.Files != nil && o.Files.Busy(files.RefOf(gs), busyJobs...)
}

// Stopped fails with ErrRunning unless the server is stopped and not installing, e.g. before
// its files are replaced by a backup.
func Stopped(gs *v1alpha1.GameServer) error {
	if gs.Status.PodUID != "" || gs.Spec.State == v1alpha1.PowerRunning || gs.Status.Phase == v1alpha1.PhaseInstalling {
		return ErrRunning
	}
	return nil
}
