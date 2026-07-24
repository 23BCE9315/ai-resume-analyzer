import { useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import Card from "../components/ui/Card";

const ACCENT_OPTIONS = [
  { value: "#6366f1", label: "Indigo" },
  { value: "#8b5cf6", label: "Violet" },
  { value: "#34d399", label: "Emerald" },
  { value: "#f472b6", label: "Pink" },
  { value: "#fbbf24", label: "Amber" },
];

const PROFILE_FIELDS = [
  { key: "name", label: "Full Name", placeholder: "Your name" },
  { key: "college", label: "College", placeholder: "e.g. VIT-AP University" },
  { key: "branch", label: "Branch", placeholder: "e.g. CSE (AI/ML)" },
  { key: "year", label: "Year", placeholder: "e.g. Final Year" },
  { key: "phone", label: "Phone", placeholder: "e.g. +91 98765 43210" },
  { key: "linkedin", label: "LinkedIn URL", placeholder: "https://linkedin.com/in/…" },
  { key: "github", label: "GitHub URL", placeholder: "https://github.com/…" },
];

function fieldInputStyle() {
  return {
    width: "100%", padding: "10px 12px", borderRadius: 10,
    border: "1px solid var(--border-strong)", background: "var(--bg-card)",
    color: "var(--text-primary)", fontSize: 13, fontFamily: "'DM Sans', sans-serif",
    outline: "none",
  };
}

function labelStyle() {
  return { display: "block", fontSize: 12, color: "var(--text-tertiary)", marginBottom: 6 };
}

export default function SettingsPage() {
  const { user, logout, updateUser } = useAuth();
  const { theme, setTheme, persistTheme, accent, setAccent, persistAccent } = useTheme();
  const navigate = useNavigate();

  // Appearance
  const [savingAppearance, setSavingAppearance] = useState(false);
  const [appearanceSaved, setAppearanceSaved] = useState(false);
  const [appearanceError, setAppearanceError] = useState("");

  // Profile
  const [profile, setProfile] = useState({
    name: user?.name || "",
    college: user?.college || "",
    branch: user?.branch || "",
    year: user?.year || "",
    phone: user?.phone || "",
    linkedin: user?.linkedin || "",
    github: user?.github || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState("");

  // Change password
  const [pw, setPw] = useState({ current_password: "", new_password: "", confirm_password: "" });
  const [savingPw, setSavingPw] = useState(false);
  const [pwSaved, setPwSaved] = useState(false);
  const [pwError, setPwError] = useState("");

  // Notifications (UI-only — no backend endpoint sends these yet)
  const [notifications, setNotifications] = useState(true);

  // Danger zone
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const handleThemePick = (t) => {
    setTheme(t);       // applies instantly across the app
    persistTheme(t);   // best-effort save to the account
  };

  const handleAccentPick = (color) => {
    setAccent(color);  // applies instantly across the app (every var(--accent-*) usage)
  };

  const handleSaveAppearance = async () => {
    setSavingAppearance(true);
    setAppearanceError("");
    try {
      await persistAccent(accent);
      setAppearanceSaved(true);
      setTimeout(() => setAppearanceSaved(false), 1800);
    } catch (err) {
      setAppearanceError(err.response?.data?.detail || "Failed to save appearance settings.");
    } finally {
      setSavingAppearance(false);
    }
  };

  const handleProfileChange = (key, value) => {
    setProfile((p) => ({ ...p, [key]: value }));
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    setProfileError("");
    try {
      const res = await API.patch("/auth/profile", profile);
      updateUser?.(res.data.user);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 1800);
    } catch (err) {
      setProfileError(err.response?.data?.detail || "Failed to save profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    setPwError("");
    if (!pw.current_password || !pw.new_password || !pw.confirm_password) {
      setPwError("Please fill in all three password fields.");
      return;
    }
    if (pw.new_password !== pw.confirm_password) {
      setPwError("New passwords do not match.");
      return;
    }
    if (pw.new_password.length < 8) {
      setPwError("New password must be at least 8 characters.");
      return;
    }
    setSavingPw(true);
    try {
      await API.post("/auth/change-password", pw);
      setPwSaved(true);
      setPw({ current_password: "", new_password: "", confirm_password: "" });
      setTimeout(() => setPwSaved(false), 2200);
    } catch (err) {
      setPwError(err.response?.data?.detail || "Failed to change password.");
    } finally {
      setSavingPw(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await API.delete("/auth/delete-account");
      logout();
      navigate("/");
    } catch (err) {
      setDeleteError(err.response?.data?.detail || "Failed to delete account.");
      setDeleting(false);
    }
  };

  const saveButtonStyle = (saving, saved) => ({
    padding: "10px 20px", borderRadius: 10, border: "none", cursor: saving ? "not-allowed" : "pointer",
    background: saved ? "linear-gradient(135deg, #34d399, #16a34a)" : "var(--accent-gradient)",
    color: "white", fontSize: 13, fontWeight: 600, opacity: saving ? 0.7 : 1,
  });

  return (
    <div style={{ maxWidth: 640 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", fontFamily: "'Sora', sans-serif", marginBottom: 18 }}>
        Settings
      </h1>

      {/* Profile */}
      <Card title="Profile" style={{ marginBottom: 18 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 16 }}>
          {PROFILE_FIELDS.map((f) => (
            <div key={f.key} style={f.key === "name" ? { gridColumn: "1 / -1" } : undefined}>
              <label style={labelStyle()}>{f.label}</label>
              <input
                type="text"
                value={profile[f.key]}
                placeholder={f.placeholder}
                onChange={(e) => handleProfileChange(f.key, e.target.value)}
                style={fieldInputStyle()}
              />
            </div>
          ))}
        </div>
        <label style={labelStyle()}>Email</label>
        <input type="text" value={user?.email || ""} disabled style={{ ...fieldInputStyle(), opacity: 0.6, cursor: "not-allowed", marginBottom: 16 }} />

        {profileError && <p style={{ marginBottom: 10, fontSize: 12.5, color: "#f87171" }}>{profileError}</p>}
        <button onClick={handleSaveProfile} disabled={savingProfile} style={saveButtonStyle(savingProfile, profileSaved)}>
          {savingProfile ? "Saving…" : profileSaved ? "Saved!" : "Save Profile"}
        </button>
      </Card>

      {/* Appearance */}
      <Card title="Appearance" style={{ marginBottom: 18 }}>
        <div style={{ marginBottom: 18 }}>
          <label style={labelStyle()}>Theme</label>
          <div style={{ display: "flex", gap: 8 }}>
            {["dark", "light"].map((t) => (
              <button key={t} onClick={() => handleThemePick(t)} style={{
                padding: "8px 16px", borderRadius: 10,
                border: theme === t ? "1px solid var(--accent-active-border)" : "1px solid var(--border-strong)",
                background: theme === t ? "var(--accent-active-bg)" : "var(--bg-card)",
                color: theme === t ? "var(--accent-active-text)" : "var(--text-tertiary)", fontSize: 12.5, fontWeight: 600, cursor: "pointer", textTransform: "capitalize",
              }}>
                {t}
              </button>
            ))}
          </div>
          <p style={{ marginTop: 8, fontSize: 11.5, color: "var(--text-muted)" }}>
            Applies instantly across the app and follows your account to other devices once you're logged in there too.
          </p>
        </div>

        <div>
          <label style={labelStyle()}>Accent Color</label>
          <div style={{ display: "flex", gap: 10 }}>
            {ACCENT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => handleAccentPick(opt.value)}
                title={opt.label}
                style={{
                  width: 32, height: 32, borderRadius: "50%", cursor: "pointer",
                  background: opt.value,
                  border: accent === opt.value ? "3px solid white" : "2px solid transparent",
                  boxShadow: accent === opt.value ? "0 0 0 2px " + opt.value : "none",
                }}
              />
            ))}
          </div>
          <p style={{ marginTop: 8, fontSize: 11.5, color: "var(--text-muted)" }}>
            Also applies instantly — every highlighted button, active nav item, and gradient in the app follows this color.
          </p>
        </div>

        {appearanceError && <p style={{ marginTop: 14, fontSize: 12.5, color: "#f87171" }}>{appearanceError}</p>}
        <button onClick={handleSaveAppearance} disabled={savingAppearance} style={{ ...saveButtonStyle(savingAppearance, appearanceSaved), marginTop: 16 }}>
          {savingAppearance ? "Saving…" : appearanceSaved ? "Saved!" : "Save Accent Color"}
        </button>
      </Card>

      {/* Change Password */}
      <Card title="Change Password" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 16 }}>
          <div>
            <label style={labelStyle()}>Current Password</label>
            <input
              type="password"
              value={pw.current_password}
              onChange={(e) => setPw((p) => ({ ...p, current_password: e.target.value }))}
              style={fieldInputStyle()}
            />
          </div>
          <div>
            <label style={labelStyle()}>New Password</label>
            <input
              type="password"
              value={pw.new_password}
              onChange={(e) => setPw((p) => ({ ...p, new_password: e.target.value }))}
              style={fieldInputStyle()}
            />
          </div>
          <div>
            <label style={labelStyle()}>Confirm New Password</label>
            <input
              type="password"
              value={pw.confirm_password}
              onChange={(e) => setPw((p) => ({ ...p, confirm_password: e.target.value }))}
              style={fieldInputStyle()}
            />
          </div>
        </div>

        {pwError && <p style={{ marginBottom: 10, fontSize: 12.5, color: "#f87171" }}>{pwError}</p>}
        <button onClick={handleChangePassword} disabled={savingPw} style={saveButtonStyle(savingPw, pwSaved)}>
          {savingPw ? "Updating…" : pwSaved ? "Password Updated!" : "Update Password"}
        </button>
      </Card>

      {/* Notifications */}
      <Card title="Notifications" style={{ marginBottom: 18 }}>
        <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}>
          <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>Email me about new features and tips</span>
          <input type="checkbox" checked={notifications} onChange={(e) => setNotifications(e.target.checked)} style={{ accentColor: "var(--accent)", width: 18, height: 18 }} />
        </label>
        <p style={{ marginTop: 8, fontSize: 11, color: "var(--text-muted)" }}>
          This preference is UI-only right now — no notification emails are actually sent yet.
        </p>
      </Card>

      {/* Danger Zone */}
      <Card title="Danger Zone" style={{ borderColor: "rgba(248,113,113,0.25)" }}>
        <p style={{ margin: "0 0 14px", fontSize: 13, color: "var(--text-tertiary)" }}>
          Deleting your account permanently removes your login and all associated data. This cannot be undone.
        </p>
        {deleteError && <p style={{ marginBottom: 12, fontSize: 12.5, color: "#f87171" }}>{deleteError}</p>}
        {!confirmingDelete ? (
          <button onClick={() => setConfirmingDelete(true)} style={{ padding: "10px 18px", borderRadius: 10, border: "1px solid rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.08)", color: "#f87171", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
            Delete Account
          </button>
        ) : (
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, color: "#fca5a5" }}>Are you sure? This is permanent.</span>
            <button onClick={handleDelete} disabled={deleting} style={{ padding: "9px 16px", borderRadius: 9, border: "none", background: "#dc2626", color: "white", fontSize: 12.5, fontWeight: 600, cursor: deleting ? "not-allowed" : "pointer", opacity: deleting ? 0.7 : 1 }}>
              {deleting ? "Deleting…" : "Yes, delete my account"}
            </button>
            <button onClick={() => setConfirmingDelete(false)} style={{ padding: "9px 16px", borderRadius: 9, border: "1px solid var(--border-strong)", background: "var(--bg-card)", color: "var(--text-tertiary)", fontSize: 12.5, cursor: "pointer" }}>
              Cancel
            </button>
          </div>
        )}
      </Card>
    </div>
  );
}