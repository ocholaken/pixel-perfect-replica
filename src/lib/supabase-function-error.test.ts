import { describe, expect, it } from "vitest";
import { getSupabaseFunctionErrorMessage } from "./supabase-function-error";

describe("getSupabaseFunctionErrorMessage", () => {
  it("uses the error returned by an Edge Function response", async () => {
    const error = {
      context: new Response(JSON.stringify({ error: "The order could not be loaded." }), {
        status: 500,
      }),
    };

    await expect(getSupabaseFunctionErrorMessage(error, "Fallback")).resolves.toBe(
      "The order could not be loaded.",
    );
  });

  it("falls back to the transport error when no Edge response is available", async () => {
    await expect(
      getSupabaseFunctionErrorMessage(new Error("Failed to fetch"), "Fallback"),
    ).resolves.toBe("Failed to fetch");
  });
});
