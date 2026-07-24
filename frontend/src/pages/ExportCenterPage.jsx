import { useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";

async function downloadBlob(promise, filename) {
  const res = await promise;
  const blob = new Blob([res.data]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function ExportRow({ title, description, available, onDownload, downloading }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16,
      padding: "16px 18px", borderRadius: 14,
      background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
      flexWrap: "wrap",
    }}>
      <div>
        <div style={{ fontSize: 14, fontWeight: 600, color: "#f1f5f9", marginBottom: 3 }}>{title}</div>
        <div style={{ fontSize: 12, color: "#64748b" }}>{description}</div>
      </div>
      {available ? (
        <button
          onClick={onDownload}
          disabled={downloading}
          style={{
            padding: "9px 16px", borderRadius: 10, border: "none",
            cursor: downloading ? "not-allowed" : "pointer",
            background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white",
            fontSize: 12.5, fontWeight: 600, opacity: downloading ? 0.6 : 1, flexShrink: 0,
          }}
        >
          {downloading ? "Preparing…" : "Download"}
        </button>
      ) : (
        <span style={{
          padding: "7px 14px", borderRadius: 999, fontSize: 11.5,
          color: "#fbbf24", background: "rgba(251,191,36,0.08)", border: "1px solid rgba(251,191,36,0.2)",
          flexShrink: 0,
        }}>
          Not built yet
        </span>
      )}
    </div>
  );
}

export default function ExportCenterPage() {
  const { resume, jobText } = useResume();
  const navigate = useNavigate();
  const [downloadingKey, setDownloadingKey] = useState(null);
  const [error, setError] = useState("");

  const handleDownload = async (key, fn) => {
    setDownloadingKey(key);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to generate that export. Please try again.");
    } finally {
      setDownloadingKey(null);
    }
  };

  if (!resume) {
    return (
      <Card>
        <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>No resume loaded yet</h2>
        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "#64748b" }}>Upload a resume to access exports.</p>
        <button onClick={() => navigate("/dashboard/upload")} style={{ padding: "10px 18px", borderRadius: 10, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 13, fontWeight: 600 }}>
          Upload Resume
        </button>
      </Card>
    );
  }

  const exports = [
    {
      key: "report", title: "Download ATS Report", available: true,
      description: "Full analysis PDF: ATS score, statistics, skills, sections, job match, quality grade, company readiness, roadmap.",
      action: () => downloadBlob(API.post("/report", { resume, job_text: jobText || "" }, { responseType: "blob" }), "resume_report.pdf"),
    },
    {
      key: "optimized", title: "Download Tailored Resume", available: true,
      description: "The optimized, ATS-formatted resume as a real single-column PDF.",
      action: () => downloadBlob(API.post("/rewrite-resume/download", { resume, job_text: jobText || "" }, { responseType: "blob" }), "optimized_resume.pdf"),
    },
    {
      key: "comparison", title: "Download Resume Comparison Report", available: true,
      description: "Before/after report: every optimizer change highlighted with the reason it was made, plus keyword coverage and ATS score delta.",
      action: () => downloadBlob(API.post("/rewrite-resume/comparison-download", { resume, job_text: jobText || "" }, { responseType: "blob" }), "resume_comparison_report.pdf"),
    },
    {
      key: "portfolio", title: "Download Portfolio", available: true,
      description: "Standalone HTML portfolio site generated from this resume.",
      action: async () => {
        const res = await API.post("/generate-portfolio", { resume });
        const blob = new Blob([res.data.html], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "portfolio.html";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      },
    },
    {
      key: "cover-letter", title: "Download Cover Letter", available: true,
      description: "Generates a cover letter for this resume (and job description, if provided) and downloads it as a PDF.",
      action: () => downloadBlob(API.post("/cover-letter/download", { resume, job_text: jobText || "" }, { responseType: "blob" }), "cover_letter.pdf"),
    },
    {
      key: "interview", title: "Download Interview Questions", available: true,
      description: "Technical, project, behavioral, HR (and JD-specific, if a job description is set) questions with approach notes.",
      action: () => downloadBlob(API.post("/generate-questions/download", { resume, job_text: jobText || "" }, { responseType: "blob" }), "interview_questions.pdf"),
    },
    {
      key: "roadmap", title: "Download Learning Roadmap", available: true,
      description: "Standalone week-by-week roadmap PDF with resources for each skill gap.",
      action: () => downloadBlob(API.post("/learning-roadmap/download", { resume, job_text: jobText || "" }, { responseType: "blob" }), "learning_roadmap.pdf"),
    },
    {
      key: "company", title: "Download Company Readiness Report", available: true,
      description: "Standalone PDF for your best-matching company profile (based on your current skills and sections).",
      action: () => downloadBlob(API.post("/company-readiness/download", { resume }, { responseType: "blob" }), "company_readiness.pdf"),
    },
  ];

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", marginBottom: 6 }}>
        Export Center
      </h1>
      <p style={{ fontSize: 13, color: "#64748b", marginBottom: 18 }}>
        All 8 export types are live — each downloads a real PDF (or HTML for the portfolio) generated fresh from your current resume.
      </p>

      {error && <p style={{ marginBottom: 14, fontSize: 12.5, color: "#f87171" }}>{error}</p>}

      <Card>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {exports.map((exp) => (
            <ExportRow
              key={exp.key}
              title={exp.title}
              description={exp.description}
              available={exp.available}
              downloading={downloadingKey === exp.key}
              onDownload={() => handleDownload(exp.key, exp.action)}
            />
          ))}
        </div>
      </Card>
    </div>
  );
}