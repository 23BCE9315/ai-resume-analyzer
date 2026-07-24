import { NavLink } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

const Icon = {
  Grid: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>),
  Upload: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>),
  FileSearch: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><circle cx="11.5" cy="14.5" r="2.5" /><line x1="13.3" y1="16.3" x2="15" y2="18" /></svg>),
  Target: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></svg>),
  Wand: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M15 9h0M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5" /></svg>),
  MessageSquare: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>),
  Bot: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="10" rx="2" /><circle cx="12" cy="5" r="2" /><path d="M12 7v4" /></svg>),
  Building: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="2" width="16" height="20" rx="1" /><line x1="9" y1="22" x2="9" y2="18" /><line x1="15" y1="22" x2="15" y2="18" /></svg>),
  Map: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" /></svg>),
  Globe: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /></svg>),
  Mail: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M22 7l-10 6L2 7" /></svg>),
  Download: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>),
  Clock: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>),
  Settings: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>),
  Gauge: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 14l4-4M12 3a9 9 0 1 0 9 9" /></svg>),
};

export const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: "Grid", end: true },
  { to: "/dashboard/upload", label: "Upload Resume", icon: "Upload" },
  { to: "/dashboard/analysis", label: "Resume Analysis", icon: "FileSearch" },
  { to: "/dashboard/job-match", label: "Job Match", icon: "Target" },
  { to: "/dashboard/optimizer", label: "Resume Optimizer", icon: "Wand" },
  { to: "/dashboard/interview-prep", label: "Interview Questions", icon: "MessageSquare" },
  { to: "/dashboard/chatbot", label: "Resume Chatbot", icon: "Bot" },
  { to: "/dashboard/company-readiness", label: "Company Readiness", icon: "Building" },
  { to: "/dashboard/roadmap", label: "Learning Roadmap", icon: "Map" },
  { to: "/dashboard/quality", label: "Resume Quality", icon: "Gauge" },
  { to: "/dashboard/portfolio", label: "Portfolio", icon: "Globe" },
  { to: "/dashboard/cover-letter", label: "Cover Letter", icon: "Mail" },
  { to: "/dashboard/export", label: "Export Center", icon: "Download" },
  { to: "/dashboard/history", label: "History", icon: "Clock" },
  { to: "/dashboard/settings", label: "Settings", icon: "Settings" },
];

function NavItem({ item, collapsed, onNavigate }) {
  const IconComp = Icon[item.icon];
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      style={({ isActive }) => ({
        display: "flex", alignItems: "center", gap: 12,
        padding: collapsed ? "11px 0" : "10px 14px",
        justifyContent: collapsed ? "center" : "flex-start",
        borderRadius: 10,
        textDecoration: "none",
        color: isActive ? "var(--accent-active-text)" : "var(--text-tertiary)",
        background: isActive ? "var(--accent-active-bg)" : "transparent",
        border: isActive ? "1px solid var(--accent-active-border)" : "1px solid transparent",
        fontSize: 13.5, fontWeight: 500, fontFamily: "'DM Sans', sans-serif",
        transition: "all 0.15s",
        whiteSpace: "nowrap",
        overflow: "hidden",
      })}
      onMouseEnter={(e) => { if (!e.currentTarget.classList.contains("active")) e.currentTarget.style.background = "var(--bg-card-hover)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = ""; }}
    >
      <span style={{ flexShrink: 0, display: "flex" }}><IconComp /></span>
      {!collapsed && <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{item.label}</span>}
    </NavLink>
  );
}

export default function Sidebar({ collapsed, mobileOpen, onCloseMobile }) {
  const width = collapsed ? 72 : 248;

  const content = (
    <div style={{
      width, height: "100%", flexShrink: 0,
      background: "var(--bg-sidebar)",
      backdropFilter: "blur(20px)",
      borderRight: "1px solid var(--border-subtle)",
      display: "flex", flexDirection: "column",
      padding: "16px 12px",
      gap: 4,
      overflowY: "auto",
      transition: "width 0.25s ease, background-color 0.2s ease",
    }}>
      {NAV_ITEMS.map((item) => (
        <NavItem key={item.to} item={item} collapsed={collapsed} onNavigate={onCloseMobile} />
      ))}
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div style={{ display: "none" }} className="sidebar-desktop">
        {content}
      </div>
      <style>{`
        @media (min-width: 901px) {
          .sidebar-desktop { display: block !important; }
          .sidebar-mobile-overlay { display: none !important; }
        }
      `}</style>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              className="sidebar-mobile-overlay"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 40 }}
            />
            <motion.div
              initial={{ x: -260 }} animate={{ x: 0 }} exit={{ x: -260 }}
              transition={{ type: "tween", duration: 0.22 }}
              style={{ position: "fixed", top: 0, left: 0, bottom: 0, zIndex: 41 }}
            >
              {content}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}