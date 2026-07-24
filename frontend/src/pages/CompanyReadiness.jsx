import { useState, useEffect } from "react";
import API from "../services/api";

const Icon = {
  Building: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="2" width="16" height="20" rx="1" /><line x1="9" y1="22" x2="9" y2="18" /><line x1="15" y1="22" x2="15" y2="18" />
      <line x1="8" y1="6" x2="8" y2="6" /><line x1="16" y1="6" x2="16" y2="6" /><line x1="8" y1="10" x2="8" y2="10" /><line x1="16" y1="10" x2="16" y2="10" />
    </svg>
  ),
  ArrowLeft: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
    </svg>
  ),
  Check: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  X: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
};

function getReadinessColor(label) {
  if (label === "Ready") return { main: "#34d399", bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.28)" };
  if (label === "Almost Ready") return { main: "#818cf8", bg: "rgba(99,102,241,0.1)", border: "rgba(99,102,241,0.28)" };
  if (label === "Needs Improvement") return { main: "#fbbf24", bg: "rgba(251,191,36,0.1)", border: "rgba(251,191,36,0.26)" };
  return { main: "#f87171", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.26)" };
}

function CompanyCard({ data, onClick }) {
  const colors = getReadinessColor(data.readiness_label);
  return (
    <button
      onClick={onClick}
      style={{
        padding: 16, borderRadius: 14, textAlign: "left", cursor: "pointer",
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.08)",
        transition: "transform 0.2s, border-color 0.2s",
      }}
      onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-3px)"; e.currentTarget.style.borderColor = "rgba(99,102,241,0.3)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <span style={{ fontSize: 13.5, fontWeight: 600, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>{data.company}</span>
        <span style={{ fontSize: 16, fontWeight: 800, color: colors.main, fontFamily: "'Sora', sans-serif" }}>{data.match_percentage}%</span>
      </div>
      <div style={{ height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 999, overflow: "hidden", marginBottom: 10 }}>
        <div style={{ width: `${data.match_percentage}%`, height: "100%", background: colors.main, borderRadius: 999 }} />
      </div>
      <span style={{
        display: "inline-block", padding: "3px 10px", borderRadius: 999,
        fontSize: 10.5, fontWeight: 600, color: colors.main, background: colors.bg, border: `1px solid ${colors.border}`,
        fontFamily: "'DM Mono', monospace",
      }}>
        {data.readiness_label}
      </span>
    </button>
  );
}

function CompanyDetail({ data, onBack }) {
  const colors = getReadinessColor(data.readiness_label);

  return (
    <div style={{ animation: "fadeUp 0.3s ease" }}>
      <button
        onClick={onBack}
        style={{
          display: "flex", alignItems: "center", gap: 6, marginBottom: 18,
          background: "none", border: "none", color: "#818cf8", fontSize: 13,
          fontFamily: "'DM Sans', sans-serif", cursor: "pointer", padding: 0,
        }}
      >
        <Icon.ArrowLeft /> Back to all companies
      </button>

      <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap", marginBottom: 20 }}>
        <div style={{ fontSize: 44, fontWeight: 800, color: colors.main, fontFamily: "'Sora', sans-serif" }}>
          {data.match_percentage}%
        </div>
        <div>
          <h3 style={{ margin: "0 0 6px", fontSize: 19, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>
            {data.company}
          </h3>
          <span style={{
            display: "inline-block", padding: "4px 12px", borderRadius: 999,
            fontSize: 11.5, fontWeight: 600, color: colors.main, background: colors.bg, border: `1px solid ${colors.border}`,
            fontFamily: "'DM Mono', monospace",
          }}>
            {data.readiness_label}
          </span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 20 }}>
        <div style={{ padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div style={{ fontSize: 11, color: "#64748b", fontFamily: "'DM Mono', monospace", marginBottom: 4 }}>INTERVIEW DIFFICULTY</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>{data.interview_difficulty}</div>
        </div>
        <div style={{ padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div style={{ fontSize: 11, color: "#64748b", fontFamily: "'DM Mono', monospace", marginBottom: 4 }}>PREP TIME</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>{data.preparation_time}</div>
        </div>
        <div style={{ padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div style={{ fontSize: 11, color: "#64748b", fontFamily: "'DM Mono', monospace", marginBottom: 4 }}>SKILLS MATCH</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>{data.skills_match_percentage}%</div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginBottom: 20 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
            <span style={{ color: "#34d399" }}><Icon.Check /></span>
            <span style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>You have ({data.matched_skills.length})</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {data.matched_skills.length === 0 ? (
              <p style={{ color: "#64748b", fontSize: 12.5, margin: 0 }}>None of the required skills detected yet.</p>
            ) : data.matched_skills.map((s, i) => (
              <span key={i} style={{ padding: "6px 12px", borderRadius: 999, background: "rgba(52,211,153,0.1)", color: "#86efac", border: "1px solid rgba(52,211,153,0.22)", fontSize: 12, fontFamily: "'DM Mono', monospace" }}>{s}</span>
            ))}
          </div>
        </div>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
            <span style={{ color: "#f87171" }}><Icon.X /></span>
            <span style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>Need ({data.missing_skills.length})</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {data.missing_skills.length === 0 ? (
              <p style={{ color: "#64748b", fontSize: 12.5, margin: 0 }}>You're covered on all required skills!</p>
            ) : data.missing_skills.map((s, i) => (
              <span key={i} style={{ padding: "6px 12px", borderRadius: 999, background: "rgba(248,113,113,0.08)", color: "#fca5a5", border: "1px solid rgba(248,113,113,0.2)", fontSize: 12, fontFamily: "'DM Mono', monospace" }}>{s}</span>
            ))}
          </div>
        </div>
      </div>

      <div>
        <h4 style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>
          Preparation Roadmap
        </h4>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {data.top_improvements.map((tip, i) => (
            <div key={i} style={{
              padding: "11px 14px", borderRadius: 10,
              background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.16)",
              fontSize: 12.5, color: "#cbd5e1", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.55,
            }}>
              {tip}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function CompanyReadiness({ resume }) {
  const [loading, setLoading] = useState(false);
  const [companies, setCompanies] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!resume || companies) return;
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resume]);

  const loadAll = async () => {
    if (!resume) return;
    setLoading(true);
    setError("");

    try {
      const res = await API.post("/company-readiness/all", { resume });
      if (res.data?.success === false) {
        setError(res.data.error || "Something went wrong.");
      } else {
        setCompanies(res.data.companies);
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
      <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 16 }}>
        <span style={{ color: "#818cf8", display: "flex" }}><Icon.Building /></span>
        <h3 style={{ color: "#f1f5f9", margin: 0, fontSize: 16, fontWeight: 600, fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em" }}>
          Company Readiness
        </h3>
      </div>

      {loading && (
        <p style={{ color: "#64748b", fontSize: 13, fontFamily: "'DM Sans', sans-serif" }}>Calculating readiness across companies…</p>
      )}

      {error && (
        <p style={{ color: "#f87171", fontSize: 12.5, fontFamily: "'DM Sans', sans-serif" }}>{error}</p>
      )}

      {!loading && companies && !selected && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 14, animation: "fadeUp 0.4s ease" }}>
          {companies.map((c) => (
            <CompanyCard key={c.company} data={c} onClick={() => setSelected(c)} />
          ))}
        </div>
      )}

      {!loading && selected && (
        <CompanyDetail data={selected} onBack={() => setSelected(null)} />
      )}
    </div>
  );
}