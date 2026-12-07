"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  deleteChatMessage,
  editChatMessage,
  getChatRole,
  getCurrentChatUser,
  getInboxConversations,
  getOrCreateConversation,
  getConversationMessages,
  getMessageAttachments,
  getAttachmentUrl,
  hideChatMessage,
  hideConversation,
  markConversationAsRead,
  sendChatMessage,
  uploadChatAttachment,
  subscribeToStaffInbox,
  subscribeToConversation,
  type ChatAttachment,
  type ChatConversation,
  type ChatMessage as ChatMessageType,
  type ChatRole,
} from "@/lib/chat";
import ChatMessage from "./ChatMessage";

type PresenceMember = { id: string; role: ChatRole; displayName: string };
type RenderAttachment = ChatAttachment & { url: string };

export default function ChatInbox({
  onlineCustomers: externalOnlineCustomers,
}: {
  onlineCustomers?: PresenceMember[];
} = {}) {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [selected, setSelected] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [attachments, setAttachments] = useState<
    Record<string, RenderAttachment[]>
  >({});
  const [currentUserId, setCurrentUserId] = useState("");
  const [role, setRole] = useState<ChatRole>("user");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [allowed, setAllowed] = useState(false);
  const [onlineStaff, setOnlineStaff] = useState<PresenceMember[]>([]);
  const [onlineCustomers, setOnlineCustomers] = useState<PresenceMember[]>([]);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [attachmentMenuOpen, setAttachmentMenuOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const presenceChannelRef = useRef<ReturnType<
    NonNullable<typeof supabase>["channel"]
  > | null>(null);

  const loadInbox = useCallback(async () => {
    const rows = await getInboxConversations();
    setConversations(rows);
    setSelected((previous) => {
      if (previous)
        return rows.find((item) => item.id === previous.id) ?? previous;
      return role === "user" ? (rows[0] ?? null) : null;
    });
  }, [role]);

  const loadMessages = useCallback(async (conversationId: string) => {
    const rows = await getConversationMessages(conversationId);
    setMessages(rows);
    const attachmentRows = await Promise.all(
      rows.map(async (message) => {
        const items = await getMessageAttachments(message.id);
        const withUrls = await Promise.all(
          items.map(async (item) => ({
            ...item,
            url: await getAttachmentUrl(item.storage_path),
          })),
        );
        return [message.id, withUrls] as const;
      }),
    );
    setAttachments(Object.fromEntries(attachmentRows));
  }, []);

  useEffect(() => {
    let active = true;
    let inboxChannel: ReturnType<
      NonNullable<typeof supabase>["channel"]
    > | null = null;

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

        // Conversation creation is isolated: if the database rejects it,
        // the customer still sees the composer and can retry when sending.
        if (nextRole === "user") {
          try {
            const conversation =
              (await getOrCreateConversation()) as ChatConversation;
            if (active) setSelected(conversation);
          } catch (conversationError) {
            if (active)
              setError(
                conversationError instanceof Error
                  ? `Percakapan belum dapat dibuat: ${conversationError.message}`
                  : "Percakapan belum dapat dibuat. Coba kirim pesan lagi.",
              );
          }
        }

        try {
          const rows = await getInboxConversations();
          if (!active) return;
          setConversations(rows);
          if (nextRole === "user") {
            setSelected((current) => current ?? rows[0] ?? null);
          }
        } catch (inboxError) {
          if (active)
            setError(
              inboxError instanceof Error
                ? inboxError.message
                : "Daftar percakapan gagal dimuat.",
            );
        }

        inboxChannel = subscribeToStaffInbox(() => {
          void getInboxConversations()
            .then((rows) => {
              if (!active) return;
              setConversations(rows);
              if (nextRole !== "user") {
                setSelected((previous) =>
                  previous
                    ? (rows.find((row) => row.id === previous.id) ?? null)
                    : null,
                );
              }
            })
            .catch(
              (err) =>
                active &&
                setError(
                  err instanceof Error
                    ? err.message
                    : "Inbox gagal diperbarui.",
                ),
            );
        });

        // Presence Staff dikelola oleh app/staff/page.tsx agar hanya ada
        // satu channel pada sesi Staff. Sisi pelanggan tetap mengelola channel
        // sendiri untuk mengirim status online dan melihat Staff yang aktif.
        if (supabase && nextRole === "user") {
          const identity: PresenceMember = {
            id: user.id,
            role: "user",
            displayName: String(
              user.user_metadata?.display_name ||
                user.user_metadata?.full_name ||
                user.email ||
                "Pelanggan",
            ),
          };

          const presence = supabase.channel("vanta-live-chat-presence", {
            config: { presence: { key: user.id } },
          });
          presenceChannelRef.current = presence;

          const updatePresence = () => {
            const members = Object.values(
              presence.presenceState<PresenceMember>(),
            ).flat();

            const unique = (list: PresenceMember[]) =>
              Array.from(
                new Map(list.map((member) => [member.id, member])).values(),
              );

            setOnlineStaff(
              unique(
                members.filter(
                  (member) =>
                    member.role === "staff" || member.role === "admin",
                ),
              ),
            );
            setOnlineCustomers(
              unique(members.filter((member) => member.role === "user")),
            );
          };

          // Daftarkan semua callback Presence sebelum subscribe.
          presence
            .on("presence", { event: "sync" }, updatePresence)
            .on("presence", { event: "join" }, updatePresence)
            .on("presence", { event: "leave" }, updatePresence)
            .subscribe(async (status) => {
              if (!active) return;

              if (status === "SUBSCRIBED") {
                const trackStatus = await presence.track(identity);
                if (trackStatus !== "ok") {
                  setError("Status online pelanggan belum berhasil dikirim.");
                }
                updatePresence();
              } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
                setError(
                  "Koneksi status online gagal. Periksa koneksi Supabase.",
                );
              }
            });
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat layanan Live Chat.",
          );
          setAllowed(false);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void initialize();
    return () => {
      active = false;
      if (inboxChannel && supabase) void supabase.removeChannel(inboxChannel);
      if (presenceChannelRef.current && supabase) {
        const presenceChannel = presenceChannelRef.current;
        presenceChannelRef.current = null;
        void supabase.removeChannel(presenceChannel);
      }
    };
  }, []);

  useEffect(() => {
    if (!selected || !currentUserId) {
      setMessages([]);
      setAttachments({});
      return;
    }
    let active = true;
    let channel: ReturnType<NonNullable<typeof supabase>["channel"]> | null =
      null;

    async function openConversation() {
      try {
        await loadMessages(selected!.id);
        if (!active) return;
        await markConversationAsRead(selected!.id, currentUserId);
        if (!active) return;
        channel = subscribeToConversation(selected!.id, () => {
          void loadMessages(selected!.id).catch(
            (err) =>
              active &&
              setError(
                err instanceof Error ? err.message : "Pesan gagal diperbarui.",
              ),
          );
        });
      } catch (err) {
        if (active)
          setError(err instanceof Error ? err.message : "Gagal memuat pesan.");
      }
    }
    void openConversation();
    return () => {
      active = false;
      if (channel && supabase) void supabase.removeChannel(channel);
    };
  }, [selected, currentUserId, loadMessages]);

  useEffect(
    () => () => {
      recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    },
    [],
  );

  async function ensureConversation() {
    if (selected) return selected;
    if (role !== "user")
      throw new Error("Pilih percakapan pelanggan terlebih dahulu.");
    const conversation = (await getOrCreateConversation()) as ChatConversation;
    setSelected(conversation);
    setConversations((current) =>
      current.some((item) => item.id === conversation.id)
        ? current
        : [conversation, ...current],
    );
    return conversation;
  }

  async function handleSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim() || sending || uploading) return;
    setSending(true);
    setError("");
    try {
      const conversation = await ensureConversation();
      await sendChatMessage(conversation.id, draft);
      setDraft("");
      await loadMessages(conversation.id);
      await loadInbox();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pesan gagal dikirim.");
    } finally {
      setSending(false);
    }
  }

  async function sendFile(file: File, messageType?: string) {
    if (sending || uploading) return;
    const inferredType =
      messageType ??
      (file.type.startsWith("image/")
        ? "image"
        : file.type.startsWith("video/")
          ? "video"
          : file.type.startsWith("audio/")
            ? "audio"
            : "file");
    setUploading(true);
    setError("");
    setAttachmentMenuOpen(false);
    try {
      const conversation = await ensureConversation();
      const message = await sendChatMessage(
        conversation.id,
        file.name,
        inferredType,
      );
      await uploadChatAttachment(conversation.id, message.id, file);
      await loadMessages(conversation.id);
      await loadInbox();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lampiran gagal dikirim.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function startRecording() {
    if (recording || sending || uploading) return;
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(
        "Browser ini belum mendukung perekaman suara. Gunakan Chrome atau Edge terbaru.",
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordingStreamRef.current = stream;
      recordedChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size) recordedChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const mime = recorder.mimeType || "audio/webm";
        const blob = new Blob(recordedChunksRef.current, { type: mime });
        stream.getTracks().forEach((track) => track.stop());
        recordingStreamRef.current = null;
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        setRecording(false);
        setRecordingSeconds(0);
        if (blob.size) {
          const extension = mime.includes("mp4")
            ? "m4a"
            : mime.includes("ogg")
              ? "ogg"
              : "webm";
          void sendFile(
            new File([blob], `pesan-suara-${Date.now()}.${extension}`, {
              type: mime,
            }),
            "audio",
          );
        }
      };
      recorder.start();
      setRecording(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = setInterval(
        () => setRecordingSeconds((seconds) => seconds + 1),
        1000,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Mikrofon tidak dapat diakses. Periksa izin browser.",
      );
    }
  }

  function stopRecording(send: boolean) {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    if (!send) {
      recorder.onstop = () => {
        recordingStreamRef.current
          ?.getTracks()
          .forEach((track) => track.stop());
        recordingStreamRef.current = null;
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        setRecording(false);
        setRecordingSeconds(0);
      };
    }
    recorder.stop();
  }

  async function removeMessageForAll(message: ChatMessageType) {
    if (!window.confirm("Hapus pesan ini untuk semua peserta?")) return;
    try {
      await deleteChatMessage(message.id);
      if (selected) await loadMessages(selected.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Pesan tidak dapat dihapus.",
      );
    }
  }
  async function removeMessageForMe(message: ChatMessageType) {
    try {
      await hideChatMessage(message.id);
      if (selected) await loadMessages(selected.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Pesan tidak dapat disembunyikan.",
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
  async function removeConversation() {
    if (
      !selected ||
      !window.confirm("Sembunyikan percakapan ini dari daftar akun Anda?")
    )
      return;
    try {
      await hideConversation(selected.id);
      setMessages([]);
      setAttachments({});
      setSelected(null);
      await loadInbox();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Percakapan gagal disembunyikan.",
      );
    }
  }

  if (loading)
    return <div className="vanta-inbox-state">Memuat inbox Live Chat...</div>;
  if (!allowed)
    return <div className="vanta-inbox-state">{error || "Akses ditolak."}</div>;

  const visibleOnlineCustomers =
    role === "user"
      ? onlineCustomers
      : (externalOnlineCustomers ?? onlineCustomers);
  const onlineList = role === "user" ? onlineStaff : visibleOnlineCustomers;
  const onlineLabel = role === "user" ? "Staff" : "Pelanggan";

  return (
    <section
      className={`vanta-inbox ${role === "user" ? "vanta-inbox-customer" : "vanta-inbox-staff"}`}
    >
      {role !== "user" && (
        <aside className="vanta-inbox-list">
          <header>
            <span>LAYANAN PELANGGAN</span>
            <h2>Live Chat</h2>
            <p>{conversations.length} percakapan</p>
            <div className="vanta-chat-presence-summary">
              <i className={visibleOnlineCustomers.length ? "is-online" : ""} />
              {visibleOnlineCustomers.length} pelanggan online
            </div>

            {visibleOnlineCustomers.length > 0 && (
              <div
                className="vanta-chat-active-customers"
                style={{
                  padding: "12px 14px",
                  borderTop: "1px solid #e9eef1",
                  borderBottom: "1px solid #e9eef1",
                  background: "#fbfdfc",
                }}
              >
                <strong
                  style={{
                    display: "block",
                    marginBottom: "9px",
                    color: "#42515b",
                    fontSize: "11px",
                    fontWeight: 800,
                  }}
                >
                  Pelanggan sedang aktif
                </strong>
                <div style={{ display: "grid", gap: "7px" }}>
                  {visibleOnlineCustomers.map((customer) => {
                    const customerConversation = conversations.find(
                      (item) => item.user_id === customer.id,
                    );

                    return (
                      <button
                        key={customer.id}
                        type="button"
                        onClick={() => {
                          if (customerConversation) {
                            setSelected(customerConversation);
                            setError("");
                          }
                        }}
                        disabled={!customerConversation}
                        title={
                          customerConversation
                            ? "Buka percakapan pelanggan"
                            : "Pelanggan sedang online, belum memulai percakapan"
                        }
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          width: "100%",
                          padding: "7px 8px",
                          border: "1px solid #e5ece8",
                          borderRadius: "8px",
                          background: "#fff",
                          color: "#42515b",
                          textAlign: "left",
                          cursor: customerConversation ? "pointer" : "default",
                          opacity: customerConversation ? 1 : 0.75,
                        }}
                      >
                        <i
                          aria-hidden="true"
                          style={{
                            width: "8px",
                            height: "8px",
                            flex: "0 0 8px",
                            borderRadius: "50%",
                            background: "#2e9a68",
                          }}
                        />
                        <span style={{ minWidth: 0, flex: 1 }}>
                          <span
                            style={{
                              display: "block",
                              overflow: "hidden",
                              color: "#34434c",
                              fontSize: "11px",
                              fontWeight: 700,
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {customer.displayName || "Pelanggan"}
                          </span>
                          <span
                            style={{
                              display: "block",
                              color: "#8a969d",
                              fontSize: "10px",
                            }}
                          >
                            {customerConversation
                              ? "Buka percakapan"
                              : "Belum ada percakapan"}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </header>
          <div
            style={{
              padding: "12px 14px 7px",
              color: "#84919a",
              fontSize: "10px",
              fontWeight: 800,
              letterSpacing: ".5px",
            }}
          >
            DAFTAR PERCAKAPAN
          </div>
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
                <strong>{item.customer_name || "Pelanggan"}</strong>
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
        <header className="vanta-inbox-chat-header">
          <div>
            <strong>
              {role === "user"
                ? "Staff VANTA"
                : selected?.customer_name || "Percakapan pelanggan"}
            </strong>
            <span>
              {role === "user"
                ? "Layanan bantuan pelanggan"
                : selected
                  ? `ID: ${selected.id}`
                  : "Pilih percakapan pelanggan"}
            </span>
            <div className="vanta-chat-online">
              <span
                className={`vanta-chat-online-dot ${onlineList.length ? "is-online" : ""}`}
              />
              {onlineList.length
                ? `${onlineList.length} ${onlineLabel} online`
                : `${onlineLabel} sedang offline`}
            </div>
            {role === "user" && onlineStaff.length > 0 && (
              <div className="vanta-chat-staff-list">
                {onlineStaff.map((member) => (
                  <span key={member.id}>
                    <i />
                    {member.displayName}
                  </span>
                ))}
              </div>
            )}
          </div>
          {selected && (
            <div className="vanta-inbox-header-actions">
              <span className="vanta-inbox-status">{selected.status}</span>
              <button type="button" onClick={() => void removeConversation()}>
                Sembunyikan chat
              </button>
            </div>
          )}
        </header>

        {!selected ? (
          <div className="vanta-inbox-placeholder">
            <strong>
              {role === "user"
                ? "Mulai percakapan dengan Staff VANTA"
                : "Pilih percakapan"}
            </strong>
            <p>
              {role === "user"
                ? "Tulis pesan di bawah untuk menghubungi Staff. Percakapan akan dibuat otomatis."
                : "Pilih pelanggan di daftar sebelah kiri untuk membaca dan membalas pesan."}
            </p>
          </div>
        ) : (
          <div className="vanta-inbox-messages">
            {messages.length === 0 && (
              <div className="vanta-chat-first-message">
                Belum ada pesan. Silakan mulai percakapan.
              </div>
            )}
            {messages.map((item) => (
              <ChatMessage
                key={item.id}
                message={item}
                currentUserId={currentUserId}
                role={role}
                attachments={attachments[item.id] ?? []}
                onHide={() => void removeMessageForMe(item)}
                onDelete={() => void removeMessageForAll(item)}
                onEdit={() => void moderateMessage(item)}
              />
            ))}
          </div>
        )}

        {error && (
          <p className="vanta-chat-error" role="alert">
            {error}
          </p>
        )}

        {(role === "user" || selected) && (
          <form
            className="vanta-chat-compose vanta-chat-compose-simple"
            onSubmit={handleSend}
          >
            <input
              ref={fileInputRef}
              className="vanta-chat-file-input"
              type="file"
              accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void sendFile(file);
              }}
            />
            <div className="vanta-chat-attach-wrap">
              <button
                className="vanta-chat-plus"
                type="button"
                aria-label="Tambah lampiran"
                aria-expanded={attachmentMenuOpen}
                onClick={() => setAttachmentMenuOpen((open) => !open)}
                disabled={sending || uploading || recording}
              >
                ＋
              </button>
              {attachmentMenuOpen && (
                <div className="vanta-chat-attach-menu">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <span>▧</span>
                    <span>
                      <b>Foto &amp; file</b>
                      <small>Unggah dari perangkat</small>
                    </span>
                  </button>
                </div>
              )}
            </div>
            {recording ? (
              <div className="vanta-chat-recording-inline">
                <span>
                  ● Merekam {Math.floor(recordingSeconds / 60)}:
                  {String(recordingSeconds % 60).padStart(2, "0")}
                </span>
                <button type="button" onClick={() => stopRecording(false)}>
                  Batal
                </button>
                <button type="button" onClick={() => stopRecording(true)}>
                  Kirim suara
                </button>
              </div>
            ) : (
              <>
                <input
                  className="vanta-chat-text-input"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Tanya Staff VANTA..."
                  disabled={sending || uploading}
                />
                {draft.trim() ? (
                  <button
                    className="vanta-chat-send"
                    type="submit"
                    disabled={sending || uploading}
                  >
                    {sending ? "…" : "↑"}
                  </button>
                ) : (
                  <button
                    className="vanta-chat-mic"
                    type="button"
                    aria-label="Rekam pesan suara"
                    title="Rekam pesan suara"
                    disabled={sending || uploading}
                    onClick={() => void startRecording()}
                  >
                    🎙
                  </button>
                )}
              </>
            )}
          </form>
        )}
        <p className="vanta-chat-security-note">
          Pesan dan lampiran dikirim melalui layanan VANTA.
        </p>
      </div>
    </section>
  );
}
