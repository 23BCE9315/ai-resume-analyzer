import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const STATUS_MESSAGES = [
  "Extracting key competencies",
  "Mapping experience timeline",
  "Scoring skill alignment",
  "Parsing education history",
  "Running semantic analysis",
  "Detecting industry signals",
];

function ResumeIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
      <rect x="5" y="4" width="16" height="18" rx="2"
        stroke="rgba(148,163,184,0.5)" strokeWidth="1.2" />
      <line x1="8" y1="9" x2="18" y2="9"
        stroke="rgba(96,165,250,0.7)" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="8" y1="13" x2="15" y2="13"
        stroke="rgba(96,165,250,0.45)" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="8" y1="17" x2="12" y2="17"
        stroke="rgba(96,165,250,0.3)" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="19" cy="17" r="3.5"
        fill="rgba(139,92,246,0.18)" stroke="rgba(139,92,246,0.55)" strokeWidth="1" />
      <line x1="21.5" y1="19.5" x2="23" y2="21"
        stroke="rgba(139,92,246,0.6)" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function SpinningRing() {
  return (
    <div className="relative w-[148px] h-[148px] flex-shrink-0">
      {/* Dashed outer ring */}
      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
        className="absolute -inset-[18px] rounded-full"
        style={{ border: "1px dashed rgba(96,165,250,0.13)" }}
      >
        <div className="absolute top-1/2 -right-[2.5px] -translate-y-1/2
          w-[5px] h-[5px] rounded-full bg-blue-400/50"
          style={{ boxShadow: "0 0 6px rgba(96,165,250,0.6)" }}
        />
      </motion.div>

      {/* Track */}
      <div className="absolute inset-0 rounded-full"
        style={{ border: "2px solid rgba(255,255,255,0.04)" }} />

      {/* Spinning gradient arc */}
      <motion.svg
        className="absolute inset-0"
        viewBox="0 0 148 148"
        fill="none"
        animate={{ rotate: 360 }}
        transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
      >
        <defs>
          <linearGradient id="ring-grad" x1="148" y1="0" x2="0" y2="148" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.9" />
            <stop offset="40%" stopColor="#8b5cf6" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity="0" />
          </linearGradient>
        </defs>
        <circle
          cx="74" cy="74" r="71"
          stroke="url(#ring-grad)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="336 112"
        />
        <circle cx="74" cy="3" r="3.5" fill="#93c5fd" opacity="0.9" />
      </motion.svg>

      {/* Inner pulse ring */}
      <motion.div
        className="absolute inset-[10px] rounded-full"
        style={{ border: "1px solid rgba(96,165,250,0.12)" }}
        animate={{ opacity: [0.2, 0.6, 0.2], scale: [1, 1.04, 1] }}
        transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Center orb */}
      <div className="absolute inset-0 flex items-center justify-center">
        <motion.div
          className="w-[60px] h-[60px] rounded-full flex items-center justify-center relative overflow-hidden"
          style={{
            background: "radial-gradient(circle at 38% 36%, rgba(139,92,246,0.22), rgba(30,30,60,0.6) 60%, rgba(10,12,20,0.8))",
            border: "1px solid rgba(139,92,246,0.2)",
          }}
          animate={{
            boxShadow: [
              "0 0 0px 0px rgba(139,92,246,0)",
              "0 0 22px 6px rgba(139,92,246,0.14)",
              "0 0 0px 0px rgba(139,92,246,0)",
            ],
          }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        >
          <ResumeIcon />
          {/* Scan line */}
          <motion.div
            className="absolute w-[60%] h-px rounded"
            style={{ background: "linear-gradient(90deg, transparent, rgba(96,165,250,0.7), transparent)" }}
            animate={{ y: [-16, 16], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.div>
      </div>
    </div>
  );
}

function LoadingDots() {
  return (
    <span className="flex gap-[4px] items-center pb-[2px]">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-[3px] h-[3px] rounded-full bg-violet-400/80"
          animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut", delay: i * 0.22 }}
        />
      ))}
    </span>
  );
}

export default function AILoadingScreen() {
  const [statusIndex, setStatusIndex] = useState(0);
  const [progress, setProgress] = useState(12);

  useEffect(() => {
    const id = setInterval(() => {
      setStatusIndex((i) => (i + 1) % STATUS_MESSAGES.length);
    }, 2200);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const target = 88;
    const id = setInterval(() => {
      setProgress((p) => {
        if (p >= target) return p;
        return Math.min(p + Math.ceil((target - p) / 18), target);
      });
    }, 110);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className="relative w-full min-h-[460px] rounded-2xl flex flex-col items-center justify-center overflow-hidden"
      style={{ background: "#07090f" }}
    >
      {/* Background glow */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          className="w-[520px] h-[520px] rounded-full"
          style={{
            background: "radial-gradient(circle, rgba(96,165,250,0.055) 0%, rgba(139,92,246,0.04) 40%, transparent 70%)",
          }}
        />
      </div>

      {/* Grid */}
      <div
        className="absolute inset-0 rounded-2xl pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(rgba(96,165,250,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(96,165,250,0.03) 1px, transparent 1px)",
          backgroundSize: "36px 36px",
        }}
      />

      {/* Corner accents */}
      {[
        "top-4 left-4 border-t border-l",
        "top-4 right-4 border-t border-r",
        "bottom-4 left-4 border-b border-l",
        "bottom-4 right-4 border-b border-r",
      ].map((cls, i) => (
        <div key={i} className={`absolute w-[18px] h-[18px] ${cls}`}
          style={{ borderColor: "rgba(96,165,250,0.25)", borderWidth: "1.5px" }} />
      ))}

      {/* Spinning ring */}
      <SpinningRing />

      {/* Text block */}
      <motion.div
        className="mt-9 flex flex-col items-center gap-2.5 z-10"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9 }}
      >
        <span
          className="text-[10px] tracking-[0.22em] uppercase"
          style={{ color: "rgba(96,165,250,0.5)", fontFamily: "'DM Mono', 'Fira Mono', monospace" }}
        >
          AI Processing
        </span>

        <h1
          className="text-[19px] font-medium tracking-tight flex items-baseline gap-1"
          style={{ color: "rgba(240,246,255,0.9)", fontFamily: "'DM Sans', 'Segoe UI', sans-serif" }}
        >
          Analyzing Resume
          <LoadingDots />
        </h1>

        {/* Animated status text */}
        <div className="h-[18px] relative overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.span
              key={statusIndex}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
              className="text-[11px] tracking-[0.06em] block"
              style={{ color: "rgba(148,163,184,0.45)", fontFamily: "'DM Mono', 'Fira Mono', monospace" }}
            >
              {STATUS_MESSAGES[statusIndex]}
            </motion.span>
          </AnimatePresence>
        </div>
      </motion.div>

      {/* Progress bar */}
      <motion.div
        className="mt-7 w-[200px] z-10"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.45, duration: 0.9 }}
      >
        <div className="h-[2px] rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.05)" }}>
          <motion.div
            className="h-full rounded-full relative"
            style={{
              background: "linear-gradient(90deg, rgba(96,165,250,0.6), rgba(139,92,246,0.8))",
              width: `${progress}%`,
            }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          >
            <div className="absolute right-0 top-0 bottom-0 w-[20px] rounded-full"
              style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.35))" }} />
          </motion.div>
        </div>
        <div className="flex justify-between mt-[7px]">
          <span className="text-[9px] tracking-[0.12em]" style={{ color: "rgba(148,163,184,0.3)", fontFamily: "monospace" }}>
            PARSING
          </span>
          <span className="text-[9px] tracking-[0.12em]" style={{ color: "rgba(148,163,184,0.3)", fontFamily: "monospace" }}>
            {progress}%
          </span>
        </div>
      </motion.div>

      {/* Floating particles */}
      {Array.from({ length: 8 }).map((_, i) => (
        <motion.div
          key={i}
          className="absolute w-[2px] h-[2px] rounded-full pointer-events-none"
          style={{
            background: "rgba(96,165,250,0.35)",
            left: `${20 + Math.random() * 60}%`,
            bottom: `${10 + Math.random() * 30}%`,
          }}
          animate={{
            y: [0, -(60 + Math.random() * 100)],
            x: [(Math.random() - 0.5) * 80],
            opacity: [0, 0.6, 0.3, 0],
          }}
          transition={{
            duration: 5 + Math.random() * 5,
            repeat: Infinity,
            delay: Math.random() * 6,
            ease: "linear",
          }}
        />
      ))}
    </div>
  );
}