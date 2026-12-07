"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDebounce } from "@/hooks/useDebounce";
import { createClient } from "@/lib/supabase/client";
import { usernameSchema } from "@/lib/validations/profile.schema";
import { checkUsernameAvailable } from "@/services/profile.service";

interface UsernameInputFieldProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  currentUsername?: string | null;
  disabled?: boolean;
  error?: string | null;
  onAvailabilityChange?: (available: boolean | null) => void;
}

export function UsernameInputField({
  id = "username",
  value,
  onChange,
  currentUsername,
  disabled,
  error,
  onAvailabilityChange,
}: UsernameInputFieldProps) {
  const debouncedValue = useDebounce(value, 300);
  const [status, setStatus] = useState<
    "idle" | "checking" | "available" | "taken" | "invalid" | "current"
  >("idle");

  useEffect(() => {
    const trimmed = debouncedValue.trim().replace(/^@+/, "");

    if (!trimmed) {
      setStatus("idle");
      onAvailabilityChange?.(null);
      return;
    }

    const parsed = usernameSchema.safeParse(trimmed);
    if (!parsed.success) {
      setStatus("invalid");
      onAvailabilityChange?.(false);
      return;
    }

    if (
      currentUsername &&
      parsed.data.toLowerCase() === currentUsername.toLowerCase()
    ) {
      setStatus("current");
      onAvailabilityChange?.(true);
      return;
    }

    let cancelled = false;
    setStatus("checking");

    const supabase = createClient();
    checkUsernameAvailable(supabase, parsed.data)
      .then((available) => {
        if (cancelled) return;
        setStatus(available ? "available" : "taken");
        onAvailabilityChange?.(available);
      })
      .catch(() => {
        if (cancelled) return;
        setStatus("idle");
        onAvailabilityChange?.(null);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedValue, currentUsername, onAvailabilityChange]);

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>Username</Label>
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-sm text-muted-foreground">
          @
        </span>
        <Input
          id={id}
          name="username"
          type="text"
          autoComplete="username"
          placeholder="your_username"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/^@+/, ""))}
          disabled={disabled}
          className="pl-7 pr-9 font-mono"
          aria-invalid={Boolean(error) || status === "taken" || status === "invalid"}
        />
        <div className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
          {status === "checking" && (
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          )}
          {(status === "available" || status === "current") && (
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
          )}
          {(status === "taken" || status === "invalid") && (
            <XCircle className="size-4 text-destructive" />
          )}
        </div>
      </div>

      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : status === "taken" ? (
        <p className="text-xs text-destructive">
          That @username is already taken.
        </p>
      ) : status === "invalid" ? (
        <p className="text-xs text-destructive">
          Use 3–24 characters: letters, numbers, and underscores only.
        </p>
      ) : status === "available" ? (
        <p className="text-xs text-emerald-600 dark:text-emerald-400">
          @{debouncedValue.trim()} is available!
        </p>
      ) : status === "current" ? (
        <p className="text-xs text-muted-foreground">
          This is your current @username.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          3–24 characters (a–z, 0–9, _). Case-insensitive unique.
        </p>
      )}
    </div>
  );
}
