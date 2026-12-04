"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Download, KeyRound, ShieldCheck, ShieldOff, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { TwoFactorSetup } from "@/lib/types";
import { Badge, Button, Card, CardHeader, Input, Label } from "@/components/ui/primitives";
import { PasswordInput } from "@/components/auth/auth-form";

const errText = (e: unknown) => (e instanceof ApiError && e.status ? e.detail : "Не удалось связаться с сервером");

function CodeInput({ id, value, onChange, allowBackup }: { id: string; value: string; onChange: (v: string) => void; allowBackup?: boolean }) {
  return (
    <Input
      id={id}
      required
      autoComplete="one-time-code"
      inputMode={allowBackup ? "text" : "numeric"}
      maxLength={allowBackup ? 9 : 6}
      placeholder={allowBackup ? "123456 или xxxx-xxxx" : "123456"}
      value={value}
      onChange={(e) => onChange(allowBackup ? e.target.value : e.target.value.replace(/\D/g, ""))}
      className="h-10 font-mono tracking-widest"
    />
  );
}

/** Shown once after enabling 2FA or regenerating: the user must save them now. */
function BackupCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const text = codes.join("\n");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Коды скопированы");
    } catch {
      toast.error("Не удалось скопировать — выделите коды вручную");
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([`JobRadar — резервные коды 2FA\nКаждый код работает один раз.\n\n${text}\n`], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "jobradar-backup-codes.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  return (
    <div className="space-y-3">
      <p className="text-[13px] text-muted-foreground">
        Сохраните резервные коды. Если потеряете телефон, войти можно будет только с ними. Каждый код работает один раз, и больше мы их не покажем.
      </p>
      <ul className="grid grid-cols-2 gap-1.5 rounded-lg bg-muted p-3 font-mono text-[13.5px]">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={copy}>
          <Copy className="h-4 w-4" /> Скопировать
        </Button>
        <Button variant="secondary" onClick={download}>
          <Download className="h-4 w-4" /> Скачать .txt
        </Button>
        <Button onClick={onDone}>Я сохранил коды</Button>
      </div>
    </div>
  );
}

export function TwoFactorCard() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const status = useQuery({ queryKey: ["2fa-status"], queryFn: api.twoFactorStatus, enabled: !!user?.email });
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [mode, setMode] = useState<"idle" | "disable" | "regen">("idle");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["2fa-status"] });
    qc.invalidateQueries({ queryKey: ["me"] });
  };
  const reset = () => {
    setCode("");
    setPassword("");
    setError(null);
  };

  const start = useMutation({
    mutationFn: api.twoFactorSetup,
    onSuccess: (s) => {
      reset();
      setSetup(s);
    },
    onError: (e) => toast.error("Не удалось начать настройку", { description: errText(e) }),
  });
  const enable = useMutation({
    mutationFn: () => api.twoFactorEnable(code),
    onSuccess: (r) => {
      setSetup(null);
      setCodes(r.backup_codes);
      reset();
      refresh();
      toast.success("2FA включена", { description: "Теперь при входе понадобится код из приложения" });
    },
    onError: (e) => setError(errText(e)),
  });
  const disable = useMutation({
    mutationFn: () => api.twoFactorDisable(password, code),
    onSuccess: () => {
      setMode("idle");
      reset();
      refresh();
      toast.success("2FA отключена");
    },
    onError: (e) => setError(errText(e)),
  });
  const regen = useMutation({
    mutationFn: () => api.twoFactorBackupCodes(code),
    onSuccess: (r) => {
      setMode("idle");
      setCodes(r.backup_codes);
      reset();
      refresh();
    },
    onError: (e) => setError(errText(e)),
  });

  // Telegram accounts sign in through Telegram itself and have no password
  if (!user?.email) return null;
  const enabled = status.data?.enabled ?? user.two_factor_enabled ?? false;

  const copySecret = async () => {
    if (!setup) return;
    try {
      await navigator.clipboard.writeText(setup.secret);
      toast.success("Ключ скопирован");
    } catch {}
  };

  return (
    <Card>
      <CardHeader
        icon={<Smartphone className="h-4 w-4" />}
        title="Двухфакторная защита"
        description="Код из Google Authenticator, Aegis или 1Password при каждом входе"
        action={enabled ? <Badge tone="success">Включена</Badge> : <Badge tone="outline">Выключена</Badge>}
      />
      <div className="space-y-4 px-5 pb-5 pt-4">
        <AnimatePresence mode="wait" initial={false}>
          {codes ? (
            <motion.div key="codes" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <BackupCodes codes={codes} onDone={() => setCodes(null)} />
            </motion.div>
          ) : setup ? (
            <motion.form
              key="setup"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                setError(null);
                enable.mutate();
              }}
            >
              <ol className="space-y-1 text-[13px] text-muted-foreground">
                <li>1. Отсканируйте QR-код приложением-аутентификатором.</li>
                <li>2. Введите 6-значный код, который оно покажет.</li>
              </ol>
              <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                {/* eslint-disable-next-line @next/next/no-img-element -- inline data: URI from our API */}
                <img src={setup.qr} alt="QR-код для приложения-аутентификатора" width={168} height={168} className="rounded-lg bg-white p-1 ring-1 ring-border" />
                <div className="min-w-0 flex-1 space-y-1.5 text-[12.5px] text-muted-foreground">
                  <p>Не получается отсканировать? Введите ключ вручную:</p>
                  <button type="button" onClick={copySecret} className="flex w-full cursor-pointer items-center gap-2 break-all rounded-md bg-muted px-2 py-1.5 text-left font-mono text-[12.5px] text-foreground">
                    <span className="flex-1">{setup.secret}</span>
                    <Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tfa-enable">Код из приложения</Label>
                <CodeInput id="tfa-enable" value={code} onChange={setCode} />
              </div>
              {error && (
                <p role="alert" className="text-[13px] text-rose-500">
                  {error}
                </p>
              )}
              <div className="flex gap-2">
                <Button type="submit" loading={enable.isPending} disabled={code.length !== 6}>
                  Включить 2FA
                </Button>
                <Button type="button" variant="ghost" onClick={() => setSetup(null)}>
                  Отмена
                </Button>
              </div>
            </motion.form>
          ) : enabled && mode !== "idle" ? (
            <motion.form
              key={mode}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                setError(null);
                (mode === "disable" ? disable : regen).mutate();
              }}
            >
              {mode === "disable" && (
                <div className="space-y-1.5">
                  <Label htmlFor="tfa-pass">Пароль</Label>
                  <PasswordInput id="tfa-pass" value={password} onChange={setPassword} autoComplete="current-password" placeholder="••••••••" />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="tfa-code">{mode === "disable" ? "Код из приложения или резервный код" : "Код из приложения"}</Label>
                <CodeInput id="tfa-code" value={code} onChange={setCode} allowBackup={mode === "disable"} />
              </div>
              {error && (
                <p role="alert" className="text-[13px] text-rose-500">
                  {error}
                </p>
              )}
              <div className="flex gap-2">
                <Button type="submit" variant={mode === "disable" ? "danger" : "primary"} loading={disable.isPending || regen.isPending}>
                  {mode === "disable" ? "Отключить 2FA" : "Получить новые коды"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setMode("idle");
                    reset();
                  }}
                >
                  Отмена
                </Button>
              </div>
            </motion.form>
          ) : enabled ? (
            <motion.div key="on" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
              <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                Резервных кодов осталось: {status.data?.backup_codes_left ?? "…"}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setMode("regen")}>
                  <KeyRound className="h-4 w-4" /> Новые резервные коды
                </Button>
                <Button variant="ghost" onClick={() => setMode("disable")}>
                  <ShieldOff className="h-4 w-4" /> Отключить
                </Button>
              </div>
            </motion.div>
          ) : (
            <motion.div key="off" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
              <p className="text-[13px] text-muted-foreground">Даже если пароль утечёт, без телефона в аккаунт никто не войдёт.</p>
              <Button onClick={() => start.mutate()} loading={start.isPending}>
                <ShieldCheck className="h-4 w-4" /> Включить 2FA
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Card>
  );
}
