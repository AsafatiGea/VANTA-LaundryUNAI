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
  edited_at?: string | null;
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

function getClient() {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi. Periksa .env.local.");
  }

  return supabase;
}

export async function getCurrentChatUser() {
  const client = getClient();
  const { data, error } = await client.auth.getUser();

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

  if (error) {
    // Tidak ada baris staff_profiles untuk pelanggan biasa.
    if (error.code === "PGRST116" || error.code === "PGRST301") {
      return "user";
    }
    throw error;
  }

  if (data?.role === "admin") return "admin";
  if (data?.role === "staff") return "staff";

  return "user";
}

export async function getOrCreateConversation() {
  const client = getClient();
  const user = await getCurrentChatUser();

  const { data: existing, error: findError } = await client
    .from("chat_conversations")
    .select("*")
    .eq("user_id", user.id)
    .order("last_message_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (findError) throw findError;
  if (existing) return existing as ChatConversation;

  const now = new Date().toISOString();

  const { data, error } = await client
    .from("chat_conversations")
    .insert({
      user_id: user.id,
      subject: "Percakapan pelanggan",
      status: "open",
      created_at: now,
      updated_at: now,
      last_message_at: now,
    })
    .select("*")
    .single();

  if (error) throw error;

  return data as ChatConversation;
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

  if (role === "user") {
    throw new Error("Akses hanya untuk Staff dan Admin.");
  }

  const { data, error } = await client
    .from("chat_conversations")
    .select("*")
    .order("last_message_at", { ascending: false });

  if (error) throw error;

  return (data ?? []) as ChatConversation[];
}

export async function getInboxConversations() {
  const role = await getChatRole();
  if (role === "user") return getUserConversations();
  return getStaffConversations();
}

export async function getConversationMessages(conversationId: string) {
  const client = getClient();

  const { data, error } = await client
    .from("chat_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) throw error;

  const messages = (data ?? []) as ChatMessage[];
  const { data: identities, error: identityError } = await client.rpc("chat_message_sender_identity", {
    p_conversation_id: conversationId,
  });
  if (identityError) throw identityError;
  const identityById = new Map((identities ?? []).map((item) => [item.sender_id, item]));
  return messages.map((message) => ({
    ...message,
    ...((identityById.get(message.sender_id) && {
      sender_name: identityById.get(message.sender_id)?.display_name,
      sender_email: identityById.get(message.sender_id)?.email,
    }) || {}),
  }));
}

export async function deleteChatMessage(messageId: string) {
  const { error } = await getClient().rpc("chat_delete_message", { p_message_id: messageId });
  if (error) throw error;
}

export async function editChatMessage(messageId: string, content: string) {
  const { error } = await getClient().rpc("chat_edit_message", { p_message_id: messageId, p_content: content });
  if (error) throw error;
}

export async function sendChatMessage(
  conversationId: string,
  content: string,
  messageType: string = "text",
) {
  const client = getClient();
  const user = await getCurrentChatUser();
  const role = await getChatRole();

  const trimmedContent = content.trim();

  if (!trimmedContent) {
    throw new Error("Pesan tidak boleh kosong.");
  }

  const now = new Date().toISOString();

  const { data, error } = await client
    .from("chat_messages")
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      sender_role: role,
      message_type: messageType,
      content: trimmedContent,
      is_read: false,
      created_at: now,
    })
    .select("*")
    .single();

  if (error) throw error;

  return data as ChatMessage;
}

export async function markConversationAsRead(
  conversationId: string,
  currentUserId: string,
) {
  const client = getClient();

  const user = await getCurrentChatUser();
  if (user.id !== currentUserId) {
    throw new Error("Pengguna sesi tidak cocok untuk menandai pesan terbaca.");
  }

  const { error } = await client.rpc("chat_mark_conversation_read", {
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
  const client = getClient();

  const { data, error } = await client
    .from("chat_attachments")
    .select("*")
    .eq("message_id", messageId);

  if (error) throw error;

  return (data ?? []) as ChatAttachment[];
}

export async function getAttachmentUrl(storagePath: string) {
  const client = getClient();

  const { data, error } = await client.storage
    .from("chat-attachments")
    .createSignedUrl(storagePath, 60 * 10);

  if (error) throw error;

  return data.signedUrl;
}

export function subscribeToConversation(
  conversationId: string,
  onChange: () => void,
) {
  const client = getClient();

  return client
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
  const client = getClient();

  return client
    .channel("vanta-staff-chat-inbox")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "chat_conversations",
      },
      onChange,
    )
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "chat_messages",
      },
      onChange,
    )
    .subscribe();
}

export async function removeChatSubscription(
  channel: ReturnType<ReturnType<typeof getClient>["channel"]>,
) {
  const client = getClient();
  await client.removeChannel(channel);
}
