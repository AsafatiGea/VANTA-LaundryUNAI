"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrowserQRCodeReader } from "@zxing/browser";

export default function ScanPage() {
  const router = useRouter();

  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<{ stop: () => void } | null>(null);
  const handled = useRef(false);

  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [manual, setManual] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function stopCamera() {
    controls.current?.stop();
    controls.current = null;
    setScanning(false);
    setStarting(false);
  }

  async function startCamera() {
    if (!video.current || scanning || starting) return;

    handled.current = false;
    setError("");
    setMessage("Mengaktifkan kamera...");
    setStarting(true);

    try {
      const reader = new BrowserQRCodeReader();

      const cameraControls = await reader.decodeFromVideoDevice(
        undefined,
        video.current,
        (result) => {
          if (!result || handled.current) return;

          const text = result.getText();
          const match = text.match(/VNT-[A-Z0-9]{5,10}/i);

          if (match) {
            handled.current = true;

            const ticketCode = match[0].toUpperCase();

            stopCamera();
            router.push(`/ticket/${encodeURIComponent(ticketCode)}`);
          } else {
            setMessage(
              "QR Code terbaca, tetapi tidak berisi kode tiket VANTA. Silakan coba kembali.",
            );
          }
        },
      );

      controls.current = cameraControls;
      setScanning(true);
      setStarting(false);
      setMessage("Arahkan kamera ke QR Code tiket VANTA.");
    } catch {
      setScanning(false);
      setStarting(false);
      setError(
        "Kamera tidak dapat diakses. Periksa izin kamera pada browser atau gunakan input manual.",
      );
      setMessage("");
    }
  }

  function handleManualSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const code = manual.trim().toUpperCase();

    if (!/^VNT-[A-Z0-9]{5,10}$/.test(code)) {
      setError("Format kode tiket tidak valid. Contoh: VNT-00125.");
      setMessage("");
      return;
    }

    stopCamera();
    router.push(`/ticket/${encodeURIComponent(code)}`);
  }

  useEffect(() => {
    return () => {
      controls.current?.stop();
      controls.current = null;
    };
  }, []);

  return (
    <main className="scan-page">
      <header className="scan-header">
        <Link href="/account" className="scan-brand">
          <span className="scan-brand-icon">V</span>
          <span>
            <strong>VANTA</strong>
            <small>LAUNDRYUNAI</small>
          </span>
        </Link>

        <Link href="/account" className="scan-back">
          ← Kembali ke Beranda
        </Link>
      </header>

      <section className="scan-content">
        <div className="scan-heading">
          <span className="scan-eyebrow">PELACAKAN PESANAN</span>
          <h1>Scan QR Tiket</h1>
          <p>
            Pindai QR Code pada tiket laundry untuk melihat informasi dan
            perkembangan cucian Anda.
          </p>
        </div>

        <div className="scan-card">
          <div className="scan-card-heading">
            <div>
              <h2>Pemindai QR Code</h2>
              <p>Posisikan QR Code di dalam area pemindaian.</p>
            </div>

            <span className="scan-status">
              <span />
              {starting ? "Mengaktifkan" : scanning ? "Aktif" : "Siap"}
            </span>
          </div>

          <div className="camera">
            <video ref={video} muted playsInline />

            {!scanning && (
              <div className="scan-placeholder">
                <span className="scan-camera-icon">⌗</span>
                <strong>
                  {starting ? "Mengaktifkan kamera..." : "Kamera belum aktif"}
                </strong>
                <small>
                  {starting
                    ? "Mohon tunggu sebentar."
                    : "Tekan tombol mulai untuk membuka kamera."}
                </small>
              </div>
            )}

            <div className="scanframe">
              <span className="corner tl" />
              <span className="corner tr" />
              <span className="corner bl" />
              <span className="corner br" />
              {scanning && <div className="scan-line" />}
            </div>
          </div>

          {message && (
            <p className="scan-message" role="status">
              {message}
            </p>
          )}

          {error && (
            <p className="scan-error" role="alert">
              {error}
            </p>
          )}

          <div className="scan-actions">
            {!scanning ? (
              <button
                type="button"
                className="scan-primary"
                onClick={startCamera}
                disabled={starting}
              >
                <span>⌗</span>
                {starting ? "Mengaktifkan..." : "Mulai Scan"}
              </button>
            ) : (
              <button type="button" className="scan-stop" onClick={stopCamera}>
                Hentikan Kamera
              </button>
            )}
          </div>

          <div className="scan-divider">
            <span />
            ATAU MASUKKAN MANUAL
            <span />
          </div>

          <form onSubmit={handleManualSubmit} className="scan-form">
            <label htmlFor="ticket-code">Kode tiket laundry</label>

            <div className="scan-input-wrap">
              <input
                id="ticket-code"
                type="text"
                value={manual}
                onChange={(e) => {
                  setManual(e.target.value.toUpperCase());
                  setError("");
                }}
                placeholder="Contoh: VNT-00125"
                maxLength={14}
                autoComplete="off"
                spellCheck={false}
              />

              <button type="submit">Cari Tiket →</button>
            </div>

            <small>
              Masukkan kode tiket yang tertera pada bukti transaksi laundry.
            </small>
          </form>
        </div>

        <div className="scan-help">
          <div className="scan-help-icon">i</div>
          <div>
            <strong>Belum memiliki kode tiket?</strong>
            <p>
              Kode tiket diterbitkan setelah pembayaran pesanan berhasil
              dikonfirmasi.
            </p>
          </div>
        </div>
      </section>

      <footer className="scan-footer">
        VANTA LaundryUNAI · Sistem Pelayanan Laundry
      </footer>
    </main>
  );
}
