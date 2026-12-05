import ChatInbox from "@/components/chat/ChatInbox";

export default function UserInboxPage() {
  return <main className="shell" style={{ padding: 24 }}><header><a href="/user">← Dashboard User</a><h1>Inbox VANTA</h1><p>Percakapan langsung dengan Staff VANTA.</p></header><ChatInbox /></main>;
}
