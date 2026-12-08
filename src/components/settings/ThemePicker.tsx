"use client";

import { Check, Palette } from "lucide-react";
import { CONVERSATION_THEMES } from "@/lib/themes";
import { cn } from "cn";
import type { ConversationTheme } from "@/types/chat";

interface ThemePickerProps {
  value: ConversationTheme;
  onChange: (theme: ConversationTheme) => void;
  disabled?: boolean;
  isGroup?: boolean;
}

export function ThemePicker({
  value,
  onChange,
  disabled = false,
  isGroup = false,
}: ThemePickerProps) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/25 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Palette className="size-4 text-[var(--chat-accent)]" />
          <h3 className="text-sm font-semibold">Chat Theme</h3>
        </div>
        {isGroup && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            Only visible to you
          </span>
        )}
      </div>

      <div
        role="radiogroup"
        aria-label="Conversation accent theme"
        className="grid grid-cols-3 gap-2"
      >
        {CONVERSATION_THEMES.map((item) => {
          const isSelected = value === item.id;

          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`${item.label} theme`}
              disabled={disabled}
              onClick={() => onChange(item.id)}
              className={cn(
                "group flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                isSelected
                  ? "border-foreground/30 bg-background shadow-xs ring-1 ring-foreground/15"
                  : "border-transparent bg-background/50 hover:border-border hover:bg-background"
              )}
            >
              <span
                className="flex size-8 items-center justify-center rounded-full shadow-xs ring-2 ring-background transition-transform group-hover:scale-105"
                style={{ backgroundColor: item.swatch }}
              >
                {isSelected && (
                  <Check
                    className="size-4 text-white drop-shadow-xs"
                    strokeWidth={3}
                  />
                )}
              </span>
              <span className="w-full truncate text-[11px] font-medium text-foreground">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
