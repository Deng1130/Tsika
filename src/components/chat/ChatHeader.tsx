"use client";

import Link from "next/link";
import { ArrowLeft, Info, Users } from "lucide-react";
import { getInitials } from "@/components/settings/ProfileSettingsDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import type { ConversationDetails } from "@/types/chat";

interface ChatHeaderProps {
  conversation: ConversationDetails;
  currentUserId: string;
  onOpenSettings: () => void;
}

export function ChatHeader({
  conversation,
  currentUserId,
  onOpenSettings,
}: ChatHeaderProps) {
  const isGroup = conversation.type === "group";
  const otherMember = !isGroup
    ? conversation.members.find((m) => m.user_id !== currentUserId)?.profile ??
      null
    : null;

  const title = isGroup
    ? conversation.name || "Untitled Group"
    : otherMember?.display_name ||
      (otherMember?.username ? `@${otherMember.username}` : "Direct Message");

  const subtitle = isGroup
    ? `${conversation.members.length} ${
        conversation.members.length === 1 ? "member" : "members"
      }`
    : otherMember?.username
      ? `@${otherMember.username}`
      : "Private conversation";

  const avatarUrl = isGroup
    ? conversation.avatar_url
    : otherMember?.avatar_url;

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <Button
          asChild
          variant="ghost"
          size="icon-sm"
          className="shrink-0 md:hidden"
          aria-label="Back to conversations"
        >
          <Link href="/chat">
            <ArrowLeft className="size-5" />
          </Link>
        </Button>

        <Avatar className="size-10 shrink-0">
          {avatarUrl && <AvatarImage src={avatarUrl} alt={title} />}
          <AvatarFallback
            className={cn(
              isGroup && "bg-[var(--chat-accent-soft)] text-[var(--chat-accent)]"
            )}
          >
            {isGroup ? (
              <Users className="size-5" />
            ) : (
              getInitials(
                otherMember?.display_name ?? null,
                otherMember?.username ?? null
              )
            )}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold sm:text-base">
            {title}
          </h2>
          <p
            className={cn(
              "truncate text-xs text-muted-foreground",
              !isGroup && "font-mono"
            )}
          >
            {subtitle}
          </p>
        </div>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onOpenSettings}
        aria-label="Conversation details and settings"
        title="Conversation details"
        className="text-[var(--chat-accent)] hover:bg-[var(--chat-accent-soft)] hover:text-[var(--chat-accent)]"
      >
        <Info className="size-5" />
      </Button>
    </header>
  );
}
