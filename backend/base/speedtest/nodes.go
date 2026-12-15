package speedtest

import (
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"slices"
	"strings"
	"sync"
	"time"

	corev1 "k8s.io/api/core/v1"
	"k8s.io/apimachinery/pkg/api/resource"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/utils/ptr"
	"sigs.k8s.io/controller-runtime/pkg/client"

	"app/app"
	"app/base/kube"
)

// ErrRunning refuses a second node test while one runs.
var ErrRunning = errors.New("a speedtest is running")

// noImage ends the run of a panel outside the cluster at once, keeping only the browser's result.
const noImage = "the node test runs only in the cluster"

const (
	command     = "speedtest"
	component   = "speedtest"
	labelName   = "app.kubernetes.io/name"
	labelPart   = "app.kubernetes.io/component"
	podTimeout  = 2 * time.Minute
	runDeadline = 15 * time.Minute
)

// Run is the last node test: every ready node measures to the next one and to the internet server.
type Run struct {
	Running   bool       `json:"running"`
	StartedAt *time.Time `json:"startedAt,omitempty" extensions:"x-nullable"`
	// Browser is what the browser that started the run measured against the panel; empty: it measured nothing.
	Browser *Result `json:"browser,omitempty" extensions:"x-nullable"`
	// Server is the internet server of the run (settings speedtestServer).
	Server string       `json:"server"`
	Nodes  []NodeResult `json:"nodes"`
	// Current is the link measured now; empty between links.
	Current *Current `json:"current,omitempty" extensions:"x-nullable"`
	// Error ends the run before every node measured.
	Error string `json:"error,omitempty"`
}

// NodeResult is what one node measured; an Outcome without Result and Error is still to come.
type NodeResult struct {
	Node string `json:"node"`
	// Peer is the node it measured to; empty: no other node to measure to.
	Peer     string  `json:"peer,omitempty"`
	Cluster  Outcome `json:"cluster"`
	Internet Outcome `json:"internet"`
}

// Current is the link a node measures now: to its peer (cluster) or to the internet server, the step and its rate
// so far.
type Current struct {
	Node   string  `json:"node"`
	Target string  `json:"target" enums:"cluster,internet"`
	Step   string  `json:"step"   enums:"latency,down,up"`
	Mbps   float64 `json:"mbps"`
}

// Runner runs the node test, one at a time, and keeps the last run in memory.
type Runner struct {
	Kube *kube.Client
	// Namespace holds the pods of the test (the panel namespace).
	Namespace string
	// Image is the panel image (its speedtest command runs in the pods); empty: no node test.
	Image string
	Log   *slog.Logger

	mu  sync.Mutex
	run Run
}

// New makes the runner of the panel; the chart passes the panel image in <EnvPrefix>_IMAGE.
func New(kc *kube.Client, namespace string, log *slog.Logger) *Runner {
	return &Runner{Kube: kc, Namespace: namespace, Image: os.Getenv(app.EnvPrefix + "_IMAGE"), Log: log}
}

// Last returns a copy of the last run.
func (r *Runner) Last() Run {
	r.mu.Lock()
	defer r.mu.Unlock()
	run := r.run
	run.Nodes = append([]NodeResult{}, run.Nodes...)
	return run
}

// Start begins a node test against the internet server in the background; the run keeps the result of the
// browser that started it. Outside the cluster the run ends at once with only that result.
func (r *Runner) Start(server string, browser *Result) (Run, error) {
	r.mu.Lock()
	if r.run.Running {
		r.mu.Unlock()
		return Run{}, ErrRunning
	}
	now := time.Now().UTC()
	run := Run{Running: r.Image != "", StartedAt: &now, Browser: browser, Server: server}
	if !run.Running {
		run.Error = noImage
	}
	r.run = run
	r.mu.Unlock()
	if !run.Running {
		return r.Last(), nil
	}
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), runDeadline)
		defer cancel()
		err := r.measure(ctx, server)
		r.update(func(run *Run) {
			run.Running = false
			if err != nil {
				run.Error = err.Error()
			}
		})
		if err != nil {
			r.Log.Warn("speedtest failed", "err", err)
		}
	}()
	return r.Last(), nil
}

// update changes the kept run.
func (r *Runner) update(change func(run *Run)) {
	r.mu.Lock()
	defer r.mu.Unlock()
	change(&r.run)
}

// measure runs the test:
//  1. removes pods an earlier panel left behind and lists the ready nodes,
//  2. starts a pod that answers the speedtest API on every node; a node whose pod does not start gets the error
//     as its result and the others measure without it,
//  3. node by node starts a pod that measures to the next node's pod and to the internet server; one node at a
//     time, so the nodes do not share the bandwidth they measure,
//  4. removes the pods.
func (r *Runner) measure(ctx context.Context, server string) error {
	r.removePods(ctx)
	defer r.removePods(context.WithoutCancel(ctx))
	nodes, err := r.readyNodes(ctx)
	if err != nil {
		return err
	}
	r.update(func(run *Run) { run.Nodes = plan(nodes, nil) })
	ips, broken := map[string]string{}, map[string]error{}
	for _, n := range nodes {
		if ips[n], err = r.startServer(ctx, n); err != nil {
			broken[n] = fmt.Errorf("the pod did not start: %w", err)
		}
	}
	results := plan(nodes, broken)
	r.update(func(run *Run) { run.Nodes = slices.Clone(results) })
	if len(broken) == len(nodes) {
		return errors.New("no node could start its pod")
	}
	for i, res := range results {
		if broken[res.Node] != nil {
			continue
		}
		servers, targets := []string{server}, []string{"internet"}
		if res.Peer != "" {
			servers, targets = []string{"http://" + ips[res.Peer] + ":" + port, server}, []string{"cluster", "internet"}
		}
		out, err := r.runMeasure(ctx, res.Node, servers, func(l Live) {
			if l.Server < len(targets) {
				now := &Current{Node: res.Node, Target: targets[l.Server], Step: l.Step, Mbps: l.Mbps}
				r.update(func(run *Run) { run.Current = now })
			}
		})
		r.update(func(run *Run) {
			run.Nodes[i] = withOutcomes(res, out, err)
			run.Current = nil
		})
	}
	return nil
}

// plan lists the nodes in the order they measure: each one to the next working node, the last to the first. A broken
// node has its error as the result and is nobody's peer.
func plan(nodes []string, broken map[string]error) []NodeResult {
	results := make([]NodeResult, len(nodes))
	var working []int
	for i, n := range nodes {
		results[i].Node = n
		if err := broken[n]; err != nil {
			results[i].Internet.Error = err.Error()
			continue
		}
		working = append(working, i)
	}
	if len(working) > 1 {
		for k, i := range working {
			results[i].Peer = nodes[working[(k+1)%len(working)]]
		}
	}
	return results
}

// withOutcomes fills in what the measure pod of a node printed: the peer first, if there is one.
func withOutcomes(res NodeResult, out []Outcome, err error) NodeResult {
	if err != nil {
		out = []Outcome{{Error: err.Error()}, {Error: err.Error()}}
	}
	if res.Peer != "" && len(out) > 0 {
		res.Cluster, out = out[0], out[1:]
	}
	if len(out) > 0 {
		res.Internet = out[0]
	}
	return res
}

// readyNodes are the names of the nodes whose kubelet is ready.
func (r *Runner) readyNodes(ctx context.Context) ([]string, error) {
	list, err := r.Kube.Clientset.CoreV1().Nodes().List(ctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	var names []string
	for _, n := range list.Items {
		for _, c := range n.Status.Conditions {
			if c.Type == corev1.NodeReady && c.Status == corev1.ConditionTrue {
				names = append(names, n.Name)
			}
		}
	}
	if len(names) == 0 {
		return nil, errors.New("no node is ready")
	}
	return names, nil
}

// startServer starts the serving pod on node and returns its address once it runs.
func (r *Runner) startServer(ctx context.Context, node string) (string, error) {
	p, err := r.Kube.Clientset.CoreV1().Pods(r.Namespace).Create(ctx, r.pod(node, "serve"), metav1.CreateOptions{})
	if err != nil {
		return "", err
	}
	p, err = r.wait(ctx, p.Name, func(p *corev1.Pod) bool { return p.Status.Phase == corev1.PodRunning })
	if err != nil {
		return "", err
	}
	return p.Status.PodIP, nil
}

// runMeasure runs the measuring pod on node and reads the outcomes from the last line of its log. While the pod
// runs, every poll passes the Live of its last line to live, so the panel shows the rate as it moves.
func (r *Runner) runMeasure(ctx context.Context, node string, servers []string, live func(Live)) ([]Outcome, error) {
	pods := r.Kube.Clientset.CoreV1().Pods(r.Namespace)
	p, err := pods.Create(ctx, r.pod(node, append([]string{"measure"}, servers...)...), metav1.CreateOptions{})
	if err != nil {
		return nil, err
	}
	lastLine := func() ([]byte, report, error) {
		var rep report
		raw, err := pods.GetLogs(p.Name, &corev1.PodLogOptions{TailLines: ptr.To[int64](1)}).DoRaw(ctx)
		if err == nil {
			err = json.Unmarshal(raw, &rep)
		}
		return raw, rep, err
	}
	finished := func(p *corev1.Pod) bool {
		if _, rep, err := lastLine(); p.Status.Phase == corev1.PodRunning && err == nil && rep.Live != nil {
			live(*rep.Live)
		}
		return p.Status.Phase == corev1.PodSucceeded
	}
	if _, err = r.wait(ctx, p.Name, finished); err != nil {
		return nil, err
	}
	raw, rep, err := lastLine()
	if err != nil || rep.Outcomes == nil {
		return nil, fmt.Errorf("reading the result: %s", strings.TrimSpace(string(raw)))
	}
	return rep.Outcomes, nil
}

// wait polls the pod until done reports it ready; a failed pod or podTimeout ends the wait.
func (r *Runner) wait(ctx context.Context, name string, done func(p *corev1.Pod) bool) (*corev1.Pod, error) {
	ctx, cancel := context.WithTimeout(ctx, podTimeout)
	defer cancel()
	for {
		p, err := r.Kube.Clientset.CoreV1().Pods(r.Namespace).Get(ctx, name, metav1.GetOptions{})
		switch {
		case err != nil:
			return nil, err
		case done(p):
			return p, nil
		case p.Status.Phase == corev1.PodFailed:
			return nil, fmt.Errorf("pod failed: %s", cmp.Or(p.Status.Message, p.Status.Reason, "see its log"))
		}
		select {
		case <-ctx.Done():
			return nil, fmt.Errorf("pod not ready after %s", podTimeout)
		case <-time.After(time.Second):
		}
	}
}

// removePods deletes the pods of the test in the panel namespace.
func (r *Runner) removePods(ctx context.Context) {
	pods := r.Kube.Clientset.CoreV1().Pods(r.Namespace)
	selector := labelName + "=" + app.ID + "," + labelPart + "=" + component
	list, err := pods.List(ctx, metav1.ListOptions{LabelSelector: selector})
	if err == nil {
		for _, p := range list.Items {
			now := metav1.DeleteOptions{GracePeriodSeconds: ptr.To[int64](0)}
			err = cmp.Or(client.IgnoreNotFound(pods.Delete(ctx, p.Name, now)), err)
		}
	}
	if err != nil {
		r.Log.Warn("removing the speedtest pods", "err", err)
	}
}

// pod is the pod on node that runs the speedtest command of the panel image with args. It runs on any node (also
// tainted ones) and asks for no CPU limit: a limit would cap the rate it measures.
func (r *Runner) pod(node string, args ...string) *corev1.Pod {
	return &corev1.Pod{
		ObjectMeta: metav1.ObjectMeta{
			GenerateName: app.ID + "-speedtest-",
			Labels:       map[string]string{labelName: app.ID, labelPart: component},
		},
		Spec: corev1.PodSpec{
			NodeName:                     node,
			RestartPolicy:                corev1.RestartPolicyNever,
			ActiveDeadlineSeconds:        ptr.To(int64(runDeadline.Seconds())),
			AutomountServiceAccountToken: ptr.To(false),
			EnableServiceLinks:           ptr.To(false),
			Tolerations:                  []corev1.Toleration{{Operator: corev1.TolerationOpExists}},
			SecurityContext: &corev1.PodSecurityContext{
				RunAsNonRoot: ptr.To(true), RunAsUser: ptr.To[int64](65532), RunAsGroup: ptr.To[int64](65532),
				SeccompProfile: &corev1.SeccompProfile{Type: corev1.SeccompProfileTypeRuntimeDefault},
			},
			Containers: []corev1.Container{{
				Name:  command,
				Image: r.Image,
				Args:  append([]string{command}, args...),
				Resources: corev1.ResourceRequirements{
					Requests: corev1.ResourceList{
						corev1.ResourceCPU:    resource.MustParse("50m"),
						corev1.ResourceMemory: resource.MustParse("32Mi"),
					},
					Limits: corev1.ResourceList{corev1.ResourceMemory: resource.MustParse("64Mi")},
				},
				SecurityContext: &corev1.SecurityContext{
					AllowPrivilegeEscalation: ptr.To(false), ReadOnlyRootFilesystem: ptr.To(true),
					Capabilities: &corev1.Capabilities{Drop: []corev1.Capability{"ALL"}},
				},
			}},
		},
	}
}
