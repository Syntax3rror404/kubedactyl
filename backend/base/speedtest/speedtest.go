// Package speedtest measures how fast data moves between the browser and the panel, between the nodes and from
// every node to a server on the internet. Every side speaks the speed test API of Cloudflare (GET /__down?bytes=N,
// POST /__up), so the panel, the pods on the nodes and speed.cloudflare.com are measured the same way.
package speedtest

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"os"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
)

// DefaultServer is the internet server the nodes measure against when the settings name none.
const DefaultServer = "https://speed.cloudflare.com"

// MaxChunk is the largest piece one request moves: below the request body limit of the panel (8 MiB) and the
// download limit of Cloudflare.
const MaxChunk = 8_000_000

const (
	firstChunk = 250_000
	pings      = 10
	port       = "8080"
)

// phase is how long the download and the upload are measured each (tests shorten it).
var phase = 4 * time.Second

// chunk holds the bytes every piece is cut from: random, so no proxy on the way can compress them.
var chunk = sync.OnceValue(func() []byte {
	b := make([]byte, MaxChunk)
	_, _ = rand.Read(b)
	return b
})

// errNotReachable is every failed connection: the cause (name, route, timeout) is for the network admin.
var errNotReachable = errors.New("not reachable")

// httpClient gives up on a piece that takes longer than any piece of a working connection.
var httpClient = &http.Client{Timeout: 30 * time.Second}

// Result is one measurement: Mbit/s, and the round trip of an empty request and how much it varies in
// milliseconds.
type Result struct {
	DownloadMbps float64 `json:"downloadMbps" example:"941.2"`
	UploadMbps   float64 `json:"uploadMbps"   example:"612.8"`
	LatencyMs    float64 `json:"latencyMs"    example:"0.4"`
	JitterMs     float64 `json:"jitterMs"     example:"0.1"`
}

// Live is what the measure pod prints while it measures: the server (by its place in the arguments), the step
// (latency, down or up) and the rate of that step so far.
type Live struct {
	Server int     `json:"server"`
	Step   string  `json:"step"   enums:"latency,down,up"`
	Mbps   float64 `json:"mbps"`
}

// Outcome is a Result or why there is none.
type Outcome struct {
	Result *Result `json:"result,omitempty" extensions:"x-nullable"`
	Error  string  `json:"error,omitempty"`
}

// report is one line the measure pod prints: Live while it measures, the Outcomes at the end.
type report struct {
	Live     *Live     `json:"live,omitempty"`
	Outcomes []Outcome `json:"outcomes,omitempty"`
}

// CheckServer accepts an empty server (DefaultServer) or an http or https address.
func CheckServer(server string) error {
	if u, err := url.Parse(server); server != "" && (err != nil || u.Host == "" ||
		(u.Scheme != "http" && u.Scheme != "https")) {
		return errors.New("use an http or https address")
	}
	return nil
}

// Down sends as many random bytes as ?bytes= asks for, at most MaxChunk.
func Down(w http.ResponseWriter, r *http.Request) {
	n, _ := strconv.Atoi(r.URL.Query().Get("bytes"))
	n = min(max(n, 0), MaxChunk)
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("Content-Length", strconv.Itoa(n))
	w.Header().Set("Cache-Control", "no-store")
	_, _ = w.Write(chunk()[:n])
}

// Up reads the body and drops it.
func Up(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if _, err := io.Copy(io.Discard, r.Body); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// Measure measures against server (the address the speed test API is below): the latency, then the download,
// then the upload. live gets the step and its rate so far, eight times a phase at most.
func Measure(ctx context.Context, server string, live func(step string, mbps float64)) (Result, error) {
	server = strings.TrimSuffix(server, "/")
	live("latency", 0)
	latency, jitter, err := ping(ctx, server)
	if err != nil {
		return Result{}, err
	}
	down, err := rate(func(n int) error { return transfer(ctx, http.MethodGet, server, n) }, func(mbps float64) {
		live("down", mbps)
	})
	if err != nil {
		return Result{}, err
	}
	up, err := rate(func(n int) error { return transfer(ctx, http.MethodPost, server, n) }, func(mbps float64) {
		live("up", mbps)
	})
	if err != nil {
		return Result{}, err
	}
	return Result{DownloadMbps: down, UploadMbps: up, LatencyMs: latency, JitterMs: jitter}, nil
}

// ping returns the latency and the jitter in milliseconds from a few empty downloads, leaving out the first, which
// also opens the connection: the latency is the median round trip, the jitter the mean change from one round trip
// to the next.
func ping(ctx context.Context, server string) (latency, jitter float64, err error) {
	var times []float64
	for i := range pings + 1 {
		start := time.Now()
		if err := transfer(ctx, http.MethodGet, server, 0); err != nil {
			return 0, 0, err
		}
		if i > 0 {
			times = append(times, float64(time.Since(start).Microseconds())/1000)
		}
	}
	for i := 1; i < len(times); i++ {
		jitter += math.Abs(times[i]-times[i-1]) / float64(len(times)-1)
	}
	slices.Sort(times)
	return times[len(times)/2], jitter, nil
}

// rate moves pieces for one phase and returns Mbit/s; live gets the rate so far, eight times a phase at most.
// Each piece is twice as big as the one before while that one took less than a sixteenth of the phase, so slow
// and fast connections both get a few dozen requests.
func rate(move func(n int) error, live func(mbps float64)) (float64, error) {
	start, told := time.Now(), time.Now()
	moved := 0
	mbps := func() float64 { return float64(moved) * 8 / time.Since(start).Seconds() / 1e6 }
	for n := firstChunk; time.Since(start) < phase; {
		began := time.Now()
		if err := move(n); err != nil {
			return 0, err
		}
		moved += n
		if time.Since(began) < phase/16 {
			n = min(2*n, MaxChunk)
		}
		if time.Since(told) >= phase/8 {
			live(mbps())
			told = time.Now()
		}
	}
	return mbps(), nil
}

// transfer downloads (GET) or uploads (POST) n bytes.
func transfer(ctx context.Context, method, server string, n int) error {
	target, body := server+"/__up", io.Reader(nil)
	if method == http.MethodGet {
		target = fmt.Sprintf("%s/__down?bytes=%d", server, n)
	} else {
		body = bytes.NewReader(chunk()[:n])
	}
	req, err := http.NewRequestWithContext(ctx, method, target, body)
	if err != nil {
		return err
	}
	res, err := httpClient.Do(req)
	if err != nil {
		return errNotReachable
	}
	defer func() { _ = res.Body.Close() }()
	got, err := io.Copy(io.Discard, res.Body)
	switch {
	case err != nil:
		return err
	case res.StatusCode >= 300:
		return fmt.Errorf("%s answered %s", server, res.Status)
	case method == http.MethodGet && got != int64(n):
		return fmt.Errorf("%s sent %d of %d bytes", server, got, n)
	}
	return nil
}

// Main runs the speed test command of the pods on the nodes:
//
//	serve                 answers the speed test API on port 8080 until the pod is deleted
//	measure <server>...   measures against each server, printing a JSON line with Live while it measures and a
//	                      last one with the Outcome of each server
func Main(ctx context.Context, args []string) error {
	switch {
	case len(args) == 1 && args[0] == "serve":
		mux := http.NewServeMux()
		mux.HandleFunc("GET /__down", Down)
		mux.HandleFunc("POST /__up", Up)
		srv := &http.Server{Addr: ":" + port, Handler: mux, ReadHeaderTimeout: 10 * time.Second}
		go func() {
			<-ctx.Done()
			_ = srv.Close()
		}()
		if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
			return err
		}
		return nil
	case len(args) > 1 && args[0] == "measure":
		emit := json.NewEncoder(os.Stdout).Encode
		var out []Outcome
		for i, server := range args[1:] {
			res, err := Measure(ctx, server, func(step string, mbps float64) {
				_ = emit(report{Live: &Live{Server: i, Step: step, Mbps: mbps}})
			})
			if err != nil {
				out = append(out, Outcome{Error: err.Error()})
				continue
			}
			out = append(out, Outcome{Result: &res})
		}
		return emit(report{Outcomes: out})
	}
	return errors.New("usage: speedtest serve, or speedtest measure followed by servers")
}
