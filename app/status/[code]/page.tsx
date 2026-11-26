"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { DEMO_TICKETS, STATUSES, type Ticket, fmt } from "@/lib/types";

const STATUS_DETAILS = [
  {
    title: "Pesanan diterima",
    description: "Laundry telah diterima dan dicatat oleh petugas.",
    icon: "01",
  },
  {
    title: "Sedang diproses",
    description: "Cucian sedang dikerjakan oleh tim laundry.",
    icon: "02",
  },
  {
    title: "Laundry selesai",
    description: "Proses pencucian telah selesai.",
    icon: "03",
  },
  {
    title: "Pesanan diambil",
    description: "Pesanan telah diserahkan kepada pelanggan.",
    icon: "04",
  },
];

export default function StatusPage() {
  const { code } = useParams<{ code: string }>();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);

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

  const current = ticket ? STATUSES.indexOf(ticket.status) : -1;
  const validCurrent = Math.max(
    0,
    Math.min(current, STATUS_DETAILS.length - 1),
  );

  const progressTitle =
    validCurrent === 3
      ? "Pesanan telah diambil"
      : validCurrent === 2
        ? "Laundry sudah selesai"
        : validCurrent === 1
          ? "Laundry sedang diproses"
          : "Pesanan telah diterima";

  return (
    <main className="shell">
      <header className="topbar">
        <Link href="/" className="logo">
          VANTA
        </Link>

        <nav>
          <Link href="/">Beranda</Link>
          <Link href="/login">Akun saya</Link>
        </nav>
      </header>

      <section className="tracking-page">
        <div className="ticket-breadcrumb">
          <Link href="/">Beranda</Link>
          <span>/</span>
          <span>Pelacakan laundry</span>
        </div>

        {loading ? (
          <div className="tracking-card tracking-empty">
            Memuat informasi pesanan...
          </div>
        ) : err || !ticket ? (
          <div className="tracking-card tracking-empty">
            <div className="tracking-error-icon">!</div>

            <h2>Pesanan tidak ditemukan</h2>

            <p>{err || "ID tiket tidak tersedia."}</p>

            <div className="tracking-actions">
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
            <div className="tracking-heading">
              <div>
                <span className="section-eyebrow">ORDER TRACKING</span>
                <h1>Perjalanan laundry Anda</h1>
                <p>Pantau perkembangan pesanan melalui ID tiket VANTA.</p>
              </div>

              <span className="tracking-live-badge">
                <i />
                Informasi pesanan
              </span>
            </div>

            <div className="tracking-card">
              <div className="tracking-summary">
                <div>
                  <span>ID TIKET</span>
                  <strong>{ticket.ticket_code}</strong>
                  <small>Diterima {fmt(ticket.created_at)}</small>
                </div>

                <div className="tracking-current">
                  <span>STATUS SEKARANG</span>
                  <b>{ticket.status}</b>
                </div>
              </div>

              <div className="tracking-progress-heading">
                <div>
                  <span className="section-eyebrow">PROGRESS PESANAN</span>
                  <h2>{progressTitle}</h2>
                </div>

                <span className="tracking-step-count">
                  {validCurrent + 1} / {STATUS_DETAILS.length}
                </span>
              </div>

              <div className="tracking-timeline">
                {STATUS_DETAILS.map((step, index) => {
                  const completed = index <= validCurrent;
                  const active = index === validCurrent;

                  return (
                    <div
                      key={step.title}
                      className={
                        "tracking-step " +
                        (completed ? "completed " : "") +
                        (active ? "active" : "")
                      }
                    >
                      <div className="tracking-step-marker">
                        {completed ? "✓" : step.icon}
                      </div>

                      <div className="tracking-step-content">
                        <div className="tracking-step-title">
                          <b>{step.title}</b>

                          {active && (
                            <span className="current-label">
                              STATUS SAAT INI
                            </span>
                          )}
                        </div>

                        <p>{step.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="tracking-estimate">
                <div className="tracking-estimate-icon">◷</div>

                <div>
                  <span>ESTIMASI SELESAI</span>
                  <b>{fmt(ticket.estimated_at)}</b>
                  <small>
                    Estimasi dapat berubah sesuai kondisi operasional.
                  </small>
                </div>
              </div>

              <div className="tracking-actions">
                <Link
                  href={"/ticket/" + encodeURIComponent(ticket.ticket_code)}
                  className="primary"
                >
                  Lihat detail pesanan →
                </Link>

                <Link href="/" className="secondary">
                  Kembali ke beranda
                </Link>
              </div>
            </div>

            <div className="tracking-bottom-info">
              <strong>Informasi pelacakan</strong>
              <p>
                Perkembangan laundry ditampilkan berdasarkan pembaruan status
                pesanan oleh petugas VANTA.
              </p>
            </div>
          </>
        )}
      </section>

      <footer className="footer">
        <span>© 2026 VANTA · LaundryUNAI</span>
        <span>Order tracking</span>
      </footer>
    </main>
  );
}
