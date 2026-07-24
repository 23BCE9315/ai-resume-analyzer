import { useState } from "react";
import API from "../services/api";

const Icon = {
  Mail: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" /><path d="M22 7l-10 6L2 7" />
    </svg>
  ),
  Copy: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  ),
  Check: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  Download: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
};

const TEMPLATES = [
  { id: "modern", label: "Modern" },
  { id: "formal", label: "Formal" },
  { id: "startup", label: "Startup" },
  { id: "corporate", label: "Corporate" },
];

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function inputStyle() {
  return {
    width: "100%", padding: "10px 13px", borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.1)",
    background: "rgba(255,255,255,0.03)",
    color: "#e2e8f0", fontSize: 13, fontFamily: "'DM Sans', sans-serif", outline: "none",
  };
}

function Field({ label, value, onChange, placeholder }) {
  return (
    <div>
      <label style={{ display: "block", fontSize: 11, color: "#64748b", fontFamily: "'DM Mono', monospace", marginBottom: 6, letterSpacing: "0.04em", textTransform: "uppercase" }}>
        {label}
      </label>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} style={inputStyle()} />
    </div>
  );
}

export default function CoverLetterGenerator({ resume, jobText }) {
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [hiringManager, setHiringManager] = useState("");
  const [template, setTemplate] = useState("modern");

  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [letterText, setLetterText] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const handleGenerate = async () => {
    if (!resume) return;
    setLoading(true);
    setError("");

    try {
      const res = await API.post("/cover-letter", {
        resume,
        job_text: jobText || "",
        company_name: companyName,
        role,
        hiring_manager: hiringManager,
        template,
      });

      if (res.data?.success === false) {
        setError(res.data.error || "Something went wrong.");
      } else {
        setLetterText(res.data.full_text);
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

  const handleCopy = async () => {
    const ok = await copyToClipboard(letterText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const handleExport = async (format) => {
    if (!letterText) return;
    setExporting(true);

    try {
      const res = await API.post(
        "/cover-letter/export",
        { letter_text: letterText, format },
        { responseType: "blob" }
      );
      const blob = new Blob([res.data]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = format === "docx" ? "cover_letter.docx" : "cover_letter.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError("Failed to export the cover letter. Please try again.");
    } finally {
      setExporting(false);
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
        <span style={{ color: "#818cf8", display: "flex" }}><Icon.Mail /></span>
        <h3 style={{ color: "#f1f5f9", margin: 0, fontSize: 16, fontWeight: 600, fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em" }}>
          Cover Letter Generator
        </h3>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 16 }}>
        <Field label="Company Name" value={companyName} onChange={setCompanyName} placeholder="e.g. Acme Corp" />
        <Field label="Role" value={role} onChange={setRole} placeholder="e.g. SDE Intern" />
        <Field label="Hiring Manager (optional)" value={hiringManager} onChange={setHiringManager} placeholder="e.g. Ms. Sharma" />
      </div>

      <div style={{ marginBottom: 18 }}>
        <label style={{ display: "block", fontSize: 11, color: "#64748b", fontFamily: "'DM Mono', monospace", marginBottom: 8, letterSpacing: "0.04em", textTransform: "uppercase" }}>
          Template
        </label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {TEMPLATES.map((t) => {
            const active = template === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTemplate(t.id)}
                style={{
                  padding: "8px 16px", borderRadius: 10,
                  border: active ? "1px solid rgba(99,102,241,0.4)" : "1px solid rgba(255,255,255,0.08)",
                  background: active ? "rgba(99,102,241,0.14)" : "rgba(255,255,255,0.03)",
                  color: active ? "#a5b4fc" : "#94a3b8",
                  fontSize: 12.5, fontWeight: 600, fontFamily: "'Sora', sans-serif", cursor: "pointer",
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <button
        onClick={handleGenerate}
        disabled={!resume || loading}
        style={{
          padding: "11px 20px", borderRadius: 10, border: "none",
          cursor: !resume || loading ? "not-allowed" : "pointer",
          fontFamily: "'Sora', sans-serif", fontSize: 13, fontWeight: 600, color: "white",
          background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
          boxShadow: "0 4px 16px rgba(99,102,241,0.3)",
          opacity: loading ? 0.7 : 1,
        }}
      >
        {loading ? "Generating…" : "Generate Cover Letter"}
      </button>

      {error && (
        <p style={{ marginTop: 14, fontSize: 12.5, color: "#f87171", fontFamily: "'DM Sans', sans-serif" }}>{error}</p>
      )}

      {letterText && !loading && (
        <div style={{ marginTop: 20, animation: "fadeUp 0.4s ease" }}>
          <textarea
            value={letterText}
            onChange={(e) => setLetterText(e.target.value)}
            rows={14}
            style={{
              width: "100%", padding: "16px", borderRadius: 14,
              border: "1px solid rgba(255,255,255,0.1)",
              background: "rgba(255,255,255,0.02)",
              color: "#e2e8f0", fontSize: 13, lineHeight: 1.7,
              fontFamily: "'DM Sans', sans-serif", outline: "none", resize: "vertical",
            }}
          />

          <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
            <button
              onClick={handleCopy}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "9px 15px", borderRadius: 10,
                border: `1px solid ${copied ? "rgba(52,211,153,0.35)" : "rgba(255,255,255,0.1)"}`,
                background: copied ? "rgba(52,211,153,0.1)" : "rgba(255,255,255,0.04)",
                color: copied ? "#34d399" : "#94a3b8",
                fontSize: 12.5, fontWeight: 500, fontFamily: "'DM Sans', sans-serif", cursor: "pointer",
              }}
            >
              {copied ? <Icon.Check /> : <Icon.Copy />}
              {copied ? "Copied" : "Copy"}
            </button>

            <button
              onClick={() => handleExport("pdf")}
              disabled={exporting}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "9px 15px", borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.1)",
                background: "rgba(255,255,255,0.04)",
                color: "#94a3b8", fontSize: 12.5, fontWeight: 500,
                fontFamily: "'DM Sans', sans-serif", cursor: exporting ? "not-allowed" : "pointer",
                opacity: exporting ? 0.6 : 1,
              }}
            >
              <Icon.Download /> Download PDF
            </button>

            <button
              onClick={() => handleExport("docx")}
              disabled={exporting}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "9px 15px", borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.1)",
                background: "rgba(255,255,255,0.04)",
                color: "#94a3b8", fontSize: 12.5, fontWeight: 500,
                fontFamily: "'DM Sans', sans-serif", cursor: exporting ? "not-allowed" : "pointer",
                opacity: exporting ? 0.6 : 1,
              }}
            >
              <Icon.Download /> Download DOCX
            </button>
          </div>
        </div>
      )}
    </div>
  );
}