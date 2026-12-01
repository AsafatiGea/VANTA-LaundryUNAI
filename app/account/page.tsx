"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type OrderStatus =
  | "Menunggu Pembayaran"
  | "Diterima"
  | "Diproses"
  | "Selesai"
  | "Diambil";

type FilterStatus = "Semua" | OrderStatus;

type Order = {
  id: string;
  ticket_code: string | null;
  service_code: string | null;
  created_at: string;
  estimated_at: string | null;
  status: string;
  payment_status: string;
  total_amount: number | null;
};

type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
};

const FILTERS: FilterStatus[] = [
  "Semua",
  "Menunggu Pembayaran",
  "Diterima",
  "Diproses",
  "Selesai",
  "Diambil",
];

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string | null) {
  if (!value) return "Belum ditentukan";

  return new Date(value).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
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

function statusClass(status: string) {
  if (status === "Selesai" || status === "Diambil") {
    return "account-success";
  }

  if (status === "Diproses") {
    return "account-processing";
  }

  return "account-pending";
}

export default function AccountPage() {
  const router = useRouter();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterStatus>("Semua");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadAccount() {
      if (!supabase) {
        if (active) {
          setErrorMessage("Konfigurasi Supabase belum tersedia.");
          setLoading(false);
        }
        return;
      }

      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (error) throw error;

        if (!user) {
          router.replace("/login");
          return;
        }

        const customerName =
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          user.email?.split("@")[0] ||
          "Pelanggan VANTA";

        const customerEmail = user.email ?? "";
        const customerPhone = user.user_metadata?.phone ?? "";

        if (active) {
          setCustomer({
            id: user.id,
            name: customerName,
            email: customerEmail,
            phone: customerPhone,
          });
        }

        const { data: orderData, error: orderError } = await supabase
          .from("tickets")
          .select(
            "id,ticket_code,service_code,created_at,estimated_at,status,payment_status,total_amount",
          )
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (orderError) throw orderError;

        if (active) {
          setOrders((orderData ?? []) as Order[]);
        }
      } catch (error) {
        console.error("Gagal memuat dashboard pelanggan:", error);

        if (active) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Gagal mengambil data pelanggan.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadAccount();

    return () => {
      active = false;
    };
  }, [router]);

  const filteredOrders = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesFilter =
        activeFilter === "Semua" || order.status === activeFilter;

      const code = (order.ticket_code ?? "").toLowerCase();
      const service = serviceName(order.service_code).toLowerCase();

      const matchesSearch = code.includes(keyword) || service.includes(keyword);

      return matchesFilter && matchesSearch;
    });
  }, [orders, activeFilter, search]);

  const totalOrders = orders.length;

  const activeOrders = orders.filter(
    (order) =>
      order.status === "Menunggu Pembayaran" ||
      order.status === "Diterima" ||
      order.status === "Diproses",
  ).length;

  const completedOrders = orders.filter(
    (order) => order.status === "Selesai" || order.status === "Diambil",
  ).length;

  const totalSpending = orders
    .filter((order) => order.payment_status === "Lunas")
    .reduce((total, order) => total + Number(order.total_amount ?? 0), 0);

  async function logout() {
    if (!supabase || loggingOut) return;

    const confirmed = window.confirm(
      "Apakah Anda yakin ingin keluar dari akun VANTA?",
    );

    if (!confirmed) return;

    setLoggingOut(true);
    setErrorMessage("");

    const { error } = await supabase.auth.signOut();

    if (error) {
      setErrorMessage(error.message);
      setLoggingOut(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="account-page">
        <div className="account-empty">
          <strong>Memuat dashboard pelanggan...</strong>
          <p>Mengambil informasi akun dan pesanan Anda.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="account-page">
      <header className="account-header">
        {/* Logo tetap berada di area pelanggan */}
        <Link href="/account" className="account-brand">
          <span className="account-brand-icon">V</span>
          <span>
            <strong>VANTA</strong>
            <small>LAUNDRYUNAI</small>
          </span>
        </Link>

        <nav className="account-nav">
          <Link href="/account" className="account-nav-link">
            Dashboard
          </Link>

          <Link href="/scan" className="account-nav-link">
            Scan Tiket
          </Link>

          <Link href="/notifications" className="account-nav-link">
            Notifikasi
          </Link>

          <span className="account-avatar">
            {customer?.name?.charAt(0).toUpperCase() ?? "P"}
          </span>
        </nav>
      </header>

      <div className="account-layout">
        <aside className="account-sidebar">
          <div className="account-profile">
            <div className="account-profile-avatar">
              {customer?.name?.charAt(0).toUpperCase() ?? "P"}
            </div>

            <strong>{customer?.name ?? "Pelanggan VANTA"}</strong>

            <span>{customer?.email ?? "-"}</span>

            <span className="account-member">MEMBER PELANGGAN</span>
          </div>

          <div className="account-side-menu">
            <a href="#overview" className="active">
              <span>▦</span> Ringkasan
            </a>

            <a href="#orders">
              <span>▤</span> Riwayat Pesanan
            </a>

            <a href="#profile">
              <span>♙</span> Profil Saya
            </a>

            <Link href="/notifications">
              <span>♧</span> Notifikasi
            </Link>
          </div>

          <div className="account-sidebar-bottom">
            <button
              type="button"
              className="account-home-link"
              onClick={logout}
              disabled={loggingOut}
            >
              {loggingOut ? "Keluar..." : "Keluar dari akun"}
            </button>
          </div>
        </aside>

        <section className="account-main">
          <div className="account-welcome" id="overview">
            <div>
              <span className="account-eyebrow">CUSTOMER DASHBOARD</span>

              <h1>Selamat datang, {customer?.name}!</h1>

              <p>Pantau pesanan laundry dan aktivitas akun Anda di sini.</p>
            </div>

            <Link href="/scan" className="account-scan-button">
              ⌗ Lacak Tiket
            </Link>
          </div>

          {errorMessage && (
            <div className="account-empty" role="alert">
              <strong>Informasi dashboard</strong>
              <p>{errorMessage}</p>
            </div>
          )}

          <div className="account-stats">
            <div className="account-stat-card">
              <div className="account-stat-icon teal">▤</div>
              <span>Total Pesanan</span>
              <strong>{totalOrders}</strong>
              <small>Seluruh transaksi</small>
            </div>

            <div className="account-stat-card">
              <div className="account-stat-icon orange">◷</div>
              <span>Sedang Diproses</span>
              <strong>{activeOrders}</strong>
              <small>Pesanan aktif</small>
            </div>

            <div className="account-stat-card">
              <div className="account-stat-icon green">✓</div>
              <span>Selesai</span>
              <strong>{completedOrders}</strong>
              <small>Pesanan selesai / diambil</small>
            </div>
          </div>

          <section className="account-panel" id="orders">
            <div className="account-panel-heading">
              <div>
                <h2>Riwayat Pesanan</h2>
                <p>Daftar transaksi laundry Anda.</p>
              </div>

              <span className="account-order-count">
                {filteredOrders.length} pesanan
              </span>
            </div>

            <div className="account-order-tools">
              <div className="account-search">
                <span>⌕</span>

                <input
                  type="search"
                  placeholder="Cari kode tiket atau layanan..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>

              <div className="account-filters">
                {FILTERS.map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    className={activeFilter === filter ? "selected" : ""}
                    onClick={() => setActiveFilter(filter)}
                    aria-pressed={activeFilter === filter}
                  >
                    {filter}
                  </button>
                ))}
              </div>
            </div>

            <div className="account-order-list">
              {filteredOrders.length > 0 ? (
                filteredOrders.map((order) => (
                  <article className="account-order" key={order.id}>
                    <div className="account-order-icon">▤</div>

                    <div className="account-order-info">
                      <strong>
                        {order.ticket_code ?? "Tiket belum diterbitkan"}
                      </strong>

                      <span>{serviceName(order.service_code)}</span>

                      <small>Pesanan: {formatDate(order.created_at)}</small>

                      <small>
                        Estimasi selesai: {formatDate(order.estimated_at)}
                      </small>
                    </div>

                    <div className="account-order-details">
                      <span className="account-order-label">
                        Total pembayaran
                      </span>

                      <strong>
                        {formatRupiah(Number(order.total_amount ?? 0))}
                      </strong>

                      <span className="account-payment">
                        Pembayaran: {order.payment_status}
                      </span>
                    </div>

                    <div className="account-order-status">
                      <span
                        className={`account-badge ${statusClass(order.status)}`}
                      >
                        {order.status}
                      </span>

                      {order.ticket_code && (
                        <Link
                          href={`/ticket/${encodeURIComponent(
                            order.ticket_code,
                          )}`}
                        >
                          Detail →
                        </Link>
                      )}
                    </div>
                  </article>
                ))
              ) : (
                <div className="account-empty">
                  <span>▤</span>

                  <strong>
                    {orders.length === 0
                      ? "Belum ada pesanan"
                      : "Pesanan tidak ditemukan"}
                  </strong>

                  <p>
                    {orders.length === 0
                      ? "Pesanan yang terhubung dengan akun Anda akan muncul di sini."
                      : "Coba ubah pencarian atau filter status pesanan."}
                  </p>
                </div>
              )}
            </div>
          </section>

          <section className="account-profile-panel" id="profile">
            <div>
              <h2>Informasi Akun</h2>
              <p>Informasi profil pelanggan VANTA.</p>
            </div>

            <div className="account-profile-fields">
              <div>
                <span>Nama pelanggan</span>
                <strong>{customer?.name ?? "-"}</strong>
              </div>

              <div>
                <span>Email</span>
                <strong>{customer?.email ?? "-"}</strong>
              </div>

              <div>
                <span>Nomor telepon</span>
                <strong>{customer?.phone || "Belum diatur"}</strong>
              </div>

              <div>
                <span>Status akun</span>
                <strong className="account-verified">Terdaftar</strong>
              </div>

              <div>
                <span>Total transaksi lunas</span>
                <strong>{formatRupiah(totalSpending)}</strong>
              </div>
            </div>
          </section>

          <footer className="account-footer">
            VANTA LaundryUNAI · Sistem Pelayanan Laundry
          </footer>
        </section>
      </div>
    </main>
  );
}
