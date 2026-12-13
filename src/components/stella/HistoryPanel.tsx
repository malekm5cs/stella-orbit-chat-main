import { Link } from "@tanstack/react-router";
import { LogOut, MessageSquareText, Plus, Trash2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { AccountProfile, ThreadSummary } from "@/lib/stella/history.types";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  threads: ThreadSummary[];
  activeThreadId: string;
  account: AccountProfile;
  onNewChat: () => void;
  onDeleteThread: (threadId: string) => void;
  onSignOut: () => void;
};

function formatDate(value: string): string {
  const date = new Date(value);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
  }
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

export function HistoryPanel({
  open,
  onOpenChange,
  threads,
  activeThreadId,
  account,
  onNewChat,
  onDeleteThread,
  onSignOut,
}: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="stella-history-panel w-full gap-0 border-r border-hairline bg-background p-0 sm:max-w-sm"
      >
        <SheetHeader className="border-b border-hairline px-5 pb-5 pt-6 text-left">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Your space
          </p>
          <SheetTitle className="mt-1 text-2xl font-semibold tracking-[-0.03em]">
            Conversations
          </SheetTitle>
          <SheetDescription>Private threads synced to your account.</SheetDescription>
        </SheetHeader>

        <div className="p-4">
          <Button className="h-11 w-full rounded-xl" onClick={onNewChat}>
            <Plus className="size-4" aria-hidden />
            New conversation
          </Button>
        </div>

        <nav
          aria-label="Chat history"
          className="stella-history-list min-h-0 flex-1 overflow-y-auto px-3 pb-4"
        >
          {threads.length === 0 ? (
            <div className="grid h-full min-h-40 place-content-center px-6 text-center">
              <MessageSquareText className="mx-auto size-5 text-muted-foreground" aria-hidden />
              <p className="mt-3 text-sm font-medium">No conversations yet</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Start a new thread and it will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {threads.map((thread) => {
                const active = thread.id === activeThreadId;
                return (
                  <div
                    key={thread.id}
                    className={cn(
                      "stella-history-row group flex items-center gap-1 rounded-xl border",
                      active
                        ? "border-orb/30 bg-orb/10"
                        : "border-transparent hover:bg-secondary/35",
                    )}
                  >
                    <Link
                      to="/chat/$threadId"
                      params={{ threadId: thread.id }}
                      onClick={() => onOpenChange(false)}
                      className="min-w-0 flex-1 rounded-xl px-3 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-current={active ? "page" : undefined}
                    >
                      <span className="block truncate text-sm font-medium text-foreground">
                        {thread.title}
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {formatDate(thread.updatedAt)}
                      </span>
                    </Link>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Delete ${thread.title}`}
                          className="mr-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground opacity-60 transition hover:bg-destructive/10 hover:text-destructive hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
                          <AlertDialogDescription>
                            “{thread.title}” and all its messages will be permanently removed from
                            your account.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Keep conversation</AlertDialogCancel>
                          <AlertDialogAction onClick={() => onDeleteThread(thread.id)}>
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                );
              })}
            </div>
          )}
        </nav>

        <footer className="border-t border-hairline p-4">
          <div className="flex items-center gap-3 rounded-2xl bg-secondary/25 p-3">
            {account.avatarUrl ? (
              <img src={account.avatarUrl} alt="" className="size-9 rounded-full" />
            ) : (
              <div className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-sm font-semibold text-background">
                {(account.displayName || account.email || "S").charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {account.displayName || "Your account"}
              </p>
              <p className="truncate text-xs text-muted-foreground">{account.email}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-muted-foreground transition hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <LogOut className="size-4" aria-hidden />
            </button>
          </div>
        </footer>
      </SheetContent>
    </Sheet>
  );
}
