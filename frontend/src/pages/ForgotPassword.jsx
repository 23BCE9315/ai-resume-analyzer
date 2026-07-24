import { useState } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import { SharedAuthStyles, AuthBackground, AuthCard, FieldInput, PrimaryButton } from "./Login";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [devResetLink, setDevResetLink] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email)) {
      setError("Enter a valid email");
      return;
    }

    setLoading(true);
    try {
      const res = await API.post("/auth/forgot-password", { email });
      setSubmitted(true);
      // DEV-MODE: no email service is configured yet, so the reset
      // link is surfaced here directly instead of being emailed.
      // Remove this once real email delivery is wired up.
      if (res.data?.dev_reset_link) {
        setDevResetLink(res.data.dev_reset_link);
      }
    } catch (err) {
      setError(err.response?.data?.detail || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <SharedAuthStyles />
      <AuthBackground />
      <AuthCard>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 800, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", letterSpacing: "-0.02em" }}>
          Forgot Password
        </h1>
        <p style={{ margin: "0 0 26px", fontSize: 13.5, color: "#64748b", lineHeight: 1.6 }}>
          Enter your email and we'll generate a password reset link.
        </p>

        {submitted ? (
          <div style={{ animation: "fadeUp 0.3s ease" }}>
            <p style={{ fontSize: 13.5, color: "#34d399", marginBottom: 12 }}>
              If an account with that email exists, a reset link has been generated.
            </p>
            {devResetLink && (
              <div style={{
                padding: 14, borderRadius: 12,
                background: "rgba(251,191,36,0.08)", border: "1px solid rgba(251,191,36,0.22)",
                marginBottom: 18,
              }}>
                <p style={{ margin: "0 0 8px", fontSize: 11.5, color: "#fbbf24", fontFamily: "'DM Mono', monospace" }}>
                  DEV MODE — no email service configured, link shown directly:
                </p>
                <Link to={devResetLink} style={{ fontSize: 13, color: "#a5b4fc", wordBreak: "break-all" }}>
                  {devResetLink}
                </Link>
              </div>
            )}
            <Link to="/login" style={{ fontSize: 13, color: "#818cf8", textDecoration: "none", fontWeight: 600 }}>
              ← Back to login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <FieldInput label="Email" type="email" value={email} onChange={setEmail} placeholder="you@example.com" error={error} />
            <PrimaryButton type="submit" loading={loading}>
              {loading ? "Sending…" : "Send Reset Link"}
            </PrimaryButton>
            <p style={{ marginTop: 20, textAlign: "center", fontSize: 13, color: "#64748b" }}>
              <Link to="/login" style={{ color: "#818cf8", textDecoration: "none", fontWeight: 600 }}>
                ← Back to login
              </Link>
            </p>
          </form>
        )}
      </AuthCard>
    </>
  );
}