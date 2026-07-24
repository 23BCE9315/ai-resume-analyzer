import { useState } from "react";
import API from "../services/api";

const Icon = {
  Map: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" /><line x1="8" y1="2" x2="8" y2="18" /><line x1="16" y1="6" x2="16" y2="22" />
    </svg>
  ),
  Book: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  ),
};

function getDifficultyColor(difficulty) {
  if (difficulty === "Easy") return { main: "#34d399", bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.25)" };
  if (difficulty === "Medium") return { main: "#fbbf24", bg: "rgba(251,191,36,0.1)", border: "rgba(251,191,36,0.25)" };
  return { main: "#f87171", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.25)" };
}

function getPriorityColor(priority) {
  if (priority === "High") return "#818cf8";
  if (priority === "Medium") return "#a78bfa";
  return "#64748b";
}

function WeekCard({ week, isLast }) {
  const diffColors = getDifficultyColor(week.difficulty);

  return (
    <div style={{ position: "relative", paddingLeft: 28, paddingBottom: isLast ? 0 : 22 }}>
      {!isLast && (
        <div style={{ position: "absolute", left: 7, top: 26, bottom: 0, width: 2, background: "linear-gradient(180deg, rgba(99,102,241,0.4), rgba(99,102,241,0.05))" }} />
      )}
      <div style={{
        position: "absolute", left: 0, top: 4,
        width: 16, height: 16, borderRadius: "50%",
        background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
        boxShadow: "0 0 0 3px rgba(99,102,241,0.18)",
      }} />

      <div style={{
        padding: 16, borderRadius: 14,
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.08)",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 11, color: "#818cf8", fontFamily: "'DM Mono', monospace", fontWeight: 600, letterSpacing: "0.04em" }}>
              {week.week_label.toUpperCase()}
            </span>
            <span style={{
              width: 4, height: 4, borderRadius: "50%", background: getPriorityColor(week.priority), display: "inline-block",
            }} />
            <span style={{ fontSize: 11, color: getPriorityColor(week.priority), fontFamily: "'DM Mono', monospace" }}>
              {week.priority} Priority
            </span>
          </div>
          <span style={{
            padding: "3px 10px", borderRadius: 999, fontSize: 10.5, fontWeight: 600,
            color: diffColors.main, background: diffColors.bg, border: `1px solid ${diffColors.border}`,
            fontFamily: "'DM Mono', monospace",
          }}>
            {week.difficulty}
          </span>
        </div>

        <h4 style={{ margin: "0 0 4px", fontSize: 15.5, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>
          {week.skill}
        </h4>
        <p style={{ margin: "0 0 12px", fontSize: 12, color: "#64748b", fontFamily: "'DM Mono', monospace" }}>
          Estimated time: {week.estimated_time}
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {week.resources.map((r, i) => (
            <span key={i} style={{
              display: "inline-flex", alignItems: "center", gap: 5,
              padding: "5px 10px", borderRadius: 8,
              background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.16)",
              fontSize: 11.5, color: "#a5b4fc", fontFamily: "'DM Sans', sans-serif",
            }}>
              <Icon.Book /> {r}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function LearningRoadmap({ resume, jobText }) {
  const [loading, setLoading] = useState(false);
  const [roadmap, setRoadmap] = useState(null);
  const [error, setError] = useState("");

  const handleGenerate = async () => {
    if (!resume) return;
    setLoading(true);
    setError("");
    setRoadmap(null);

    try {
      const res = await API.post("/learning-roadmap", {
        resume,
        job_text: jobText || "",
      });

      if (res.data?.success === false) {
        setError(res.data.error || "Something went wrong.");
      } else {
        setRoadmap(res.data);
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
          <span style={{ color: "#818cf8", display: "flex" }}><Icon.Map /></span>
          <h3 style={{ color: "#f1f5f9", margin: 0, fontSize: 16, fontWeight: 600, fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em" }}>
            Personalized Learning Roadmap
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
          {loading ? "Building…" : "Generate Roadmap"}
        </button>
      </div>

      <p style={{ margin: "0 0 4px", fontSize: 12.5, color: "#64748b", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.6 }}>
        {jobText?.trim()
          ? "Built from the skills missing relative to the pasted job description, prioritized by what matters most."
          : "Paste a job description above for a roadmap tailored to that role, or generate a general placement-prep plan now."}
      </p>

      {error && (
        <p style={{ marginTop: 14, fontSize: 12.5, color: "#f87171", fontFamily: "'DM Sans', sans-serif" }}>{error}</p>
      )}

      {roadmap && !loading && (
        <div style={{ marginTop: 22, animation: "fadeUp 0.4s ease" }}>
          {(!roadmap.weeks || roadmap.weeks.length === 0) ? (
            <p style={{ color: "#34d399", fontSize: 13, fontFamily: "'DM Sans', sans-serif" }}>{roadmap.message}</p>
          ) : (
            <>
              <p style={{ marginBottom: 18, fontSize: 12.5, color: "#94a3b8", fontFamily: "'DM Sans', sans-serif" }}>
                {roadmap.message}
              </p>
              <div>
                {roadmap.weeks.map((week, i) => (
                  <WeekCard key={i} week={week} isLast={i === roadmap.weeks.length - 1} />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}