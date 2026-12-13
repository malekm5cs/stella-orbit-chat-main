import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { generateStellaReply } from "./reply.server";

// Limits keep a public, sign-in-free endpoint from being used for oversized requests.
const requestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(8000),
      }),
    )
    .min(1)
    .max(20),
  profile: z.object({
    name: z.string().max(60),
    personality: z.enum(["Precise", "Friendly", "Direct", "Calm", "Playful"]),
    length: z.enum(["Short", "Balanced", "Detailed"]),
    language: z.string().min(1).max(40),
    customInstructions: z.string().max(2000),
    proactive: z.boolean(),
  }),
});

/** Stella's built-in AI service: the Gemini key stays on the server. */
export const generateReply = createServerFn({ method: "POST" })
  .inputValidator((d) => requestSchema.parse(d))
  .handler(async ({ data }) =>
    generateStellaReply(data.messages, data.profile, process.env["GEMINI_API_KEY"]),
  );
