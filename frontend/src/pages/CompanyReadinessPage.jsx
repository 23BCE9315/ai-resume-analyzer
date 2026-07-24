import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import API from "../services/api";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";

function getReadinessColor(label) {
  if (label === "Ready") return { main: "#34d399", bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.28)" };
  if (label === "Almost Ready") return { main: "#818cf8", bg: "rgba(99,102,241,0.1)", border: "rgba(99,102,241,0.28)" };
  if (label === "Needs Improvement") return { main: "#fbbf24", bg: "rgba(251,191,36,0.1)", border: "rgba(251,191,36,0.26)" };
  return { main: "#f87171", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.26)" };
}

function CompanyCard({ data, onClick }) {
  const colors = getReadinessColor(data.readiness_label);
  return (
    <motion.button
      whileHover={{ y: -3 }}
      onClick={onClick}
      style={{ padding: 16, borderRadius: 14, textAlign: "left", cursor: "pointer", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <span style={{ fontSize: 13.5, fontWeight: 600, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>{data.company}</span>
        <span style={{ fontSize: 16, fontWeight: 800, color: colors.main, fontFamily: "'Sora', sans-serif" }}>{data.match_percentage}%</span>
      </div>
      <div style={{ height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 999, overflow: "hidden", marginBottom: 10 }}>
        <motion.div initial={{ width: 0 }} animate={{ width: `${data.match_percentage}%` }} transition={{ duration: 0.6 }} style={{ height: "100%", background: colors.main, borderRadius: 999 }} />
      </div>
      <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: 999, fontSize: 10.5, fontWeight: 600, color: colors.main, background: colors.bg, border: "1px solid " + colors.border, fontFamily: "'DM Mono', monospace" }}>
        {data.readiness_label}
      </span>
    </motion.button>
  );
}

function CompanyDetail({ data, onBack }) {
  const colors = getReadinessColor(data.readiness_label);
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <button onClick={onBack} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 18, background: "none", border: "none", color: "#818cf8", fontSize: 13, cursor: "pointer", padding: 0 }}>
        ← Back to all companies
      </button>

      <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap", marginBottom: 20 }}>
        <div style={{ fontSize: 44, fontWeight: 800, color: colors.main, fontFamily: "'Sora', sans-serif" }}>{data.match_percentage}%</div>
        <div>
          <h3 style={{ margin: "0 0 6px", fontSize: 19, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>{data.company}</h3>
          <span style={{ display: "inline-block", padding: "4px 12px", borderRadius: 999, fontSize: 11.5, fontWeight: 600, color: colors.main, background: colors.bg, border: "1px solid " + colors.border, fontFamily: "'DM Mono', monospace" }}>
            {data.readiness_label}
          </span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 20 }}>
        <div style={{ padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div style={{ fontSize: 11, color: "#64748b", marginBottom: 4 }}>INTERVIEW DIFFICULTY</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#e2e8f0" }}>{data.interview_difficulty}</div>
        </div>
        <div style={{ padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div style={{ fontSize: 11, color: "#64748b", marginBottom: 4 }}>PREP TIME</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#e2e8f0" }}>{data.preparation_time}</div>
        </div>
        <div style={{ padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div style={{ fontSize: 11, color: "#64748b", marginBottom: 4 }}>SKILLS MATCH</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#e2e8f0" }}>{data.skills_match_percentage}%</div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", marginBottom: 10 }}>You have ({data.matched_skills.length})</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {data.matched_skills.map((s, i) => (
              <span key={i} style={{ padding: "6px 12px", borderRadius: 999, background: "rgba(52,211,153,0.1)", color: "#86efac", border: "1px solid rgba(52,211,153,0.22)", fontSize: 12 }}>{s}</span>
            ))}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", marginBottom: 10 }}>Need ({data.missing_skills.length})</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {data.missing_skills.map((s, i) => (
              <span key={i} style={{ padding: "6px 12px", borderRadius: 999, background: "rgba(248,113,113,0.08)", color: "#fca5a5", border: "1px solid rgba(248,113,113,0.2)", fontSize: 12 }}>{s}</span>
            ))}
          </div>
        </div>
      </div>

      <div>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", marginBottom: 10 }}>Preparation Roadmap</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {data.top_improvements.map((tip, i) => (
            <div key={i} style={{ padding: "11px 14px", borderRadius: 10, background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.16)", fontSize: 12.5, color: "#cbd5e1", lineHeight: 1.55 }}>
              {tip}
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

export default function CompanyReadinessPage() {
  const { resume } = useResume();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [companies, setCompanies] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!resume || companies) return;
    (async () => {
      setLoading(true);
      try {
        const res = await API.post("/company-readiness/all", { resume });
        if (res.data?.success === false) setError(res.data.error || "Something went wrong.");
        else setCompanies(res.data.companies);
      } catch (err) {
        setError(err.response?.data?.detail || err.message || "Something went wrong.");
      } finally {
        setLoading(false);
      }
    })();
  }, [resume, companies]);

  if (!resume) {
    return (
      <Card>
        <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>No resume loaded yet</h2>
        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "#64748b" }}>Upload a resume to check company readiness.</p>
        <button onClick={() => navigate("/dashboard/upload")} style={{ padding: "10px 18px", borderRadius: 10, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 13, fontWeight: 600 }}>
          Upload Resume
        </button>
      </Card>
    );
  }

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", marginBottom: 18 }}>
        Company Readiness
      </h1>

      <Card>
        {loading && <p style={{ color: "#64748b", fontSize: 13 }}>Calculating readiness across companies…</p>}
        {error && <p style={{ color: "#f87171", fontSize: 12.5 }}>{error}</p>}

        {!loading && companies && !selected && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 14 }}>
            {companies.map((c) => <CompanyCard key={c.company} data={c} onClick={() => setSelected(c)} />)}
          </div>
        )}

        {!loading && selected && <CompanyDetail data={selected} onBack={() => setSelected(null)} />}
      </Card>
    </div>
  );
}