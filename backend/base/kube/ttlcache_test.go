package kube

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"
)

func TestTTLCacheLoadsOncePerKey(t *testing.T) {
	ctx := context.Background()
	c := NewTTLCache[string, int](time.Minute)
	var loads atomic.Int32
	load := func(context.Context) (int, error) {
		loads.Add(1)
		time.Sleep(20 * time.Millisecond) // the others arrive while it loads
		return 42, nil
	}
	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() {
			if v, err := c.Get(ctx, "a", load); v != 42 || err != nil {
				t.Errorf("got %d %v", v, err)
			}
		})
	}
	wg.Wait()
	if n := loads.Load(); n != 1 {
		t.Errorf("20 parallel requests loaded %d times, want 1", n)
	}
	if _, _ = c.Get(ctx, "b", load); loads.Load() != 2 {
		t.Error("another key loads on its own")
	}
}

func TestTTLCacheExpiresAndKeepsNoErrors(t *testing.T) {
	ctx := context.Background()
	c := NewTTLCache[string, int](20 * time.Millisecond)
	if _, err := c.Get(ctx, "a", func(context.Context) (int, error) { return 0, errors.New("down") }); err == nil {
		t.Fatal("the error must be returned")
	}
	if v, _ := c.Get(ctx, "a", func(context.Context) (int, error) { return 1, nil }); v != 1 {
		t.Error("a failed load must not be kept")
	}
	if v, _ := c.Get(ctx, "a", func(context.Context) (int, error) { return 2, nil }); v != 1 {
		t.Error("a fresh value must be kept")
	}
	time.Sleep(30 * time.Millisecond)
	if v, _ := c.Get(ctx, "a", func(context.Context) (int, error) { return 3, nil }); v != 3 {
		t.Error("an expired value must be loaded again")
	}
	time.Sleep(30 * time.Millisecond)
	_, _ = c.Get(ctx, "b", func(context.Context) (int, error) { return 0, nil })
	if _, ok := c.entries["a"]; ok {
		t.Error("expired entries must be dropped")
	}
}

func TestTTLCacheForget(t *testing.T) {
	ctx := context.Background()
	c := NewTTLCache[string, int](time.Minute)
	_, _ = c.Get(ctx, "a", func(context.Context) (int, error) { return 1, nil })
	_, _ = c.Get(ctx, "b", func(context.Context) (int, error) { return 1, nil })
	c.Forget("a")
	if v, _ := c.Get(ctx, "a", func(context.Context) (int, error) { return 2, nil }); v != 2 {
		t.Error("a forgotten value must be loaded again")
	}
	if v, _ := c.Get(ctx, "b", func(context.Context) (int, error) { return 2, nil }); v != 1 {
		t.Error("other keys must be kept")
	}
}

func TestTTLCacheLoadContext(t *testing.T) {
	c := NewTTLCache[string, int](time.Minute)
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	_, _ = c.Get(ctx, "a", func(ctx context.Context) (int, error) {
		deadline, ok := ctx.Deadline()
		switch {
		case ctx.Err() != nil:
			t.Error("a load must not end with the request that started it")
		case !ok || time.Until(deadline) > LoadTimeout:
			t.Errorf("a load must end after LoadTimeout, deadline %v", deadline)
		}
		return 1, nil
	})
}

func TestTTLCacheSharesFailureAndAllowsCancellation(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		c := NewTTLCache[string, int](time.Minute)
		down := errors.New("unavailable")
		release := make(chan struct{})
		var loads atomic.Int32
		load := func(context.Context) (int, error) {
			loads.Add(1)
			<-release
			return 0, down
		}
		get := func(ctx context.Context) <-chan error {
			out := make(chan error, 1)
			go func() {
				_, err := c.Get(ctx, "a", load)
				out <- err
			}()
			return out
		}
		first := get(t.Context())
		synctest.Wait()
		ctx, cancel := context.WithCancel(t.Context())
		joined, cancelled := get(t.Context()), get(ctx)
		synctest.Wait()
		cancel()
		synctest.Wait()
		select {
		case err := <-cancelled:
			if !errors.Is(err, context.Canceled) {
				t.Errorf("cancelled waiter: %v", err)
			}
		default:
			t.Error("cancelled waiter still blocked")
		}
		c.Forget("a")
		_, _ = c.Get(t.Context(), "a", func(context.Context) (int, error) { return 7, nil })
		close(release)
		if <-first != down || <-joined != down || loads.Load() != 1 {
			t.Error("callers did not share the failure")
		}
		v, err := c.Get(t.Context(), "a", func(context.Context) (int, error) { return 8, nil })
		if err != nil || v != 7 {
			t.Fatalf("old load evicted the new value: %d %v", v, err)
		}
	})
}
