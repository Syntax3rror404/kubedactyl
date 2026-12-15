package api

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"app/base/selfupgrade"
	"app/base/speedtest"
	"app/base/users"
	"app/base/validation"
)

func TestStatusOf(t *testing.T) {
	a := &API{}
	cases := []struct {
		err    error
		status int
		fields bool
	}{
		{BadRequest(errors.New("x")), http.StatusBadRequest, false},
		{validation.Errors{"domain": "invalid"}, http.StatusUnprocessableEntity, true},
		{users.ErrLastAdmin, http.StatusConflict, false},
		{selfupgrade.ErrRunning, http.StatusConflict, false},
		{speedtest.ErrRunning, http.StatusConflict, false},
		{errors.New("boom"), http.StatusInternalServerError, false},
	}
	for _, tc := range cases {
		se := a.statusOf(tc.err)
		if se.status != tc.status || (len(se.fields) > 0) != tc.fields {
			t.Errorf("%v: got %d fields=%v, want %d fields=%v", tc.err, se.status, se.fields, tc.status, tc.fields)
		}
	}
}

// A request cut off by its client is no internal error; the same error while the client waits still is.
func TestFailClientClosed(t *testing.T) {
	a := &API{Log: slog.New(slog.DiscardHandler)}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	err := fmt.Errorf("list pods: %w", context.Canceled)
	for _, tc := range []struct {
		r    *http.Request
		want int
	}{
		{httptest.NewRequestWithContext(ctx, http.MethodGet, "/", nil), statusClientClosed},
		{httptest.NewRequest(http.MethodGet, "/", nil), http.StatusInternalServerError},
	} {
		w := httptest.NewRecorder()
		a.Fail(w, tc.r, err)
		if w.Code != tc.want {
			t.Errorf("got %d, want %d", w.Code, tc.want)
		}
	}
}

// Every error response goes through API.Fail, so all of them look the same and internal
// details are hidden from users in one place.
func TestErrorResponsesOnlyInFail(t *testing.T) {
	sources, _ := filepath.Glob("*.go")
	for _, f := range sources {
		if f == "errors.go" || strings.HasSuffix(f, "_test.go") {
			continue
		}
		b, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		if strings.Contains(string(b), "ErrorResponse{") {
			t.Errorf("%s writes an error response itself: return an error and call a.Fail(w, r, err)", f)
		}
	}
}
