import ChatInbox from "@/components/chat/ChatInbox";

export default function AdminChatPage() {
  return <main className="admin-page"><section className="admin-main" style={{ margin: "24px auto", maxWidth: 1200 }}><header><a href="/admin">← Dashboard Admin</a><h1>Inbox dan Moderasi Chat</h1><p>Percakapan dan identitas akun dimuat dari Supabase.</p></header><ChatInbox /></section></main>;
}
