"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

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

    router.push(`/status/${encodeURIComponent(ticketCode)}`);
  }

  return (
    <main className="page">
      <header className="header">
        <div className="headerInner">
          <Link href="/" className="brand" aria-label="VANTA beranda">
            <span className="brandMark">V</span>
            <span className="brandText">
              <strong>VANTA</strong>
              <small>LAUNDRYUNAI</small>
            </span>
          </Link>

          <nav className="desktopNav" aria-label="Navigasi utama">
            <a href="#layanan">Layanan</a>
            <a href="#cara-kerja">Cara Kerja</a>
            <a href="#lacak">Lacak Pesanan</a>
          </nav>

          <div className="headerActions">
            <Link href="/login" className="loginLink">
              Masuk
            </Link>
            <Link href="/register" className="headerButton">
              Buat Akun <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </header>

      <section className="hero">
        <div className="heroGlow" aria-hidden="true" />
        <div className="heroInner">
          <div className="heroCopy">
            <div className="eyebrow">
              <span className="liveDot" />
              LAUNDRY SERVICE · UNIVERSITAS ADVENT INDONESIA
            </div>

            <h1>
              Lebih praktis.
              <br />
              Lebih teratur.
              <br />
              <span>Lebih VANTA.</span>
            </h1>

            <p className="heroDescription">
              Urusan laundry jadi lebih mudah. Pantau status cucian, periksa
              detail pesanan, dan kelola aktivitas laundry dari satu tempat.
            </p>

            <div className="heroActions">
              <Link href="/register" className="goldButton">
                Mulai Sekarang <span aria-hidden="true">→</span>
              </Link>
              <a href="#lacak" className="outlineButton">
                Lacak Pesanan
              </a>
            </div>

            <div className="heroTrust">
              <span className="trustIcon">✓</span>
              <span>Informasi pesanan dalam satu dashboard</span>
            </div>
          </div>

          <div
            className="heroVisual"
            aria-label="Panel ilustrasi layanan VANTA"
          >
            <div className="visualTopline">
              <span className="visualBrand">VANTA / SERVICE</span>
              <span className="visualStatus">CLEAN & ORGANIZED</span>
            </div>
            <div className="visualSymbol">
              <span className="symbolRing" />
              <span className="symbolV">V</span>
              <span className="symbolSpark">✦</span>
            </div>
            <div className="visualCaption">
              <span>YOUR LAUNDRY,</span>
              <strong>IN GOOD HANDS.</strong>
            </div>
            <div className="visualBottom">
              <span>UNAI CAMPUS SERVICE</span>
              <span>01 — 03</span>
            </div>
            <div className="floatingCard">
              <span className="floatingIcon">⌁</span>
              <span>
                <small>ORDER EXPERIENCE</small>
                <strong>Simple. Clear. Convenient.</strong>
              </span>
            </div>
          </div>
        </div>
        <div className="heroFooter">
          <span>DESIGNED FOR EVERYDAY CAMPUS LIFE</span>
          <span>
            VANTA LAUNDRYUNAI <b>✦</b>
          </span>
        </div>
      </section>

      <section className="trackingSection" id="lacak">
        <div className="sectionIntro">
          <span className="sectionKicker">ORDER TRACKING</span>
          <h2>Bagaimana status cucianmu?</h2>
          <p>
            Masukkan ID tiket pada bukti penerimaan untuk melihat detail
            pesanan.
          </p>
        </div>

        <div className="trackingCard">
          <div className="trackingIcon" aria-hidden="true">
            ⌕
          </div>
          <div className="trackingContent">
            <h3>Lacak pesanan laundry</h3>
            <p>Gunakan kode tiket yang diberikan saat cucian diterima.</p>

            <form className="trackingForm" onSubmit={submit}>
              <label htmlFor="ticket-code">ID TIKET</label>
              <div className="inputRow">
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
              <small id="ticket-hint" className="inputHint">
                Pastikan kode tiket dimasukkan dengan benar.
              </small>
              {error && (
                <p id="ticket-error" className="errorMessage" role="alert">
                  {error}
                </p>
              )}
            </form>
          </div>
          <div className="qrAlternative">
            <span className="qrIcon" aria-hidden="true">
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

      <section className="servicesSection" id="layanan">
        <div className="sectionHeading">
          <div>
            <span className="sectionKicker">VANTA EXPERIENCE</span>
            <h2>Semua informasi, lebih mudah diakses.</h2>
          </div>
          <p>
            Satu platform untuk membantu pelanggan mengetahui perkembangan
            pesanan dan mengelola aktivitas laundry.
          </p>
        </div>

        <div className="featureGrid">
          <article className="featureCard">
            <span className="featureNumber">01</span>
            <span className="featureIcon">◷</span>
            <h3>Pantau Pesanan</h3>
            <p>Periksa perkembangan status cucian menggunakan ID tiket.</p>
          </article>
          <article className="featureCard">
            <span className="featureNumber">02</span>
            <span className="featureIcon">▦</span>
            <h3>Scan QR Code</h3>
            <p>Akses informasi tiket dengan memindai QR Code pada nota.</p>
          </article>
          <article className="featureCard">
            <span className="featureNumber">03</span>
            <span className="featureIcon">▤</span>
            <h3>Riwayat Terpusat</h3>
            <p>Lihat kembali daftar pesanan melalui akun pelanggan VANTA.</p>
          </article>
        </div>
      </section>

      <section className="processSection" id="cara-kerja">
        <div className="processIntro">
          <span className="sectionKicker">HOW IT WORKS</span>
          <h2>Alur yang sederhana.</h2>
          <p>Mulai dari menerima tiket hingga memantau perkembangan cucian.</p>
        </div>
        <div className="processSteps">
          <div className="processStep">
            <span>01</span>
            <div>
              <strong>Terima ID Tiket</strong>
              <p>Simpan kode tiket dari bukti penerimaan laundry.</p>
            </div>
          </div>
          <div className="processConnector" />
          <div className="processStep">
            <span>02</span>
            <div>
              <strong>Lacak Pesanan</strong>
              <p>Masukkan ID tiket atau pindai QR Code.</p>
            </div>
          </div>
          <div className="processConnector" />
          <div className="processStep">
            <span>03</span>
            <div>
              <strong>Pantau Status</strong>
              <p>Periksa informasi perkembangan pesanan melalui website.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="accountBanner">
        <div className="bannerAccent" aria-hidden="true">
          V
        </div>
        <div className="bannerText">
          <span className="sectionKicker">VANTA ACCOUNT</span>
          <h2>Kelola laundry dalam satu akun.</h2>
          <p>
            Buat akun untuk mengakses riwayat pesanan, informasi pembayaran, dan
            fitur pelanggan yang tersedia.
          </p>
        </div>
        <div className="bannerActions">
          <Link href="/register" className="goldButton">
            Daftar Gratis <span aria-hidden="true">→</span>
          </Link>
          <Link href="/login" className="bannerLogin">
            Sudah punya akun? Masuk
          </Link>
        </div>
      </section>

      <footer className="footer">
        <Link href="/" className="footerBrand">
          <span className="brandMark">V</span>
          <span>
            <strong>VANTA</strong>
            <small>LAUNDRYUNAI</small>
          </span>
        </Link>
        <p>Platform layanan laundry Universitas Advent Indonesia.</p>
        <div className="footerLinks">
          <Link href="/privacy">Privasi</Link>
          <Link href="/feedback">Kirim Masukan</Link>
          <Link href="/login">Masuk</Link>
        </div>
        <div className="copyright">
          <span>© {new Date().getFullYear()} VANTA · LaundryUNAI</span>
          <span>
            BUILT FOR CAMPUS LIFE <b>✦</b>
          </span>
        </div>
      </footer>
    </main>
  );
}
