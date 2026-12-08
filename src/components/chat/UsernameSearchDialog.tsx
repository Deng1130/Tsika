"use client";

import { useEffect, useState } from "react";
import { Loader2, Search, UserSearch } from "lucide-react";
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
import { searchUsersByUsername } from "@/services/profile.service";
import type { PublicProfile } from "@/types/profile";

interface UsernameSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UsernameSearchDialog({
  open,
  onOpenChange,
}: UsernameSearchDialogProps) {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 300);
  const [searchState, setSearchState] = useState<{
    query: string;
    results: PublicProfile[];
    error: string | null;
  }>({ query: "", results: [], error: null });

  const cleanedDebounced = debouncedQuery.trim().replace(/^@+/, "");
  const isSearchActive = cleanedDebounced.length >= 2;
  const loading = isSearchActive && searchState.query !== cleanedDebounced;
  const results = isSearchActive && searchState.query === cleanedDebounced ? searchState.results : [];
  const error = isSearchActive && searchState.query === cleanedDebounced ? searchState.error : null;

  useEffect(() => {
    if (!isSearchActive) {
      return;
    }

    let cancelled = false;

    const supabase = createClient();
    searchUsersByUsername(supabase, cleanedDebounced)
      .then((rows) => {
        if (!cancelled) {
          setSearchState({ query: cleanedDebounced, results: rows, error: null });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSearchState({
            query: cleanedDebounced,
            results: [],
            error:
              err instanceof Error ? err.message : "Failed to search users.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cleanedDebounced, isSearchActive]);

  const cleanedQuery = query.trim().replace(/^@+/, "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Find people by @username</DialogTitle>
          <DialogDescription>
            Search Tsika strictly by @username. Email addresses and display
            names are never searched or exposed.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Type at least 2 characters (e.g. alex)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9 font-mono"
            autoFocus
          />
        </div>

        <div className="min-h-44 max-h-72 space-y-2 overflow-y-auto rounded-lg border border-border bg-muted/20 p-2">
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
            results.map((user) => (
              <div
                key={user.id}
                className="flex items-center gap-3 rounded-lg border border-transparent bg-card p-2.5 shadow-2xs"
              >
                <Avatar className="size-10">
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
                <span className="text-[11px] text-muted-foreground">
                  Phase 04 chat
                </span>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
