package settings

import (
	"context"
	"errors"
	"slices"
	"testing"

	"app/api/v1alpha1"
	"app/base/validation"
)

// secretApp keeps one secret, "token", which must not be "bad".
type secretApp struct{}

func (secretApp) Defaults(*v1alpha1.PanelSettingsSpec) {}
func (secretApp) Validate(_ context.Context, s v1alpha1.PanelSettingsSpec) (v1alpha1.PanelSettingsSpec, error) {
	return s, nil
}
func (secretApp) Apply(v1alpha1.PanelSettingsSpec)                                 {}
func (secretApp) ForUsers(v1alpha1.PanelSettingsSpec, *v1alpha1.PanelSettingsSpec) {}

func (secretApp) CheckSecret(name, value string) error {
	if name != "token" || value == "bad" {
		return errors.New("not a token")
	}
	return nil
}

func TestAppSecrets(t *testing.T) {
	ctx := t.Context()
	c := newClient(t)
	s := &Store{Client: c, Reader: c, Namespace: namespace, App: secretApp{}}
	err := s.CheckSecrets(map[string]string{"token": "bad", "other": "x", "gone": ""})
	errs, _ := err.(validation.Errors)
	if len(errs) != 2 || errs["secrets.token"] == "" || errs["secrets.other"] == "" {
		t.Fatalf("check: %v", err)
	}
	if err := s.UpdateSecrets(ctx, map[string]string{"token": " t1 "}); err != nil {
		t.Fatal(err)
	}
	if got, err := s.Secrets(ctx); err != nil || got["token"] != "t1" {
		t.Fatalf("stored %v %v", got, err)
	}
	// Left out keeps it, "" removes it.
	if err := s.UpdateSecrets(ctx, map[string]string{}); err != nil {
		t.Fatal(err)
	}
	if set, _ := s.SecretsSet(ctx); !slices.Equal(set, []string{"token"}) {
		t.Fatalf("kept %v", set)
	}
	// An app without secrets does not even read them: its role has no access.
	plain := &Store{Client: c, Reader: c, Namespace: namespace}
	if set, err := plain.SecretsSet(ctx); err != nil || len(set) != 0 {
		t.Errorf("an app without secrets read %v %v", set, err)
	}
	if err := s.UpdateSecrets(ctx, map[string]string{"token": ""}); err != nil {
		t.Fatal(err)
	}
	if set, _ := s.SecretsSet(ctx); len(set) != 0 {
		t.Fatalf("removed %v", set)
	}
	if err := plain.CheckSecrets(map[string]string{"token": "t"}); err == nil {
		t.Error("an app without secrets took one")
	}
}
