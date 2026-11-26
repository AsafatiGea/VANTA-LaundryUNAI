"use client";

import { useMemo, useState } from "react";
import AdminSidebar from "@/components/admin-sidebar";

const reportData = [
  { day: "Sen", orders: 12, revenue: 420000 },
  { day: "Sel", orders: 18, revenue: 630000 },
  { day: "Rab", orders: 15, revenue: 510000 },
  { day: "Kam", orders: 22, revenue: 780000 },
  { day: "Jum", orders: 26, revenue: 920000 },
  { day: "Sab", orders: 30, revenue: 1100000 },
  { day: "Min", orders: 9, revenue: 310000 },
];

const statusData = [
  { label: "Diterima", count: 18, percent: 18, color: "#4285d4" },
  { label: "Diproses", count: 42, percent: 42, color: "#e6a23c" },
  { label: "Selesai", count: 28, percent: 28, color: "#159b72" },
  { label: "Diambil", count: 12, percent: 12, color: "#8b73c9" },
];

const paymentData = [
  { name: "QRIS", amount: 2450000, percent: 48 },
  { name: "DANA", amount: 1150000, percent: 23 },
  { name: "SeaBank", amount: 850000, percent: 17 },
  { name: "BRI", amount: 600000, percent: 12 },
];

function rupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export default function AdminReportsPage() {
  const [period, setPeriod] = useState("7");
  const [selectedMetric, setSelectedMetric] = useState("revenue");

  const visibleData = useMemo(() => {
    if (period === "7") return reportData;

    if (period === "30") {
      return reportData.map((item) => ({
        ...item,
        orders: item.orders * 4,
        revenue: item.revenue * 4,
      }));
    }

    return reportData.map((item) => ({
      ...item,
      orders: item.orders * 12,
      revenue: item.revenue * 12,
    }));
  }, [period]);

  const totalOrders = visibleData.reduce((sum, item) => sum + item.orders, 0);

  const totalRevenue = visibleData.reduce((sum, item) => sum + item.revenue, 0);

  const maxValue = Math.max(
    ...visibleData.map((item) =>
      selectedMetric === "revenue" ? item.revenue : item.orders,
    ),
  );

  function exportCSV() {
    const rows = [
      ["Hari", "Jumlah Pesanan", "Pendapatan"],
      ...visibleData.map((item) => [
        item.day,
        String(item.orders),
        String(item.revenue),
      ]),
    ];

    const csv = rows.map((row) => row.join(",")).join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "laporan-vanta.csv";
    anchor.click();

    URL.revokeObjectURL(url);
  }

  return (
    <main className="vanta-reports">
      <AdminSidebar />

      <section className="vanta-reports-content">
        <header className="vanta-reports-header">
          <div>
            <div className="vanta-reports-breadcrumb">
              Admin / <strong>Laporan</strong>
            </div>

            <h1>Laporan dan Analitik</h1>

            <p>Pantau performa operasional dan transaksi LaundryUNAI.</p>
          </div>

          <button type="button" onClick={exportCSV}>
            ↓ Export CSV
          </button>
        </header>

        <div className="vanta-reports-toolbar">
          <div>
            <strong>Ringkasan Performa</strong>
            <small>Data demonstrasi untuk tampilan laporan.</small>
          </div>

          <select value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="7">7 hari terakhir</option>
            <option value="30">30 hari terakhir</option>
            <option value="90">90 hari terakhir</option>
          </select>
        </div>

        <section className="vanta-reports-stats">
          <article>
            <span className="vanta-report-icon blue">▤</span>

            <div>
              <small>Total Pesanan</small>
              <strong>{totalOrders}</strong>
              <span>Pesanan pada periode ini</span>
            </div>
          </article>

          <article>
            <span className="vanta-report-icon green">↗</span>

            <div>
              <small>Total Pendapatan</small>
              <strong>{rupiah(totalRevenue)}</strong>
              <span>Nilai demonstrasi</span>
            </div>
          </article>

          <article>
            <span className="vanta-report-icon orange">◷</span>

            <div>
              <small>Sedang Diproses</small>
              <strong>42</strong>
              <span>Pesanan aktif</span>
            </div>
          </article>

          <article>
            <span className="vanta-report-icon purple">✓</span>

            <div>
              <small>Tingkat Penyelesaian</small>
              <strong>40%</strong>
              <span>Selesai dan diambil</span>
            </div>
          </article>
        </section>

        <section className="vanta-reports-chart-panel">
          <div className="vanta-reports-panel-heading">
            <div>
              <h2>Tren Performa</h2>
              <p>Perbandingan aktivitas pesanan dan pendapatan.</p>
            </div>

            <div className="vanta-reports-metric-switch">
              <button
                type="button"
                className={selectedMetric === "revenue" ? "active" : ""}
                onClick={() => setSelectedMetric("revenue")}
              >
                Pendapatan
              </button>

              <button
                type="button"
                className={selectedMetric === "orders" ? "active" : ""}
                onClick={() => setSelectedMetric("orders")}
              >
                Pesanan
              </button>
            </div>
          </div>

          <div className="vanta-reports-chart">
            {visibleData.map((item) => {
              const value =
                selectedMetric === "revenue" ? item.revenue : item.orders;

              const height = Math.max(5, (value / maxValue) * 100);

              return (
                <div className="vanta-reports-chart-column" key={item.day}>
                  <strong>
                    {selectedMetric === "revenue"
                      ? `${Math.round(value / 1000)}k`
                      : value}
                  </strong>

                  <div className="vanta-reports-bar-track">
                    <div
                      className="vanta-reports-bar"
                      style={{ height: `${height}%` }}
                    />
                  </div>

                  <small>{item.day}</small>
                </div>
              );
            })}
          </div>

          <div className="vanta-reports-chart-note">
            * Grafik menggunakan data contoh, bukan transaksi aktual.
          </div>
        </section>

        <div className="vanta-reports-bottom-grid">
          <section className="vanta-reports-card">
            <div className="vanta-reports-panel-heading">
              <div>
                <h2>Status Pesanan</h2>
                <p>Distribusi status cucian.</p>
              </div>
            </div>

            <div className="vanta-reports-status-list">
              {statusData.map((item) => (
                <div key={item.label}>
                  <div className="vanta-reports-status-heading">
                    <span>
                      <i style={{ background: item.color }} />
                      {item.label}
                    </span>

                    <strong>{item.count} pesanan</strong>
                  </div>

                  <div className="vanta-reports-progress">
                    <span
                      style={{
                        width: `${item.percent}%`,
                        background: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="vanta-reports-card">
            <div className="vanta-reports-panel-heading">
              <div>
                <h2>Metode Pembayaran</h2>
                <p>Distribusi transaksi demonstrasi.</p>
              </div>
            </div>

            <div className="vanta-reports-payment-list">
              {paymentData.map((item) => (
                <div key={item.name}>
                  <div className="vanta-reports-payment-heading">
                    <strong>{item.name}</strong>
                    <span>{rupiah(item.amount)}</span>
                  </div>

                  <div className="vanta-reports-progress">
                    <span style={{ width: `${item.percent}%` }} />
                  </div>

                  <small>{item.percent}% dari total pembayaran contoh</small>
                </div>
              ))}
            </div>
          </section>
        </div>

        <footer className="vanta-reports-footer">
          VANTA — LaundryUNAI · Panel Administrasi
        </footer>
      </section>
    </main>
  );
}
