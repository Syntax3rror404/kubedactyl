package api

import (
	"net/http"

	"app/base/speedtest"
	"app/base/validation"
)

// registerSpeedtest adds the speed test to m (mounted at /api) and adm (its Admin group). The speed test of the
// browser sends many requests within seconds: they do not count against the request limit.
func (a *API) registerSpeedtest(m, adm *Mux) {
	adm.Handle("GET /speedtest", a.getSpeedtest)
	adm.Handle("POST /speedtest", a.startSpeedtest)
	browser := m.With(a.authenticate, a.Guard(requireOwnPassword), a.Guard(requireAdmin))
	browser.Handle("GET /speedtest/__down", a.getSpeedtestDown)
	browser.Handle("POST /speedtest/__up", a.postSpeedtestUp)
}

// getSpeedtestDown godoc
//
//	@Summary		Speed test download
//	@Description	Random bytes for the speed test of the browser, at most 8000000. Like the speed test API of
//	@Description	Cloudflare. Does not count against the request limit.
//	@Tags			Speed test
//	@Produce		octet-stream
//	@Param			bytes	query	int	true	"How many bytes"
//	@Success		200		{file}	binary
//	@Security		BearerAuth
//	@Router			/speedtest/__down [get]
func (a *API) getSpeedtestDown(w http.ResponseWriter, r *http.Request) { speedtest.Down(w, r) }

// postSpeedtestUp godoc
//
//	@Summary		Speed test upload
//	@Description	Reads and drops the body for the speed test of the browser. Like the speed test API of
//	@Description	Cloudflare. Does not count against the request limit.
//	@Tags			Speed test
//	@Accept			octet-stream
//	@Success		204
//	@Security		BearerAuth
//	@Router			/speedtest/__up [post]
func (a *API) postSpeedtestUp(w http.ResponseWriter, r *http.Request) { speedtest.Up(w, r) }

// getSpeedtest godoc
//
//	@Summary		Node speed test
//	@Description	The last speed test of the nodes; nodes without result are still to come while it runs.
//	@Tags			Speed test
//	@Produce		json
//	@Success		200	{object}	speedtest.Run
//	@Security		BearerAuth
//	@Router			/speedtest [get]
func (a *API) getSpeedtest(w http.ResponseWriter, _ *http.Request) {
	JSON(w, http.StatusOK, a.Speedtest.Last())
}

// StartSpeedtestRequest is what the browser measured against the panel right before; the run keeps it.
type StartSpeedtestRequest struct {
	Browser *speedtest.Result `json:"browser,omitempty" extensions:"x-nullable"`
}

// Validate refuses a browser result with a negative value.
func (req StartSpeedtestRequest) Validate() error {
	errs := validation.Errors{}
	if b := req.Browser; b != nil && min(b.DownloadMbps, b.UploadMbps, b.LatencyMs, b.JitterMs) < 0 {
		errs["browser"] = "No negative values."
	}
	return errs.OrNil()
}

// startSpeedtest godoc
//
//	@Summary		Start the node speed test
//	@Description	Every ready node measures to the next node and to the internet server of the settings, one
//	@Description	node after the other, in short-lived pods of the panel image in the panel namespace. The run keeps
//	@Description	the result of the browser, if given; a panel outside the cluster keeps only that.
//	@Tags			Speed test
//	@Accept			json
//	@Produce		json
//	@Param			body	body		StartSpeedtestRequest	false	"What the browser measured"
//	@Success		202		{object}	speedtest.Run
//	@Failure		409		{object}	ErrorResponse	"A test runs"
//	@Security		BearerAuth
//	@Router			/speedtest [post]
func (a *API) startSpeedtest(w http.ResponseWriter, r *http.Request) {
	var req StartSpeedtestRequest
	if !a.DecodeOptional(w, r, &req) {
		return
	}
	spec, err := a.Settings.Current(r.Context())
	if err != nil {
		a.Fail(w, r, err)
		return
	}
	run, err := a.Speedtest.Start(spec.SpeedtestServer, req.Browser)
	if err != nil {
		a.Fail(w, r, Conflict(err))
		return
	}
	a.Audit(r, "speed test started", "server", spec.SpeedtestServer)
	JSON(w, http.StatusAccepted, run)
}
