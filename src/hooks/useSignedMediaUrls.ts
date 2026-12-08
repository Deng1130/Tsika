"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  getSignedMediaUrl,
  getSignedMediaUrls,
  SIGNED_URL_TTL_SECONDS,
} from "@/services/media.service";

interface CachedSignedUrl {
  url: string;
  expiresAt: number;
}

const EXPIRY_BUFFER_MS = 60 * 1000;
const signedUrlCache = new Map<string, CachedSignedUrl>();

function getValidCachedUrl(path: string): string | null {
  const entry = signedUrlCache.get(path);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt - EXPIRY_BUFFER_MS) {
    signedUrlCache.delete(path);
    return null;
  }
  return entry.url;
}

function setCachedUrl(path: string, url: string) {
  signedUrlCache.set(path, {
    url,
    expiresAt: Date.now() + SIGNED_URL_TTL_SECONDS * 1000,
  });
}

export function useSignedMediaUrls(paths: string[]) {
  const uniquePathsKey = useMemo(() => {
    const unique = Array.from(new Set(paths.filter(Boolean))).sort();
    return unique.join("|");
  }, [paths]);

  const uniquePaths = useMemo(
    () => (uniquePathsKey ? uniquePathsKey.split("|") : []),
    [uniquePathsKey]
  );

  const [urlsByPath, setUrlsByPath] = useState<Record<string, string>>({});
  const [loadingPaths, setLoadingPaths] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (uniquePaths.length === 0) return;

    const missingPaths = uniquePaths.filter((path) => !getValidCachedUrl(path));
    if (missingPaths.length === 0) return;

    let active = true;
    const supabase = createClient();

    Promise.resolve().then(() => {
      if (!active) return;
      setLoadingPaths((prev) => {
        const next = { ...prev };
        for (const p of missingPaths) next[p] = true;
        return next;
      });
    });

    void getSignedMediaUrls(supabase, missingPaths)
      .then((fetchedMap) => {
        if (!active) return;
        const updates: Record<string, string> = {};
        for (const [path, url] of fetchedMap.entries()) {
          setCachedUrl(path, url);
          updates[path] = url;
        }
        if (Object.keys(updates).length > 0) {
          setUrlsByPath((prev) => ({ ...prev, ...updates }));
        }
      })
      .catch(() => {
        // Individual media viewers handle missing/expired URL fallback cleanly
      })
      .finally(() => {
        if (!active) return;
        setLoadingPaths((prev) => {
          const next = { ...prev };
          for (const p of missingPaths) delete next[p];
          return next;
        });
      });

    return () => {
      active = false;
    };
  }, [uniquePaths]);

  const resolvedUrls = useMemo(() => {
    const merged: Record<string, string> = { ...urlsByPath };
    for (const path of uniquePaths) {
      if (!merged[path]) {
        const cached = getValidCachedUrl(path);
        if (cached) merged[path] = cached;
      }
    }
    return merged;
  }, [uniquePaths, urlsByPath]);

  const refreshSignedUrl = useCallback(async (path: string): Promise<string | null> => {
    if (!path) return null;
    signedUrlCache.delete(path);
    setLoadingPaths((prev) => ({ ...prev, [path]: true }));

    try {
      const supabase = createClient();
      const freshUrl = await getSignedMediaUrl(supabase, path);
      if (freshUrl) {
        setCachedUrl(path, freshUrl);
        setUrlsByPath((prev) => ({ ...prev, [path]: freshUrl }));
      }
      return freshUrl;
    } catch {
      return null;
    } finally {
      setLoadingPaths((prev) => {
        const next = { ...prev };
        delete next[path];
        return next;
      });
    }
  }, []);

  return {
    urlsByPath: resolvedUrls,
    loadingPaths,
    refreshSignedUrl,
  };
}
