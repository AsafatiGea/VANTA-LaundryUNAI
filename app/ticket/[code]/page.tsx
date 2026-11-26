"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { DEMO_TICKETS, type Ticket, fmt } from "@/lib/types";

export default function TicketDetail() {
  const { code } = useParams<{ code: string }>();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    const normalizedCode = decodeURIComponent(code).trim().toUpperCase();

    const found = DEMO_TICKETS.find(
      (item) => item.ticket_code?.toUpperCase() === normalizedCode,
    );

    if (found) {
      setTicket(found);
      setErr("");
    } else {
      setTicket(null);
      setErr("ID tiket tidak ditemukan pada data demonstrasi.");
    }

    setLoading(false);
  }, [code]);

  async function copyTicketCode() {
    if (!ticket?.ticket_code) return;

    try {
      await navigator.clipboard.writeText(ticket.ticket_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setErr("Kode tiket tidak dapat disalin. Silakan salin secara manual.");
    }
  }

  const paymentStatus = ticket?.payment_status || "Belum tersedia";

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="logo" href="/">
          VANTA
        </Link>

        <nav>
          <Link href="/">Beranda</Link>
          <Link href="/scan">Scan QR</Link>
        </nav>
      </header>

      <section className="ticket-page">
        <div className="ticket-breadcrumb">
          <Link href="/">Beranda</Link>
          <span>/</span>
          <span>Detail pesanan</span>
        </div>

        {loading ? (
          <div className="ticket-card ticket-loading">
            Memuat informasi tiket...
          </div>
        ) : err || !ticket ? (
          <div className="ticket-card ticket-error">
            <div className="ticket-error-icon">!</div>

            <h2>Tiket tidak ditemukan</h2>

            <p>{err || "ID tiket tidak tersedia."}</p>

            <div className="ticket-actions">
              <Link href="/" className="primary">
                Kembali ke beranda
              </Link>

              <Link href="/scan" className="secondary">
                Scan QR
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="ticket-heading">
              <div>
                <span className="section-eyebrow">ORDER INFORMATION</span>
                <h1>Detail pesanan</h1>
                <p>Informasi penerimaan laundry Anda.</p>
              </div>

              <span className="ticket-status-badge">{ticket.status}</span>
            </div>

            <div className="ticket-card">
              <div className="ticket-code-area">
                <div>
                  <span>ID TIKET ANDA</span>

                  <strong>{ticket.ticket_code}</strong>

                  <small>
                    Gunakan kode ini untuk memeriksa perkembangan laundry.
                  </small>
                </div>

                <div className="ticket-code-symbol">✓</div>
              </div>

              <button
                type="button"
                className="secondary"
                onClick={copyTicketCode}
                style={{ marginTop: 16 }}
              >
                {copied ? "✓ Kode berhasil disalin" : "Salin ID Tiket"}
              </button>

              <div className="ticket-info-grid">
                <div className="ticket-info-item">
                  <span>TANGGAL MASUK</span>
                  <b>{fmt(ticket.created_at)}</b>
                </div>

                <div className="ticket-info-item">
                  <span>ESTIMASI SELESAI</span>
                  <b>{fmt(ticket.estimated_at)}</b>
                </div>

                <div className="ticket-info-item">
                  <span>STATUS CUCIAN</span>
                  <b>{ticket.status}</b>
                </div>

                <div className="ticket-info-item">
                  <span>STATUS PEMBAYARAN</span>
                  <b>{paymentStatus}</b>
                </div>
              </div>

              {ticket.note && (
                <div className="ticket-note">
                  <b>Catatan pesanan</b>
                  <p>{ticket.note}</p>
                </div>
              )}

              <div className="ticket-actions">
                <Link
                  className="primary"
                  href={"/status/" + encodeURIComponent(ticket.ticket_code)}
                >
                  Lihat perkembangan laundry →
                </Link>

                <Link className="secondary" href="/">
                  Kembali ke beranda
                </Link>
              </div>
            </div>

            <div className="ticket-bottom-info">
              <strong>Informasi penting</strong>
              <p>
                Simpan ID tiket Anda. Kode ini dapat digunakan untuk memeriksa
                status laundry melalui halaman VANTA.
              </p>
            </div>
          </>
        )}
      </section>

      <footer className="footer">
        <span>© 2026 VANTA · LaundryUNAI</span>
        <span>Layanan informasi laundry</span>
      </footer>
    </main>
  );
}
