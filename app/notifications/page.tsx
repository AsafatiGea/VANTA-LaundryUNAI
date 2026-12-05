"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type ActivityLog = {
  id: string;
  actor_id: string | null;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  ticket_id: string | null;
  ticket_code: string | null;
  customer_user_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  details: string | null;
  created_at: string;
};

type ActivityFilter = "all" | "ticket" | "payment" | "account";

function actionLabel(action: string) {
  const labels: Record<string, string> = {
    "ticket.created": "Pesanan dibuat",
    "ticket.status_changed": "Status pesanan diubah",
    "ticket.payment_status_changed": "Status pembayaran diubah",
    "ticket.cancelled": "Pesanan dibatalkan",
    "ticket.soft_deleted": "Pesanan dihapus",
    "ticket.updated": "Informasi pesanan diperbarui",
    "payment_proof.submitted": "Bukti pembayaran dikirim",
    "payment_proof.approved": "Pembayaran disetujui",
    "payment_proof.rejected": "Pembayaran ditolak",
    "payment_proof.status_changed": "Status bukti pembayaran diubah",
    "order_quote.offered": "Penawaran harga tersedia",
    "fulfillment.updated": "Pembaruan penjemputan/pengantaran",
    "staff_profile.created": "Profil Staff dibuat",
    "staff_profile.updated": "Profil Staff diperbarui",
    "staff_profile.deleted": "Profil Staff dihapus",
  };

  return labels[action] ?? action.replaceAll(".", " ").replaceAll("_", " ");
}

function actionGroup(item: ActivityLog): Exclude<ActivityFilter, "all"> {
  if (item.entity_type === "staff_profile") return "account";
  if (item.entity_type === "payment_proof" || item.action.includes("payment")) {
    return "payment";
  }
  return "ticket";
}

function roleLabel(role: string) {
  if (role === "admin") return "Admin";
  if (role === "staff") return "Staff";
  if (role === "customer") return "Pelanggan";
  return role || "Pengguna";
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Waktu tidak tersedia";

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function valueSummary(values: Record<string, unknown> | null) {
  if (!values) return "";
  const preferredKeys = [
    "status",
    "payment_status",
    "role",
    "display_name",
    "deletion_reason",
    "cancellation_reason",
  ];

  return preferredKeys
    .filter((key) => values[key] !== undefined && values[key] !== null)
    .map((key) => {
      const labels: Record<string, string> = {
        status: "Status",
        payment_status: "Pembayaran",
        role: "Role",
        display_name: "Nama",
        deletion_reason: "Alasan hapus",
        cancellation_reason: "Alasan batal",
      };
      return `${labels[key] ?? key}: ${String(values[key])}`;
    })
    .join(" · ");
}

export default function NotificationsPage() {
  const router = useRouter();

  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [role, setRole] = useState<"admin" | "staff" | "customer" | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadActivities = useCallback(
    async (showRefresh = false) => {
      if (!supabase) {
        setErrorMessage(
          "Konfigurasi Supabase belum tersedia. Periksa environment variable proyek.",
        );
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (showRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMessage("");

      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!session?.user) {
          router.replace("/login");
          return;
        }

        const user = session.user;
        const { data: profile, error: profileError } = await supabase
          .from("staff_profiles")
          .select("user_id,display_name,role")
          .eq("user_id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;

        const currentRole =
          profile?.role === "admin"
            ? "admin"
            : profile?.role === "staff"
              ? "staff"
              : "customer";

        setRole(currentRole);
        setDisplayName(
          profile?.display_name ||
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            user.email?.split("@")[0] ||
            "Pengguna VANTA",
        );

        if (currentRole === "staff") {
          setActivities([]);
          setErrorMessage(
            "Halaman ini menampilkan seluruh aktivitas untuk Admin dan aktivitas pesanan milik pelanggan. Staff dapat melakukan aktivitas melalui dashboard Staff.",
          );
          return;
        }

        if (currentRole === "customer") {
          const { data, error } = await supabase
            .from("notifications")
            .select("id,user_id,ticket_id,ticket_code,title,description,category,created_at")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(100);
          if (error) throw error;
          setActivities((data ?? []).map((item) => ({
            id: item.id,
            actor_id: null,
            actor_name: "VANTA",
            actor_role: "system",
            action: item.title.includes("Penawaran") ? "order_quote.offered"
              : item.title.toLowerCase().includes("logistik") ? "fulfillment.updated"
                : "ticket.updated",
            entity_type: item.category === "Pembayaran" ? "payment" : "ticket",
            entity_id: item.ticket_id,
            ticket_id: item.ticket_id,
            ticket_code: item.ticket_code,
            customer_user_id: item.user_id,
            old_values: null,
            new_values: null,
            details: item.title + (item.description ? " · " + item.description : ""),
            created_at: item.created_at,
          })));
        } else {
          const { data, error } = await supabase
            .from("activity_logs")
            .select(
              "id,actor_id,actor_name,actor_role,action,entity_type,entity_id,ticket_id,ticket_code,customer_user_id,old_values,new_values,details,created_at",
            )
            .order("created_at", { ascending: false })
            .limit(100);
          if (error) throw error;
          setActivities((data ?? []) as ActivityLog[]);
        }
      } catch (error) {
        console.error("Gagal memuat Activity Logs:", error);
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Aktivitas belum dapat dimuat. Silakan coba kembali.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router],
  );

  useEffect(() => {
    void loadActivities();

    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setActivities([]);
        router.replace("/login");
      }
    });

    return () => subscription.unsubscribe();
  }, [loadActivities, router]);

  const filteredActivities = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return activities.filter((item) => {
      const matchesFilter = filter === "all" || actionGroup(item) === filter;

      const searchable = [
        item.actor_name,
        item.actor_role,
        item.action,
        item.entity_type,
        item.ticket_code ?? "",
        item.details ?? "",
        valueSummary(item.old_values),
        valueSummary(item.new_values),
      ]
        .join(" ")
        .toLowerCase();

      return matchesFilter && searchable.includes(keyword);
    });
  }, [activities, filter, search]);

  const stats = useMemo(
    () => ({
      all: activities.length,
      ticket: activities.filter((item) => actionGroup(item) === "ticket")
        .length,
      payment: activities.filter((item) => actionGroup(item) === "payment")
        .length,
      account: activities.filter((item) => actionGroup(item) === "account")
        .length,
    }),
    [activities],
  );

  if (loading) {
    return (
      <main className="activity-page">
        <div className="activity-loading">
          <span className="activity-spinner" />
          <p>Memuat riwayat aktivitas VANTA...</p>
        </div>
        <style jsx>{`
          .activity-page {
            min-height: 100vh;
            background: #f6f8fb;
            display: grid;
            place-items: center;
            padding: 24px;
            color: #182230;
            font-family: Arial, sans-serif;
          }
          .activity-loading {
            text-align: center;
            color: #64748b;
          }
          .activity-spinner {
            display: inline-block;
            width: 30px;
            height: 30px;
            border: 3px solid #dbe4ee;
            border-top-color: #176b57;
            border-radius: 50%;
            animation: spin 0.8s linear infinite;
          }
          @keyframes spin {
            to {
              transform: rotate(360deg);
            }
          }
        `}</style>
      </main>
    );
  }

  return (
    <main className="activity-page">
      <div className="activity-shell">
        <header className="activity-header">
          <Link href="/" className="brand">
            VANTA<span>.</span>
          </Link>
          <nav className="header-nav" aria-label="Navigasi utama">
            {role === "admin" ? (
              <Link href="/admin">Dashboard Admin</Link>
            ) : (
              <Link href="/user">Dashboard Saya</Link>
            )}
            <span className="current-nav">Notifications</span>
          </nav>
          <div className="profile-chip">
            <span className="avatar">
              {displayName.charAt(0).toUpperCase()}
            </span>
            <span>
              <b>{displayName}</b>
              <small>{roleLabel(role ?? "customer")}</small>
            </span>
          </div>
        </header>

        <section className="intro">
          <div>
            <p className="eyebrow">VANTA LAUNDRYUNAI · ACTIVITY CENTER</p>
            <h1>Riwayat Aktivitas</h1>
            <p className="intro-copy">
              Pantau perubahan pesanan, pembayaran, dan aktivitas pengelolaan
              VANTA.
            </p>
          </div>
          <button
            type="button"
            className="refresh-button"
            onClick={() => void loadActivities(true)}
            disabled={refreshing}
          >
            <span aria-hidden="true">↻</span>{" "}
            {refreshing ? "Memuat..." : "Muat ulang"}
          </button>
        </section>

        {role === "admin" && (
          <section className="stats-grid" aria-label="Ringkasan aktivitas">
            <article className="stat-card">
              <span>Total aktivitas</span>
              <strong>{stats.all}</strong>
              <small>Riwayat yang tersedia</small>
            </article>
            <article className="stat-card">
              <span>Pesanan</span>
              <strong>{stats.ticket}</strong>
              <small>Pembuatan dan perubahan tiket</small>
            </article>
            <article className="stat-card">
              <span>Pembayaran</span>
              <strong>{stats.payment}</strong>
              <small>Bukti dan verifikasi pembayaran</small>
            </article>
            <article className="stat-card">
              <span>Akun</span>
              <strong>{stats.account}</strong>
              <small>Perubahan profil Staff</small>
            </article>
          </section>
        )}

        <section className="activity-panel">
          <div className="panel-heading">
            <div>
              <h2>Aktivitas terbaru</h2>
              <p>
                {role === "admin"
                  ? "Menampilkan aktivitas Admin dan Staff."
                  : "Menampilkan aktivitas yang berkaitan dengan pesanan akun Anda."}
              </p>
            </div>
            <span className="live-label">
              <i /> Data Supabase
            </span>
          </div>

          <div className="toolbar">
            <div
              className="filter-tabs"
              role="group"
              aria-label="Filter aktivitas"
            >
              {(
                [
                  ["all", "Semua"],
                  ["ticket", "Pesanan"],
                  ["payment", "Pembayaran"],
                  ...(role === "admin"
                    ? [["account", "Akun"] as [ActivityFilter, string]]
                    : []),
                ] as [ActivityFilter, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={filter === value ? "filter-active" : ""}
                  onClick={() => setFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <input
              className="search-input"
              type="search"
              placeholder="Cari tiket, aktivitas, atau pelaku..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Cari aktivitas"
            />
          </div>

          {errorMessage && (
            <div className="notice" role="status">
              <strong>Informasi</strong>
              <p>{errorMessage}</p>
            </div>
          )}

          {!errorMessage && filteredActivities.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">◷</div>
              <h3>
                {activities.length === 0
                  ? "Belum ada aktivitas"
                  : "Aktivitas tidak ditemukan"}
              </h3>
              <p>
                {activities.length === 0
                  ? "Aktivitas akan muncul di sini setelah ada pesanan, perubahan status, atau proses pembayaran yang tercatat."
                  : "Coba ubah kata kunci atau pilih filter aktivitas yang lain."}
              </p>
            </div>
          ) : (
            filteredActivities.length > 0 && (
              <div className="activity-list">
                {filteredActivities.map((item) => {
                  const oldSummary = valueSummary(item.old_values);
                  const newSummary = valueSummary(item.new_values);

                  return (
                    <article className="activity-item" key={item.id}>
                      <div className={`activity-marker ${actionGroup(item)}`}>
                        {actionGroup(item) === "payment"
                          ? "₽"
                          : actionGroup(item) === "account"
                            ? "♙"
                            : "↗"}
                      </div>
                      <div className="activity-content">
                        <div className="activity-topline">
                          <h3>{actionLabel(item.action)}</h3>
                          <time dateTime={item.created_at}>
                            {formatDate(item.created_at)}
                          </time>
                        </div>
                        <p className="activity-description">
                          {item.details ||
                            "Aktivitas tercatat pada sistem VANTA."}
                        </p>
                        <div className="activity-meta">
                          <span className="actor">
                            {item.actor_name} · {roleLabel(item.actor_role)}
                          </span>
                          {item.ticket_code && (
                            <span className="ticket-tag">
                              Tiket {item.ticket_code}
                            </span>
                          )}
                        </div>
                        {(oldSummary || newSummary) && (
                          <div className="change-summary">
                            {oldSummary && (
                              <span>
                                <b>Sebelumnya:</b> {oldSummary}
                              </span>
                            )}
                            {newSummary && (
                              <span>
                                <b>Sesudahnya:</b> {newSummary}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          )}
          <div className="panel-footer">
            Menampilkan maksimal 100 aktivitas terbaru.
          </div>
        </section>

        <footer className="activity-footer">
          <Link href="/">VANTA LaundryUNAI</Link>
          <span>Riwayat aktivitas tersimpan di Supabase.</span>
        </footer>
      </div>

      <style jsx>{`
        .activity-page {
          min-height: 100vh;
          background: #f5f8f7;
          color: #172b27;
          padding: 0 22px 42px;
          font-family: Arial, Helvetica, sans-serif;
        }
        .activity-shell {
          max-width: 1120px;
          margin: 0 auto;
        }
        .activity-header {
          height: 76px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid #e3ebe7;
          gap: 20px;
        }
        .brand {
          font-size: 23px;
          font-weight: 900;
          letter-spacing: 2px;
          color: #153f35;
          text-decoration: none;
        }
        .brand span {
          color: #d29a42;
        }
        .header-nav {
          display: flex;
          align-items: center;
          gap: 24px;
          font-size: 13px;
        }
        .header-nav a {
          color: #64756f;
          text-decoration: none;
        }
        .current-nav {
          font-weight: 700;
          color: #176b57;
          border-bottom: 2px solid #176b57;
          padding: 29px 0 25px;
        }
        .profile-chip {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 12px;
        }
        .profile-chip b,
        .profile-chip small {
          display: block;
        }
        .profile-chip small {
          margin-top: 4px;
          color: #7b8984;
        }
        .avatar {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          display: grid;
          place-items: center;
          background: #e1eee8;
          color: #176b57;
          font-weight: 800;
        }
        .intro {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          padding: 42px 0 26px;
          gap: 18px;
        }
        .eyebrow {
          font-size: 10px;
          letter-spacing: 1.8px;
          font-weight: 800;
          color: #21816a;
          margin: 0 0 12px;
        }
        .intro h1 {
          font-size: 34px;
          letter-spacing: -1px;
          margin: 0;
          color: #173c32;
        }
        .intro-copy {
          font-size: 14px;
          color: #73817b;
          margin: 10px 0 0;
          line-height: 1.6;
        }
        .refresh-button {
          border: 1px solid #d5e2dc;
          background: #fff;
          color: #245d4e;
          border-radius: 10px;
          padding: 11px 15px;
          font-weight: 700;
          cursor: pointer;
        }
        .refresh-button:disabled {
          opacity: 0.6;
          cursor: wait;
        }
        .refresh-button span {
          font-size: 17px;
          margin-right: 5px;
        }
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
          margin-bottom: 22px;
        }
        .stat-card {
          background: #fff;
          border: 1px solid #e6eeea;
          border-radius: 14px;
          padding: 17px 18px;
          box-shadow: 0 4px 16px rgba(28, 64, 52, 0.035);
        }
        .stat-card span,
        .stat-card small {
          display: block;
          color: #718078;
          font-size: 12px;
        }
        .stat-card strong {
          display: block;
          font-size: 28px;
          margin: 8px 0 5px;
          color: #194b3e;
        }
        .stat-card small {
          font-size: 11px;
        }
        .activity-panel {
          background: #fff;
          border: 1px solid #e3ebe7;
          border-radius: 16px;
          box-shadow: 0 8px 28px rgba(29, 65, 52, 0.045);
          overflow: hidden;
        }
        .panel-heading {
          padding: 23px 24px 18px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .panel-heading h2 {
          font-size: 18px;
          margin: 0;
          color: #1c3e34;
        }
        .panel-heading p {
          font-size: 12px;
          color: #7a8781;
          margin: 7px 0 0;
        }
        .live-label {
          font-size: 11px;
          color: #4d7567;
          background: #edf7f1;
          border-radius: 30px;
          padding: 7px 10px;
          white-space: nowrap;
        }
        .live-label i {
          display: inline-block;
          width: 6px;
          height: 6px;
          background: #2b9a68;
          border-radius: 50%;
          margin-right: 6px;
        }
        .toolbar {
          padding: 0 24px 17px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          border-bottom: 1px solid #edf1ef;
        }
        .filter-tabs {
          display: flex;
          gap: 5px;
          flex-wrap: wrap;
        }
        .filter-tabs button {
          border: 0;
          background: transparent;
          color: #718078;
          padding: 9px 12px;
          border-radius: 8px;
          font-size: 12px;
          cursor: pointer;
        }
        .filter-tabs button.filter-active {
          background: #eaf4ef;
          color: #176b57;
          font-weight: 800;
        }
        .search-input {
          width: min(310px, 100%);
          border: 1px solid #dfe8e3;
          border-radius: 9px;
          padding: 10px 12px;
          font-size: 12px;
          outline: none;
          color: #243b33;
        }
        .search-input:focus {
          border-color: #69a58e;
          box-shadow: 0 0 0 3px rgba(47, 133, 101, 0.1);
        }
        .notice {
          margin: 20px 24px 0;
          background: #fff8e9;
          border: 1px solid #f0dfb7;
          border-radius: 10px;
          padding: 13px 15px;
          color: #76551a;
        }
        .notice strong {
          font-size: 12px;
        }
        .notice p {
          font-size: 12px;
          line-height: 1.6;
          margin: 5px 0 0;
        }
        .empty-state {
          text-align: center;
          padding: 58px 22px 62px;
          color: #78867f;
        }
        .empty-icon {
          width: 48px;
          height: 48px;
          margin: 0 auto 14px;
          border-radius: 50%;
          display: grid;
          place-items: center;
          background: #eef5f1;
          color: #39836a;
          font-size: 26px;
        }
        .empty-state h3 {
          color: #294b3e;
          font-size: 16px;
          margin: 0 0 8px;
        }
        .empty-state p {
          font-size: 12px;
          line-height: 1.7;
          max-width: 420px;
          margin: 0 auto;
        }
        .activity-list {
          padding: 4px 24px;
        }
        .activity-item {
          display: flex;
          gap: 14px;
          padding: 19px 0;
          border-bottom: 1px solid #edf1ef;
        }
        .activity-item:last-child {
          border-bottom: 0;
        }
        .activity-marker {
          width: 36px;
          height: 36px;
          flex: 0 0 36px;
          border-radius: 11px;
          display: grid;
          place-items: center;
          font-weight: 800;
          background: #eaf4ef;
          color: #27745d;
        }
        .activity-marker.payment {
          background: #fff4e5;
          color: #a66b1b;
        }
        .activity-marker.account {
          background: #eef0fb;
          color: #5d62a4;
        }
        .activity-content {
          min-width: 0;
          flex: 1;
        }
        .activity-topline {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
        }
        .activity-topline h3 {
          font-size: 13px;
          margin: 1px 0 0;
          color: #234438;
        }
        .activity-topline time {
          font-size: 10px;
          color: #89958f;
          white-space: nowrap;
        }
        .activity-description {
          font-size: 12px;
          line-height: 1.6;
          color: #697970;
          margin: 7px 0 9px;
        }
        .activity-meta {
          display: flex;
          gap: 8px;
          align-items: center;
          flex-wrap: wrap;
          font-size: 10px;
        }
        .actor {
          color: #62736a;
        }
        .ticket-tag {
          background: #f0f5f2;
          color: #477263;
          padding: 5px 8px;
          border-radius: 6px;
          font-weight: 700;
        }
        .change-summary {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          margin-top: 9px;
        }
        .change-summary span {
          font-size: 10px;
          color: #66766e;
          background: #f7f9f8;
          border: 1px solid #edf1ef;
          border-radius: 6px;
          padding: 6px 8px;
        }
        .change-summary b {
          color: #3c5b4d;
        }
        .panel-footer {
          border-top: 1px solid #edf1ef;
          padding: 13px 24px;
          color: #89958f;
          font-size: 10px;
        }
        .activity-footer {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          padding: 22px 2px;
          color: #8a9690;
          font-size: 11px;
        }
        .activity-footer a {
          color: #4c7464;
          text-decoration: none;
          font-weight: 700;
        }
        @media (max-width: 760px) {
          .activity-page {
            padding: 0 14px 28px;
          }
          .activity-header {
            height: auto;
            min-height: 68px;
            flex-wrap: wrap;
            padding: 13px 0;
          }
          .header-nav {
            order: 3;
            width: 100%;
            gap: 18px;
          }
          .current-nav {
            padding: 8px 0;
          }
          .intro {
            padding: 30px 0 20px;
            align-items: flex-start;
            flex-direction: column;
          }
          .intro h1 {
            font-size: 29px;
          }
          .stats-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 9px;
          }
          .stat-card {
            padding: 14px;
          }
          .panel-heading {
            padding: 19px 16px 15px;
          }
          .toolbar {
            padding: 0 16px 15px;
            align-items: stretch;
            flex-direction: column;
          }
          .search-input {
            width: 100%;
            box-sizing: border-box;
          }
          .activity-list {
            padding: 3px 16px;
          }
          .activity-topline {
            flex-direction: column;
            gap: 5px;
          }
          .activity-topline time {
            white-space: normal;
          }
          .activity-item {
            gap: 10px;
          }
          .activity-marker {
            width: 32px;
            height: 32px;
            flex-basis: 32px;
          }
          .activity-footer {
            flex-direction: column;
          }
          .profile-chip {
            margin-left: auto;
          }
        }
      `}</style>
    </main>
  );
}
