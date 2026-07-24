import { useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import API from "../services/api";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";

function IconUploadCloud() {
  return (
    <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 16 12 12 8 16" /><line x1="12" y1="12" x2="12" y2="21" />
      <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
    </svg>
  );
}

export default function UploadResume() {
  const { setResume } = useResume();
  const navigate = useNavigate();
  const inputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const validate = useCallback((f) => {
    if (!f) return;
    if (f.type !== "application/pdf") {
      setRejected(true);
      setTimeout(() => setRejected(false), 1800);
      return;
    }
    setFile(f);
    setError("");
  }, []);

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setError("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await API.post("/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 30000,
      });
      setResume(res.data);
      navigate("/dashboard/analysis");
    } catch (err) {
      const msg =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        err.message ||
        "Something went wrong. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    validate(e.dataTransfer.files?.[0]);
  };

  return (
    <div style={{ maxWidth: 640, margin: "0 auto" }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", marginBottom: 6 }}>
        Upload Resume
      </h1>
      <p style={{ fontSize: 13.5, color: "#64748b", marginBottom: 22 }}>
        Upload a PDF resume to unlock ATS scoring, job matching, and every placement tool.
      </p>

      <Card>
        <motion.div
          onDrop={onDrop}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onClick={() => !file && inputRef.current?.click()}
          animate={{ scale: dragging ? 1.01 : 1 }}
          style={{
            border: `2px dashed ${rejected ? "rgba(239,68,68,0.6)" : dragging ? "rgba(99,102,241,0.8)" : "rgba(99,102,241,0.22)"}`,
            borderRadius: 18,
            background: dragging ? "rgba(99,102,241,0.06)" : "rgba(99,102,241,0.02)",
            padding: "44px 28px",
            textAlign: "center",
            cursor: file ? "default" : "pointer",
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            style={{ display: "none" }}
            onChange={(e) => { validate(e.target.files?.[0]); e.target.value = ""; }}
          />
          <div style={{
            width: 64, height: 64, borderRadius: 16,
            background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.22)",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 18px", color: "#818cf8",
          }}>
            <IconUploadCloud />
          </div>
          <p style={{ margin: "0 0 6px", fontSize: 15, fontWeight: 500, color: "#e2e8f0" }}>
            {file ? file.name : dragging ? "Release to drop" : "Drop your PDF resume here"}
          </p>
          {!file && (
            <p style={{ margin: 0, fontSize: 12, color: "#475569", fontFamily: "'DM Mono', monospace" }}>
              or <span style={{ color: "#6366f1" }}>browse files</span> · PDF only
            </p>
          )}
          {rejected && <p style={{ marginTop: 12, fontSize: 12, color: "#f87171" }}>⚠ Only PDF files are accepted</p>}
        </motion.div>

        {error && <p style={{ marginTop: 14, fontSize: 12.5, color: "#f87171" }}>{error}</p>}

        <motion.button
          whileHover={{ y: -1 }}
          onClick={handleUpload}
          disabled={!file || loading}
          style={{
            width: "100%", marginTop: 18, padding: "13px 24px", borderRadius: 12, border: "none",
            cursor: !file || loading ? "not-allowed" : "pointer",
            fontFamily: "'Sora', sans-serif", fontSize: 14, fontWeight: 600, color: "white",
            background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
            opacity: !file ? 0.4 : 1,
            boxShadow: file ? "0 4px 20px rgba(99,102,241,0.35)" : "none",
          }}
        >
          {loading ? "Analyzing…" : "Analyze Resume"}
        </motion.button>
      </Card>
    </div>
  );
}