import { createFileRoute, redirect } from "@tanstack/react-router";

import { createThread, getThreads } from "@/lib/stella/history.functions";

export const Route = createFileRoute("/_authenticated/chat/")({
  loader: async () => {
    const threads = await getThreads();
    const latest = threads[0] ?? (await createThread({ data: {} }));
    throw redirect({ to: "/chat/$threadId", params: { threadId: latest.id }, replace: true });
  },
  component: () => null,
  errorComponent: ({ error }) => (
    <main className="grid min-h-screen place-items-center bg-background px-6 text-foreground">
      <p role="alert">
        {error instanceof Error ? error.message : "Unable to open your conversations."}
      </p>
    </main>
  ),
  notFoundComponent: () => null,
});
