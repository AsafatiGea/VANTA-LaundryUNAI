"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";

type TicketData = {
  id: string;
  ticket_code: string;
  customer_name: string | null;
  customer_phone: string | null;
  service_code: string | null;
  weight_kg: number | null;
  total_amount: number | null;
  status: string;
  payment_status: string;
  created_at: string;
  estimated_at: string | null;
  note: string | null;
};

function formatRupiah(value: number | null) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

function formatDate(value: string | null) {
  if (!value) return "Belum ditentukan";

  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function serviceName(code: string | null) {
  const services: Record<string, string> = {
    CUCI: "Cuci Saja",
    CUCI_LIPAT: "Cuci dan Lipat",
    PAKET_LENGKAP: "Paket Lengkap",
  };

  return code ? (services[code] ?? code) : "Layanan Laundry";
}

export default function TicketDetail() {
  const params = useParams<{ code: string }>();
  const code = Array.isArray(params.code) ? params.code[0] : params.code;

  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState("");
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadTicket() {
      if (!supabase) {
        setErr("Konfigurasi Supabase belum tersedia.");
        setLoading(false);
        return;
      }

      if (!code) {
        setErr("Kode tiket tidak tersedia.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setErr("");

        const normalizedCode = decodeURIComponent(String(code))
          .trim()
          .toUpperCase();

        const { data, error } = await supabase
          .from("tickets")
          .select(
            "id,ticket_code,customer_name,customer_phone,service_code,weight_kg,total_amount,status,payment_status,created_at,estimated_at,note",
          )
          .eq("ticket_code", normalizedCode)
          .maybeSingle();

        if (error) throw error;

        if (!data) {
          throw new Error(
            "Tiket tidak ditemukan atau akun Anda tidak memiliki akses.",
          );
        }

        if (active) {
          setTicket(data as TicketData);
        }
      } catch (error) {
        console.error("Gagal mengambil tiket:", error);

        if (active) {
          setTicket(null);
          setErr(
            error instanceof Error
              ? error.message
              : "Gagal mengambil informasi tiket.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadTicket();

    return () => {
      active = false;
    };
  }, [code]);

  async function copyTicketCode() {
    if (!ticket?.ticket_code) return;

    try {
      await navigator.clipboard.writeText(ticket.ticket_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErr("Kode tiket tidak dapat disalin. Silakan salin secara manual.");
    }
  }

  const ticketUrl =
    ticket && origin
      ? `${origin}/ticket/${encodeURIComponent(ticket.ticket_code)}`
      : "";

  const qrImageUrl = ticketUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&format=png&data=${encodeURIComponent(ticketUrl)}`
    : "";

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="logo" href="/">
          VANTA
        </Link>

        <nav>
          <Link href="/account">Akun Saya</Link>
          <Link href="/scan">Scan QR</Link>
        </nav>
      </header>

      <section className="ticket-page">
        <div className="ticket-breadcrumb">
          <Link href="/account">Akun Saya</Link>
          <span>/</span>
          <span>Detail tiket</span>
        </div>

        {loading ? (
          <div className="ticket-card ticket-loading">
            Memuat informasi tiket dari database...
          </div>
        ) : err || !ticket ? (
          <div className="ticket-card ticket-error">
            <div className="ticket-error-icon">!</div>

            <h2>Tiket tidak ditemukan</h2>
            <p>{err || "ID tiket tidak tersedia."}</p>

            <div className="ticket-actions">
              <Link href="/account" className="primary">
                Kembali ke akun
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
                <span className="section-eyebrow">VANTA LAUNDRYUNAI</span>
                <h1>Tiket Laundry Anda</h1>
                <p>Simpan ID tiket dan QR Code untuk keperluan pengambilan.</p>
              </div>

              <span className="ticket-status-badge">{ticket.status}</span>
            </div>

            <div className="ticket-card">
              <div className="ticket-code-area">
                <div>
                  <span>ID TIKET LAUNDRY</span>
                  <strong>{ticket.ticket_code}</strong>
                  <small>Gunakan ID ini untuk mencari pesanan Anda.</small>
                </div>

                <div className="ticket-code-symbol">✓</div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 12,
                  padding: "24px 12px",
                  marginTop: 20,
                  border: "1px solid #e5e7eb",
                  borderRadius: 14,
                }}
              >
                <strong>QR CODE TIKET</strong>

                {qrImageUrl ? (
                  <img
                    src={qrImageUrl}
                    alt={`QR Code tiket ${ticket.ticket_code}`}
                    width={220}
                    height={220}
                    style={{
                      width: 220,
                      height: 220,
                      objectFit: "contain",
                    }}
                  />
                ) : (
                  <p>Menyiapkan QR Code...</p>
                )}

                <small style={{ textAlign: "center" }}>
                  Pindai QR Code untuk membuka detail tiket ini.
                </small>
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
                  <span>NAMA PELANGGAN</span>
                  <b>{ticket.customer_name ?? "Pelanggan VANTA"}</b>
                </div>

                <div className="ticket-info-item">
                  <span>LAYANAN</span>
                  <b>{serviceName(ticket.service_code)}</b>
                </div>

                <div className="ticket-info-item">
                  <span>BERAT CUCIAN</span>
                  <b>{ticket.weight_kg ?? 0} kg</b>
                </div>

                <div className="ticket-info-item">
                  <span>TOTAL PEMBAYARAN</span>
                  <b>{formatRupiah(ticket.total_amount)}</b>
                </div>

                <div className="ticket-info-item">
                  <span>TANGGAL MASUK</span>
                  <b>{formatDate(ticket.created_at)}</b>
                </div>

                <div className="ticket-info-item">
                  <span>ESTIMASI SELESAI</span>
                  <b>{formatDate(ticket.estimated_at)}</b>
                </div>

                <div className="ticket-info-item">
                  <span>STATUS CUCIAN</span>
                  <b>{ticket.status}</b>
                </div>

                <div className="ticket-info-item">
                  <span>STATUS PEMBAYARAN</span>
                  <b>{ticket.payment_status}</b>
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
                  href={`/status/${encodeURIComponent(ticket.ticket_code)}`}
                >
                  Lihat perkembangan laundry →
                </Link>

                <Link className="secondary" href="/account">
                  Kembali ke akun
                </Link>
              </div>
            </div>

            <div className="ticket-bottom-info">
              <strong>Informasi penting</strong>
              <p>
                Simpan ID tiket dan QR Code Anda. Tunjukkan kepada petugas
                ketika diperlukan untuk pemeriksaan atau pengambilan laundry.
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
