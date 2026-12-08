"use client";

import { useRef, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

interface MessageMediaViewerProps {
  messageType: "image" | "video";
  mediaPath: string;
  signedUrl?: string;
  loading?: boolean;
  onRefreshUrl?: (path: string) => Promise<string | null>;
}

export function MessageMediaViewer({
  messageType,
  mediaPath,
  signedUrl,
  loading = false,
  onRefreshUrl,
}: MessageMediaViewerProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [prevUrl, setPrevUrl] = useState<string | undefined>(signedUrl);
  const autoRetriedRef = useRef(false);

  if (signedUrl !== prevUrl) {
    setPrevUrl(signedUrl);
    if (signedUrl) {
      setHasError(false);
    }
  }

  const handleMediaError = async () => {
    if (!autoRetriedRef.current && onRefreshUrl) {
      autoRetriedRef.current = true;
      const freshUrl = await onRefreshUrl(mediaPath);
      if (freshUrl) {
        setHasError(false);
        return;
      }
    }
    setHasError(true);
  };

  const handleManualReload = async () => {
    if (!onRefreshUrl) return;
    setHasError(false);
    const freshUrl = await onRefreshUrl(mediaPath);
    if (!freshUrl) {
      setHasError(true);
    }
  };

  if (loading && !signedUrl) {
    return (
      <Skeleton className="h-44 w-[240px] rounded-xl sm:w-[280px]" />
    );
  }

  if (hasError || !signedUrl) {
    return (
      <div className="flex w-[220px] flex-col items-center justify-center gap-2 rounded-xl border border-border/60 bg-background/60 p-4 text-center text-xs text-muted-foreground sm:w-[260px]">
        <AlertCircle className="size-5 text-destructive" />
        <span>Unable to load {messageType}.</span>
        {onRefreshUrl && (
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => void handleManualReload()}
          >
            <RefreshCw className="mr-1 size-3" />
            Reload
          </Button>
        )}
      </div>
    );
  }

  if (messageType === "video") {
    return (
      <video
        src={signedUrl}
        controls
        preload="metadata"
        playsInline
        onError={() => void handleMediaError()}
        className="max-h-[320px] w-full max-w-[280px] rounded-xl bg-black sm:max-w-[340px]"
      />
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setLightboxOpen(true)}
        className="block overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="View full-size photo"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={signedUrl}
          alt="Shared photo"
          onError={() => void handleMediaError()}
          className="max-h-[320px] w-full max-w-[280px] cursor-zoom-in rounded-xl object-cover sm:max-w-[340px]"
        />
      </button>

      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="max-w-[92vw] border-none bg-black/95 p-2 sm:max-w-4xl">
          <DialogTitle className="sr-only">Photo Preview</DialogTitle>
          <div className="flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={signedUrl}
              alt="Shared photo full size"
              className="max-h-[85vh] max-w-full rounded-lg object-contain"
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
