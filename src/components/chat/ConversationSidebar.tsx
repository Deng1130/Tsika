"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  MessageSquarePlus,
  Search,
  Settings,
  Users,
} from "lucide-react";
import { ThemeModeToggle } from "@/components/brand/ThemeModeToggle";
import { TsikaLogo } from "@/components/brand/TsikaLogo";
import { NewChatDialog } from "@/components/chat/NewChatDialog";
import { NewGroupDialog } from "@/components/chat/NewGroupDialog";
import {
  getInitials,
  ProfileSettingsDialog,
} from "@/components/settings/ProfileSettingsDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import type { ConversationSummary } from "@/types/chat";
import type { ProfileRow } from "@/types/profile";

interface ConversationSidebarProps {
  profile: ProfileRow;
  onProfileUpdated: (profile: ProfileRow) => void;
  conversations: ConversationSummary[];
  activeConversationId?: string;
  onRefresh: () => void;
}

function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function ConversationSidebar({
  profile,
  onProfileUpdated,
  conversations,
  activeConversationId,
  onRefresh,
}: ConversationSidebarProps) {
  const [filterQuery, setFilterQuery] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newGroupOpen, setNewGroupOpen] = useState(false);

  const filteredConversations = useMemo(() => {
    const q = filterQuery.trim().toLowerCase().replace(/^@+/, "");
    if (!q) return conversations;

    return conversations.filter((conv) => {
      if (conv.type === "group") {
        return (conv.name ?? "").toLowerCase().includes(q);
      }
      const username = conv.other_member?.username?.toLowerCase() ?? "";
      const displayName = conv.other_member?.display_name?.toLowerCase() ?? "";
      return username.includes(q) || displayName.includes(q);
    });
  }, [conversations, filterQuery]);

  return (
    <aside className="flex h-full w-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
        <Link href="/chat" className="flex items-center gap-2">
          <TsikaLogo size="md" />
        </Link>

        <div className="flex items-center gap-1.5">
          <ThemeModeToggle />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setProfileOpen(true)}
            className="gap-1.5 pl-1.5 pr-2"
            title="Profile & account settings"
          >
            <Avatar className="size-7">
              {profile.avatar_url && (
                <AvatarImage
                  src={profile.avatar_url}
                  alt={profile.display_name || profile.username || "Profile"}
                />
              )}
              <AvatarFallback className="text-xs">
                {getInitials(profile.display_name, profile.username)}
              </AvatarFallback>
            </Avatar>
            <span className="max-w-24 truncate font-mono text-xs">
              @{profile.username}
            </span>
            <Settings className="size-3.5 text-muted-foreground" />
          </Button>
        </div>
      </div>

      {/* Action Buttons & Quick Filter */}
      <div className="shrink-0 space-y-2.5 border-b border-border p-3">
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => setNewChatOpen(true)}
            className="w-full"
          >
            <MessageSquarePlus className="size-4" />
            New Chat
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setNewGroupOpen(true)}
            className="w-full"
          >
            <Users className="size-4" />
            New Group
          </Button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Filter conversations..."
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto p-2">
        {conversations.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-4 py-10 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <MessageSquarePlus className="size-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium">No conversations yet</p>
              <p className="text-xs text-muted-foreground">
                Find someone by @username or create a group chat to begin.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => setNewChatOpen(true)}
              >
                Start a Chat
              </Button>
            </div>
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
            No conversations match &ldquo;{filterQuery}&rdquo;.
          </div>
        ) : (
          <nav className="space-y-1" aria-label="Conversations">
            {filteredConversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              const isGroup = conv.type === "group";
              const title = isGroup
                ? conv.name || "Untitled Group"
                : conv.other_member?.display_name ||
                  (conv.other_member?.username
                    ? `@${conv.other_member.username}`
                    : "Direct Message");
              const subtitle = isGroup
                ? `${conv.member_count} ${conv.member_count === 1 ? "member" : "members"}`
                : conv.other_member?.username
                  ? `@${conv.other_member.username}`
                  : "Private chat";
              const avatarUrl = isGroup
                ? conv.avatar_url
                : conv.other_member?.avatar_url;

              return (
                <Link
                  key={conv.id}
                  href={`/chat/${conv.id}`}
                  data-chat-theme={conv.theme}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 transition",
                    isActive
                      ? "bg-[var(--chat-accent-soft)] text-foreground ring-1 ring-[var(--chat-ring)]/35"
                      : "hover:bg-accent/70"
                  )}
                >
                  <Avatar className="size-11 shrink-0">
                    {avatarUrl && <AvatarImage src={avatarUrl} alt={title} />}
                    <AvatarFallback
                      className={cn(
                        isGroup &&
                          (isActive
                            ? "bg-[var(--chat-accent-soft)] text-[var(--chat-accent)]"
                            : "bg-primary/10 text-primary"),
                        "text-xs font-medium"
                      )}
                    >
                      {isGroup ? (
                        <Users className="size-5" />
                      ) : (
                        getInitials(
                          conv.other_member?.display_name ?? null,
                          conv.other_member?.username ?? null
                        )
                      )}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-semibold">{title}</p>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {formatShortTime(conv.last_message_at)}
                      </span>
                    </div>
                    <p
                      className={cn(
                        "truncate text-xs text-muted-foreground",
                        !isGroup && "font-mono"
                      )}
                    >
                      {subtitle}
                    </p>
                  </div>
                </Link>
              );
            })}
          </nav>
        )}
      </div>

      <ProfileSettingsDialog
        open={profileOpen}
        onOpenChange={setProfileOpen}
        profile={profile}
        onProfileUpdated={onProfileUpdated}
      />

      <NewChatDialog
        open={newChatOpen}
        onOpenChange={setNewChatOpen}
        onConversationCreated={() => onRefresh()}
      />

      <NewGroupDialog
        open={newGroupOpen}
        onOpenChange={setNewGroupOpen}
        onGroupCreated={() => onRefresh()}
      />
    </aside>
  );
}
