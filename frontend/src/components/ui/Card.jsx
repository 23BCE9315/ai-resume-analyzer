import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

function ChevronDown({ open }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      style={{ transform: open ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s" }}>
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

export default function Card({
  title, icon, action, children,
  collapsible = false, defaultOpen = true,
  hoverLift = false, style = {},
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <motion.div
      whileHover={hoverLift ? { y: -3 } : undefined}
      transition={{ duration: 0.15 }}
      style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border-card)",
        borderRadius: 20,
        padding: 22,
        backdropFilter: "blur(20px)",
        boxShadow: "var(--shadow-card)",
        transition: "background-color 0.2s ease, border-color 0.2s ease",
        ...style,
      }}
    >
      {(title || action) && (
        <div
          onClick={collapsible ? () => setOpen((o) => !o) : undefined}
          style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            gap: 12, marginBottom: open ? 16 : 0,
            cursor: collapsible ? "pointer" : "default",
          }}
        >
          <h3 style={{
            color: "var(--text-primary)", margin: 0, fontSize: 15.5, fontWeight: 600,
            fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em",
            display: "flex", alignItems: "center", gap: 9,
          }}>
            {icon && <span style={{ color: "var(--accent-active-text)", display: "flex" }}>{icon}</span>}
            {title}
          </h3>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {action}
            {collapsible && <span style={{ color: "var(--text-muted)" }}><ChevronDown open={open} /></span>}
          </div>
        </div>
      )}

      <AnimatePresence initial={false}>
        {(!collapsible || open) && (
          <motion.div
            initial={collapsible ? { height: 0, opacity: 0 } : false}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{ overflow: "hidden" }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}