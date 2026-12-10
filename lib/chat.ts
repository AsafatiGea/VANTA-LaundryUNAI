import { supabase } from "@/lib/supabase";

export type ChatRole = "user" | "staff" | "admin";

export type ChatConversation = {
  id: string;
  user_id: string;
  subject: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  last_message_at: string;
  customer_name?: string | null;
  customer_email?: string | null;
};

export type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: ChatRole;
  message_type: string;
  content: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  is_deleted?: boolean;
  deleted_at?: string | null;
  deleted_by?: string | null;
  edited_at?: string | null;
  edited_by?: string | null;
  sender_name?: string;
  sender_email?: string | null;
};

export type ChatAttachment = {
  id: string;
  conversation_id: string;
  message_id: string;
  uploaded_by: string;
  file_name: string;
  storage_path: string;
  mime_type: string | null;
  file_size: number | null;
  created_at: string;
};

export type ChatPresenceIdentity = {
  id: string;
  role: ChatRole;
  displayName: string;
};

function getClient() {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi. Periksa .env.local.");
  }
  return supabase;
}

export async function getCurrentChatUser() {
  const { data, error } = await getClient().auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("Silakan login terlebih dahulu.");
  return data.user;
}

export async function getChatRole(): Promise<ChatRole> {
  const client = getClient();
  const user = await getCurrentChatUser();

  const { data, error } = await client
    .from("staff_profiles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;
  if (data?.role === "admin") return "admin";
  if (data?.role === "staff") return "staff";
  return "user";
}

export async function getChatPresenceIdentity(): Promise<ChatPresenceIdentity> {
  const client = getClient();
  const user = await getCurrentChatUser();
  const role = await getChatRole();

  let displayName =
    user.user_metadata?.display_name ||
    user.user_metadata?.full_name ||
    user.email ||
    "Pelanggan";

  if (role !== "user") {
    const { data, error } = await client
      .from("staff_profiles")
      .select("display_name")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) throw error;
    displayName = data?.display_name || "Staff VANTA";
  }

  return { id: user.id, role, displayName: String(displayName) };
}

export async function getOrCreateConversation() {
  const client = getClient();
  const user = await getCurrentChatUser();

  // Pembuatan percakapan dilakukan melalui RPC SECURITY DEFINER yang
  // memvalidasi auth.uid() di database. Ini menghindari INSERT langsung
  // dari browser yang saat ini ditolak oleh policy RLS.
  const { data, error } = await (client as any).rpc(
    "get_or_create_chat_conversation",
  );

  if (error) throw error;

  // Fungsi PostgreSQL mengembalikan satu baris percakapan.
  const conversation = Array.isArray(data) ? data[0] : data;

  if (!conversation) {
    throw new Error("Supabase tidak mengembalikan data percakapan.");
  }

  if (conversation.user_id !== user.id) {
    throw new Error(
      "Percakapan yang diterima bukan milik akun yang sedang login.",
    );
  }

  return conversation as ChatConversation;
}

export async function getUserConversations() {
  const client = getClient();
  const user = await getCurrentChatUser();

  const { data, error } = await client
    .from("chat_conversations")
    .select("*")
    .eq("user_id", user.id)
    .order("last_message_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as ChatConversation[];
}

export async function getStaffConversations() {
  const client = getClient();
  const role = await getChatRole();
  if (role === "user") throw new Error("Akses hanya untuk Staff dan Admin.");

  const { data, error } = await client
    .from("chat_conversations")
    .select("*")
    .order("last_message_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as ChatConversation[];
}

export async function getInboxConversations() {
  const role = await getChatRole();
  return role === "user" ? getUserConversations() : getStaffConversations();
}

export async function getConversationMessages(conversationId: string) {
  const client = getClient();
  const user = await getCurrentChatUser();

  const { data, error } = await client
    .from("chat_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) throw error;

  // This table is added by the SQL migration supplied with this package.
  // The cast keeps older generated Database types usable until regenerated.
  // Table ini belum tercantum pada generated Database types.
  // Cast dilakukan pada client query agar TypeScript tidak mencoba
  // menebak relasi dari schema types yang belum diperbarui.
  const { data: hiddenRows, error: hiddenError } = await (client as any)
    .from("chat_message_hides")
    .select("message_id")
    .eq("user_id", user.id);

  if (hiddenError) throw hiddenError;

  const hiddenIds = new Set<string>(
    ((hiddenRows ?? []) as Array<{ message_id: string }>).map(
      (row) => row.message_id,
    ),
  );

  const { data: identities, error: identityError } = await client.rpc(
    "chat_message_sender_identity",
    { p_conversation_id: conversationId },
  );
  if (identityError) throw identityError;

  const identityById = new Map(
    (identities ?? []).map((item) => [item.sender_id, item]),
  );
  return ((data ?? []) as ChatMessage[])
    .filter((message) => !hiddenIds.has(message.id))
    .map((message) => {
      const identity = identityById.get(message.sender_id);
      return {
        ...message,
        sender_name:
          identity?.display_name ||
          (message.sender_role === "admin"
            ? "Admin VANTA"
            : message.sender_role === "staff"
              ? "Staff VANTA"
              : "Pelanggan"),
        sender_email: identity?.email ?? null,
      };
    });
}

export async function deleteChatMessage(messageId: string) {
  const { error } = await getClient().rpc("chat_delete_message", {
    p_message_id: messageId,
  });
  if (error) throw error;
}

export async function hideChatMessage(messageId: string) {
  const { error } = await getClient().rpc("chat_hide_message" as any, {
    p_message_id: messageId,
  });
  if (error) throw error;
}

export async function unhideChatMessage(messageId: string) {
  const { error } = await getClient().rpc("chat_unhide_message" as any, {
    p_message_id: messageId,
  });
  if (error) throw error;
}

export async function editChatMessage(messageId: string, content: string) {
  const { error } = await getClient().rpc("chat_edit_message", {
    p_message_id: messageId,
    p_content: content,
  });
  if (error) throw error;
}

export async function sendChatMessage(
  conversationId: string,
  content: string,
  messageType = "text",
) {
  const client = getClient();
  const trimmedContent = content.trim();

  if (!trimmedContent) throw new Error("Pesan tidak boleh kosong.");

  // Pengiriman dilakukan melalui RPC agar validasi pengirim, role, dan
  // kepemilikan percakapan dilakukan secara atomik di database.
  const { data, error } = await (client as any).rpc("chat_send_message", {
    p_conversation_id: conversationId,
    p_content: trimmedContent,
    p_message_type: messageType,
  });

  if (error) throw error;

  const message = Array.isArray(data) ? data[0] : data;
  if (!message?.id) {
    throw new Error(
      "Pesan tidak tersimpan: Supabase tidak mengembalikan pesan.",
    );
  }

  return message as ChatMessage;
}

export async function markConversationAsRead(
  conversationId: string,
  currentUserId: string,
) {
  const user = await getCurrentChatUser();
  if (user.id !== currentUserId) {
    throw new Error("Pengguna sesi tidak cocok untuk menandai pesan terbaca.");
  }

  const { error } = await getClient().rpc("chat_mark_conversation_read", {
    p_conversation_id: conversationId,
  });
  if (error) throw error;
}

export async function hideConversation(conversationId: string) {
  const client = getClient();
  const user = await getCurrentChatUser();

  const { error } = await client.from("chat_conversation_hides").upsert(
    {
      conversation_id: conversationId,
      user_id: user.id,
      hidden_at: new Date().toISOString(),
    },
    { onConflict: "conversation_id,user_id" },
  );
  if (error) throw error;
}

export async function unhideConversation(conversationId: string) {
  const client = getClient();
  const user = await getCurrentChatUser();

  const { error } = await client
    .from("chat_conversation_hides")
    .delete()
    .eq("conversation_id", conversationId)
    .eq("user_id", user.id);

  if (error) throw error;
}

export async function uploadChatAttachment(
  conversationId: string,
  messageId: string,
  file: File,
) {
  const client = getClient();
  const user = await getCurrentChatUser();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${conversationId}/${user.id}/${Date.now()}-${safeName}`;

  const { error: uploadError } = await client.storage
    .from("chat-attachments")
    .upload(storagePath, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data, error } = await client
    .from("chat_attachments")
    .insert({
      conversation_id: conversationId,
      message_id: messageId,
      uploaded_by: user.id,
      file_name: file.name,
      storage_path: storagePath,
      mime_type: file.type || null,
      file_size: file.size,
    })
    .select("*")
    .single();

  if (error) throw error;
  return data as ChatAttachment;
}

export async function getMessageAttachments(messageId: string) {
  const { data, error } = await getClient()
    .from("chat_attachments")
    .select("*")
    .eq("message_id", messageId);

  if (error) throw error;
  return (data ?? []) as ChatAttachment[];
}

export async function getAttachmentUrl(storagePath: string) {
  const { data, error } = await getClient()
    .storage.from("chat-attachments")
    .createSignedUrl(storagePath, 60 * 10);

  if (error) throw error;
  return data.signedUrl;
}

export function subscribeToConversation(
  conversationId: string,
  onChange: () => void,
) {
  return getClient()
    .channel(`chat-conversation-${conversationId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "chat_messages",
        filter: `conversation_id=eq.${conversationId}`,
      },
      onChange,
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "chat_attachments",
        filter: `conversation_id=eq.${conversationId}`,
      },
      onChange,
    )
    .subscribe();
}

export function subscribeToStaffInbox(onChange: () => void) {
  return getClient()
    .channel("vanta-staff-chat-inbox")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "chat_conversations" },
      onChange,
    )
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "chat_messages" },
      onChange,
    )
    .subscribe();
}

export async function removeChatSubscription(
  channel: ReturnType<ReturnType<typeof getClient>["channel"]>,
) {
  await getClient().removeChannel(channel);
}
