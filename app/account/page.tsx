"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type OrderStatus = "Diterima" | "Diproses" | "Selesai" | "Diambil";
type PaymentStatus = "Lunas";

type Order = {
  code: string;
  service: string;
  date: string;
  estimated: string;
  status: OrderStatus;
  payment: PaymentStatus;
  total: number;
};

type FilterStatus = "Semua" | OrderStatus;

const DEMO_ORDERS: Order[] = [
  {
    code: "VNT-00125",
    service: "Cuci dan Lipat",
    date: "26 Nov 2026",
    estimated: "29 Nov 2026",
    status: "Diproses",
    payment: "Lunas",
    total: 25000,
  },
  {
    code: "VNT-00126",
    service: "Paket Lengkap",
    date: "24 Nov 2026",
    estimated: "28 Nov 2026",
    status: "Selesai",
    payment: "Lunas",
    total: 35000,
  },
  {
    code: "VNT-00120",
    service: "Cuci Saja",
    date: "20 Nov 2026",
    estimated: "23 Nov 2026",
    status: "Diambil",
    payment: "Lunas",
    total: 18000,
  },
  {
    code: "VNT-00118",
    service: "Cuci dan Lipat",
    date: "18 Nov 2026",
    estimated: "21 Nov 2026",
    status: "Diterima",
    payment: "Lunas",
    total: 22000,
  },
];

const FILTERS: FilterStatus[] = [
  "Semua",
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

function statusClass(status: OrderStatus) {
  if (status === "Selesai" || status === "Diambil") {
    return "account-success";
  }

  if (status === "Diproses") {
    return "account-processing";
  }

  return "account-pending";
}

export default function AccountPage() {
  const [activeFilter, setActiveFilter] = useState<FilterStatus>("Semua");

  const [search, setSearch] = useState("");

  const filteredOrders = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return DEMO_ORDERS.filter((order) => {
      const matchesFilter =
        activeFilter === "Semua" || order.status === activeFilter;

      const matchesSearch =
        order.code.toLowerCase().includes(keyword) ||
        order.service.toLowerCase().includes(keyword);

      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, search]);

  const totalOrders = DEMO_ORDERS.length;

  const activeOrders = DEMO_ORDERS.filter(
    (order) => order.status === "Diterima" || order.status === "Diproses",
  ).length;

  const completedOrders = DEMO_ORDERS.filter(
    (order) => order.status === "Selesai" || order.status === "Diambil",
  ).length;

  const totalSpending = DEMO_ORDERS.filter(
    (order) => order.payment === "Lunas",
  ).reduce((total, order) => total + order.total, 0);

  return (
    <main className="account-page">
      <header className="account-header">
        <Link href="/" className="account-brand">
          <span className="account-brand-icon">V</span>
          <span>
            <strong>VANTA</strong>
            <small>LAUNDRYUNAI</small>
          </span>
        </Link>

        <nav className="account-nav">
          <Link href="/" className="account-nav-link">
            Beranda
          </Link>

          <Link href="/scan" className="account-nav-link">
            Scan Tiket
          </Link>

          <Link href="/notifications" className="account-nav-link">
            Notifikasi
          </Link>

          <span className="account-avatar">P</span>
        </nav>
      </header>

      <div className="account-layout">
        <aside className="account-sidebar">
          <div className="account-profile">
            <div className="account-profile-avatar">P</div>

            <strong>Pelanggan VANTA</strong>
            <span>pelanggan@email.com</span>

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
            <Link href="/" className="account-home-link">
              ← Kembali ke Beranda
            </Link>
          </div>
        </aside>

        <section className="account-main">
          <div className="account-welcome" id="overview">
            <div>
              <span className="account-eyebrow">CUSTOMER DASHBOARD</span>

              <h1>Selamat datang!</h1>

              <p>Pantau pesanan laundry dan aktivitas akun Anda di sini.</p>
            </div>

            <Link href="/scan" className="account-scan-button">
              ⌗ Lacak Tiket
            </Link>
          </div>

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
                  <article className="account-order" key={order.code}>
                    <div className="account-order-icon">▤</div>

                    <div className="account-order-info">
                      <strong>{order.code}</strong>
                      <span>{order.service}</span>
                      <small>Pesanan: {order.date}</small>
                      <small>Estimasi selesai: {order.estimated}</small>
                    </div>

                    <div className="account-order-details">
                      <span className="account-order-label">
                        Total pembayaran
                      </span>

                      <strong>{formatRupiah(order.total)}</strong>

                      <span className="account-payment">
                        Pembayaran: {order.payment}
                      </span>
                    </div>

                    <div className="account-order-status">
                      <span
                        className={`account-badge ${statusClass(order.status)}`}
                      >
                        {order.status}
                      </span>

                      <Link href={`/ticket/${encodeURIComponent(order.code)}`}>
                        Detail →
                      </Link>
                    </div>
                  </article>
                ))
              ) : (
                <div className="account-empty">
                  <span>▤</span>
                  <strong>Pesanan tidak ditemukan</strong>
                  <p>Coba ubah pencarian atau filter status pesanan.</p>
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
                <strong>Pelanggan VANTA</strong>
              </div>

              <div>
                <span>Email</span>
                <strong>pelanggan@email.com</strong>
              </div>

              <div>
                <span>Nomor telepon</span>
                <strong>Belum diatur</strong>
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

          <div className="auth-demo-notice">
            <span>ⓘ</span>
            <p>
              Mode demonstrasi UI. Data pelanggan dan riwayat pesanan belum
              terhubung ke database.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
