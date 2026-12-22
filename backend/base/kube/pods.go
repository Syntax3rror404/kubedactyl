package kube

import corev1 "k8s.io/api/core/v1"

// NonRoot is the security context of the panel's own pods: the user of the panel image and the default seccomp
// profile.
func NonRoot() *corev1.PodSecurityContext {
	return &corev1.PodSecurityContext{
		RunAsNonRoot: new(true), RunAsUser: new(int64(65532)), RunAsGroup: new(int64(65532)),
		SeccompProfile: &corev1.SeccompProfile{Type: corev1.SeccompProfileTypeRuntimeDefault},
	}
}

// NoPrivileges is the security context of their containers: no capabilities and a read-only root filesystem.
func NoPrivileges() *corev1.SecurityContext {
	return &corev1.SecurityContext{
		AllowPrivilegeEscalation: new(false), ReadOnlyRootFilesystem: new(true),
		Capabilities: &corev1.Capabilities{Drop: []corev1.Capability{"ALL"}},
	}
}
