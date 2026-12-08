"use client";

import { useMemo } from "react";
import { cn } from "cn";
import { groupReactions } from "@/lib/reactions";
import type { MessageReactionGroup, MessageReactionItem } from "@/types/chat";

interface ReactionBarProps {
  reactions: MessageReactionItem[];
  currentUserId: string;
  onToggleReaction: (emoji: string) => void;
  alignRight?: boolean;
}

export function ReactionBar({
  reactions,
  currentUserId,
  onToggleReaction,
  alignRight = false,
}: ReactionBarProps) {
  const groups = useMemo<MessageReactionGroup[]>(
    () => groupReactions(reactions, currentUserId),
    [reactions, currentUserId]
  );

  if (groups.length === 0) return null;

  return (
    <div
      className={cn(
        "mt-1 flex flex-wrap gap-1",
        alignRight ? "justify-end" : "justify-start"
      )}
    >
      {groups.map((group) => {
        const reactorNames = group.reactors
          .map((r) =>
            r.userId === currentUserId
              ? "You"
              : r.username
                ? `@${r.username}`
                : r.displayName ?? "Someone"
          )
          .join(", ");

        return (
          <button
            key={group.emoji}
            type="button"
            onClick={() => onToggleReaction(group.emoji)}
            title={`${group.emoji} ${reactorNames}`}
            aria-label={`${group.emoji} reaction (${group.count}): ${reactorNames}`}
            aria-pressed={group.userHasReacted}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium transition-colors",
              group.userHasReacted
                ? "border-[var(--chat-accent)]/50 bg-[var(--chat-accent-soft)] text-[var(--chat-accent)]"
                : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <span>{group.emoji}</span>
            <span className="tabular-nums">{group.count}</span>
          </button>
        );
      })}
    </div>
  );
}
