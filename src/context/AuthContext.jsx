import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../api.js";

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  // Restore the session from the cookie on page load
  useEffect(() => {
    api
      .get("/api/auth/me")
      .then((d) => setUser(d.user))
      .catch(() => setUser(null))
      .finally(() => setReady(true));
  }, []);

  const login = useCallback(async (email, password) => {
    const d = await api.post("/api/auth/login", { email, password });
    setUser(d.user);
    return d.user;
  }, []);

  const register = useCallback(async (form) => {
    const d = await api.post("/api/auth/register", form);
    if (d.user) setUser(d.user); // dev mode: account is active right away
    return d;
  }, []);

  const resendVerification = useCallback((email) => api.post("/api/auth/resend-verification", { email }), []);

  const verifyEmail = useCallback(async (token) => {
    const d = await api.post("/api/auth/verify", { token });
    if (d.user) setUser(d.user);
    return d;
  }, []);

  const logout = useCallback(async () => {
    await api.post("/api/auth/logout");
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, ready, login, register, resendVerification, verifyEmail, logout, setUser }}>{children}</AuthContext.Provider>
  );
}
