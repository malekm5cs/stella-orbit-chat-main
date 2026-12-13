import { Outlet, createFileRoute } from "@tanstack/react-router";

import { accountQueryOptions, threadsQueryOptions } from "@/lib/stella/history.queries";

export const Route = createFileRoute("/_authenticated/chat")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(threadsQueryOptions()),
      context.queryClient.ensureQueryData(accountQueryOptions()),
    ]);
  },
  component: () => <Outlet />,
  errorComponent: ({ error }) => (
    <main className="grid min-h-screen place-items-center bg-background px-6 text-foreground">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">Your conversations couldn't load</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {error instanceof Error ? error.message : "Please try again in a moment."}
        </p>
      </div>
    </main>
  ),
  notFoundComponent: () => (
    <main className="grid min-h-screen place-items-center bg-background px-6 text-foreground">
      <p>That conversation could not be found.</p>
    </main>
  ),
});
