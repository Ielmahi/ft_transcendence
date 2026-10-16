import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import i18n from "../../i18n";
import * as api from "../api/auth";
import { setAccessToken } from "../api/token";

/* Who is logged in, for the whole app. One provider near the root holds it;
   any component reads it with useAuth().

   Three states, not two: on start we don't know yet ("loading"). Treating
   that moment as "guest" would bounce a logged-in user to /login on every F5. */

type AuthState = { status: "loading" } | { status: "guest" } | { status: "user"; user: api.User };

type AuthContextValue = {
  status: AuthState["status"];
  user: api.User | null;
  login: (email: string, password: string) => Promise<api.User>;
  register: (account: api.NewAccount) => Promise<api.User>;
  logout: () => Promise<void>;
  /* After the server saved a change (Settings), puts it in the session so
     the header and every page show it at once. */
  updateUser: (changes: Partial<api.User>) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside <AuthProvider>");
  return auth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  /* A session starts: the app takes the language saved on the account, so a
     user who chose Arabic on their phone gets Arabic on their laptop too.
     Only here, not on every change of the user: switching the language later
     is the user's own click.
     The i18next instance itself, not useTranslation()'s: that one is a new
     object after every language change, which would re-run the start-up
     effect below and switch the language back. */
  const startSession = useCallback(async (user: api.User) => {
    setState({ status: "user", user });
    if (user.locale !== i18n.language) await i18n.changeLanguage(user.locale);
  }, []);

  /* On start: the refresh cookie (if any) gives a fresh access token, and
     /me says whose it is. No cookie, or an expired one: guest. The user is
     never read from localStorage — the server is the only source of truth. */
  useEffect(() => {
    let current = true;
    api
      .refresh()
      .then(({ accessToken }) => {
        setAccessToken(accessToken);
        return api.me(accessToken);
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
      /* Awaited, so the page's "Welcome" toast comes in the new language. */
      await startSession(user);
      return user;
    },
    [startSession],
  );

  /* The server creates the account without a session, so we log in right
     after: for the user it is one step. */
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
      /* Even if the server can't be reached, this tab forgets the user. */
      setAccessToken(null);
      setState({ status: "guest" });
    }
  }, []);

  const updateUser = useCallback((changes: Partial<api.User>) => {
    setState((current) => (current.status === "user" ? { ...current, user: { ...current.user, ...changes } } : current));
  }, []);

  /* useMemo: the object only changes when the state does, so components
     reading the context don't re-render for nothing. */
  const value = useMemo<AuthContextValue>(
    () => ({
      status: state.status,
      user: state.status === "user" ? state.user : null,
      login,
      register,
      logout,
      updateUser,
    }),
    [state, login, register, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
