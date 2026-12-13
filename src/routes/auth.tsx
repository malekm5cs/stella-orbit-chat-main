import { useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { ArrowRight, Mail } from "lucide-react";
import { z } from "zod";

import stellaLogo from "@/assets/stella-logo.png.asset.json";
import orbImage from "@/assets/stella-orb.jpg.asset.json";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

const DESCRIPTION = "Sign in to Stella for private, synced conversations and preferences.";

function safeDestination(value: string): string {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/chat";
}

function GoogleLogo() {
  return (
    <svg aria-hidden="true" className="size-[18px]" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({ redirect: z.string().default("/chat") }),
  head: () => ({
    meta: [
      { title: "Sign in · Stella" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Sign in · Stella" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const [signUp, setSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const destination = safeDestination(redirect);

  const finish = async () => {
    await navigate({ to: destination, replace: true });
  };

  const submitEmail = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      if (signUp) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setConfirmationSent(true);
          return;
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
      }
      await finish();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign-in didn't work. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const socialSignIn = async (provider: "google" | "lovable") => {
    setPending(true);
    setError(null);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) throw new Error(result.error.message);
      if (!result.redirected) await finish();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign-in didn't work. Please try again.");
      setPending(false);
    }
  };

  return (
    <main className="stella-auth relative min-h-screen overflow-hidden bg-background px-5 py-8 text-foreground">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-6xl items-center justify-center lg:justify-between lg:gap-20">
        <section className="hidden max-w-lg lg:block">
          <div className="flex items-center gap-3">
            <img src={stellaLogo.url} alt="" className="size-9" />
            <span className="text-sm font-medium tracking-[0.2em] text-muted-foreground">
              STELLA
            </span>
          </div>
          <h1 className="mt-10 text-6xl font-medium leading-[1.02] tracking-[-0.045em]">
            Every conversation,
            <br />
            right where you left it.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
            Talk, type, and return to any thread on any device. Your conversations and preferences
            stay private to your account.
          </p>
          <img
            src={orbImage.url}
            alt=""
            className="stella-auth-orb mt-8 w-80 select-none"
            draggable={false}
          />
        </section>

        <section
          className="stella-auth-card w-full max-w-md rounded-[28px] border border-hairline p-6 sm:p-8"
          aria-labelledby="auth-title"
        >
          <div className="flex items-center gap-3 lg:hidden">
            <img src={stellaLogo.url} alt="" className="size-8" />
            <span className="text-sm font-medium tracking-[0.18em] text-muted-foreground">
              STELLA
            </span>
          </div>
          <p className="mt-8 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground lg:mt-0">
            {signUp ? "Create your private space" : "Welcome back"}
          </p>
          <h2 id="auth-title" className="mt-2 text-3xl font-semibold tracking-[-0.03em]">
            {signUp ? "Start with Stella" : "Continue with Stella"}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {signUp
              ? "Your threads and settings sync across devices."
              : "Your conversations are waiting for you."}
          </p>

          {confirmationSent ? (
            <div
              className="mt-8 rounded-2xl border border-hairline bg-secondary/30 p-5"
              role="status"
            >
              <Mail className="size-5 text-foreground" aria-hidden />
              <h3 className="mt-4 font-medium">Check your email</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                We sent a confirmation link to <span className="text-foreground">{email}</span>.
                Open it to activate your account, then return here to sign in.
              </p>
              <Button
                className="mt-5 w-full"
                variant="outline"
                onClick={() => setConfirmationSent(false)}
              >
                Back to sign in
              </Button>
            </div>
          ) : (
            <>
              <div className="mt-7 grid gap-3">
                <Button
                  type="button"
                  className="h-11 w-full rounded-xl text-sm font-medium"
                  style={{
                    backgroundColor: "#131314",
                    color: "#E3E3E3",
                    border: "1px solid #8E918F",
                  }}
                  disabled={pending}
                  onClick={() => void socialSignIn("google")}
                >
                  <GoogleLogo />
                  Continue with Google
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full rounded-xl"
                  disabled={pending}
                  onClick={() => void socialSignIn("lovable")}
                >
                  <LovableMark className="size-[18px]" />
                  Continue with Lovable
                </Button>
              </div>

              <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-hairline" />
                or use email
                <span className="h-px flex-1 bg-hairline" />
              </div>

              <form onSubmit={submitEmail} className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="auth-email" className="text-sm font-medium">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="stella-field h-11 w-full rounded-xl border border-input bg-secondary/20 px-3.5 outline-none placeholder:text-muted-foreground"
                    placeholder="you@example.com"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="auth-password" className="text-sm font-medium">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete={signUp ? "new-password" : "current-password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="stella-field h-11 w-full rounded-xl border border-input bg-secondary/20 px-3.5 outline-none placeholder:text-muted-foreground"
                    placeholder="At least 6 characters"
                  />
                </div>
                {error ? (
                  <p
                    className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm"
                    role="alert"
                  >
                    {error}
                  </p>
                ) : null}
                <Button type="submit" className="h-11 w-full rounded-xl" disabled={pending}>
                  {pending ? "Please wait…" : signUp ? "Create account" : "Sign in"}
                  {!pending ? <ArrowRight className="size-4" aria-hidden /> : null}
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-muted-foreground">
                {signUp ? "Already have an account?" : "New to Stella?"}{" "}
                <button
                  type="button"
                  className="stella-field rounded-sm font-medium text-foreground underline underline-offset-4"
                  onClick={() => {
                    setSignUp((value) => !value);
                    setError(null);
                  }}
                >
                  {signUp ? "Sign in" : "Create one"}
                </button>
              </p>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
