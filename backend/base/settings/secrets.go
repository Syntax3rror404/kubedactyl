package settings

import (
	"context"
	"errors"
	"maps"
	"slices"
	"strings"

	corev1 "k8s.io/api/core/v1"
	apierrors "k8s.io/apimachinery/pkg/api/errors"
	"sigs.k8s.io/controller-runtime/pkg/client"

	"app/app"
	"app/base/kube"
	"app/base/validation"
)

// AppSecret is the Secret that keeps the app's write-only settings (passwords, tokens), one key per name.
const AppSecret = app.ID + "-settings"

// AppSecrets is implemented by an App with write-only settings: they are kept in AppSecret, never sent back, only
// whether they are set.
type AppSecrets interface {
	// CheckSecret checks a value before it is stored; a name the app does not know is an error.
	CheckSecret(name, value string) error
}

var errNoSecrets = errors.New("this panel keeps no secrets in its settings")

// CheckSecrets checks the app's secrets of a save before anything is stored; "" (remove) is always fine.
func (s *Store) CheckSecrets(values map[string]string) error {
	if len(values) == 0 {
		return nil
	}
	check, ok := s.App.(AppSecrets)
	if !ok {
		return validation.Field("secrets", errNoSecrets)
	}
	errs := validation.Errors{}
	for name, value := range values {
		if value = strings.TrimSpace(value); value != "" {
			if err := check.CheckSecret(name, value); err != nil {
				errs["secrets."+name] = err.Error()
			}
		}
	}
	return errs.OrNil()
}

// UpdateSecrets stores the app's secrets named in values ("" removes one); those left out keep theirs. Check them
// with CheckSecrets first.
func (s *Store) UpdateSecrets(ctx context.Context, values map[string]string) error {
	if len(values) == 0 {
		return nil
	}
	return s.writeSecret(ctx, AppSecret, values)
}

// Secrets returns the app's stored secrets by name. Like Current, it keeps them in memory until they change. For an
// app without secrets nothing is read: its role does not allow it.
func (s *Store) Secrets(ctx context.Context) (map[string]string, error) {
	if _, ok := s.App.(AppSecrets); !ok {
		return nil, nil
	}
	return s.secrets.get(ctx, func(ctx context.Context) (map[string]string, error) {
		return s.readSecret(ctx, AppSecret)
	})
}

// readSecret returns the values of a Secret of the settings, none when it does not exist.
func (s *Store) readSecret(ctx context.Context, name string) (map[string]string, error) {
	secret := &corev1.Secret{}
	err := s.Reader.Get(ctx, client.ObjectKey{Namespace: s.Namespace, Name: name}, secret)
	if err != nil && !apierrors.IsNotFound(err) {
		return nil, err
	}
	out := make(map[string]string, len(secret.Data))
	for key, value := range secret.Data {
		out[key] = string(value)
	}
	return out, nil
}

// writeSecret stores values in a Secret of the settings ("" removes one); the others in it stay.
func (s *Store) writeSecret(ctx context.Context, name string, values map[string]string) error {
	secret := &corev1.Secret{}
	secret.Name, secret.Namespace = name, s.Namespace
	err := kube.CreateOrPatch(ctx, s.Reader, s.Client, secret, func() error {
		secret.Labels = map[string]string{"app.kubernetes.io/managed-by": app.ID}
		if secret.Data == nil {
			secret.Data = map[string][]byte{}
		}
		for key, value := range values {
			if value = strings.TrimSpace(value); value == "" {
				delete(secret.Data, key)
			} else {
				secret.Data[key] = []byte(value)
			}
		}
		return nil
	})
	s.Forget()
	return err
}

// SecretsSet lists the names of the app's stored secrets, sorted.
func (s *Store) SecretsSet(ctx context.Context) ([]string, error) {
	secrets, err := s.Secrets(ctx)
	return slices.Sorted(maps.Keys(secrets)), err
}
