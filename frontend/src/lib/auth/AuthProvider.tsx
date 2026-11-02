import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import i18n from "../../i18n";
import * as api from "../api/auth";
import { getMyProvider, type MyProviderProfile } from "../api/providers";
import { setAccessToken } from "../api/token";

type AuthState =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "user"; user: api.User; providerProfile: MyProviderProfile | null };

type AuthContextValue = {
  status: AuthState["status"];
  user: api.User | null;
  login: (email: string, password: string) => Promise<api.User>;
  register: (account: api.NewAccount) => Promise<api.User>;
  logout: () => Promise<void>;
  updateUser: (changes: Partial<api.User>) => void;
  providerProfile: MyProviderProfile | null;
  setProviderProfile: (profile: MyProviderProfile) => void;
  needsOnboarding: boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside <AuthProvider>");
  return auth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  const startSession = useCallback(async (user: api.User) => {
    const providerProfile = user.role === "provider" ? await loadProviderProfile() : null;
    setState({ status: "user", user, providerProfile });
    if (user.locale !== i18n.language) await i18n.changeLanguage(user.locale);
  }, []);

  useEffect(() => {
    let current = true;
    api
      .refresh()
      .then(({ accessToken }) => {
        setAccessToken(accessToken);
        return api.me();
      })
      .then(
        ({ user }) => current && void startSession(user),
        () => current && setState({ status: "guest" }),
      );
    return () => {
      current = false;
    };
  }, [startSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { accessToken, user } = await api.login(email, password);
      setAccessToken(accessToken);
      await startSession(user);
      return user;
    },
    [startSession],
  );

  const register = useCallback(
    async (account: api.NewAccount) => {
      await api.register(account);
      return login(account.email, account.password);
    },
    [login],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setAccessToken(null);
      setState({ status: "guest" });
    }
  }, []);

  const updateUser = useCallback((changes: Partial<api.User>) => {
    setState((current) => (current.status === "user" ? { ...current, user: { ...current.user, ...changes } } : current));
  }, []);

  const setProviderProfile = useCallback((providerProfile: MyProviderProfile) => {
    setState((current) => (current.status === "user" ? { ...current, providerProfile } : current));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: state.status,
      user: state.status === "user" ? state.user : null,
      login,
      register,
      logout,
      updateUser,
      providerProfile: state.status === "user" ? state.providerProfile : null,
      setProviderProfile,
      needsOnboarding: state.status === "user" && state.user.role === "provider" && !state.providerProfile,
    }),
    [state, login, register, logout, updateUser, setProviderProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

async function loadProviderProfile(): Promise<MyProviderProfile | null> {
  try {
    return (await getMyProvider()).providerProfile;
  } catch {
    return null;
  }
}
