"use client";

import { getInitials } from "@/components/settings/ProfileSettingsDialog";
import { GroupParticipantsPanel } from "@/components/settings/GroupParticipantsPanel";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { ConversationDetails } from "@/types/chat";

interface ConversationSettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversation: ConversationDetails;
  currentUserId: string;
  onUpdated: () => Promise<void>;
}

export function ConversationSettingsSheet({
  open,
  onOpenChange,
  conversation,
  currentUserId,
  onUpdated,
}: ConversationSettingsSheetProps) {
  const isGroup = conversation.type === "group";
  const otherMember = !isGroup
    ? conversation.members.find((m) => m.user_id !== currentUserId)?.profile ??
      null
    : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="gap-0 p-0">
        <SheetHeader>
          <SheetTitle>
            {isGroup ? "Group Details" : "Conversation Info"}
          </SheetTitle>
          <SheetDescription>
            {isGroup
              ? "Manage group details, participants, and permissions."
              : "Private 1-on-1 conversation details."}
          </SheetDescription>
        </SheetHeader>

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
              <Avatar className="size-12">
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

            <p className="text-xs text-muted-foreground">
              Per-conversation accent themes and shared media controls will
              appear here in Phases 06–07.
            </p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
