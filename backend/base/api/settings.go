package api

import (
	"cmp"
	"maps"
	"net/http"
	"slices"
	"strings"

	"app/api/v1alpha1"
	"app/app"
	"app/base/kube"
	"app/base/settings"
)

// RequestRates are the requests per second of the signed-in user and, for administrators, the
// Kubernetes API calls of the whole panel, each with its limit (settings "Kube API limit"), and the rates of
// the app.
type RequestRates struct {
	User  kube.Rate  `json:"user"`
	Panel *kube.Rate `json:"panel,omitempty" extensions:"x-nullable"`
	app.RequestRates
}

// getRequestRates godoc
//
//	@Summary		Request rates
//	@Description	Averages over the last 5 seconds; refused requests and waiting calls count, too. This request
//	@Description	does not count. Panel and the rates of the app are set for administrators only.
//	@Tags			System
//	@Produce		json
//	@Success		200	{object}	RequestRates
//	@Security		BearerAuth
//	@Router			/request-rates [get]
func (a *API) getRequestRates(w http.ResponseWriter, r *http.Request) {
	var out RequestRates
	p := PrincipalOf(r)
	if a.KubeLimiter != nil {
		out.User = a.KubeLimiter.UserRate(p.User.Name)
		if p.Admin() {
			panel := a.KubeLimiter.Rate()
			out.Panel = &panel
		}
	}
	if a.App != nil {
		out.RequestRates = a.App.RequestRates(p)
	}
	JSON(w, http.StatusOK, out)
}

// SettingsView is the panel settings; the client secret of the identity provider and the app's secrets are never
// sent. Users get only the fields the web UI shows them, the others are empty.
type SettingsView struct {
	v1alpha1.PanelSettingsSpec
	// ResourceVersion identifies the settings shown to the administrator. Empty before the first save.
	ResourceVersion string `json:"resourceVersion"`
	// OIDCClientSecretSet tells administrators whether a client secret is stored (always false for users).
	OIDCClientSecretSet bool `json:"oidcClientSecretSet"`
	// SecretsSet names the app's secrets that are stored (administrators only).
	SecretsSet []string `json:"secretsSet,omitempty" example:"smtpPassword"`
}

// UpdateSettingsRequest is the panel settings with the client secret of the identity provider and the app's
// secrets.
type UpdateSettingsRequest struct {
	v1alpha1.PanelSettingsSpec
	// ResourceVersion from GET /settings. Send it to reject changes based on an outdated form.
	ResourceVersion *string `json:"resourceVersion,omitempty"`
	// OIDCClientSecret replaces the stored client secret (empty removes it); omitted keeps it.
	OIDCClientSecret *string `json:"oidcClientSecret,omitempty" extensions:"x-nullable"`
	// Secrets replaces the app's secrets named here (empty removes one); those left out keep theirs.
	Secrets map[string]string `json:"secrets,omitempty"`
}

// currentSettings returns the settings kept in memory (settings.Store.Current).
func (a *API) currentSettings(w http.ResponseWriter, r *http.Request) (v1alpha1.PanelSettingsSpec, bool) {
	spec, err := a.Settings.Current(r.Context())
	if err != nil {
		a.Fail(w, r, err)
	}
	return spec, err == nil
}

// sendSettings answers with the settings and, for administrators (only they edit them), which secrets are
// stored; users get settings.Store.ForUsers.
func (a *API) sendSettings(w http.ResponseWriter, r *http.Request, saved settings.Snapshot) {
	spec := saved.Spec
	if !PrincipalOf(r).Admin() {
		JSON(w, http.StatusOK, SettingsView{PanelSettingsSpec: a.Settings.ForUsers(spec)})
		return
	}
	secret, err := a.Settings.OIDCClientSecret(r.Context())
	if err != nil {
		a.Fail(w, r, err)
		return
	}
	set, err := a.Settings.SecretsSet(r.Context())
	if err != nil {
		a.Fail(w, r, err)
		return
	}
	JSON(w, http.StatusOK, SettingsView{
		PanelSettingsSpec: spec, ResourceVersion: saved.ResourceVersion,
		OIDCClientSecretSet: secret != "", SecretsSet: set,
	})
}

// getSettings godoc
//
//	@Summary		Panel settings
//	@Description	All settings for administrators (single sign-on without its client secret). Other users get only
//	@Description	the API docs switch, their limit for API tokens and the fields of the app the web UI shows them.
//	@Tags			Settings
//	@Produce		json
//	@Success		200	{object}	SettingsView
//	@Security		BearerAuth
//	@Router			/settings [get]
func (a *API) getSettings(w http.ResponseWriter, r *http.Request) {
	saved, err := a.Settings.CurrentSnapshot(r.Context())
	if err != nil {
		a.Fail(w, r, err)
		return
	}
	a.sendSettings(w, r, saved)
}

// updateSettings godoc
//
//	@Summary		Update the panel settings
//	@Description	Every wrong field is reported at once (422 with the fields). While single sign-on is on, the
//	@Description	identity provider must answer.
//	@Tags			Settings
//	@Accept			json
//	@Produce		json
//	@Param			body	body		UpdateSettingsRequest	true	"Settings"
//	@Success		200		{object}	SettingsView
//	@Failure		409		{object}	ErrorResponse	"settings changed"
//	@Failure		422		{object}	ErrorResponse
//	@Security		BearerAuth
//	@Router			/settings [put]
func (a *API) updateSettings(w http.ResponseWriter, r *http.Request) {
	var req UpdateSettingsRequest
	if !a.Decode(w, r, &req) {
		return
	}
	if err := a.Settings.CheckSecrets(req.Secrets); err != nil {
		a.Fail(w, r, err)
		return
	}
	saved, err := a.Settings.Save(r.Context(), req.PanelSettingsSpec, req.ResourceVersion)
	if err == nil && req.OIDCClientSecret != nil {
		err = a.Settings.UpdateOIDCClientSecret(r.Context(), strings.TrimSpace(*req.OIDCClientSecret))
	}
	if err == nil {
		err = a.Settings.UpdateSecrets(r.Context(), req.Secrets)
	}
	if err != nil {
		a.Fail(w, r, err)
		return
	}
	a.Audit(r, "panel settings updated", "oidcClientSecret", req.OIDCClientSecret != nil,
		"secrets", slices.Sorted(maps.Keys(req.Secrets)))
	a.sendSettings(w, r, saved)
}

// LegalTexts are the imprint and privacy policy shown in the footer of every page.
type LegalTexts struct {
	LegalNotice   string `json:"legalNotice"`
	PrivacyPolicy string `json:"privacyPolicy"`
}

// getLegalTexts godoc
//
//	@Summary		Legal notice and privacy policy
//	@Description	Public (also shown on the sign-in page). Markdown; empty when not configured.
//	@Description	Sends an ETag: with If-None-Match it answers 304 while nothing changed.
//	@Tags			Settings
//	@Produce		json
//	@Success		200	{object}	LegalTexts
//	@Router			/legal [get]
func (a *API) getLegalTexts(w http.ResponseWriter, r *http.Request) {
	spec, ok := a.currentSettings(w, r)
	if !ok {
		return
	}
	a.revalidatedJSON(w, r, LegalTexts{LegalNotice: spec.LegalNotice, PrivacyPolicy: spec.PrivacyPolicy})
}

// Branding is how the panel presents itself: name and tagline (by default app.Name and app.BrandTagline) and
// the images as data URLs (empty for the built-in logo and icon).
type Branding struct {
	Name    string `json:"name"              example:"Acme Panel"`
	Tagline string `json:"tagline"           example:"Run by the Acme team"`
	Logo    string `json:"logo,omitempty"`
	Favicon string `json:"favicon,omitempty"`
}

// getBranding godoc
//
//	@Summary		Name, tagline, logo and favicon of the panel
//	@Description	Public (also shown on the sign-in page). The footer always names the software.
//	@Description	Sends an ETag: with If-None-Match it answers 304 while nothing changed.
//	@Tags			Settings
//	@Produce		json
//	@Success		200	{object}	Branding
//	@Router			/branding [get]
func (a *API) getBranding(w http.ResponseWriter, r *http.Request) {
	spec, ok := a.currentSettings(w, r)
	if !ok {
		return
	}
	a.revalidatedJSON(w, r, Branding{
		Name:    cmp.Or(spec.BrandName, app.Name),
		Tagline: cmp.Or(spec.BrandTagline, app.BrandTagline),
		Logo:    spec.BrandLogo,
		Favicon: spec.Favicon,
	})
}

// revalidatedJSON answers public texts and images with a weak ETag: the browser keeps the answer and asks with
// If-None-Match, so logo and favicon (up to 128 KiB each) are sent again only after they changed (304 else).
func (a *API) revalidatedJSON(w http.ResponseWriter, r *http.Request, v any) {
	body, err := marshal(v)
	if err != nil {
		a.Fail(w, r, err)
		return
	}
	w.Header().Set("Cache-Control", "no-cache")
	if !NotModified(w, r, ETag(body)) {
		Data(w, http.StatusOK, "application/json; charset=utf-8", body)
	}
}
