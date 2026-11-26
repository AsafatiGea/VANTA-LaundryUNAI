"use client";

import Link from "next/link";
import { useState } from "react";

type PaymentMethod = "QRIS" | "DANA" | "SeaBank" | "BRI";

const METHODS: {
  id: PaymentMethod;
  name: string;
  description: string;
  icon: string;
}[] = [
  {
    id: "QRIS",
    name: "QRIS",
    description: "Pembayaran melalui aplikasi yang mendukung QRIS",
    icon: "▦",
  },
  {
    id: "DANA",
    name: "DANA",
    description: "Pembayaran melalui dompet digital DANA",
    icon: "D",
  },
  {
    id: "SeaBank",
    name: "SeaBank",
    description: "Transfer melalui aplikasi SeaBank",
    icon: "S",
  },
  {
    id: "BRI",
    name: "Bank BRI",
    description: "Transfer melalui rekening Bank BRI",
    icon: "B",
  },
];

const PAYMENT_GUIDANCE: Record<
  PaymentMethod,
  { title: string; description: string }
> = {
  QRIS: {
    title: "Pembayaran QRIS",
    description:
      "Kode QR pembayaran resmi akan ditampilkan setelah konfigurasi merchant VANTA tersedia.",
  },
  DANA: {
    title: "Pembayaran DANA",
    description:
      "Nomor atau tujuan pembayaran resmi DANA akan ditampilkan setelah dikonfigurasi oleh administrator.",
  },
  SeaBank: {
    title: "Transfer SeaBank",
    description:
      "Informasi rekening tujuan SeaBank akan ditampilkan setelah rekening resmi VANTA dikonfigurasi.",
  },
  BRI: {
    title: "Transfer Bank BRI",
    description:
      "Informasi rekening tujuan BRI akan ditampilkan setelah rekening resmi VANTA dikonfigurasi.",
  },
};

export default function PaymentPage() {
  const [method, setMethod] = useState<PaymentMethod>("QRIS");
  const [showNotice, setShowNotice] = useState(false);

  const selectedMethod = METHODS.find((item) => item.id === method)!;
  const guidance = PAYMENT_GUIDANCE[method];

  function handleContinue() {
    setShowNotice(true);
  }

  return (
    <main className="payment-page">
      <header className="payment-header">
        <Link href="/" className="payment-brand">
          <span className="payment-brand-icon">V</span>
          <span>
            <strong>VANTA</strong>
            <small>LAUNDRYUNAI</small>
          </span>
        </Link>

        <Link href="/" className="payment-back">
          ← Kembali ke Beranda
        </Link>
      </header>

      <section className="payment-container">
        <div className="payment-heading">
          <span className="payment-eyebrow">TRANSAKSI PELANGGAN</span>
          <h1>Pembayaran Pesanan</h1>
          <p>
            Pilih metode pembayaran yang paling nyaman untuk menyelesaikan
            transaksi laundry Anda.
          </p>
        </div>

        <div className="payment-layout">
          <section className="payment-main-card">
            <div className="payment-section-heading">
              <div>
                <span className="payment-step">01</span>
                <div>
                  <h2>Pilih metode pembayaran</h2>
                  <p>Tersedia empat pilihan pembayaran.</p>
                </div>
              </div>
            </div>

            <div className="payment-method-list">
              {METHODS.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={`payment-method ${
                    method === item.id ? "selected" : ""
                  }`}
                  onClick={() => {
                    setMethod(item.id);
                    setShowNotice(false);
                  }}
                  aria-pressed={method === item.id}
                >
                  <span
                    className={`payment-method-icon ${item.id.toLowerCase()}`}
                  >
                    {item.icon}
                  </span>

                  <span className="payment-method-info">
                    <strong>{item.name}</strong>
                    <small>{item.description}</small>
                  </span>

                  <span className="payment-radio">
                    {method === item.id ? "✓" : ""}
                  </span>
                </button>
              ))}
            </div>

            <div className="payment-instruction">
              <span className="payment-instruction-icon">i</span>
              <div>
                <strong>{guidance.title}</strong>
                <p>{guidance.description}</p>
              </div>
            </div>

            <div className="payment-selected-info">
              <span>Metode yang dipilih</span>
              <strong>{selectedMethod.name}</strong>
              <small>
                Anda dapat mengganti metode pembayaran sebelum melanjutkan.
              </small>
            </div>

            {showNotice && (
              <div className="payment-demo-notice" role="status">
                <strong>Instruksi pembayaran belum tersedia.</strong>
                <p>
                  Ini masih tampilan demonstrasi. Belum ada pembayaran yang
                  diproses atau dikonfirmasi. Silakan menunggu konfigurasi
                  pembayaran resmi VANTA.
                </p>
              </div>
            )}

            <button
              type="button"
              className="payment-submit"
              onClick={handleContinue}
            >
              Lanjutkan Pembayaran →
            </button>

            <p className="payment-secure-note">
              <span>✓</span> Jangan melakukan transfer sebelum informasi
              pembayaran resmi tersedia.
            </p>
          </section>

          <aside className="payment-summary">
            <div className="payment-summary-heading">
              <h2>Ringkasan Tagihan</h2>
              <span>Pesanan baru</span>
            </div>

            <div className="payment-summary-placeholder">
              <span>▤</span>
              <strong>Menunggu rincian pesanan</strong>
              <p>
                Detail layanan, jumlah cucian, dan biaya akan muncul setelah
                pesanan dibuat oleh petugas.
              </p>
            </div>

            <div className="payment-summary-lines">
              <div>
                <span>Subtotal</span>
                <strong>Belum tersedia</strong>
              </div>
              <div>
                <span>Biaya tambahan</span>
                <strong>Belum tersedia</strong>
              </div>
              <div>
                <span>Diskon</span>
                <strong>Belum tersedia</strong>
              </div>
            </div>

            <div className="payment-total">
              <span>Total pembayaran</span>
              <strong>Menunggu tagihan</strong>
            </div>

            <div className="payment-ticket-note">
              <span>ⓘ</span>
              <p>
                Kode tiket VANTA hanya diterbitkan setelah pembayaran berhasil
                diverifikasi oleh petugas.
              </p>
            </div>
          </aside>
        </div>

        <div className="payment-bottom-info">
          <div className="payment-bottom-icon">✓</div>
          <div>
            <strong>Alur transaksi VANTA</strong>
            <p>
              Pesanan dibuat → Tagihan diterbitkan → Pelanggan membayar →
              Pembayaran diverifikasi → Kode tiket diterbitkan.
            </p>
          </div>
        </div>

        <footer className="payment-footer">
          VANTA LaundryUNAI · Sistem Pelayanan Laundry
        </footer>
      </section>
    </main>
  );
}
