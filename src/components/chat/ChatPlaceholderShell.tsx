"use client";

import { useState } from "react";
import { MessageSquarePlus, Search, Settings, ShieldCheck } from "lucide-react";
import { ThemeModeToggle } from "@/components/brand/ThemeModeToggle";
import { TsikaLogo } from "@/components/brand/TsikaLogo";
import { UsernameSearchDialog } from "@/components/chat/UsernameSearchDialog";
import {
  getInitials,
  ProfileSettingsDialog,
} from "@/components/settings/ProfileSettingsDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ProfileRow } from "@/types/profile";

interface ChatPlaceholderShellProps {
  initialProfile: ProfileRow;
}

export function ChatPlaceholderShell({
  initialProfile,
}: ChatPlaceholderShellProps) {
  const [profile, setProfile] = useState<ProfileRow>(initialProfile);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <TsikaLogo size="md" />
            <Badge variant="secondary" className="hidden sm:inline-flex">
              Phase 03 Auth Ready
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSearchOpen(true)}
            >
              <Search className="size-4" />
              <span className="hidden sm:inline">Find @username</span>
            </Button>

            <ThemeModeToggle />

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setProfileOpen(true)}
              className="gap-2 pl-1.5 pr-2.5"
            >
              <Avatar className="size-7">
                {profile.avatar_url && (
                  <AvatarImage
                    src={profile.avatar_url}
                    alt={profile.display_name || profile.username || "Profile"}
                  />
                )}
                <AvatarFallback className="text-xs">
                  {getInitials(profile.display_name, profile.username)}
                </AvatarFallback>
              </Avatar>
              <span className="hidden font-mono text-xs sm:inline">
                @{profile.username}
              </span>
              <Settings className="size-3.5 text-muted-foreground" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 py-12 sm:px-6">
        <Card className="w-full max-w-xl shadow-sm">
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <MessageSquarePlus className="size-6" />
            </div>
            <CardTitle className="text-2xl font-bold">
              Welcome, {profile.display_name || `@${profile.username}`}!
            </CardTitle>
            <CardDescription>
              You&apos;re signed in as{" "}
              <span className="font-mono font-medium text-foreground">
                @{profile.username}
              </span>
              . Conversations and real-time messaging arrive in Phases 04–05.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
              <p className="mb-1 flex items-center gap-1.5 font-medium text-foreground">
                <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                Privacy &amp; Identity Active
              </p>
              <p>
                Your account is protected by Row Level Security. Other users can
                discover you only by your public{" "}
                <span className="font-mono">@username</span> — never by your
                email address.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="default"
                className="flex-1"
                onClick={() => setSearchOpen(true)}
              >
                <Search className="size-4" />
                Test @username Search
              </Button>
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setProfileOpen(true)}
              >
                <Settings className="size-4" />
                Edit Profile &amp; Avatar
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>

      <ProfileSettingsDialog
        open={profileOpen}
        onOpenChange={setProfileOpen}
        profile={profile}
        onProfileUpdated={setProfile}
      />

      <UsernameSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
