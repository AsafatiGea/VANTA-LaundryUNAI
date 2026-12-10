"use client";

import { useEffect, useState } from "react";
import ChatInbox from "@/components/chat/ChatInbox";

export default function FloatingChatWidget() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const openChat = () => setOpen(true);
    window.addEventListener("vanta:open-chat", openChat);
    return () => window.removeEventListener("vanta:open-chat", openChat);
  }, []);

  return (
    <div className="vanta-floating-chat" data-vanta-floating-chat>
      <div
        className="vanta-floating-chat-panel"
        aria-hidden={!open}
        hidden={!open}
      >
        <div className="vanta-floating-chat-panel-top">
          <div className="vanta-floating-chat-brand">
            <span className="vanta-floating-chat-brand-icon" aria-hidden="true">
              V
            </span>
            <span>
              <strong>VANTA Support</strong>
              <small>Customer service · LaundryUNAI</small>
            </span>
          </div>
          <button
            type="button"
            className="vanta-floating-chat-close"
            onClick={() => setOpen(false)}
            aria-label="Tutup Live Chat"
            title="Tutup chat"
          >
            ×
          </button>
        </div>
        <div className="vanta-floating-chat-content">
          <ChatInbox />
        </div>
      </div>

      <button
        type="button"
        className={`vanta-floating-chat-launcher${open ? " is-open" : ""}`}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? "Tutup Live Chat" : "Buka Live Chat"}
        title={open ? "Tutup Live Chat" : "Hubungi VANTA"}
      >
        {open ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.2A7.5 7.5 0 1 1 20 11.5Z" />
            <path d="M8 11h8M8 14h5" />
          </svg>
        )}
        <span className="vanta-floating-chat-label">Live Chat</span>
      </button>
    </div>
  );
}
