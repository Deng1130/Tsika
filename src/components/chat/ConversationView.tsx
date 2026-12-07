"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, MessageSquareText, Users } from "lucide-react";
import { ChatHeader } from "@/components/chat/ChatHeader";
import { ConversationSettingsSheet } from "@/components/settings/ConversationSettingsSheet";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import {
  getConversationDetails,
  markConversationRead,
} from "@/services/conversation.service";
import type { ConversationDetails } from "@/types/chat";

interface ConversationViewProps {
  initialConversation: ConversationDetails;
  currentUserId: string;
}

export function ConversationView({
  initialConversation,
  currentUserId,
}: ConversationViewProps) {
  const router = useRouter();
  const [prevInitial, setPrevInitial] =
    useState<ConversationDetails>(initialConversation);
  const [conversation, setConversation] =
    useState<ConversationDetails>(initialConversation);
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (initialConversation !== prevInitial) {
    setPrevInitial(initialConversation);
    setConversation(initialConversation);
  }

  const refreshDetails = useCallback(async () => {
    const supabase = createClient();
    const updated = await getConversationDetails(
      supabase,
      conversation.id,
      currentUserId
    );
    if (!updated) {
      router.push("/chat");
      router.refresh();
      return;
    }
    setConversation(updated);
  }, [conversation.id, currentUserId, router]);

  useEffect(() => {
    const supabase = createClient();
    void markConversationRead(supabase, conversation.id).catch(() => {
      // Non-critical read marker failure
    });

    const channel = supabase
      .channel(`conv-meta:${conversation.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversations",
          filter: `id=eq.${conversation.id}`,
        },
        () => {
          void refreshDetails();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversation_members",
          filter: `conversation_id=eq.${conversation.id}`,
        },
        () => {
          void refreshDetails();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversation.id, refreshDetails]);

  const isGroup = conversation.type === "group";

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <ChatHeader
        conversation={conversation}
        currentUserId={currentUserId}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Phase 04 Thread Shell (Messages arrive in Phase 05) */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
        <div className="max-w-md space-y-4">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            {isGroup ? (
              <Users className="size-7" />
            ) : (
              <MessageSquareText className="size-7" />
            )}
          </div>

          <div className="space-y-1.5">
            <h3 className="text-lg font-semibold">
              {isGroup
                ? `${conversation.name} is ready`
                : "Conversation ready"}
            </h3>
            <p className="text-sm text-muted-foreground">
              This conversation is secured by PostgreSQL Row Level Security.
              Real-time messaging, replies, and emoji reactions will be wired up
              in Phase 05.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs text-muted-foreground">
              <Lock className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              {conversation.members.length}{" "}
              {conversation.members.length === 1 ? "member" : "members"}
            </span>
            {isGroup && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSettingsOpen(true)}
              >
                <Users className="size-4" />
                Manage Group ({conversation.members.length})
              </Button>
            )}
          </div>
        </div>
      </div>

      <ConversationSettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        conversation={conversation}
        currentUserId={currentUserId}
        onUpdated={refreshDetails}
      />
    </div>
  );
}
