"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function RegisterPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"error" | "success">("error");
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage("");
    setConfirmationEmail("");

    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim().replace(/[\s()-]/g, "");

    if (normalizedName.length < 2 || normalizedName.length > 120) {
      setMessageType("error");
      setMessage("Nama lengkap harus terdiri dari 2–120 karakter.");
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(normalizedEmail)) {
      setMessageType("error");
      setMessage("Format alamat email tidak valid.");
      return;
    }

    const phonePattern = /^\+?[0-9]{8,15}$/;

    if (!phonePattern.test(cleanPhone)) {
      setMessageType("error");
      setMessage("Format nomor HP tidak valid. Periksa kembali nomor Anda.");
      return;
    }

    if (password.length < 8) {
      setMessageType("error");
      setMessage("Password minimal 8 karakter.");
      return;
    }

    if (password !== confirmPassword) {
      setMessageType("error");
      setMessage("Konfirmasi password tidak sama.");
      return;
    }

    if (!supabase) {
      setMessageType("error");
      setMessage("Konfigurasi Supabase belum tersedia.");
      return;
    }

    setSubmitting(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            full_name: normalizedName,
            phone: cleanPhone,
            account_type: "customer",
          },
        },
      });

      if (error) {
        throw error;
      }

      if (data.session) {
        setMessageType("success");
        setMessage("Akun berhasil dibuat. Mengarahkan ke dashboard...");

        router.replace("/account");
        router.refresh();
        return;
      }

      setConfirmationEmail(normalizedEmail);
      setMessageType("success");
      setMessage(
        "Pendaftaran berhasil! Silakan periksa email Anda untuk mengonfirmasi pendaftaran akun VANTA.",
      );

      setPassword("");
      setConfirmPassword("");
    } catch (error) {
      setMessageType("error");

      const authError = error as { code?: string; message?: string };
      const errorMessages: Record<string, string> = {
        signup_disabled:
          "Pendaftaran belum diaktifkan di Supabase. Aktifkan Allow new users to sign up pada pengaturan Authentication.",
        email_exists:
          "Email ini sudah terdaftar. Silakan masuk menggunakan akun tersebut.",
        user_already_exists:
          "Email ini sudah terdaftar. Silakan masuk menggunakan akun tersebut.",
        over_email_send_rate_limit:
          "Terlalu banyak permintaan email. Tunggu beberapa menit sebelum mencoba lagi.",
      };

      setMessage(
        (authError.code && errorMessages[authError.code]) ||
          authError.message ||
          "Pendaftaran gagal. Periksa koneksi internet dan coba kembali.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="shell auth-shell">
      <header className="topbar auth-topbar">
        <Link href="/" className="logo">
          VANTA
        </Link>

        <Link href="/" className="auth-back-link">
          ← Kembali ke beranda
        </Link>
      </header>

      <section className="auth-layout register-layout">
        <div className="auth-intro">
          <span className="section-eyebrow">
            <span className="home-eyebrow-dot" />
            JOIN VANTA
          </span>

          <h1>
            Pengalaman laundry
            <br />
            <span>lebih praktis dimulai di sini.</span>
          </h1>

          <p>
            Buat akun VANTA untuk mengakses riwayat cucian, melihat perkembangan
            pesanan, dan mengelola informasi akun Anda.
          </p>

          <div className="auth-benefits">
            <div>
              <span>✓</span> Riwayat seluruh pesanan
            </div>

            <div>
              <span>✓</span> Pelacakan laundry melalui akun
            </div>

            <div>
              <span>✓</span> Informasi pelanggan terorganisir
            </div>
          </div>

          <div className="auth-decoration">
            <div className="auth-decoration-icon">V.</div>

            <div>
              <b>VANTA LaundryUNAI</b>
              <small>One account. Easier laundry tracking.</small>
            </div>
          </div>
        </div>

        <div className="auth-card register-card">
          <div className="auth-card-heading">
            <div className="auth-logo-mark">V</div>

            <span className="section-eyebrow">CREATE ACCOUNT</span>

            <h2>Buat akun baru</h2>

            <p>Lengkapi informasi berikut untuk mendaftar.</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="form-field">
              <label htmlFor="register-name">Nama lengkap</label>

              <input
                id="register-name"
                type="text"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setMessage("");
                  setConfirmationEmail("");
                }}
                placeholder="Masukkan nama lengkap"
                autoComplete="name"
                maxLength={120}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="register-email">Alamat email</label>

              <input
                id="register-email"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setMessage("");
                  setConfirmationEmail("");
                }}
                placeholder="nama@email.com"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="register-phone">Nomor HP</label>

              <input
                id="register-phone"
                type="tel"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  setMessage("");
                  setConfirmationEmail("");
                }}
                placeholder="08xxxxxxxxxx"
                autoComplete="tel"
                maxLength={20}
                required
              />

              <small>
                Gunakan nomor telepon yang aktif dan dapat dihubungi.
              </small>
            </div>

            <div className="form-field">
              <label htmlFor="register-password">Password</label>

              <div className="password-field">
                <input
                  id="register-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setMessage("");
                    setConfirmationEmail("");
                  }}
                  placeholder="Minimal 8 karakter"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={
                    showPassword ? "Sembunyikan password" : "Tampilkan password"
                  }
                  aria-pressed={showPassword}
                >
                  {showPassword ? "Sembunyikan" : "Lihat"}
                </button>
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="register-confirm">Konfirmasi password</label>

              <div className="password-field">
                <input
                  id="register-confirm"
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    setMessage("");
                    setConfirmationEmail("");
                  }}
                  placeholder="Ulangi password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((current) => !current)}
                  aria-label={
                    showConfirmPassword
                      ? "Sembunyikan konfirmasi password"
                      : "Tampilkan konfirmasi password"
                  }
                  aria-pressed={showConfirmPassword}
                >
                  {showConfirmPassword ? "Sembunyikan" : "Lihat"}
                </button>
              </div>
            </div>

            <button
              className="primary wide auth-submit"
              type="submit"
              disabled={submitting}
            >
              {submitting ? "Membuat akun..." : "Buat akun VANTA"}
              {!submitting && <span>→</span>}
            </button>

            {message && messageType === "error" && (
              <div className="auth-feedback" role="alert" aria-live="polite">
                {message}
              </div>
            )}

            {message && messageType === "success" && (
              <div
                role="status"
                aria-live="polite"
                style={{
                  marginTop: "18px",
                  padding: "18px",
                  border: "1px solid #86efac",
                  borderRadius: "12px",
                  background: "#f0fdf4",
                  color: "#166534",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    marginBottom: "12px",
                    fontWeight: 700,
                    fontSize: "16px",
                  }}
                >
                  <span style={{ fontSize: "22px" }}>✉</span>
                  Pendaftaran Berhasil!
                </div>

                <p style={{ margin: "0 0 12px", lineHeight: 1.7 }}>{message}</p>

                {confirmationEmail && (
                  <>
                    <div
                      style={{
                        padding: "10px",
                        background: "#ffffff",
                        border: "1px solid #bbf7d0",
                        borderRadius: "8px",
                        fontWeight: 600,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {confirmationEmail}
                    </div>

                    <ol
                      style={{
                        paddingLeft: "20px",
                        margin: "14px 0",
                        lineHeight: 1.8,
                      }}
                    >
                      <li>Buka Gmail atau aplikasi email Anda.</li>
                      <li>Cari email konfirmasi pendaftaran dari VANTA.</li>
                      <li>Buka email tersebut, lalu klik tautan konfirmasi.</li>
                      <li>
                        Setelah berhasil dikonfirmasi, kembali ke halaman Login
                        VANTA.
                      </li>
                    </ol>

                    <p style={{ margin: 0, lineHeight: 1.7 }}>
                      <strong>Belum menerima email?</strong> Periksa folder
                      Spam, Promosi, atau coba beberapa saat lagi.
                    </p>

                    <div style={{ marginTop: "16px" }}>
                      <Link
                        href="/login"
                        style={{
                          display: "inline-block",
                          padding: "10px 16px",
                          borderRadius: "8px",
                          background: "#166534",
                          color: "#ffffff",
                          textDecoration: "none",
                          fontWeight: 600,
                        }}
                      >
                        Ke halaman Login →
                      </Link>
                    </div>
                  </>
                )}
              </div>
            )}
          </form>

          <div className="auth-register-prompt">
            <span>Sudah memiliki akun?</span>
            <Link href="/login">Masuk sekarang</Link>
          </div>

          <p className="auth-privacy">
            Informasi akun digunakan untuk kebutuhan layanan VANTA.
          </p>
        </div>
      </section>

      <footer className="footer auth-footer">
        <span>© 2026 VANTA · LaundryUNAI</span>
        <span>Account registration</span>
      </footer>
    </main>
  );
}
