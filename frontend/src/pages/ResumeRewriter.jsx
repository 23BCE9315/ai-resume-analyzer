import { useState } from "react";
import API from "../services/api";

const Icon = {
  Wand: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M15 9h0M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5" />
    </svg>
  ),
  Copy: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  ),
  Download: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
  Check: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  ArrowDown: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19" /><polyline points="19 12 12 19 5 12" />
    </svg>
  ),
};

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function resumeToPlainText(resume) {
  const lines = [];
  if (resume.name) lines.push(resume.name);
  if (resume.email || resume.phone) lines.push([resume.email, resume.phone].filter(Boolean).join(" | "));
  lines.push("");

  if (resume.skills?.length) {
    lines.push("SKILLS");
    lines.push(resume.skills.join(", "));
    lines.push("");
  }
  if (resume.education) {
    lines.push("EDUCATION");
    lines.push(resume.education);
    lines.push("");
  }
  if (resume.projects) {
    lines.push("PROJECTS");
    lines.push(resume.projects);
    lines.push("");
  }
  if (resume.experience) {
    lines.push("EXPERIENCE");
    lines.push(resume.experience);
    lines.push("");
  }
  return lines.join("\n");
}

function CopyButton({ text, label = "Copy" }) {
  const [copied, setCopied] = useState(false);
  const handleClick = async (e) => {
    e.stopPropagation();
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };
  return (
    <button
      onClick={handleClick}
      style={{
        display: "flex", alignItems: "center", gap: 6,
        padding: "7px 13px", borderRadius: 8,
        border: `1px solid ${copied ? "rgba(52,211,153,0.35)" : "rgba(255,255,255,0.1)"}`,
        background: copied ? "rgba(52,211,153,0.1)" : "rgba(255,255,255,0.04)",
        color: copied ? "#34d399" : "#94a3b8",
        fontSize: 12, fontWeight: 500, fontFamily: "'DM Sans', sans-serif",
        cursor: "pointer", transition: "all 0.18s", flexShrink: 0,
      }}
    >
      {copied ? <Icon.Check /> : <Icon.Copy />}
      {copied ? "Copied" : label}
    </button>
  );
}

function ScoreBadge({ label, score, highlight }) {
  const color = highlight ? "#34d399" : "#94a3b8";
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 32, fontWeight: 800, color, fontFamily: "'Sora', sans-serif" }}>{score}</div>
      <div style={{ fontSize: 11, color: "#64748b", fontFamily: "'DM Mono', monospace", letterSpacing: "0.05em", textTransform: "uppercase" }}>{label}</div>
    </div>
  );
}

function ResumeTextPanel({ title, resume, highlightChangedFields = [] }) {
  const fields = [
    { key: "skills", label: "Skills", value: Array.isArray(resume.skills) ? resume.skills.join(", ") : resume.skills },
    { key: "education", label: "Education", value: resume.education },
    { key: "projects", label: "Projects", value: resume.projects },
    { key: "experience", label: "Experience", value: resume.experience },
  ];

  return (
    <div style={{
      flex: 1, minWidth: 280,
      padding: 18, borderRadius: 14,
      background: "rgba(255,255,255,0.025)",
      border: "1px solid rgba(255,255,255,0.07)",
    }}>
      <h4 style={{ margin: "0 0 14px", fontSize: 13.5, fontWeight: 600, color: "#94a3b8", fontFamily: "'Sora', sans-serif", letterSpacing: "0.02em", textTransform: "uppercase" }}>
        {title}
      </h4>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {fields.map(({ key, label, value }) => {
          const changed = highlightChangedFields.includes(key);
          if (!value) return null;
          return (
            <div
              key={key}
              style={{
                padding: "10px 12px",
                borderRadius: 10,
                background: changed ? "rgba(52,211,153,0.06)" : "transparent",
                border: changed ? "1px solid rgba(52,211,153,0.22)" : "1px solid transparent",
              }}
            >
              <div style={{ fontSize: 10.5, color: changed ? "#34d399" : "#64748b", fontFamily: "'DM Mono', monospace", letterSpacing: "0.05em", marginBottom: 5, textTransform: "uppercase" }}>
                {label}{changed ? " · Updated" : ""}
              </div>
              <div style={{ fontSize: 12.5, color: "#cbd5e1", lineHeight: 1.6, fontFamily: "'DM Sans', sans-serif", whiteSpace: "pre-wrap" }}>
                {value}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ResumeRewriter({ resume, jobText }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const handleOptimize = async () => {
    if (!resume) return;
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await API.post("/rewrite-resume", {
        resume,
        job_text: jobText || "",
      });

      if (res.data?.success === false) {
        setError(res.data.error || "Something went wrong while optimizing.");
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

  const handleDownloadText = () => {
    if (!result) return;
    const text = resumeToPlainText(result.optimized_resume);
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "optimized_resume.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const changedFields = result ? Object.keys(result.changes || {}) : [];
  const improvement = result ? result.ats_improvement : 0;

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
          <span style={{ color: "#818cf8", display: "flex" }}><Icon.Wand /></span>
          <h3 style={{ color: "#f1f5f9", margin: 0, fontSize: 16, fontWeight: 600, fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em" }}>
            AI Resume Optimizer
          </h3>
        </div>

        <button
          onClick={handleOptimize}
          disabled={!resume || loading}
          style={{
            padding: "10px 18px",
            borderRadius: 10,
            border: "none",
            cursor: !resume || loading ? "not-allowed" : "pointer",
            fontFamily: "'Sora', sans-serif",
            fontSize: 13,
            fontWeight: 600,
            color: "white",
            background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
            boxShadow: "0 4px 16px rgba(99,102,241,0.3)",
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? "Optimizing…" : "Optimize Resume"}
        </button>
      </div>

      <p style={{ margin: "0 0 4px", fontSize: 12.5, color: "#64748b", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.6 }}>
        Strengthens wording, removes filler, and reorders skills to match the job description — without inventing any experience, projects, or skills you don't already have.
      </p>

      {error && (
        <p style={{ marginTop: 14, fontSize: 12.5, color: "#f87171", fontFamily: "'DM Sans', sans-serif" }}>{error}</p>
      )}

      {result && !loading && (
        <div style={{ marginTop: 22, animation: "fadeUp 0.4s ease" }}>
          {/* ATS Improvement */}
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: 24,
            padding: "20px 18px", borderRadius: 14, marginBottom: 20,
            background: improvement > 0 ? "rgba(52,211,153,0.07)" : "rgba(255,255,255,0.03)",
            border: `1px solid ${improvement > 0 ? "rgba(52,211,153,0.22)" : "rgba(255,255,255,0.08)"}`,
          }}>
            <ScoreBadge label="Original ATS" score={result.original_ats} />
            <span style={{ color: "#475569" }}><Icon.ArrowDown /></span>
            <ScoreBadge label="Optimized ATS" score={result.optimized_ats} highlight={improvement > 0} />
            {improvement !== 0 && (
              <div style={{
                padding: "8px 16px", borderRadius: 999,
                background: improvement > 0 ? "rgba(52,211,153,0.12)" : "rgba(248,113,113,0.1)",
                border: `1px solid ${improvement > 0 ? "rgba(52,211,153,0.3)" : "rgba(248,113,113,0.25)"}`,
                color: improvement > 0 ? "#34d399" : "#f87171",
                fontSize: 13, fontWeight: 700, fontFamily: "'Sora', sans-serif",
              }}>
                {improvement > 0 ? "+" : ""}{improvement} ATS Improvement
              </div>
            )}
          </div>

          {/* Original vs Optimized */}
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 18 }}>
            <ResumeTextPanel title="Original Resume" resume={result.original_resume} />
            <ResumeTextPanel title="Optimized Resume" resume={result.optimized_resume} highlightChangedFields={[...changedFields, "skills"]} />
          </div>

          {/* Change notes */}
          {changedFields.length > 0 && (
            <div style={{ marginBottom: 18 }}>
              <h4 style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Sora', sans-serif" }}>
                What changed
              </h4>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {changedFields.map((field) =>
                  (result.changes[field] || []).map((change, i) => (
                    <div key={`${field}-${i}`} style={{
                      padding: "10px 12px", borderRadius: 10,
                      background: "rgba(99,102,241,0.06)",
                      border: "1px solid rgba(99,102,241,0.15)",
                      fontSize: 12, color: "#cbd5e1", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.6,
                    }}>
                      {change}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <CopyButton text={resumeToPlainText(result.optimized_resume)} label="Copy Optimized Resume" />
            <button
              onClick={handleDownloadText}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "7px 13px", borderRadius: 8,
                border: "1px solid rgba(255,255,255,0.1)",
                background: "rgba(255,255,255,0.04)",
                color: "#94a3b8", fontSize: 12, fontWeight: 500,
                fontFamily: "'DM Sans', sans-serif", cursor: "pointer",
              }}
            >
              <Icon.Download />
              Download as Text
            </button>
          </div>
          <p style={{ marginTop: 10, fontSize: 11, color: "#475569", fontFamily: "'DM Mono', monospace" }}>
            PDF/DOCX export coming soon — text export available now.
          </p>
        </div>
      )}
    </div>
  );
}