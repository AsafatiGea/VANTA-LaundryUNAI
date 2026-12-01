"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Category = "Pesanan" | "Pembayaran" | "Informasi";
type FilterCategory = "Semua" | Category;

type Notification = {
  id: string;
  title: string;
  description: string;
  created_at: string;
  category: Category;
  is_read: boolean;
  ticket_code: string | null;
};

const CATEGORIES: FilterCategory[] = [
  "Semua",
  "Pesanan",
  "Pembayaran",
  "Informasi",
];

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [activeCategory, setActiveCategory] = useState<FilterCategory>("Semua");

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    if (!supabase) {
      setError("Koneksi Supabase belum dikonfigurasi.");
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

      if (authError) throw authError;

      if (!user) {
        setUserId(null);
        setNotifications([]);
        setError("Silakan masuk ke akun VANTA untuk melihat notifikasi.");
        return;
      }

      setUserId(user.id);

      const { data, error: queryError } = await supabase
        .from("notifications")
        .select(
          "id, title, description, created_at, category, is_read, ticket_code",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (queryError) throw queryError;

      setNotifications((data || []) as Notification[]);
    } catch (err) {
      console.error("Gagal memuat notifikasi:", err);
      setError(err instanceof Error ? err.message : "Notifikasi gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.is_read).length,
    [notifications],
  );

  const filteredNotifications = useMemo(
    () =>
      notifications.filter(
        (item) =>
          activeCategory === "Semua" || item.category === activeCategory,
      ),
    [notifications, activeCategory],
  );

  async function markAsRead(id: string) {
    if (!supabase || !userId) return;

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id)
      .eq("user_id", userId);

    if (error) {
      setError("Gagal memperbarui status notifikasi.");
      return;
    }

    setNotifications((current) =>
      current.map((item) =>
        item.id === id ? { ...item, is_read: true } : item,
      ),
    );
  }

  async function markAllAsRead() {
    if (!supabase || !userId || unreadCount === 0) return;

    setProcessing(true);
    setError("");

    try {
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", userId)
        .eq("is_read", false);

      if (error) throw error;

      setNotifications((current) =>
        current.map((item) => ({ ...item, is_read: true })),
      );
    } catch (err) {
      console.error(err);
      setError("Gagal menandai semua notifikasi sebagai dibaca.");
    } finally {
      setProcessing(false);
    }
  }

  async function removeNotification(id: string) {
    if (!supabase || !userId) return;

    setProcessing(true);
    setError("");

    try {
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);

      if (error) throw error;

      setNotifications((current) => current.filter((item) => item.id !== id));
    } catch (err) {
      console.error(err);
      setError("Gagal menghapus notifikasi.");
    } finally {
      setProcessing(false);
    }
  }

  async function clearAll() {
    if (!supabase || !userId || notifications.length === 0) return;

    const confirmed = window.confirm(
      "Apakah Anda yakin ingin menghapus semua notifikasi? Tindakan ini tidak dapat dibatalkan.",
    );

    if (!confirmed) return;

    setProcessing(true);
    setError("");

    try {
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("user_id", userId);

      if (error) throw error;

      setNotifications([]);
    } catch (err) {
      console.error(err);
      setError("Gagal menghapus semua notifikasi.");
    } finally {
      setProcessing(false);
    }
  }

  function getCategoryCount(category: FilterCategory) {
    if (category === "Semua") return notifications.length;

    return notifications.filter((item) => item.category === category).length;
  }

  function getCategoryIcon(category: Category) {
    switch (category) {
      case "Pembayaran":
        return "Rp";
      case "Informasi":
        return "i";
      default:
        return "✓";
    }
  }

  function getCategoryClass(category: Category) {
    switch (category) {
      case "Pembayaran":
        return "payment";
      case "Informasi":
        return "information";
      default:
        return "order";
    }
  }

  function formatTime(value: string) {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(new Date(value));
  }

  return (
    <main className="notification-page">
      <header className="notification-header">
        <Link href="/" className="notification-brand">
          <span className="notification-brand-icon">V</span>
          <span>
            <strong>VANTA</strong>
            <small>LAUNDRYUNAI</small>
          </span>
        </Link>

        <nav className="notification-nav">
          <Link href="/">Beranda</Link>
          <Link href="/account">Dashboard Saya</Link>
          <Link href="/scan">Lacak Tiket</Link>
        </nav>
      </header>

      <section className="notification-container">
        <div className="notification-heading">
          <div>
            <span className="notification-eyebrow">PUSAT INFORMASI</span>

            <h1>Notifikasi</h1>

            <p>
              Semua informasi terbaru mengenai pesanan dan aktivitas layanan
              laundry Anda.
            </p>
          </div>

          <div className="notification-unread-summary">
            <strong>{unreadCount}</strong>
            <span>Belum dibaca</span>
          </div>
        </div>

        <section className="notification-panel">
          <div className="notification-toolbar">
            <div className="notification-tabs">
              {CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  className={activeCategory === category ? "active" : ""}
                  onClick={() => setActiveCategory(category)}
                  aria-pressed={activeCategory === category}
                >
                  {category}
                  <span>{getCategoryCount(category)}</span>
                </button>
              ))}
            </div>

            <div className="notification-actions">
              <button
                type="button"
                onClick={markAllAsRead}
                disabled={unreadCount === 0 || processing}
              >
                Tandai semua dibaca
              </button>

              <button
                type="button"
                className="notification-clear"
                onClick={clearAll}
                disabled={notifications.length === 0 || processing}
              >
                {processing ? "Memproses..." : "Hapus semua"}
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="notification-error">
              {error}
              {!userId && (
                <p>
                  <Link href="/login">Masuk ke akun VANTA</Link>
                </p>
              )}
            </div>
          )}

          <div className="notification-list">
            {loading ? (
              <div className="notification-empty">
                <strong>Memuat notifikasi...</strong>
                <p>Mohon tunggu sebentar.</p>
              </div>
            ) : filteredNotifications.length > 0 ? (
              filteredNotifications.map((item) => (
                <article
                  key={item.id}
                  className={`notification-item ${
                    !item.is_read ? "unread" : ""
                  }`}
                >
                  <div
                    className={`notification-icon ${getCategoryClass(
                      item.category,
                    )}`}
                    aria-hidden="true"
                  >
                    {getCategoryIcon(item.category)}
                  </div>

                  <div className="notification-content">
                    <div className="notification-item-heading">
                      <strong>{item.title}</strong>

                      {!item.is_read && (
                        <span className="notification-new">BARU</span>
                      )}
                    </div>

                    <p>{item.description}</p>

                    <div className="notification-meta">
                      <span>{item.category}</span>
                      <span>•</span>
                      <time dateTime={item.created_at}>
                        {formatTime(item.created_at)}
                      </time>
                    </div>

                    <div className="notification-item-actions">
                      {item.ticket_code && (
                        <Link
                          href={`/ticket/${encodeURIComponent(
                            item.ticket_code,
                          )}`}
                          onClick={() => {
                            if (!item.is_read) {
                              void markAsRead(item.id);
                            }
                          }}
                        >
                          Lihat tiket →
                        </Link>
                      )}

                      {!item.is_read && (
                        <button
                          type="button"
                          onClick={() => void markAsRead(item.id)}
                        >
                          Tandai dibaca
                        </button>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="notification-delete"
                    aria-label={`Hapus notifikasi ${item.title}`}
                    onClick={() => void removeNotification(item.id)}
                    disabled={processing}
                  >
                    ×
                  </button>
                </article>
              ))
            ) : (
              <div className="notification-empty">
                <span>♧</span>
                <strong>Belum ada notifikasi</strong>
                <p>Informasi pesanan dan aktivitas Anda akan muncul di sini.</p>
              </div>
            )}
          </div>
        </section>

        <div className="notification-help">
          <div className="notification-help-icon">i</div>

          <div>
            <strong>Informasi notifikasi</strong>
            <p>
              Notifikasi tersimpan secara permanen di akun VANTA Anda.
              Penghapusan notifikasi tidak menghapus data pesanan maupun
              pembayaran.
            </p>
          </div>
        </div>

        <footer className="notification-footer">
          VANTA LaundryUNAI · Sistem Pelayanan Laundry
        </footer>
      </section>
    </main>
  );
}
