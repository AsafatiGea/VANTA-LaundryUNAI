"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  getConversationMessages,
  getCurrentChatUser,
  getOrCreateConversation,
  markConversationAsRead,
  sendChatMessage,
  subscribeToConversation,
  type ChatConversation,
  type ChatMessage as ChatMessageType,
} from "@/lib/chat";
import ChatMessage from "./ChatMessage";

type Props = {
  onClose: () => void;
};

export default function ChatWindow({ onClose }: Props) {
  const [conversation, setConversation] = useState<ChatConversation | null>(
    null,
  );
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const bottomRef = useRef<HTMLDivElement>(null);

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
        const user = await getCurrentChatUser();
        const chat = await getOrCreateConversation();

        if (!active) return;

        setCurrentUserId(user.id);
        setConversation(chat);

        const rows = await getConversationMessages(chat.id);
        if (!active) return;
        setMessages(rows);

        // Kegagalan read receipt tidak boleh menggagalkan pembukaan jendela chat.
        try {
          await markConversationAsRead(chat.id, user.id);
        } catch (readError) {
          console.error(
            "Status pesan dibaca belum dapat diperbarui:",
            readError,
          );
        }

        channel = subscribeToConversation(chat.id, () => {
          void loadMessages(chat.id).catch((loadError) => {
            console.error("Gagal memuat pesan terbaru:", loadError);
          });
        });
      } catch (initError) {
        setError(
          initError instanceof Error
            ? initError.message
            : "Gagal membuka percakapan.",
        );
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
  }, [loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!conversation || !message.trim() || sending) return;

    setSending(true);
    setError("");

    try {
      await sendChatMessage(conversation.id, message);
      setMessage("");
      await loadMessages(conversation.id);
    } catch (sendError) {
      setError(
        sendError instanceof Error ? sendError.message : "Pesan gagal dikirim.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="vanta-chat-window" aria-label="Live Chat VANTA">
      <header className="vanta-chat-header">
        <div>
          <strong>VANTA Customer Care</strong>
          <span>Tim layanan pelanggan</span>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup chat">
          ×
        </button>
      </header>

      <div className="vanta-chat-body">
        {loading ? (
          <p className="vanta-chat-info">Menghubungkan percakapan...</p>
        ) : !conversation ? (
          <p className="vanta-chat-error">
            {error || "Percakapan belum dapat dibuka."}
          </p>
        ) : (
          <>
            <div className="vanta-chat-welcome">
              <strong>Halo! Selamat datang di VANTA 👋</strong>
              <p>Silakan tuliskan pertanyaan atau kendala laundry Anda.</p>
            </div>

            {messages.map((item) => (
              <ChatMessage
                key={item.id}
                message={item}
                currentUserId={currentUserId}
              />
            ))}

            <div ref={bottomRef} />
          </>
        )}
      </div>

      {error && conversation && <p className="vanta-chat-error">{error}</p>}

      <form className="vanta-chat-compose" onSubmit={handleSend}>
        <input
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Tulis pesan..."
          aria-label="Tulis pesan"
          disabled={loading || sending || !conversation}
        />
        <button
          type="submit"
          disabled={loading || sending || !message.trim() || !conversation}
        >
          {sending ? "..." : "Kirim"}
        </button>
      </form>
    </section>
  );
}
