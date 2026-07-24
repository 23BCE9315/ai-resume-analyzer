import { useState } from "react";
import API from "../services/api";

const Icon = {
  Globe: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  ),
  Download: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
};

export default function PortfolioGenerator({ resume }) {
  const [loading, setLoading] = useState(false);
  const [html, setHtml] = useState(null);
  const [error, setError] = useState("");

  const handleGenerate = async () => {
    if (!resume) return;
    setLoading(true);
    setError("");
    setHtml(null);

    try {
      const res = await API.post("/generate-portfolio", { resume });

      if (res.data?.success === false) {
        setError(res.data.error || "Something went wrong.");
      } else {
        setHtml(res.data.html);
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
          <span style={{ color: "#818cf8", display: "flex" }}><Icon.Globe /></span>
          <h3 style={{ color: "#f1f5f9", margin: 0, fontSize: 16, fontWeight: 600, fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em" }}>
            Portfolio Generator
          </h3>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          {html && (
            <button
              onClick={handleDownload}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "10px 16px", borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.1)",
                background: "rgba(255,255,255,0.04)",
                color: "#94a3b8", fontSize: 12.5, fontWeight: 500,
                fontFamily: "'DM Sans', sans-serif", cursor: "pointer",
              }}
            >
              <Icon.Download /> Download
            </button>
          )}
          <button
            onClick={handleGenerate}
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
            {loading ? "Building…" : "Generate Portfolio"}
          </button>
        </div>
      </div>

      <p style={{ margin: "0 0 4px", fontSize: 12.5, color: "#64748b", fontFamily: "'DM Sans', sans-serif", lineHeight: 1.6 }}>
        Builds a standalone dark-themed personal portfolio website from this resume — a single HTML file ready to download or host.
      </p>

      {error && (
        <p style={{ marginTop: 14, fontSize: 12.5, color: "#f87171", fontFamily: "'DM Sans', sans-serif" }}>{error}</p>
      )}

      {html && !loading && (
        <div style={{ marginTop: 20, animation: "fadeUp 0.4s ease" }}>
          <div style={{
            borderRadius: 14, overflow: "hidden",
            border: "1px solid rgba(255,255,255,0.1)",
            height: 480,
          }}>
            <iframe
              srcDoc={html}
              title="Portfolio preview"
              style={{ width: "100%", height: "100%", border: "none", background: "#07090f" }}
              sandbox=""
            />
          </div>
          <p style={{ marginTop: 10, fontSize: 11, color: "#475569", fontFamily: "'DM Mono', monospace" }}>
            Live preview above — download to host it or open it directly in a browser.
          </p>
        </div>
      )}
    </div>
  );
}