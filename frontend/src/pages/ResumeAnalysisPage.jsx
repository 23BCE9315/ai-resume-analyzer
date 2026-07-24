import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";
import API from "../services/api";
import {
  getStats,
  normalizeResume,
} from "../utils/ats";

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

function ProgressBar({ value, color = "#6366f1" }) {
  return (
    <div style={{ height: 7, background: "rgba(255,255,255,0.06)", borderRadius: 999, overflow: "hidden" }}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        style={{ height: "100%", borderRadius: 999, background: `linear-gradient(90deg, ${color}, ${color}cc)` }}
      />
    </div>
  );
}

function AnimatedScoreNumber({ score, color }) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      style={{ fontSize: 44, fontWeight: 800, color, fontFamily: "'Sora', sans-serif", letterSpacing: "-0.03em" }}
    >
      {score}
    </motion.span>
  );
}

function ATSScoreCard({ score }) {
  const colors = getScoreColor(score);
  const badge = getScoreBadge(score);
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <Card title="ATS Compatibility Score">
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 28, justifyContent: "center" }}>
        <div style={{ position: "relative", width: 168, height: 168, flexShrink: 0 }}>
          <svg width="168" height="168" viewBox="0 0 168 168" style={{ transform: "rotate(-90deg)" }}>
            <circle cx="84" cy="84" r={radius} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="11" />
            <motion.circle
              cx="84" cy="84" r={radius} fill="none"
              stroke={colors.main} strokeWidth="11" strokeLinecap="round"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: offset }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              style={{ filter: `drop-shadow(0 0 8px ${colors.glow})` }}
            />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <AnimatedScoreNumber score={score} color={colors.main} />
            <span style={{ fontSize: 11, color: "#64748b", fontFamily: "'DM Mono', monospace" }}>/ 100</span>
          </div>
        </div>

        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            padding: "5px 13px", borderRadius: 999,
            background: colors.bg, border: `1px solid ${colors.border}`, marginBottom: 12,
          }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: colors.main }} />
            <span style={{ fontSize: 12, fontWeight: 600, color: colors.main, fontFamily: "'Sora', sans-serif" }}>{badge} Resume</span>
          </div>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: "#94a3b8" }}>
            This score estimates how well an ATS can parse and rank this resume, based on contact completeness, skills depth, and section coverage.
          </p>
        </div>
      </div>
    </Card>
  );
}

function BreakdownCard({ breakdown }) {
  return (
    <Card title="ATS Breakdown" collapsible defaultOpen>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
        {breakdown.map(({ label, score, pointsEarned, pointsMax, explanation }) => {
          const colors = getScoreColor(score);
          return (
            <div key={label}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontSize: 12.5, color: "#cbd5e1" }}>{label}</span>
                <span style={{ fontSize: 12.5, color: colors.main, fontFamily: "'DM Mono', monospace", fontWeight: 600 }}>
                  {pointsEarned != null ? `${pointsEarned}/${pointsMax}` : `${score}%`}
                </span>
              </div>
              <ProgressBar value={score} color={colors.main} />
              {explanation && (
                <p style={{ margin: "6px 0 0", fontSize: 11.5, color: "#64748b", lineHeight: 1.4 }}>{explanation}</p>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <div style={{ color: "#64748b", fontSize: 11, marginBottom: 4, fontFamily: "'DM Mono', monospace", letterSpacing: "0.05em", textTransform: "uppercase" }}>{label}</div>
      <div style={{ color: "#f1f5f9", fontSize: 14.5, fontWeight: 600 }}>{value || "—"}</div>
    </div>
  );
}

function textFromItem(item) {
  if (typeof item === "string") return item;
  if (item && typeof item === "object") return Object.values(item).filter(Boolean).join(" — ");
  return String(item ?? "");
}

export default function ResumeAnalysisPage() {
  const { resume } = useResume();
  const navigate = useNavigate();

  const normalized = useMemo(() => (resume ? normalizeResume(resume) : null), [resume]);
  const stats = useMemo(() => (normalized ? getStats(normalized) : null), [normalized]);

  const [atsData, setAtsData] = useState(null);
  const [atsLoading, setAtsLoading] = useState(false);
  const [atsError, setAtsError] = useState("");

  const loadAtsScore = useCallback(async () => {
    if (!resume) return;
    setAtsLoading(true);
    setAtsError("");
    try {
      const res = await API.post("/ats-score", { resume, job_text: "" });
      if (res.data?.success === false) {
        throw new Error(res.data.error || "Failed to calculate ATS score");
      }
      setAtsData(res.data);
    } catch (err) {
      setAtsError(err.response?.data?.detail || err.message || "Couldn't calculate your ATS score. Please try again.");
    } finally {
      setAtsLoading(false);
    }
  }, [resume]);

  useEffect(() => {
    (async () => {
      await loadAtsScore();
    })();
  }, [loadAtsScore]);

  const score = atsData?.overall_score ?? 0;
  const breakdown = useMemo(
    () => (atsData?.categories || []).map((c) => ({
      label: c.label, score: c.score, pointsEarned: c.points_earned, pointsMax: c.points_max, explanation: c.explanation,
    })),
    [atsData]
  );
  const strengths = atsData?.strengths || [];
  const weaknesses = atsData?.weaknesses || [];
  const topImprovements = atsData?.top_improvements || [];

  if (!resume) {
    return (
      <Card>
        <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>
          No resume loaded yet
        </h2>
        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "#64748b" }}>
          Upload a resume to see your ATS score, breakdown, and full analysis.
        </p>
        <button
          onClick={() => navigate("/dashboard/upload")}
          style={{
            padding: "10px 18px", borderRadius: 10, border: "none", cursor: "pointer",
            background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white",
            fontFamily: "'Sora', sans-serif", fontSize: 13, fontWeight: 600,
          }}
        >
          Upload Resume
        </button>
      </Card>
    );
  }

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", marginBottom: 18 }}>
        Resume Analysis
      </h1>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 18 }} className="analysis-grid">
        <style>{`
          @media (min-width: 1000px) {
            .analysis-grid { grid-template-columns: 320px 1fr !important; align-items: start; }
          }
        `}</style>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <Card title="Profile">
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Info label="Name" value={normalized.name} />
              <Info label="Email" value={normalized.email} />
              <Info label="Phone" value={normalized.phone} />
            </div>
          </Card>

          <Card title="Resume Statistics">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {[
                ["Skills", stats.skills], ["Projects", stats.projects],
                ["Experience", stats.experience], ["Education", stats.education],
                ["Certificates", stats.certifications],
              ].map(([label, value]) => (
                <div key={label} style={{ padding: 12, borderRadius: 10, background: "rgba(255,255,255,0.03)", textAlign: "center" }}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: "#818cf8", fontFamily: "'Sora', sans-serif" }}>{value}</div>
                  <div style={{ fontSize: 10.5, color: "#64748b", marginTop: 2 }}>{label}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {atsError ? (
            <Card>
              <p style={{ margin: "0 0 12px", fontSize: 13.5, color: "#f87171" }}>{atsError}</p>
              <button
                onClick={loadAtsScore}
                style={{ padding: "9px 16px", borderRadius: 9, border: "1px solid rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.08)", color: "#f87171", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}
              >
                Retry
              </button>
            </Card>
          ) : atsLoading && !atsData ? (
            <Card>
              <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 0" }}>
                <div style={{
                  width: 18, height: 18, borderRadius: "50%",
                  border: "2.5px solid rgba(99,102,241,0.25)", borderTopColor: "#818cf8",
                  animation: "spin 0.8s linear infinite",
                }} />
                <span style={{ fontSize: 13.5, color: "#94a3b8" }}>Calculating your ATS score…</span>
              </div>
              <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </Card>
          ) : (
            <>
              <ATSScoreCard score={score} />
              <BreakdownCard breakdown={breakdown} />

              {topImprovements.length > 0 && (
                <Card title="Top Improvements" collapsible defaultOpen>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {topImprovements.map((tip, i) => (
                      <div key={i} style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.16)", fontSize: 13, color: "#e2e8f0" }}>
                        {i + 1}. {tip}
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 18 }}>
            <Card title="Strengths" collapsible defaultOpen>
              {strengths.length === 0 ? (
                <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No strong signals detected yet.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {strengths.map((s, i) => (
                    <div key={i} style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.2)", fontSize: 13, color: "#d1fae5" }}>
                      ✓ {s}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card title="Weaknesses" collapsible defaultOpen>
              {weaknesses.length === 0 ? (
                <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No major gaps detected.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {weaknesses.map((w, i) => (
                    <div key={i} style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", fontSize: 13, color: "#fee2e2" }}>
                      ⚠ {w}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <Card title="Skills" collapsible defaultOpen>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              {(normalized.skills || []).map((skill, i) => (
                <span key={i} style={{ padding: "7px 13px", borderRadius: 999, background: "rgba(99,102,241,0.12)", color: "#c7d2fe", border: "1px solid rgba(99,102,241,0.25)", fontSize: 12.5 }}>
                  {skill}
                </span>
              ))}
            </div>
          </Card>

          <Card title="Projects" collapsible defaultOpen={normalized.projects?.length > 0}>
            {!normalized.projects?.length ? (
              <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No projects detected.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {normalized.projects.map((p, i) => (
                  <div key={i} style={{ padding: 13, borderRadius: 10, background: "rgba(255,255,255,0.03)", fontSize: 13, color: "#cbd5e1", lineHeight: 1.55 }}>
                    {textFromItem(p)}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="Experience" collapsible defaultOpen={normalized.experience?.length > 0}>
            {!normalized.experience?.length ? (
              <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No experience detected.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {normalized.experience.map((e, i) => (
                  <div key={i} style={{ padding: 13, borderRadius: 10, background: "rgba(255,255,255,0.03)", fontSize: 13, color: "#cbd5e1", lineHeight: 1.55 }}>
                    {textFromItem(e)}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="Education" collapsible defaultOpen={normalized.education?.length > 0}>
            {!normalized.education?.length ? (
              <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No education detected.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {normalized.education.map((e, i) => (
                  <div key={i} style={{ padding: 13, borderRadius: 10, background: "rgba(255,255,255,0.03)", fontSize: 13, color: "#cbd5e1", lineHeight: 1.55 }}>
                    {textFromItem(e)}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="Certifications" collapsible defaultOpen={normalized.certifications?.length > 0}>
            {!normalized.certifications?.length ? (
              <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>No certifications detected.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {normalized.certifications.map((c, i) => (
                  <div key={i} style={{ padding: 13, borderRadius: 10, background: "rgba(255,255,255,0.03)", fontSize: 13, color: "#cbd5e1" }}>
                    {textFromItem(c)}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}