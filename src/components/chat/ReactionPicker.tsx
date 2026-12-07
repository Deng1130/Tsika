"use client";

import { useState } from "react";
import { SmilePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const QUICK_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

const EXTENDED_EMOJIS = [
  "👍",
  "❤️",
  "😂",
  "😮",
  "😢",
  "🙏",
  "🔥",
  "👏",
  "🎉",
  "💯",
  "😍",
  "🤔",
  "🙌",
  "✨",
  "👀",
  "💪",
  "🚀",
  "😎",
];

interface ReactionPickerProps {
  onSelectEmoji: (emoji: string) => void;
  disabled?: boolean;
}

export function ReactionPicker({
  onSelectEmoji,
  disabled = false,
}: ReactionPickerProps) {
  const [open, setOpen] = useState(false);

  const handlePick = (emoji: string) => {
    onSelectEmoji(emoji);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          disabled={disabled}
          aria-label="Add reaction"
          title="React"
          className="text-muted-foreground hover:text-foreground"
        >
          <SmilePlus className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="center" className="w-60 p-2">
        <div className="mb-1.5 flex items-center justify-between border-b border-border pb-1.5">
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => handlePick(emoji)}
              className="flex size-8 items-center justify-center rounded-lg text-base transition-transform hover:scale-110 hover:bg-muted"
              aria-label={`React with ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-6 gap-1">
          {EXTENDED_EMOJIS.slice(QUICK_EMOJIS.length).map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => handlePick(emoji)}
              className="flex size-8 items-center justify-center rounded-lg text-base transition-transform hover:scale-110 hover:bg-muted"
              aria-label={`React with ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
