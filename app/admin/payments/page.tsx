"use client";

import { useMemo, useState } from "react";
import AdminSidebar from "@/components/admin-sidebar";

type Payment = {
  id: number;
  code: string;
  customer: string;
  method: "QRIS" | "DANA" | "SeaBank" | "BRI";
  amount: number;
  date: string;
  status: "Lunas" | "Menunggu Pembayaran" | "Gagal";
};

const INITIAL_PAYMENTS: Payment[] = [
  {
    id: 1,
    code: "VNT-00125",
    customer: "Pelanggan A",
    method: "QRIS",
    amount: 25000,
    date: "10 Nov 2026, 09.15",
    status: "Lunas",
  },
  {
    id: 2,
    code: "VNT-00126",
    customer: "Pelanggan B",
    method: "DANA",
    amount: 35000,
    date: "08 Nov 2026, 14.20",
    status: "Lunas",
  },
  {
    id: 3,
    code: "Menunggu tiket",
    customer: "Pelanggan C",
    method: "SeaBank",
    amount: 18000,
    date: "26 Nov 2026, 10.30",
    status: "Menunggu Pembayaran",
  },
  {
    id: 4,
    code: "VNT-00128",
    customer: "Pelanggan D",
    method: "BRI",
    amount: 22000,
    date: "07 Nov 2026, 11.00",
    status: "Lunas",
  },
  {
    id: 5,
    code: "Menunggu tiket",
    customer: "Pelanggan E",
    method: "QRIS",
    amount: 30000,
    date: "26 Nov 2026, 11.45",
    status: "Menunggu Pembayaran",
  },
];

const METHODS = ["Semua", "QRIS", "DANA", "SeaBank", "BRI"];
const STATUSES = ["Semua", "Lunas", "Menunggu Pembayaran", "Gagal"];

function rupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState(INITIAL_PAYMENTS);
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("Semua");
  const [status, setStatus] = useState("Semua");
  const [selected, setSelected] = useState<Payment | null>(null);

  const filtered = useMemo(() => {
    return payments.filter((payment) => {
      const query = search.toLowerCase();

      const matchesSearch =
        payment.customer.toLowerCase().includes(query) ||
        payment.code.toLowerCase().includes(query);

      const matchesMethod = method === "Semua" || payment.method === method;

      const matchesStatus = status === "Semua" || payment.status === status;

      return matchesSearch && matchesMethod && matchesStatus;
    });
  }, [payments, search, method, status]);

  const paidPayments = payments.filter((p) => p.status === "Lunas");

  const pendingPayments = payments.filter(
    (p) => p.status === "Menunggu Pembayaran",
  );

  const totalRevenue = paidPayments.reduce((sum, p) => sum + p.amount, 0);

  const pendingAmount = pendingPayments.reduce((sum, p) => sum + p.amount, 0);

  function confirmDemoPayment(id: number) {
    setPayments((current) =>
      current.map((payment) =>
        payment.id === id ? { ...payment, status: "Lunas" } : payment,
      ),
    );

    setSelected(null);
  }

  function markDemoFailed(id: number) {
    setPayments((current) =>
      current.map((payment) =>
        payment.id === id ? { ...payment, status: "Gagal" } : payment,
      ),
    );

    setSelected(null);
  }

  return (
    <main className="payments-page">
      <AdminSidebar />

      <section className="payments-main">
        <header className="payments-topbar">
          <div>
            <span>VANTA / ADMIN / PEMBAYARAN</span>
            <h1>Manajemen Pembayaran</h1>
          </div>

          <div className="payments-admin-avatar">A</div>
        </header>

        <div className="payments-welcome">
          <div>
            <h2>Transaksi Pembayaran</h2>
            <p>Pantau pembayaran pelanggan dan status transaksi laundry.</p>
          </div>
        </div>

        <section className="payments-stats">
          <article>
            <span>Total Transaksi</span>
            <strong>{payments.length}</strong>
            <small>Seluruh transaksi demonstrasi</small>
          </article>

          <article>
            <span>Pembayaran Lunas</span>
            <strong>{paidPayments.length}</strong>
            <small>{rupiah(totalRevenue)} diterima</small>
          </article>

          <article>
            <span>Menunggu Pembayaran</span>
            <strong>{pendingPayments.length}</strong>
            <small>{rupiah(pendingAmount)} belum dibayar</small>
          </article>
        </section>

        <section className="payments-panel">
          <div className="payments-panel-heading">
            <div>
              <h3>Daftar Transaksi</h3>
              <p>Informasi seluruh transaksi pembayaran pelanggan.</p>
            </div>

            <span>{filtered.length} transaksi</span>
          </div>

          <div className="payments-filters">
            <div className="payments-search">
              <span>⌕</span>

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode tiket atau pelanggan..."
              />
            </div>

            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              {METHODS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="payments-table-wrap">
            <table className="payments-table">
              <thead>
                <tr>
                  <th>KODE TIKET</th>
                  <th>PELANGGAN</th>
                  <th>METODE</th>
                  <th>TANGGAL</th>
                  <th>JUMLAH</th>
                  <th>STATUS</th>
                  <th>AKSI</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map((payment) => (
                  <tr key={payment.id}>
                    <td>
                      <strong>{payment.code}</strong>
                    </td>

                    <td>{payment.customer}</td>

                    <td>{payment.method}</td>

                    <td>{payment.date}</td>

                    <td>
                      <strong>{rupiah(payment.amount)}</strong>
                    </td>

                    <td>
                      <span
                        className={`payments-badge ${
                          payment.status === "Lunas"
                            ? "paid"
                            : payment.status === "Gagal"
                              ? "failed"
                              : "pending"
                        }`}
                      >
                        {payment.status}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="payments-detail-button"
                        onClick={() => setSelected(payment)}
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filtered.length === 0 && (
              <div className="payments-empty">
                <span>▤</span>
                <strong>Transaksi tidak ditemukan</strong>
                <p>Coba ubah kata pencarian atau filter transaksi.</p>
              </div>
            )}
          </div>
        </section>

        <div className="payments-info">
          <span>i</span>

          <div>
            <strong>Verifikasi pembayaran otomatis</strong>
            <p>
              Dalam implementasi sebenarnya, status lunas harus berasal dari
              konfirmasi penyedia pembayaran atau sistem verifikasi yang
              tervalidasi, bukan hanya perubahan manual dari dashboard. Kode
              tiket diterbitkan setelah konfirmasi pembayaran berhasil.
            </p>
          </div>
        </div>

        <footer className="payments-footer">
          VANTA LaundryUNAI · Manajemen Pembayaran
        </footer>
      </section>

      {selected && (
        <div
          className="payments-modal-overlay"
          onClick={() => setSelected(null)}
        >
          <section
            className="payments-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-detail-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="payments-modal-heading">
              <div>
                <h3 id="payment-detail-title">Detail Transaksi</h3>
                <p>Informasi pembayaran pelanggan.</p>
              </div>

              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Tutup detail"
              >
                ×
              </button>
            </div>

            <div className="payments-detail-list">
              <div>
                <span>Kode tiket</span>
                <strong>{selected.code}</strong>
              </div>

              <div>
                <span>Pelanggan</span>
                <strong>{selected.customer}</strong>
              </div>

              <div>
                <span>Metode pembayaran</span>
                <strong>{selected.method}</strong>
              </div>

              <div>
                <span>Tanggal transaksi</span>
                <strong>{selected.date}</strong>
              </div>

              <div>
                <span>Total tagihan</span>
                <strong>{rupiah(selected.amount)}</strong>
              </div>

              <div>
                <span>Status</span>
                <strong>{selected.status}</strong>
              </div>
            </div>

            {selected.status === "Menunggu Pembayaran" && (
              <div className="payments-demo-actions">
                <p>
                  Aksi berikut hanya simulasi UI. Jangan gunakan untuk
                  mengonfirmasi pembayaran sungguhan.
                </p>

                <button
                  type="button"
                  onClick={() => confirmDemoPayment(selected.id)}
                >
                  Simulasikan Lunas
                </button>

                <button
                  type="button"
                  onClick={() => markDemoFailed(selected.id)}
                >
                  Simulasikan Gagal
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
