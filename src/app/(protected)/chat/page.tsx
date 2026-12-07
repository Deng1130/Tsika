import { redirect } from "next/navigation";
import { ChatPlaceholderShell } from "@/components/chat/ChatPlaceholderShell";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/services/profile.service";

export default async function ChatPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await getMyProfile(supabase, user.id);

  if (!profile?.username) {
    redirect("/onboarding/username");
  }

  return <ChatPlaceholderShell initialProfile={profile} />;
}
