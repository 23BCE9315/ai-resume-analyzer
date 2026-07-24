import { useState } from "react";
import API from "../services/api";

const Icon = {
  MessageSquare: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  ),
  ChevronDown: ({ open }) => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      style={{ transform: open ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s" }}>
      <polyline points="6 9 12 15 18 9" />
    </svg>
  ),
};

const CATEGORY_META = {
  technical: { label: "Technical", color: "#818cf8" },
  project: { label: "Project", color: "#a78bfa" },
  behavioral: { label: "Behavioral", color: "#34d399" },
  hr: { label: "HR", color: "#fbbf24" },
  company: { label: "Company-Specific", color: "#f472b6" },
};

function getDifficultyColor(difficulty) {
  if (difficulty === "Easy") return { main: "#34d399", bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.25)" };
  if (difficulty === "Medium") return { main: "#fbbf24", bg: "rgba(251,191,36,0.1)", border: "rgba(251,191,36,0.25)" };
  return { main: "#f87171", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.25)" };
}

function QuestionCard({ q, index }) {
  const [open, setOpen] = useState(false);
  const diffColors = getDifficultyColor(q.difficulty);

  return (
    <div style={{
      borderRadius: 12,
      background: "rgba(255,255,255,0.03)",
      border: "1px solid rgba(255,255,255,0.08)",
      overflow: "hidden",
    }}>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          width: "100%", display: "flex", alignItems: "flex-start", justifyContent: "space-between",
          gap: 12, padding: "14px 16px", background: "none", border: "none", cursor: "pointer", textAlign: "left",
        }}
      >
        <div style={{ display: "flex", gap: 10, flex: 1 }}>
          <span style={{ fontSize: 12, color: "#64748b", fontFamily: "'DM Mono', monospace", flexShrink: 0, marginTop: 1 }}>
            {String(index + 1).padStart(2, "0")}
          </span>
          <span style={{ fontSize: 13.5, color: "#e2e8f0", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.5 }}>
            {q.question}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
          <span style={{
            padding: "3px 9px", borderRadius: 999, fontSize: 10.5, fontWeight: 600,
            color: diffColors.main, background: diffColors.bg, border: `1px solid ${diffColors.border}`,
            fontFamily: "'DM Mono', monospace", whiteSpace: "nowrap",
          }}>
            {q.difficulty}
          </span>
          <span style={{ color: "#64748b" }}><Icon.ChevronDown open={open} /></span>
        </div>
      </button>

      {open && q.ideal_answer && (
        <div style={{
          padding: "0 16px 14px 38px",
          fontSize: 12.5, color: "#94a3b8", lineHeight: 1.6, fontFamily: "'DM Sans', sans-serif",
          animation: "fadeUp 0.25s ease",
        }}>
          <span style={{ color: "#818cf8", fontWeight: 600 }}>Ideal answer hint: </span>
          {q.ideal_answer}
        </div>
      )}
    </div>
  );
}

export default function InterviewGenerator({ resume, jobText }) {
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState(null);
  const [activeTab, setActiveTab] = useState("technical");
  const [error, setError] = useState("");

  const handleGenerate = async () => {
    if (!resume) return;
    setLoading(true);
    setError("");
    setQuestions(null);

    try {
      const res = await API.post("/generate-questions", {
        resume,
        job_text: jobText || "",
        per_category: 6,
      });

      if (res.data?.success === false) {
        setError(res.data.error || "Something went wrong while generating questions.");
      } else {
        setQuestions(res.data.questions);
        setActiveTab("technical");
      }
    } catch (err) {
      const msg =
        err.response?.data?.detail ||
        err.response?.data?.error ||
        err.message ||
        "Something went wrong. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const categories = questions ? Object.keys(questions) : [];
  const activeQuestions = questions?.[activeTab] || [];

  return (
    <div
      style={{
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 20,
        padding: 24,
        backdropFilter: "blur(20px)",
        boxShadow: "0 1px 0 rgba(255,255,255,0.04) inset, 0 20px 40px rgba(0,0,0,0.25)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <span style={{ color: "#818cf8", display: "flex" }}><Icon.MessageSquare /></span>
          <h3 style={{ color: "#f1f5f9", margin: 0, fontSize: 16, fontWeight: 600, fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em" }}>
            Interview Question Generator
          </h3>
        </div>

        <button
          onClick={handleGenerate}
          disabled={!resume || loading}
          style={{
            padding: "10px 18px", borderRadius: 10, border: "none",
            cursor: !resume || loading ? "not-allowed" : "pointer",
            fontFamily: "'Sora', sans-serif", fontSize: 13, fontWeight: 600, color: "white",
            background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
            boxShadow: "0 4px 16px rgba(99,102,241,0.3)",
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? "Generating…" : "Generate Questions"}
        </button>
      </div>

      <p style={{ margin: "0 0 4px", fontSize: 12.5, color: "#64748b", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.6 }}>
        Questions are generated from your resume's skills and projects{jobText?.trim() ? ", plus company-specific questions from the pasted job description." : ". Paste a job description above to also get company-specific questions."}
      </p>

      {error && (
        <p style={{ marginTop: 14, fontSize: 12.5, color: "#f87171", fontFamily: "'DM Sans', sans-serif" }}>{error}</p>
      )}

      {questions && !loading && (
        <div style={{ marginTop: 20, animation: "fadeUp 0.4s ease" }}>
          {/* Tabs */}
          <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
            {categories.map((cat) => {
              const meta = CATEGORY_META[cat] || { label: cat, color: "#818cf8" };
              const active = activeTab === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setActiveTab(cat)}
                  style={{
                    padding: "8px 14px", borderRadius: 10,
                    border: `1px solid ${active ? meta.color + "55" : "rgba(255,255,255,0.08)"}`,
                    background: active ? `${meta.color}1a` : "rgba(255,255,255,0.03)",
                    color: active ? meta.color : "#94a3b8",
                    fontSize: 12.5, fontWeight: 600, fontFamily: "'Sora', sans-serif",
                    cursor: "pointer", transition: "all 0.18s",
                  }}
                >
                  {meta.label} ({(questions[cat] || []).length})
                </button>
              );
            })}
          </div>

          {/* Question list */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {activeQuestions.length === 0 ? (
              <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No questions in this category.</p>
            ) : (
              activeQuestions.map((q, i) => <QuestionCard key={i} q={q} index={i} />)
            )}
          </div>
        </div>
      )}
    </div>
  );
}