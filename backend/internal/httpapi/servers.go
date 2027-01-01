package httpapi

import (
	"context"
	"net/http"
	"slices"
	"strings"

	"sigs.k8s.io/controller-runtime/pkg/client"

	"app/api/v1alpha1"
	"app/base/api"
)

// GameServerList is a list of game servers.
type GameServerList struct {
	Items []v1alpha1.GameServer `json:"items"`
}

// serverKey holds the server that the middleware notLocked, requireAccess or requireFilesPod already looked up.
type serverKey struct{}

// withServer passes the server a middleware looked up on to the handlers after it.
func withServer(r *http.Request, gs *v1alpha1.GameServer) *http.Request {
	return r.WithContext(context.WithValue(r.Context(), serverKey{}, gs))
}

// serverOf is the server a middleware looked up (withServer).
func serverOf(r *http.Request) (*v1alpha1.GameServer, bool) {
	gs, ok := r.Context().Value(serverKey{}).(*v1alpha1.GameServer)
	return gs, ok
}

// serverHandler answers a request for one server.
type serverHandler func(w http.ResponseWriter, r *http.Request, gs *v1alpha1.GameServer)

// forServer runs h with the server of the path, when the caller may access it (findServer).
func (a *API) forServer(h serverHandler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		gs, ok := serverOf(r)
		if !ok {
			var err error
			if gs, err = a.findServer(r, r.PathValue("server")); err != nil {
				a.Fail(w, r, err)
				return
			}
		}
		h(w, r, gs)
	}
}

// listServers godoc
//
//	@Summary	List game servers
//	@Tags		Servers
//	@Produce	json
//	@Param		summary	query		bool	false	"Compact list for navigation and the dashboard"
//	@Success	200		{object}	GameServerList
//	@Security	BearerAuth
//	@Router		/servers [get]
func (a *API) listServers(w http.ResponseWriter, r *http.Request) {
	var list v1alpha1.GameServerList
	p := api.PrincipalOf(r)
	var opts []client.ListOption
	if !p.Admin() {
		opts = append(opts, client.InNamespace(home(p)))
	}
	if err := a.Client.List(r.Context(), &list, opts...); err != nil {
		a.Fail(w, r, err)
		return
	}
	list.Items = slices.DeleteFunc(list.Items, func(gs v1alpha1.GameServer) bool {
		return accessTo(p, &gs) == accessNone
	})
	a.prepareServerList(r, list.Items, r.URL.Query().Get("summary") == "true")
	slices.SortFunc(list.Items, func(a, b v1alpha1.GameServer) int {
		return strings.Compare(strings.ToLower(a.Spec.DisplayName), strings.ToLower(b.Spec.DisplayName))
	})
	api.JSON(w, http.StatusOK, GameServerList{Items: list.Items})
}

// prepareServerList applies the same visibility rules to both views. The dashboard
// omits variables, so its frequent polls never need to fetch the egg catalog.
func (a *API) prepareServerList(r *http.Request, items []v1alpha1.GameServer, summary bool) {
	p := api.PrincipalOf(r)
	var eggs map[string]*v1alpha1.Egg
	var domain string
	if !p.Admin() {
		domain = a.externalDomain(r.Context())
		if !summary && !subuser(p) {
			eggs = a.eggsByName(r.Context())
		}
	}
	for i := range items {
		gs := &items[i]
		if summary {
			gs.ManagedFields, gs.Annotations = nil, nil
			gs.Spec.Environment, gs.Spec.Startup, gs.Spec.StartupName = nil, "", ""
			gs.Spec.Schedules, gs.Status.Schedules = nil, nil
		}
		visibleServer(p, gs, eggs[gs.Spec.EggRef], domain)
	}
}

// getServer godoc
//
//	@Summary	Get a game server
//	@Tags		Servers
//	@Produce	json
//	@Param		server	path		string	true	"Server name"
//	@Success	200		{object}	v1alpha1.GameServer
//	@Failure	404		{object}	api.ErrorResponse
//	@Security	BearerAuth
//	@Router		/servers/{server} [get]
func (a *API) getServer(w http.ResponseWriter, r *http.Request, gs *v1alpha1.GameServer) {
	p := api.PrincipalOf(r)
	if !p.Admin() {
		var e *v1alpha1.Egg
		if !subuser(p) {
			e, _ = a.Eggs.Get(r.Context(), gs.Spec.EggRef) // no egg means no visible variables
		}
		visibleServer(p, gs, e, a.externalDomain(r.Context()))
	}
	api.JSON(w, http.StatusOK, gs)
}

// externalDomain is shown to users instead of the load balancer IP (read on every poll, so from
// the settings cache).
func (a *API) externalDomain(ctx context.Context) string {
	set, err := a.Settings.Current(ctx)
	if err != nil {
		a.Log.Warn("reading panel settings", "err", err)
		return ""
	}
	return set.ExternalDomain
}

// deleteServer godoc
//
//	@Summary		Delete a game server
//	@Description	Deletes the server including its data volume.
//	@Tags			Servers
//	@Param			server	path	string	true	"Server name"
//	@Success		204
//	@Security		BearerAuth
//	@Router			/servers/{server} [delete]
func (a *API) deleteServer(w http.ResponseWriter, r *http.Request, gs *v1alpha1.GameServer) {
	a.Done(w, r, a.Client.Delete(r.Context(), gs), "server deleted", "server", gs.Name)
}
