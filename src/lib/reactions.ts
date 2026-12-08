import type { MessageReactionGroup, MessageReactionItem } from "@/types/chat";

/**
 * Aggregates raw reaction rows for a message into grouped emoji pills,
 * preserving first-seen emoji order and marking whether the current user reacted.
 */
export function groupReactions(
  reactions: MessageReactionItem[],
  currentUserId: string
): MessageReactionGroup[] {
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
}
