"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Camera, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { UsernameInputField } from "@/components/auth/UsernameInputField";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import {
  ALLOWED_AVATAR_MIME_TYPES,
  profileUpdateSchema,
} from "@/lib/validations/profile.schema";
import { signOut } from "@/services/auth.service";
import { updateMyProfile, uploadAvatar } from "@/services/profile.service";
import type { ProfileRow } from "@/types/profile";

interface ProfileSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: ProfileRow;
  onProfileUpdated: (updated: ProfileRow) => void;
}

export function getInitials(
  displayName: string | null,
  username: string | null
): string {
  const source = (displayName || username || "T").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function ProfileSettingsDialog({
  open,
  onOpenChange,
  profile,
  onProfileUpdated,
}: ProfileSettingsDialogProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [username, setUsername] = useState(profile.username ?? "");
  const [displayName, setDisplayName] = useState(profile.display_name ?? "");
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(
    true
  );
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const memberSince = new Date(profile.created_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingAvatar(true);
    setError(null);
    try {
      const supabase = createClient();
      const updated = await uploadAvatar(supabase, profile.id, file);
      onProfileUpdated(updated);
      toast.success("Profile photo updated.");
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to upload avatar.";
      setError(msg);
      toast.error(msg);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = profileUpdateSchema.safeParse({ username, displayName });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your profile fields.");
      return;
    }

    if (usernameAvailable === false) {
      setError("Please choose an available @username.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const updated = await updateMyProfile(supabase, profile.id, {
        username: parsed.data.username,
        display_name: parsed.data.displayName,
      });
      onProfileUpdated(updated);
      toast.success("Profile saved.");
      router.refresh();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update profile."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await signOut(supabase);
      onOpenChange(false);
      router.push("/login");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to sign out.");
      setLoggingOut(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Profile settings</DialogTitle>
          <DialogDescription>
            Update your public @username, display name, or avatar photo.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-4 rounded-lg border border-border bg-muted/40 p-3">
          <div className="relative">
            <Avatar className="size-14">
              {profile.avatar_url && (
                <AvatarImage
                  src={profile.avatar_url}
                  alt={profile.display_name || profile.username || "Avatar"}
                />
              )}
              <AvatarFallback className="text-base font-semibold">
                {getInitials(profile.display_name, profile.username)}
              </AvatarFallback>
            </Avatar>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              title="Change avatar"
              className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-xs hover:bg-muted disabled:opacity-50"
            >
              {uploadingAvatar ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <Camera className="size-3" />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_AVATAR_MIME_TYPES.join(",")}
              onChange={handleAvatarChange}
              className="hidden"
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">
              {profile.display_name || `@${profile.username}`}
            </p>
            <p className="truncate font-mono text-xs text-muted-foreground">
              @{profile.username}
            </p>
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <Calendar className="size-3" />
              Joined {memberSince}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </div>
          )}

          <UsernameInputField
            id="profile-username"
            value={username}
            onChange={setUsername}
            currentUsername={profile.username}
            disabled={saving}
            onAvailabilityChange={setUsernameAvailable}
          />

          <div className="space-y-1.5">
            <Label htmlFor="profile-display-name">Display name</Label>
            <Input
              id="profile-display-name"
              type="text"
              maxLength={50}
              placeholder="Your friendly name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              disabled={saving}
            />
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="destructive"
              onClick={handleLogout}
              disabled={loggingOut || saving}
            >
              {loggingOut ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <LogOut className="size-4" />
              )}
              Sign out
            </Button>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving || usernameAvailable === false}
              >
                {saving && <Loader2 className="size-4 animate-spin" />}
                Save changes
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
