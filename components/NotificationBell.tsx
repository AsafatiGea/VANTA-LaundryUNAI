"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type BellRole = "customer" | "staff" | "admin";
type BellItem = {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  category: string;
  target: string;
};

export default function NotificationBell({
  role,
  onNavigate,
}: {
  role: BellRole;
  onNavigate: (target: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<BellItem[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!supabase) {
      setError("Koneksi Supabase belum tersedia.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const next: BellItem[] = [];

      if (role === "customer") {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!auth.user) throw new Error("Sesi pelanggan tidak ditemukan.");

        const {
          data,
          error: queryError,
          count: total,
        } = await supabase
          .from("notifications")
          .select("id,title,description,category,created_at,ticket_code", {
            count: "exact",
          })
          .eq("user_id", auth.user.id)
          .order("created_at", { ascending: false })
          .limit(8);
        if (queryError) throw queryError;
        setCount(total ?? data?.length ?? 0);
        (data ?? []).forEach((row) =>
          next.push({
            id: row.id,
            title: row.title,
            description: [
              row.description,
              row.ticket_code ? `Tiket ${row.ticket_code}` : "",
            ]
              .filter(Boolean)
              .join(" · "),
            createdAt: row.created_at,
            category: row.category ?? "Informasi",
            target: "notifications",
          }),
        );
      } else if (role === "staff") {
        const [requests, proofs] = await Promise.all([
          supabase
            .from("tickets")
            .select(
              "id,ticket_code,customer_name,payment_status,request_review_status,rejection_acknowledged_at,created_at,user_id",
            )
            .not("user_id", "is", null)
            .is("deleted_at", null)
            .order("created_at", { ascending: false })
            .limit(20),
          supabase
            .from("payment_proofs")
            .select("id,ticket_id,status,submitted_at")
            .eq("status", "pending")
            .order("submitted_at", { ascending: false })
            .limit(20),
        ]);
        if (requests.error) throw requests.error;
        if (proofs.error) throw proofs.error;
        const activeRequests = (requests.data ?? []).filter(
          (row) =>
            row.payment_status !== "Lunas" &&
            !(
              row.request_review_status === "rejected" &&
              row.rejection_acknowledged_at
            ),
        );
        const pendingProofs = proofs.data ?? [];
        setCount(activeRequests.length + pendingProofs.length);
        activeRequests.slice(0, 5).forEach((row) =>
          next.push({
            id: `request-${row.id}`,
            title: "Permintaan pesanan baru",
            description: `${row.customer_name ?? "Pelanggan"} · ${row.ticket_code ?? "Tiket belum tersedia"}`,
            createdAt: row.created_at,
            category: "Pesanan",
            target: "permintaan-user",
          }),
        );
        pendingProofs.slice(0, 5).forEach((row) =>
          next.push({
            id: `proof-${row.id}`,
            title: "Bukti pembayaran perlu diverifikasi",
            description:
              "Ada bukti pembayaran pelanggan yang menunggu pemeriksaan.",
            createdAt: row.submitted_at,
            category: "Pembayaran",
            target: "verifikasi-pembayaran",
          }),
        );
      } else {
        const [tickets, payments] = await Promise.all([
          supabase
            .from("tickets")
            .select(
              "id,ticket_code,customer_name,status,payment_status,created_at",
            )
            .is("deleted_at", null)
            .order("created_at", { ascending: false })
            .limit(20),
          supabase
            .from("payments")
            .select("id,ticket_id,amount,status,created_at,paid_at")
            .neq("status", "paid")
            .order("created_at", { ascending: false })
            .limit(20),
        ]);
        if (tickets.error) throw tickets.error;
        if (payments.error) throw payments.error;
        const ticketRows = tickets.data ?? [];
        const paymentRows = payments.data ?? [];
        setCount(ticketRows.length + paymentRows.length);
        ticketRows.slice(0, 5).forEach((row) =>
          next.push({
            id: `ticket-${row.id}`,
            title: "Aktivitas pesanan",
            description: `${row.ticket_code ?? "Tiket"} · ${row.customer_name ?? "Pelanggan"} · ${row.status}`,
            createdAt: row.created_at,
            category: "Operasional",
            target: "dashboard",
          }),
        );
        paymentRows.slice(0, 5).forEach((row) =>
          next.push({
            id: `payment-${row.id}`,
            title: "Pembayaran menunggu tindak lanjut",
            description: `Transaksi ${new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(row.amount ?? 0))} · Status ${row.status}`,
            createdAt: row.created_at,
            category: "Pembayaran",
            target: "payments",
          }),
        );
      }

      next.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      setItems(next.slice(0, 8));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Notifikasi gagal dimuat.");
      setItems([]);
      setCount(0);
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!supabase) return;
    const tables =
      role === "customer"
        ? ["notifications"]
        : role === "staff"
          ? ["tickets", "payment_proofs"]
          : ["tickets", "payments"];
    const channels = tables.map((table) =>
      supabase!
        .channel(`vanta-header-notifications-${role}-${table}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table },
          () => void load(),
        )
        .subscribe(),
    );
    return () => {
      channels.forEach((channel) => void supabase?.removeChannel(channel));
    };
  }, [load, role]);

  const formatDate = (value: string) =>
    new Date(value).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="vanta-notification-bell-wrap">
      <button
        type="button"
        className="vanta-notification-bell"
        aria-label={`Notifikasi${count ? `, ${count} item` : ""}`}
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => !value);
          if (!open) void load();
        }}
        title="Notifikasi"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
        </svg>
        {count > 0 && (
          <span className="vanta-notification-badge">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>
      {open && (
        <>
          <button
            className="vanta-notification-dismiss"
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setOpen(false)}
          />
          <section
            className="vanta-notification-popover"
            aria-label="Daftar notifikasi"
          >
            <header>
              <div>
                <strong>Notifikasi</strong>
                <small>
                  {role === "customer"
                    ? "Informasi akun Anda"
                    : role === "staff"
                      ? "Permintaan dan pembayaran"
                      : "Aktivitas operasional VANTA"}
                </small>
              </div>
              <button
                type="button"
                onClick={() => void load()}
                disabled={loading}
                aria-label="Muat ulang notifikasi"
              >
                ↻
              </button>
            </header>
            <div className="vanta-notification-list">
              {loading ? (
                <p className="vanta-notification-empty">Memuat notifikasi...</p>
              ) : error ? (
                <p className="vanta-notification-error">{error}</p>
              ) : items.length === 0 ? (
                <p className="vanta-notification-empty">
                  Belum ada notifikasi.
                </p>
              ) : (
                items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="vanta-notification-item"
                    onClick={() => {
                      setOpen(false);
                      onNavigate(item.target);
                    }}
                  >
                    <span className="vanta-notification-item-icon">
                      {item.category === "Pembayaran"
                        ? "Rp"
                        : item.category === "Pesanan"
                          ? "▤"
                          : "•"}
                    </span>
                    <span className="vanta-notification-item-copy">
                      <strong>{item.title}</strong>
                      <small>{item.description}</small>
                      <small className="vanta-notification-date">
                        {formatDate(item.createdAt)}
                      </small>
                    </span>
                  </button>
                ))
              )}
            </div>
            {role === "customer" && (
              <button
                type="button"
                className="vanta-notification-all"
                onClick={() => {
                  setOpen(false);
                  onNavigate("notifications");
                }}
              >
                Lihat semua notifikasi
              </button>
            )}
          </section>
        </>
      )}
    </div>
  );
}
