"use client";

import type { ChatMessage as ChatMessageType } from "@/lib/chat";

type Props = {
  message: ChatMessageType;
  currentUserId: string;
};

export default function ChatMessage({ message, currentUserId }: Props) {
  const mine = message.sender_id === currentUserId;

  const time = new Date(message.created_at).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className={`vanta-chat-message-row ${mine ? "mine" : "theirs"}`}>
      <div className="vanta-chat-message">
        {!mine && (
          <span className="vanta-chat-sender">
            {message.sender_role === "admin"
              ? "Admin VANTA"
              : message.sender_role === "staff"
                ? "Staff VANTA"
                : "Pelanggan"}
          </span>
        )}

        {message.message_type === "image" ? (
          <p>{message.content || "Mengirim gambar"}</p>
        ) : message.message_type === "video" ? (
          <p>{message.content || "Mengirim video"}</p>
        ) : message.message_type === "file" ? (
          <p>{message.content || "Mengirim dokumen"}</p>
        ) : message.message_type === "audio" ? (
          <p>{message.content || "Mengirim pesan suara"}</p>
        ) : (
          <p>{message.content}</p>
        )}

        <div className="vanta-chat-message-meta">
          <time>{time}</time>
          {mine && (
            <span title={message.is_read ? "Sudah dibaca" : "Terkirim"}>
              {message.is_read ? "✓✓" : "✓"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
