import { redirect } from "next/navigation";
import { ChatLayoutShell } from "@/components/chat/ChatLayoutShell";
import { createClient } from "@/lib/supabase/server";
import { listUserConversations } from "@/services/conversation.service";
import { getMyProfile } from "@/services/profile.service";

export default async function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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

  const conversations = await listUserConversations(supabase, user.id);

  return (
    <ChatLayoutShell
      initialProfile={profile}
      initialConversations={conversations}
    >
      {children}
    </ChatLayoutShell>
  );
}
