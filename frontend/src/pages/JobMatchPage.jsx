import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer } from "recharts";
import API from "../services/api";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";

function getScoreColor(score) {
  if (score >= 75) return "#34d399";
  if (score >= 50) return "#818cf8";
  if (score >= 25) return "#fbbf24";
  return "#f87171";
}

function MatchScoreCard({ score, totalKeywords, matchedCount }) {
  const color = getScoreColor(score);
  return (
    <Card>
      <div style={{ display: "flex", alignItems: "center", gap: 24, flexWrap: "wrap" }}>
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.35 }}
          style={{ fontSize: 52, fontWeight: 800, color, fontFamily: "'Sora', sans-serif" }}
        >
          {score}%
        </motion.div>
        <div>
          <h2 style={{ margin: "0 0 4px", fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>
            Overall Match
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: "#94a3b8" }}>
            {matchedCount} of {totalKeywords} key requirements found in this resume
          </p>
        </div>
      </div>
    </Card>
  );
}

function KeywordRadar({ matched, missing }) {
  const sample = [...matched.slice(0, 4), ...missing.slice(0, 4)];
  if (sample.length < 3) return null;

  const data = sample.map((kw) => ({
    keyword: kw,
    coverage: matched.includes(kw) ? 100 : 0,
  }));

  return (
    <Card title="Keyword Coverage">
      <div style={{ height: 280 }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data}>
            <PolarGrid stroke="rgba(255,255,255,0.1)" />
            <PolarAngleAxis dataKey="keyword" tick={{ fill: "#94a3b8", fontSize: 11 }} />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            <Radar dataKey="coverage" stroke="#818cf8" fill="#6366f1" fillOpacity={0.35} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

function ReadinessCard({ readiness }) {
  if (!readiness) return null;
  const color = getScoreColor(readiness.score);
  return (
    <Card>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{
          padding: "6px 16px", borderRadius: 999, fontSize: 13, fontWeight: 700,
          color, background: `${color}1a`, border: `1px solid ${color}40`,
          fontFamily: "'Sora', sans-serif",
        }}>
          {readiness.label}
        </div>
        <span style={{ fontSize: 12.5, color: "#64748b" }}>Weighted readiness score: {readiness.score}/100</span>
      </div>
    </Card>
  );
}

function CategoryBreakdownCard({ categories }) {
  if (!categories || categories.length === 0) return null;
  return (
    <Card title="Match Breakdown" collapsible defaultOpen>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
        {categories.map((c) => {
          const color = getScoreColor(c.score);
          return (
            <div key={c.key}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontSize: 12.5, color: "#cbd5e1" }}>{c.label}</span>
                <span style={{ fontSize: 12.5, color, fontFamily: "'DM Mono', monospace", fontWeight: 600 }}>
                  {c.points_earned}/{c.points_max}
                </span>
              </div>
              <div style={{ height: 6, borderRadius: 999, background: "rgba(255,255,255,0.06)", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${c.score}%`, background: color, borderRadius: 999 }} />
              </div>
              <p style={{ margin: "6px 0 0", fontSize: 11.5, color: "#64748b", lineHeight: 1.4 }}>{c.explanation}</p>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function SkillTierChips({ title, keywords, color, note }) {
  return (
    <Card title={`${title} (${keywords.length})`}>
      {note && <p style={{ margin: "0 0 10px", fontSize: 11.5, color: "#64748b" }}>{note}</p>}
      {keywords.length === 0 ? (
        <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>None.</p>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {keywords.map((kw, i) => (
            <span key={i} style={{
              padding: "6px 12px", borderRadius: 999,
              background: `${color}1a`, color, border: `1px solid ${color}40`,
              fontSize: 12, fontFamily: "'DM Mono', monospace",
            }}>
              {kw}
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}

function SuggestedImprovementsCard({ improvements }) {
  if (!improvements || improvements.length === 0) return null;
  return (
    <Card title="Suggested Improvements" collapsible defaultOpen>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {improvements.map((tip, i) => (
          <div key={i} style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.16)", fontSize: 13, color: "#e2e8f0" }}>
            {i + 1}. {tip}
          </div>
        ))}
      </div>
    </Card>
  );
}
function ActionButton({ label, onClick }) {
  return (
    <motion.button
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      style={{
        padding: "12px 18px", borderRadius: 12,
        border: "1px solid rgba(99,102,241,0.25)",
        background: "rgba(99,102,241,0.1)",
        color: "#c7d2fe", fontSize: 13, fontWeight: 600,
        fontFamily: "'Sora', sans-serif", cursor: "pointer",
      }}
    >
      {label}
    </motion.button>
  );
}

export default function JobMatchPage() {
  const { resume, jobText, setJobText } = useResume();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const handleAnalyze = async () => {
    if (!jobText.trim() || !resume) return;
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await API.post("/match-job", { resume, job_text: jobText });
      if (res.data?.success === false) {
        setError(res.data.error || "Something went wrong.");
      } else {
        setResult(res.data);
      }
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!resume) {
    return (
      <Card>
        <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>
          No resume loaded yet
        </h2>
        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "#64748b" }}>Upload a resume first to match it against a job description.</p>
        <button
          onClick={() => navigate("/dashboard/upload")}
          style={{ padding: "10px 18px", borderRadius: 10, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontFamily: "'Sora', sans-serif", fontSize: 13, fontWeight: 600 }}
        >
          Upload Resume
        </button>
      </Card>
    );
  }

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", marginBottom: 18 }}>
        Job Match
      </h1>

      <Card style={{ marginBottom: 18 }}>
        <textarea
          value={jobText}
          onChange={(e) => setJobText(e.target.value)}
          placeholder="Paste the job description here…"
          rows={6}
          style={{
            width: "100%", padding: "12px 14px", borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.03)",
            color: "#e2e8f0", fontSize: 13, lineHeight: 1.6, outline: "none", resize: "vertical",
          }}
        />
        <motion.button
          whileHover={{ y: -1 }}
          onClick={handleAnalyze}
          disabled={!jobText.trim() || loading}
          style={{
            marginTop: 14, padding: "12px 22px", borderRadius: 10, border: "none",
            cursor: !jobText.trim() || loading ? "not-allowed" : "pointer",
            background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white",
            fontFamily: "'Sora', sans-serif", fontSize: 13.5, fontWeight: 600,
            opacity: !jobText.trim() ? 0.4 : 1,
          }}
        >
          {loading ? "Analyzing…" : "Analyze Match"}
        </motion.button>
        {error && <p style={{ marginTop: 12, fontSize: 12.5, color: "#f87171" }}>{error}</p>}
      </Card>

      {result && !loading && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <MatchScoreCard score={result.score} totalKeywords={result.total_keywords} matchedCount={result.matched_keywords?.length || 0} />
          <ReadinessCard readiness={result.readiness} />
          <CategoryBreakdownCard categories={result.categories} />
          <KeywordRadar matched={result.matched_keywords || []} missing={result.missing_keywords || []} />

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 18 }}>
            <SkillTierChips title="Strong Matches" keywords={result.strong_matches || []} color="#34d399" note="Demonstrated in a project or experience bullet, not just listed" />
            <SkillTierChips title="Weak Matches" keywords={result.weak_matches || []} color="#fbbf24" note="Listed as a skill, but not shown in any bullet" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 18 }}>
            <SkillTierChips title="Critical Missing" keywords={result.critical_missing || []} color="#f87171" note="Add only if genuinely true of your background" />
            <SkillTierChips title="Missing Technologies" keywords={result.missing_technologies || []} color="#f87171" />
          </div>
          {(result.preferred_skills || []).length > 0 && (
            <SkillTierChips title="Preferred (nice-to-have)" keywords={result.preferred_missing || []} color="#94a3b8" note="Mentioned as a bonus in the JD, not a requirement" />
          )}

          <SuggestedImprovementsCard improvements={result.suggested_improvements} />

          <Card title="Next Steps">
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <ActionButton label="Tailor Resume" onClick={() => navigate("/dashboard/optimizer")} />
              <ActionButton label="Generate Interview Questions" onClick={() => navigate("/dashboard/interview-prep")} />
              <ActionButton label="Generate Cover Letter" onClick={() => navigate("/dashboard/cover-letter")} />
            </div>
          </Card>
        </motion.div>
      )}
    </div>
  );
}