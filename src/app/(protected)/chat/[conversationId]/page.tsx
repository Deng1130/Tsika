import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { ConversationView } from "@/components/chat/ConversationView";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { getConversationDetails } from "@/services/conversation.service";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const details = UUID_REGEX.test(conversationId)
    ? await getConversationDetails(supabase, conversationId, user.id)
    : null;

  if (!details) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
        <div className="max-w-sm space-y-4">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <ShieldAlert className="size-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-semibold">Conversation unavailable</h1>
            <p className="text-sm text-muted-foreground">
              This conversation does not exist or you are not a participant.
            </p>
          </div>
          <Button asChild size="sm">
            <Link href="/chat">Back to conversations</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ConversationView
      initialConversation={details}
      currentUserId={user.id}
    />
  );
}
