package httpapi

import (
	"encoding/json"
	"testing"

	"app/api/v1alpha1"
	"app/base/api"
)

func TestSettingsDraftVersion(t *testing.T) {
	h := newHarness(t)
	admin := h.login("admin")
	read := func() api.SettingsView {
		t.Helper()
		code, body := h.do("GET", "/api/settings", admin, nil)
		var settings api.SettingsView
		if code != 200 || json.Unmarshal([]byte(body), &settings) != nil || settings.ResourceVersion == "" {
			t.Fatalf("settings: %d %s", code, body)
		}
		return settings
	}
	before := read()
	req := map[string]any{
		"resourceVersion": before.ResourceVersion, "brandName": "Saved", "storageClasses": before.StorageClasses,
	}
	code, body := h.do("PUT", "/api/settings", admin, req)
	expect(t, "save reviewed version", code, 200, body)
	var saved api.SettingsView
	if json.Unmarshal([]byte(body), &saved) != nil || saved.ResourceVersion == before.ResourceVersion {
		t.Fatal("save did not return the new version")
	}
	req["brandName"] = "Outdated"
	code, body = h.do("PUT", "/api/settings", admin, req)
	expect(t, "reject a stale draft", code, 409, body)
	if got := read(); got.BrandName != "Saved" || got.ResourceVersion != saved.ResourceVersion {
		t.Fatalf("unexpected stored settings: %q, version %q", got.BrandName, got.ResourceVersion)
	}
}

func TestServerDraftGeneration(t *testing.T) {
	h := newHarness(t)
	alice := h.login("alice")
	const path = "/api/servers/alice-srv"
	code, body := h.do("GET", path, alice, nil)
	var gs v1alpha1.GameServer
	if code != 200 || json.Unmarshal([]byte(body), &gs) != nil {
		t.Fatalf("server: %d %s", code, body)
	}
	req := map[string]any{"generation": gs.Generation + 1, "loadBalancerPool": "other-pool"}
	code, body = h.do("PATCH", path, alice, req)
	expect(t, "reject a different generation", code, 409, body)
	req["generation"] = gs.Generation
	code, body = h.do("PATCH", path, alice, req)
	expect(t, "save reviewed generation", code, 200, body)
}

func TestScheduleDraftGeneration(t *testing.T) {
	h := newHarness(t)
	alice := h.login("alice")
	const path = "/api/servers/alice-srv/schedules"
	code, body := h.do("GET", path, alice, nil)
	var list ScheduleList
	if code != 200 || json.Unmarshal([]byte(body), &list) != nil {
		t.Fatalf("schedules: %d %s", code, body)
	}
	req := map[string]any{"generation": list.Generation + 1, "items": []any{}}
	code, body = h.do("PUT", path, alice, req)
	expect(t, "outdated schedules", code, 409, body)
	req["generation"] = list.Generation
	code, body = h.do("PUT", path, alice, req)
	expect(t, "current schedules", code, 200, body)
}
