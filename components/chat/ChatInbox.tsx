"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  getChatRole,
  getCurrentChatUser,
  getStaffConversations,
  getConversationMessages,
  markConversationAsRead,
  sendChatMessage,
  subscribeToStaffInbox,
  subscribeToConversation,
  type ChatConversation,
  type ChatMessage as ChatMessageType,
} from "@/lib/chat";
import ChatMessage from "./ChatMessage";

export default function ChatInbox() {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [selected, setSelected] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [allowed, setAllowed] = useState(false);

  const loadInbox = useCallback(async () => {
    const rows = await getStaffConversations();
    setConversations(rows);

    setSelected((previous) => {
      if (!previous) return null;
      return rows.find((item) => item.id === previous.id) ?? null;
    });
  }, []);

  const loadMessages = useCallback(async (conversationId: string) => {
    const rows = await getConversationMessages(conversationId);
    setMessages(rows);
  }, []);

  useEffect(() => {
    let active = true;
    let channel: ReturnType<NonNullable<typeof supabase>["channel"]> | null =
      null;

    async function initialize() {
      try {
        const role = await getChatRole();
        const user = await getCurrentChatUser();

        if (role === "user") {
          throw new Error("Halaman ini hanya dapat diakses Staff dan Admin.");
        }

        if (!active) return;

        setCurrentUserId(user.id);
        setAllowed(true);

        await loadInbox();

        channel = subscribeToStaffInbox(() => {
          void loadInbox().catch((err) => {
            console.error("Gagal memperbarui inbox:", err);
          });
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal membuka inbox.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void initialize();

    return () => {
      active = false;
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [loadInbox]);

  useEffect(() => {
    if (!selected) {
      setMessages([]);
      return;
    }

    let active = true;
    let channel: ReturnType<NonNullable<typeof supabase>["channel"]> | null =
      null;

    async function openConversation() {
      try {
        const rows = await getConversationMessages(selected!.id);
        if (!active) return;

        setMessages(rows);
        await markConversationAsRead(selected!.id, currentUserId);

        channel = subscribeToConversation(selected!.id, () => {
          void loadMessages(selected!.id).catch(console.error);
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal memuat pesan.");
      }
    }

    void openConversation();

    return () => {
      active = false;
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [selected, currentUserId, loadMessages]);

  async function handleSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selected || !draft.trim() || sending) return;

    setSending(true);
    setError("");

    try {
      await sendChatMessage(selected.id, draft);
      setDraft("");
      await loadMessages(selected.id);
      await loadInbox();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pesan gagal dikirim.");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return <div className="vanta-inbox-state">Memuat inbox Live Chat...</div>;
  }

  if (!allowed) {
    return <div className="vanta-inbox-state">{error || "Akses ditolak."}</div>;
  }

  return (
    <section className="vanta-inbox">
      <aside className="vanta-inbox-list">
        <header>
          <span>LAYANAN PELANGGAN</span>
          <h2>Live Chat</h2>
          <p>{conversations.length} percakapan</p>
        </header>

        {conversations.length === 0 ? (
          <p className="vanta-inbox-empty">Belum ada percakapan pelanggan.</p>
        ) : (
          conversations.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`vanta-inbox-item ${
                selected?.id === item.id ? "active" : ""
              }`}
              onClick={() => {
                setSelected(item);
                setError("");
              }}
            >
              <strong>Pelanggan</strong>
              <span>{item.subject || "Percakapan pelanggan"}</span>
              <small>
                {new Date(item.last_message_at).toLocaleString("id-ID")}
              </small>
            </button>
          ))
        )}
      </aside>

      <div className="vanta-inbox-chat">
        {!selected ? (
          <div className="vanta-inbox-placeholder">
            <strong>Pilih percakapan</strong>
            <p>
              Pilih pelanggan di sebelah kiri untuk membaca dan membalas pesan.
            </p>
          </div>
        ) : (
          <>
            <header className="vanta-inbox-chat-header">
              <div>
                <strong>Percakapan pelanggan</strong>
                <span>ID: {selected.id}</span>
              </div>
              <span className="vanta-inbox-status">{selected.status}</span>
            </header>

            <div className="vanta-inbox-messages">
              {messages.map((item) => (
                <ChatMessage
                  key={item.id}
                  message={item}
                  currentUserId={currentUserId}
                />
              ))}
            </div>

            {error && <p className="vanta-chat-error">{error}</p>}

            <form className="vanta-chat-compose" onSubmit={handleSend}>
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Balas pesan pelanggan..."
                disabled={sending}
              />
              <button type="submit" disabled={sending || !draft.trim()}>
                {sending ? "..." : "Kirim"}
              </button>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
