import { useState } from "react";
import API from "../services/api";

const Icon = {
  FileText: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  ),
  Download: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
};

export default function ReportGenerator({ resume, jobText }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const handleDownload = async () => {
    if (!resume) return;
    setLoading(true);
    setError("");
    setDone(false);

    try {
      const res = await API.post(
        "/report",
        { resume, job_text: jobText || "" },
        { responseType: "blob" }
      );
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "resume_report.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setDone(true);
      setTimeout(() => setDone(false), 2500);
    } catch (err) {
      setError("Failed to generate the report. Please try again.");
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
        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{
          width: 40, height: 40, borderRadius: 12, flexShrink: 0,
          background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.25)",
          display: "flex", alignItems: "center", justifyContent: "center", color: "#818cf8",
        }}>
          <Icon.FileText />
        </span>
        <div>
          <h3 style={{ margin: "0 0 3px", fontSize: 15.5, fontWeight: 600, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>
            Full PDF Report
          </h3>
          <p style={{ margin: 0, fontSize: 12, color: "#64748b", fontFamily: "'DM Sans', sans-serif" }}>
            ATS score, statistics, skills, sections, job match, quality grade, company readiness & roadmap — all in one document.
          </p>
        </div>
      </div>

      <button
        onClick={handleDownload}
        disabled={!resume || loading}
        style={{
          display: "flex", alignItems: "center", gap: 8,
          padding: "11px 20px", borderRadius: 10, border: "none",
          cursor: !resume || loading ? "not-allowed" : "pointer",
          fontFamily: "'Sora', sans-serif", fontSize: 13, fontWeight: 600, color: "white",
          background: done ? "linear-gradient(135deg, #34d399, #16a34a)" : "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
          boxShadow: "0 4px 16px rgba(99,102,241,0.3)",
          opacity: loading ? 0.7 : 1,
          flexShrink: 0,
          transition: "background 0.3s",
        }}
      >
        <Icon.Download />
        {loading ? "Generating…" : done ? "Downloaded!" : "Download Report"}
      </button>

      {error && (
        <p style={{ margin: 0, fontSize: 12.5, color: "#f87171", fontFamily: "'DM Sans', sans-serif", width: "100%" }}>{error}</p>
      )}
    </div>
  );
}