import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import API from "../services/api";
import { SharedAuthStyles, AuthBackground, AuthCard, FieldInput, PrimaryButton } from "./Login";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const validate = () => {
    const next = {};
    if (!password) next.password = "Password is required";
    else if (password.length < 8) next.password = "At least 8 characters";
    if (confirmPassword !== password) next.confirmPassword = "Passwords don't match";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) {
      setErrors({ form: "Missing or invalid reset token." });
      return;
    }
    if (!validate()) return;

    setLoading(true);
    try {
      await API.post("/auth/reset-password", {
        token,
        new_password: password,
        confirm_password: confirmPassword,
      });
      setSuccess(true);
      setTimeout(() => navigate("/login", { replace: true }), 1800);
    } catch (err) {
      setErrors({ form: err.response?.data?.detail || "Failed to reset password. The link may have expired." });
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
          Reset Password
        </h1>
        <p style={{ margin: "0 0 26px", fontSize: 13.5, color: "#64748b" }}>
          Choose a new password for your account.
        </p>

        {success ? (
          <p style={{ fontSize: 13.5, color: "#34d399" }}>
            Password reset successfully. Redirecting to login…
          </p>
        ) : (
          <form onSubmit={handleSubmit}>
            {!token && (
              <p style={{ fontSize: 12.5, color: "#f87171", marginBottom: 14 }}>
                No reset token found in the URL. Use the link from the forgot-password step.
              </p>
            )}
            <FieldInput label="New Password" type="password" value={password} onChange={setPassword} placeholder="••••••••" error={errors.password} />
            <FieldInput label="Confirm New Password" type="password" value={confirmPassword} onChange={setConfirmPassword} placeholder="••••••••" error={errors.confirmPassword} />

            {errors.form && (
              <p style={{ margin: "0 0 14px", fontSize: 12.5, color: "#f87171" }}>{errors.form}</p>
            )}

            <PrimaryButton type="submit" loading={loading}>
              {loading ? "Resetting…" : "Reset Password"}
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