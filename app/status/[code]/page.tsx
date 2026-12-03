"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Ticket = {
  id: string;
  ticket_code: string | null;
  customer_name: string | null;
  service_code: string | null;
  status: string;
  payment_status: string;
  total_amount: number;
  created_at: string;
  estimated_at: string | null;
};

type TicketEvent = {
  id: string;
  status: string;
  changed_at: string;
};

function formatDate(value: string | null) {
  if (!value) return "Belum ditentukan";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Belum ditentukan";

  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function serviceName(code: string | null) {
  const services: Record<string, string> = {
    CUCI: "Cuci Saja",
    CUCI_LIPAT: "Cuci dan Lipat",
    PAKET_LENGKAP: "Paket Lengkap",
  };
  return code ? (services[code] ?? code) : "Layanan Laundry";
}

export default function StatusPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [events, setEvents] = useState<TicketEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshingHistory, setRefreshingHistory] = useState(false);
  const [historyMessage, setHistoryMessage] = useState("");

  const rawCode = Array.isArray(params.code) ? params.code[0] : params.code;
  const code = decodeURIComponent(String(rawCode || ""))
    .trim()
    .toUpperCase();

  const loadTicket = useCallback(async () => {
    if (!supabase) {
      setError("Koneksi Supabase belum dikonfigurasi.");
      setLoading(false);
      return;
    }

    if (!code) {
      setError("Kode tiket tidak valid.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      // Customer hanya dapat mengambil tiket milik akun yang sedang login.
      const { data: ticketData, error: ticketError } = await supabase
        .from("tickets")
        .select(
          "id,ticket_code,customer_name,service_code,status,payment_status,total_amount,created_at,estimated_at",
        )
        .eq("ticket_code", code)
        .eq("user_id", user.id)
        .maybeSingle();

      if (ticketError) throw ticketError;

      if (!ticketData) {
        setTicket(null);
        setEvents([]);
        setError(
          "Pesanan tidak ditemukan atau pesanan tersebut bukan milik akun Anda.",
        );
        return;
      }

      setTicket(ticketData as Ticket);

      const { data: eventData, error: eventError } = await supabase
        .from("ticket_events")
        .select("id,status,changed_at")
        .eq("ticket_id", ticketData.id)
        .order("changed_at", { ascending: true });

      if (eventError) throw eventError;
      setEvents((eventData || []) as TicketEvent[]);
    } catch (err) {
      console.error("Gagal memuat status pesanan:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat mengambil data pesanan.",
      );
      setTicket(null);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [code, router]);

  useEffect(() => {
    void loadTicket();
  }, [loadTicket]);

  // Tombol ini hanya mengambil ulang ticket_events, tidak memuat ulang dashboard
  // dan tidak mengambil ulang seluruh detail tiket.
  const refreshHistory = useCallback(async () => {
    if (!supabase || !ticket?.id || refreshingHistory) return;

    setRefreshingHistory(true);
    setHistoryMessage("");

    try {
      const { data, error: eventError } = await supabase
        .from("ticket_events")
        .select("id,status,changed_at")
        .eq("ticket_id", ticket.id)
        .order("changed_at", { ascending: true });

      if (eventError) throw eventError;

      setEvents((data || []) as TicketEvent[]);
      setHistoryMessage("Riwayat status berhasil diperbarui.");
    } catch (err) {
      console.error("Gagal memperbarui riwayat status:", err);
      setHistoryMessage(
        err instanceof Error
          ? `Riwayat belum berhasil diperbarui: ${err.message}`
          : "Riwayat belum berhasil diperbarui. Silakan coba lagi.",
      );
    } finally {
      setRefreshingHistory(false);
    }
  }, [ticket?.id, refreshingHistory]);

  if (loading) {
    return (
      <main className="shell">
        <header className="topbar">
          <Link className="logo" href="/">
            VANTA
          </Link>
          <nav>
            <Link href="/account">Akun Saya</Link>
          </nav>
        </header>
        <section className="screen">
          <p className="muted">Mengambil data pesanan...</p>
        </section>
      </main>
    );
  }

  if (error || !ticket) {
    return (
      <main className="shell">
        <header className="topbar">
          <Link className="logo" href="/">
            VANTA
          </Link>
          <nav>
            <Link href="/account">Akun Saya</Link>
          </nav>
        </header>
        <section className="screen">
          <span className="section-eyebrow">VANTA LAUNDRYUNAI</span>
          <h1>Pesanan tidak dapat ditampilkan</h1>
          <p className="muted">{error || "Data pesanan tidak tersedia."}</p>
          <div className="ticket-actions">
            <Link href="/account" className="primary">
              Kembali ke Akun
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="logo" href="/">
          VANTA
        </Link>
        <nav>
          <Link href="/account">Akun Saya</Link>
        </nav>
      </header>

      <section className="ticket-page">
        <div className="ticket-breadcrumb">
          <Link href="/account">Akun Saya</Link>
          <span>/</span>
          <span>Pelacakan Pesanan</span>
        </div>

        <div className="ticket-heading">
          <div>
            <span className="section-eyebrow">VANTA LAUNDRYUNAI</span>
            <h1>Pelacakan Pesanan</h1>
            <p>
              Ikuti perkembangan cucian Anda. Pembaruan status dilakukan oleh
              petugas Laundry UNAI.
            </p>
          </div>
          <span className="ticket-status-badge">{ticket.status}</span>
        </div>

        <section className="ticket-card">
          <div className="ticket-code-area">
            <div>
              <span>KODE PESANAN</span>
              <strong>{ticket.ticket_code || code}</strong>
              <small>Simpan kode ini untuk keperluan konfirmasi pesanan.</small>
            </div>
            <div className="ticket-code-symbol" aria-hidden="true">
              ✓
            </div>
          </div>

          <div className="detailcard">
            <div className="datafield">
              <small>NAMA CUSTOMER</small>
              <b>{ticket.customer_name || "Pelanggan VANTA"}</b>
            </div>
            <div className="datafield">
              <small>LAYANAN</small>
              <b>{serviceName(ticket.service_code)}</b>
            </div>
            <div className="datafield">
              <small>TANGGAL PESANAN</small>
              <b>{formatDate(ticket.created_at)}</b>
            </div>
            <div className="datafield">
              <small>ESTIMASI SELESAI</small>
              <b>{formatDate(ticket.estimated_at)}</b>
            </div>
            <div className="datafield">
              <small>STATUS PEMBAYARAN</small>
              <b>{ticket.payment_status || "Belum diketahui"}</b>
            </div>
            <div className="datafield">
              <small>TOTAL PEMBAYARAN</small>
              <b>{formatRupiah(Number(ticket.total_amount))}</b>
            </div>
          </div>
        </section>

        <section className="ticket-card" style={{ marginTop: 18 }}>
          <h2>Riwayat Status Pesanan</h2>
          <p className="muted">
            Berikut catatan perkembangan pesanan yang diperbarui oleh petugas
            Laundry UNAI.
          </p>

          {events.length === 0 ? (
            <div className="notice">
              <b>Belum ada riwayat perubahan status.</b>
              <small>
                Riwayat perkembangan akan ditampilkan setelah petugas
                memperbarui status pesanan Anda.
              </small>
            </div>
          ) : (
            <div className="timeline">
              {events.map((event) => (
                <div className="timelineitem complete" key={event.id}>
                  <span className="dot" aria-hidden="true" />
                  <b>{event.status}</b>
                  <p>{formatDate(event.changed_at)}</p>
                </div>
              ))}
            </div>
          )}

          <div
            className="ticket-actions"
            style={{ marginTop: 18, justifyContent: "flex-end" }}
          >
            <button
              type="button"
              className="secondary"
              onClick={refreshHistory}
              disabled={refreshingHistory}
              aria-live="polite"
            >
              {refreshingHistory
                ? "Memperbarui riwayat..."
                : "↻ Perbarui Riwayat"}
            </button>
          </div>
          {historyMessage && (
            <p
              className="tiny"
              role="status"
              style={{ marginTop: 10, textAlign: "right" }}
            >
              {historyMessage}
            </p>
          )}
        </section>

        <div className="ticket-actions" style={{ marginTop: 18 }}>
          <Link href="/account" className="secondary">
            ← Kembali ke Akun
          </Link>
        </div>

        <p className="tiny" style={{ textAlign: "center", marginTop: 20 }}>
          Halaman ini hanya menampilkan informasi. Perubahan status dan estimasi
          selesai dilakukan oleh petugas Laundry UNAI.
        </p>
      </section>

      <footer className="footer">
        <span>© 2026 VANTA · LaundryUNAI</span>
        <span>Layanan informasi laundry</span>
      </footer>
    </main>
  );
}
