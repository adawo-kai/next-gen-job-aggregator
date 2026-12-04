"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail, MailCheck, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Logo } from "@/components/nav";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { MIN_PASSWORD, passwordError, passwordStrength } from "@/lib/password";

/** Strength bars + a one-line hint under a new-password field. */
export function PasswordStrength({ password, id }: { password: string; id?: string }) {
  const st = passwordStrength(password);
  return (
    <div className="pt-1">
      <div className="flex gap-1" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn(
              "h-1 flex-1 rounded-full transition-colors duration-300",
              i < st.score ? (st.score >= 3 ? "bg-emerald-400" : st.score === 2 ? "bg-amber-400" : "bg-rose-400") : "bg-border-strong",
            )}
          />
        ))}
      </div>
      <p id={id} aria-live="polite" className="mt-1.5 min-h-[18px] text-[12px] text-muted-foreground">
        {st.label || `Минимум ${MIN_PASSWORD} символов, не «12345678» и не «qwerty»`}
      </p>
    </div>
  );
}

export function PasswordInput({ id, value, onChange, placeholder, autoComplete }: { id: string; value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
      <Input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="h-10 pl-9 pr-10"
        required
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-0.5 top-1/2 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
        aria-label={show ? "Скрыть пароль" : "Показать пароль"}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const params = useSearchParams();
  const { login, completeTwoFactor } = useAuth();
  // "check-email": sign-up done, waiting for the activation link; "two-factor": password ok, code needed
  const [stage, setStage] = useState<"form" | "check-email" | "two-factor">("form");
  const [challenge, setChallenge] = useState("");
  const [notVerified, setNotVerified] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const isRegister = mode === "register";
  const next = params.get("next") || "/";
  const nextQs = params.get("next") ? `?next=${encodeURIComponent(params.get("next")!)}` : "";

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isRegister) {
      const pwErr = passwordError(password);
      if (pwErr) return setError(pwErr);
      if (password !== confirm) return setError("Пароли не совпадают");
    }
    setNotVerified(false);
    setLoading(true);
    try {
      const outcome = await login(email.trim(), password, mode);
      if (outcome.kind === "verify-email") return setStage("check-email");
      if (outcome.kind === "two-factor") {
        setChallenge(outcome.challenge);
        return setStage("two-factor");
      }
      finish();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 403) setNotVerified(true);
        setError(err.status === 401 ? "Неверный email или пароль" : err.status === 409 ? "Такой email уже зарегистрирован" : err.detail);
      } else setError("Не удалось связаться с сервером");
    } finally {
      setLoading(false);
    }
  };

  const finish = () => {
    toast.success(isRegister ? "Аккаунт создан" : "С возвращением!", {
      description: isRegister ? "Три шага — и лента подстроится под вас" : email.trim(),
    });
    // new accounts land on the onboarding checklist in the profile
    router.push(isRegister ? "/profile?welcome=1" : next.startsWith("/") ? next : "/");
  };

  const resend = async () => {
    try {
      await api.resendVerification(email.trim());
      toast.success("Письмо отправлено", { description: "Проверьте входящие и папку «Спам»" });
    } catch (err) {
      toast.error(err instanceof ApiError && err.status ? err.detail : "Не удалось отправить письмо");
    }
  };

  if (stage === "check-email")
    return (
      <AuthShell>
        <div className="text-center">
          <div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-xl bg-muted ring-1 ring-inset ring-border">
            <MailCheck className="h-5 w-5 text-emerald-500" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">Подтвердите почту</h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
            Мы отправили письмо на <span className="font-medium text-foreground">{email.trim()}</span>. Откройте ссылку из него — аккаунт активируется, и вы сразу войдёте.
          </p>
        </div>
        <ul className="mt-5 space-y-1.5 text-[13px] text-muted-foreground">
          <li>• Ссылка действует 24 часа.</li>
          <li>• Не пришло? Проверьте «Спам» или отправьте ещё раз.</li>
        </ul>
        <Button variant="secondary" className="mt-5 h-11 w-full" onClick={resend}>
          Отправить письмо ещё раз
        </Button>
      </AuthShell>
    );

  if (stage === "two-factor")
    return (
      <AuthShell>
        <TwoFactorStep
          onSubmit={async (code) => {
            await completeTwoFactor(challenge, code);
            finish();
          }}
          onBack={() => {
            setStage("form");
            setPassword("");
          }}
        />
      </AuthShell>
    );

  return (
    <div className="relative flex min-h-[calc(100dvh-10rem)] items-center justify-center py-10">
      <div className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-[110px]" />
      <div className="pointer-events-none absolute left-[58%] top-[40%] -z-10 h-[260px] w-[260px] rounded-full bg-cyan-400/10 blur-[90px]" />
      <motion.div initial={{ opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <Card className="p-6 shadow-2xl shadow-black/20 backdrop-blur">
          <div className="mb-6 text-center">
            <h1 className="text-xl font-semibold tracking-tight">{isRegister ? "Создать аккаунт" : "Вход в JobRadar"}</h1>
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              {isRegister ? "Совпадение с резюме, трекер откликов и уведомления в Telegram" : "Продолжите поиск с того места, где остановились"}
            </p>
          </div>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
                <Input id="email" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-10 pl-9" />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Пароль</Label>
                {!isRegister && (
                  <Link href="/forgot-password" className="-my-2 inline-flex min-h-10 items-center text-[12.5px] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline">
                    Забыли пароль?
                  </Link>
                )}
              </div>
              <PasswordInput id="password" value={password} onChange={setPassword} placeholder={isRegister ? `Минимум ${MIN_PASSWORD} символов` : "••••••••"} autoComplete={isRegister ? "new-password" : "current-password"} />
              {isRegister && <PasswordStrength password={password} />}
            </div>
            {isRegister && (
              <div className="space-y-1.5">
                <Label htmlFor="confirm">Повторите пароль</Label>
                <PasswordInput id="confirm" value={confirm} onChange={setConfirm} placeholder="••••••••" autoComplete="new-password" />
              </div>
            )}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex items-start gap-2 rounded-lg bg-rose-500/10 px-3 py-2 text-[13px] text-rose-600 ring-1 ring-inset ring-rose-500/25 dark:text-rose-300">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {error}
                      {notVerified && (
                        <button type="button" onClick={resend} className="mt-1 block cursor-pointer font-medium underline underline-offset-2">
                          Отправить письмо ещё раз
                        </button>
                      )}
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <Button type="submit" size="lg" loading={loading} className="w-full">
              {isRegister ? "Зарегистрироваться" : "Войти"}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </Button>
            {isRegister && (
              <p className="text-center text-[12px] leading-relaxed text-muted-foreground">
                Регистрируясь, вы принимаете{" "}
                <Link href="/terms" target="_blank" className="text-foreground underline underline-offset-2">
                  Соглашение
                </Link>{" "}
                и{" "}
                <Link href="/privacy" target="_blank" className="text-foreground underline underline-offset-2">
                  Политику
                </Link>
                .
              </p>
            )}
          </form>
        </Card>
        <p className="mt-5 text-center text-[13px] text-muted-foreground">
          {isRegister ? "Уже есть аккаунт? " : "Нет аккаунта? "}
          <Link href={(isRegister ? "/login" : "/register") + nextQs} className="font-medium text-foreground underline-offset-4 hover:underline">
            {isRegister ? "Войти" : "Зарегистрироваться"}
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-[calc(100dvh-10rem)] items-center justify-center py-10">
      <div className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-[110px]" />
      <motion.div initial={{ opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <Card className="p-6 shadow-2xl shadow-black/20 backdrop-blur">{children}</Card>
      </motion.div>
    </div>
  );
}

/** Second sign-in step: a 6-digit code from the authenticator app, or a backup code. */
export function TwoFactorStep({ onSubmit, onBack }: { onSubmit: (code: string) => Promise<void>; onBack?: () => void }) {
  const [code, setCode] = useState("");
  const [backup, setBackup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await onSubmit(code.trim());
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError("Время на ввод кода вышло — войдите заново");
      } else setError(err instanceof ApiError && err.status ? err.detail : "Не удалось связаться с сервером");
      setCode("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="text-center">
        <div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-xl bg-muted ring-1 ring-inset ring-border">
          <ShieldCheck className="h-5 w-5 text-primary" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight">Двухфакторная проверка</h1>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
          {backup ? "Введите один из резервных кодов, которые вы сохранили при включении 2FA." : "Введите 6-значный код из приложения-аутентификатора."}
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="otp">{backup ? "Резервный код" : "Код"}</Label>
        <Input
          id="otp"
          autoFocus
          required
          autoComplete="one-time-code"
          inputMode={backup ? "text" : "numeric"}
          placeholder={backup ? "xxxx-xxxx" : "123456"}
          maxLength={backup ? 9 : 6}
          value={code}
          onChange={(e) => setCode(backup ? e.target.value : e.target.value.replace(/\D/g, ""))}
          className="h-11 text-center font-mono text-lg tracking-[0.3em]"
        />
      </div>
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg bg-rose-500/10 px-3 py-2 text-[13px] text-rose-600 ring-1 ring-inset ring-rose-500/25 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      <Button type="submit" size="lg" loading={loading} disabled={backup ? code.trim().length < 8 : code.length !== 6} className="w-full">
        Подтвердить
      </Button>
      <div className="flex items-center justify-between text-[12.5px]">
        {onBack ? (
          <button type="button" onClick={onBack} className="inline-flex min-h-10 cursor-pointer items-center gap-1 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> Назад
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => {
            setBackup(!backup);
            setCode("");
            setError(null);
          }}
          className="min-h-10 cursor-pointer text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          {backup ? "Ввести код из приложения" : "Нет доступа к телефону?"}
        </button>
      </div>
    </form>
  );
}
