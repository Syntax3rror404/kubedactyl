package kube

import (
	"errors"
	"io"
	"strings"
	"testing"
)

func TestLimitedBuffer(t *testing.T) {
	b := LimitedBuffer{Max: 5}
	if n, err := b.Write([]byte("abc")); n != 3 || err != nil {
		t.Fatalf("Write = %d, %v", n, err)
	}
	if _, err := b.Write([]byte("def")); !errors.Is(err, ErrOutputTooLarge) || !b.Full {
		t.Fatalf("a write beyond the limit = %v, full %v", err, b.Full)
	}
	if b.String() != "abcde" {
		t.Errorf("content = %q", b.String())
	}
}

// The exec streams copy with io.Copy, which writes through ReadFrom when the reader has no WriteTo.
func TestLimitedBufferCopy(t *testing.T) {
	b := LimitedBuffer{Max: 5}
	_, err := io.Copy(&b, struct{ io.Reader }{strings.NewReader("0123456789")})
	if !errors.Is(err, ErrOutputTooLarge) || !b.Full || b.Len() > 5 {
		t.Fatalf("io.Copy beyond the limit = %v, full %v, %d bytes", err, b.Full, b.Len())
	}
}
