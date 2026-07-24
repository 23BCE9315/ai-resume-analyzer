import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import TopNavbar from "./TopNavbar";
import Sidebar from "./Sidebar";
import { useTheme } from "../context/ThemeContext";

function GlobalDashboardStyles() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700;800&family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap');
      * { box-sizing: border-box; }
      body { margin: 0; }
      ::-webkit-scrollbar { width: 6px; height: 6px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb { background: rgba(99,102,241,0.3); border-radius: 4px; }
    `}</style>
  );
}

export default function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme, persistTheme } = useTheme();
  const location = useLocation();

  const handleToggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    toggleTheme();
    persistTheme(next);
  };

  return (
    <div style={{
      minHeight: "100vh", display: "flex",
      background: "var(--bg-app)",
      fontFamily: "'DM Sans', sans-serif",
      position: "relative",
      overflowX: "hidden",
      transition: "background-color 0.2s ease",
    }}>
      <GlobalDashboardStyles />

      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0 }}>
        <div style={{
          position: "absolute", inset: 0,
          backgroundImage: "linear-gradient(var(--grid-line) 1px, transparent 1px), linear-gradient(90deg, var(--grid-line) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }} />
        <div style={{ position: "absolute", width: 600, height: 600, borderRadius: "50%", top: -200, right: -200, background: "radial-gradient(circle, var(--glow) 0%, transparent 65%)" }} />
      </div>

      <div style={{ position: "relative", zIndex: 1, display: "flex" }}>
        <Sidebar collapsed={collapsed} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      </div>

      <div style={{ position: "relative", zIndex: 1, flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <TopNavbar
          onToggleSidebarCollapse={() => setCollapsed((c) => !c)}
          onToggleMobileSidebar={() => setMobileOpen((o) => !o)}
          theme={theme}
          onToggleTheme={handleToggleTheme}
        />

        <main style={{ flex: 1, padding: "28px 28px 60px", maxWidth: 1280, width: "100%", margin: "0 auto" }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}