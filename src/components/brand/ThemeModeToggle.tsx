"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

/**
 * Compact Light/Dark toggle that flips the currently rendered appearance
 * and automatically reverts to "system" when the target matches the OS theme.
 * Uses CSS dark: utilities for the icon so SSR and hydration match with zero warnings.
 */
export function ThemeModeToggle() {
  const { resolvedTheme, systemTheme, setTheme } = useTheme();

  function handleToggle() {
    const nextScheme = resolvedTheme === "dark" ? "light" : "dark";
    if (systemTheme && nextScheme === systemTheme) {
      setTheme("system");
      return;
    }
    setTheme(nextScheme);
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={handleToggle}
      aria-label="Toggle color theme"
      title="Toggle Light / Dark theme"
      className="relative cursor-pointer"
    >
      <Sun className="size-4 scale-100 rotate-0 transition-transform dark:scale-0 dark:-rotate-90" />
      <Moon className="absolute size-4 scale-0 rotate-90 transition-transform dark:scale-100 dark:rotate-0" />
      <span className="sr-only">Toggle color theme</span>
    </Button>
  );
}
