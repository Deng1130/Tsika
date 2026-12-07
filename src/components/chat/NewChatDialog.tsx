"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageSquarePlus, Search, UserSearch } from "lucide-react";
import { toast } from "sonner";
import { getInitials } from "@/components/settings/ProfileSettingsDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useDebounce } from "@/hooks/useDebounce";
import { createClient } from "@/lib/supabase/client";
import { createPrivateConversation } from "@/services/conversation.service";
import { searchUsersByUsername } from "@/services/profile.service";
import type { PublicProfile } from "@/types/profile";

interface NewChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConversationCreated?: (conversationId: string) => void;
}

export function NewChatDialog({
  open,
  onOpenChange,
  onConversationCreated,
}: NewChatDialogProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 300);
  const [results, setResults] = useState<PublicProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [startingUserId, setStartingUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setQuery("");
      setResults([]);
      setError(null);
      setLoading(false);
      setStartingUserId(null);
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
          setLoading(true);
          setError(null);
        }
        return searchUsersByUsername(supabase, cleaned);
      })
      .then((rows) => {
        if (!cancelled) {
          setResults(rows);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to search users."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  async function handleStartChat(targetUser: PublicProfile) {
    if (startingUserId) return;
    setStartingUserId(targetUser.id);

    try {
      const supabase = createClient();
      const conversationId = await createPrivateConversation(
        supabase,
        targetUser.id
      );
      handleOpenChange(false);
      onConversationCreated?.(conversationId);
      router.push(`/chat/${conversationId}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not open conversation."
      );
    } finally {
      setStartingUserId(null);
    }
  }

  const cleanedQuery = query.trim().replace(/^@+/, "");

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New Chat</DialogTitle>
          <DialogDescription>
            Search by @username to start or resume a private 1-on-1
            conversation.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search @username (min 2 chars)..."
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              if (val.trim().replace(/^@+/, "").length < 2) {
                setResults([]);
                setError(null);
                setLoading(false);
              }
            }}
            className="pl-9 font-mono"
            autoFocus
          />
        </div>

        <div className="min-h-44 max-h-72 space-y-1.5 overflow-y-auto rounded-lg border border-border bg-muted/20 p-2">
          {loading ? (
            <div className="flex h-40 items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Searching @usernames...
            </div>
          ) : error ? (
            <div className="flex h-40 items-center justify-center px-4 text-center text-xs text-destructive">
              {error}
            </div>
          ) : cleanedQuery.length < 2 ? (
            <div className="flex h-40 flex-col items-center justify-center gap-2 px-4 text-center text-sm text-muted-foreground">
              <UserSearch className="size-6 opacity-60" />
              <span>Enter at least 2 characters to search by @username.</span>
            </div>
          ) : results.length === 0 ? (
            <div className="flex h-40 items-center justify-center px-4 text-center text-sm text-muted-foreground">
              No users found matching @{cleanedQuery}.
            </div>
          ) : (
            results.map((user) => {
              const isStarting = startingUserId === user.id;
              return (
                <button
                  key={user.id}
                  type="button"
                  disabled={Boolean(startingUserId)}
                  onClick={() => void handleStartChat(user)}
                  className="flex w-full items-center gap-3 rounded-lg border border-transparent bg-card p-2.5 text-left shadow-2xs transition hover:border-border hover:bg-accent/60 disabled:opacity-60"
                >
                  <Avatar className="size-10 shrink-0">
                    {user.avatar_url && (
                      <AvatarImage
                        src={user.avatar_url}
                        alt={user.display_name || user.username}
                      />
                    )}
                    <AvatarFallback>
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
                  {isStarting ? (
                    <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
                  ) : (
                    <MessageSquarePlus className="size-4 shrink-0 text-muted-foreground" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
