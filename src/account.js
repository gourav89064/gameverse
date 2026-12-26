const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");

export function getToken() {
  return localStorage.getItem("gv_token");
}

export function setSession(token, user) {
  localStorage.setItem("gv_token", token);
  localStorage.setItem("gv_user", JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem("gv_token");
  localStorage.removeItem("gv_user");
}

export function getSavedUser() {
  try {
    return JSON.parse(localStorage.getItem("gv_user") || "null");
  } catch {
    return null;
  }
}

export async function api(path, options = {}) {
  const token = getToken();
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Request failed. Please try again.");
  }
  return data;
}