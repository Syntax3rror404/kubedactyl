package controller

import (
	"context"
	"errors"
	"testing"
	"time"

	corev1 "k8s.io/api/core/v1"
	apierrors "k8s.io/apimachinery/pkg/api/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"sigs.k8s.io/controller-runtime/pkg/client"

	"app/api/v1alpha1"
	"app/internal/gameserver"
	"app/internal/serverctl"
	"app/internal/testutil"
)

// A new migration must never take over the copy of an earlier one that was cancelled or failed.
func TestRemoveOldCopy(t *testing.T) {
	started := time.Now().Truncate(time.Second)
	gs := &v1alpha1.GameServer{ObjectMeta: metav1.ObjectMeta{Name: "mc", Namespace: "kubedactyl-user-alice"}}
	m := &v1alpha1.StorageMigration{StartedAt: metav1.NewTime(started.Add(500 * time.Millisecond))}
	meta := func(age time.Duration) metav1.ObjectMeta {
		return metav1.ObjectMeta{
			Name: gameserver.MigrateName(gs.Name), Namespace: gs.Namespace,
			CreationTimestamp: metav1.NewTime(started.Add(-age)),
		}
	}
	pod := func(age time.Duration) client.Object { return &corev1.Pod{ObjectMeta: meta(age)} }
	pvc := func(age time.Duration) client.Object { return &corev1.PersistentVolumeClaim{ObjectMeta: meta(age)} }
	for _, tc := range []struct {
		name      string
		objects   []client.Object
		wantClean bool
		removed   client.Object
	}{
		{"nothing left", nil, true, nil},
		{"own claim of this migration", []client.Object{pvc(0)}, true, nil},
		{"own pod and claim", []client.Object{pod(0), pvc(0)}, true, nil},
		{"pod of a cancelled migration", []client.Object{pod(time.Minute), pvc(time.Minute)}, false, &corev1.Pod{}},
		{"claim of a failed migration", []client.Object{pvc(time.Minute)}, false, &corev1.PersistentVolumeClaim{}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			c := testutil.Builder(t).WithObjects(tc.objects...).Build()
			r := &Reconciler{Client: c, Reader: c}
			clean, err := r.removeOldCopy(context.Background(), gs, m)
			if err != nil || clean != tc.wantClean {
				t.Fatalf("clean = %v, %v; want %v", clean, err, tc.wantClean)
			}
			if tc.removed == nil {
				return
			}
			key := client.ObjectKey{Namespace: gs.Namespace, Name: gameserver.MigrateName(gs.Name)}
			if err := c.Get(context.Background(), key, tc.removed); !apierrors.IsNotFound(err) {
				t.Errorf("old %T is still there", tc.removed)
			}
		})
	}
}

func switchFixture(t *testing.T) (*Reconciler, *serverctl.Ops, *v1alpha1.GameServer) {
	t.Helper()
	gs := testServer()
	gs.Spec.StorageClass, gs.Status.StorageClass = "fast", "slow"
	gs.Status.Migration = &v1alpha1.StorageMigration{From: "slow", To: "fast", Step: v1alpha1.MigrationCopying}
	objects := []client.Object{gs}
	for name, pv := range map[string]string{
		gameserver.PVCName(gs.Name):     "old",
		gameserver.MigrateName(gs.Name): "new",
	} {
		objects = append(objects, &corev1.PersistentVolumeClaim{
			ObjectMeta: metav1.ObjectMeta{Name: name, Namespace: gs.Namespace},
			Spec:       corev1.PersistentVolumeClaimSpec{VolumeName: pv},
			Status:     corev1.PersistentVolumeClaimStatus{Phase: corev1.ClaimBound},
		}, &corev1.PersistentVolume{
			ObjectMeta: metav1.ObjectMeta{Name: pv},
			Spec: corev1.PersistentVolumeSpec{
				PersistentVolumeReclaimPolicy: corev1.PersistentVolumeReclaimDelete,
			},
		})
	}
	r, c := testReconciler(t, nil, objects...)
	if err := c.Get(t.Context(), client.ObjectKeyFromObject(gs), gs); err != nil {
		t.Fatal(err)
	}
	return r, &serverctl.Ops{Client: c, Trigger: func(string, string) {}}, gs
}

func TestCancelWinsBeforeSwitch(t *testing.T) {
	ctx := t.Context()
	r, ops, gs := switchFixture(t)
	cancel := gs.DeepCopy()
	if _, err := r.startSwitch(ctx, gs, gs.Status.Migration); err != nil {
		t.Fatal(err)
	}
	before := cancel.Status.DeepCopy()
	if err := ops.CancelMigration(ctx, cancel); err != nil {
		t.Fatal(err)
	}
	if err := r.saveStatus(ctx, gs, before); !apierrors.IsConflict(err) {
		t.Fatalf("switch after cancel: %v", err)
	}
	current := &v1alpha1.GameServer{}
	if err := r.Get(ctx, client.ObjectKeyFromObject(gs), current); err != nil {
		t.Fatal(err)
	}
	if current.Spec.StorageClass != "slow" || current.Annotations[gameserver.AnnotationMovedVolume] != "" ||
		current.Status.Migration.Step != v1alpha1.MigrationCopying {
		t.Fatalf("cancelled switch changed server: %+v", current)
	}
	for _, name := range []string{"old", "new"} {
		pv := &corev1.PersistentVolume{}
		if err := r.Get(ctx, client.ObjectKey{Name: name}, pv); err != nil {
			t.Fatal(err)
		}
		if pv.Spec.PersistentVolumeReclaimPolicy != corev1.PersistentVolumeReclaimDelete {
			t.Errorf("cancelled switch retained %s", name)
		}
	}
}

func TestSwitchWinsBeforeCancel(t *testing.T) {
	ctx := t.Context()
	r, ops, gs := switchFixture(t)
	stale := gs.DeepCopy()
	if _, err := r.startSwitch(ctx, gs, gs.Status.Migration); err != nil {
		t.Fatal(err)
	}
	if err := r.saveStatus(ctx, gs, &stale.Status); err != nil {
		t.Fatal(err)
	}
	if err := ops.CancelMigration(ctx, stale); !apierrors.IsConflict(err) {
		t.Fatalf("stale cancel: %v", err)
	}
	if _, err := r.switchVolume(ctx, gs, gs.Status.Migration); err != nil {
		t.Fatal(err)
	}
	if err := r.ensurePVC(ctx, gs); err != nil {
		t.Fatal(err)
	}
	if err := ops.CancelMigration(ctx, gs); !errors.Is(err, serverctl.ErrSwitching) {
		t.Fatalf("late cancel: %v", err)
	}
	if gs.Status.StorageClass != "fast" || !errors.Is(serverctl.Locked(gs), serverctl.ErrMigrating) {
		t.Fatal("server unlocked before replacement was bound")
	}
	if _, busy, err := r.reconcileMigration(ctx, gs); err != nil || !busy {
		t.Fatalf("waiting for binding: busy=%v err=%v", busy, err)
	}
	data := &corev1.PersistentVolumeClaim{}
	if err := r.getChild(ctx, gs, gameserver.PVCName(gs.Name), data); err != nil {
		t.Fatal(err)
	}
	if data.Spec.VolumeName != "new" {
		t.Fatalf("claim points to %q", data.Spec.VolumeName)
	}
	data.Status.Phase = corev1.ClaimBound
	if err := r.Status().Update(ctx, data); err != nil {
		t.Fatal(err)
	}
	if _, busy, err := r.reconcileMigration(ctx, gs); err != nil || busy || serverctl.Locked(gs) != nil {
		t.Fatalf("binding should finish migration: busy=%v err=%v", busy, err)
	}
}

func TestLostMigrationTargetKeepsDataClaim(t *testing.T) {
	ctx := t.Context()
	r, _, gs := switchFixture(t)
	if _, err := r.startSwitch(ctx, gs, gs.Status.Migration); err != nil {
		t.Fatal(err)
	}
	if err := r.Delete(ctx, &corev1.PersistentVolume{ObjectMeta: metav1.ObjectMeta{Name: "new"}}); err != nil {
		t.Fatal(err)
	}
	if _, err := r.switchVolume(ctx, gs, gs.Status.Migration); !apierrors.IsNotFound(err) {
		t.Fatalf("switch without target: %v", err)
	}
	data := &corev1.PersistentVolumeClaim{}
	if err := r.getChild(ctx, gs, gameserver.PVCName(gs.Name), data); err != nil {
		t.Fatal(err)
	}
	if data.Spec.VolumeName != "old" || gs.Annotations[gameserver.AnnotationMovedVolume] != "" {
		t.Fatal("data claim redirected without a target")
	}
}
