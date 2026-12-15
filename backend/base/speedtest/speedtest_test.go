package speedtest

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"slices"
	"testing"
	"time"

	corev1 "k8s.io/api/core/v1"
)

// server answers the speed test API like the pods on the nodes do.
func server(t *testing.T) *httptest.Server {
	t.Helper()
	mux := http.NewServeMux()
	mux.HandleFunc("GET /__down", Down)
	mux.HandleFunc("POST /__up", Up)
	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)
	return srv
}

func TestMeasure(t *testing.T) {
	phase = 200 * time.Millisecond
	t.Cleanup(func() { phase = 4 * time.Second })
	var steps []string
	res, err := Measure(context.Background(), server(t).URL+"/", func(step string, _ float64) {
		if !slices.Contains(steps, step) {
			steps = append(steps, step)
		}
	})
	if err != nil {
		t.Fatal(err)
	}
	if want := []string{"latency", "down", "up"}; !slices.Equal(steps, want) {
		t.Errorf("live steps = %v, want %v", steps, want)
	}
	if res.DownloadMbps <= 0 || res.UploadMbps <= 0 || res.LatencyMs <= 0 {
		t.Errorf("result = %+v, want every value above 0", res)
	}
}

func TestMeasureFailsOnAnError(t *testing.T) {
	srv := httptest.NewServer(http.NotFoundHandler())
	t.Cleanup(srv.Close)
	if _, err := Measure(context.Background(), srv.URL, func(string, float64) {}); err == nil {
		t.Error("want an error from a server without the speed test API")
	}
}

func TestDownSendsAtMostMaxChunk(t *testing.T) {
	for query, want := range map[string]int64{"bytes=10": 10, "bytes=-5": 0, "bytes=99999999": MaxChunk, "": 0} {
		res, err := http.Get(server(t).URL + "/__down?" + query)
		if err != nil {
			t.Fatal(err)
		}
		_ = res.Body.Close()
		if res.ContentLength != want {
			t.Errorf("%q: %d bytes, want %d", query, res.ContentLength, want)
		}
	}
}

func TestCheckServer(t *testing.T) {
	for server, ok := range map[string]bool{
		"": true, "https://speed.cloudflare.com": true, "http://10.0.0.5:8080": true,
		"speed.cloudflare.com": false, "ftp://example.com": false, "https://": false,
	} {
		if err := CheckServer(server); (err == nil) != ok {
			t.Errorf("%q: err = %v, want ok %v", server, err, ok)
		}
	}
}

func TestWithOutcomes(t *testing.T) {
	a, b := Outcome{Result: &Result{DownloadMbps: 1}}, Outcome{Result: &Result{DownloadMbps: 2}}
	got := withOutcomes(NodeResult{Node: "n1", Peer: "n2"}, []Outcome{a, b}, nil)
	if got.Cluster != a || got.Internet != b {
		t.Errorf("with peer: %+v", got)
	}
	got = withOutcomes(NodeResult{Node: "n1"}, []Outcome{b}, nil)
	if got.Cluster != (Outcome{}) || got.Internet != b {
		t.Errorf("single node: %+v", got)
	}
	got = withOutcomes(NodeResult{Node: "n1", Peer: "n2"}, nil, errors.New("pod failed"))
	if got.Cluster.Error != "pod failed" || got.Internet.Error != "pod failed" {
		t.Errorf("failed pod: %+v", got)
	}
}

// TestPod: the pods run the panel image restricted, without a service account token and without a CPU limit,
// which would cap the rate they measure.
func TestPod(t *testing.T) {
	r := &Runner{Image: "panel:1"}
	p := r.pod("w1", "measure", "http://10.0.0.5:8080")
	c := p.Spec.Containers[0]
	if p.Spec.NodeName != "w1" || c.Image != "panel:1" ||
		!slices.Equal(c.Args, []string{"speedtest", "measure", "http://10.0.0.5:8080"}) {
		t.Errorf("pod = %+v", p.Spec)
	}
	if _, limited := c.Resources.Limits[corev1.ResourceCPU]; limited {
		t.Error("the pod has a CPU limit")
	}
	if *p.Spec.AutomountServiceAccountToken || !*p.Spec.SecurityContext.RunAsNonRoot ||
		*c.SecurityContext.AllowPrivilegeEscalation || c.SecurityContext.Capabilities.Drop[0] != "ALL" {
		t.Error("the pod is not restricted")
	}
}

func TestStartOutsideTheClusterKeepsTheBrowser(t *testing.T) {
	browser := &Result{DownloadMbps: 487}
	run, err := (&Runner{}).Start(DefaultServer, browser)
	if err != nil || run.Running || run.Error != noImage || run.Browser != browser || run.Nodes == nil {
		t.Errorf("run = %+v, err = %v; want an ended run with the browser and an empty node list", run, err)
	}
}
