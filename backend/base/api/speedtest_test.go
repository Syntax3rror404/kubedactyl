package api

import (
	"testing"

	"app/base/speedtest"
)

func TestStartSpeedtestRequestValidate(t *testing.T) {
	for name, tc := range map[string]struct {
		browser *speedtest.Result
		ok      bool
	}{
		"no browser":     {nil, true},
		"browser":        {&speedtest.Result{DownloadMbps: 487, UploadMbps: 212, LatencyMs: 3.2, JitterMs: 0.8}, true},
		"negative value": {&speedtest.Result{DownloadMbps: 487, LatencyMs: -1}, false},
	} {
		if err := (StartSpeedtestRequest{Browser: tc.browser}).Validate(); (err == nil) != tc.ok {
			t.Errorf("%s: err = %v, want ok %v", name, err, tc.ok)
		}
	}
}
