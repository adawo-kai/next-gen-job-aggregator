"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Logo } from "@/components/nav";
import { buttonClass, Card } from "@/components/ui/primitives";
import { TwoFactorStep } from "./auth-form";

type State = { kind: "loading" } | { kind: "done" } | { kind: "two-factor"; challenge: string } | { kind: "already" } | { kind: "invalid"; text: string };

/** Opens the activation link from the sign-up e-mail: confirms the address and signs the user in. */
export function VerifyEmail() {
  const params = useSearchParams();
  const router = useRouter();
  const { settle, completeTwoFactor } = useAuth();
  const token = params.get("token") ?? "";
  const [state, setState] = useState<State>(token.length < 20 ? { kind: "invalid", text: "Ссылка неполная — откройте её из письма целиком." } : { kind: "loading" });
  const started = useRef(false);

  useEffect(() => {
    // React strict mode runs effects twice; the token is single-use
    if (started.current || token.length < 20) return;
    started.current = true;
    (async () => {
      try {
        const outcome = await settle(await api.verifyEmail(token));
        if (outcome.kind === "two-factor") return setState({ kind: "two-factor", challenge: outcome.challenge });
        setState({ kind: "done" });
        toast.success("Почта подтверждена", { description: "Аккаунт активирован" });
        setTimeout(() => router.push("/profile?welcome=1"), 1400);
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) setState({ kind: "already" });
        else
          setState({
            kind: "invalid",
            text: err instanceof ApiError && err.status ? err.detail : "Не удалось связаться с сервером. Обновите страницу.",
          });
      }
    })();
  }, [token, settle, router]);

  return (
    <div className="relative flex min-h-[calc(100dvh-14rem)] items-center justify-center py-10">
      <div className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/15 blur-[110px]" />
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <Card className="p-6 text-center shadow-2xl shadow-black/20">
          {state.kind === "loading" && (
            <div className="py-6" aria-live="polite">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
              <p className="mt-3 text-[14px] text-muted-foreground">Подтверждаем почту…</p>
            </div>
          )}
          {state.kind === "done" && (
            <>
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
              <h1 className="mt-3 text-xl font-semibold tracking-tight">Почта подтверждена</h1>
              <p className="mt-1.5 text-[13.5px] text-muted-foreground">Аккаунт активирован, вы вошли. Открываем профиль…</p>
            </>
          )}
          {state.kind === "two-factor" && (
            <div className="text-left">
              <TwoFactorStep
                onSubmit={async (code) => {
                  await completeTwoFactor(state.challenge, code);
                  router.push("/");
                }}
              />
            </div>
          )}
          {state.kind === "already" && (
            <>
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
              <h1 className="mt-3 text-xl font-semibold tracking-tight">Почта уже подтверждена</h1>
              <p className="mt-1.5 text-[13.5px] text-muted-foreground">Просто войдите в аккаунт.</p>
              <Link href="/login" className={buttonClass({ size: "lg", className: "mt-5 w-full" })}>
                Войти
              </Link>
            </>
          )}
          {state.kind === "invalid" && (
            <>
              <AlertCircle className="mx-auto h-8 w-8 text-amber-500" />
              <h1 className="mt-3 text-xl font-semibold tracking-tight">Ссылка недействительна</h1>
              <p className="mt-1.5 text-[13.5px] text-muted-foreground">{state.text}</p>
              <p className="mt-3 text-[13px] text-muted-foreground">Попробуйте войти — на экране входа можно отправить письмо ещё раз.</p>
              <Link href="/login" className={buttonClass({ size: "lg", className: "mt-5 w-full" })}>
                Ко входу
              </Link>
            </>
          )}
        </Card>
      </motion.div>
    </div>
  );
}
