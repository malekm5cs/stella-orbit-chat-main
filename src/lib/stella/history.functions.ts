import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

import type { AccountProfile, ThreadData, ThreadSummary } from "./history.types";
import { mergeSettings } from "./settings";

const threadIdSchema = z.string().uuid();

function summary(row: {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}): ThreadSummary {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const getThreads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ThreadSummary[]> => {
    const { data, error } = await context.supabase
      .from("threads")
      .select("id, title, created_at, updated_at")
      .order("updated_at", { ascending: false });
    if (error) {
      console.error("Could not list conversation threads", error.message);
      throw new Error("Your conversation history couldn't be loaded.");
    }
    return data.map(summary);
  });

export const getThread = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { threadId: string }) => ({
    threadId: threadIdSchema.parse(data.threadId),
  }))
  .handler(async ({ context, data }): Promise<ThreadData | null> => {
    const { data: thread, error: threadError } = await context.supabase
      .from("threads")
      .select("id, title, created_at, updated_at")
      .eq("id", data.threadId)
      .maybeSingle();
    if (threadError) {
      console.error("Could not load conversation thread", threadError.message);
      throw new Error("This conversation couldn't be loaded.");
    }
    if (!thread) return null;

    const { data: messages, error: messagesError } = await context.supabase
      .from("messages")
      .select("role, content")
      .eq("thread_id", data.threadId)
      .order("created_at", { ascending: true });
    if (messagesError) {
      console.error("Could not load conversation messages", messagesError.message);
      throw new Error("This conversation's messages couldn't be loaded.");
    }

    return {
      ...summary(thread),
      messages: messages.map((message) => ({
        role: message.role === "user" ? "user" : "assistant",
        content: message.content,
      })),
    };
  });

export const createThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { title?: string } | undefined) => ({
    title: data?.title?.trim().slice(0, 80) || "New conversation",
  }))
  .handler(async ({ context, data }): Promise<ThreadSummary> => {
    const { data: thread, error } = await context.supabase
      .from("threads")
      .insert({ user_id: context.userId, title: data.title })
      .select("id, title, created_at, updated_at")
      .single();
    if (error) {
      console.error("Could not create conversation thread", error.message);
      throw new Error("A new conversation couldn't be created.");
    }
    return summary(thread);
  });

export const deleteThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { threadId: string }) => ({
    threadId: threadIdSchema.parse(data.threadId),
  }))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.from("threads").delete().eq("id", data.threadId);
    if (error) {
      console.error("Could not delete conversation thread", error.message);
      throw new Error("This conversation couldn't be deleted.");
    }
    return { ok: true };
  });

export const appendMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { threadId: string; role: "user" | "assistant"; content: string }) => ({
    threadId: threadIdSchema.parse(data.threadId),
    role: z.enum(["user", "assistant"]).parse(data.role),
    content: z.string().trim().min(1).max(20_000).parse(data.content),
  }))
  .handler(async ({ context, data }) => {
    const { data: thread, error: threadError } = await context.supabase
      .from("threads")
      .select("title")
      .eq("id", data.threadId)
      .single();
    if (threadError) {
      console.error("Could not verify conversation thread", threadError.message);
      throw new Error("This conversation is no longer available.");
    }

    const { error: messageError } = await context.supabase.from("messages").insert({
      thread_id: data.threadId,
      role: data.role,
      content: data.content,
    });
    if (messageError) {
      console.error("Could not save conversation message", messageError.message);
      throw new Error("The message couldn't be saved to your account.");
    }

    const title =
      data.role === "user" && thread.title === "New conversation"
        ? data.content.slice(0, 60)
        : thread.title;
    const { error: updateError } = await context.supabase
      .from("threads")
      .update({ title, updated_at: new Date().toISOString() })
      .eq("id", data.threadId);
    if (updateError) {
      console.error("Could not update conversation activity", updateError.message);
      throw new Error("The message was saved, but the conversation activity couldn't be updated.");
    }
    return { ok: true };
  });

export const clearThreadMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { threadId: string }) => ({
    threadId: threadIdSchema.parse(data.threadId),
  }))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("messages")
      .delete()
      .eq("thread_id", data.threadId);
    if (error) {
      console.error("Could not clear conversation", error.message);
      throw new Error("This conversation couldn't be cleared.");
    }
    return { ok: true };
  });

export const getAccountProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AccountProfile> => {
    const { data: initialProfile, error } = await context.supabase
      .from("profiles")
      .select("id, display_name, avatar_url, preferences")
      .eq("id", context.userId)
      .maybeSingle();
    let profile = initialProfile;
    if (error) {
      console.error("Could not load account profile", error.message);
      throw new Error("Your account profile couldn't be loaded.");
    }
    if (!profile) {
      const inserted = await context.supabase
        .from("profiles")
        .insert({ id: context.userId })
        .select("id, display_name, avatar_url, preferences")
        .single();
      if (inserted.error) {
        console.error("Could not initialize account profile", inserted.error.message);
        throw new Error("Your account profile couldn't be initialized.");
      }
      profile = inserted.data;
    }
    return {
      id: profile.id,
      email: typeof context.claims["email"] === "string" ? context.claims["email"] : "",
      displayName: profile.display_name,
      avatarUrl: profile.avatar_url,
      preferences: profile.preferences,
    };
  });

export const saveAccountPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { displayName: string; preferences: unknown }) => ({
    displayName: z.string().trim().max(60).parse(data.displayName),
    preferences: mergeSettings(data.preferences),
  }))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({
        display_name: data.displayName,
        preferences: data.preferences as NonNullable<Json>,
        updated_at: new Date().toISOString(),
      })
      .eq("id", context.userId);
    if (error) {
      console.error("Could not sync account preferences", error.message);
      throw new Error("Your preferences couldn't be synced.");
    }
    return { ok: true };
  });
