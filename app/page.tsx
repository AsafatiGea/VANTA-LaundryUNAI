"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { DEMO_TICKETS } from "@/lib/types";
import styles from "./home.module.css";

export default function Home() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const ticketCode = code.trim().toUpperCase();

    if (!/^VNT-[A-Z0-9]{5,10}$/.test(ticketCode)) {
      setError("Format ID tiket belum benar. Contoh: VNT-00125");
      return;
    }

    setBusy(true);
    setError("");

    const ticketExists = DEMO_TICKETS.some(
      (ticket) => ticket.ticket_code === ticketCode,
    );

    if (!ticketExists) {
      setError(
        "ID tiket tidak ditemukan. Untuk demo, gunakan VNT-00125 atau VNT-00126.",
      );
      setBusy(false);
      return;
    }

    router.push(`/ticket/${ticketCode}`);
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" className={styles.brand} aria-label="VANTA beranda">
            <span className={styles.brandMark}>V</span>
            <span className={styles.brandText}>
              <strong>VANTA</strong>
              <small>LAUNDRYUNAI</small>
            </span>
          </Link>

          <nav className={styles.desktopNav} aria-label="Navigasi utama">
            <a href="#layanan">Layanan</a>
            <a href="#cara-kerja">Cara Kerja</a>
            <a href="#lacak">Lacak Pesanan</a>
          </nav>

          <div className={styles.headerActions}>
            <Link href="/login" className={styles.loginLink}>
              Masuk
            </Link>
            <Link href="/register" className={styles.headerButton}>
              Buat Akun <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <div className={styles.eyebrow}>
              <span className={styles.liveDot} />
              LAUNDRY SERVICE · UNIVERSITAS ADVENT INDONESIA
            </div>

            <h1>
              Lebih praktis.
              <br />
              Lebih teratur.
              <br />
              <span>Lebih VANTA.</span>
            </h1>

            <p className={styles.heroDescription}>
              Urusan laundry jadi lebih mudah. Pantau status cucian, periksa
              detail pesanan, dan kelola aktivitas laundry dari satu tempat.
            </p>

            <div className={styles.heroActions}>
              <Link href="/register" className={styles.goldButton}>
                Mulai Sekarang <span aria-hidden="true">→</span>
              </Link>
              <a href="#lacak" className={styles.outlineButton}>
                Lacak Pesanan
              </a>
            </div>

            <div className={styles.heroTrust}>
              <span className={styles.trustIcon}>✓</span>
              <span>Informasi pesanan dalam satu dashboard</span>
            </div>
          </div>

          <div
            className={styles.heroVisual}
            aria-label="Panel ilustrasi layanan VANTA"
          >
            <div className={styles.visualTopline}>
              <span className={styles.visualBrand}>VANTA / SERVICE</span>
              <span className={styles.visualStatus}>CLEAN & ORGANIZED</span>
            </div>
            <div className={styles.visualSymbol}>
              <span className={styles.symbolRing} />
              <span className={styles.symbolV}>V</span>
              <span className={styles.symbolSpark}>✦</span>
            </div>
            <div className={styles.visualCaption}>
              <span>YOUR LAUNDRY,</span>
              <strong>IN GOOD HANDS.</strong>
            </div>
            <div className={styles.visualBottom}>
              <span>UNAI CAMPUS SERVICE</span>
              <span>01 — 03</span>
            </div>
            <div className={styles.floatingCard}>
              <span className={styles.floatingIcon}>⌁</span>
              <span>
                <small>ORDER EXPERIENCE</small>
                <strong>Simple. Clear. Convenient.</strong>
              </span>
            </div>
          </div>
        </div>
        <div className={styles.heroFooter}>
          <span>DESIGNED FOR EVERYDAY CAMPUS LIFE</span>
          <span>
            VANTA LAUNDRYUNAI <b>✦</b>
          </span>
        </div>
      </section>

      <section className={styles.trackingSection} id="lacak">
        <div className={styles.sectionIntro}>
          <span className={styles.sectionKicker}>ORDER TRACKING</span>
          <h2>Bagaimana status cucianmu?</h2>
          <p>
            Masukkan ID tiket pada bukti penerimaan untuk melihat detail
            pesanan.
          </p>
        </div>

        <div className={styles.trackingCard}>
          <div className={styles.trackingIcon} aria-hidden="true">
            ⌕
          </div>
          <div className={styles.trackingContent}>
            <h3>Lacak pesanan laundry</h3>
            <p>Gunakan kode tiket yang diberikan saat cucian diterima.</p>

            <form className={styles.trackingForm} onSubmit={submit}>
              <label htmlFor="ticket-code">ID TIKET</label>
              <div className={styles.inputRow}>
                <input
                  id="ticket-code"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.toUpperCase());
                    setError("");
                  }}
                  placeholder="Contoh: VNT-00125"
                  autoCapitalize="characters"
                  autoComplete="off"
                  required
                  aria-describedby={error ? "ticket-error" : "ticket-hint"}
                />
                <button type="submit" disabled={busy}>
                  {busy ? "Memeriksa..." : "Lacak Tiket"}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
              <small id="ticket-hint" className={styles.inputHint}>
                Pastikan kode tiket dimasukkan dengan benar.
              </small>
              {error && (
                <p
                  id="ticket-error"
                  className={styles.errorMessage}
                  role="alert"
                >
                  {error}
                </p>
              )}
            </form>
          </div>
          <div className={styles.qrAlternative}>
            <span className={styles.qrIcon} aria-hidden="true">
              ▦
            </span>
            <strong>Atau gunakan QR Code</strong>
            <p>Pindai kode pada bukti penerimaan laundry.</p>
            <Link href="/scan">
              Buka pemindai <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </section>

      <section className={styles.servicesSection} id="layanan">
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.sectionKicker}>VANTA EXPERIENCE</span>
            <h2>Semua informasi, lebih mudah diakses.</h2>
          </div>
          <p>
            Satu platform untuk membantu pelanggan mengetahui perkembangan
            pesanan dan mengelola aktivitas laundry.
          </p>
        </div>

        <div className={styles.featureGrid}>
          <article className={styles.featureCard}>
            <span className={styles.featureNumber}>01</span>
            <span className={styles.featureIcon}>◷</span>
            <h3>Pantau Pesanan</h3>
            <p>Periksa perkembangan status cucian menggunakan ID tiket.</p>
          </article>
          <article className={styles.featureCard}>
            <span className={styles.featureNumber}>02</span>
            <span className={styles.featureIcon}>▦</span>
            <h3>Scan QR Code</h3>
            <p>Akses informasi tiket dengan memindai QR Code pada nota.</p>
          </article>
          <article className={styles.featureCard}>
            <span className={styles.featureNumber}>03</span>
            <span className={styles.featureIcon}>▤</span>
            <h3>Riwayat Terpusat</h3>
            <p>Lihat kembali daftar pesanan melalui akun pelanggan VANTA.</p>
          </article>
        </div>
      </section>

      <section className={styles.processSection} id="cara-kerja">
        <div className={styles.processIntro}>
          <span className={styles.sectionKicker}>HOW IT WORKS</span>
          <h2>Alur yang sederhana.</h2>
          <p>Mulai dari menerima tiket hingga memantau perkembangan cucian.</p>
        </div>
        <div className={styles.processSteps}>
          <div className={styles.processStep}>
            <span>01</span>
            <div>
              <strong>Terima ID Tiket</strong>
              <p>Simpan kode tiket dari bukti penerimaan laundry.</p>
            </div>
          </div>
          <div className={styles.processConnector} />
          <div className={styles.processStep}>
            <span>02</span>
            <div>
              <strong>Lacak Pesanan</strong>
              <p>Masukkan ID tiket atau pindai QR Code.</p>
            </div>
          </div>
          <div className={styles.processConnector} />
          <div className={styles.processStep}>
            <span>03</span>
            <div>
              <strong>Pantau Status</strong>
              <p>Periksa informasi perkembangan pesanan melalui website.</p>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.accountBanner}>
        <div className={styles.bannerAccent} aria-hidden="true">
          V
        </div>
        <div className={styles.bannerText}>
          <span className={styles.sectionKicker}>VANTA ACCOUNT</span>
          <h2>Kelola laundry dalam satu akun.</h2>
          <p>
            Buat akun untuk mengakses riwayat pesanan, informasi pembayaran, dan
            fitur pelanggan yang tersedia.
          </p>
        </div>
        <div className={styles.bannerActions}>
          <Link href="/register" className={styles.goldButton}>
            Daftar Gratis <span aria-hidden="true">→</span>
          </Link>
          <Link href="/login" className={styles.bannerLogin}>
            Sudah punya akun? Masuk
          </Link>
        </div>
      </section>

      <footer className={styles.footer}>
        <Link href="/" className={styles.footerBrand}>
          <span className={styles.brandMark}>V</span>
          <span>
            <strong>VANTA</strong>
            <small>LAUNDRYUNAI</small>
          </span>
        </Link>
        <p>Platform layanan laundry Universitas Advent Indonesia.</p>
        <div className={styles.footerLinks}>
          <Link href="/privacy">Privasi</Link>
          <Link href="/feedback">Kirim Masukan</Link>
          <Link href="/login">Masuk</Link>
        </div>
        <div className={styles.copyright}>
          <span>© {new Date().getFullYear()} VANTA · LaundryUNAI</span>
          <span>
            BUILT FOR CAMPUS LIFE <b>✦</b>
          </span>
        </div>
      </footer>
    </main>
  );
}
