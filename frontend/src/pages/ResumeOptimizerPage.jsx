import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import API from "../services/api";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";

function ScoreBadge({ label, score, highlight }) {
  const color = highlight ? "#34d399" : "#94a3b8";
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 30, fontWeight: 800, color, fontFamily: "'Sora', sans-serif" }}>{score}</div>
      <div style={{ fontSize: 11, color: "#64748b", fontFamily: "'DM Mono', monospace" }}>{label}</div>
    </div>
  );
}

function ResumePanel({ title, resume, changedFields = [] }) {
  const fields = [
    { key: "skills", label: "Skills", value: Array.isArray(resume.skills) ? resume.skills.join(", ") : resume.skills },
    { key: "education", label: "Education", value: resume.education },
    { key: "projects", label: "Projects", value: resume.projects },
    { key: "experience", label: "Experience", value: resume.experience },
  ];

  return (
    <div style={{ flex: 1, minWidth: 280, padding: 18, borderRadius: 14, background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)" }}>
      <h4 style={{ margin: "0 0 14px", fontSize: 12.5, fontWeight: 600, color: "#94a3b8", letterSpacing: "0.02em", textTransform: "uppercase" }}>{title}</h4>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {fields.map(({ key, label, value }) => {
          if (!value) return null;
          const changed = changedFields.includes(key);
          return (
            <div key={key} style={{ padding: "10px 12px", borderRadius: 10, background: changed ? "rgba(52,211,153,0.06)" : "transparent", border: changed ? "1px solid rgba(52,211,153,0.22)" : "1px solid transparent" }}>
              <div style={{ fontSize: 10.5, color: changed ? "#34d399" : "#64748b", marginBottom: 5, textTransform: "uppercase" }}>{label}{changed ? " · Updated" : ""}</div>
              <div style={{ fontSize: 12.5, color: "#cbd5e1", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{value}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DiffLine({ diff }) {
  return (
    <span style={{ lineHeight: 1.7 }}>
      {diff.map((tok, i) => {
        if (tok.op === "removed") {
          return <span key={i} style={{ textDecoration: "line-through", color: "#f87171", opacity: 0.75 }}>{tok.text} </span>;
        }
        if (tok.op === "added") {
          return <span key={i} style={{ color: "#34d399", fontWeight: 600 }}>{tok.text} </span>;
        }
        return <span key={i} style={{ color: "#cbd5e1" }}>{tok.text} </span>;
      })}
    </span>
  );
}

const CATEGORY_META = {
  grammar: { label: "Grammar", color: "#60a5fa" },
  filler: { label: "Filler removed", color: "#a78bfa" },
  tone: { label: "Tone", color: "#f472b6" },
  action_verb: { label: "Action verb", color: "#34d399" },
  readability: { label: "Readability", color: "#fbbf24" },
};

function ChangeLogCard({ changeLog }) {
  const bySection = {};
  for (const entry of changeLog) {
    (bySection[entry.section] ||= []).push(entry);
  }
  const sectionLabels = { education: "Education", projects: "Projects", experience: "Experience" };

  return (
    <Card title="What Changed & Why" style={{ marginBottom: 18 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {Object.entries(bySection).map(([section, entries]) => (
          <div key={section}>
            <h4 style={{ margin: "0 0 10px", fontSize: 11.5, fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.03em" }}>
              {sectionLabels[section] || section}
            </h4>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {entries.map((entry, i) => {
                const reasons = [...(entry.changes || []), ...(entry.suggestions || [])];
                return (
                  <div key={i} style={{ padding: "12px 14px", borderRadius: 10, background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)" }}>
                    <div style={{ fontSize: 12.5, marginBottom: 8 }}>
                      <DiffLine diff={entry.diff} />
                    </div>
                    {reasons.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {reasons.map((r, j) => {
                          const meta = CATEGORY_META[r.category] || { label: r.category, color: "#94a3b8" };
                          return (
                            <span key={j} title={r.reason} style={{
                              fontSize: 10.5, padding: "3px 9px", borderRadius: 999,
                              background: `${meta.color}1a`, border: `1px solid ${meta.color}40`, color: meta.color,
                              fontFamily: "'DM Mono', monospace",
                            }}>
                              {meta.label}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function KeywordCoverageCard({ keywordAnalysis }) {
  if (!keywordAnalysis) return null;
  const { emphasized = [], listed_only = [], missing = [] } = keywordAnalysis;
  if (!emphasized.length && !listed_only.length && !missing.length) return null;

  const groups = [
    { label: "Emphasized", items: emphasized, color: "#34d399", note: "In your Skills and mentioned in your bullets" },
    { label: "Listed but not emphasized", items: listed_only, color: "#fbbf24", note: "In your Skills, but no bullet mentions it" },
    { label: "Not found", items: missing, color: "#f87171", note: "Add only if genuinely true of your background" },
  ];

  return (
    <Card title="Keyword Coverage" style={{ marginBottom: 18 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {groups.filter((g) => g.items.length > 0).map((g) => (
          <div key={g.label}>
            <div style={{ fontSize: 12, fontWeight: 600, color: g.color, marginBottom: 4 }}>{g.label}</div>
            <div style={{ fontSize: 11.5, color: "#64748b", marginBottom: 6 }}>{g.note}</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {g.items.map((kw) => (
                <span key={kw} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 999, background: `${g.color}14`, border: `1px solid ${g.color}35`, color: g.color }}>
                  {kw}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

async function copyToClipboard(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

export default function ResumeOptimizerPage() {
  const { resume, jobText } = useResume();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const handleOptimize = async () => {
    if (!resume) return;
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await API.post("/rewrite-resume", { resume, job_text: jobText || "" });
      if (res.data?.success === false) {
        setError(res.data.error || "Something went wrong.");
      } else {
        setResult(res.data);
      }
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!resume) return;
    setDownloading(true);
    try {
      const res = await API.post(
        "/rewrite-resume/download",
        { resume, job_text: jobText || "" },
        { responseType: "blob" }
      );
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "optimized_resume.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to download the PDF. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  const [downloadingComparison, setDownloadingComparison] = useState(false);

  const handleDownloadComparisonPdf = async () => {
    if (!resume) return;
    setDownloadingComparison(true);
    try {
      const res = await API.post(
        "/rewrite-resume/comparison-download",
        { resume, job_text: jobText || "" },
        { responseType: "blob" }
      );
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "resume_comparison_report.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to download the comparison report. Please try again.");
    } finally {
      setDownloadingComparison(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    const r = result.optimized_resume;
    const text = [
      r.name, [r.email, r.phone].filter(Boolean).join(" | "), "",
      "SKILLS", Array.isArray(r.skills) ? r.skills.join(", ") : r.skills, "",
      "EDUCATION", r.education, "", "EXPERIENCE", r.experience, "", "PROJECTS", r.projects,
    ].join("\n");
    const ok = await copyToClipboard(text);
    if (ok) { setCopied(true); setTimeout(() => setCopied(false), 1600); }
  };

  if (!resume) {
    return (
      <Card>
        <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>No resume loaded yet</h2>
        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "#64748b" }}>Upload a resume first to optimize it.</p>
        <button onClick={() => navigate("/dashboard/upload")} style={{ padding: "10px 18px", borderRadius: 10, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontFamily: "'Sora', sans-serif", fontSize: 13, fontWeight: 600 }}>
          Upload Resume
        </button>
      </Card>
    );
  }

  const changedFields = result ? [...Object.keys(result.changes || {}), "skills"] : [];
  const improvement = result ? result.ats_improvement : 0;

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", marginBottom: 18 }}>
        Resume Optimizer
      </h1>

      <Card style={{ marginBottom: 18 }}>
        <p style={{ margin: "0 0 16px", fontSize: 13, color: "#94a3b8", lineHeight: 1.6 }}>
          Strengthens wording, removes filler, and reorders skills to match the job description — without inventing experience, projects, or skills you don't already have.
        </p>
        <motion.button
          whileHover={{ y: -1 }}
          onClick={handleOptimize}
          disabled={loading}
          style={{
            padding: "12px 22px", borderRadius: 10, border: "none", cursor: loading ? "not-allowed" : "pointer",
            background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white",
            fontFamily: "'Sora', sans-serif", fontSize: 13.5, fontWeight: 600, opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? "Optimizing…" : "Optimize Resume"}
        </motion.button>
        {error && <p style={{ marginTop: 12, fontSize: 12.5, color: "#f87171" }}>{error}</p>}
      </Card>

      {result && !loading && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Card style={{ marginBottom: 18 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 24, flexWrap: "wrap" }}>
              <ScoreBadge label="ORIGINAL ATS" score={result.original_ats} />
              <span style={{ color: "#475569", fontSize: 20 }}>→</span>
              <ScoreBadge label="OPTIMIZED ATS" score={result.optimized_ats} highlight={improvement > 0} />
              {improvement !== 0 && (
                <div style={{
                  padding: "8px 16px", borderRadius: 999,
                  background: improvement > 0 ? "rgba(52,211,153,0.12)" : "rgba(248,113,113,0.1)",
                  border: `1px solid ${improvement > 0 ? "rgba(52,211,153,0.3)" : "rgba(248,113,113,0.25)"}`,
                  color: improvement > 0 ? "#34d399" : "#f87171", fontSize: 13, fontWeight: 700,
                }}>
                  {improvement > 0 ? "+" : ""}{improvement} ATS Improvement
                </div>
              )}
            </div>
          </Card>

          <Card title="Original vs Optimized" style={{ marginBottom: 18 }}>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
              <ResumePanel title="Original Resume" resume={result.original_resume} />
              <ResumePanel title="Optimized Resume" resume={result.optimized_resume} changedFields={changedFields} />
            </div>
          </Card>

          <KeywordCoverageCard keywordAnalysis={result.keyword_analysis} />

          {result.change_log && result.change_log.length > 0 ? (
            <ChangeLogCard changeLog={result.change_log} />
          ) : (
            Object.keys(result.changes || {}).length > 0 && (
              <Card title="Summary of Changes" style={{ marginBottom: 18 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {Object.entries(result.changes).map(([field, changes]) =>
                    changes.map((change, i) => (
                      <div key={`${field}-${i}`} style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.15)", fontSize: 12, color: "#cbd5e1", lineHeight: 1.6 }}>
                        {change}
                      </div>
                    ))
                  )}
                </div>
              </Card>
            )
          )}

          <Card>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button onClick={handleCopy} style={{ padding: "10px 16px", borderRadius: 10, border: `1px solid ${copied ? "rgba(52,211,153,0.35)" : "rgba(255,255,255,0.1)"}`, background: copied ? "rgba(52,211,153,0.1)" : "rgba(255,255,255,0.04)", color: copied ? "#34d399" : "#94a3b8", fontSize: 12.5, cursor: "pointer" }}>
                {copied ? "Copied" : "Copy Resume"}
              </button>
              <button onClick={handleDownloadPdf} disabled={downloading} style={{ padding: "10px 16px", borderRadius: 10, border: "none", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 12.5, fontWeight: 600, cursor: downloading ? "not-allowed" : "pointer", opacity: downloading ? 0.7 : 1 }}>
                {downloading ? "Preparing PDF…" : "Download Optimized Resume PDF"}
              </button>
              <button onClick={handleDownloadComparisonPdf} disabled={downloadingComparison} style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid rgba(99,102,241,0.3)", background: "rgba(99,102,241,0.08)", color: "#a5b4fc", fontSize: 12.5, fontWeight: 600, cursor: downloadingComparison ? "not-allowed" : "pointer", opacity: downloadingComparison ? 0.7 : 1 }}>
                {downloadingComparison ? "Preparing report…" : "Download Comparison Report"}
              </button>
            </div>
          </Card>
        </motion.div>
      )}
    </div>
  );
}