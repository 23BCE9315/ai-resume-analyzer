import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Icon = {
  Menu: () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="18" x2="21" y2="18" /></svg>),
  Sun: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /></svg>),
  Moon: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>),
  Bell: () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>),
  Sparkle: () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5z" /></svg>),
  LogOut: () => (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>),
};

function getInitials(name) {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
}

export default function TopNavbar({ onToggleSidebarCollapse, onToggleMobileSidebar, theme, onToggleTheme }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header style={{
      height: 64, flexShrink: 0,
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 20px",
      background: "var(--bg-header)",
      backdropFilter: "blur(20px)",
      borderBottom: "1px solid var(--border-subtle)",
      position: "sticky", top: 0, zIndex: 30,
      transition: "background-color 0.2s ease",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <button
          onClick={onToggleMobileSidebar}
          className="navbar-mobile-toggle"
          style={{ background: "none", border: "none", color: "var(--text-tertiary)", cursor: "pointer", display: "none" }}
        >
          <Icon.Menu />
        </button>
        <button
          onClick={onToggleSidebarCollapse}
          className="navbar-desktop-toggle"
          style={{ background: "none", border: "none", color: "var(--text-tertiary)", cursor: "pointer" }}
          aria-label="Toggle sidebar"
        >
          <Icon.Menu />
        </button>

        <Link to="/dashboard" style={{ display: "flex", alignItems: "center", gap: 9, textDecoration: "none" }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8,
            background: "var(--accent-gradient)",
            display: "flex", alignItems: "center", justifyContent: "center", color: "white",
          }}>
            <Icon.Sparkle />
          </div>
          <span style={{ fontSize: 14.5, fontWeight: 700, color: "var(--text-primary)", fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em" }}>
            ResuméAI
          </span>
        </Link>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <button
          onClick={onToggleTheme}
          style={{
            width: 36, height: 36, borderRadius: 10,
            border: "1px solid var(--border-strong)",
            background: "var(--bg-card)",
            color: "var(--text-tertiary)", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Icon.Sun /> : <Icon.Moon />}
        </button>

        <button
          style={{
            width: 36, height: 36, borderRadius: 10,
            border: "1px solid var(--border-strong)",
            background: "var(--bg-card)",
            color: "var(--text-tertiary)", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            position: "relative",
          }}
          aria-label="Notifications"
        >
          <Icon.Bell />
          <span style={{
            position: "absolute", top: 6, right: 7,
            width: 6, height: 6, borderRadius: "50%", background: "#f87171",
          }} />
        </button>

        <div style={{ position: "relative" }}>
          <button
            onClick={() => setMenuOpen((o) => !o)}
            style={{
              width: 36, height: 36, borderRadius: "50%",
              background: "var(--accent-gradient)",
              border: "none", color: "white", cursor: "pointer",
              fontSize: 13, fontWeight: 700, fontFamily: "'Sora', sans-serif",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
            aria-label="Profile menu"
          >
            {getInitials(user?.name)}
          </button>

          {menuOpen && (
            <div style={{
              position: "absolute", top: 44, right: 0,
              width: 200, borderRadius: 12,
              background: "var(--bg-dropdown)",
              border: "1px solid var(--border-strong)",
              boxShadow: "0 12px 32px rgba(0,0,0,0.25)",
              padding: 8, zIndex: 50,
            }}>
              <div style={{ padding: "8px 10px", borderBottom: "1px solid var(--border-subtle)", marginBottom: 6 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>{user?.name || "User"}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{user?.email}</div>
              </div>
              <Link
                to="/dashboard/settings"
                onClick={() => setMenuOpen(false)}
                style={{ display: "block", padding: "8px 10px", borderRadius: 8, fontSize: 13, color: "var(--text-secondary)", textDecoration: "none" }}
              >
                Settings
              </Link>
              <button
                onClick={handleLogout}
                style={{
                  display: "flex", alignItems: "center", gap: 8, width: "100%",
                  padding: "8px 10px", borderRadius: 8, fontSize: 13, color: "#f87171",
                  background: "none", border: "none", cursor: "pointer", textAlign: "left",
                }}
              >
                <Icon.LogOut /> Logout
              </button>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .navbar-mobile-toggle { display: flex !important; }
          .navbar-desktop-toggle { display: none !important; }
        }
      `}</style>
    </header>
  );
}