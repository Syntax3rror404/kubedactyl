// Package guard keeps a fault of one piece of work from ending the panel. A panic ends the whole process unless the
// goroutine it happens in recovers it: net/http and the runners recover only their own goroutine, and neither
// sync.WaitGroup nor errgroup passes a panic of the goroutines they start on. So work runs in goroutines through this
// package (lint forbids the other two): a panic reaches the request or run that started it (Group), becomes an error
// (Errors, Run, Func) or is logged (Go). A plain go statement is left only for a loop that just passes values on
// between channels and sockets.
package guard

import (
	"context"
	"fmt"
	"log/slog"
	"runtime/debug"
	"sync"

	"golang.org/x/sync/errgroup"
)

// Error is a recovered panic as an error with the stack where it happened; nil without one. It is called with
// recover() in a deferred function.
func Error(r any) error {
	if r == nil {
		return nil
	}
	return fmt.Errorf("panic: %v\n%s", r, debug.Stack())
}

// Go runs f in a goroutine of its own that lives on after the caller returns; its panic is logged.
func Go(log *slog.Logger, f func()) {
	go func() {
		if err := Run(f); err != nil {
			log.Error("a background task stopped", "err", err)
		}
	}()
}

// Run runs f and returns its panic as an error.
func Run(f func()) error {
	return Func(func() error { f(); return nil })()
}

// Func is f for an errgroup: its panic becomes its error.
func Func(f func() error) func() error {
	return func() (err error) {
		defer func() {
			if p := Error(recover()); p != nil {
				err = p
			}
		}()
		return f()
	}
}

// Group waits for goroutines like sync.WaitGroup. The first panic of one is raised again by Wait, in the goroutine of
// the caller, where the request or run it belongs to recovers it.
type Group struct {
	wg    sync.WaitGroup
	mu    sync.Mutex
	fault error
}

// Go runs f in a goroutine of the group.
func (g *Group) Go(f func()) {
	g.wg.Go(func() {
		if err := Run(f); err != nil {
			g.mu.Lock()
			defer g.mu.Unlock()
			if g.fault == nil {
				g.fault = err
			}
		}
	})
}

// Wait waits for the goroutines of the group and raises the first panic of one again.
func (g *Group) Wait() {
	g.wg.Wait()
	if g.fault != nil {
		panic(g.fault)
	}
}

// Errors runs goroutines like an errgroup: the first error, a panic as one, cancels the context and is returned by
// Wait.
type Errors struct{ g *errgroup.Group }

// WithContext is a group of goroutines with the context they share.
func WithContext(ctx context.Context) (*Errors, context.Context) {
	g, ctx := errgroup.WithContext(ctx)
	return &Errors{g}, ctx
}

// Go runs f in a goroutine of the group, once the limit leaves room.
func (e *Errors) Go(f func() error) { e.g.Go(Func(f)) }

// SetLimit lets at most n goroutines of the group run at once.
func (e *Errors) SetLimit(n int) { e.g.SetLimit(n) }

// Wait waits for the goroutines of the group and returns the first error.
func (e *Errors) Wait() error { return e.g.Wait() }
