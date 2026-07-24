import { useState } from "react";
import API from "../services/api";

const Icon = {
  Gauge: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 14l4-4M12 3a9 9 0 1 0 9 9" />
    </svg>
  ),
};

const CATEGORY_LABELS = {
  grammar: "Grammar",
  formatting: "Formatting",
  projects: "Projects",
  experience: "Experience",
  achievements: "Achievements",
  leadership: "Leadership",
  skills: "Skills",
  education: "Education",
  ats_friendliness: "ATS Friendliness",
  professionalism: "Professionalism",
};

function getScoreColor(score) {
  if (score >= 75) return { main: "#34d399", bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.28)" };
  if (score >= 50) return { main: "#818cf8", bg: "rgba(99,102,241,0.1)", border: "rgba(99,102,241,0.28)" };
  if (score >= 30) return { main: "#fbbf24", bg: "rgba(251,191,36,0.1)", border: "rgba(251,191,36,0.26)" };
  return { main: "#f87171", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.26)" };
}

function getGradeColor(grade) {
  if (grade.startsWith("A")) return "#34d399";
  if (grade.startsWith("B")) return "#818cf8";
  if (grade.startsWith("C")) return "#fbbf24";
  return "#f87171";
}

function CategoryRow({ name, data }) {
  const colors = getScoreColor(data.score);
  const label = CATEGORY_LABELS[name] || name;

  return (
    <div style={{
      padding: 14, borderRadius: 12,
      background: "rgba(255,255,255,0.03)",
      border: "1px solid rgba(255,255,255,0.07)",
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>{label}</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: colors.main, fontFamily: "'DM Mono', monospace" }}>{data.score}</span>
      </div>
      <div style={{ height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 999, overflow: "hidden", marginBottom: 10 }}>
        <div style={{ width: `${data.score}%`, height: "100%", background: colors.main, borderRadius: 999, transition: "width 0.6s ease" }} />
      </div>
      <p style={{ margin: 0, fontSize: 12, color: "#94a3b8", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.5 }}>
        {data.feedback}
      </p>
      {data.suggestions?.length > 0 && (
        <p style={{ margin: "6px 0 0", fontSize: 11.5, color: "#818cf8", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.5 }}>
          💡 {data.suggestions[0]}
        </p>
      )}
    </div>
  );
}

export default function ResumeQuality({ resume }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const handleAnalyze = async () => {
    if (!resume) return;
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await API.post("/quality-analysis", { resume });

      if (res.data?.success === false) {
        setError(res.data.error || "Something went wrong.");
      } else {
        setResult(res.data);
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

  const gradeColor = result ? getGradeColor(result.overall_grade) : "#818cf8";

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
          <span style={{ color: "#818cf8", display: "flex" }}><Icon.Gauge /></span>
          <h3 style={{ color: "#f1f5f9", margin: 0, fontSize: 16, fontWeight: 600, fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em" }}>
            Resume Quality Analyzer
          </h3>
        </div>

        <button
          onClick={handleAnalyze}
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
          {loading ? "Analyzing…" : "Analyze Quality"}
        </button>
      </div>

      <p style={{ margin: "0 0 4px", fontSize: 12.5, color: "#64748b", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.6 }}>
        Scores 10 categories — grammar, formatting, projects, experience, achievements, leadership, skills, education, ATS-friendliness, and professionalism.
      </p>

      {error && (
        <p style={{ marginTop: 14, fontSize: 12.5, color: "#f87171", fontFamily: "'DM Sans', sans-serif" }}>{error}</p>
      )}

      {result && !loading && (
        <div style={{ marginTop: 22, animation: "fadeUp 0.4s ease" }}>
          <div style={{
            display: "flex", alignItems: "center", gap: 20,
            padding: 20, borderRadius: 14, marginBottom: 20,
            background: `${gradeColor}1a`,
            border: `1px solid ${gradeColor}44`,
          }}>
            <div style={{
              width: 64, height: 64, borderRadius: 16,
              background: `${gradeColor}22`, border: `2px solid ${gradeColor}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 24, fontWeight: 800, color: gradeColor, fontFamily: "'Sora', sans-serif",
              flexShrink: 0,
            }}>
              {result.overall_grade}
            </div>
            <div>
              <div style={{ fontSize: 13, color: "#94a3b8", fontFamily: "'DM Sans', sans-serif", marginBottom: 4 }}>Overall Resume Grade</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: gradeColor, fontFamily: "'Sora', sans-serif" }}>
                {result.overall_score}/100
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
            {Object.entries(result.categories).map(([name, data]) => (
              <CategoryRow key={name} name={name} data={data} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}