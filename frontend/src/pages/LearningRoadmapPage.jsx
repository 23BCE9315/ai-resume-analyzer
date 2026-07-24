import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import API from "../services/api";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";

function getDifficultyColor(d) {
  if (d === "Easy") return { main: "#34d399", bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.25)" };
  if (d === "Medium") return { main: "#fbbf24", bg: "rgba(251,191,36,0.1)", border: "rgba(251,191,36,0.25)" };
  return { main: "#f87171", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.25)" };
}

function WeekCard({ week, isLast, completed, onToggle }) {
  const diffColors = getDifficultyColor(week.difficulty);
  return (
    <div style={{ position: "relative", paddingLeft: 28, paddingBottom: isLast ? 0 : 22 }}>
      {!isLast && <div style={{ position: "absolute", left: 7, top: 26, bottom: 0, width: 2, background: "linear-gradient(180deg, rgba(99,102,241,0.4), rgba(99,102,241,0.05))" }} />}
      <div
        onClick={onToggle}
        style={{
          position: "absolute", left: 0, top: 4, width: 16, height: 16, borderRadius: "50%", cursor: "pointer",
          background: completed ? "#34d399" : "linear-gradient(135deg, #6366f1, #8b5cf6)",
          boxShadow: "0 0 0 3px " + (completed ? "rgba(52,211,153,0.2)" : "rgba(99,102,241,0.18)"),
        }}
      />
      <div style={{ padding: 16, borderRadius: 14, background: "rgba(255,255,255,0.03)", border: completed ? "1px solid rgba(52,211,153,0.25)" : "1px solid rgba(255,255,255,0.08)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 11, color: "#818cf8", fontFamily: "'DM Mono', monospace", fontWeight: 600 }}>{week.week_label.toUpperCase()}</span>
          <span style={{ padding: "3px 10px", borderRadius: 999, fontSize: 10.5, fontWeight: 600, color: diffColors.main, background: diffColors.bg, border: "1px solid " + diffColors.border }}>
            {week.difficulty}
          </span>
        </div>
        <h4 style={{ margin: "0 0 4px", fontSize: 15.5, fontWeight: 700, color: completed ? "#64748b" : "#f1f5f9", textDecoration: completed ? "line-through" : "none" }}>
          {week.skill}
        </h4>
        <p style={{ margin: "0 0 10px", fontSize: 12, color: "#64748b" }}>
          {week.estimated_time}{week.estimated_hours ? ` (${week.estimated_hours})` : ""}
        </p>
        {week.practice_project && (
          <p style={{ margin: "0 0 12px", fontSize: 12, color: "#a5b4fc", lineHeight: 1.5 }}>
            <span style={{ fontWeight: 600 }}>Practice project: </span>{week.practice_project}
          </p>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {week.resources.map((r, i) => (
            <span key={i} style={{ padding: "5px 10px", borderRadius: 8, background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.16)", fontSize: 11.5, color: "#a5b4fc" }}>{r}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function ResumeQualityCard({ items }) {
  if (!items || items.length === 0) return null;
  return (
    <Card title="Resume Writing Improvements" style={{ marginBottom: 18 }}>
      <p style={{ margin: "0 0 12px", fontSize: 12, color: "#64748b" }}>From your ATS score breakdown — worth fixing alongside the skill roadmap below.</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {items.map((item, i) => (
          <div key={i} style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(251,191,36,0.06)", border: "1px solid rgba(251,191,36,0.18)", fontSize: 12.5, color: "#e2e8f0" }}>
            <span style={{ color: "#fbbf24", fontWeight: 600 }}>{item.label}: </span>{item.suggestion}
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function LearningRoadmapPage() {
  const { resume, jobText } = useResume();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [roadmap, setRoadmap] = useState(null);
  const [error, setError] = useState("");
  const [completedWeeks, setCompletedWeeks] = useState({});
  const [targetCompany, setTargetCompany] = useState("");

  const handleGenerate = async () => {
    if (!resume) return;
    setLoading(true);
    setError("");
    setRoadmap(null);
    setCompletedWeeks({});

    try {
      const res = await API.post("/learning-roadmap", {
        resume, job_text: jobText || "", target_company: targetCompany.trim() || null,
      });
      if (res.data?.success === false) setError(res.data.error || "Something went wrong.");
      else setRoadmap(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const toggleWeek = (i) => setCompletedWeeks((c) => ({ ...c, [i]: !c[i] }));

  if (!resume) {
    return (
      <Card>
        <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>No resume loaded yet</h2>
        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "#64748b" }}>Upload a resume to generate a learning roadmap.</p>
        <button onClick={() => navigate("/dashboard/upload")} style={{ padding: "10px 18px", borderRadius: 10, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 13, fontWeight: 600 }}>
          Upload Resume
        </button>
      </Card>
    );
  }

  const totalWeeks = roadmap?.weeks?.length || 0;
  const completedCount = Object.values(completedWeeks).filter(Boolean).length;
  const completionPct = totalWeeks > 0 ? Math.round((completedCount / totalWeeks) * 100) : 0;

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", marginBottom: 18 }}>
        Learning Roadmap
      </h1>

      <Card style={{ marginBottom: 18 }}>
        <p style={{ margin: "0 0 14px", fontSize: 13, color: "#94a3b8" }}>
          {jobText?.trim() ? "Built from skills missing relative to the pasted job description." : "Paste a job description in Job Match for a tailored roadmap, name a target company below, or generate a general plan now."}
        </p>
        <div style={{ marginBottom: 14 }}>
          <label style={{ display: "block", fontSize: 12, color: "#94a3b8", marginBottom: 6 }}>Target company (optional)</label>
          <input
            type="text"
            value={targetCompany}
            onChange={(e) => setTargetCompany(e.target.value)}
            placeholder="e.g. Google, Amazon, TCS, Startups"
            style={{ width: "100%", maxWidth: 320, padding: "9px 12px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.03)", color: "#f1f5f9", fontSize: 13 }}
          />
          <p style={{ margin: "6px 0 0", fontSize: 11, color: "#64748b" }}>Takes priority over the pasted job description if both are set.</p>
        </div>
        <button onClick={handleGenerate} disabled={loading} style={{ padding: "11px 20px", borderRadius: 10, border: "none", cursor: loading ? "not-allowed" : "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 13, fontWeight: 600, opacity: loading ? 0.7 : 1 }}>
          {loading ? "Building…" : "Generate Roadmap"}
        </button>
        {error && <p style={{ marginTop: 12, fontSize: 12.5, color: "#f87171" }}>{error}</p>}
      </Card>

      {roadmap && !loading && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <ResumeQualityCard items={roadmap.resume_quality_items} />
          {(!roadmap.weeks || roadmap.weeks.length === 0) ? (
            <Card><p style={{ color: "#34d399", fontSize: 13, margin: 0 }}>{roadmap.message}</p></Card>
          ) : (
            <>
              <Card style={{ marginBottom: 18 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontSize: 28, fontWeight: 800, color: "#818cf8", fontFamily: "'Sora', sans-serif" }}>{completionPct}%</div>
                    <div style={{ fontSize: 11, color: "#64748b" }}>Roadmap Completion</div>
                  </div>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div style={{ height: 8, background: "rgba(255,255,255,0.06)", borderRadius: 999, overflow: "hidden" }}>
                      <motion.div initial={{ width: 0 }} animate={{ width: completionPct + "%" }} transition={{ duration: 0.5 }} style={{ height: "100%", background: "linear-gradient(90deg, #6366f1, #34d399)", borderRadius: 999 }} />
                    </div>
                    <p style={{ margin: "8px 0 0", fontSize: 12, color: "#64748b" }}>{completedCount} of {totalWeeks} weeks completed · click a step's dot to mark it done</p>
                  </div>
                </div>
              </Card>

              <Card>
                {roadmap.weeks.map((week, i) => (
                  <WeekCard key={i} week={week} isLast={i === roadmap.weeks.length - 1} completed={!!completedWeeks[i]} onToggle={() => toggleWeek(i)} />
                ))}
              </Card>
            </>
          )}
        </motion.div>
      )}
    </div>
  );
}