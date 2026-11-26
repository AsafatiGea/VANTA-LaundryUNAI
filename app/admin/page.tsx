"use client";

import Link from "next/link";
import { useState } from "react";
import AdminSidebar from "@/components/admin-sidebar";

const RECENT_ORDERS = [
  {
    code: "VNT-00125",
    customer: "Pelanggan A",
    service: "Cuci dan Lipat",
    amount: "Rp25.000",
    payment: "Lunas",
    status: "Diproses",
  },
  {
    code: "VNT-00126",
    customer: "Pelanggan B",
    service: "Paket Lengkap",
    amount: "Rp35.000",
    payment: "Lunas",
    status: "Selesai",
  },
  {
    code: "Belum terbit",
    customer: "Pelanggan C",
    service: "Cuci Saja",
    amount: "Rp18.000",
    payment: "Menunggu",
    status: "Menunggu pembayaran",
  },
  {
    code: "VNT-00128",
    customer: "Pelanggan D",
    service: "Cuci dan Lipat",
    amount: "Rp22.000",
    payment: "Lunas",
    status: "Diambil",
  },
];

const CHART_DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const CHART_VALUES = [35, 55, 43, 72, 50, 85, 65];

export default function AdminPage() {
  const [period, setPeriod] = useState("7 hari terakhir");

  return (
    <main className="admin-page">
      <AdminSidebar />

      <section className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="admin-top-label">VANTA / ADMIN</span>
            <h1>Dashboard</h1>
          </div>

          <div className="admin-top-actions">
            <span className="admin-date">Panel Administrasi</span>
            <div className="admin-top-avatar">A</div>
          </div>
        </header>

        <div className="admin-welcome">
          <div>
            <h2>Ringkasan Operasional</h2>
            <p>
              Pantau aktivitas laundry dan kinerja layanan VANTA dalam satu
              halaman.
            </p>
          </div>

          <Link href="/staff" className="admin-primary-button">
            + Kelola Pesanan
          </Link>
        </div>

        <div className="admin-period">
          <span>Periode laporan</span>
          <select value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option>7 hari terakhir</option>
            <option>30 hari terakhir</option>
            <option>Bulan ini</option>
            <option>Tahun ini</option>
          </select>
        </div>

        <section className="admin-stats">
          <article className="admin-stat">
            <div className="admin-stat-top">
              <span>Total Pesanan</span>
              <span className="admin-stat-icon teal">▤</span>
            </div>
            <strong>128</strong>
            <small>Data demonstrasi</small>
          </article>

          <article className="admin-stat">
            <div className="admin-stat-top">
              <span>Pesanan Aktif</span>
              <span className="admin-stat-icon orange">◷</span>
            </div>
            <strong>18</strong>
            <small>Dalam proses pengerjaan</small>
          </article>

          <article className="admin-stat">
            <div className="admin-stat-top">
              <span>Pesanan Selesai</span>
              <span className="admin-stat-icon green">✓</span>
            </div>
            <strong>102</strong>
            <small>Termasuk pesanan diambil</small>
          </article>

          <article className="admin-stat">
            <div className="admin-stat-top">
              <span>Menunggu Pembayaran</span>
              <span className="admin-stat-icon purple">Rp</span>
            </div>
            <strong>8</strong>
            <small>Menunggu verifikasi pembayaran</small>
          </article>
        </section>

        <section className="admin-content-grid">
          <article className="admin-panel admin-revenue">
            <div className="admin-panel-heading">
              <div>
                <h3>Ringkasan Pendapatan</h3>
                <p>Ilustrasi pendapatan berdasarkan periode pilihan.</p>
              </div>
              <span className="admin-chart-period">{period}</span>
            </div>

            <div className="admin-revenue-total">
              <strong>Rp2.450.000</strong>
              <span>Data demonstrasi</span>
            </div>

            <div className="admin-chart">
              {CHART_VALUES.map((height, index) => (
                <div className="admin-chart-column" key={CHART_DAYS[index]}>
                  <div
                    className="admin-chart-bar"
                    style={{ height: `${height}%` }}
                  />
                  <span>{CHART_DAYS[index]}</span>
                </div>
              ))}
            </div>
          </article>

          <article className="admin-panel admin-quick-panel">
            <div className="admin-panel-heading">
              <div>
                <h3>Akses Cepat</h3>
                <p>Pengelolaan sistem VANTA.</p>
              </div>
            </div>

            <div className="admin-quick-links">
              <Link href="/admin/services">
                <span className="quick-icon teal">◇</span>
                <span>
                  <strong>Atur Layanan & Tarif</strong>
                  <small>Jenis layanan dan harga</small>
                </span>
                <b>→</b>
              </Link>

              <Link href="/admin/payments">
                <span className="quick-icon green">Rp</span>
                <span>
                  <strong>Pembayaran</strong>
                  <small>Pantau transaksi pelanggan</small>
                </span>
                <b>→</b>
              </Link>

              <Link href="/admin/users">
                <span className="quick-icon purple">♙</span>
                <span>
                  <strong>Manajemen Pengguna</strong>
                  <small>Petugas dan pelanggan</small>
                </span>
                <b>→</b>
              </Link>

              <Link href="/staff">
                <span className="quick-icon orange">▤</span>
                <span>
                  <strong>Operasional Laundry</strong>
                  <small>Kelola pesanan laundry</small>
                </span>
                <b>→</b>
              </Link>

              <Link href="/admin/reports">
                <span className="quick-icon teal">▥</span>
                <span>
                  <strong>Laporan dan Analitik</strong>
                  <small>Pantau performa operasional</small>
                </span>
                <b>→</b>
              </Link>

              <Link href="/admin/settings">
                <span className="quick-icon purple">⚙</span>
                <span>
                  <strong>Pengaturan Sistem</strong>
                  <small>Konfigurasi VANTA</small>
                </span>
                <b>→</b>
              </Link>
            </div>
          </article>
        </section>

        <section className="admin-panel admin-orders-panel">
          <div className="admin-panel-heading">
            <div>
              <h3>Pesanan Terbaru</h3>
              <p>Ringkasan aktivitas pesanan laundry.</p>
            </div>
            <Link href="/staff" className="admin-view-all">
              Lihat semua →
            </Link>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>KODE TIKET</th>
                  <th>PELANGGAN</th>
                  <th>LAYANAN</th>
                  <th>TOTAL</th>
                  <th>PEMBAYARAN</th>
                  <th>STATUS</th>
                </tr>
              </thead>

              <tbody>
                {RECENT_ORDERS.map((order) => (
                  <tr key={order.code}>
                    <td>
                      <strong>{order.code}</strong>
                    </td>
                    <td>{order.customer}</td>
                    <td>{order.service}</td>
                    <td>{order.amount}</td>
                    <td>
                      <span
                        className={`admin-payment-badge ${
                          order.payment === "Lunas" ? "paid" : "waiting"
                        }`}
                      >
                        {order.payment}
                      </span>
                    </td>
                    <td>
                      <span className="admin-order-status">{order.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="admin-footer">
          VANTA LaundryUNAI · Administrator Dashboard
        </footer>
      </section>
    </main>
  );
}
