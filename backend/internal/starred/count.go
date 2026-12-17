package starred

import (
	"log/slog"
	"math"
	"net/http"
	"strconv"
	"strings"

	"github.com/Adeel0-0/sefgh-nextjs-main/backend/internal/supabaserest"
)

// CountHandler answers GET /api/repo/starred/count (PERF-002, R-294,
// contracts/repo-starred-count): how many repositories the signed-in user
// has saved, the same rows GET /api/repo/starred lists, without reading them
// and without asking GitHub. Home shows this number; before, it fetched the
// whole list, which checks every row with GitHub, and kept only its length.
//
// It has no GitHub client, so it cannot reach GitHub. The database is asked
// as the caller with the caller's own token, as the list is.
type CountHandler struct {
	// User, Database, SupabaseURL, SupabaseKey and Logger are as in Handler.
	User                     func(*http.Request) (id, session string, status int)
	Database                 *http.Client
	SupabaseURL, SupabaseKey string
	Logger                   *slog.Logger
}

// countFailed is the sentence a count the database could not give answers.
// The browser shows the count as unavailable, never as 0.
const countFailed = "Failed to count starred repositories"

func (h *CountHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	logs := &Handler{Logger: h.Logger} // its fail: stage and status only
	db := supabaserest.Client{HTTP: h.Database, URL: h.SupabaseURL, Key: h.SupabaseKey}
	if !db.Configured() {
		logs.fail(w, "settings", 0, nil, "Internal server error")
		return
	}
	userID, session, status := h.User(r)
	if status != 200 {
		write(w, 401, nil, []byte(`{"error":"Unauthorized"}`))
		return
	}
	// The list's rows: .from("repo_collections").eq("user_id", id). A HEAD
	// with Prefer: count=exact returns no rows, only Content-Range's total,
	// which the Data API's maximum rows per request does not limit.
	query := strings.Join([]string{
		supabaserest.Param("select", "*"),
		supabaserest.Param("user_id", "eq."+userID),
	}, "&")
	count, ok := db.Count(r.Context(), session, "repo_collections", query)
	// "*/*" (no count computed) parses as NaN: no count, not 0.
	if !ok || math.IsNaN(count) || math.IsInf(count, 0) || count < 0 || count != math.Trunc(count) {
		logs.fail(w, "count", 0, nil, countFailed)
		return
	}
	body := `{"count":` + strconv.FormatFloat(count, 'f', -1, 64) + `}`
	write(w, 200, http.Header{"Cache-Control": {"private, no-store"}}, []byte(body))
}
