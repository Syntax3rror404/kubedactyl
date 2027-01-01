package files

import (
	"bytes"
	"compress/gzip"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"app/internal/gameserver"
)

func TestBackupNames(t *testing.T) {
	now := time.Date(2026, 9, 29, 4, 0, 5, 0, time.UTC)
	if got := NewBackupName("", now); got != "backup-2026-09-29_040005.tar.gz" {
		t.Errorf("name = %q", got)
	}
	if got := NewBackupName(
		" before update / 1.21 ",
		now,
	); got != "backup-2026-09-29_040005-before-update-1-21.tar.gz" {
		t.Errorf("label = %q", got)
	}
	for name, want := range map[string]bool{
		"backup-2026-09-29_040005.tar.gz": true,
		"../etc/passwd.tar.gz":            false,
		"a/b.tar.gz":                      false,
		".hidden.tar.gz":                  false,
		"backup.zip":                      false,
		"":                                false,
	} {
		if ValidBackupName(name) != want {
			t.Errorf("ValidBackupName(%q) = %v", name, !want)
		}
	}
}

func TestFetchName(t *testing.T) {
	cases := []struct{ url, name, want string }{
		{"https://example.com/mods/plugin.jar", "", "plugin.jar"},
		{"https://example.com/download?id=1", "custom.zip", "custom.zip"},
		{"http://example.com/a/b/", "", "b"},
	}
	for _, c := range cases {
		if got, err := PullName(c.url, c.name); err != nil || got != c.want {
			t.Errorf("FetchName(%q, %q) = %q, %v", c.url, c.name, got, err)
		}
	}
	for _, bad := range [][2]string{
		{"ftp://example.com/x", ""}, {"file:///etc/passwd", ""}, {"javascript:alert(1)", ""},
		{"https://example.com", ""}, {"https://example.com/x", "../evil"}, {"https://example.com/x", "a/b"},
		{"https://example.com/a%5Cb", ""}, {"https://example.com/%2E%2E", ""}, {"https://example.com/a%00", ""},
	} {
		if _, err := PullName(bad[0], bad[1]); err == nil {
			t.Errorf("FetchName(%q, %q) accepted", bad[0], bad[1])
		}
	}
}

func TestRestoreChecksArchiveBeforeDeleting(t *testing.T) {
	root, err := filepath.EvalSymlinks(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	run := func(script string) ([]byte, error) {
		full := strings.ReplaceAll(gameserver.PathScript, gameserver.ServerRoot, root) + script
		return exec.Command("bash", "-c", full, "bash", root, BackupDir, "save.tar.gz").CombinedOutput()
	}
	file := filepath.Join(root, "level.dat")
	if err := os.WriteFile(file, []byte("current"), 0o600); err != nil {
		t.Fatal(err)
	}
	if out, err := run(`cd "$1" && mkdir "$2" && tar -czf "$2/$3" level.dat`); err != nil {
		t.Fatalf("backup: %v: %s", err, out)
	}
	if out, err := run(checkBackup); err != nil {
		t.Fatalf("valid backup rejected: %v: %s", err, out)
	}
	archive := filepath.Join(root, BackupDir, "save.tar.gz")
	data, err := os.ReadFile(archive)
	if err != nil {
		t.Fatal(err)
	}
	var badTar bytes.Buffer
	w := gzip.NewWriter(&badTar)
	if _, err := w.Write([]byte("invalid tar")); err != nil {
		t.Fatal(err)
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	var empty bytes.Buffer
	w.Reset(&empty)
	if _, err := w.Write(make([]byte, 1024)); err != nil {
		t.Fatal(err)
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	for _, corrupt := range [][]byte{data[:len(data)-4], badTar.Bytes(), empty.Bytes()} {
		if err := os.WriteFile(archive, corrupt, 0o600); err != nil {
			t.Fatal(err)
		}
		if _, err := run(restoreScript); err == nil {
			t.Fatal("accepted corrupt backup")
		}
		if got, err := os.ReadFile(file); err != nil || string(got) != "current" {
			t.Fatalf("restore touched live files: %q, %v", got, err)
		}
	}
}
