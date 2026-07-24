import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import API from "../services/api";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";

const TEMPLATES = [
  { id: "modern", label: "Modern" }, { id: "formal", label: "Formal" },
  { id: "startup", label: "Startup" }, { id: "corporate", label: "Corporate" },
];

async function copyToClipboard(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

function Field({ label, value, onChange, placeholder }) {
  return (
    <div>
      <label style={{ display: "block", fontSize: 11, color: "#64748b", marginBottom: 6, textTransform: "uppercase" }}>{label}</label>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} style={{ width: "100%", padding: "10px 13px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.03)", color: "#e2e8f0", fontSize: 13, outline: "none" }} />
    </div>
  );
}

export default function CoverLetterPage() {
  const { resume, jobText } = useResume();
  const navigate = useNavigate();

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
      const res = await API.post("/cover-letter", { resume, job_text: jobText || "", company_name: companyName, role, hiring_manager: hiringManager, template });
      if (res.data?.success === false) setError(res.data.error || "Something went wrong.");
      else setLetterText(res.data.full_text);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    const ok = await copyToClipboard(letterText);
    if (ok) { setCopied(true); setTimeout(() => setCopied(false), 1600); }
  };

  const handleExport = async (format) => {
    if (!letterText) return;
    setExporting(true);
    try {
      const res = await API.post("/cover-letter/export", { letter_text: letterText, format }, { responseType: "blob" });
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

  if (!resume) {
    return (
      <Card>
        <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>No resume loaded yet</h2>
        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "#64748b" }}>Upload a resume to generate a cover letter.</p>
        <button onClick={() => navigate("/dashboard/upload")} style={{ padding: "10px 18px", borderRadius: 10, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 13, fontWeight: 600 }}>
          Upload Resume
        </button>
      </Card>
    );
  }

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", marginBottom: 18 }}>
        Cover Letter Generator
      </h1>

      <Card style={{ marginBottom: 18 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 16 }}>
          <Field label="Company Name" value={companyName} onChange={setCompanyName} placeholder="e.g. Acme Corp" />
          <Field label="Role" value={role} onChange={setRole} placeholder="e.g. SDE Intern" />
          <Field label="Hiring Manager (optional)" value={hiringManager} onChange={setHiringManager} placeholder="e.g. Ms. Sharma" />
        </div>

        <div style={{ marginBottom: 18 }}>
          <label style={{ display: "block", fontSize: 11, color: "#64748b", marginBottom: 8, textTransform: "uppercase" }}>Template</label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {TEMPLATES.map((t) => {
              const active = template === t.id;
              return (
                <button key={t.id} onClick={() => setTemplate(t.id)} style={{ padding: "8px 16px", borderRadius: 10, border: active ? "1px solid rgba(99,102,241,0.4)" : "1px solid rgba(255,255,255,0.08)", background: active ? "rgba(99,102,241,0.14)" : "rgba(255,255,255,0.03)", color: active ? "#a5b4fc" : "#94a3b8", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <button onClick={handleGenerate} disabled={loading} style={{ padding: "11px 20px", borderRadius: 10, border: "none", cursor: loading ? "not-allowed" : "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 13, fontWeight: 600, opacity: loading ? 0.7 : 1 }}>
          {loading ? "Generating…" : "Generate Cover Letter"}
        </button>
        {error && <p style={{ marginTop: 14, fontSize: 12.5, color: "#f87171" }}>{error}</p>}
      </Card>

      {letterText && !loading && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card>
            <textarea
              value={letterText}
              onChange={(e) => setLetterText(e.target.value)}
              rows={14}
              style={{ width: "100%", padding: 16, borderRadius: 14, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.02)", color: "#e2e8f0", fontSize: 13, lineHeight: 1.7, outline: "none", resize: "vertical" }}
            />
            <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
              <button onClick={handleCopy} style={{ padding: "9px 15px", borderRadius: 10, border: "1px solid " + (copied ? "rgba(52,211,153,0.35)" : "rgba(255,255,255,0.1)"), background: copied ? "rgba(52,211,153,0.1)" : "rgba(255,255,255,0.04)", color: copied ? "#34d399" : "#94a3b8", fontSize: 12.5, cursor: "pointer" }}>
                {copied ? "Copied" : "Copy"}
              </button>
              <button onClick={() => handleExport("pdf")} disabled={exporting} style={{ padding: "9px 15px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.04)", color: "#94a3b8", fontSize: 12.5, cursor: exporting ? "not-allowed" : "pointer", opacity: exporting ? 0.6 : 1 }}>
                Download PDF
              </button>
              <button onClick={() => handleExport("docx")} disabled={exporting} style={{ padding: "9px 15px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.04)", color: "#94a3b8", fontSize: 12.5, cursor: exporting ? "not-allowed" : "pointer", opacity: exporting ? 0.6 : 1 }}>
                Download DOCX
              </button>
            </div>
          </Card>
        </motion.div>
      )}
    </div>
  );
}