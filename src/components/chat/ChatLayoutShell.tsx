"use client";

import { useCallback, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { cn } from "cn";
import { ConversationSidebar } from "@/components/chat/ConversationSidebar";
import { ConversationThemeProvider } from "@/components/chat/ConversationThemeContext";
import { useConversationsInbox } from "@/hooks/useConversationsInbox";
import type { ConversationSummary, ConversationTheme } from "@/types/chat";
import type { ProfileRow } from "@/types/profile";

interface ChatLayoutShellProps {
  initialProfile: ProfileRow;
  initialConversations: ConversationSummary[];
  children: React.ReactNode;
}

export function ChatLayoutShell({
  initialProfile,
  initialConversations,
  children,
}: ChatLayoutShellProps) {
  const params = useParams<{ conversationId?: string }>();
  const activeConversationId = params?.conversationId;

  const [profile, setProfile] = useState<ProfileRow>(initialProfile);
  const { conversations, refresh } = useConversationsInbox(
    profile.id,
    initialConversations
  );
  const [themeOverrides, setThemeOverrides] = useState<
    Record<string, ConversationTheme>
  >({});

  const notifyThemeUpdated = useCallback(
    (conversationId: string, theme: ConversationTheme) => {
      setThemeOverrides((prev) => ({
        ...prev,
        [conversationId]: theme,
      }));
    },
    []
  );

  const themedConversations = useMemo(
    () =>
      conversations.map((conv) => ({
        ...conv,
        theme: themeOverrides[conv.id] ?? conv.theme,
      })),
    [conversations, themeOverrides]
  );

  const hasActiveConversation = Boolean(activeConversationId);

  return (
    <ConversationThemeProvider value={{ notifyThemeUpdated }}>
      <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
        {/* Sidebar: full-width on mobile /chat, fixed 320-360px on desktop */}
        <div
          className={cn(
            "h-full shrink-0 border-r border-border md:flex md:w-80 lg:w-90",
            hasActiveConversation ? "hidden" : "flex w-full"
          )}
        >
          <ConversationSidebar
            profile={profile}
            onProfileUpdated={setProfile}
            conversations={themedConversations}
            activeConversationId={activeConversationId}
            onRefresh={refresh}
          />
        </div>

        {/* Main Content Area: hidden on mobile /chat, full-width on mobile /chat/[id], flex-1 on desktop */}
        <main
          className={cn(
            "min-h-0 min-w-0 flex-1 flex-col bg-card",
            hasActiveConversation ? "flex w-full" : "hidden md:flex"
          )}
        >
          {children}
        </main>
      </div>
    </ConversationThemeProvider>
  );
}
