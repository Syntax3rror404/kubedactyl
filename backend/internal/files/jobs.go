package files

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"sync"
	"sync/atomic"
	"time"
)

// Errors of jobs.
var (
	ErrBusy      = errors.New("another file job is already running on this server")
	ErrRestoring = errors.New("a backup is being restored, wait until it has finished")
)

// Job kinds.
const (
	JobPull       = "pull"
	JobBackup     = "backup"
	JobRestore    = "restore"
	JobCompress   = "compress"
	JobDecompress = "decompress"
)

// Job states.
const (
	JobRunning   = "running"
	JobDone      = "done"
	JobFailed    = "failed"
	JobCancelled = "cancelled"
)

// Job is a long file operation of a server that runs in the background.
type Job struct {
	ID    string `json:"id"`
	Kind  string `json:"kind"  enums:"pull,backup,restore,compress,decompress"`
	Label string `json:"label"`
	// State is running, done, failed or cancelled.
	State      string     `json:"state"                enums:"running,done,failed,cancelled"`
	Error      string     `json:"error,omitempty"`
	StartedAt  time.Time  `json:"startedAt"`
	FinishedAt *time.Time `json:"finishedAt,omitempty"`
	// Progress of a running job, once known.
	Progress *Progress `json:"progress,omitempty" extensions:"x-nullable"`

	// How Cancel stops the job (see cancel.go).
	cancel    context.CancelFunc
	marker    string
	cancelled bool
}

// Task is the work of a job; report updates its progress.
type Task func(ctx context.Context, report func(Progress)) error

const (
	keptJobs = 20
	jobLimit = time.Hour
)

type jobStore struct {
	mu   sync.Mutex
	jobs map[Ref][]*Job
	seq  atomic.Int64
}

// Jobs returns the recent jobs of a server, newest first.
func (s *Service) Jobs(ref Ref) []Job {
	s.jobs.mu.Lock()
	defer s.jobs.mu.Unlock()
	list := s.jobs.jobs[ref]
	out := make([]Job, 0, len(list))
	for _, l := range slices.Backward(list) {
		out = append(out, *l)
	}
	return out
}

// Busy reports whether a job of one of the kinds (any kind by default) is running.
func (s *Service) Busy(ref Ref, kinds ...string) bool {
	s.jobs.mu.Lock()
	defer s.jobs.mu.Unlock()
	return s.busyLocked(ref, kinds...)
}

func (s *Service) busyLocked(ref Ref, kinds ...string) bool {
	for _, j := range s.jobs.jobs[ref] {
		if j.State == JobRunning && (len(kinds) == 0 || slices.Contains(kinds, j.Kind)) {
			return true
		}
	}
	return false
}

// Start runs fn in the background. Restores exclude all other jobs on the same server. The
// files pod is started first and kept alive while the job runs.
func (s *Service) Start(ref Ref, kind, label string, fn Task) (Job, error) {
	j, err := s.add(ref, kind, label)
	if err != nil {
		return Job{}, err
	}
	// Cancel can already see j. Take the response snapshot before the worker starts.
	s.jobs.mu.Lock()
	started := *j
	s.jobs.mu.Unlock()
	// The job outlives the request that started it; its error is stored in the job.
	go func() { _ = s.run(context.Background(), ref, j, fn) }()
	return started, nil
}

// Run is Start that waits for the job (used by schedules).
func (s *Service) Run(ctx context.Context, ref Ref, kind, label string, fn Task) error {
	j, err := s.add(ref, kind, label)
	if err != nil {
		return err
	}
	return s.run(ctx, ref, j, fn)
}

// add registers a running job; the busy check and the registration happen under one lock.
func (s *Service) add(ref Ref, kind, label string) (*Job, error) {
	s.jobs.mu.Lock()
	defer s.jobs.mu.Unlock()
	if s.busyLocked(ref, JobRestore) {
		return nil, ErrRestoring
	}
	if (kind == JobRestore && s.busyLocked(ref)) || (kind == JobBackup && s.busyLocked(ref, JobBackup)) {
		return nil, ErrBusy
	}
	j := &Job{
		ID:        strconv.FormatInt(s.jobs.seq.Add(1), 10),
		Kind:      kind,
		Label:     label,
		State:     JobRunning,
		StartedAt: time.Now().UTC(),
	}
	if s.jobs.jobs == nil {
		s.jobs.jobs = map[Ref][]*Job{}
	}
	s.jobs.jobs[ref] = trimJobs(append(s.jobs.jobs[ref], j))
	return j, nil
}

// trimJobs drops the oldest finished jobs beyond keptJobs; running ones stay, so Busy sees them.
func trimJobs(list []*Job) []*Job {
	for len(list) > keptJobs {
		i := slices.IndexFunc(list, func(j *Job) bool { return j.State != JobRunning })
		if i < 0 {
			break
		}
		list = slices.Delete(list, i, i+1)
	}
	return list
}

func (s *Service) run(ctx context.Context, ref Ref, j *Job, fn Task) (err error) {
	ctx, cancel := context.WithTimeout(ctx, jobLimit)
	defer cancel()
	ctx = withMarker(ctx, s.track(j, cancel))
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("job panicked: %v", r)
		}
		s.finish(ref, j, err)
		if s.Changed != nil {
			s.Changed(ref) // also a failed job may have changed files
		}
	}()
	if err = s.EnsurePod(ctx, ref); err != nil {
		return err
	}
	// Keep the files pod alive while the job runs.
	done := make(chan struct{})
	defer close(done)
	go func() {
		t := time.NewTicker(20 * time.Second)
		defer t.Stop()
		for {
			select {
			case <-done:
				return
			case <-t.C:
				s.Activity.Touch(ref)
			}
		}
	}()
	err = fn(ctx, func(p Progress) { s.progress(j, p) })
	s.Activity.Touch(ref)
	return err
}

// progress stores a new value; readers keep the one they copied (it is never changed in place).
func (s *Service) progress(j *Job, p Progress) {
	s.jobs.mu.Lock()
	defer s.jobs.mu.Unlock()
	p.StartedAt = time.Now().UTC()
	if j.Progress != nil {
		p.StartedAt = j.Progress.StartedAt
	}
	j.Progress = &p
}

func (s *Service) finish(ref Ref, j *Job, err error) {
	s.jobs.mu.Lock()
	defer s.jobs.mu.Unlock()
	now := time.Now().UTC()
	j.FinishedAt = &now
	j.cancel = nil
	switch {
	case j.cancelled && err != nil: // a job that still finished counts as done
		j.State = JobCancelled
	case err != nil:
		j.State, j.Error = JobFailed, err.Error()
	default:
		j.State = JobDone
	}
	if list := s.jobs.jobs[ref]; len(list) > keptJobs {
		s.jobs.jobs[ref] = trimJobs(list)
	}
}
