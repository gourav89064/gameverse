import { useEffect, useState } from "react";
import { api, clearSession, getSavedUser, getToken, setSession } from "./account";
import {
  AvatarPicker,
  BOY_AVATARS,
  getAvatarByUrl,
  PlayerAvatar,
} from "./AvatarSystem.jsx";

export default function AccountPanel({ onClose, onUserChange }) {
  const [mode, setMode] = useState("login");
  const [user, setUser] = useState(getSavedUser());
  const [form, setForm] = useState({ username: "", email: "", password: "", confirm: "" });
  const [signupAvatar, setSignupAvatar] = useState(BOY_AVATARS[0].url);
  const [avatarTab, setAvatarTab] = useState("boy");
  const [pickingAvatar, setPickingAvatar] = useState(false);
  const [selectedProfileAvatar, setSelectedProfileAvatar] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(false);
  const [profileForm, setProfileForm] = useState({ username: "", bio: "", avatarUrl: "" });

  useEffect(() => {
    if (getToken()) {
      api("/api/auth/me")
        .then(({ user: fresh }) => {
          setUser(fresh);
          setProfileForm({
            username: fresh.username || "",
            bio: fresh.bio || "",
            avatarUrl: fresh.avatarUrl || "",
          });
          setSelectedProfileAvatar(fresh.avatarUrl || BOY_AVATARS[0].url);
          const preset = getAvatarByUrl(fresh.avatarUrl);
          if (preset) setAvatarTab(preset.gender);
          localStorage.setItem("gv_user", JSON.stringify(fresh));
          onUserChange(fresh);
        })
        .catch(() => {
          clearSession();
          setUser(null);
          onUserChange(null);
        });
    }
  }, []);

  function update(e) {
    setForm((v) => ({ ...v, [e.target.name]: e.target.value }));
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (mode === "register" && form.password !== form.confirm) {
      return setError("Passwords do not match.");
    }
    setBusy(true);
    try {
      const payload =
        mode === "register"
          ? {
              username: form.username.trim(),
              email: form.email.trim(),
              password: form.password,
              avatarUrl: signupAvatar,
            }
          : { email: form.email.trim(), password: form.password };

      const result = await api(`/api/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      let finalUser = result.user;
      setSession(result.token, finalUser);

      // Guarantee chosen signup avatar is saved to MongoDB even if /register ignores avatarUrl
      if (mode === "register" && signupAvatar && finalUser.avatarUrl !== signupAvatar) {
        try {
          const patched = await api("/api/auth/me", {
            method: "PATCH",
            body: JSON.stringify({ avatarUrl: signupAvatar }),
          });
          finalUser = patched.user;
          setSession(result.token, finalUser);
        } catch {
          // Keep session active even if optional patch fails
        }
      }

      setUser(finalUser);
      setProfileForm({
        username: finalUser.username || "",
        bio: finalUser.bio || "",
        avatarUrl: finalUser.avatarUrl || "",
      });
      setSelectedProfileAvatar(finalUser.avatarUrl || BOY_AVATARS[0].url);
      onUserChange(finalUser);
      setNotice(mode === "register" ? "Account created with your avatar!" : "Welcome back!");
      setForm({ username: "", email: "", password: "", confirm: "" });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function refreshProfile() {
    setBusy(true);
    setError("");
    try {
      const data = await api("/api/auth/me");
      setUser(data.user);
      onUserChange(data.user);
      localStorage.setItem("gv_user", JSON.stringify(data.user));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function dailyReward() {
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const data = await api("/api/player/daily", { method: "POST" });
      setUser(data.user);
      onUserChange(data.user);
      localStorage.setItem("gv_user", JSON.stringify(data.user));
      setNotice(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveChosenAvatar() {
    if (!selectedProfileAvatar || busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const data = await api("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ avatarUrl: selectedProfileAvatar }),
      });
      setUser(data.user);
      setProfileForm((v) => ({ ...v, avatarUrl: data.user.avatarUrl || "" }));
      onUserChange(data.user);
      localStorage.setItem("gv_user", JSON.stringify(data.user));
      setPickingAvatar(false);
      setNotice("Avatar updated successfully!");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const data = await api("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify(profileForm),
      });
      setUser(data.user);
      onUserChange(data.user);
      localStorage.setItem("gv_user", JSON.stringify(data.user));
      setEditing(false);
      setNotice("Profile updated successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    clearSession();
    setUser(null);
    onUserChange(null);
    setMode("login");
    setNotice("You have logged out.");
  }

  const activeSignupPreset = getAvatarByUrl(signupAvatar);
  const activeProfilePreset = getAvatarByUrl(selectedProfileAvatar || user?.avatarUrl);

  return (
    <div
      className="account-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section className={`account-modal ${mode === "register" || pickingAvatar ? "modal-wide" : ""}`}>
        <button className="account-close" onClick={onClose} aria-label="Close">
          ×
        </button>
        <div className="account-brand">
          GAME<span>VERSE</span>
          <i />
        </div>

        {user ? (
          <>
            <div className="account-avatar avatar-clickable" onClick={() => {
              setSelectedProfileAvatar(user.avatarUrl || BOY_AVATARS[0].url);
              const preset = getAvatarByUrl(user.avatarUrl);
              if (preset) setAvatarTab(preset.gender);
              setPickingAvatar((v) => !v);
              setEditing(false);
            }}>
              <PlayerAvatar avatarUrl={user.avatarUrl} username={user.username} size={82} />
              <span className="avatar-edit-pill">🎨</span>
            </div>

            <h2 className="account-heading">Welcome, {user.username}!</h2>
            <p className="account-subtitle">
              {getAvatarByUrl(user.avatarUrl)?.name || "Your player dashboard"}
            </p>

            {/* Avatar Chooser Panel inside Profile */}
            {pickingAvatar ? (
              <div className="avatar-panel-box">
                <div className="avatar-preview-strip">
                  <PlayerAvatar avatarUrl={selectedProfileAvatar} username={user.username} size={54} />
                  <div>
                    <span className="eyebrow">SELECTED AVATAR</span>
                    <h4>{activeProfilePreset?.name || "Custom Avatar"}</h4>
                  </div>
                </div>

                <AvatarPicker
                  selectedUrl={selectedProfileAvatar}
                  onSelect={setSelectedProfileAvatar}
                  tab={avatarTab}
                  onTabChange={setAvatarTab}
                />

                <div className="avatar-picker-actions">
                  <button
                    type="button"
                    className="account-submit"
                    disabled={busy}
                    onClick={saveChosenAvatar}
                  >
                    {busy ? "Saving..." : "Save Avatar ✓"}
                  </button>
                  <button
                    type="button"
                    className="account-secondary"
                    onClick={() => setPickingAvatar(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="account-stats">
                  <div><b>{user.xp || 0}</b><span>Total XP</span></div>
                  <div><b>{user.level || 1}</b><span>Level</span></div>
                  <div><b>{user.gamesPlayed || 0}</b><span>Games played</span></div>
                  <div><b>{user.gamesWon || 0}</b><span>Wins</span></div>
                </div>

                <div className="account-progress">
                  <div>
                    <span>Level progress</span>
                    <b>{(user.xp || 0) % 100}/100 XP</b>
                  </div>
                  <span className="account-progress-track">
                    <i style={{ width: `${(user.xp || 0) % 100}%` }} />
                  </span>
                </div>

                <div className="profile-quick-buttons">
                  <button
                    type="button"
                    className="account-secondary"
                    onClick={() => {
                      setSelectedProfileAvatar(user.avatarUrl || BOY_AVATARS[0].url);
                      const preset = getAvatarByUrl(user.avatarUrl);
                      if (preset) setAvatarTab(preset.gender);
                      setPickingAvatar(true);
                      setEditing(false);
                    }}
                  >
                    🎨 Choose Avatar (25)
                  </button>
                  <button
                    type="button"
                    className="account-secondary"
                    onClick={() => setEditing((v) => !v)}
                  >
                    ✏️ Edit Profile
                  </button>
                </div>

                {editing && (
                  <form className="account-form profile-edit-form" onSubmit={saveProfile}>
                    <label>
                      Username
                      <input
                        value={profileForm.username}
                        onChange={(e) => setProfileForm((v) => ({ ...v, username: e.target.value }))}
                        required
                        minLength="3"
                        maxLength="20"
                      />
                    </label>
                    <label>
                      Bio
                      <input
                        value={profileForm.bio}
                        onChange={(e) => setProfileForm((v) => ({ ...v, bio: e.target.value }))}
                        maxLength="160"
                        placeholder="A little about you"
                      />
                    </label>
                    <label>
                      Custom Avatar URL (optional)
                      <input
                        value={profileForm.avatarUrl}
                        onChange={(e) => setProfileForm((v) => ({ ...v, avatarUrl: e.target.value }))}
                        placeholder="https://..."
                      />
                    </label>
                    <button className="account-submit" disabled={busy}>
                      {busy ? "Saving..." : "Save profile"}
                    </button>
                    <button type="button" className="account-secondary" onClick={() => setEditing(false)}>
                      Cancel
                    </button>
                  </form>
                )}

                <div className="account-history">
                  <h3>Recent games</h3>
                  {user.gameHistory?.length ? (
                    user.gameHistory.slice(0, 5).map((item, i) => (
                      <div key={`${item.gameName}-${i}`}>
                        <span>{item.gameName} ({item.result})</span>
                        <b>+{item.xpEarned} XP</b>
                      </div>
                    ))
                  ) : (
                    <p>No games recorded yet. Start playing!</p>
                  )}
                </div>

                <div className="account-achievements">
                  <h3>Achievements</h3>
                  {user.achievements?.length ? (
                    user.achievements.map((a) => <span key={a}>🏅 {a}</span>)
                  ) : (
                    <p>Play games to unlock achievements.</p>
                  )}
                </div>

                <div className="account-actions">
                  <button onClick={dailyReward} className="account-submit" disabled={busy}>
                    {busy ? "Please wait..." : "Claim daily reward (+20 XP)"}
                  </button>
                  <button onClick={refreshProfile} className="account-secondary" disabled={busy}>
                    Refresh stats
                  </button>
                  <button onClick={logout} className="account-secondary">
                    Log out
                  </button>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <h2 className="account-heading">
              {mode === "login" ? "Welcome back" : "Create your account"}
            </h2>
            <p className="account-subtitle">
              {mode === "login"
                ? "Log in to continue your GameVerse journey."
                : "Apna avatar choose karo aur GameVerse arena join karo."}
            </p>

            <div className="account-switch">
              <button
                className={mode === "login" ? "selected" : ""}
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
              >
                Login
              </button>
              <button
                className={mode === "register" ? "selected" : ""}
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
              >
                Sign up
              </button>
            </div>

            <form onSubmit={submit} className="account-form">
              {mode === "register" && (
                <>
                  {/* New Player Avatar Selector */}
                  <div className="avatar-panel-box signup-avatar-box">
                    <div className="avatar-preview-strip">
                      <PlayerAvatar avatarUrl={signupAvatar} username={form.username || "P"} size={52} />
                      <div>
                        <span className="eyebrow">CHOOSE YOUR AVATAR</span>
                        <h4>{activeSignupPreset?.name || "Cyber Ace"}</h4>
                      </div>
                    </div>

                    <AvatarPicker
                      selectedUrl={signupAvatar}
                      onSelect={setSignupAvatar}
                      tab={avatarTab}
                      onTabChange={setAvatarTab}
                    />
                  </div>

                  <label>
                    Username
                    <input
                      name="username"
                      value={form.username}
                      onChange={update}
                      minLength="3"
                      maxLength="20"
                      pattern="[A-Za-z0-9_]+"
                      placeholder="Choose a username"
                      required
                    />
                  </label>
                </>
              )}

              <label>
                Email
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={update}
                  placeholder="you@example.com"
                  required
                />
              </label>

              <label>
                Password
                <input
                  type="password"
                  name="password"
                  value={form.password}
                  onChange={update}
                  minLength="8"
                  placeholder="At least 8 characters"
                  required
                />
              </label>

              {mode === "register" && (
                <label>
                  Confirm password
                  <input
                    type="password"
                    name="confirm"
                    value={form.confirm}
                    onChange={update}
                    minLength="8"
                    placeholder="Enter password again"
                    required
                  />
                </label>
              )}

              <button className="account-submit" disabled={busy}>
                {busy ? "Please wait…" : mode === "login" ? "Login →" : "Create account →"}
              </button>
            </form>

            <p className="account-security">🔒 Passwords are securely hashed on the server.</p>
          </>
        )}

        {error && <p className="account-error">{error}</p>}
        {notice && <p className="account-notice">{notice}</p>}
      </section>
    </div>
  );
}