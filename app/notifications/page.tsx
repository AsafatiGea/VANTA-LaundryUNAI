"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type Category = "Pesanan" | "Pembayaran" | "Informasi";
type FilterCategory = "Semua" | Category;

type Notification = {
  id: number;
  title: string;
  description: string;
  time: string;
  category: Category;
  unread: boolean;
  ticket?: string;
};

const INITIAL_NOTIFICATIONS: Notification[] = [
  {
    id: 1,
    title: "Pesanan sedang diproses",
    description:
      "Pesanan VNT-00125 telah diterima dan sedang dikerjakan oleh petugas laundry.",
    time: "26 November 2026, 09.30",
    category: "Pesanan",
    unread: true,
    ticket: "VNT-00125",
  },
  {
    id: 2,
    title: "Pembayaran berhasil",
    description:
      "Pembayaran untuk pesanan VNT-00125 telah berhasil dikonfirmasi.",
    time: "26 November 2026, 09.15",
    category: "Pembayaran",
    unread: true,
    ticket: "VNT-00125",
  },
  {
    id: 3,
    title: "Pesanan selesai",
    description:
      "Pesanan VNT-00126 telah selesai diproses dan siap untuk diambil.",
    time: "25 November 2026, 15.00",
    category: "Pesanan",
    unread: false,
    ticket: "VNT-00126",
  },
  {
    id: 4,
    title: "Selamat datang di VANTA",
    description:
      "Terima kasih telah menggunakan layanan laundry VANTA LaundryUNAI.",
    time: "24 November 2026, 08.00",
    category: "Informasi",
    unread: false,
  },
];

const CATEGORIES: FilterCategory[] = [
  "Semua",
  "Pesanan",
  "Pembayaran",
  "Informasi",
];

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>(
    INITIAL_NOTIFICATIONS,
  );

  const [activeCategory, setActiveCategory] = useState<FilterCategory>("Semua");

  const unreadCount = useMemo(
    () => notifications.filter((item) => item.unread).length,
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

  function markAsRead(id: number) {
    setNotifications((current) =>
      current.map((item) =>
        item.id === id ? { ...item, unread: false } : item,
      ),
    );
  }

  function markAllAsRead() {
    setNotifications((current) =>
      current.map((item) => ({ ...item, unread: false })),
    );
  }

  function removeNotification(id: number) {
    setNotifications((current) => current.filter((item) => item.id !== id));
  }

  function clearAll() {
    setNotifications([]);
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
                disabled={unreadCount === 0}
              >
                Tandai semua dibaca
              </button>

              <button
                type="button"
                className="notification-clear"
                onClick={clearAll}
                disabled={notifications.length === 0}
              >
                Hapus semua
              </button>
            </div>
          </div>

          <div className="notification-list">
            {filteredNotifications.length > 0 ? (
              filteredNotifications.map((item) => (
                <article
                  key={item.id}
                  className={`notification-item ${item.unread ? "unread" : ""}`}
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

                      {item.unread && (
                        <span className="notification-new">BARU</span>
                      )}
                    </div>

                    <p>{item.description}</p>

                    <div className="notification-meta">
                      <span>{item.category}</span>
                      <span>•</span>
                      <time>{item.time}</time>
                    </div>

                    <div className="notification-item-actions">
                      {item.ticket && (
                        <Link
                          href={`/ticket/${encodeURIComponent(item.ticket)}`}
                          onClick={() => markAsRead(item.id)}
                        >
                          Lihat tiket →
                        </Link>
                      )}

                      {item.unread && (
                        <button
                          type="button"
                          onClick={() => markAsRead(item.id)}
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
                    onClick={() => removeNotification(item.id)}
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
              Notifikasi pada halaman ini masih berupa data demonstrasi.
              Notifikasi otomatis akan diaktifkan setelah integrasi backend.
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
