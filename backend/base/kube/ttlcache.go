package kube

import (
	"context"
	"errors"
	"sync"
	"time"
)

// TTLCache keeps values read from the Kubernetes API for a fixed time, shared by every request: however many
// browsers ask, the API server is asked at most once per key and TTL. While a value loads, other requests for
// the same key wait for it instead of loading it again. Failed loads are not kept.
type TTLCache[K comparable, V any] struct {
	ttl time.Duration

	mu      sync.Mutex
	entries map[K]*ttlEntry[V]
	swept   time.Time
}

type ttlEntry[V any] struct {
	done  chan struct{}
	err   error
	value V
	at    time.Time // zero while loading
}

// LoadTimeout bounds one load. The load serves every request waiting for it, so it does not end with the request
// that started it, and a hanging API call cannot block the key forever.
const LoadTimeout = 30 * time.Second

// NewTTLCache returns a cache that keeps each value for ttl.
func NewTTLCache[K comparable, V any](ttl time.Duration) *TTLCache[K, V] {
	return &TTLCache[K, V]{ttl: ttl, entries: map[K]*ttlEntry[V]{}}
}

// Get returns the value of key, calling load when it is missing or older than the TTL. load gets a context with
// the values of ctx that ends after LoadTimeout, not when ctx ends.
func (c *TTLCache[K, V]) Get(ctx context.Context, key K, load func(context.Context) (V, error)) (V, error) {
	e, start := c.entry(key)
	if start {
		return c.load(ctx, key, e, load)
	}
	select {
	case <-e.done:
		return e.value, e.err
	case <-ctx.Done():
		var zero V
		return zero, ctx.Err()
	}
}

// load publishes one result to all current callers. A failed or interrupted load can be retried on the next Get.
func (c *TTLCache[K, V]) load(
	ctx context.Context, key K, e *ttlEntry[V], load func(context.Context) (V, error),
) (V, error) {
	e.err = errors.New("cache load interrupted")
	defer func() {
		c.mu.Lock()
		defer c.mu.Unlock()
		if e.err == nil {
			e.at = time.Now()
		} else if c.entries[key] == e {
			delete(c.entries, key)
		}
		close(e.done)
	}()
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), LoadTimeout)
	defer cancel()
	e.value, e.err = load(ctx)
	return e.value, e.err
}

// Forget drops the value of key after a change made through the panel, so the next Get loads it again. A load
// still running keeps its value to the requests already waiting for it, but it is not kept.
func (c *TTLCache[K, V]) Forget(key K) {
	c.mu.Lock()
	delete(c.entries, key)
	c.mu.Unlock()
}

// entry reserves a load for the first caller and sweeps expired results once per TTL.
func (c *TTLCache[K, V]) entry(key K) (*ttlEntry[V], bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	now := time.Now()
	expired := func(e *ttlEntry[V]) bool { return !e.at.IsZero() && now.Sub(e.at) >= c.ttl }
	if now.Sub(c.swept) >= c.ttl {
		c.swept = now
		for k, e := range c.entries {
			if expired(e) {
				delete(c.entries, k)
			}
		}
	}
	if e := c.entries[key]; e != nil && !expired(e) {
		return e, false
	}
	e := &ttlEntry[V]{done: make(chan struct{})}
	c.entries[key] = e
	return e, true
}
