import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import API from "../services/api";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";

const CATEGORY_META = {
  technical: { label: "Technical", color: "#818cf8" },
  project: { label: "Project", color: "#a78bfa" },
  behavioral: { label: "Behavioral", color: "#34d399" },
  hr: { label: "HR", color: "#fbbf24" },
  company: { label: "Company-Specific", color: "#f472b6" },
  coding: { label: "Coding", color: "#60a5fa" },
  system_design: { label: "System Design", color: "#f97316" },
};

function getDifficultyColor(d) {
  if (d === "Easy") return { main: "#34d399", bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.25)" };
  if (d === "Medium") return { main: "#fbbf24", bg: "rgba(251,191,36,0.1)", border: "rgba(251,191,36,0.25)" };
  return { main: "#f87171", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.25)" };
}

async function copyToClipboard(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

function QuestionCard({ q, index, qid, bookmarked, completed, onToggleBookmark, onToggleCompleted }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const diffColors = getDifficultyColor(q.difficulty);

  const handleCopy = async (e) => {
    e.stopPropagation();
    const parts = [q.question];
    if (q.ideal_answer) parts.push("Expected answer: " + q.ideal_answer);
    if (q.common_mistakes) parts.push("Common mistakes: " + q.common_mistakes);
    if (q.preparation_tips) parts.push("Preparation tip: " + q.preparation_tips);
    const ok = await copyToClipboard(parts.join("\n\n"));
    if (ok) { setCopied(true); setTimeout(() => setCopied(false), 1500); }
  };

  return (
    <div style={{
      borderRadius: 12, background: "rgba(255,255,255,0.03)",
      border: completed ? "1px solid rgba(52,211,153,0.25)" : "1px solid rgba(255,255,255,0.08)",
      overflow: "hidden",
    }}>
      <div
        onClick={() => setOpen((o) => !o)}
        style={{ width: "100%", display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, padding: "14px 16px", cursor: "pointer" }}
      >
        <div style={{ display: "flex", gap: 10, flex: 1 }}>
          <span style={{ fontSize: 12, color: "#64748b", fontFamily: "'DM Mono', monospace", flexShrink: 0, marginTop: 1 }}>
            {String(index + 1).padStart(2, "0")}
          </span>
          <span style={{ fontSize: 13.5, color: completed ? "#64748b" : "#e2e8f0", textDecoration: completed ? "line-through" : "none" }}>
            {q.question}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <span style={{ padding: "3px 9px", borderRadius: 999, fontSize: 10.5, fontWeight: 600, color: diffColors.main, background: diffColors.bg, border: "1px solid " + diffColors.border, fontFamily: "'DM Mono', monospace", whiteSpace: "nowrap" }}>
            {q.difficulty}
          </span>
          {q.estimated_time && (
            <span style={{ fontSize: 10.5, color: "#64748b", fontFamily: "'DM Mono', monospace" }}>{q.estimated_time}</span>
          )}
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            style={{ overflow: "hidden" }}
          >
            <div style={{ padding: "0 16px 14px 38px" }}>
              {q.ideal_answer && (
                <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "#94a3b8", lineHeight: 1.6 }}>
                  <span style={{ color: "#818cf8", fontWeight: 600 }}>Expected answer: </span>{q.ideal_answer}
                </p>
              )}
              {q.common_mistakes && (
                <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "#94a3b8", lineHeight: 1.6 }}>
                  <span style={{ color: "#f87171", fontWeight: 600 }}>Common mistakes: </span>{q.common_mistakes}
                </p>
              )}
              {q.preparation_tips && (
                <p style={{ margin: "0 0 12px", fontSize: 12.5, color: "#94a3b8", lineHeight: 1.6 }}>
                  <span style={{ color: "#34d399", fontWeight: 600 }}>Preparation tip: </span>{q.preparation_tips}
                </p>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={handleCopy} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid " + (copied ? "rgba(52,211,153,0.35)" : "rgba(255,255,255,0.1)"), background: copied ? "rgba(52,211,153,0.1)" : "rgba(255,255,255,0.04)", color: copied ? "#34d399" : "#94a3b8", fontSize: 11.5, cursor: "pointer" }}>
                  {copied ? "Copied" : "Copy"}
                </button>
                <button onClick={(e) => { e.stopPropagation(); onToggleBookmark(qid); }} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid " + (bookmarked ? "rgba(251,191,36,0.35)" : "rgba(255,255,255,0.1)"), background: bookmarked ? "rgba(251,191,36,0.1)" : "rgba(255,255,255,0.04)", color: bookmarked ? "#fbbf24" : "#94a3b8", fontSize: 11.5, cursor: "pointer" }}>
                  {bookmarked ? "★ Bookmarked" : "☆ Bookmark"}
                </button>
                <button onClick={(e) => { e.stopPropagation(); onToggleCompleted(qid); }} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid " + (completed ? "rgba(52,211,153,0.35)" : "rgba(255,255,255,0.1)"), background: completed ? "rgba(52,211,153,0.1)" : "rgba(255,255,255,0.04)", color: completed ? "#34d399" : "#94a3b8", fontSize: 11.5, cursor: "pointer" }}>
                  {completed ? "✓ Completed" : "Mark Completed"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function InterviewPrepPage() {
  const { resume, jobText } = useResume();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState(null);
  const [activeTab, setActiveTab] = useState("technical");
  const [error, setError] = useState("");
  const [bookmarks, setBookmarks] = useState({});
  const [completed, setCompleted] = useState({});

  const handleGenerate = async () => {
    if (!resume) return;
    setLoading(true);
    setError("");
    setQuestions(null);

    try {
      const res = await API.post("/generate-questions", { resume, job_text: jobText || "", per_category: 6 });
      if (res.data?.success === false) {
        setError(res.data.error || "Something went wrong.");
      } else {
        setQuestions(res.data.questions);
        setActiveTab("technical");
      }
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const toggleBookmark = (qid) => setBookmarks((b) => ({ ...b, [qid]: !b[qid] }));
  const toggleCompleted = (qid) => setCompleted((c) => ({ ...c, [qid]: !c[qid] }));

  if (!resume) {
    return (
      <Card>
        <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>No resume loaded yet</h2>
        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "#64748b" }}>Upload a resume to generate interview questions.</p>
        <button onClick={() => navigate("/dashboard/upload")} style={{ padding: "10px 18px", borderRadius: 10, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 13, fontWeight: 600 }}>
          Upload Resume
        </button>
      </Card>
    );
  }

  const categories = questions ? Object.keys(questions) : [];
  const activeQuestions = questions?.[activeTab] || [];

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", marginBottom: 18 }}>
        Interview Prep
      </h1>

      <Card style={{ marginBottom: 18 }}>
        <p style={{ margin: "0 0 14px", fontSize: 13, color: "#94a3b8" }}>
          Questions generated from your resume's skills and projects{jobText?.trim() ? ", plus company-specific questions from the pasted job description." : "."}
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button onClick={handleGenerate} disabled={loading} style={{ padding: "11px 20px", borderRadius: 10, border: "none", cursor: loading ? "not-allowed" : "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 13, fontWeight: 600, opacity: loading ? 0.7 : 1 }}>
            {loading ? "Generating…" : "Generate Questions"}
          </button>
          <button onClick={() => navigate("/dashboard/interview-practice")} style={{ padding: "11px 20px", borderRadius: 10, border: "1px solid rgba(99,102,241,0.3)", background: "rgba(99,102,241,0.08)", color: "#a5b4fc", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
            Practice with Chat →
          </button>
        </div>
        <p style={{ margin: "10px 0 0", fontSize: 11.5, color: "#64748b" }}>
          Want to actually rehearse instead of just reading questions? Practice with Chat asks one at a time and checks how well your answer covers the key ideas.
        </p>
        {error && <p style={{ marginTop: 12, fontSize: 12.5, color: "#f87171" }}>{error}</p>}
      </Card>

      {questions && !loading && (
        <Card>
          <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
            {categories.map((cat) => {
              const meta = CATEGORY_META[cat] || { label: cat, color: "#818cf8" };
              const active = activeTab === cat;
              return (
                <button key={cat} onClick={() => setActiveTab(cat)} style={{
                  padding: "8px 14px", borderRadius: 10,
                  border: "1px solid " + (active ? meta.color + "55" : "rgba(255,255,255,0.08)"),
                  background: active ? meta.color + "1a" : "rgba(255,255,255,0.03)",
                  color: active ? meta.color : "#94a3b8", fontSize: 12.5, fontWeight: 600, cursor: "pointer",
                }}>
                  {meta.label} ({(questions[cat] || []).length})
                </button>
              );
            })}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {activeQuestions.map((q, i) => {
              const qid = activeTab + "-" + i;
              return (
                <QuestionCard
                  key={qid} q={q} index={i} qid={qid}
                  bookmarked={!!bookmarks[qid]} completed={!!completed[qid]}
                  onToggleBookmark={toggleBookmark} onToggleCompleted={toggleCompleted}
                />
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}