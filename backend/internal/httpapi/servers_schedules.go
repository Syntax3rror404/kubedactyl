package httpapi

import (
	"net/http"
	"time"

	"sigs.k8s.io/controller-runtime/pkg/client"

	"app/api/v1alpha1"
	"app/base/api"
	"app/internal/schedule"
)

// ScheduleView is a schedule with its next and last run.
type ScheduleView struct {
	v1alpha1.Schedule
	NextRunAt  *time.Time `json:"nextRunAt,omitempty"`
	LastRunAt  *time.Time `json:"lastRunAt,omitempty"`
	LastResult string     `json:"lastResult,omitempty"`
	Running    bool       `json:"running"`
}

// ScheduleList lists the schedules of a server.
type ScheduleList struct {
	// Generation of the server spec the list came from.
	Generation int64 `json:"generation"`
	// TimeZone the cron expressions are evaluated in.
	TimeZone string         `json:"timeZone" example:"Europe/Berlin"`
	Items    []ScheduleView `json:"items"`
}

// UpdateSchedulesRequest replaces all schedules of a server.
type UpdateSchedulesRequest struct {
	// Send the generation of the list to reject concurrent edits.
	Generation *int64              `json:"generation,omitempty"`
	Items      []v1alpha1.Schedule `json:"items"`
}

func (a *API) scheduleList(gs *v1alpha1.GameServer) ScheduleList {
	now := time.Now().In(a.Schedules.Location)
	out := ScheduleList{Generation: gs.Generation, TimeZone: a.Schedules.Location.String(), Items: []ScheduleView{}}
	for _, s := range gs.Spec.Schedules {
		v := ScheduleView{Schedule: s, Running: a.Schedules.Running(gs, s.Name)}
		if next := schedule.Next(s.Cron, now); s.Enabled && !next.IsZero() {
			v.NextRunAt = &next
		}
		for _, st := range gs.Status.Schedules {
			if st.Name == s.Name && st.LastRunAt != nil {
				t := st.LastRunAt.Time
				v.LastRunAt, v.LastResult = &t, st.LastResult
			}
		}
		out.Items = append(out.Items, v)
	}
	return out
}

// listSchedules godoc
//
//	@Summary	Schedules of a server
//	@Tags		Schedules
//	@Produce	json
//	@Param		server	path		string	true	"Server name"
//	@Success	200		{object}	ScheduleList
//	@Security	BearerAuth
//	@Router		/servers/{server}/schedules [get]
func (a *API) listSchedules(w http.ResponseWriter, _ *http.Request, gs *v1alpha1.GameServer) {
	api.JSON(w, http.StatusOK, a.scheduleList(gs))
}

// updateSchedules godoc
//
//	@Summary		Replace the schedules of a server
//	@Description	Cron expressions (5 fields or @daily, @hourly, …) use the panel time zone. Tasks run one after
//	@Description	another; the delay waits before a task.
//	@Tags			Schedules
//	@Accept			json
//	@Produce		json
//	@Param			server	path		string					true	"Server name"
//	@Param			body	body		UpdateSchedulesRequest	true	"Schedules"
//	@Success		200		{object}	ScheduleList
//	@Failure		409		{object}	api.ErrorResponse	"server changed"
//	@Failure		422		{object}	api.ErrorResponse
//	@Security		BearerAuth
//	@Router			/servers/{server}/schedules [put]
func (a *API) updateSchedules(w http.ResponseWriter, r *http.Request, gs *v1alpha1.GameServer) {
	var req UpdateSchedulesRequest
	if !a.Decode(w, r, &req) || !a.checkGeneration(w, r, gs, req.Generation) {
		return
	}
	list, err := schedule.Validate(req.Items)
	if err != nil {
		a.Fail(w, r, err)
		return
	}
	patch := client.MergeFromWithOptions(gs.DeepCopy(), client.MergeFromWithOptimisticLock{})
	gs.Spec.Schedules = list
	if err := a.Client.Patch(r.Context(), gs, patch); err != nil {
		a.Fail(w, r, err)
		return
	}
	a.Audit(r, "schedules updated", "server", gs.Name, "count", len(list))
	api.JSON(w, http.StatusOK, a.scheduleList(gs))
}

// runSchedule godoc
//
//	@Summary		Run a schedule now
//	@Description	Starts the tasks in the background (also for disabled schedules).
//	@Tags			Schedules
//	@Param			server		path	string	true	"Server name"
//	@Param			schedule	path	string	true	"Schedule name"
//	@Success		202
//	@Failure		404	{object}	api.ErrorResponse
//	@Failure		409	{object}	api.ErrorResponse	"already running"
//	@Security		BearerAuth
//	@Router			/servers/{server}/schedules/{schedule}/run [post]
func (a *API) runSchedule(w http.ResponseWriter, r *http.Request, gs *v1alpha1.GameServer) {
	if err := a.Schedules.RunNow(r.Context(), gs, r.PathValue("schedule")); err != nil {
		a.Fail(w, r, err)
		return
	}
	a.Audit(r, "schedule started", "server", gs.Name, "schedule", r.PathValue("schedule"))
	w.WriteHeader(http.StatusAccepted)
}
