import { CheckCircle2, Clock, Layers, ShieldCheck } from "lucide-react";
import { ThemeModeToggle } from "@/components/brand/ThemeModeToggle";
import { TsikaLogo } from "@/components/brand/TsikaLogo";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { hasSupabaseEnv } from "@/lib/env";

export default function HomePage() {
  const supabaseConfigured = hasSupabaseEnv();

  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <TsikaLogo size="md" />
          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
              Phase 02 Foundation
            </span>
            <ThemeModeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-6 px-4 py-12 sm:px-6">
        <section className="space-y-3">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <Layers className="size-3.5 text-primary" />
            Next.js App Router · TypeScript · Tailwind CSS · Supabase
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Welcome to Tsika
          </h1>
          <p className="max-w-2xl text-base text-muted-foreground">
            Your core application shell, design tokens, Light/Dark theme
            provider, and Supabase SSR infrastructure are initialized and ready
            for Phase 03 authentication and user profiles.
          </p>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                Frontend &amp; Theme Shell
              </CardTitle>
              <CardDescription>
                App Router, shadcn/ui Radix primitives, and Plus Jakarta Sans +
                Geist Mono typography.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Use the Sun/Moon toggle in the top right to verify Light and Dark
              surfaces across reloads without hydration warnings.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {supabaseConfigured ? (
                  <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Clock className="size-4 text-amber-600 dark:text-amber-400" />
                )}
                Supabase Connection
              </CardTitle>
              <CardDescription>
                {supabaseConfigured
                  ? "Public Supabase environment variables are configured."
                  : "Waiting for your .env.local Supabase project keys."}
              </CardDescription>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {supabaseConfigured ? (
                <span>
                  Browser, Server Component, and Middleware SSR helpers are
                  ready for Phase 03.
                </span>
              ) : (
                <span>
                  Copy <code className="font-mono">.env.example</code> to{" "}
                  <code className="font-mono">.env.local</code> and add your
                  Supabase Project URL and anon key.
                </span>
              )}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
