"use client";

import { useCallback, useEffect, useState } from "react";
import { getChatRole } from "@/lib/chat";
import { supabase } from "@/lib/supabase";

export default function UnreadBadge({
  kind,
}: {
  kind: "chat" | "requests" | "notifications";
}) {
  const [count, setCount] = useState(0);
  const refresh = useCallback(async () => {
    if (!supabase) return;
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      if (kind === "notifications") {
        const { count: n, error } = await supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", auth.user.id)
          .eq("is_read", false);
        if (!error) setCount(n ?? 0);
      } else if (kind === "requests") {
        const role = await getChatRole();
        if (role === "user") return;
        const { count: n, error } = await supabase
          .from("order_quotes")
          .select("id", { count: "exact", head: true })
          .eq("status", "requested");
        if (!error) setCount(n ?? 0);
      } else {
        const { data: conversations, error: ce } = await supabase
          .from("chat_conversations")
          .select("id");
        if (ce) return;
        const ids = (conversations ?? []).map((row) => row.id);
        if (!ids.length) {
          setCount(0);
          return;
        }
        const { count: n, error } = await supabase
          .from("chat_messages")
          .select("id", { count: "exact", head: true })
          .in("conversation_id", ids)
          .neq("sender_id", auth.user.id)
          .eq("is_read", false);
        if (!error) setCount(n ?? 0);
      }
    } catch {
      /* Badge stays at last confirmed database value. */
    }
  }, [kind]);
  useEffect(() => {
    void refresh();
    if (!supabase) return;
    const channel = supabase
      .channel(`vanta-badge-${kind}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table:
            kind === "chat"
              ? "chat_messages"
              : kind === "requests"
                ? "order_quotes"
                : "notifications",
        },
        () => void refresh(),
      )
      .subscribe();
    return () => {
      if (supabase) void supabase.removeChannel(channel);
    };
  }, [kind, refresh]);
  return count > 0 ? (
    <span className="vanta-unread-badge" aria-label={`${count} belum dibaca`}>
      {count > 99 ? "99+" : count}
    </span>
  ) : null;
}
