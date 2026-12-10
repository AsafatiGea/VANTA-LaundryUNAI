"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setMessage("Email dan password wajib diisi.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setMessage("Format alamat email tidak valid.");
      return;
    }

    if (!supabase) {
      setMessage("Konfigurasi Supabase belum tersedia.");
      return;
    }

    setSubmitting(true);
    try {
      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

      if (authError) {
        const errorCode = authError.code;
        const errorMessage = authError.message.toLowerCase();

        if (
          errorCode === "email_not_confirmed" ||
          errorMessage.includes("email not confirmed")
        ) {
          throw new Error(
            "Email Anda belum dikonfirmasi. Silakan buka email pendaftaran VANTA dan klik tautan konfirmasi terlebih dahulu. Periksa juga folder Spam atau Promosi.",
          );
        }

        if (
          errorCode === "invalid_credentials" ||
          errorMessage.includes("invalid login credentials")
        ) {
          throw new Error(
            "Email atau password tidak cocok. Periksa kembali alamat email dan password Anda.",
          );
        }

        if (
          errorCode === "too_many_requests" ||
          errorMessage.includes("rate limit")
        ) {
          throw new Error(
            "Terlalu banyak percobaan login. Silakan tunggu beberapa saat sebelum mencoba kembali.",
          );
        }

        throw new Error(`Login gagal: ${authError.message}`);
      }

      const user = authData.user;
      if (!user) throw new Error("Identitas pengguna tidak ditemukan.");

      const { data: profile, error: profileError } = await supabase
        .from("staff_profiles")
        .select("user_id, display_name, role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profileError) {
        await supabase.auth.signOut();
        throw new Error(
          "Login berhasil, tetapi gagal memeriksa hak akses akun. Periksa konfigurasi RLS staff_profiles.",
        );
      }

      if (profile?.role === "admin") {
        router.replace("/admin");
        return;
      }
      if (profile?.role === "staff") {
        router.replace("/staff");
        return;
      }

      router.replace("/user");
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat login.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="shell auth-shell vanta-auth">
      <header className="topbar auth-topbar">
        <Link href="/" className="logo">
          VANTA
        </Link>
        <Link href="/" className="auth-back-link">
          ← Kembali ke beranda
        </Link>
      </header>

      <section className="auth-layout">
        <div className="auth-intro">
          <span className="section-eyebrow">
            <span className="home-eyebrow-dot" />
            LAUNDRYUNAI · VANTA
          </span>
          <h1>
            Semua urusan laundry,
            <br />
            <span>dalam satu akun.</span>
          </h1>
          <p>
            Masuk untuk melihat aktivitas, memantau pesanan, dan mengakses
            layanan VANTA dengan lebih praktis.
          </p>
          <div className="auth-benefits">
            <div>
              <span>✓</span> Pantau perkembangan pesanan
            </div>
            <div>
              <span>✓</span> Akses riwayat laundry
            </div>
            <div>
              <span>✓</span> Informasi pesanan lebih terorganisir
            </div>
          </div>
          <div className="auth-decoration">
            <div className="auth-decoration-icon">V.</div>
            <div>
              <b>VANTA LaundryUNAI</b>
              <small>Simple service. Better experience.</small>
            </div>
          </div>
        </div>

        <div className="auth-card">
          <div className="auth-card-heading">
            <div className="auth-logo-mark">V</div>
            <span className="section-eyebrow">ACCOUNT ACCESS</span>
            <h2>Selamat datang kembali</h2>
            <p>Masukkan email dan password untuk melanjutkan.</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="form-field">
              <label htmlFor="login-email">Alamat email</label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setMessage("");
                }}
                placeholder="nama@email.com"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
              />
            </div>

            <div className="form-field">
              <div className="auth-label-row">
                <label htmlFor="login-password">Password</label>
                <span className="auth-small-note">
                  Masukkan password akun Anda
                </span>
              </div>
              <div className="password-field">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setMessage("");
                  }}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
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

            {message && (
              <div className="auth-feedback" role="alert" aria-live="polite">
                {message}
              </div>
            )}
            <button
              className="primary wide auth-submit"
              type="submit"
              disabled={submitting}
            >
              {submitting ? "Memeriksa akun..." : "Masuk ke akun"}{" "}
              <span>→</span>
            </button>
          </form>

          <div className="auth-divider">
            <span>ATAU</span>
          </div>
          <div className="auth-register-prompt">
            <span>Belum memiliki akun?</span>
            <Link href="/register">Daftar sekarang</Link>
          </div>
          <p className="auth-privacy">
            Dengan masuk, Anda menggunakan layanan akun VANTA sesuai ketentuan
            dan kebijakan privasi yang berlaku.
          </p>
          <div className="auth-demo-notice">
            <span>ⓘ</span>
            <p>
              Sistem login menggunakan Supabase. Tujuan akses ditentukan
              berdasarkan hak akses akun.
            </p>
          </div>
        </div>
      </section>
      <footer className="footer auth-footer">
        <span>© 2026 VANTA · LaundryUNAI</span>
        <span>Account access</span>
      </footer>
    </main>
  );
}
