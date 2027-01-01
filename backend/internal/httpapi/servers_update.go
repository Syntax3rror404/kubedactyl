package httpapi

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"net/http"
	"strings"

	"k8s.io/utils/ptr"
	"sigs.k8s.io/controller-runtime/pkg/client"

	"app/api/v1alpha1"
	"app/base/api"
	"app/base/validation"
	"app/internal/appsettings"
	"app/internal/appusers"
	"app/internal/gameserver"
)

// UpdateServerRequest changes a game server; omitted fields stay unchanged.
// Runtime changes (image, startup, variables, memory, CPU) apply on the next start.
type UpdateServerRequest struct {
	// Generation of the server spec the form was based on. Status updates do not change it.
	Generation  *int64  `json:"generation,omitempty"`
	DisplayName *string `json:"displayName,omitempty"`
	Image       *string `json:"image,omitempty"`
	Startup     *string `json:"startup,omitempty"`
	// StartupName picks one of the egg's startup commands. Empty: the egg's default. Owners may change it.
	StartupName *string           `json:"startupName,omitempty"`
	Environment map[string]string `json:"environment,omitempty"`
	MemoryMiB   *int64            `json:"memoryMiB,omitempty"`
	CPUMillis   *int64            `json:"cpuMillis,omitempty"`
	DiskMiB     *int64            `json:"diskMiB,omitempty"`
	Ports       []int32           `json:"ports,omitempty"`
	// ServiceType ClusterIP publishes the server only inside the cluster (when the settings allow
	// it; a fixed IP is cleared), LoadBalancer gives it an address of its pool again. Users may change it.
	ServiceType *v1alpha1.ServiceType `json:"serviceType,omitempty" enums:"LoadBalancer,ClusterIP"`
	// LoadBalancerPool moves the server to another enabled pool (its address changes).
	// Users may change it; a fixed IP is cleared unless a new one is given.
	LoadBalancerPool *string `json:"loadBalancerPool,omitempty"`
	// LoadBalancerIP fixes the address: one IP, or one per IP family separated by a comma.
	LoadBalancerIP *string `json:"loadBalancerIP,omitempty"`
	// ExternalTrafficPolicy of the service. Admins only.
	ExternalTrafficPolicy *v1alpha1.TrafficPolicy `json:"externalTrafficPolicy,omitempty" enums:"Local,Cluster"`
	// IPv6 also asks for an IPv6 address. Only with a dual stack cluster. Admins only.
	IPv6               *bool  `json:"ipv6,omitempty"`
	CrashRestart       *bool  `json:"crashRestart,omitempty"`
	StopTimeoutSeconds *int64 `json:"stopTimeoutSeconds,omitempty"`
	// SharedWith replaces the subusers of the owner who see the server. Owners may change it.
	SharedWith *[]v1alpha1.ServerShare `json:"sharedWith,omitempty"`
}

// Validate checks the fixed values; everything else is checked against the server and its egg.
func (req UpdateServerRequest) Validate() error {
	errs := validation.Errors{}
	// A field that is sent needs a value: empty is none of them.
	errs.Require("serviceType", req.ServiceType == nil || *req.ServiceType != "")
	errs.Require("externalTrafficPolicy", req.ExternalTrafficPolicy == nil || *req.ExternalTrafficPolicy != "")
	checkService(errs, ptr.Deref(req.ServiceType, ""), ptr.Deref(req.ExternalTrafficPolicy, ""))
	return errs.OrNil()
}

// An editor may be open for several polls. Only a spec change invalidates the version it reviewed.
func (a *API) checkGeneration(
	w http.ResponseWriter, r *http.Request, gs *v1alpha1.GameServer, expected *int64,
) bool {
	if expected == nil || *expected == gs.Generation {
		return true
	}
	a.Fail(w, r, api.Conflict(errors.New("the server configuration changed, review it before saving")))
	return false
}

// updateServer godoc
//
//	@Summary		Update a game server
//	@Description	Runtime settings apply on the next start. Disk can only grow.
//	@Tags			Servers
//	@Accept			json
//	@Produce		json
//	@Param			server	path		string				true	"Server name"
//	@Param			body	body		UpdateServerRequest	true	"Changes"
//	@Success		200		{object}	v1alpha1.GameServer
//	@Failure		409		{object}	api.ErrorResponse	"server changed"
//	@Failure		422		{object}	api.ErrorResponse
//	@Security		BearerAuth
//	@Router			/servers/{server} [patch]
func (a *API) updateServer(w http.ResponseWriter, r *http.Request, gs *v1alpha1.GameServer) {
	var req UpdateServerRequest
	if !a.Decode(w, r, &req) {
		return
	}
	if !a.checkGeneration(w, r, gs, req.Generation) {
		return
	}
	e, ok := a.loadEgg(w, r, gs.Spec.EggRef)
	if !ok {
		return
	}
	p := api.PrincipalOf(r)
	if !p.Admin() {
		if err := checkUserUpdate(&req, gs, e); err != nil {
			a.Fail(w, r, err)
			return
		}
	}
	patch := client.MergeFromWithOptions(gs.DeepCopy(), client.MergeFromWithOptimisticLock{})
	if err := a.applyServerUpdate(r.Context(), &req, gs, e); err != nil {
		a.Fail(w, r, err)
		return
	}
	if err := a.Client.Patch(r.Context(), gs, patch); err != nil {
		a.Fail(w, r, err)
		return
	}
	a.Audit(r, "server updated", "server", gs.Name)
	a.Ops.Trigger(gs.Namespace, gs.Name)
	api.JSON(w, http.StatusOK, visibleServer(p, gs, e, a.externalDomain(r.Context())))
}

// applyServerUpdate applies the fields of the request to the server spec and validates them.
func (a *API) applyServerUpdate(
	ctx context.Context, req *UpdateServerRequest, gs *v1alpha1.GameServer, e *v1alpha1.Egg,
) error {
	s := &gs.Spec
	applyGeneral(req, s)
	if err := applyStartup(req, s, e); err != nil {
		return err
	}
	if err := applyEnvironment(req, s, e); err != nil {
		return err
	}
	if err := applyResources(req, s); err != nil {
		return err
	}
	if err := a.applySharing(ctx, req, gs); err != nil {
		return err
	}
	return a.applyNetwork(ctx, req, s)
}

// applySharing sets the subusers who see the server; each must be a subuser of the server's owner, once.
func (a *API) applySharing(ctx context.Context, req *UpdateServerRequest, gs *v1alpha1.GameServer) error {
	if req.SharedWith == nil {
		return nil
	}
	shares := []v1alpha1.ServerShare{}
	seen := map[string]bool{}
	for _, s := range *req.SharedWith {
		var err error
		if s.Access, err = appusers.CheckAccess(s.Access); err != nil {
			return validation.Field("sharedWith", fmt.Errorf("%s: %w", s.User, err))
		}
		if seen[s.User] {
			return validation.Field("sharedWith", fmt.Errorf("%s is listed twice", s.User))
		}
		u := &v1alpha1.User{}
		err = a.Reader.Get(ctx, client.ObjectKey{Namespace: a.Opts.Namespace, Name: s.User}, u)
		if client.IgnoreNotFound(err) != nil {
			return err
		}
		if err != nil || !appusers.Subuser(u) || appusers.Home(u) != gs.Namespace {
			return validation.Field("sharedWith", fmt.Errorf("%s is no subuser of the server's owner", s.User))
		}
		seen[s.User] = true
		shares = append(shares, s)
	}
	gs.Spec.SharedWith = shares
	return nil
}

// applyGeneral sets name, image, crash restart and stop timeout.
func applyGeneral(req *UpdateServerRequest, s *v1alpha1.GameServerSpec) {
	if req.DisplayName != nil && strings.TrimSpace(*req.DisplayName) != "" {
		s.DisplayName = strings.TrimSpace(*req.DisplayName)
	}
	if req.Image != nil && *req.Image != "" {
		s.Image = *req.Image
	}
	if req.CrashRestart != nil {
		s.CrashRestart = req.CrashRestart
	}
	if req.StopTimeoutSeconds != nil {
		s.StopTimeoutSeconds = max(*req.StopTimeoutSeconds, 1)
	}
}

// applyStartup sets the server's own startup command and the egg startup command it picks.
func applyStartup(req *UpdateServerRequest, s *v1alpha1.GameServerSpec, e *v1alpha1.Egg) error {
	if req.Startup != nil {
		s.Startup = *req.Startup
	}
	if req.StartupName != nil {
		if err := gameserver.ValidateStartupName(e, *req.StartupName); err != nil {
			return err
		}
		s.StartupName = *req.StartupName
	}
	return nil
}

// applyEnvironment merges the given variables and checks all of them against the egg rules.
func applyEnvironment(req *UpdateServerRequest, s *v1alpha1.GameServerSpec, e *v1alpha1.Egg) error {
	if req.Environment == nil {
		return nil
	}
	if s.Environment == nil {
		s.Environment = map[string]string{}
	}
	maps.Copy(s.Environment, req.Environment)
	return gameserver.ValidateVariables(e, s.Environment)
}

// applyResources sets memory, CPU and disk (the volume can only grow) and the ports.
func applyResources(req *UpdateServerRequest, s *v1alpha1.GameServerSpec) error {
	if req.MemoryMiB != nil {
		s.Resources.MemoryMiB = *req.MemoryMiB
	}
	if req.CPUMillis != nil {
		s.Resources.CPUMillis = *req.CPUMillis
	}
	if req.DiskMiB != nil {
		if *req.DiskMiB < s.Resources.DiskMiB {
			return validation.Field("diskMiB", errors.New("disk size cannot be reduced"))
		}
		s.Resources.DiskMiB = *req.DiskMiB
	}
	if err := gameserver.ValidateResources(s.Resources); err != nil {
		return err
	}
	if req.Ports != nil {
		if err := gameserver.ValidatePorts(req.Ports); err != nil {
			return err
		}
		s.Ports = req.Ports
	}
	return nil
}

// applyNetwork changes how the server is reached. The steps run in this order, so a fixed IP the request names
// survives the resets before it:
//  1. Pool: another enabled pool; the fixed IP of the old pool goes.
//  2. Service type: ClusterIP (in the cluster only) has no fixed IP either.
//  3. Values: fixed IP, external traffic policy and IPv6 as requested.
//  4. Checks: ClusterIP only where the settings allow it and without a fixed IP; a fixed IP inside the pool.
func (a *API) applyNetwork(ctx context.Context, req *UpdateServerRequest, s *v1alpha1.GameServerSpec) error {
	set, err := a.Settings.Current(ctx)
	if err != nil {
		return err
	}
	// 1. Pool
	if req.LoadBalancerPool != nil && *req.LoadBalancerPool != s.LoadBalancerPool {
		if *req.LoadBalancerPool == "" {
			return validation.Field("loadBalancerPool", errors.New("select a load balancer pool"))
		}
		_, err = appsettings.Choose(*req.LoadBalancerPool, "", set.LoadBalancerPools, "load balancer pool")
		if err != nil {
			return err
		}
		s.LoadBalancerPool = *req.LoadBalancerPool
		s.LoadBalancerIP = ""
	}
	// 2. Service type
	if req.ServiceType != nil && *req.ServiceType != s.ServiceType {
		s.ServiceType = *req.ServiceType
		if s.ServiceType == v1alpha1.ServiceClusterIP {
			s.LoadBalancerIP = ""
		}
	}
	// 3. Values
	if req.LoadBalancerIP != nil {
		s.LoadBalancerIP = *req.LoadBalancerIP
	}
	if req.ExternalTrafficPolicy != nil {
		s.ExternalTrafficPolicy = *req.ExternalTrafficPolicy
	}
	if req.IPv6 != nil {
		s.IPv6 = *req.IPv6
	}
	// 4. Checks
	if req.ServiceType != nil || req.LoadBalancerIP != nil {
		if err := checkServiceType(set, s.ServiceType, s.LoadBalancerIP); err != nil {
			return err
		}
	}
	if req.LoadBalancerIP != nil || req.LoadBalancerPool != nil {
		return a.checkPoolIP(ctx, s.LoadBalancerPool, s.LoadBalancerIP)
	}
	return nil
}

// checkServiceType allows ClusterIP servers only when the settings do, and without a fixed IP.
func checkServiceType(set v1alpha1.PanelSettingsSpec, typ v1alpha1.ServiceType, ips string) error {
	if typ != v1alpha1.ServiceClusterIP {
		return nil
	}
	if !set.AllowClusterIP {
		return validation.Field("serviceType", fmt.Errorf("service type ClusterIP %w", appsettings.ErrNotEnabled))
	}
	if ips != "" {
		return validation.Field("loadBalancerIP", errors.New("a server without load balancer has no fixed IP"))
	}
	return nil
}

// checkPoolIP verifies that the fixed IPs (one per IP family, separated by a comma) are valid
// and inside the pool.
func (a *API) checkPoolIP(ctx context.Context, pool, ips string) error {
	if ips == "" {
		return nil
	}
	addrs, err := gameserver.ParseIPs(ips)
	if err != nil {
		return validation.Field("loadBalancerIP", errors.New("invalid load balancer IP"))
	}
	if len(addrs) > 2 || len(addrs) == 2 && gameserver.IPFamily(addrs[0]) == gameserver.IPFamily(addrs[1]) {
		return validation.Field("loadBalancerIP", errors.New("give at most one IP per IP family"))
	}
	if pool == "" {
		return nil
	}
	p, err := appsettings.GetPool(ctx, a.Reader, pool)
	if err != nil {
		return err
	}
	for _, addr := range addrs {
		if !p.Contains(addr.String()) {
			err := fmt.Errorf("%s is not in pool %s (%s)", addr, pool, strings.Join(p.Blocks, ", "))
			return validation.Field("loadBalancerIP", err)
		}
	}
	return nil
}
