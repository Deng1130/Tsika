"use client";

import { useMemo } from "react";
import { cn } from "cn";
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
  const groups = useMemo<MessageReactionGroup[]>(() => {
    const map = new Map<string, MessageReactionGroup>();

    for (const item of reactions) {
      let group = map.get(item.emoji);
      if (!group) {
        group = {
          emoji: item.emoji,
          count: 0,
          userHasReacted: false,
          reactors: [],
        };
        map.set(item.emoji, group);
      }

      group.count += 1;
      if (item.user_id === currentUserId) {
        group.userHasReacted = true;
      }
      group.reactors.push({
        userId: item.user_id,
        username: item.user?.username ?? null,
        displayName: item.user?.display_name ?? null,
      });
    }

    return Array.from(map.values());
  }, [reactions, currentUserId]);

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
                ? "border-primary/50 bg-primary/15 text-primary"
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
