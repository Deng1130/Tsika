"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import { UsernameInputField } from "@/components/auth/UsernameInputField";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { signupSchema } from "@/lib/validations/auth.schema";
import { signUpWithEmail } from "@/services/auth.service";

export function SignupForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = signupSchema.safeParse({
      email,
      password,
      username,
      displayName,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your signup details.");
      return;
    }

    if (usernameAvailable === false) {
      setError("Please choose an available @username.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const result = await signUpWithEmail(
        supabase,
        parsed.data,
        window.location.origin
      );

      if (result.needsEmailConfirmation) {
        setConfirmationSent(true);
        toast.success("Check your inbox to verify your email.");
        setLoading(false);
        return;
      }

      toast.success("Account created! Welcome to Tsika.");
      router.push("/chat");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create account.");
      setLoading(false);
    }
  };

  if (confirmationSent) {
    return (
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MailCheck className="size-6" />
          </div>
          <CardTitle className="text-xl font-bold">Check your inbox</CardTitle>
          <CardDescription>
            We sent a verification link to{" "}
            <span className="font-medium text-foreground">{email}</span>. Click
            the link to activate your account and sign in.
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-center border-t border-border pt-4 text-sm text-muted-foreground">
          Already verified?{" "}
          <Link
            href="/login"
            className="ml-1 font-medium text-primary hover:underline"
          >
            Back to sign in
          </Link>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md shadow-sm">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl font-bold tracking-tight">
          Create your Tsika account
        </CardTitle>
        <CardDescription>
          Pick a unique @username or sign up quickly with Google.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <GoogleAuthButton label="Sign up with Google" />

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-border" />
          <span className="mx-3 shrink-0 text-xs uppercase text-muted-foreground">
            or with email
          </span>
          <div className="flex-grow border-t border-border" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </div>
          )}

          <UsernameInputField
            id="signup-username"
            value={username}
            onChange={setUsername}
            disabled={loading}
            onAvailabilityChange={setUsernameAvailable}
          />

          <div className="space-y-1.5">
            <Label htmlFor="signup-display-name">
              Display name <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="signup-display-name"
              type="text"
              maxLength={50}
              placeholder="Alex Rivera"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-email">Email</Label>
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-password">Password</Label>
            <Input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={loading || usernameAvailable === false}
          >
            {loading && <Loader2 className="size-4 animate-spin" />}
            Create account
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t border-border pt-4 text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="ml-1 font-medium text-primary hover:underline"
        >
          Sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
