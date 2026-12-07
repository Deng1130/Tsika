"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  Loader2,
  Search,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getInitials } from "@/components/settings/ProfileSettingsDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDebounce } from "@/hooks/useDebounce";
import { createClient } from "@/lib/supabase/client";
import { createGroupSchema } from "@/lib/validations/conversation.schema";
import { avatarFileSchema } from "@/lib/validations/profile.schema";
import { createGroupConversation } from "@/services/conversation.service";
import { searchUsersByUsername } from "@/services/profile.service";
import type { PublicProfile } from "@/types/profile";

interface NewGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGroupCreated?: (conversationId: string) => void;
}

export function NewGroupDialog({
  open,
  onOpenChange,
  onGroupCreated,
}: NewGroupDialogProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [groupName, setGroupName] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 300);
  const [results, setResults] = useState<PublicProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<PublicProfile[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setGroupName("");
      setAvatarFile(null);
      setAvatarPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setQuery("");
      setResults([]);
      setSearching(false);
      setSelectedUsers([]);
      setError(null);
      setSubmitting(false);
    }
    onOpenChange(nextOpen);
  }

  useEffect(() => {
    const cleaned = debouncedQuery.trim().replace(/^@+/, "");
    if (cleaned.length < 2) {
      return;
    }

    let cancelled = false;
    const supabase = createClient();

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setSearching(true);
        }
        return searchUsersByUsername(supabase, cleaned);
      })
      .then((rows) => {
        if (!cancelled) {
          setResults(rows);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResults([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSearching(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const parsed = avatarFileSchema.safeParse({
      size: file.size,
      type: file.type,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid image file.");
      return;
    }

    if (avatarPreviewUrl) {
      URL.revokeObjectURL(avatarPreviewUrl);
    }
    setAvatarFile(file);
    setAvatarPreviewUrl(URL.createObjectURL(file));
  }

  function toggleUser(user: PublicProfile) {
    setSelectedUsers((prev) => {
      const exists = prev.some((u) => u.id === user.id);
      if (exists) {
        return prev.filter((u) => u.id !== user.id);
      }
      return [...prev, user];
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = createGroupSchema.safeParse({
      name: groupName,
      memberIds: selectedUsers.map((u) => u.id),
    });

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ?? "Please check the group details."
      );
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const conversationId = await createGroupConversation(supabase, {
        name: parsed.data.name,
        memberIds: parsed.data.memberIds,
        avatarFile,
      });

      toast.success(`Group "${parsed.data.name}" created!`);
      handleOpenChange(false);
      onGroupCreated?.(conversationId);
      router.push(`/chat/${conversationId}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create group chat."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const cleanedQuery = query.trim().replace(/^@+/, "");

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New Group</DialogTitle>
          <DialogDescription>
            Name your group, optionally add a picture, and pick participants by
            @username.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <Avatar className="size-16 border border-border">
                {avatarPreviewUrl && (
                  <AvatarImage src={avatarPreviewUrl} alt="Group avatar preview" />
                )}
                <AvatarFallback className="bg-primary/10 text-primary">
                  <Users className="size-6" />
                </AvatarFallback>
              </Avatar>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -right-1 -bottom-1 flex size-7 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition hover:bg-accent"
                title="Upload group picture"
              >
                <Camera className="size-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </div>

            <div className="flex-1 space-y-1.5">
              <Label htmlFor="group-name">Group name</Label>
              <Input
                id="group-name"
                placeholder="e.g. Weekend Trip, Design Team"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                maxLength={80}
                autoFocus
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="group-member-search">Add participants</Label>
            {selectedUsers.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedUsers.map((user) => (
                  <Badge
                    key={user.id}
                    variant="secondary"
                    className="gap-1 pr-1 font-mono text-xs"
                  >
                    @{user.username}
                    <button
                      type="button"
                      onClick={() => toggleUser(user)}
                      className="rounded-full p-0.5 hover:bg-muted-foreground/20"
                      aria-label={`Remove @${user.username}`}
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="group-member-search"
                type="search"
                placeholder="Search @username to add..."
                value={query}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  if (val.trim().replace(/^@+/, "").length < 2) {
                    setResults([]);
                    setSearching(false);
                  }
                }}
                className="pl-9 font-mono"
              />
            </div>

            <div className="h-44 space-y-1 overflow-y-auto rounded-lg border border-border bg-muted/20 p-2">
              {searching ? (
                <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  Searching @usernames...
                </div>
              ) : cleanedQuery.length < 2 ? (
                <div className="flex h-full items-center justify-center px-4 text-center text-xs text-muted-foreground">
                  Type at least 2 characters to search people by @username.
                </div>
              ) : results.length === 0 ? (
                <div className="flex h-full items-center justify-center px-4 text-center text-xs text-muted-foreground">
                  No users found matching @{cleanedQuery}.
                </div>
              ) : (
                results.map((user) => {
                  const isSelected = selectedUsers.some((u) => u.id === user.id);
                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => toggleUser(user)}
                      className="flex w-full items-center gap-2.5 rounded-md border border-transparent bg-card p-2 text-left transition hover:border-border hover:bg-accent/60"
                    >
                      <Avatar className="size-8 shrink-0">
                        {user.avatar_url && (
                          <AvatarImage
                            src={user.avatar_url}
                            alt={user.display_name || user.username}
                          />
                        )}
                        <AvatarFallback className="text-xs">
                          {getInitials(user.display_name, user.username)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {user.display_name || `@${user.username}`}
                        </p>
                        <p className="truncate font-mono text-xs text-muted-foreground">
                          @{user.username}
                        </p>
                      </div>
                      <div
                        className={`flex size-5 items-center justify-center rounded-full border ${
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border"
                        }`}
                      >
                        {isSelected && <Check className="size-3" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {error && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Group"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
