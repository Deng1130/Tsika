import { MessageSquareText, ShieldCheck } from "lucide-react";

export default function ChatIndexPage() {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
      <div className="max-w-md space-y-4">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <MessageSquareText className="size-7" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold tracking-tight">
            Select or start a conversation
          </h1>
          <p className="text-sm text-muted-foreground">
            Choose an existing chat from the sidebar, click{" "}
            <span className="font-medium text-foreground">New Chat</span> to
            find someone by <span className="font-mono">@username</span>, or
            create a{" "}
            <span className="font-medium text-foreground">New Group</span>.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
          Protected by Row Level Security
        </div>
      </div>
    </div>
  );
}
