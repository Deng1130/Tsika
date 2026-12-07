import { redirect } from "next/navigation";
import { UsernameOnboardingForm } from "@/components/auth/UsernameOnboardingForm";
import { ThemeModeToggle } from "@/components/brand/ThemeModeToggle";
import { TsikaLogo } from "@/components/brand/TsikaLogo";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/services/profile.service";

export default async function UsernameOnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await getMyProfile(supabase, user.id);

  if (profile?.username) {
    redirect("/chat");
  }

  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <TsikaLogo size="md" />
          <ThemeModeToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <UsernameOnboardingForm
          userId={user.id}
          initialDisplayName={profile?.display_name ?? null}
        />
      </main>
    </div>
  );
}
