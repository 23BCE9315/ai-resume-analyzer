import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export const SharedAuthStyles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700;800&family=DM+Sans:wght@400;500;600&display=swap');
    @keyframes blobFloat1 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(40px,-30px) scale(1.08); } }
    @keyframes blobFloat2 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-30px,40px) scale(1.05); } }
    @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes spin { to { transform: rotate(360deg); } }
  `}</style>
);

export function AuthBackground() {
  return (
    <div style={{ position: "fixed", inset: 0, overflow: "hidden", zIndex: 0 }}>
      <div style={{ position: "absolute", inset: 0, background: "#07090f" }} />
      <div style={{
        position: "absolute", width: 520, height: 520, borderRadius: "50%",
        top: "-10%", left: "-10%",
        background: "radial-gradient(circle, rgba(99,102,241,0.22) 0%, transparent 70%)",
        animation: "blobFloat1 12s ease-in-out infinite",
        filter: "blur(10px)",
      }} />
      <div style={{
        position: "absolute", width: 460, height: 460, borderRadius: "50%",
        bottom: "-12%", right: "-8%",
        background: "radial-gradient(circle, rgba(139,92,246,0.2) 0%, transparent 70%)",
        animation: "blobFloat2 14s ease-in-out infinite",
        filter: "blur(10px)",
      }} />
      <div style={{
        position: "absolute", width: 320, height: 320, borderRadius: "50%",
        top: "40%", left: "55%",
        background: "radial-gradient(circle, rgba(99,102,241,0.1) 0%, transparent 70%)",
        animation: "blobFloat1 16s ease-in-out infinite reverse",
      }} />
      <div style={{
        position: "absolute", inset: 0,
        backgroundImage: "linear-gradient(rgba(99,102,241,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(99,102,241,0.02) 1px, transparent 1px)",
        backgroundSize: "44px 44px",
      }} />
    </div>
  );
}

export function AuthCard({ children, maxWidth = 420 }) {
  return (
    <div style={{
      position: "relative", zIndex: 1,
      minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
      padding: "24px",
      fontFamily: "'DM Sans', sans-serif",
    }}>
      <div style={{
        width: "100%", maxWidth,
        background: "rgba(255,255,255,0.03)",
        backdropFilter: "blur(24px)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 24,
        padding: "40px 36px",
        boxShadow: "0 0 0 1px rgba(99,102,241,0.08), 0 32px 64px rgba(0,0,0,0.5)",
        animation: "fadeUp 0.5s ease",
      }}>
        {children}
      </div>
    </div>
  );
}

export function FieldInput({ label, type = "text", value, onChange, placeholder, error, rightSlot }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 7, fontFamily: "'DM Sans', sans-serif", fontWeight: 500 }}>
        {label}
      </label>
      <div style={{ position: "relative" }}>
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          style={{
            width: "100%", padding: "12px 14px",
            paddingRight: rightSlot ? 44 : 14,
            borderRadius: 12,
            border: `1px solid ${error ? "rgba(248,113,113,0.4)" : "rgba(255,255,255,0.1)"}`,
            background: "rgba(255,255,255,0.03)",
            color: "#e2e8f0", fontSize: 14, fontFamily: "'DM Sans', sans-serif",
            outline: "none", transition: "border-color 0.2s",
          }}
        />
        {rightSlot && (
          <div style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)" }}>
            {rightSlot}
          </div>
        )}
      </div>
      {error && <p style={{ margin: "6px 0 0", fontSize: 11.5, color: "#f87171" }}>{error}</p>}
    </div>
  );
}

export function PrimaryButton({ children, loading, ...props }) {
  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      style={{
        width: "100%", padding: "13px 20px", borderRadius: 12, border: "none",
        cursor: loading || props.disabled ? "not-allowed" : "pointer",
        fontFamily: "'Sora', sans-serif", fontSize: 14, fontWeight: 600, color: "white",
        background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
        boxShadow: "0 4px 20px rgba(99,102,241,0.35)",
        opacity: loading || props.disabled ? 0.6 : 1,
        display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
        transition: "transform 0.15s",
      }}
    >
      {loading && (
        <span style={{
          width: 14, height: 14, borderRadius: "50%",
          border: "2px solid rgba(255,255,255,0.3)", borderTopColor: "white",
          animation: "spin 0.7s linear infinite", display: "inline-block",
        }} />
      )}
      {children}
    </button>
  );
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");

  const validate = () => {
    const next = {};
    if (!email.trim()) next.email = "Email is required";
    else if (!/^\S+@\S+\.\S+$/.test(email)) next.email = "Enter a valid email";
    if (!password) next.password = "Password is required";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!validate()) return;

    setLoading(true);
    try {
      await login(email, password, rememberMe);
      const redirectTo = location.state?.from?.pathname || "/dashboard";
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setFormError(err.response?.data?.detail || "Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <SharedAuthStyles />
      <AuthBackground />
      <AuthCard>
        <h1 style={{
          margin: "0 0 6px", fontSize: 26, fontWeight: 800, color: "#f1f5f9",
          fontFamily: "'Sora', sans-serif", letterSpacing: "-0.02em",
        }}>
          Welcome Back
        </h1>
        <p style={{ margin: "0 0 28px", fontSize: 13.5, color: "#64748b" }}>
          Log in to continue your placement prep.
        </p>

        <form onSubmit={handleSubmit}>
          <FieldInput
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="you@example.com"
            error={errors.email}
          />
          <FieldInput
            label="Password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={setPassword}
            placeholder="••••••••"
            error={errors.password}
            rightSlot={
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                style={{ background: "none", border: "none", color: "#64748b", fontSize: 11.5, cursor: "pointer", fontFamily: "'DM Sans', sans-serif" }}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            }
          />

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 22 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12.5, color: "#94a3b8", cursor: "pointer" }}>
              <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} style={{ accentColor: "#6366f1" }} />
              Remember me
            </label>
            <Link to="/forgot-password" style={{ fontSize: 12.5, color: "#818cf8", textDecoration: "none" }}>
              Forgot password?
            </Link>
          </div>

          {formError && (
            <p style={{ margin: "0 0 14px", fontSize: 12.5, color: "#f87171" }}>{formError}</p>
          )}

          <PrimaryButton type="submit" loading={loading}>
            {loading ? "Logging in…" : "Login"}
          </PrimaryButton>
        </form>

        <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "22px 0" }}>
          <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.08)" }} />
          <span style={{ fontSize: 11.5, color: "#475569" }}>OR</span>
          <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.08)" }} />
        </div>

        <button
          type="button"
          style={{
            width: "100%", padding: "12px 20px", borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.1)",
            background: "rgba(255,255,255,0.03)",
            color: "#e2e8f0", fontSize: 13.5, fontWeight: 500,
            fontFamily: "'DM Sans', sans-serif", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
          Continue with Google
        </button>

        <p style={{ marginTop: 24, textAlign: "center", fontSize: 13, color: "#64748b" }}>
          Don't have an account?{" "}
          <Link to="/signup" style={{ color: "#818cf8", textDecoration: "none", fontWeight: 600 }}>
            Create one
          </Link>
        </p>
      </AuthCard>
    </>
  );
}