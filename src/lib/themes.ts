import type { ConversationTheme } from "@/types/chat";

export interface ThemePaletteTokens {
  bubbleBg: string;
  bubbleText: string;
  accent: string;
  accentForeground: string;
  accentSoft: string;
  ring: string;
}

export interface ConversationThemeDefinition {
  id: ConversationTheme;
  label: string;
  swatch: string;
  light: ThemePaletteTokens;
  dark: ThemePaletteTokens;
}

export const DEFAULT_CONVERSATION_THEME: ConversationTheme = "blue";

export const CONVERSATION_THEMES: readonly ConversationThemeDefinition[] = [
  {
    id: "blue",
    label: "Cobalt Blue",
    swatch: "#2563EB",
    light: {
      bubbleBg: "#2563EB",
      bubbleText: "#FFFFFF",
      accent: "#2563EB",
      accentForeground: "#FFFFFF",
      accentSoft: "rgba(37, 99, 235, 0.12)",
      ring: "#2563EB",
    },
    dark: {
      bubbleBg: "#1D4ED8",
      bubbleText: "#FFFFFF",
      accent: "#3B82F6",
      accentForeground: "#FFFFFF",
      accentSoft: "rgba(59, 130, 246, 0.18)",
      ring: "#3B82F6",
    },
  },
  {
    id: "purple",
    label: "Royal Violet",
    swatch: "#7C3AED",
    light: {
      bubbleBg: "#7C3AED",
      bubbleText: "#FFFFFF",
      accent: "#7C3AED",
      accentForeground: "#FFFFFF",
      accentSoft: "rgba(124, 58, 237, 0.12)",
      ring: "#7C3AED",
    },
    dark: {
      bubbleBg: "#6D28D9",
      bubbleText: "#FFFFFF",
      accent: "#8B5CF6",
      accentForeground: "#FFFFFF",
      accentSoft: "rgba(139, 92, 246, 0.18)",
      ring: "#8B5CF6",
    },
  },
  {
    id: "pink",
    label: "Berry Rose",
    swatch: "#DB2777",
    light: {
      bubbleBg: "#DB2777",
      bubbleText: "#FFFFFF",
      accent: "#DB2777",
      accentForeground: "#FFFFFF",
      accentSoft: "rgba(219, 39, 119, 0.12)",
      ring: "#DB2777",
    },
    dark: {
      bubbleBg: "#BE185D",
      bubbleText: "#FFFFFF",
      accent: "#EC4899",
      accentForeground: "#FFFFFF",
      accentSoft: "rgba(236, 72, 153, 0.18)",
      ring: "#EC4899",
    },
  },
  {
    id: "green",
    label: "Emerald Mint",
    swatch: "#059669",
    light: {
      bubbleBg: "#047857",
      bubbleText: "#FFFFFF",
      accent: "#047857",
      accentForeground: "#FFFFFF",
      accentSoft: "rgba(4, 120, 87, 0.12)",
      ring: "#047857",
    },
    dark: {
      bubbleBg: "#065F46",
      bubbleText: "#FFFFFF",
      accent: "#10B981",
      accentForeground: "#FFFFFF",
      accentSoft: "rgba(16, 185, 129, 0.18)",
      ring: "#10B981",
    },
  },
  {
    id: "orange",
    label: "Amber Flame",
    swatch: "#EA580C",
    light: {
      bubbleBg: "#C2410C",
      bubbleText: "#FFFFFF",
      accent: "#C2410C",
      accentForeground: "#FFFFFF",
      accentSoft: "rgba(194, 65, 12, 0.12)",
      ring: "#C2410C",
    },
    dark: {
      bubbleBg: "#9A3412",
      bubbleText: "#FFFFFF",
      accent: "#F97316",
      accentForeground: "#FFFFFF",
      accentSoft: "rgba(249, 115, 22, 0.18)",
      ring: "#F97316",
    },
  },
  {
    id: "red",
    label: "Crimson Coral",
    swatch: "#DC2626",
    light: {
      bubbleBg: "#DC2626",
      bubbleText: "#FFFFFF",
      accent: "#DC2626",
      accentForeground: "#FFFFFF",
      accentSoft: "rgba(220, 38, 38, 0.12)",
      ring: "#DC2626",
    },
    dark: {
      bubbleBg: "#B91C1C",
      bubbleText: "#FFFFFF",
      accent: "#EF4444",
      accentForeground: "#FFFFFF",
      accentSoft: "rgba(239, 68, 68, 0.18)",
      ring: "#EF4444",
    },
  },
] as const;

const THEME_MAP: Record<ConversationTheme, ConversationThemeDefinition> =
  Object.fromEntries(CONVERSATION_THEMES.map((t) => [t.id, t])) as Record<
    ConversationTheme,
    ConversationThemeDefinition
  >;

export function isValidConversationTheme(
  value: unknown
): value is ConversationTheme {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(THEME_MAP, value)
  );
}

export function normalizeConversationTheme(
  value: unknown
): ConversationTheme {
  return isValidConversationTheme(value) ? value : DEFAULT_CONVERSATION_THEME;
}

export function getConversationThemeConfig(
  theme?: ConversationTheme | null
): ConversationThemeDefinition {
  return THEME_MAP[normalizeConversationTheme(theme)];
}
