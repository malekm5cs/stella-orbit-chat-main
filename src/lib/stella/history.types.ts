import type { Json } from "@/integrations/supabase/types";

import type { ChatMessage } from "./settings";

export type ThreadSummary = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
};

export type ThreadData = ThreadSummary & {
  messages: ChatMessage[];
};

export type AccountProfile = {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  preferences: Json;
};
