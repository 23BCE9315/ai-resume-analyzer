import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import API from "../services/api";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";

const DEVICE_SIZES = {
  desktop: { width: "100%", height: 560, label: "Desktop" },
  tablet: { width: 480, height: 560, label: "Tablet" },
  mobile: { width: 320, height: 560, label: "Mobile" },
};

async function copyToClipboard(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

export default function PortfolioPage() {
  const { resume } = useResume();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [html, setHtml] = useState(null);
  const [error, setError] = useState("");
  const [device, setDevice] = useState("desktop");
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  const handleGenerate = async () => {
    if (!resume) return;
    setLoading(true);
    setError("");
    setHtml(null);
    try {
      const res = await API.post("/generate-portfolio", { resume });
      if (res.data?.success === false) setError(res.data.error || "Something went wrong.");
      else setHtml(res.data.html);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!html) return;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "portfolio.html";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // FIX for the previously-broken "Mail Me" button: opens the
  // user's mail client via a real mailto: link. The generated
  // portfolio HTML itself already does this correctly for visitors
  // (portfolio_service.py always emits mailto:{email}) — this
  // button mirrors that same behavior here for a quick test.
  const handleMailMe = () => {
    if (!resume?.email) {
      setError("This resume has no email detected, so there's no address to mail.");
      return;
    }
    window.location.href = "mailto:" + resume.email;
  };

  const handleCopyLink = async () => {
    if (!html) return;
    // No hosting/deployment step exists yet, so there is no real
    // public URL to copy. Copying the raw HTML content is the
    // closest honest substitute right now, clearly distinct from
    // "Download" which saves it as a file.
    const ok = await copyToClipboard(html);
    if (ok) { setCopied(true); setTimeout(() => setCopied(false), 1800); }
  };

  const handleShare = async () => {
    if (!html) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: "My Portfolio", text: "Check out my portfolio" });
        setShared(true);
        setTimeout(() => setShared(false), 1800);
      } catch {
        // user cancelled the native share sheet
      }
    } else {
      setError("Native sharing isn't supported in this browser. Use Download or Copy instead.");
    }
  };

  if (!resume) {
    return (
      <Card>
        <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>No resume loaded yet</h2>
        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "#64748b" }}>Upload a resume to generate a portfolio.</p>
        <button onClick={() => navigate("/dashboard/upload")} style={{ padding: "10px 18px", borderRadius: 10, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 13, fontWeight: 600 }}>
          Upload Resume
        </button>
      </Card>
    );
  }

  const deviceConfig = DEVICE_SIZES[device];

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", marginBottom: 18 }}>
        Portfolio Generator
      </h1>

      <Card style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <p style={{ margin: 0, fontSize: 13, color: "#94a3b8" }}>
            Builds a standalone dark-themed portfolio site from this resume.
          </p>
          <button onClick={handleGenerate} disabled={loading} style={{ padding: "10px 18px", borderRadius: 10, border: "none", cursor: loading ? "not-allowed" : "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 13, fontWeight: 600, opacity: loading ? 0.7 : 1, flexShrink: 0 }}>
            {loading ? "Building…" : "Generate Portfolio"}
          </button>
        </div>
        {error && <p style={{ marginTop: 12, fontSize: 12.5, color: "#f87171" }}>{error}</p>}
      </Card>

      {html && !loading && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card style={{ marginBottom: 18 }}>
            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              {Object.entries(DEVICE_SIZES).map(([key, cfg]) => (
                <button key={key} onClick={() => setDevice(key)} style={{
                  padding: "7px 14px", borderRadius: 9,
                  border: device === key ? "1px solid rgba(99,102,241,0.4)" : "1px solid rgba(255,255,255,0.08)",
                  background: device === key ? "rgba(99,102,241,0.14)" : "rgba(255,255,255,0.03)",
                  color: device === key ? "#a5b4fc" : "#94a3b8", fontSize: 12.5, fontWeight: 600, cursor: "pointer",
                }}>
                  {cfg.label}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", justifyContent: "center", background: "rgba(0,0,0,0.2)", borderRadius: 14, padding: 16 }}>
              <div style={{ width: deviceConfig.width, maxWidth: "100%", height: deviceConfig.height, borderRadius: 12, overflow: "hidden", border: "1px solid rgba(255,255,255,0.1)" }}>
                <iframe srcDoc={html} title="Portfolio preview" style={{ width: "100%", height: "100%", border: "none", background: "#07090f" }} sandbox="" />
              </div>
            </div>
          </Card>

          <Card title="Actions">
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button onClick={handleDownload} style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.04)", color: "#94a3b8", fontSize: 12.5, cursor: "pointer" }}>
                Download Portfolio
              </button>
              <button onClick={handleCopyLink} style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid " + (copied ? "rgba(52,211,153,0.35)" : "rgba(255,255,255,0.1)"), background: copied ? "rgba(52,211,153,0.1)" : "rgba(255,255,255,0.04)", color: copied ? "#34d399" : "#94a3b8", fontSize: 12.5, cursor: "pointer" }}>
                {copied ? "Copied" : "Copy Portfolio HTML"}
              </button>
              <button onClick={handleShare} style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid " + (shared ? "rgba(52,211,153,0.35)" : "rgba(255,255,255,0.1)"), background: shared ? "rgba(52,211,153,0.1)" : "rgba(255,255,255,0.04)", color: shared ? "#34d399" : "#94a3b8", fontSize: 12.5, cursor: "pointer" }}>
                {shared ? "Shared" : "Share Portfolio"}
              </button>
              <button onClick={handleMailMe} style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.04)", color: "#94a3b8", fontSize: 12.5, cursor: "pointer" }}>
                Mail Me
              </button>
              {resume.github && (
                <a href={resume.github} target="_blank" rel="noopener noreferrer" style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.04)", color: "#94a3b8", fontSize: 12.5, textDecoration: "none" }}>
                  GitHub
                </a>
              )}
              {resume.linkedin && (
                <a href={resume.linkedin} target="_blank" rel="noopener noreferrer" style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.04)", color: "#94a3b8", fontSize: 12.5, textDecoration: "none" }}>
                  LinkedIn
                </a>
              )}
            </div>
            <p style={{ marginTop: 12, fontSize: 11, color: "#475569" }}>
              No hosting is set up yet, so "Copy Portfolio HTML" copies the raw file content rather than a live public URL — paste it into any static host (GitHub Pages, Netlify, Vercel) to get a real shareable link.
            </p>
          </Card>
        </motion.div>
      )}
    </div>
  );
}