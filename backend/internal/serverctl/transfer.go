package serverctl

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"maps"
	"strconv"
	"strings"
	"time"

	corev1 "k8s.io/api/core/v1"
	apierrors "k8s.io/apimachinery/pkg/api/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/util/wait"
	"sigs.k8s.io/controller-runtime/pkg/client"

	"app/api/v1alpha1"
	"app/base/kube"
	"app/internal/gameserver"
	"app/internal/tenancy"
)

// How long a transfer waits for the old server object, its claim and its service to go.
var (
	transferPoll = 500 * time.Millisecond
	transferWait = 2 * time.Minute
)

// Transfer moves a stopped server to the namespace of another user and returns the new server
// object. The data volume and the address move with it:
//  1. Retain: the volume survives its claim.
//  2. Remove: the old server object goes (its finalizer keeps the volume) with its claim and service.
//  3. Reserve: the volume is bound to the claim of the same name in the new namespace.
//  4. Create: the server is created there with the same spec, its address fixed to the current one.
func (o *Ops) Transfer(
	ctx context.Context, gs *v1alpha1.GameServer, owner, namespace string,
) (*v1alpha1.GameServer, error) {
	if err := o.CheckTransfer(gs, namespace); err != nil {
		return nil, err
	}
	// 1. Retain
	pv, err := o.retainVolume(ctx, gs)
	if err != nil {
		return nil, err
	}
	moved := transferred(gs, owner, namespace, pv)
	// 2. Remove
	if err := o.removeKeepingVolume(ctx, gs); err != nil {
		return nil, fmt.Errorf("volume %s is kept, removing the old server failed: %w", pv, err)
	}
	// 3. Reserve: the controller creates the claim of the moved server.
	err = kube.ReserveVolume(ctx, o.Reader, o.Client, pv, moved.Namespace, gameserver.PVCName(moved.Name))
	if err != nil {
		return nil, fmt.Errorf("volume %s is kept, binding it failed: %w", pv, err)
	}
	// 4. Create
	if err := o.Client.Create(ctx, moved); err != nil {
		return nil, fmt.Errorf("volume %s is kept, creating the server failed: %w", pv, err)
	}
	o.Trigger(moved.Namespace, moved.Name)
	return moved, nil
}

// CheckTransfer returns why the server cannot move to the namespace now, nil when it can.
func (o *Ops) CheckTransfer(gs *v1alpha1.GameServer, namespace string) error {
	if gs.Namespace == namespace {
		return ErrSameOwner
	}
	if err := Stopped(gs); err != nil {
		return err
	}
	// A migration that has not finished still uses a second claim and volume of the server.
	if m := gs.Status.Migration; gameserver.Migrating(gs) || (m != nil && m.Step != v1alpha1.MigrationFailed) {
		return ErrMigrating
	}
	if o.filesBusy(gs) {
		return ErrFilesBusy
	}
	return nil
}

// retainVolume returns the server's persistent volume after making sure it survives its claim.
func (o *Ops) retainVolume(ctx context.Context, gs *v1alpha1.GameServer) (string, error) {
	pv, err := kube.BoundVolume(ctx, o.Reader, gs.Namespace, gameserver.PVCName(gs.Name))
	if apierrors.IsNotFound(err) || errors.Is(err, kube.ErrNotBound) {
		return "", ErrNoVolume
	}
	if err != nil {
		return "", err
	}
	return pv, kube.SetReclaimPolicy(ctx, o.Reader, o.Client, pv, corev1.PersistentVolumeReclaimRetain)
}

// transferred is the server object for the new owner: same name and spec, the load balancer
// address fixed to the current one, and annotations that bind the moved volume and skip the
// installation.
func transferred(gs *v1alpha1.GameServer, owner, namespace, volume string) *v1alpha1.GameServer {
	moved := &v1alpha1.GameServer{
		ObjectMeta: metav1.ObjectMeta{
			Name: gs.Name, Namespace: namespace,
			Labels: maps.Clone(gs.Labels),
			Annotations: map[string]string{
				gameserver.AnnotationMovedVolume:       volume,
				gameserver.AnnotationInstalledRevision: strconv.FormatInt(gs.Status.InstalledRevision, 10),
			},
		},
		Spec: *gs.Spec.DeepCopy(),
	}
	// Shares name subusers of the old owner.
	moved.Spec.SharedWith = nil
	metav1.SetMetaDataLabel(&moved.ObjectMeta, tenancy.LabelOwner, owner)
	if moved.Spec.LoadBalancerIP == "" && !gameserver.ClusterOnly(gs) {
		// All addresses: fixing only one would cost the server its IPv6 address.
		moved.Spec.LoadBalancerIP = cmp.Or(strings.Join(gs.Status.Addresses, ","), gs.Status.Address)
	}
	return moved
}

// removeKeepingVolume deletes the old server object without its volume and waits until the
// server, its claim and its service are gone (the name is reused in the new namespace).
func (o *Ops) removeKeepingVolume(ctx context.Context, gs *v1alpha1.GameServer) error {
	patch := client.MergeFrom(gs.DeepCopy())
	metav1.SetMetaDataAnnotation(&gs.ObjectMeta, gameserver.AnnotationKeepVolume, "true")
	if err := o.Client.Patch(ctx, gs, patch); err != nil {
		return err
	}
	if err := o.Client.Delete(ctx, gs); client.IgnoreNotFound(err) != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(ctx, transferWait)
	defer cancel()
	for _, old := range []struct {
		what string
		obj  client.Object
		key  client.ObjectKey
	}{
		{"server", &v1alpha1.GameServer{}, client.ObjectKeyFromObject(gs)},
		{
			"data volume", &corev1.PersistentVolumeClaim{},
			client.ObjectKey{Namespace: gs.Namespace, Name: gameserver.PVCName(gs.Name)},
		},
		{"service", &corev1.Service{}, client.ObjectKeyFromObject(gs)},
	} {
		if err := o.waitGone(ctx, old.key, old.obj); err != nil {
			return fmt.Errorf("the old %s of %s: %w", old.what, gs.Name, err)
		}
	}
	return nil
}

// waitGone polls until the object does not exist any more, at most until the context ends.
func (o *Ops) waitGone(ctx context.Context, key client.ObjectKey, obj client.Object) error {
	err := wait.PollUntilContextCancel(ctx, transferPoll, true, func(ctx context.Context) (bool, error) {
		err := o.Reader.Get(ctx, key, obj)
		return apierrors.IsNotFound(err), client.IgnoreNotFound(err)
	})
	if wait.Interrupted(err) {
		return errors.New("was not removed in time")
	}
	return err
}
