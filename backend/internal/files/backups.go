package files

import (
	"context"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"time"

	"app/internal/gameserver"
)

// BackupDir holds the backups inside the server volume. Backups pack everything else and a
// restore replaces everything else, so the folder itself is never part of a backup.
const BackupDir = ".backups"

var backupName = regexp.MustCompile(`^[A-Za-z0-9._-]+\.tar\.gz$`)

// labelChars are the characters a backup label must not contain.
var labelChars = regexp.MustCompile(`[^A-Za-z0-9_-]+`)

// NewBackupName returns "backup-2026-09-29_0400[-label].tar.gz".
func NewBackupName(label string, now time.Time) string {
	name := "backup-" + now.Format("2006-01-02_150405")
	if l := strings.Trim(labelChars.ReplaceAllString(label, "-"), "-"); l != "" {
		if len(l) > 40 {
			l = l[:40]
		}
		name += "-" + l
	}
	return name + ".tar.gz"
}

// ValidBackupName rejects paths and anything that is not a backup archive name.
func ValidBackupName(name string) bool {
	return backupName.MatchString(name) && !strings.HasPrefix(name, ".")
}

// ListBackups lists the backup archives (newest first); the backup folder is created first.
func (m *Manager) ListBackups(ctx context.Context, ref Ref) ([]Entry, error) {
	out, err := m.listing(ctx, ref, `inside "$(real "$1")"
mkdir -p "$1" || exit 1
`+listScript, backupDirPath())
	if err != nil {
		return nil, err
	}
	entries := parseListing(out, func(name string) bool { return !ValidBackupName(name) })
	entries = slices.DeleteFunc(entries, func(e Entry) bool { return e.IsDir })
	// Names start with the timestamp, so the reversed alphabetical order is newest first.
	slices.SortFunc(entries, func(a, b Entry) int {
		return strings.Compare(strings.ToLower(b.Name), strings.ToLower(a.Name))
	})
	return entries, nil
}

// backupScript packs everything except the backup folder ("$1" root, "$2" backup folder, "$3"
// name). Leftovers of backups that ended with the panel are removed first (only one backup or
// restore runs per server).
const backupScript = jobFuncs + `inside "$(real "$1/$2")"
cd "$1" || exit 3
mkdir -p "$2" || exit 1
rm -f "$2"/.*.partial
pack "$2/$3" "$2" .`

// Check the tar listing and gzip checksum before deleting files. Drain the stream
// after tar stops at the end marker so gzip always reads and verifies the trailer.
const checkBackup = jobFuncs + `inside "$(real "$1/$2/$3")"
cd "$1" || exit 3
[ -f "$2/$3" ] && [ ! -L "$2/$3" ] && [ ! -L "$2" ] || exit 3
gzip -dc "$2/$3" | { tar -tf - | awk 'END { exit (NR == 0) }' && cat >/dev/null; } || {
  echo "Backup is empty or damaged" >&2
  exit 1
}
`

const restoreScript = checkBackup + `find "$1" -mindepth 1 -maxdepth 1 ! -name "$2" -exec rm -rf {} + || exit 1
unpack "$2/$3" "$1"`

// CreateBackup packs everything except the backup folder into a new archive.
func (m *Manager) CreateBackup(ctx context.Context, ref Ref, name string, report func(Progress)) error {
	if !ValidBackupName(name) {
		return ErrDenied
	}
	out := &progressWriter{report: report}
	return m.run(ctx, ref, nil, out, backupScript, gameserver.ServerRoot, BackupDir, name)
}

// RestoreBackup deletes everything except the backup folder and extracts the archive.
// The server must be stopped.
func (m *Manager) RestoreBackup(ctx context.Context, ref Ref, name string, report func(Progress)) error {
	if !ValidBackupName(name) {
		return ErrNotFound
	}
	out := &progressWriter{report: report}
	return m.run(ctx, ref, nil, out, restoreScript, gameserver.ServerRoot, BackupDir, name)
}

// DeleteBackup removes one archive.
func (m *Manager) DeleteBackup(ctx context.Context, ref Ref, name string) error {
	if !ValidBackupName(name) {
		return ErrNotFound
	}
	return m.run(ctx, ref, nil, nil, `inside "$(entry "$1")"
[ -f "$1" ] || exit 3
rm -f -- "$1"`, backupDirPath()+"/"+name)
}

// StartBackup creates a backup in the background; label and now give its name.
func (s *Service) StartBackup(ref Ref, label string, now time.Time) (Job, error) {
	name := NewBackupName(label, now)
	return s.Start(ref, JobBackup, name, s.backupTask(ref, name))
}

// RunBackup is StartBackup that waits for the backup (used by schedules).
func (s *Service) RunBackup(ctx context.Context, ref Ref, label string, now time.Time) error {
	name := NewBackupName(label, now)
	return s.Run(ctx, ref, JobBackup, name, s.backupTask(ref, name))
}

func (s *Service) backupTask(ref Ref, name string) Task {
	return func(ctx context.Context, report func(Progress)) error {
		return s.Manager.CreateBackup(ctx, ref, name, report)
	}
}

// StartRestore restores a backup in the background. The server must be stopped.
func (s *Service) StartRestore(ref Ref, name string) (Job, error) {
	if !ValidBackupName(name) {
		return Job{}, ErrNotFound
	}
	return s.Start(ref, JobRestore, name, func(ctx context.Context, report func(Progress)) error {
		return s.Manager.RestoreBackup(ctx, ref, name, report)
	})
}

// DeleteBackup removes a backup unless a restore is running.
func (s *Service) DeleteBackup(ctx context.Context, ref Ref, name string) error {
	if s.Busy(ref, JobRestore) {
		return ErrRestoring
	}
	return s.Manager.DeleteBackup(ctx, ref, name)
}

func backupDirPath() string { return gameserver.ServerRoot + "/" + BackupDir }

// BackupPath is the file manager path of a backup (for downloads).
func BackupPath(name string) string { return fmt.Sprintf("/%s/%s", BackupDir, name) }
