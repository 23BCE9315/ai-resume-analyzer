import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { SharedAuthStyles, AuthBackground, AuthCard, FieldInput, PrimaryButton } from "./Login";

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "", email: "", password: "", confirmPassword: "",
    college: "", branch: "", year: "", phone: "", linkedin: "", github: "",
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");

  const update = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = "Name is required";
    if (!form.email.trim()) next.email = "Email is required";
    else if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = "Enter a valid email";
    if (!form.password) next.password = "Password is required";
    else if (form.password.length < 8) next.password = "At least 8 characters";
    if (form.confirmPassword !== form.password) next.confirmPassword = "Passwords don't match";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!validate()) return;

    setLoading(true);
    try {
      await signup({
        name: form.name,
        email: form.email,
        password: form.password,
        confirm_password: form.confirmPassword,
        college: form.college || null,
        branch: form.branch || null,
        year: form.year || null,
        phone: form.phone || null,
        linkedin: form.linkedin || null,
        github: form.github || null,
      });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setFormError(err.response?.data?.detail || "Signup failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <SharedAuthStyles />
      <AuthBackground />
      <AuthCard maxWidth={520}>
        <h1 style={{ margin: "0 0 6px", fontSize: 26, fontWeight: 800, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", letterSpacing: "-0.02em" }}>
          Create Your Account
        </h1>
        <p style={{ margin: "0 0 26px", fontSize: 13.5, color: "#64748b" }}>
          Start building your placement profile.
        </p>

        <form onSubmit={handleSubmit}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <FieldInput label="Full Name" value={form.name} onChange={update("name")} placeholder="Jane Doe" error={errors.name} />
            <FieldInput label="Email" type="email" value={form.email} onChange={update("email")} placeholder="you@example.com" error={errors.email} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <FieldInput label="Password" type="password" value={form.password} onChange={update("password")} placeholder="••••••••" error={errors.password} />
            <FieldInput label="Confirm Password" type="password" value={form.confirmPassword} onChange={update("confirmPassword")} placeholder="••••••••" error={errors.confirmPassword} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <FieldInput label="College" value={form.college} onChange={update("college")} placeholder="e.g. VIT-AP" />
            <FieldInput label="Branch" value={form.branch} onChange={update("branch")} placeholder="e.g. CSE" />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <FieldInput label="Year" value={form.year} onChange={update("year")} placeholder="e.g. 4th Year" />
            <FieldInput label="Phone" value={form.phone} onChange={update("phone")} placeholder="e.g. 9876543210" />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <FieldInput label="LinkedIn (optional)" value={form.linkedin} onChange={update("linkedin")} placeholder="linkedin.com/in/you" />
            <FieldInput label="GitHub (optional)" value={form.github} onChange={update("github")} placeholder="github.com/you" />
          </div>

          {formError && (
            <p style={{ margin: "4px 0 14px", fontSize: 12.5, color: "#f87171" }}>{formError}</p>
          )}

          <PrimaryButton type="submit" loading={loading}>
            {loading ? "Creating account…" : "Create Account"}
          </PrimaryButton>
        </form>

        <p style={{ marginTop: 22, textAlign: "center", fontSize: 13, color: "#64748b" }}>
          Already have an account?{" "}
          <Link to="/login" style={{ color: "#818cf8", textDecoration: "none", fontWeight: 600 }}>
            Log in
          </Link>
        </p>
      </AuthCard>
    </>
  );
}