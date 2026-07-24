import { useState } from "react";
import API from "../services/api";

/* ─────────────────────────────────────────────
   ICONS (kept local so this file has no
   dependency on ResumeAnalyzer's icon set)
───────────────────────────────────────────── */
const Icon = {
  Target: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" />
    </svg>
  ),
  Sparkle: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5z" /><path d="M5 3l.75 2.75L8.5 7l-2.75.75L5 10.5l-.75-2.75L1.5 7l2.75-.75z" />
    </svg>
  ),
  Check: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  AlertTriangle: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
};

function getScoreColor(score) {
  if (score >= 75) return { main: "#34d399", bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.28)" };
  if (score >= 50) return { main: "#818cf8", bg: "rgba(99,102,241,0.1)", border: "rgba(99,102,241,0.28)" };
  if (score >= 25) return { main: "#fbbf24", bg: "rgba(251,191,36,0.1)", border: "rgba(251,191,36,0.26)" };
  return { main: "#f87171", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.26)" };
}

function getScoreLabel(score) {
  if (score >= 75) return "Strong Match";
  if (score >= 50) return "Good Match";
  if (score >= 25) return "Partial Match";
  return "Weak Match";
}

export default function JobMatch({ resume, jobText: controlledJobText, onJobTextChange }) {
  const [internalJobText, setInternalJobText] = useState("");
  const jobText = controlledJobText !== undefined ? controlledJobText : internalJobText;
  const setJobText = onJobTextChange || setInternalJobText;

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const handleAnalyze = async () => {
    if (!jobText.trim() || !resume) return;
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await API.post("/match-job", {
        resume,
        job_text: jobText,
      });

      if (res.data?.success === false) {
        setError(res.data.error || "Something went wrong while matching.");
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

  const reset = () => {
    setJobText("");
    setResult(null);
    setError("");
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
        <span style={{ color: "#818cf8", display: "flex" }}><Icon.Target /></span>
        <h3 style={{
          color: "#f1f5f9", margin: 0, fontSize: 16, fontWeight: 600,
          fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em",
        }}>
          Job Description Match
        </h3>
      </div>

      <p style={{ margin: "0 0 16px", fontSize: 12.5, color: "#64748b", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.6 }}>
        Paste a job description below to see how well this resume matches the role's key requirements.
      </p>

      <textarea
        value={jobText}
        onChange={(e) => setJobText(e.target.value)}
        placeholder="Paste the job description here…"
        disabled={loading}
        rows={6}
        style={{
          width: "100%",
          padding: "12px 14px",
          borderRadius: 12,
          border: "1px solid rgba(255,255,255,0.1)",
          background: "rgba(255,255,255,0.03)",
          color: "#e2e8f0",
          fontSize: 13,
          fontFamily: "'DM Sans', sans-serif",
          outline: "none",
          resize: "vertical",
          lineHeight: 1.6,
        }}
      />

      <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
        <button
          onClick={handleAnalyze}
          disabled={!jobText.trim() || loading}
          style={{
            flex: 1,
            padding: "12px 20px",
            borderRadius: 10,
            border: "none",
            cursor: !jobText.trim() || loading ? "not-allowed" : "pointer",
            fontFamily: "'Sora', sans-serif",
            fontSize: 13.5,
            fontWeight: 600,
            color: "white",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            opacity: !jobText.trim() ? 0.4 : 1,
            transition: "all 0.2s",
            background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
            boxShadow: jobText.trim() ? "0 4px 18px rgba(99,102,241,0.32)" : "none",
          }}
        >
          <Icon.Sparkle />
          {loading ? "Analyzing Match…" : "Analyze Match"}
        </button>

        {(jobText || result) && (
          <button
            onClick={reset}
            disabled={loading}
            style={{
              padding: "12px 18px",
              borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.1)",
              background: "rgba(255,255,255,0.03)",
              color: "#94a3b8",
              fontSize: 13,
              fontFamily: "'DM Sans', sans-serif",
              cursor: "pointer",
            }}
          >
            Clear
          </button>
        )}
      </div>

      {error && (
        <p style={{ marginTop: 14, fontSize: 12.5, color: "#f87171", fontFamily: "'DM Sans', sans-serif" }}>
          {error}
        </p>
      )}

      {result && !loading && (
        <div style={{ marginTop: 22, animation: "fadeUp 0.4s ease" }}>
          {(() => {
            const colors = getScoreColor(result.score);
            return (
              <div style={{
                display: "flex", alignItems: "center", gap: 18,
                padding: 18, borderRadius: 14,
                background: colors.bg,
                border: `1px solid ${colors.border}`,
                marginBottom: 18,
              }}>
                <div style={{
                  fontSize: 38, fontWeight: 800, color: colors.main,
                  fontFamily: "'Sora', sans-serif", letterSpacing: "-0.02em", flexShrink: 0,
                }}>
                  {result.score}%
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: colors.main, fontFamily: "'Sora', sans-serif", marginBottom: 3 }}>
                    {getScoreLabel(result.score)}
                  </div>
                  <div style={{ fontSize: 12, color: "#94a3b8", fontFamily: "'DM Sans', sans-serif" }}>
                    {result.matched_keywords?.length || 0} of {result.total_keywords || 0} key requirements found in this resume
                  </div>
                </div>
              </div>
            );
          })()}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 10 }}>
                <span style={{ color: "#34d399" }}><Icon.Check /></span>
                <span style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>
                  Matched ({result.matched_keywords?.length || 0})
                </span>
              </div>
              {!result.matched_keywords?.length ? (
                <p style={{ color: "#64748b", fontSize: 12.5, margin: 0 }}>No overlap found.</p>
              ) : (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {result.matched_keywords.map((kw, i) => (
                    <span key={i} style={{
                      padding: "6px 12px", borderRadius: 999,
                      background: "rgba(52,211,153,0.1)", color: "#86efac",
                      border: "1px solid rgba(52,211,153,0.22)",
                      fontSize: 12, fontFamily: "'DM Mono', monospace",
                    }}>
                      {kw}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 10 }}>
                <span style={{ color: "#f87171" }}><Icon.AlertTriangle /></span>
                <span style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>
                  Missing ({result.missing_keywords?.length || 0})
                </span>
              </div>
              {!result.missing_keywords?.length ? (
                <p style={{ color: "#64748b", fontSize: 12.5, margin: 0 }}>Nothing missing — great fit!</p>
              ) : (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {result.missing_keywords.map((kw, i) => (
                    <span key={i} style={{
                      padding: "6px 12px", borderRadius: 999,
                      background: "rgba(248,113,113,0.08)", color: "#fca5a5",
                      border: "1px solid rgba(248,113,113,0.2)",
                      fontSize: 12, fontFamily: "'DM Mono', monospace",
                    }}>
                      {kw}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}