"use client";

import { useRef } from "react";
import { ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  MEDIA_ACCEPT_ATTRIBUTE,
  validateMediaFile,
  type MediaKind,
} from "@/lib/validations/media.schema";

interface MediaPickerButtonProps {
  disabled?: boolean;
  onFileSelected: (file: File, kind: MediaKind) => void;
}

export function MediaPickerButton({
  disabled = false,
  onFileSelected,
}: MediaPickerButtonProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so picking the same file again triggers onChange
    e.target.value = "";
    if (!file) return;

    const validation = validateMediaFile(file);
    if (!validation.ok) {
      toast.error(validation.error);
      return;
    }

    onFileSelected(file, validation.kind);
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={MEDIA_ACCEPT_ATTRIBUTE}
        onChange={handleChange}
        className="sr-only"
        aria-label="Attach photo or video"
        disabled={disabled}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        aria-label="Attach photo or video"
        title="Attach photo or video (max 15 MB)"
        className="size-10 shrink-0 rounded-xl text-muted-foreground hover:text-foreground"
      >
        <ImagePlus className="size-5" />
      </Button>
    </>
  );
}
