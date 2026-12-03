import ChatInbox from "@/components/chat/ChatInbox";

export default function StaffChatPage() {
  return (
    <main className="shell" style={{ padding: "24px" }}>
      <header style={{ marginBottom: "22px" }}>
        <a href="/staff" style={{ color: "#087f8c", fontWeight: 700 }}>
          ← Kembali ke Dashboard
        </a>
        <h1 style={{ marginTop: "16px" }}>Live Chat VANTA</h1>
        <p style={{ color: "#71818b" }}>
          Pusat komunikasi pelanggan dan Staff VANTA.
        </p>
      </header>

      <ChatInbox />
    </main>
  );
}
