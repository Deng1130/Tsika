"use client";

import { getInitials } from "@/components/settings/ProfileSettingsDialog";
import { GroupParticipantsPanel } from "@/components/settings/GroupParticipantsPanel";
import { ThemePicker } from "@/components/settings/ThemePicker";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { ConversationDetails, ConversationTheme } from "@/types/chat";

interface ConversationSettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversation: ConversationDetails;
  currentUserId: string;
  theme: ConversationTheme;
  savingTheme?: boolean;
  onSelectTheme: (theme: ConversationTheme) => void;
  onUpdated: () => Promise<void>;
}

export function ConversationSettingsSheet({
  open,
  onOpenChange,
  conversation,
  currentUserId,
  theme,
  savingTheme = false,
  onSelectTheme,
  onUpdated,
}: ConversationSettingsSheetProps) {
  const isGroup = conversation.type === "group";
  const otherMember = !isGroup
    ? conversation.members.find((m) => m.user_id !== currentUserId)?.profile ??
      null
    : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="gap-0 overflow-y-auto p-0">
        <SheetHeader className="border-b border-border">
          <SheetTitle>
            {isGroup ? "Group Details" : "Conversation Info"}
          </SheetTitle>
          <SheetDescription>
            {isGroup
              ? "Customize your theme and manage group participants."
              : "Customize your theme and view conversation details."}
          </SheetDescription>
        </SheetHeader>

        <div className="p-4 pb-0">
          <ThemePicker
            value={theme}
            onChange={onSelectTheme}
            disabled={savingTheme}
            isGroup={isGroup}
          />
        </div>

        {isGroup ? (
          <GroupParticipantsPanel
            conversation={conversation}
            currentUserId={currentUserId}
            onUpdated={onUpdated}
            onCloseSheet={() => onOpenChange(false)}
          />
        ) : (
          <div className="space-y-4 p-4">
            <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-3">
              <Avatar className="size-12 shrink-0">
                {otherMember?.avatar_url && (
                  <AvatarImage
                    src={otherMember.avatar_url}
                    alt={otherMember.display_name || otherMember.username}
                  />
                )}
                <AvatarFallback>
                  {getInitials(
                    otherMember?.display_name ?? null,
                    otherMember?.username ?? null
                  )}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {otherMember?.display_name ||
                    (otherMember?.username
                      ? `@${otherMember.username}`
                      : "Direct Message")}
                </p>
                {otherMember?.username && (
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    @{otherMember.username}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
