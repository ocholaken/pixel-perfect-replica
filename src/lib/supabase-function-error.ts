export async function getSupabaseFunctionErrorMessage(
  error: unknown,
  fallback: string,
): Promise<string> {
  if (error && typeof error === "object" && "context" in error) {
    const context: unknown = error.context;
    if (context instanceof Response) {
      try {
        const body: unknown = await context.clone().json();
        if (body && typeof body === "object" && !Array.isArray(body)) {
          const message = (body as Record<string, unknown>).error;
          if (typeof message === "string" && message.trim()) return message;
        }
      } catch {
        // The response may not contain JSON.
      }
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
