package httpapi

import (
	"io"
	"net/http"
	"path"

	"sigs.k8s.io/controller-runtime/pkg/client"

	"app/api/v1alpha1"
	"app/base/api"
	"app/internal/files"
)

// maxEditableSize is the largest file the editor opens.
const maxEditableSize = 5 << 20

// FileList is a directory listing.
type FileList struct {
	Directory string        `json:"directory" example:"/"`
	Items     []files.Entry `json:"items"`
}

// filesHandler answers a request for the files of one server; deny is the egg's file_denylist.
type filesHandler func(w http.ResponseWriter, r *http.Request, ref files.Ref, deny []string)

// forFiles runs h with the files of the server of the path. A server whose egg is gone has no file_denylist; when
// the egg cannot be read, the request fails.
func (a *API) forFiles(h filesHandler) http.HandlerFunc {
	return a.forServer(func(w http.ResponseWriter, r *http.Request, gs *v1alpha1.GameServer) {
		e, err := a.Eggs.Get(r.Context(), gs.Spec.EggRef)
		if client.IgnoreNotFound(err) != nil {
			a.Fail(w, r, err)
			return
		}
		h(w, r, files.RefOf(gs), e.Spec.FileDenylist)
	})
}

// cleanDir turns a directory from a request into an absolute, clean path below the server root.
func cleanDir(dir string) string { return path.Clean("/" + dir) }

// inRoot returns the path of an entry inside the directory root.
func inRoot(root, name string) string { return path.Join("/", root, name) }

// listFiles godoc
//
//	@Summary	List a directory
//	@Tags		Files
//	@Produce	json
//	@Param		server		path		string	true	"Server name"
//	@Param		directory	query		string	false	"Directory relative to the server root"	default(/)
//	@Success	200			{object}	FileList
//	@Security	BearerAuth
//	@Router		/servers/{server}/files/list [get]
func (a *API) listFiles(w http.ResponseWriter, r *http.Request, ref files.Ref, deny []string) {
	dir := cleanDir(r.URL.Query().Get("directory"))
	items, err := a.Files.Manager.List(r.Context(), ref, dir, deny)
	if err != nil {
		a.Fail(w, r, err)
		return
	}
	api.JSON(w, http.StatusOK, FileList{Directory: dir, Items: items})
}

// readFile godoc
//
//	@Summary	Read a file (max. 5 MiB)
//	@Tags		Files
//	@Produce	plain
//	@Param		server	path		string	true	"Server name"
//	@Param		file	query		string	true	"File path"
//	@Success	200		{string}	string
//	@Failure	413		{object}	api.ErrorResponse
//	@Security	BearerAuth
//	@Router		/servers/{server}/files/contents [get]
func (a *API) readFile(w http.ResponseWriter, r *http.Request, ref files.Ref, deny []string) {
	file := r.URL.Query().Get("file")
	data, err := a.Files.Manager.Read(r.Context(), ref, file, maxEditableSize, deny)
	if err != nil {
		a.Fail(w, r, err)
		return
	}
	a.Audit(r, "file read", "server", ref.Name, "file", file)
	api.Data(w, http.StatusOK, "text/plain; charset=utf-8", data)
}

// downloadFile godoc
//
//	@Summary	Download a file
//	@Tags		Files
//	@Produce	octet-stream
//	@Param		server	path	string	true	"Server name"
//	@Param		file	query	string	true	"File path"
//	@Success	200
//	@Security	BearerAuth
//	@Router		/servers/{server}/files/download [get]
func (a *API) downloadFile(w http.ResponseWriter, r *http.Request, ref files.Ref, deny []string) {
	file := r.URL.Query().Get("file")
	// The request context ends the copy in the files pod when the browser cancels the download.
	err := a.Download(w, r, path.Base(file), func(out io.Writer) error {
		return a.Files.Manager.Download(r.Context(), ref, file, out, deny)
	})
	if err == nil {
		a.Audit(r, "file downloaded", "server", ref.Name, "file", file)
	}
}
