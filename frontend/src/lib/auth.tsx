"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import { api, mockMode, tokens } from "./api";
import { track } from "./analytics";
import type { AuthResult, Tokens } from "./types";

/** What a password step ended with: signed in, or one more step is needed. */
export type SignInOutcome = { kind: "ok" } | { kind: "verify-email"; email: string } | { kind: "two-factor"; challenge: string };

export const isTokens = (r: AuthResult): r is Tokens => "access_token" in r;

function getAccess() {
  return tokens.access;
}
function getServerAccess() {
  return null;
}

export function useAccessToken() {
  return useSyncExternalStore(tokens.subscribe, getAccess, getServerAccess);
}

/** Revokes the current session on the server (best effort: never blocks signing out locally). */
export async function revokeCurrentSession() {
  const rt = tokens.refresh;
  if (!rt || rt.startsWith("mock")) return;
  try {
    await api.logout(rt);
  } catch {}
}

export function useAuth() {
  const access = useAccessToken();
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ["me", access], queryFn: api.me, enabled: !!access, retry: false, staleTime: 60_000 });

  /** Applies any auth response: stores tokens, or tells the caller which step comes next. */
  const settle = useCallback(
    async (r: AuthResult): Promise<SignInOutcome> => {
      if ("verification_required" in r) return { kind: "verify-email", email: r.email };
      if ("two_factor_required" in r) return { kind: "two-factor", challenge: r.challenge_token };
      tokens.set(r);
      await qc.invalidateQueries();
      return { kind: "ok" };
    },
    [qc],
  );

  const login = useCallback(
    async (email: string, password: string, mode: "login" | "register" = "login"): Promise<SignInOutcome> => {
      const r = mode === "login" ? await api.login(email, password) : await api.register(email, password);
      if (mode === "register") track("signup");
      return settle(r);
    },
    [settle],
  );

  /** Second sign-in step: a code from the authenticator app (or a backup code). */
  const completeTwoFactor = useCallback(
    async (challenge: string, code: string) => {
      await settle(await api.twoFactorVerify(challenge, code));
    },
    [settle],
  );

  /** Sign in with tokens obtained elsewhere (password reset, password change). */
  const adoptTokens = useCallback(
    async (t: Parameters<typeof tokens.set>[0]) => {
      tokens.set(t);
      await qc.invalidateQueries();
    },
    [qc],
  );

  const logout = useCallback(async () => {
    await revokeCurrentSession();
    tokens.clear();
    qc.clear();
  }, [qc]);

  /** Local sign-out only: for when the server already revoked everything (logout-all, account deletion). */
  const forget = useCallback(() => {
    tokens.clear();
    qc.clear();
  }, [qc]);

  return { isAuthed: !!access, user: me.data ?? null, loading: !!access && me.isLoading, login, settle, completeTwoFactor, logout, forget, adoptTokens };
}

function getMock() {
  return mockMode.active;
}
function getServerMock() {
  return false;
}
export function useMockMode() {
  return useSyncExternalStore(mockMode.subscribe, getMock, getServerMock);
}
