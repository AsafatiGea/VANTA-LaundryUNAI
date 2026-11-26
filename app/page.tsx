
"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { DEMO_TICKETS } from "@/lib/types";

export default function Home() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const router = useRouter();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const ticketCode = code.trim().toUpperCase();

    if (!/^VNT-[A-Z0-9]{5,10}$/.test(ticketCode)) {
      setError("Format ID Tiket belum benar. Contoh: VNT-00125");
      return;
    }

    setBusy(true);
    setError("");

    const ticketExists = DEMO_TICKETS.some(
      (ticket) => ticket.ticket_code === ticketCode
    );

    if (!ticketExists) {
      setError("ID Tiket tidak ditemukan. Gunakan VNT-00125 atau VNT-00126 untuk demo.");
      setBusy(false);
      return;
    }

    router.push(`/ticket/${ticketCode}`);
  }

  return (
    <main className="shell">
      <header className="topbar">
        <Link href="/" className="logo">
          VANTA
        </Link>

        <nav>
          <Link href="/scan">Scan QR</Link>
          <Link href="/login">Masuk</Link>
          <Link href="/register" className="primary">
            Daftar
          </Link>
        </nav>
      </header>

      <section className="home-layout">
        <div className="home-content">
          <div className="home-eyebrow">
            <span className="home-eyebrow-dot" />
            LAUNDRY SERVICE · UNAI
          </div>

          <h1>
            Urusan laundry,
            <br />
            <span>lebih mudah bersama VANTA.</span>
          </h1>

          <p className="home-description">
            Pantau perjalanan cucianmu, periksa status pesanan, dan akses
            layanan laundry dalam satu tempat.
          </p>

          <div className="home-features">
            <div>
              <span className="feature-icon">✓</span>
              Pelacakan pesanan
            </div>
            <div>
              <span className="feature-icon">✓</span>
              Informasi lebih praktis
            </div>
            <div>
              <span className="feature-icon">✓</span>
              Akses melalui ID tiket
            </div>
          </div>
        </div>

        <div className="lookup-panel">
          <div className="lookup-panel-heading">
            <div>
              <span className="section-eyebrow">ORDER TRACKING</span>
              <h2>Periksa cucianmu</h2>
              <p>Masukkan ID tiket dari bukti penerimaan laundry.</p>
            </div>

            <div className="lookup-icon">⌕</div>
          </div>

          <form className="lookup-form" onSubmit={submit}>
            <label htmlFor="ticket">ID TIKET LAUNDRY</label>

            <input
              id="ticket"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setError("");
              }}
              placeholder="Contoh: VNT-00125"
              autoCapitalize="characters"
              autoComplete="off"
              required
            />

            <p className="input-hint">
              Masukkan kode yang tertera pada nota laundry.
            </p>

            <button
              type="submit"
              className="primary wide"
              disabled={busy}
            >
              {busy ? "Memeriksa..." : "Periksa status pesanan"}
              <span>→</span>
            </button>

            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </form>

          <div className="scan-alternative">
            <div className="scan-symbol">▦</div>
            <div>
              <b>Memiliki QR Code?</b>
              <p>Pindai kode pada bukti penerimaan laundry.</p>
            </div>
            <Link href="/scan" className="scan-link">
              Scan →
            </Link>
          </div>
        </div>
      </section>

      <section className="account-promo">
        <div>
          <span className="section-eyebrow">VANTA ACCOUNT</span>
          <h2>Kelola seluruh cucianmu dalam satu akun.</h2>
          <p>
            Daftar secara gratis untuk mengakses riwayat pesanan, informasi
            pembayaran, dan perkembangan laundry.
          </p>
        </div>

        <div className="account-actions">
          <Link href="/register" className="primary">
            Buat akun gratis →
          </Link>
          <Link href="/login" className="secondary">
            Sudah punya akun? Masuk
          </Link>
        </div>
      </section>

      <footer className="footer">
        <span>© 2026 VANTA · LaundryUNAI</span>
        <span>Mode demonstrasi</span>
      </footer>
    </main>
  );
}
