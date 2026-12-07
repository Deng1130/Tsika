"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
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
import { onboardingSchema } from "@/lib/validations/profile.schema";
import { signOut } from "@/services/auth.service";
import { updateMyProfile } from "@/services/profile.service";

interface UsernameOnboardingFormProps {
  userId: string;
  initialDisplayName: string | null;
}

export function UsernameOnboardingForm({
  userId,
  initialDisplayName,
}: UsernameOnboardingFormProps) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState(initialDisplayName ?? "");
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = onboardingSchema.safeParse({ username, displayName });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your username.");
      return;
    }

    if (usernameAvailable === false) {
      setError("Please choose an available @username.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      await updateMyProfile(supabase, userId, {
        username: parsed.data.username,
        display_name: parsed.data.displayName,
      });
      toast.success(`You're all set as @${parsed.data.username}!`);
      router.push("/chat");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save your username."
      );
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await signOut(supabase);
    router.push("/login");
    router.refresh();
  };

  return (
    <Card className="w-full max-w-md shadow-sm">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl font-bold tracking-tight">
          Choose your @username
        </CardTitle>
        <CardDescription>
          People on Tsika find you by your @username — your email address is
          never shared publicly.
        </CardDescription>
      </CardHeader>

      <CardContent>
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
            id="onboarding-username"
            value={username}
            onChange={setUsername}
            disabled={loading}
            onAvailabilityChange={setUsernameAvailable}
          />

          <div className="space-y-1.5">
            <Label htmlFor="onboarding-display-name">
              Display name <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="onboarding-display-name"
              type="text"
              maxLength={50}
              placeholder="How your name appears in chats"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              disabled={loading}
            />
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={loading || usernameAvailable === false}
          >
            {loading && <Loader2 className="size-4 animate-spin" />}
            Continue to Tsika
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t border-border pt-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleSignOut}
          disabled={loading}
          className="text-muted-foreground"
        >
          <LogOut className="size-3.5" />
          Sign out and use another account
        </Button>
      </CardFooter>
    </Card>
  );
}
