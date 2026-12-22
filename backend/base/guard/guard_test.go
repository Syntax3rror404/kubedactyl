package guard

import (
	"bytes"
	"errors"
	"log/slog"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestRunTurnsAPanicIntoAnError(t *testing.T) {
	if err := Run(func() { panic("boom") }); err == nil || !strings.Contains(err.Error(), "boom") {
		t.Errorf("error %v", err)
	}
	if err := Run(func() {}); err != nil {
		t.Errorf("no panic: %v", err)
	}
}

func TestFuncKeepsTheError(t *testing.T) {
	want := errors.New("failed")
	if err := Func(func() error { return want })(); !errors.Is(err, want) {
		t.Errorf("error %v", err)
	}
	if err := Func(func() error { panic("boom") })(); err == nil || !strings.Contains(err.Error(), "boom") {
		t.Errorf("error %v", err)
	}
}

func TestAPanicInAGroupReachesTheCaller(t *testing.T) {
	var g Group
	done := 0
	g.Go(func() { panic("boom") })
	g.Go(func() { done++ })
	err := Run(g.Wait)
	if err == nil || !strings.Contains(err.Error(), "boom") {
		t.Errorf("the caller got %v", err)
	}
	if done != 1 {
		t.Error("the other goroutine did not finish")
	}
}

func TestAPanicInErrorsIsTheError(t *testing.T) {
	g, ctx := WithContext(t.Context())
	g.Go(func() error { panic("boom") })
	g.Go(func() error { <-ctx.Done(); return nil })
	if err := g.Wait(); err == nil || !strings.Contains(err.Error(), "boom") {
		t.Errorf("error %v", err)
	}
}

func TestGoLogsAPanic(t *testing.T) {
	var buf safeBuffer
	done := make(chan struct{})
	Go(slog.New(slog.NewTextHandler(&buf, nil)), func() { defer close(done); panic("boom") })
	<-done
	for i := 0; i < 100 && !strings.Contains(buf.String(), "boom"); i++ {
		time.Sleep(time.Millisecond)
	}
	if !strings.Contains(buf.String(), "a background task stopped") {
		t.Errorf("log: %q", buf.String())
	}
}

// safeBuffer is a buffer the goroutine of Go writes to while the test reads it.
type safeBuffer struct {
	mu  sync.Mutex
	buf bytes.Buffer
}

func (b *safeBuffer) Write(p []byte) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.Write(p)
}

func (b *safeBuffer) String() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.String()
}
