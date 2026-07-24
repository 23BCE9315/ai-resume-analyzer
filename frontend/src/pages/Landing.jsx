import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/*
  PLACEHOLDER LANDING PAGE — Phase 1 scope only.

  The full premium redesign (animated hero, testimonials, feature
  cards, illustrations, etc.) is explicitly Phase 2 in the project
  spec. This page exists now only so the root route ("/") has
  something real to render instead of a blank screen, and so
  logged-out visitors have a working path into Login/Signup.
*/
export default function Landing() {
  const { isAuthenticated } = useAuth();

  return (
    <div style={{
      minHeight: "100vh", background: "#07090f", color: "#e2e8f0",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      fontFamily: "'DM Sans', sans-serif", padding: 24, textAlign: "center",
    }}>
      <h1 style={{ fontSize: 36, fontWeight: 800, marginBottom: 12, fontFamily: "'Sora', sans-serif" }}>
        AI Placement Assistant
      </h1>
      <p style={{ color: "#94a3b8", marginBottom: 28, maxWidth: 460 }}>
        Resume analysis, ATS scoring, job matching, and placement prep — all in one place.
        (Full landing page redesign coming in Phase 2.)
      </p>
      <div style={{ display: "flex", gap: 12 }}>
        {isAuthenticated ? (
          <Link to="/dashboard" style={{
            padding: "12px 24px", borderRadius: 10, background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
            color: "white", textDecoration: "none", fontWeight: 600,
          }}>
            Go to Dashboard
          </Link>
        ) : (
          <>
            <Link to="/login" style={{
              padding: "12px 24px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.12)",
              color: "#e2e8f0", textDecoration: "none", fontWeight: 600,
            }}>
              Log In
            </Link>
            <Link to="/signup" style={{
              padding: "12px 24px", borderRadius: 10, background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
              color: "white", textDecoration: "none", fontWeight: 600,
            }}>
              Get Started
            </Link>
          </>
        )}
      </div>
    </div>
  );
}