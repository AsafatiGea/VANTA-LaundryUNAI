"use client";

import type {
  ChatAttachment,
  ChatMessage as ChatMessageType,
  ChatRole,
} from "@/lib/chat";

type RenderAttachment = ChatAttachment & { url: string };
type Props = {
  message: ChatMessageType;
  currentUserId: string;
  role?: ChatRole;
  attachments?: RenderAttachment[];
  onHide?: () => void;
  onDelete?: () => void;
  onEdit?: () => void;
};

export default function ChatMessage({
  message,
  currentUserId,
  role = "user",
  attachments = [],
  onHide,
  onDelete,
  onEdit,
}: Props) {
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
            {message.sender_name ||
              (message.sender_role === "admin"
                ? "Admin VANTA"
                : message.sender_role === "staff"
                  ? "Staff VANTA"
                  : "Pelanggan")}
          </span>
        )}

        {message.is_deleted ? (
          <p>
            <em>Pesan dihapus</em>
          </p>
        ) : (
          <>
            {message.message_type === "text" ? (
              <p>{message.content}</p>
            ) : (
              <p className="vanta-chat-attachment-label">
                {message.message_type === "audio"
                  ? "Pesan suara"
                  : message.message_type === "image"
                    ? "Foto"
                    : message.message_type === "video"
                      ? "Video"
                      : "Lampiran"}
                {message.content ? ` · ${message.content}` : ""}
              </p>
            )}
            {attachments.map((file) => {
              const isImage = file.mime_type?.startsWith("image/");
              const isVideo = file.mime_type?.startsWith("video/");
              const isAudio = file.mime_type?.startsWith("audio/");
              return (
                <div className="vanta-chat-attachment" key={file.id}>
                  {isImage ? (
                    <a href={file.url} target="_blank" rel="noreferrer">
                      <img src={file.url} alt={file.file_name} />
                    </a>
                  ) : isVideo ? (
                    <video controls preload="metadata" src={file.url}>
                      Browser tidak mendukung video.
                    </video>
                  ) : isAudio ? (
                    <audio controls preload="metadata" src={file.url}>
                      Browser tidak mendukung audio.
                    </audio>
                  ) : (
                    <a
                      href={file.url}
                      target="_blank"
                      rel="noreferrer"
                      className="vanta-chat-file-link"
                    >
                      📎 {file.file_name}
                    </a>
                  )}
                  <small>
                    {file.file_name} ·{" "}
                    {file.file_size
                      ? `${(file.file_size / 1024).toFixed(0)} KB`
                      : ""}
                  </small>
                </div>
              );
            })}
          </>
        )}

        <div className="vanta-chat-message-meta">
          <time>{time}</time>
          {mine && (
            <span title={message.is_read ? "Sudah dibaca" : "Terkirim"}>
              {message.is_read ? "✓✓" : "✓"}
            </span>
          )}
          {message.edited_at && <span>· diedit Admin</span>}
        </div>

        {!message.is_deleted && (
          <div className="vanta-chat-moderation">
            <button
              type="button"
              onClick={onHide}
              aria-label="Hapus pesan untuk saya"
            >
              Hapus untuk saya
            </button>
            {(mine || role === "admin") && (
              <button
                type="button"
                onClick={onDelete}
                aria-label="Hapus pesan untuk semua"
              >
                Hapus untuk semua
              </button>
            )}
            {role === "admin" && (
              <button type="button" onClick={onEdit} aria-label="Edit pesan">
                Edit
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
