import { describe, expect, it } from "vitest";

import { threadQueryOptions } from "@/lib/stella/history.queries";
import { DEFAULT_SETTINGS, mergeSettings } from "@/lib/stella/settings";

describe("conversation history", () => {
  it("uses a separate cache key for every dedicated thread URL", () => {
    const first = threadQueryOptions("11111111-1111-4111-8111-111111111111");
    const second = threadQueryOptions("22222222-2222-4222-8222-222222222222");

    expect(first.queryKey).toEqual(["stella", "thread", "11111111-1111-4111-8111-111111111111"]);
    expect(second.queryKey).toEqual(["stella", "thread", "22222222-2222-4222-8222-222222222222"]);
    expect(first.queryKey).not.toEqual(second.queryKey);
  });

  it("restores synced Stella preferences while preserving new defaults", () => {
    const restored = mergeSettings({ name: "Ada", orbColor: "#8fd3ff" });

    expect(restored.name).toBe("Ada");
    expect(restored.orbColor).toBe("#8fd3ff");
    expect(restored.interactionMode).toBe(DEFAULT_SETTINGS.interactionMode);
  });

  it("keeps tutorial completion in synced account preferences", () => {
    expect(DEFAULT_SETTINGS.tutorialCompleted).toBe(false);
    expect(mergeSettings({ tutorialCompleted: true }).tutorialCompleted).toBe(true);
  });
});
