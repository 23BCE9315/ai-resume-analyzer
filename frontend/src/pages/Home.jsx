import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import API from "../services/api";
import JobMatch from "./JobMatch";
import ResumeRewriter from "./ResumeRewriter";
import InterviewGenerator from "./InterviewQuestions";
import ResumeChatbot from "./ResumeChatbot";
import CompanyReadiness from "./CompanyReadiness";
import LearningRoadmap from "./LearningRoadmap";
import ResumeQuality from "./ResumeQuality";
import PlacementPredictor from "./PlacementPredictor";
import PortfolioGenerator from "./PortfolioGenerator";
import CoverLetterGenerator from "./CoverLetterGenerator";
import ReportGenerator from "./ReportGenerator";

import {
  getStats,
  getMissingKeywords,
  normalizeResume,
} from "../utils/ats";

/* ─────────────────────────────────────────────
   ICONS (inline SVG — no extra dep needed)
───────────────────────────────────────────── */
const Icon = {
  UploadCloud: () => (
    <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 16 12 12 8 16" /><line x1="12" y1="12" x2="12" y2="21" />
      <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
    </svg>
  ),
  File: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" />
    </svg>
  ),
  X: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
  Sparkle: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5z" /><path d="M5 3l.75 2.75L8.5 7l-2.75.75L5 10.5l-.75-2.75L1.5 7l2.75-.75z" />
    </svg>
  ),
  Check: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  AlertCircle: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  ),
  Copy: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  ),
  Scan: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
      <rect x="7" y="7" width="10" height="10" rx="1" />
    </svg>
  ),
  Search: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  Briefcase: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </svg>
  ),
  GraduationCap: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 10v6M2 10l10-5 10 5-10 5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" />
    </svg>
  ),
  Award: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="6" /><path d="M8.21 13.89L7 23l5-3 5 3-1.21-9.12" />
    </svg>
  ),
  Rocket: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
      <path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
      <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" /><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
    </svg>
  ),
  Lightbulb: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="9" y1="18" x2="15" y2="18" /><line x1="10" y1="22" x2="14" y2="22" />
      <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
    </svg>
  ),
  AlertTriangle: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  Tag: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.59 13.41L13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  ),
};

/* ─────────────────────────────────────────────
   UTILITIES
───────────────────────────────────────────── */
function formatBytes(b) {
  if (b < 1024) return b + " B";
  if (b < 1048576) return (b / 1024).toFixed(1) + " KB";
  return (b / 1048576).toFixed(2) + " MB";
}

function getScoreColor(score) {
  if (score >= 85) return { main: "#34d399", glow: "rgba(52,211,153,0.35)", bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.28)" };
  if (score >= 70) return { main: "#818cf8", glow: "rgba(99,102,241,0.35)", bg: "rgba(99,102,241,0.1)", border: "rgba(99,102,241,0.28)" };
  if (score >= 50) return { main: "#fbbf24", glow: "rgba(251,191,36,0.3)", bg: "rgba(251,191,36,0.1)", border: "rgba(251,191,36,0.26)" };
  return { main: "#f87171", glow: "rgba(248,113,113,0.3)", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.26)" };
}

function getScoreBadge(score) {
  if (score >= 85) return "Excellent";
  if (score >= 70) return "Good";
  if (score >= 50) return "Average";
  return "Poor";
}

function getResumeTips(resume) {
  const tips = [];
  if (!resume.summary) tips.push("Add a 2-3 line professional summary at the top");
  if (!resume.github) tips.push("Mention your GitHub profile to showcase code");
  if (!resume.linkedin) tips.push("Add your LinkedIn profile for recruiter visibility");
  if (!resume.certifications?.length) tips.push("Add relevant certifications (NPTEL, Coursera, Udemy)");
  if ((resume.projects?.length || 0) < 2) tips.push("Add at least 2-3 solid projects with measurable impact");
  if ((resume.skills?.length || 0) < 8) tips.push("List more relevant technical skills (aim for 8+)");
  tips.push("Use strong action verbs (built, led, optimized, deployed)");
  tips.push("Add metrics wherever possible (e.g. reduced load time by 40%)");
  tips.push("Keep project descriptions outcome-focused, not just a tech list");
  return tips;
}

function textFromItem(item) {
  if (typeof item === "string") return item;
  if (item && typeof item === "object") return Object.values(item).filter(Boolean).join(" — ");
  return String(item ?? "");
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/* ─────────────────────────────────────────────
   TOAST
───────────────────────────────────────────── */
function Toast({ message, type = "error", onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 4500);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      style={{
        position: "fixed",
        bottom: "28px",
        right: "28px",
        zIndex: 9999,
        display: "flex",
        alignItems: "flex-start",
        gap: "10px",
        padding: "14px 18px",
        borderRadius: "12px",
        maxWidth: "360px",
        background: type === "error"
          ? "rgba(30,10,10,0.97)"
          : "rgba(10,20,15,0.97)",
        border: `1px solid ${type === "error" ? "rgba(239,68,68,0.35)" : "rgba(34,197,94,0.3)"}`,
        boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
        backdropFilter: "blur(12px)",
        animation: "toastIn 0.35s cubic-bezier(0.4,0,0.2,1)",
        fontFamily: "'DM Sans', sans-serif",
      }}
    >
      <span style={{ color: type === "error" ? "#f87171" : "#4ade80", flexShrink: 0, marginTop: "1px" }}>
        <Icon.AlertCircle />
      </span>
      <div style={{ flex: 1 }}>
        <p style={{ margin: 0, fontSize: "13px", fontWeight: 500, color: type === "error" ? "#fca5a5" : "#86efac", lineHeight: 1.4 }}>
          {type === "error" ? "Upload Failed" : "Success"}
        </p>
        <p style={{ margin: "3px 0 0", fontSize: "12px", color: "rgba(148,163,184,0.8)", lineHeight: 1.5 }}>{message}</p>
      </div>
      <button
        onClick={onClose}
        style={{ background: "none", border: "none", cursor: "pointer", color: "#475569", padding: "2px", flexShrink: 0 }}
      >
        <Icon.X />
      </button>
    </div>
  );
}

/* ─────────────────────────────────────────────
   UPLOAD ZONE
───────────────────────────────────────────── */
function UploadZone({ file, setFile, disabled }) {
  const [dragging, setDragging] = useState(false);
  const [rejected, setRejected] = useState(false);
  const inputRef = useRef(null);

  const validate = useCallback((f) => {
    if (!f) return;
    if (f.type !== "application/pdf") {
      setRejected(true);
      setTimeout(() => setRejected(false), 1800);
      return;
    }
    setFile(f);
  }, [setFile]);

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    validate(e.dataTransfer.files?.[0]);
  };

  const border = rejected
    ? "rgba(239,68,68,0.6)"
    : dragging
    ? "rgba(99,102,241,0.8)"
    : file
    ? "rgba(99,102,241,0.4)"
    : "rgba(99,102,241,0.22)";

  const bg = rejected
    ? "rgba(239,68,68,0.04)"
    : dragging
    ? "rgba(99,102,241,0.06)"
    : "rgba(99,102,241,0.02)";

  return (
    <div
      onDrop={onDrop}
      onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onClick={() => !file && !disabled && inputRef.current?.click()}
      style={{
        border: `2px dashed ${border}`,
        borderRadius: "18px",
        background: bg,
        padding: "44px 28px",
        textAlign: "center",
        cursor: file || disabled ? "default" : "pointer",
        transition: "all 0.28s cubic-bezier(0.4,0,0.2,1)",
        boxShadow: dragging ? "0 0 32px rgba(99,102,241,0.18), inset 0 0 24px rgba(99,102,241,0.05)" : "none",
        position: "relative",
        overflow: "hidden",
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
        position: "absolute", inset: 0, pointerEvents: "none",
        background: "radial-gradient(circle at 50% 0%, rgba(99,102,241,0.09) 0%, transparent 65%)",
        opacity: dragging ? 1 : 0,
        transition: "opacity 0.28s",
      }} />

      <div style={{
        width: 72, height: 72,
        borderRadius: 18,
        background: "rgba(99,102,241,0.1)",
        border: "1px solid rgba(99,102,241,0.22)",
        display: "flex", alignItems: "center", justifyContent: "center",
        margin: "0 auto 20px",
        color: "#818cf8",
        transform: dragging ? "translateY(-4px)" : "translateY(0)",
        transition: "transform 0.28s cubic-bezier(0.34,1.56,0.64,1)",
        boxShadow: dragging ? "0 14px 28px rgba(99,102,241,0.22)" : "none",
      }}>
        <Icon.UploadCloud />
      </div>

      <p style={{ margin: "0 0 6px", fontSize: "16px", fontWeight: 500, color: "rgba(226,232,240,0.9)", fontFamily: "'Sora', sans-serif" }}>
        {dragging ? "Release to drop" : "Drop your PDF resume here"}
      </p>
      <p style={{ margin: 0, fontSize: "12px", color: "#475569", fontFamily: "'DM Mono', monospace", letterSpacing: "0.04em" }}>
        or <span style={{ color: "#6366f1" }}>browse files</span> · PDF only · max 50 MB
      </p>

      {rejected && (
        <p style={{ marginTop: 14, fontSize: "12px", color: "#f87171", fontFamily: "'DM Mono', monospace" }}>
          ⚠ Only PDF files are accepted
        </p>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   FILE PILL
───────────────────────────────────────────── */
function FilePill({ file, onRemove }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 12,
      background: "rgba(99,102,241,0.07)",
      border: "1px solid rgba(99,102,241,0.22)",
      borderRadius: 12, padding: "11px 16px",
      marginTop: 16,
      animation: "fadeUp 0.3s ease",
    }}>
      <div style={{
        width: 34, height: 34, borderRadius: 8, flexShrink: 0,
        background: "rgba(239,68,68,0.13)",
        border: "1px solid rgba(239,68,68,0.2)",
        display: "flex", alignItems: "center", justifyContent: "center",
        color: "#f87171",
      }}><Icon.File /></div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: "#e2e8f0", fontFamily: "'DM Mono', monospace", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {file.name}
        </p>
        <p style={{ margin: "2px 0 0", fontSize: 11, color: "#475569", fontFamily: "'DM Mono', monospace" }}>
          {formatBytes(file.size)}
        </p>
      </div>
      <button
        onClick={onRemove}
        style={{
          width: 28, height: 28, borderRadius: 7, flexShrink: 0,
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.08)",
          color: "#64748b", cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
          transition: "all 0.18s",
        }}
        onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(239,68,68,0.12)"; e.currentTarget.style.color = "#f87171"; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.04)"; e.currentTarget.style.color = "#64748b"; }}
      >
        <Icon.X />
      </button>
    </div>
  );
}

/* ─────────────────────────────────────────────
   LOADING SCREEN
───────────────────────────────────────────── */
function LoadingState() {
  const [statusIdx, setStatusIdx] = useState(0);
  const statuses = ["Extracting text layers…", "Parsing document structure…", "Identifying key sections…", "Calculating ATS score…", "Finalizing analysis…"];

  useEffect(() => {
    const id = setInterval(() => setStatusIdx((i) => (i + 1) % statuses.length), 1800);
    return () => clearInterval(id);
  }, []);

  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      padding: "52px 24px", gap: 0,
    }}>
      <div style={{ position: "relative", width: 96, height: 96 }}>
        <div style={{
          position: "absolute", inset: 0, borderRadius: "50%",
          border: "2px solid rgba(255,255,255,0.04)",
        }} />
        <svg
          style={{ position: "absolute", inset: 0, animation: "spin 2s linear infinite" }}
          width="96" height="96" viewBox="0 0 96 96" fill="none"
        >
          <defs>
            <linearGradient id="sg" x1="96" y1="0" x2="0" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.9" />
              <stop offset="45%" stopColor="#8b5cf6" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#60a5fa" stopOpacity="0" />
            </linearGradient>
          </defs>
          <circle cx="48" cy="48" r="45" stroke="url(#sg)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="216 72" />
          <circle cx="48" cy="3" r="3" fill="#93c5fd" opacity="0.9" />
        </svg>
        <div style={{
          position: "absolute", inset: 10, borderRadius: "50%",
          border: "1px solid rgba(99,102,241,0.15)",
          animation: "pulseRing 2.4s ease-in-out infinite",
        }} />
        <div style={{
          position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <div style={{
            width: 38, height: 38, borderRadius: "50%",
            background: "radial-gradient(circle at 35% 35%, rgba(139,92,246,0.25), rgba(10,12,24,0.8))",
            border: "1px solid rgba(139,92,246,0.22)",
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "#a78bfa",
            animation: "orbPulse 2.8s ease-in-out infinite",
          }}>
            <Icon.Scan />
          </div>
        </div>
      </div>

      <p style={{ marginTop: 28, marginBottom: 6, fontSize: 17, fontWeight: 500, color: "rgba(226,232,240,0.88)", fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em" }}>
        Analyzing Resume
        <span style={{ display: "inline-flex", gap: 3, marginLeft: 6, verticalAlign: "middle" }}>
          {[0, 1, 2].map(i => (
            <span key={i} style={{
              display: "inline-block", width: 3, height: 3, borderRadius: "50%",
              background: "#818cf8",
              animation: `dotBounce 1.4s ease-in-out ${i * 0.22}s infinite`,
            }} />
          ))}
        </span>
      </p>
      <p style={{
        margin: 0, fontSize: 11, color: "rgba(100,116,139,0.7)",
        fontFamily: "'DM Mono', monospace", letterSpacing: "0.05em",
        minHeight: 18,
        transition: "opacity 0.3s",
      }}>
        {statuses[statusIdx]}
      </p>
    </div>
  );
}

/* ─────────────────────────────────────────────
   SHARED UI PRIMITIVES (single source of truth —
   used everywhere below, no duplicate definitions)
───────────────────────────────────────────── */
function Card({ title, icon, action, children }) {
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
      {(title || action) && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18, gap: 12 }}>
          <h3 style={{
            color: "#f1f5f9", margin: 0, fontSize: 16, fontWeight: 600,
            fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em",
            display: "flex", alignItems: "center", gap: 9,
          }}>
            {icon && <span style={{ color: "#818cf8", display: "flex" }}>{icon}</span>}
            {title}
          </h3>
          {action}
        </div>
      )}
      {children}
    </div>
  );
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
        padding: "6px 11px",
        borderRadius: 8,
        border: `1px solid ${copied ? "rgba(52,211,153,0.35)" : "rgba(255,255,255,0.1)"}`,
        background: copied ? "rgba(52,211,153,0.1)" : "rgba(255,255,255,0.04)",
        color: copied ? "#34d399" : "#94a3b8",
        fontSize: 11.5, fontWeight: 500,
        fontFamily: "'DM Sans', sans-serif",
        cursor: "pointer",
        transition: "all 0.18s",
        flexShrink: 0,
      }}
      onMouseEnter={(e) => { if (!copied) { e.currentTarget.style.background = "rgba(255,255,255,0.08)"; e.currentTarget.style.color = "#e2e8f0"; } }}
      onMouseLeave={(e) => { if (!copied) { e.currentTarget.style.background = "rgba(255,255,255,0.04)"; e.currentTarget.style.color = "#94a3b8"; } }}
    >
      {copied ? <Icon.Check /> : <Icon.Copy />}
      {copied ? "Copied" : label}
    </button>
  );
}

function ProgressBar({ value, color = "#6366f1" }) {
  return (
    <div style={{ height: 7, background: "rgba(255,255,255,0.06)", borderRadius: 999, overflow: "hidden" }}>
      <div
        style={{
          width: `${Math.max(0, Math.min(100, value))}%`,
          height: "100%",
          borderRadius: 999,
          background: `linear-gradient(90deg, ${color}, ${color}cc)`,
          transition: "width 0.6s cubic-bezier(0.4,0,0.2,1)",
        }}
      />
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <div style={{ color: "#64748b", fontSize: 11.5, marginBottom: 5, fontFamily: "'DM Mono', monospace", letterSpacing: "0.05em", textTransform: "uppercase" }}>
        {label}
      </div>
      <div style={{ color: "#f1f5f9", fontSize: 15.5, fontWeight: 600, fontFamily: "'Sora', sans-serif" }}>
        {value || "—"}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   ATS SCORE — animated circular ring + badge
───────────────────────────────────────────── */
function ATSScoreCard({ score }) {
  const [animatedScore, setAnimatedScore] = useState(0);
  const colors = getScoreColor(score);
  const badge = getScoreBadge(score);

  useEffect(() => {
    let frame;
    const duration = 1100;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedScore(Math.round(eased * score));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [score]);

  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (animatedScore / 100) * circumference;

  return (
    <Card>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 32, justifyContent: "center" }}>
        <div style={{ position: "relative", width: 188, height: 188, flexShrink: 0 }}>
          <svg width="188" height="188" viewBox="0 0 188 188" style={{ transform: "rotate(-90deg)" }}>
            <circle cx="94" cy="94" r={radius} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="12" />
            <defs>
              <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={colors.main} stopOpacity="0.55" />
                <stop offset="100%" stopColor={colors.main} stopOpacity="1" />
              </linearGradient>
            </defs>
            <circle
              cx="94" cy="94" r={radius} fill="none"
              stroke="url(#scoreGrad)" strokeWidth="12" strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              style={{ transition: "stroke-dashoffset 0.3s linear", filter: `drop-shadow(0 0 10px ${colors.glow})` }}
            />
          </svg>
          <div style={{
            position: "absolute", inset: 0, display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center",
          }}>
            <span style={{ fontSize: 44, fontWeight: 800, color: colors.main, fontFamily: "'Sora', sans-serif", letterSpacing: "-0.03em", lineHeight: 1 }}>
              {animatedScore}
            </span>
            <span style={{ fontSize: 12, color: "#64748b", fontFamily: "'DM Mono', monospace", letterSpacing: "0.05em" }}>/ 100</span>
          </div>
        </div>

        <div style={{ flex: 1, minWidth: 240 }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            padding: "5px 13px", borderRadius: 999,
            background: colors.bg, border: `1px solid ${colors.border}`,
            marginBottom: 14,
          }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: colors.main }} />
            <span style={{ fontSize: 12, fontWeight: 600, color: colors.main, fontFamily: "'Sora', sans-serif" }}>
              {badge} ATS Resume
            </span>
          </div>
          <h2 style={{ margin: "0 0 10px", fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", letterSpacing: "-0.02em" }}>
            ATS Compatibility Score
          </h2>
          <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.65, color: "#94a3b8", fontFamily: "'DM Sans', sans-serif", maxWidth: 420 }}>
            This score estimates how well an Applicant Tracking System can parse and rank your resume,
            based on contact completeness, skills depth, project and experience coverage, and keyword relevance.
            Higher scores mean a stronger chance of passing automated screening at top recruiters.
          </p>
        </div>
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────
   ATS BREAKDOWN
───────────────────────────────────────────── */
function ATSBreakdown({ breakdown }) {
  return (
    <Card title="ATS Breakdown" icon={<Icon.Scan />}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 18 }}>
        {breakdown.map(({ label, score }) => {
          const colors = getScoreColor(score);
          return (
            <div key={label}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontSize: 13, color: "#cbd5e1", fontFamily: "'DM Sans', sans-serif", fontWeight: 500 }}>{label}</span>
                <span style={{ fontSize: 13, color: colors.main, fontFamily: "'DM Mono', monospace", fontWeight: 600 }}>{score}%</span>
              </div>
              <ProgressBar value={score} color={colors.main} />
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────
   STRENGTHS / WEAKNESSES
───────────────────────────────────────────── */
function StrengthsWeaknesses({ strengths, weaknesses }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
      <Card title="Strengths" icon={<Icon.Check />}>
        {strengths.length === 0 ? (
          <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No strong signals detected yet.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {strengths.map((s, i) => (
              <div key={i} style={{
                display: "flex", alignItems: "center", gap: 10,
                padding: "12px 14px", borderRadius: 12,
                background: "rgba(52,211,153,0.08)",
                border: "1px solid rgba(52,211,153,0.2)",
              }}>
                <span style={{ color: "#34d399", flexShrink: 0, display: "flex" }}><Icon.Check /></span>
                <span style={{ color: "#d1fae5", fontSize: 13.5, fontFamily: "'DM Sans', sans-serif" }}>{s}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Weaknesses" icon={<Icon.AlertTriangle />}>
        {weaknesses.length === 0 ? (
          <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No major gaps detected — nice work.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {weaknesses.map((w, i) => (
              <div key={i} style={{
                display: "flex", alignItems: "center", gap: 10,
                padding: "12px 14px", borderRadius: 12,
                background: "rgba(248,113,113,0.08)",
                border: "1px solid rgba(248,113,113,0.2)",
              }}>
                <span style={{ color: "#f87171", flexShrink: 0, display: "flex" }}><Icon.AlertTriangle /></span>
                <span style={{ color: "#fee2e2", fontSize: 13.5, fontFamily: "'DM Sans', sans-serif" }}>{w}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

/* ─────────────────────────────────────────────
   STATISTICS DASHBOARD
───────────────────────────────────────────── */
function StatsDashboard({ stats, resume }) {
  const tiles = [
    { label: "Skills", value: stats.skills },
    { label: "Projects", value: stats.projects },
    { label: "Experience", value: stats.experience },
    { label: "Education", value: stats.education },
    { label: "Certificates", value: stats.certifications },
    { label: "Total Sections", value: [stats.skills, stats.projects, stats.experience, stats.education, stats.certifications].filter(Boolean).length },
    { label: "Email", value: resume.email ? "✓" : "—" },
    { label: "Phone", value: resume.phone ? "✓" : "—" },
  ];

  return (
    <Card title="Resume Statistics" icon={<Icon.Tag />}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 14 }}>
        {tiles.map(({ label, value }) => (
          <div
            key={label}
            style={{
              padding: "18px 12px",
              borderRadius: 14,
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.07)",
              textAlign: "center",
              transition: "transform 0.2s, background 0.2s",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-3px)"; e.currentTarget.style.background = "rgba(99,102,241,0.06)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.background = "rgba(255,255,255,0.03)"; }}
          >
            <div style={{ fontSize: 26, fontWeight: 700, color: "#818cf8", fontFamily: "'Sora', sans-serif" }}>{value}</div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 4, fontFamily: "'DM Mono', monospace", letterSpacing: "0.04em" }}>{label}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────
   SKILLS — searchable chips
───────────────────────────────────────────── */
function SkillsSection({ skills }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    if (!query.trim()) return skills;
    return skills.filter((s) => s.toLowerCase().includes(query.trim().toLowerCase()));
  }, [skills, query]);

  return (
    <Card
      title={`Skills (${skills.length})`}
      icon={<Icon.Sparkle />}
      action={<CopyButton text={skills.join(", ")} />}
    >
      <div style={{ position: "relative", marginBottom: 16 }}>
        <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#475569" }}>
          <Icon.Search />
        </span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search skills…"
          style={{
            width: "100%",
            padding: "10px 14px 10px 36px",
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.1)",
            background: "rgba(255,255,255,0.03)",
            color: "#e2e8f0",
            fontSize: 13,
            fontFamily: "'DM Sans', sans-serif",
            outline: "none",
          }}
        />
      </div>

      {filtered.length === 0 ? (
        <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No skills match “{query}”.</p>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {filtered.map((skill, i) => (
            <span
              key={i}
              style={{
                padding: "8px 14px",
                borderRadius: 999,
                background: "rgba(99,102,241,0.12)",
                color: "#c7d2fe",
                border: "1px solid rgba(99,102,241,0.25)",
                fontSize: 13,
                fontFamily: "'DM Sans', sans-serif",
                cursor: "default",
                transition: "all 0.18s",
                display: "inline-block",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(99,102,241,0.22)"; e.currentTarget.style.transform = "translateY(-2px)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(99,102,241,0.12)"; e.currentTarget.style.transform = "translateY(0)"; }}
            >
              {skill}
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ─────────────────────────────────────────────
   PROJECTS
───────────────────────────────────────────── */
function ProjectsSection({ projects }) {
  if (!projects?.length) {
    return (
      <Card title="Projects" icon={<Icon.Rocket />}>
        <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No projects detected.</p>
      </Card>
    );
  }

  return (
    <Card
      title={`Projects (${projects.length})`}
      icon={<Icon.Rocket />}
      action={<CopyButton text={projects.map(textFromItem).join("\n\n")} label="Copy all" />}
    >
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 }}>
        {projects.map((project, i) => {
          const isObj = project && typeof project === "object";
          const title = isObj ? (project.title || project.name || `Project ${i + 1}`) : `Project ${i + 1}`;
          const description = isObj ? (project.description || "") : project;
          const fullText = textFromItem(project);

          return (
            <div
              key={i}
              style={{
                padding: 16,
                borderRadius: 14,
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.08)",
                transition: "transform 0.2s, border-color 0.2s",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-3px)"; e.currentTarget.style.borderColor = "rgba(99,102,241,0.3)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <span style={{
                    width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                    background: "rgba(139,92,246,0.14)", border: "1px solid rgba(139,92,246,0.25)",
                    display: "flex", alignItems: "center", justifyContent: "center", color: "#a78bfa",
                  }}>
                    <Icon.Rocket />
                  </span>
                  <h4 style={{ margin: 0, fontSize: 14.5, fontWeight: 600, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>{title}</h4>
                </div>
                <CopyButton text={fullText} />
              </div>
              {description && (
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: "#94a3b8", fontFamily: "'DM Sans', sans-serif" }}>
                  {description}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────
   EXPERIENCE — timeline
───────────────────────────────────────────── */
function ExperienceSection({ experience }) {
  if (!experience?.length) {
    return (
      <Card title="Experience" icon={<Icon.Briefcase />}>
        <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No experience detected.</p>
      </Card>
    );
  }

  return (
    <Card
      title={`Experience (${experience.length})`}
      icon={<Icon.Briefcase />}
      action={<CopyButton text={experience.map(textFromItem).join("\n\n")} label="Copy all" />}
    >
      <div style={{ position: "relative", paddingLeft: 24 }}>
        <div style={{ position: "absolute", left: 5, top: 6, bottom: 6, width: 2, background: "linear-gradient(180deg, rgba(99,102,241,0.4), rgba(99,102,241,0.05))" }} />
        {experience.map((exp, i) => {
          const isObj = exp && typeof exp === "object";
          const role = isObj ? (exp.role || exp.title || "Role") : "Experience";
          const company = isObj ? exp.company : null;
          const duration = isObj ? exp.duration : null;
          const description = isObj ? exp.description : exp;

          return (
            <div key={i} style={{ position: "relative", marginBottom: i === experience.length - 1 ? 0 : 22 }}>
              <div style={{
                position: "absolute", left: -24, top: 4,
                width: 12, height: 12, borderRadius: "50%",
                background: "#6366f1", border: "3px solid #07090f",
                boxShadow: "0 0 0 2px rgba(99,102,241,0.3)",
              }} />
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                <h4 style={{ margin: "0 0 2px", fontSize: 14.5, fontWeight: 600, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>{role}</h4>
                {duration && <span style={{ fontSize: 11.5, color: "#64748b", fontFamily: "'DM Mono', monospace" }}>{duration}</span>}
              </div>
              {company && <p style={{ margin: "0 0 6px", fontSize: 13, color: "#a5b4fc", fontFamily: "'DM Sans', sans-serif" }}>{company}</p>}
              {description && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: "#94a3b8", fontFamily: "'DM Sans', sans-serif" }}>{description}</p>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────
   EDUCATION — timeline
───────────────────────────────────────────── */
function EducationSection({ education }) {
  if (!education?.length) {
    return (
      <Card title="Education" icon={<Icon.GraduationCap />}>
        <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No education detected.</p>
      </Card>
    );
  }

  return (
    <Card
      title={`Education (${education.length})`}
      icon={<Icon.GraduationCap />}
      action={<CopyButton text={education.map(textFromItem).join("\n\n")} label="Copy all" />}
    >
      <div style={{ position: "relative", paddingLeft: 24 }}>
        <div style={{ position: "absolute", left: 5, top: 6, bottom: 6, width: 2, background: "linear-gradient(180deg, rgba(139,92,246,0.4), rgba(139,92,246,0.05))" }} />
        {education.map((edu, i) => {
          const isObj = edu && typeof edu === "object";
          const degree = isObj ? (edu.degree || "Degree") : "Education";
          const college = isObj ? edu.college || edu.institution : null;
          const cgpa = isObj ? edu.cgpa || edu.gpa : null;

          return (
            <div key={i} style={{ position: "relative", marginBottom: i === education.length - 1 ? 0 : 22 }}>
              <div style={{
                position: "absolute", left: -24, top: 4,
                width: 12, height: 12, borderRadius: "50%",
                background: "#8b5cf6", border: "3px solid #07090f",
                boxShadow: "0 0 0 2px rgba(139,92,246,0.3)",
              }} />
              <h4 style={{ margin: "0 0 2px", fontSize: 14.5, fontWeight: 600, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>
                {isObj ? degree : textFromItem(edu)}
              </h4>
              {college && <p style={{ margin: "0 0 4px", fontSize: 13, color: "#c4b5fd", fontFamily: "'DM Sans', sans-serif" }}>{college}</p>}
              {cgpa && <p style={{ margin: 0, fontSize: 12.5, color: "#64748b", fontFamily: "'DM Mono', monospace" }}>CGPA: {cgpa}</p>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────
   CERTIFICATIONS
───────────────────────────────────────────── */
function CertificationsSection({ certifications }) {
  if (!certifications?.length) {
    return (
      <Card title="Certifications" icon={<Icon.Award />}>
        <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No certifications detected.</p>
      </Card>
    );
  }

  return (
    <Card
      title={`Certifications (${certifications.length})`}
      icon={<Icon.Award />}
      action={<CopyButton text={certifications.map(textFromItem).join("\n")} label="Copy all" />}
    >
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
        {certifications.map((cert, i) => (
          <div
            key={i}
            style={{
              display: "flex", alignItems: "center", gap: 12,
              padding: "13px 14px", borderRadius: 12,
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <span style={{
              width: 30, height: 30, borderRadius: 8, flexShrink: 0,
              background: "rgba(251,191,36,0.13)", border: "1px solid rgba(251,191,36,0.25)",
              display: "flex", alignItems: "center", justifyContent: "center", color: "#fbbf24",
            }}>
              <Icon.Award />
            </span>
            <span style={{ flex: 1, fontSize: 13, color: "#e2e8f0", fontFamily: "'DM Sans', sans-serif" }}>{textFromItem(cert)}</span>
            <CopyButton text={textFromItem(cert)} />
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────
   MISSING KEYWORDS
───────────────────────────────────────────── */
function MissingKeywords({ keywords }) {
  if (keywords.length === 0) {
    return (
      <Card title="Missing Keywords" icon={<Icon.Tag />}>
        <p style={{ color: "#34d399", fontSize: 13, margin: 0 }}>All key placement keywords are present. Great coverage!</p>
      </Card>
    );
  }

  return (
    <Card title={`Missing Keywords (${keywords.length})`} icon={<Icon.Tag />}>
      <p style={{ margin: "0 0 14px", fontSize: 12.5, color: "#64748b", fontFamily: "'DM Sans', sans-serif" }}>
        Recruiters and ATS systems often scan for these. Consider adding the relevant ones to your skills or project descriptions.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {keywords.map((kw, i) => (
          <span
            key={i}
            style={{
              padding: "7px 13px",
              borderRadius: 999,
              background: "rgba(248,113,113,0.08)",
              color: "#fca5a5",
              border: "1px solid rgba(248,113,113,0.22)",
              fontSize: 12.5,
              fontFamily: "'DM Mono', monospace",
            }}
          >
            {kw}
          </span>
        ))}
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────
   RESUME TIPS
───────────────────────────────────────────── */
function ResumeTips({ tips }) {
  return (
    <Card title="Resume Tips" icon={<Icon.Lightbulb />}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {tips.map((tip, i) => (
          <div key={i} style={{
            display: "flex", alignItems: "flex-start", gap: 10,
            padding: "12px 14px", borderRadius: 12,
            background: "rgba(99,102,241,0.06)",
            border: "1px solid rgba(99,102,241,0.16)",
          }}>
            <span style={{ color: "#818cf8", flexShrink: 0, marginTop: 1 }}><Icon.Lightbulb /></span>
            <span style={{ color: "#e2e8f0", fontSize: 13.5, lineHeight: 1.5, fontFamily: "'DM Sans', sans-serif" }}>{tip}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────
   RESULT CARD — orchestrates every section
───────────────────────────────────────────── */
function ResultCard({ resume: rawResume }) {
  const resume = useMemo(() => normalizeResume(rawResume), [rawResume]);
  const stats = useMemo(() => getStats(resume), [resume]);
  const missingKeywords = useMemo(() => getMissingKeywords(resume), [resume]);
  const tips = useMemo(() => getResumeTips(resume), [resume]);

  // Real ATS score, fetched from the same canonical /ats-score
  // endpoint the authenticated dashboard uses (services/ats_engine.py)
  // — this used to be computed client-side via ats.js's calculateATS,
  // which was a *different*, shallower calculation. That meant the
  // very first thing a prospective user sees (this free landing-page
  // demo) could show a different score than the one they'd see after
  // signing up and uploading the same resume in the dashboard — the
  // exact "which page's number do I trust" problem this whole
  // project has been cleaned up to avoid everywhere else.
  const [atsData, setAtsData] = useState(null);
  const [atsLoading, setAtsLoading] = useState(false);
  const [atsError, setAtsError] = useState("");

  const loadAtsScore = useCallback(async () => {
    if (!rawResume) return;
    setAtsLoading(true);
    setAtsError("");
    try {
      const res = await API.post("/ats-score", { resume: rawResume, job_text: "" });
      if (res.data?.success === false) throw new Error(res.data.error || "Failed to calculate ATS score");
      setAtsData(res.data);
    } catch (err) {
      setAtsError(err.response?.data?.detail || err.message || "Couldn't calculate your ATS score.");
    } finally {
      setAtsLoading(false);
    }
  }, [rawResume]);

  useEffect(() => {
    (async () => { await loadAtsScore(); })();
  }, [loadAtsScore]);

  const score = atsData?.overall_score ?? 0;
  const breakdown = useMemo(
    () => (atsData?.categories || []).map((c) => ({ label: c.label, score: c.score })),
    [atsData]
  );
  const strengths = atsData?.strengths || [];
  const weaknesses = atsData?.weaknesses || [];

  if (!resume) return null;

  return (
    <div style={{ display: "grid", gap: 22, marginTop: 40 }}>
      {atsError ? (
        <Card title="ATS Score">
          <p style={{ margin: "0 0 12px", fontSize: 13.5, color: "#f87171" }}>{atsError}</p>
          <button onClick={loadAtsScore} style={{ padding: "9px 16px", borderRadius: 9, border: "1px solid rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.08)", color: "#f87171", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>
            Retry
          </button>
        </Card>
      ) : atsLoading && !atsData ? (
        <Card title="ATS Score">
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 0" }}>
            <div style={{ width: 18, height: 18, borderRadius: "50%", border: "2.5px solid rgba(99,102,241,0.25)", borderTopColor: "#818cf8", animation: "spin 0.8s linear infinite" }} />
            <span style={{ fontSize: 13.5, color: "#94a3b8" }}>Calculating your ATS score…</span>
          </div>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </Card>
      ) : (
        <>
          <ATSScoreCard score={score} />
          <ATSBreakdown breakdown={breakdown} />
          <StrengthsWeaknesses strengths={strengths} weaknesses={weaknesses} />
        </>
      )}

      <StatsDashboard stats={stats} resume={resume} />

      <Card title="Profile">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 16 }}>
          <Info label="Name" value={resume.name} />
          <Info label="Email" value={resume.email} />
          <Info label="Phone" value={resume.phone} />
        </div>
      </Card>

      <SkillsSection skills={resume.skills || []} />
      <ProjectsSection projects={resume.projects} />
      <ExperienceSection experience={resume.experience} />
      <EducationSection education={resume.education} />
      <CertificationsSection certifications={resume.certifications} />
      <MissingKeywords keywords={missingKeywords} />
      <ResumeTips tips={tips} />
    </div>
  );
}

/* ─────────────────────────────────────────────
   MAIN PAGE
───────────────────────────────────────────── */
export default function ResumeAnalyzer() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [toast, setToast] = useState(null);
  const [jobText, setJobText] = useState("");

  const showToast = (message, type = "error") => setToast({ message, type });

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setResult(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await API.post("/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 30000,
      });

      setResult(res.data);
    } catch (err) {
      const msg =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        err.message ||
        "Something went wrong. Please try again.";
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => { setFile(null); setResult(null); };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#07090f",
      fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
      position: "relative",
      overflowX: "hidden",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700;800&family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap');
        * { box-sizing: border-box; }
        body { margin: 0; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulseRing { 0%,100%{opacity:.18;transform:scale(1)} 50%{opacity:.55;transform:scale(1.05)} }
        @keyframes orbPulse { 0%,100%{box-shadow:0 0 0 0 rgba(139,92,246,0)} 50%{box-shadow:0 0 18px 5px rgba(139,92,246,0.14)} }
        @keyframes dotBounce { 0%,80%,100%{transform:translateY(0);opacity:.4} 40%{transform:translateY(-5px);opacity:1} }
        @keyframes fadeUp { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
        @keyframes toastIn { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
        @keyframes shimmer { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
        @keyframes gradientShift {
          0%,100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(99,102,241,0.3); border-radius: 4px; }
        @media (max-width: 640px) {
          .ra-main { padding: 48px 16px 60px !important; }
        }
      `}</style>

      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
        <div style={{
          position: "absolute", inset: 0,
          backgroundImage: "linear-gradient(rgba(99,102,241,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(99,102,241,0.025) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }} />
        <div style={{ position: "absolute", width: 600, height: 600, borderRadius: "50%", top: -160, right: -160, background: "radial-gradient(circle, rgba(99,102,241,0.09) 0%, transparent 65%)", filter: "blur(1px)" }} />
        <div style={{ position: "absolute", width: 480, height: 480, borderRadius: "50%", bottom: -120, left: -120, background: "radial-gradient(circle, rgba(139,92,246,0.07) 0%, transparent 65%)" }} />
        <div style={{ position: "absolute", width: 320, height: 320, borderRadius: "50%", top: "40%", left: "50%", transform: "translate(-50%, -50%)", background: "radial-gradient(circle, rgba(99,102,241,0.04) 0%, transparent 70%)" }} />
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 1, background: "linear-gradient(90deg, transparent, rgba(99,102,241,0.4), rgba(139,92,246,0.3), transparent)" }} />
      </div>

      <nav style={{
        position: "relative", zIndex: 10,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "18px 40px",
        borderBottom: "1px solid rgba(255,255,255,0.04)",
        backdropFilter: "blur(12px)",
        flexWrap: "wrap",
        gap: 10,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8,
            background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 4px 14px rgba(99,102,241,0.35)",
            color: "white",
          }}>
            <Icon.Sparkle />
          </div>
          <span style={{ fontSize: 15, fontWeight: 600, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", letterSpacing: "-0.02em" }}>
            ResuméAI
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{
            fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em",
            color: "rgba(99,102,241,0.7)",
            background: "rgba(99,102,241,0.08)",
            border: "1px solid rgba(99,102,241,0.18)",
            borderRadius: 100, padding: "3px 10px",
          }}>
            BETA
          </div>
        </div>
      </nav>

      <main className="ra-main" style={{ position: "relative", zIndex: 5, maxWidth: 760, margin: "0 auto", padding: "72px 24px 80px" }}>

        <div style={{ textAlign: "center", marginBottom: 56, animation: "fadeUp 0.7s ease" }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 7,
            background: "rgba(99,102,241,0.09)",
            border: "1px solid rgba(99,102,241,0.22)",
            borderRadius: 100, padding: "5px 14px",
            marginBottom: 28,
          }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#818cf8", display: "inline-block", animation: "dotBounce 2s ease-in-out infinite" }} />
            <span style={{ fontSize: 11, color: "#818cf8", fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", textTransform: "uppercase" }}>
              AI-Powered Resume Parser
            </span>
          </div>

          <h1 style={{
            margin: "0 0 18px",
            fontSize: "clamp(32px, 6vw, 58px)",
            fontWeight: 800,
            fontFamily: "'Sora', sans-serif",
            letterSpacing: "-0.035em",
            lineHeight: 1.1,
            background: "linear-gradient(135deg, #f1f5f9 0%, #c7d2fe 35%, #a5b4fc 55%, #818cf8 75%, #6366f1 100%)",
            backgroundSize: "200% auto",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text",
            animation: "gradientShift 5s ease-in-out infinite",
          }}>
            Analyze Your Resume<br />in Seconds
          </h1>

          <p style={{
            margin: "0 auto",
            maxWidth: 460,
            fontSize: 16,
            lineHeight: 1.7,
            color: "rgba(148,163,184,0.8)",
            fontFamily: "'DM Sans', sans-serif",
            fontWeight: 400,
          }}>
            Upload your PDF resume and get an instant ATS score, breakdown, strengths, gaps, and placement-ready suggestions.
          </p>
        </div>

        <div style={{
          background: "rgba(255,255,255,0.025)",
          backdropFilter: "blur(20px)",
          border: "1px solid rgba(255,255,255,0.07)",
          borderRadius: 24,
          padding: "32px",
          boxShadow: "0 0 0 1px rgba(99,102,241,0.08), 0 32px 64px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.05)",
          animation: "fadeUp 0.7s 0.15s ease both",
          marginBottom: 28,
        }}>
          {loading ? (
            <LoadingState />
          ) : (
            <>
              <UploadZone file={file} setFile={setFile} disabled={loading} />
              {file && <FilePill file={file} onRemove={reset} />}

              <button
                onClick={handleUpload}
                disabled={!file || loading}
                style={{
                  width: "100%",
                  marginTop: 20,
                  padding: "14px 24px",
                  borderRadius: 12,
                  border: "none",
                  cursor: !file ? "not-allowed" : "pointer",
                  fontFamily: "'Sora', sans-serif",
                  fontSize: 14,
                  fontWeight: 600,
                  letterSpacing: "-0.01em",
                  color: "white",
                  position: "relative",
                  overflow: "hidden",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                  opacity: !file ? 0.35 : 1,
                  transition: "all 0.25s cubic-bezier(0.4,0,0.2,1)",
                  background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #a855f7 100%)",
                  boxShadow: file ? "0 4px 22px rgba(99,102,241,0.38)" : "none",
                }}
                onMouseEnter={(e) => { if (file) { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 8px 32px rgba(99,102,241,0.5)"; } }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = file ? "0 4px 22px rgba(99,102,241,0.38)" : "none"; }}
              >
                <div style={{
                  position: "absolute", inset: 0,
                  background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.08) 50%, transparent 100%)",
                  backgroundSize: "200% 100%",
                  animation: file ? "shimmer 2.4s ease-in-out infinite" : "none",
                }} />
                <span style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: 8 }}>
                  <Icon.Sparkle />
                  Analyze Resume
                </span>
              </button>
            </>
          )}
        </div>

        {result && !loading && (
          <div style={{ animation: "fadeUp 0.5s ease" }}>
            <ResultCard resume={result} />
            <div style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 22 }}>
              <ReportGenerator resume={result} jobText={jobText} />
              <JobMatch resume={result} jobText={jobText} onJobTextChange={setJobText} />
              <ResumeRewriter resume={result} jobText={jobText} />
              <ResumeQuality resume={result} />
              <InterviewGenerator resume={result} jobText={jobText} />
              <LearningRoadmap resume={result} jobText={jobText} />
              <CompanyReadiness resume={result} />
              <PlacementPredictor resume={result} jobText={jobText} />
              <PortfolioGenerator resume={result} />
              <CoverLetterGenerator resume={result} jobText={jobText} />
              <ResumeChatbot resume={result} jobText={jobText} />
            </div>
          </div>
        )}

        {!result && !loading && (
          <p style={{
            textAlign: "center", fontSize: 11,
            color: "rgba(71,85,105,0.7)",
            fontFamily: "'DM Mono', monospace",
            letterSpacing: "0.06em",
            animation: "fadeUp 0.7s 0.3s ease both",
          }}>
            Your file is processed locally · Never stored · <span style={{ color: "#4f46e5" }}>Private by design</span>
          </p>
        )}
      </main>

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}