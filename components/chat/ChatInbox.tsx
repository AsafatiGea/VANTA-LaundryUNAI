"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  deleteChatMessage,
  editChatMessage,
  getChatRole,
  getCurrentChatUser,
  getInboxConversations,
  getOrCreateConversation,
  getConversationMessages,
  markConversationAsRead,
  sendChatMessage,
  subscribeToStaffInbox,
  subscribeToConversation,
  type ChatConversation,
  type ChatMessage as ChatMessageType,
  type ChatRole,
} from "@/lib/chat";
import ChatMessage from "./ChatMessage";

export default function ChatInbox() {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [selected, setSelected] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [role, setRole] = useState<ChatRole>("user");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [allowed, setAllowed] = useState(false);

  const loadInbox = useCallback(async () => {
    const rows = await getInboxConversations();
    setConversations(rows);
    setSelected((previous) =>
      previous
        ? (rows.find((item) => item.id === previous.id) ?? null)
        : role === "user"
          ? (rows[0] ?? null)
          : null,
    );
  }, [role]);

  const loadMessages = useCallback(async (conversationId: string) => {
    setMessages(await getConversationMessages(conversationId));
  }, []);

  useEffect(() => {
    let active = true;
    let channel: ReturnType<NonNullable<typeof supabase>["channel"]> | null =
      null;
    async function initialize() {
      try {
        const [nextRole, user] = await Promise.all([
          getChatRole(),
          getCurrentChatUser(),
        ]);
        if (!active) return;
        setRole(nextRole);
        setCurrentUserId(user.id);
        setAllowed(true);
        if (nextRole === "user") await getOrCreateConversation();
        const rows = await getInboxConversations();
        if (!active) return;
        setConversations(rows);
        setSelected(nextRole === "user" ? (rows[0] ?? null) : null);
        channel = subscribeToStaffInbox(
          () =>
            void getInboxConversations()
              .then(setConversations)
              .catch(console.error),
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal membuka inbox.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void initialize();
    return () => {
      active = false;
      if (channel && supabase) void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (!selected) {
      setMessages([]);
      return;
    }
    let active = true;
    let channel: ReturnType<NonNullable<typeof supabase>["channel"]> | null =
      null;
    async function open() {
      try {
        const rows = await getConversationMessages(selected!.id);
        if (!active) return;
        setMessages(rows);
        await markConversationAsRead(selected!.id, currentUserId);
        channel = subscribeToConversation(
          selected!.id,
          () => void loadMessages(selected!.id).catch(console.error),
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal memuat pesan.");
      }
    }
    void open();
    return () => {
      active = false;
      if (channel && supabase) void supabase.removeChannel(channel);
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pesan gagal dikirim.");
    } finally {
      setSending(false);
    }
  }

  async function removeMessage(message: ChatMessageType) {
    if (
      !window.confirm(
        "Hapus pesan ini? Pesan dihapus dari percakapan dan dicatat dalam audit Admin.",
      )
    )
      return;
    try {
      await deleteChatMessage(message.id);
      if (selected) await loadMessages(selected.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Pesan tidak dapat dihapus.",
      );
    }
  }

  async function moderateMessage(message: ChatMessageType) {
    const content = window.prompt(
      "Isi pesan yang diperbarui:",
      message.content ?? "",
    );
    if (content === null) return;
    try {
      await editChatMessage(message.id, content);
      if (selected) await loadMessages(selected.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Pesan tidak dapat diedit.",
      );
    }
  }

  if (loading)
    return <div className="vanta-inbox-state">Memuat inbox Live Chat...</div>;
  if (!allowed)
    return <div className="vanta-inbox-state">{error || "Akses ditolak."}</div>;
  return (
    <section className="vanta-inbox">
      {role !== "user" && (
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
                className={`vanta-inbox-item ${selected?.id === item.id ? "active" : ""}`}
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
      )}
      <div className="vanta-inbox-chat">
        {!selected ? (
          <div className="vanta-inbox-placeholder">
            <strong>
              {role === "user"
                ? "Percakapan belum tersedia"
                : "Pilih percakapan"}
            </strong>
            <p>
              {role === "user"
                ? "Mulai percakapan dengan Staff VANTA."
                : "Pilih pelanggan untuk membaca dan membalas pesan."}
            </p>
          </div>
        ) : (
          <>
            <header className="vanta-inbox-chat-header">
              <div>
                <strong>
                  {role === "user" ? "Staff VANTA" : "Percakapan pelanggan"}
                </strong>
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
                  role={role}
                  onDelete={() => void removeMessage(item)}
                  onEdit={() => void moderateMessage(item)}
                />
              ))}
            </div>
            {error && <p className="vanta-chat-error">{error}</p>}
            <form className="vanta-chat-compose" onSubmit={handleSend}>
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Tulis pesan..."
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
