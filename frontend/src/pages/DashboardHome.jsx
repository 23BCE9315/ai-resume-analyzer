import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";
import API from "../services/api";

/*
  DashboardHome

  Previously showed hardcoded fake data ("Last Login: Today") and a
  "Recent Activity" card backed only by the current browser session's
  in-memory resume state — none of it reflected anything real about
  the account. Now fetches GET /dashboard/summary (dashboard_service.py),
  which aggregates real rows from the history tables: Profile
  Strength, ATS Trend, Recent Uploads, Recent Job Matches, Improvement
  Progress, and Learning Progress.
*/

function IconUpload() { return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>); }
function IconWand() { return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M15 9h0M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5" /></svg>); }
function IconTarget() { return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></svg>); }
function IconGlobe() { return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /></svg>); }
function IconMail() { return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M22 7l-10 6L2 7" /></svg>); }
function IconMessageSquare() { return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>); }

const QUICK_ACTION_ICONS = {
  Upload: IconUpload, Wand: IconWand, Target: IconTarget,
  Globe: IconGlobe, Mail: IconMail, MessageSquare: IconMessageSquare,
};

function scoreColor(score) {
  if (score == null) return "#64748b";
  if (score >= 80) return "#34d399";
  if (score >= 60) return "#818cf8";
  if (score >= 40) return "#fbbf24";
  return "#f87171";
}

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function QuickActionButton({ icon, label, onClick }) {
  const IconComp = QUICK_ACTION_ICONS[icon];
  return (
    <motion.button
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      style={{
        display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 10,
        padding: 16, borderRadius: 14,
        background: "var(--bg-card)",
        border: "1px solid var(--border-card)",
        cursor: "pointer", textAlign: "left",
      }}
    >
      <span style={{
        width: 34, height: 34, borderRadius: 10,
        background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.25)",
        display: "flex", alignItems: "center", justifyContent: "center", color: "#818cf8",
      }}>
        <IconComp />
      </span>
      <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-secondary)", fontFamily: "'Sora', sans-serif" }}>{label}</span>
    </motion.button>
  );
}

function ProfileStrengthCard({ profileStrength, onUpload }) {
  const { score, label } = profileStrength || {};
  const color = scoreColor(score);

  return (
    <Card hoverLift style={{ padding: 20 }}>
      <div style={{ fontSize: 11.5, color: "var(--text-muted)", fontFamily: "'DM Mono', monospace", letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 10 }}>
        Profile Strength
      </div>
      {score == null ? (
        <>
          <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-secondary)", marginBottom: 8 }}>No resume yet</div>
          <button onClick={onUpload} style={{ padding: "7px 14px", borderRadius: 8, border: "none", background: "var(--accent-gradient)", color: "white", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
            Upload Resume
          </button>
        </>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 6 }}>
            <span style={{ fontSize: 32, fontWeight: 800, color, fontFamily: "'Sora', sans-serif" }}>{score}</span>
            <span style={{ fontSize: 13, color: "var(--text-muted)" }}>/100</span>
          </div>
          <span style={{ fontSize: 12.5, fontWeight: 600, color }}>{label}</span>
        </>
      )}
    </Card>
  );
}

function ATSTrendCard({ atsTrend }) {
  if (!atsTrend || atsTrend.length === 0) {
    return (
      <Card title="ATS Trend">
        <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>Upload a resume to start tracking your ATS score over time.</p>
      </Card>
    );
  }

  const scores = atsTrend.map((p) => p.score);
  const max = Math.max(...scores, 100);
  const barWidth = Math.max(18, Math.min(48, 320 / atsTrend.length));

  return (
    <Card title="ATS Trend">
      <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 90, marginBottom: 8 }}>
        {atsTrend.map((point, i) => {
          const heightPct = (point.score / max) * 100;
          const color = scoreColor(point.score);
          return (
            <div key={i} title={`${point.score}/100 on ${formatDate(point.date)}`} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, width: barWidth }}>
              <div style={{ width: "100%", height: `${Math.max(6, heightPct * 0.75)}px`, background: color, borderRadius: 6, opacity: 0.85 }} />
              <span style={{ fontSize: 9.5, color: "var(--text-muted)", fontFamily: "'DM Mono', monospace" }}>{point.score}</span>
            </div>
          );
        })}
      </div>
      <p style={{ margin: 0, fontSize: 11, color: "var(--text-muted)" }}>
        {atsTrend.length === 1 ? "One upload so far — upload a revised resume to see your trend." : `${atsTrend.length} uploads tracked.`}
      </p>
    </Card>
  );
}

function ImprovementProgressCard({ improvementProgress }) {
  const { first_score, latest_score, delta, has_enough_data } = improvementProgress || {};

  return (
    <Card title="Improvement Progress">
      {!has_enough_data ? (
        <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
          {first_score != null ? "Upload a revised resume to see how much you've improved." : "Upload at least two resume versions to track improvement."}
        </p>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>First</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: "var(--text-secondary)" }}>{first_score}</div>
          </div>
          <span style={{ color: "var(--text-muted)" }}>→</span>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Latest</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: scoreColor(latest_score) }}>{latest_score}</div>
          </div>
          <div style={{
            marginLeft: "auto", padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 700,
            color: delta >= 0 ? "#34d399" : "#f87171",
            background: delta >= 0 ? "rgba(52,211,153,0.1)" : "rgba(248,113,113,0.1)",
          }}>
            {delta >= 0 ? "+" : ""}{delta}
          </div>
        </div>
      )}
    </Card>
  );
}

function LearningProgressCard({ learningProgress, onNavigate }) {
  const { roadmaps_generated, latest_total_weeks } = learningProgress || {};

  return (
    <Card title="Learning Progress">
      {!roadmaps_generated ? (
        <>
          <p style={{ margin: "0 0 10px", fontSize: 13, color: "var(--text-muted)" }}>No roadmap generated yet.</p>
          <button onClick={onNavigate} style={{ padding: "7px 14px", borderRadius: 8, border: "1px solid var(--border-strong)", background: "var(--bg-card)", color: "var(--text-secondary)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
            Generate Roadmap
          </button>
        </>
      ) : (
        <div style={{ display: "flex", gap: 20 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#a78bfa", fontFamily: "'Sora', sans-serif" }}>{roadmaps_generated}</div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>Roadmap{roadmaps_generated !== 1 ? "s" : ""} generated</div>
          </div>
          {latest_total_weeks != null && (
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#818cf8", fontFamily: "'Sora', sans-serif" }}>{latest_total_weeks}</div>
              <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>Weeks in latest plan</div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function RecentUploadsCard({ uploads, onNavigate }) {
  return (
    <Card title="Recent Uploads">
      {(!uploads || uploads.length === 0) ? (
        <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>No uploads yet.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {uploads.map((u) => (
            <div key={u.id} onClick={onNavigate} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 12px", borderRadius: 10, background: "var(--bg-card)", cursor: "pointer" }}>
              <span style={{ fontSize: 12.5, color: "var(--text-secondary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 160 }}>{u.file_name || "Resume"}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {u.ats_score != null && <span style={{ fontSize: 11.5, fontWeight: 700, color: scoreColor(u.ats_score) }}>{u.ats_score}</span>}
                <span style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "'DM Mono', monospace" }}>{formatDate(u.uploaded_at)}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function RecentJobMatchesCard({ matches, onNavigate }) {
  return (
    <Card title="Recent Job Matches">
      {(!matches || matches.length === 0) ? (
        <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>No job matches yet.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {matches.map((m) => (
            <div key={m.id} onClick={onNavigate} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 12px", borderRadius: 10, background: "var(--bg-card)", cursor: "pointer" }}>
              <span style={{ fontSize: 12.5, color: "var(--text-secondary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 180 }}>{m.job_text_snippet || "Job description"}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: scoreColor(m.match_score) }}>{m.match_score}%</span>
                <span style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "'DM Mono', monospace" }}>{formatDate(m.created_at)}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default function DashboardHome() {
  const { user } = useAuth();
  const { resume } = useResume();
  const navigate = useNavigate();

  const firstName = user?.name?.split(" ")[0] || "there";
  const hasResume = !!resume;

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await API.get("/dashboard/summary");
      if (res.data?.success === false) throw new Error(res.data.error || "Failed to load dashboard");
      setSummary(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Couldn't load your dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => { await loadSummary(); })();
  }, [loadSummary]);

  return (
    <div>
      <Card style={{ marginBottom: 22 }}>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 800, color: "var(--text-primary)", fontFamily: "'Sora', sans-serif", letterSpacing: "-0.02em" }}>
          Hello {firstName} 👋
        </h1>
        <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-tertiary)" }}>
          {hasResume
            ? "Your resume is loaded — jump into any tool from the sidebar."
            : "Upload your resume to unlock ATS scoring, job matching, and every placement tool."}
        </p>
      </Card>

      {error && (
        <Card style={{ marginBottom: 22 }}>
          <p style={{ margin: "0 0 10px", fontSize: 13, color: "#f87171" }}>{error}</p>
          <button onClick={loadSummary} style={{ padding: "8px 14px", borderRadius: 9, border: "1px solid rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.08)", color: "#f87171", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>
            Retry
          </button>
        </Card>
      )}

      {loading ? (
        <Card style={{ marginBottom: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "6px 0" }}>
            <div style={{ width: 18, height: 18, borderRadius: "50%", border: "2.5px solid rgba(99,102,241,0.25)", borderTopColor: "#818cf8", animation: "spin 0.8s linear infinite" }} />
            <span style={{ fontSize: 13.5, color: "var(--text-tertiary)" }}>Loading your dashboard…</span>
          </div>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </Card>
      ) : summary && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, marginBottom: 18 }}>
            <ProfileStrengthCard profileStrength={summary.profile_strength} onUpload={() => navigate("/dashboard/upload")} />
            <ImprovementProgressCard improvementProgress={summary.improvement_progress} />
            <LearningProgressCard learningProgress={summary.learning_progress} onNavigate={() => navigate("/dashboard/roadmap")} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 18, marginBottom: 18 }}>
            <ATSTrendCard atsTrend={summary.ats_trend} />
            <RecentJobMatchesCard matches={summary.recent_job_matches} onNavigate={() => navigate("/dashboard/job-match")} />
          </div>

          <div style={{ marginBottom: 18 }}>
            <RecentUploadsCard uploads={summary.recent_uploads} onNavigate={() => navigate("/dashboard/analysis")} />
          </div>
        </>
      )}

      <Card title="Quick Actions">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
          <QuickActionButton icon="Upload" label="Upload Resume" onClick={() => navigate("/dashboard/upload")} />
          <QuickActionButton icon="Wand" label="Optimize Resume" onClick={() => navigate("/dashboard/optimizer")} />
          <QuickActionButton icon="Target" label="Match Job" onClick={() => navigate("/dashboard/job-match")} />
          <QuickActionButton icon="Globe" label="Generate Portfolio" onClick={() => navigate("/dashboard/portfolio")} />
          <QuickActionButton icon="Mail" label="Create Cover Letter" onClick={() => navigate("/dashboard/cover-letter")} />
          <QuickActionButton icon="MessageSquare" label="Interview Questions" onClick={() => navigate("/dashboard/interview-prep")} />
        </div>
      </Card>
    </div>
  );
}