"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Notification = {
  id: string;
  user_id: string;
  ticket_id: string | null;
  ticket_code: string | null;
  title: string;
  description: string | null;
  category: string | null;
  created_at: string;
};

type NotificationFilter = "all" | "order" | "payment" | "other";

type Props = {
  userId: string;
};

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Waktu tidak tersedia";
  }

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getNotificationType(item: Notification): NotificationFilter {
  const category = (item.category ?? "").toLowerCase();
  const title = item.title.toLowerCase();

  if (
    category.includes("pembayaran") ||
    title.includes("pembayaran") ||
    title.includes("pembayaran") ||
    title.includes("transfer") ||
    title.includes("bukti bayar")
  ) {
    return "payment";
  }

  if (
    category.includes("pesanan") ||
    category.includes("order") ||
    title.includes("pesanan") ||
    title.includes("tiket") ||
    title.includes("laundry") ||
    title.includes("penawaran") ||
    title.includes("logistik")
  ) {
    return "order";
  }

  return "other";
}

function getNotificationIcon(item: Notification) {
  const type = getNotificationType(item);

  if (type === "payment") return "₽";
  if (type === "order") return "▤";

  return "♧";
}

export default function CustomerNotifications({ userId }: Props) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadNotifications = useCallback(
    async (refresh = false) => {
      if (!supabase) {
        setErrorMessage("Konfigurasi Supabase belum tersedia.");
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (!userId) {
        setErrorMessage("ID pelanggan tidak tersedia.");
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (refresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setErrorMessage("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user || user.id !== userId) {
          throw new Error("Sesi pelanggan tidak valid. Silakan login kembali.");
        }

        const { data, error } = await supabase
          .from("notifications")
          .select(
            "id,user_id,ticket_id,ticket_code,title,description,category,created_at",
          )
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(100);

        if (error) throw error;

        setNotifications((data ?? []) as Notification[]);
      } catch (error) {
        console.error("Gagal memuat notifikasi:", error);

        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Notifikasi belum dapat dimuat. Silakan coba kembali.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userId],
  );

  useEffect(() => {
    void loadNotifications();

    // Simpan client yang sudah dipastikan tersedia agar cleanup effect
    // tidak membaca nilai supabase yang mungkin null.
    const client = supabase;
    if (!client) return;

    const channel = client
      .channel(`customer-notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          void loadNotifications(true);
        },
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [userId, loadNotifications]);

  const filteredNotifications = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return notifications.filter((item) => {
      const matchesFilter =
        filter === "all" || getNotificationType(item) === filter;

      const searchable = [
        item.title,
        item.description ?? "",
        item.category ?? "",
        item.ticket_code ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return matchesFilter && searchable.includes(keyword);
    });
  }, [notifications, filter, search]);

  const stats = useMemo(
    () => ({
      all: notifications.length,
      order: notifications.filter(
        (item) => getNotificationType(item) === "order",
      ).length,
      payment: notifications.filter(
        (item) => getNotificationType(item) === "payment",
      ).length,
    }),
    [notifications],
  );

  if (loading) {
    return (
      <section className="customer-notifications">
        <div className="cn-loading">
          <span className="cn-spinner" />
          <p>Memuat notifikasi...</p>
        </div>

        <style jsx>{styles}</style>
      </section>
    );
  }

  return (
    <section className="customer-notifications">
      <div className="cn-heading">
        <div>
          <span className="cn-eyebrow">
            VANTA LAUNDRYUNAI · CUSTOMER CENTER
          </span>

          <h1>Notifikasi</h1>

          <p>Informasi terbaru mengenai pesanan dan pembayaran laundry Anda.</p>
        </div>

        <button
          type="button"
          className="cn-refresh"
          onClick={() => void loadNotifications(true)}
          disabled={refreshing}
        >
          <span>↻</span>
          {refreshing ? "Memuat..." : "Muat ulang"}
        </button>
      </div>

      <div className="cn-stats">
        <article className="cn-stat-card">
          <span>Total Notifikasi</span>
          <strong>{stats.all}</strong>
          <small>Seluruh informasi</small>
        </article>

        <article className="cn-stat-card">
          <span>Pesanan</span>
          <strong>{stats.order}</strong>
          <small>Informasi pesanan</small>
        </article>

        <article className="cn-stat-card">
          <span>Pembayaran</span>
          <strong>{stats.payment}</strong>
          <small>Informasi pembayaran</small>
        </article>
      </div>

      <div className="cn-panel">
        <div className="cn-panel-heading">
          <div>
            <h2>Informasi Terbaru</h2>
            <p>Notifikasi yang dikirim ke akun pelanggan Anda.</p>
          </div>

          <span className="cn-live">
            <i />
            Supabase
          </span>
        </div>

        <div className="cn-toolbar">
          <div className="cn-filters">
            {(
              [
                ["all", "Semua"],
                ["order", "Pesanan"],
                ["payment", "Pembayaran"],
                ["other", "Lainnya"],
              ] as [NotificationFilter, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={filter === value ? "selected" : ""}
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
              >
                {label}
              </button>
            ))}
          </div>

          <input
            type="search"
            className="cn-search"
            placeholder="Cari notifikasi..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Cari notifikasi"
          />
        </div>

        {errorMessage && (
          <div className="cn-error" role="alert">
            <strong>Notifikasi tidak dapat dimuat</strong>
            <p>{errorMessage}</p>

            <button type="button" onClick={() => void loadNotifications(true)}>
              Coba kembali
            </button>
          </div>
        )}

        {!errorMessage && filteredNotifications.length === 0 && (
          <div className="cn-empty">
            <div className="cn-empty-icon">♧</div>

            <h3>
              {notifications.length === 0
                ? "Belum ada notifikasi"
                : "Notifikasi tidak ditemukan"}
            </h3>

            <p>
              {notifications.length === 0
                ? "Informasi pesanan dan pembayaran Anda akan muncul di sini."
                : "Coba ubah kata kunci atau filter notifikasi."}
            </p>
          </div>
        )}

        {!errorMessage && filteredNotifications.length > 0 && (
          <div className="cn-list">
            {filteredNotifications.map((item) => {
              const type = getNotificationType(item);

              return (
                <article className="cn-item" key={item.id}>
                  <div className={`cn-icon ${type}`}>
                    {getNotificationIcon(item)}
                  </div>

                  <div className="cn-content">
                    <div className="cn-item-heading">
                      <h3>{item.title}</h3>

                      <time dateTime={item.created_at}>
                        {formatDate(item.created_at)}
                      </time>
                    </div>

                    {item.description && (
                      <p className="cn-description">{item.description}</p>
                    )}

                    <div className="cn-meta">
                      {item.category && (
                        <span className="cn-category">{item.category}</span>
                      )}

                      {item.ticket_code && (
                        <span className="cn-ticket">
                          Tiket {item.ticket_code}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="cn-footer">
          Menampilkan maksimal 100 notifikasi terbaru.
        </div>
      </div>
    </section>
  );
}

const styles = `
  .customer-notifications {
    width: 100%;
    min-width: 0;
    color: var(--account-text, #172b27);
  }

  .cn-heading {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 18px;
    margin-bottom: 24px;
  }

  .cn-eyebrow {
    color: #21816a;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.6px;
  }

  .cn-heading h1 {
    margin: 10px 0 0;
    font-size: 30px;
    font-weight: 800;
  }

  .cn-heading p {
    margin: 8px 0 0;
    color: #788780;
    font-size: 13px;
    line-height: 1.6;
  }

  .cn-refresh {
    flex-shrink: 0;
    padding: 11px 15px;
    border: 1px solid #d5e2dc;
    border-radius: 10px;
    background: #fff;
    color: #245d4e;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  .cn-refresh:disabled {
    opacity: .6;
    cursor: wait;
  }

  .cn-refresh span {
    margin-right: 6px;
    font-size: 17px;
  }

  .cn-stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 13px;
    margin-bottom: 22px;
  }

  .cn-stat-card {
    padding: 17px;
    border: 1px solid #e5ede8;
    border-radius: 13px;
    background: #fff;
    box-shadow: 0 4px 16px rgba(28, 64, 52, .035);
  }

  .cn-stat-card span,
  .cn-stat-card small {
    display: block;
    color: #718078;
    font-size: 11px;
  }

  .cn-stat-card strong {
    display: block;
    margin: 8px 0 4px;
    color: #194b3e;
    font-size: 27px;
  }

  .cn-panel {
    overflow: hidden;
    border: 1px solid #e3ebe7;
    border-radius: 15px;
    background: #fff;
    box-shadow: 0 8px 28px rgba(29, 65, 52, .045);
  }

  .cn-panel-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 22px 23px 17px;
  }

  .cn-panel-heading h2 {
    margin: 0;
    color: #1c3e34;
    font-size: 17px;
  }

  .cn-panel-heading p {
    margin: 7px 0 0;
    color: #7a8781;
    font-size: 12px;
  }

  .cn-live {
    padding: 7px 10px;
    border-radius: 30px;
    background: #edf7f1;
    color: #4d7567;
    font-size: 10px;
    white-space: nowrap;
  }

  .cn-live i {
    display: inline-block;
    width: 6px;
    height: 6px;
    margin-right: 6px;
    border-radius: 50%;
    background: #2b9a68;
  }

  .cn-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 0 23px 16px;
    border-bottom: 1px solid #edf1ef;
  }

  .cn-filters {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }

  .cn-filters button {
    padding: 9px 11px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: #718078;
    font-size: 11px;
    cursor: pointer;
  }

  .cn-filters button.selected {
    background: #eaf4ef;
    color: #176b57;
    font-weight: 800;
  }

  .cn-search {
    width: min(260px, 100%);
    padding: 10px 12px;
    border: 1px solid #dfe8e3;
    border-radius: 9px;
    outline: none;
    color: #243b33;
    font-size: 12px;
  }

  .cn-search:focus {
    border-color: #69a58e;
    box-shadow: 0 0 0 3px rgba(47, 133, 101, .1);
  }

  .cn-list {
    padding: 4px 23px;
  }

  .cn-item {
    display: flex;
    gap: 13px;
    padding: 19px 0;
    border-bottom: 1px solid #edf1ef;
  }

  .cn-item:last-child {
    border-bottom: 0;
  }

  .cn-icon {
    display: grid;
    flex: 0 0 36px;
    width: 36px;
    height: 36px;
    place-items: center;
    border-radius: 11px;
    background: #eaf4ef;
    color: #27745d;
    font-weight: 800;
  }

  .cn-icon.payment {
    background: #fff4e5;
    color: #a66b1b;
  }

  .cn-icon.other {
    background: #eef0fb;
    color: #5d62a4;
  }

  .cn-content {
    flex: 1;
    min-width: 0;
  }

  .cn-item-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .cn-item-heading h3 {
    margin: 1px 0 0;
    color: #234438;
    font-size: 13px;
  }

  .cn-item-heading time {
    color: #89958f;
    font-size: 10px;
    white-space: nowrap;
  }

  .cn-description {
    margin: 7px 0 9px;
    color: #697970;
    font-size: 12px;
    line-height: 1.7;
  }

  .cn-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .cn-category,
  .cn-ticket {
    padding: 5px 8px;
    border-radius: 6px;
    background: #f0f5f2;
    color: #477263;
    font-size: 10px;
    font-weight: 700;
  }

  .cn-empty,
  .cn-loading {
    padding: 55px 20px;
    text-align: center;
    color: #78867f;
  }

  .cn-empty-icon {
    display: grid;
    width: 48px;
    height: 48px;
    margin: 0 auto 14px;
    place-items: center;
    border-radius: 50%;
    background: #eef5f1;
    color: #39836a;
    font-size: 25px;
  }

  .cn-empty h3 {
    margin: 0 0 8px;
    color: #294b3e;
    font-size: 15px;
  }

  .cn-empty p {
    max-width: 420px;
    margin: 0 auto;
    font-size: 12px;
    line-height: 1.7;
  }

  .cn-error {
    margin: 18px 23px;
    padding: 14px;
    border: 1px solid #f0dfb7;
    border-radius: 10px;
    background: #fff8e9;
    color: #76551a;
  }

  .cn-error p {
    font-size: 12px;
    line-height: 1.6;
  }

  .cn-error button {
    padding: 8px 12px;
    border: 0;
    border-radius: 7px;
    background: #176b57;
    color: white;
    cursor: pointer;
  }

  .cn-footer {
    padding: 13px 23px;
    border-top: 1px solid #edf1ef;
    color: #89958f;
    font-size: 10px;
  }

  .cn-spinner {
    display: inline-block;
    width: 28px;
    height: 28px;
    border: 3px solid #dbe4ee;
    border-top-color: #176b57;
    border-radius: 50%;
    animation: cn-spin .8s linear infinite;
  }

  @keyframes cn-spin {
    to { transform: rotate(360deg); }
  }

  @media (max-width: 760px) {
    .cn-heading {
      align-items: flex-start;
      flex-direction: column;
    }

    .cn-heading h1 {
      font-size: 26px;
    }

    .cn-stats {
      gap: 8px;
    }

    .cn-stat-card {
      padding: 12px;
    }

    .cn-stat-card strong {
      font-size: 23px;
    }

    .cn-toolbar {
      align-items: stretch;
      flex-direction: column;
      padding: 0 15px 15px;
    }

    .cn-search {
      width: 100%;
      box-sizing: border-box;
    }

    .cn-panel-heading {
      padding: 18px 15px 15px;
    }

    .cn-list {
      padding: 3px 15px;
    }

    .cn-item-heading {
      flex-direction: column;
      gap: 5px;
    }

    .cn-item-heading time {
      white-space: normal;
    }

    .cn-footer {
      padding: 13px 15px;
    }
  }
`;
