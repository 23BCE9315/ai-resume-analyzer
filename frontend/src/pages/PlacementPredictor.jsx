import { useState } from "react";
import API from "../services/api";

const Icon = {
  Target: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" />
    </svg>
  ),
};

function getProbabilityColor(score) {
  if (score >= 70) return "#34d399";
  if (score >= 45) return "#818cf8";
  if (score >= 25) return "#fbbf24";
  return "#f87171";
}

function ProbabilityGauge({ probability }) {
  const color = getProbabilityColor(probability);
  const radius = 70;
  const circumference = Math.PI * radius;
  const offset = circumference - (probability / 100) * circumference;

  return (
    <div style={{ position: "relative", width: 180, height: 100 }}>
      <svg width="180" height="100" viewBox="0 0 180 100">
        <path
          d="M 20 90 A 70 70 0 0 1 160 90"
          fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="14" strokeLinecap="round"
        />
        <path
          d="M 20 90 A 70 70 0 0 1 160 90"
          fill="none" stroke={color} strokeWidth="14" strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
      </svg>
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ fontSize: 32, fontWeight: 800, color, fontFamily: "'Sora', sans-serif" }}>{probability}%</div>
      </div>
    </div>
  );
}

function CompanyChip({ company }) {
  const color = getProbabilityColor(company.match_percentage);
  return (
    <div style={{
      padding: "10px 14px", borderRadius: 12,
      background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
      display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
    }}>
      <span style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>{company.company}</span>
      <span style={{ fontSize: 12.5, fontWeight: 700, color, fontFamily: "'DM Mono', monospace" }}>{company.match_percentage}%</span>
    </div>
  );
}

export default function PlacementPredictor({ resume, jobText }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const handlePredict = async () => {
    if (!resume) return;
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await API.post("/placement-predictor", {
        resume,
        job_text: jobText || "",
      });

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
          <span style={{ color: "#818cf8", display: "flex" }}><Icon.Target /></span>
          <h3 style={{ color: "#f1f5f9", margin: 0, fontSize: 16, fontWeight: 600, fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em" }}>
            Placement Predictor
          </h3>
        </div>

        <button
          onClick={handlePredict}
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
          {loading ? "Predicting…" : "Predict Placement"}
        </button>
      </div>

      <p style={{ margin: "0 0 4px", fontSize: 12.5, color: "#64748b", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.6 }}>
        A directional estimate based on ATS score, resume quality, job match, and project/skill depth — not a guarantee.
      </p>

      {error && (
        <p style={{ marginTop: 14, fontSize: 12.5, color: "#f87171", fontFamily: "'DM Sans', sans-serif" }}>{error}</p>
      )}

      {result && !loading && (
        <div style={{ marginTop: 22, animation: "fadeUp 0.4s ease" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 24, marginBottom: 22 }}>
            <ProbabilityGauge probability={result.placement_probability} />
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ fontSize: 13, color: "#94a3b8", fontFamily: "'DM Sans', sans-serif", marginBottom: 8 }}>
                Placement Probability
              </div>
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontSize: 11, color: "#64748b", fontFamily: "'DM Mono', monospace" }}>ATS</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>{result.ats_score}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: "#64748b", fontFamily: "'DM Mono', monospace" }}>Quality</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>{result.quality_score}</div>
                </div>
                {result.job_match_score !== null && (
                  <div>
                    <div style={{ fontSize: 11, color: "#64748b", fontFamily: "'DM Mono', monospace" }}>Job Match</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>{result.job_match_score}</div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, marginBottom: 20 }}>
            <div style={{ padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <div style={{ fontSize: 11, color: "#64748b", fontFamily: "'DM Mono', monospace", marginBottom: 6 }}>EXPECTED SALARY BAND</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>{result.expected_salary_band}</div>
            </div>
            <div style={{ padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <div style={{ fontSize: 11, color: "#64748b", fontFamily: "'DM Mono', monospace", marginBottom: 6 }}>ROLE SUGGESTIONS</div>
              <div style={{ fontSize: 13, color: "#e2e8f0", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.6 }}>
                {result.role_suggestions.join(", ")}
              </div>
            </div>
          </div>

          <h4 style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>
            Recommended Companies
          </h4>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10, marginBottom: 20 }}>
            {result.recommended_companies.map((c, i) => <CompanyChip key={i} company={c} />)}
          </div>

          <h4 style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>
            Improvement Tips
          </h4>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {result.improvement_tips.map((tip, i) => (
              <div key={i} style={{
                padding: "10px 14px", borderRadius: 10,
                background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.16)",
                fontSize: 12.5, color: "#cbd5e1", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.55,
              }}>
                {tip}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}