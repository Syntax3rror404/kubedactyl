package settings

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"strings"

	"app/api/v1alpha1"
	"app/app"
	"app/base/auth"
	"app/base/validation"
)

// OIDCSecret holds the client secret of the identity provider (key client-secret) in the panel namespace: it
// is kept out of the settings, which every user can read.
const (
	OIDCSecret    = app.ID + "-oidc"
	oidcSecretKey = "client-secret"
	maxOIDCName   = 40
)

// memberGroupField is the form field of OIDCSettings.MemberGroup (JSON "<role>Group", see v1alpha1.DefaultRole).
const memberGroupField = "oidc." + string(v1alpha1.DefaultRole) + "Group"

// normalizeOIDC trims the single sign-on settings and, while it is on, requires the client and both groups and
// checks that the issuer answers.
func normalizeOIDC(ctx context.Context, o v1alpha1.OIDCSettings) (v1alpha1.OIDCSettings, error) {
	for _, f := range []*string{
		&o.IssuerURL, &o.ClientID, &o.RedirectURL, &o.UsernameClaim, &o.GroupsClaim, &o.AdminGroup, &o.MemberGroup,
	} {
		*f = strings.TrimSpace(*f)
	}
	if !o.Enabled {
		return o, nil
	}
	for _, f := range []struct{ name, value string }{
		{"oidc.issuerUrl", o.IssuerURL}, {"oidc.clientId", o.ClientID}, {"oidc.redirectUrl", o.RedirectURL},
		{"oidc.adminGroup", o.AdminGroup}, {memberGroupField, o.MemberGroup},
	} {
		if f.value == "" {
			return o, validation.Field(f.name, errors.New("required for single sign-on"))
		}
	}
	if o.AdminGroup == o.MemberGroup {
		return o, validation.Field(memberGroupField, errors.New("must differ from the admin group"))
	}
	if err := auth.CheckOIDCURL(o.IssuerURL); err != nil {
		return o, validation.Field("oidc.issuerUrl", err)
	}
	if u, err := url.Parse(o.RedirectURL); err != nil || auth.CheckOIDCURL(o.RedirectURL) != nil ||
		u.Path != auth.OIDCCallbackPath {
		return o, validation.Field("oidc.redirectUrl", fmt.Errorf("must be https://<panel>%s", auth.OIDCCallbackPath))
	}
	if err := auth.DiscoverOIDC(ctx, o.IssuerURL); err != nil {
		return o, validation.Field("oidc.issuerUrl", err)
	}
	return o, nil
}

// OIDCClientSecret returns the client secret of the identity provider ("" when none is stored). Like Current,
// it is kept in memory until the settings change.
func (s *Store) OIDCClientSecret(ctx context.Context) (string, error) {
	return s.secret.get(ctx, func(ctx context.Context) (string, error) {
		values, err := s.readSecret(ctx, OIDCSecret)
		return values[oidcSecretKey], err
	})
}

// UpdateOIDCClientSecret stores the client secret of the identity provider ("" removes it).
func (s *Store) UpdateOIDCClientSecret(ctx context.Context, value string) error {
	return s.writeSecret(ctx, OIDCSecret, map[string]string{oidcSecretKey: value})
}
