import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";

import { Stella } from "@/components/stella/Stella";
import {
  accountQueryOptions,
  threadQueryOptions,
  threadsQueryOptions,
} from "@/lib/stella/history.queries";

export const Route = createFileRoute("/_authenticated/chat/$threadId")({
  loader: async ({ context, params }) => {
    const thread = await context.queryClient.ensureQueryData(threadQueryOptions(params.threadId));
    if (!thread) throw notFound();
    await Promise.all([
      context.queryClient.ensureQueryData(threadsQueryOptions()),
      context.queryClient.ensureQueryData(accountQueryOptions()),
    ]);
    return thread;
  },
  head: ({ loaderData }) => {
    const title = loaderData?.title ?? "Conversation";
    const description = `Continue your private Stella conversation: ${title}.`;
    return {
      meta: [
        { title: `${title} · Stella` },
        { name: "description", content: description },
        { property: "og:title", content: `${title} · Stella` },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "noindex,nofollow" },
      ],
    };
  },
  component: ThreadPage,
  errorComponent: ({ error }) => (
    <main className="grid min-h-screen place-items-center bg-background px-6 text-foreground">
      <div className="text-center">
        <h1 className="text-xl font-semibold">This conversation couldn't load</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {error instanceof Error ? error.message : "Please try again."}
        </p>
        <Link
          to="/chat"
          className="mt-5 inline-flex rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Back to conversations
        </Link>
      </div>
    </main>
  ),
  notFoundComponent: () => (
    <main className="grid min-h-screen place-items-center bg-background px-6 text-foreground">
      <div className="text-center">
        <h1 className="text-xl font-semibold">Conversation not found</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          It may have been deleted or belongs to another account.
        </p>
        <Link
          to="/chat"
          className="mt-5 inline-flex rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Back to conversations
        </Link>
      </div>
    </main>
  ),
});

function ThreadPage() {
  const { threadId } = Route.useParams();
  const { data: thread } = useSuspenseQuery(threadQueryOptions(threadId));
  const { data: threads } = useSuspenseQuery(threadsQueryOptions());
  const { data: account } = useSuspenseQuery(accountQueryOptions());
  if (!thread) throw notFound();
  return <Stella key={threadId} thread={thread} threads={threads} account={account} />;
}
