import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import Card from "../components/ui/Card";

/*
  History page

  Reads the combined chronological feed from GET /history/all
  (backend: history_routes.py) — one card per generation event
  across resumes, cover letters, job matches, portfolios, and
  learning roadmaps. Every event was auto-saved server-side at the
  moment of generation (see history_service.py's save_* helpers
  wired into main.py), so this page needs no writes of its own,
  only reads + delete.
*/

const TYPE_META = {
  resume: { label: "Resume Upload", color: "#818cf8", bg: "rgba(99,102,241,0.1)", border: "rgba(99,102,241,0.28)", route: "/dashboard/analysis" },
  cover_letter: { label: "Cover Letter", color: "#34d399", bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.28)", route: "/dashboard/cover-letter" },
  job_match: { label: "Job Match", color: "#fbbf24", bg: "rgba(251,191,36,0.1)", border: "rgba(251,191,36,0.26)", route: "/dashboard/job-match" },
  portfolio: { label: "Portfolio", color: "#f472b6", bg: "rgba(244,114,182,0.1)", border: "rgba(244,114,182,0.28)", route: "/dashboard/portfolio" },
  roadmap: { label: "Learning Roadmap", color: "#60a5fa", bg: "rgba(96,165,250,0.1)", border: "rgba(96,165,250,0.28)", route: "/dashboard/roadmap" },
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "resume", label: "Resumes" },
  { key: "cover_letter", label: "Cover Letters" },
  { key: "job_match", label: "Job Matches" },
  { key: "portfolio", label: "Portfolios" },
  { key: "roadmap", label: "Roadmaps" },
];

function IconClock() {
  return (
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) +
    " · " + d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function HistoryCard({ item, onDelete, deleting }) {
  const navigate = useNavigate();
  const meta = TYPE_META[item.type] || TYPE_META.resume;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.18 }}
      style={{
        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16,
        padding: "16px 18px", borderRadius: 14,
        background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
        flexWrap: "wrap",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
        <span style={{
          padding: "5px 11px", borderRadius: 999, fontSize: 10.5, fontWeight: 600,
          color: meta.color, background: meta.bg, border: `1px solid ${meta.border}`,
          fontFamily: "'DM Mono', monospace", flexShrink: 0, whiteSpace: "nowrap",
        }}>
          {meta.label}
        </span>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#f1f5f9", marginBottom: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 360 }}>
            {item.title}
          </div>
          {item.subtitle && (
            <div style={{ fontSize: 12, color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 360 }}>
              {item.subtitle}
            </div>
          )}
          <div style={{ fontSize: 11, color: "#475569", fontFamily: "'DM Mono', monospace", marginTop: 3 }}>
            {formatDate(item.date)}
          </div>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        <button
          onClick={() => navigate(meta.route)}
          style={{
            padding: "8px 14px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)",
            background: "rgba(255,255,255,0.03)", color: "#cbd5e1", fontSize: 12, fontWeight: 600, cursor: "pointer",
          }}
        >
          Open
        </button>
        <button
          onClick={() => onDelete(item)}
          disabled={deleting}
          title="Delete"
          style={{
            width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center",
            borderRadius: 10, border: "1px solid rgba(248,113,113,0.25)",
            background: "rgba(248,113,113,0.08)", color: "#f87171",
            cursor: deleting ? "not-allowed" : "pointer", opacity: deleting ? 0.5 : 1,
          }}
        >
          <IconTrash />
        </button>
      </div>
    </motion.div>
  );
}

export default function History() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [deletingId, setDeletingId] = useState(null);

  const loadHistory = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await API.get("/history/all");
      setItems(res.data.items || []);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Couldn't load your history. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      await loadHistory();
    })();
  }, []);

  const handleDelete = async (item) => {
    const key = `${item.type}-${item.id}`;
    setDeletingId(key);
    try {
      await API.delete(`/history/${item.type}/${item.id}`);
      setItems((prev) => prev.filter((i) => !(i.type === item.type && i.id === item.id)));
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Couldn't delete that item. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredItems = useMemo(
    () => (filter === "all" ? items : items.filter((i) => i.type === filter)),
    [items, filter]
  );

  const counts = useMemo(() => {
    const c = { all: items.length };
    for (const item of items) c[item.type] = (c[item.type] || 0) + 1;
    return c;
  }, [items]);

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", marginBottom: 6 }}>
        History
      </h1>
      <p style={{ fontSize: 13, color: "#64748b", marginBottom: 18 }}>
        Everything you've generated — resumes, cover letters, job matches, portfolios, and learning roadmaps — saved automatically as you go.
      </p>

      {error && <p style={{ marginBottom: 14, fontSize: 12.5, color: "#f87171" }}>{error}</p>}

      <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            style={{
              padding: "7px 14px", borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: "pointer",
              border: filter === f.key ? "1px solid var(--accent-active-border)" : "1px solid var(--border-card)",
              background: filter === f.key ? "var(--accent-active-bg)" : "var(--bg-card)",
              color: filter === f.key ? "var(--accent-active-text)" : "#94a3b8",
            }}
          >
            {f.label}{counts[f.key] ? ` (${counts[f.key]})` : ""}
          </button>
        ))}
      </div>

      {loading ? (
        <Card>
          <p style={{ margin: 0, fontSize: 13.5, color: "#64748b" }}>Loading your history…</p>
        </Card>
      ) : filteredItems.length === 0 ? (
        <Card>
          <div style={{ textAlign: "center", padding: "20px 0" }}>
            <div style={{ color: "#475569", marginBottom: 14, display: "flex", justifyContent: "center" }}>
              <IconClock />
            </div>
            <h2 style={{ margin: "0 0 8px", fontSize: 17, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>
              {items.length === 0 ? "Nothing here yet" : "No items match this filter"}
            </h2>
            <p style={{ margin: "0 0 18px", fontSize: 13.5, color: "#64748b" }}>
              {items.length === 0
                ? "Upload a resume or generate a cover letter, job match, portfolio, or roadmap — it'll show up here automatically."
                : "Try a different filter above."}
            </p>
            {items.length === 0 && (
              <button
                onClick={() => navigate("/dashboard/upload")}
                style={{ padding: "10px 18px", borderRadius: 10, border: "none", cursor: "pointer", background: "var(--accent-gradient)", color: "white", fontSize: 13, fontWeight: 600 }}
              >
                Upload Resume
              </button>
            )}
          </div>
        </Card>
      ) : (
        <Card>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <AnimatePresence initial={false}>
              {filteredItems.map((item) => (
                <HistoryCard
                  key={`${item.type}-${item.id}`}
                  item={item}
                  onDelete={handleDelete}
                  deleting={deletingId === `${item.type}-${item.id}`}
                />
              ))}
            </AnimatePresence>
          </div>
        </Card>
      )}
    </div>
  );
}