import { createFileRoute, redirect } from "@tanstack/react-router";

const DESCRIPTION = "Stella is your private voice and chat assistant with synced conversations.";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/chat" });
  },
  head: () => ({
    meta: [
      { title: "Stella" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Stella" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => null,
});
