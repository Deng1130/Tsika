"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChatHeader } from "@/components/chat/ChatHeader";
import { useConversationThemeSync } from "@/components/chat/ConversationThemeContext";
import { MessageComposer } from "@/components/chat/MessageComposer";
import { MessageList } from "@/components/chat/MessageList";
import { ConversationSettingsSheet } from "@/components/settings/ConversationSettingsSheet";
import { useConversationTheme } from "@/hooks/useConversationTheme";
import { useRealtimeMessages } from "@/hooks/useRealtimeMessages";
import { createClient } from "@/lib/supabase/client";
import {
  getConversationDetails,
  markConversationRead,
} from "@/services/conversation.service";
import type { ConversationDetails, MessageWithRelations } from "@/types/chat";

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
  const [replyingTo, setReplyingTo] = useState<MessageWithRelations | null>(null);
  const { notifyThemeUpdated } = useConversationThemeSync();

  const { theme, isSaving: savingTheme, selectTheme } = useConversationTheme({
    conversationId: conversation.id,
    userId: currentUserId,
    initialTheme: conversation.theme,
    onThemeUpdated: notifyThemeUpdated,
  });

  if (initialConversation !== prevInitial) {
    setPrevInitial(initialConversation);
    setConversation(initialConversation);
    setReplyingTo(null);
  }

  const {
    messages,
    loadingInitial,
    loadingOlder,
    hasMore,
    error,
    loadOlderMessages,
    sendMessage,
    registerSentMessage,
    dismissFailedMessage,
    softDeleteMessage,
    toggleReaction,
  } = useRealtimeMessages({
    conversationId: conversation.id,
    currentUserId,
    members: conversation.members,
  });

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

  // Keep last_read_at current as new messages arrive while viewing this thread
  const lastMessageId = messages[messages.length - 1]?.id;
  useEffect(() => {
    if (!lastMessageId || lastMessageId.startsWith("temp-")) return;
    const supabase = createClient();
    void markConversationRead(supabase, conversation.id).catch(() => {
      // Non-critical read marker failure
    });
  }, [conversation.id, lastMessageId]);

  return (
    <div
      data-chat-theme={theme}
      className="flex h-full min-h-0 flex-col bg-card"
    >
      <ChatHeader
        conversation={conversation}
        currentUserId={currentUserId}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <MessageList
        messages={messages}
        currentUserId={currentUserId}
        isGroup={isGroup}
        loadingInitial={loadingInitial}
        loadingOlder={loadingOlder}
        hasMore={hasMore}
        error={error}
        onLoadOlder={loadOlderMessages}
        onReply={setReplyingTo}
        onToggleReaction={(messageId, emoji) =>
          void toggleReaction(messageId, emoji)
        }
        onSoftDelete={(messageId) => void softDeleteMessage(messageId)}
        onDismissFailed={dismissFailedMessage}
      />

      <MessageComposer
        conversationId={conversation.id}
        currentUserId={currentUserId}
        replyingTo={replyingTo}
        onCancelReply={() => setReplyingTo(null)}
        onSend={sendMessage}
        onMediaSent={registerSentMessage}
      />

      <ConversationSettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        conversation={conversation}
        currentUserId={currentUserId}
        theme={theme}
        savingTheme={savingTheme}
        onSelectTheme={(nextTheme) => void selectTheme(nextTheme)}
        onUpdated={refreshDetails}
      />
    </div>
  );
}
