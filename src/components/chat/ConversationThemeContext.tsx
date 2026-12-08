"use client";

import { createContext, useContext } from "react";
import type { ConversationTheme } from "@/types/chat";

interface ConversationThemeContextValue {
  notifyThemeUpdated: (conversationId: string, theme: ConversationTheme) => void;
}

const ConversationThemeContext = createContext<ConversationThemeContextValue>({
  notifyThemeUpdated: () => {},
});

export const ConversationThemeProvider = ConversationThemeContext.Provider;

export function useConversationThemeSync() {
  return useContext(ConversationThemeContext);
}
