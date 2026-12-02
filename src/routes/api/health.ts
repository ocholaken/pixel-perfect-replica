import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "../../lib/supabaseClient";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const { error } = await supabase.from("orders").select("id").limit(1);
        if (error) {
          return Response.json(
            { status: "down", error: error.message },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }

        return Response.json(
          { status: "healthy", db: "connected", time: new Date().toISOString() },
          { headers: { "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
