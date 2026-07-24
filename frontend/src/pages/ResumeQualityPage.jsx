import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import API from "../services/api";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";

const CATEGORY_LABELS = {
  grammar: "Grammar", formatting: "Formatting", projects: "Projects", experience: "Experience",
  achievements: "Achievements", leadership: "Leadership", skills: "Skills", education: "Education",
  ats_friendliness: "ATS Friendliness", professionalism: "Professionalism",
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
    <div style={{ padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0" }}>{label}</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: colors.main, fontFamily: "'DM Mono', monospace" }}>{data.score}</span>
      </div>
      <div style={{ height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 999, overflow: "hidden", marginBottom: 10 }}>
        <motion.div initial={{ width: 0 }} animate={{ width: data.score + "%" }} transition={{ duration: 0.6 }} style={{ height: "100%", background: colors.main, borderRadius: 999 }} />
      </div>
      <p style={{ margin: 0, fontSize: 12, color: "#94a3b8", lineHeight: 1.5 }}>{data.feedback}</p>
      {data.suggestions?.length > 0 && (
        <p style={{ margin: "6px 0 0", fontSize: 11.5, color: "#818cf8", lineHeight: 1.5 }}>💡 {data.suggestions[0]}</p>
      )}
    </div>
  );
}

export default function ResumeQualityPage() {
  const { resume } = useResume();
  const navigate = useNavigate();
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
      if (res.data?.success === false) setError(res.data.error || "Something went wrong.");
      else setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  if (!resume) {
    return (
      <Card>
        <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>No resume loaded yet</h2>
        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "#64748b" }}>Upload a resume to analyze its quality.</p>
        <button onClick={() => navigate("/dashboard/upload")} style={{ padding: "10px 18px", borderRadius: 10, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 13, fontWeight: 600 }}>
          Upload Resume
        </button>
      </Card>
    );
  }

  const gradeColor = result ? getGradeColor(result.overall_grade) : "#818cf8";

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", marginBottom: 18 }}>
        Resume Quality
      </h1>

      <Card style={{ marginBottom: 18 }}>
        <p style={{ margin: "0 0 14px", fontSize: 13, color: "#94a3b8" }}>
          Scores 10 categories — grammar, formatting, projects, experience, achievements, leadership, skills, education, ATS-friendliness, and professionalism.
        </p>
        <button onClick={handleAnalyze} disabled={loading} style={{ padding: "11px 20px", borderRadius: 10, border: "none", cursor: loading ? "not-allowed" : "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 13, fontWeight: 600, opacity: loading ? 0.7 : 1 }}>
          {loading ? "Analyzing…" : "Analyze Quality"}
        </button>
        {error && <p style={{ marginTop: 12, fontSize: 12.5, color: "#f87171" }}>{error}</p>}
      </Card>

      {result && !loading && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card style={{ marginBottom: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 20, padding: 4 }}>
              <div style={{ width: 64, height: 64, borderRadius: 16, background: gradeColor + "22", border: "2px solid " + gradeColor, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, fontWeight: 800, color: gradeColor, fontFamily: "'Sora', sans-serif", flexShrink: 0 }}>
                {result.overall_grade}
              </div>
              <div>
                <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 4 }}>Overall Resume Grade</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: gradeColor, fontFamily: "'Sora', sans-serif" }}>{result.overall_score}/100</div>
              </div>
            </div>
          </Card>

          <Card>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
              {Object.entries(result.categories).map(([name, data]) => <CategoryRow key={name} name={name} data={data} />)}
            </div>
          </Card>
        </motion.div>
      )}
    </div>
  );
}