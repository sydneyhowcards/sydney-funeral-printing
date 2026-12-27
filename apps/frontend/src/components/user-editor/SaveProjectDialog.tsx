"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { decodeJwtPayload } from "@/lib/auth-token";

type Step = "prompt" | "signup" | "login" | "code";

const HEADINGS: Record<Step, { title: string; text: string }> = {
  prompt: {
    title: "Would you like to save your project?",
    text: "You haven't saved your project yet. Create a free account and your design will be kept safe, so you can come back to it at any time.",
  },
  signup: { title: "Save your project", text: "Create a free account. Your design is still here behind this window." },
  login: { title: "Log in to save your project", text: "Your design is still here behind this window." },
  code: { title: "Check your email", text: "Enter the 4-digit code we've sent you and we'll save your project." },
};

const linkClass = "font-semibold text-[#1C75BC] underline";

interface SaveProjectDialogProps {
  /** Start with the gentle reminder, or go straight to signing up (e.g. they pressed Save). */
  startAt: "prompt" | "signup";
  onClose: () => void;
  onSignedIn: () => void;
}

/**
 * Signing up, email code and logging in, all in a popup over the editor. Nothing here may navigate
 * away: the visitor's unsaved design only exists on the page underneath.
 */
export function SaveProjectDialog({ startAt, onClose, onSignedIn }: SaveProjectDialogProps) {
  const { login, getApiUrl } = useAuth();
  const [step, setStep] = useState<Step>(startAt);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const goTo = (next: Step, message = "") => {
    setError("");
    setNote(message);
    setStep(next);
  };

  const post = async (path: string, body: Record<string, string>) => {
    const res = await fetch(`${getApiUrl()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && data.success !== false, message: String(data.message || ""), data: data.data };
  };

  const sendCode = () => post("/auth/resend-verify-email", { email });

  const finish = (tokens: { accessToken?: string; refreshToken?: string } | undefined) => {
    const role = tokens?.accessToken ? decodeJwtPayload<{ role?: string }>(tokens.accessToken)?.role : undefined;
    if (!tokens?.accessToken || role !== "USER") {
      throw new Error("That account can't be used here. Please use a customer account.");
    }
    login(tokens.accessToken, tokens.refreshToken);
    onSignedIn();
  };

  const submit = async () => {
    if (step === "signup") {
      const result = await post("/user/register", { name, email, password });
      if (result.ok) return goTo("code");
      if (/already exist/i.test(result.message)) {
        return goTo("login", "There's already an account with that email. Please log in.");
      }
      throw new Error(result.message || "We couldn't create your account. Please try again.");
    }
    if (step === "login") {
      const result = await post("/auth/login", { email, password, portal: "user" });
      if (result.ok) return finish(result.data);
      if (/verify/i.test(result.message)) {
        await sendCode();
        return goTo("code");
      }
      throw new Error(result.message || "We couldn't log you in. Please try again.");
    }
    const oneTimeCode = code.trim();
    if (!/^\d{4}$/.test(oneTimeCode)) throw new Error("Please enter the 4-digit code.");
    const result = await post("/auth/verify-email", { email, oneTimeCode });
    if (!result.ok) throw new Error(result.message || "That code didn't work. Please try again.");
    if (!result.data?.accessToken) return goTo("login", "Your email is confirmed. Please log in.");
    finish(result.data);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await submit();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setBusy(true);
    try {
      const result = await sendCode();
      if (result.ok) setNote("We've sent you a new code.");
      else setError(result.message || "We couldn't send a new code. Please try again.");
    } catch {
      setError("We couldn't send a new code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const primaryClass = "w-full h-12 rounded-xl bg-[#1C75BC] hover:bg-[#155a8f] text-white font-bold";

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      {/* Clicking outside must not throw away a half-typed form. */}
      <DialogContent className="sm:max-w-md" onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-[#1C75BC]">{HEADINGS[step].title}</DialogTitle>
          <DialogDescription className="text-base text-slate-600">{HEADINGS[step].text}</DialogDescription>
        </DialogHeader>

        {step === "prompt" ? (
          <div className="space-y-3">
            <Button type="button" onClick={() => goTo("signup")} className={primaryClass}>Save my project</Button>
            <Button type="button" variant="outline" onClick={onClose} className="w-full h-12 rounded-xl border-2 border-[#1C75BC] text-[#1C75BC] font-bold">
              Keep designing
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {note && <p role="status" className="rounded-lg bg-[#E8F1F8] p-3 text-sm text-[#1C75BC]">{note}</p>}
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

            {step === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="save-name">Full name</Label>
                <Input id="save-name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
            )}
            {step !== "code" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="save-email">Email</Label>
                  <Input id="save-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="save-password">{step === "signup" ? "Choose a password" : "Password"}</Label>
                  <Input
                    id="save-password"
                    type="password"
                    autoComplete={step === "signup" ? "new-password" : "current-password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </>
            )}
            {step === "code" && (
              <div className="space-y-1.5">
                <Label htmlFor="save-code">Code sent to {email}</Label>
                <Input
                  id="save-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={4}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="h-14 text-center text-2xl tracking-widest"
                />
              </div>
            )}

            <Button type="submit" disabled={busy} className={primaryClass}>
              {busy ? "Please wait..." : step === "signup" ? "Create my account" : step === "login" ? "Log in and save" : "Confirm and save"}
            </Button>

            <p className="text-center text-sm text-slate-500">
              {step === "signup" && (
                <>Already have an account? <button type="button" className={linkClass} onClick={() => goTo("login")}>Log in</button></>
              )}
              {step === "login" && (
                <>
                  New here? <button type="button" className={linkClass} onClick={() => goTo("signup")}>Create an account</button>
                  {" · "}
                  <a href="/forgot-password" target="_blank" rel="noreferrer" className={linkClass}>Forgot password?</a>
                </>
              )}
              {step === "code" && (
                <>
                  Didn&apos;t get it? <button type="button" disabled={busy} className={linkClass} onClick={handleResend}>Send it again</button>
                  {" · "}
                  <button type="button" className={linkClass} onClick={() => goTo("signup")}>Change email</button>
                </>
              )}
            </p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
