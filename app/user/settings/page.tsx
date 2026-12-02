"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChangeEvent,
  FormEvent,
  PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { supabase } from "@/lib/supabase";

type Profile = {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string;
  avatarPath: string;
};

type CropPosition = {
  x: number;
  y: number;
};

const MAX_FILE_SIZE = 4 * 1024 * 1024;
const CROP_SIZE = 280;
const OUTPUT_SIZE = 1000;

export default function AccountSettingsPage() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const cropImageRef = useRef<HTMLImageElement>(null);

  const dragStart = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // State untuk penyesuaian foto
  const [cropUrl, setCropUrl] = useState("");
  const [cropZoom, setCropZoom] = useState(1);
  const [cropPosition, setCropPosition] = useState<CropPosition>({
    x: 0,
    y: 0,
  });
  const [cropImageLoaded, setCropImageLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      if (!supabase) {
        setErrorMessage("Konfigurasi Supabase belum tersedia.");
        setLoading(false);
        return;
      }

      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();

        if (error) throw error;

        if (!session?.user) {
          router.replace("/login");
          return;
        }

        const user = session.user;
        const metadata = user.user_metadata ?? {};

        const avatarPath =
          typeof metadata.avatar_path === "string" ? metadata.avatar_path : "";

        let avatarUrl = "";

        if (avatarPath) {
          const { data } = supabase.storage
            .from("avatars")
            .getPublicUrl(avatarPath);

          avatarUrl = data.publicUrl;
        }

        if (!active) return;

        const currentProfile: Profile = {
          id: user.id,
          name:
            metadata.full_name ||
            metadata.name ||
            user.email?.split("@")[0] ||
            "Pelanggan VANTA",
          email: user.email ?? "",
          phone: metadata.phone ?? "",
          avatarUrl,
          avatarPath,
        };

        setProfile(currentProfile);
        setName(currentProfile.name);
        setPhone(currentProfile.phone);
        setNewEmail(currentProfile.email);
      } catch (error) {
        if (active) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Gagal memuat informasi akun.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [router]);

  // Membersihkan URL sementara setelah foto ditutup atau diganti
  useEffect(() => {
    return () => {
      if (cropUrl) URL.revokeObjectURL(cropUrl);
    };
  }, [cropUrl]);

  function clearMessages() {
    setMessage("");
    setErrorMessage("");
  }

  // Pastikan sesi login masih tersedia sebelum operasi yang membutuhkan autentikasi.
  async function requireActiveSession(expectedUserId?: string) {
    if (!supabase) {
      throw new Error("Konfigurasi Supabase belum tersedia.");
    }

    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) throw error;

    if (!session?.user) {
      router.replace("/login");
      throw new Error(
        "Sesi login tidak tersedia atau sudah berakhir. Silakan login kembali.",
      );
    }

    if (expectedUserId && session.user.id !== expectedUserId) {
      router.replace("/login");
      throw new Error("Sesi akun tidak sesuai. Silakan login kembali.");
    }

    return session.user;
  }

  function closeCropper() {
    setCropUrl("");
    setCropZoom(1);
    setCropPosition({ x: 0, y: 0 });
    setCropImageLoaded(false);
    dragStart.current = null;

    if (fileInput.current) {
      fileInput.current.value = "";
    }
  }

  // Memilih foto, lalu membuka layar penyesuaian
  function handleSelectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    clearMessages();

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setErrorMessage("Gunakan foto JPG, PNG, atau WebP.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setErrorMessage("Ukuran foto asli maksimal 4 MB.");
      event.target.value = "";
      return;
    }

    const temporaryUrl = URL.createObjectURL(file);

    setCropZoom(1);
    setCropPosition({ x: 0, y: 0 });
    setCropImageLoaded(false);
    setCropUrl(temporaryUrl);
  }

  function getImageSize() {
    const image = cropImageRef.current;

    if (!image) return null;

    const scale = Math.max(
      CROP_SIZE / image.naturalWidth,
      CROP_SIZE / image.naturalHeight,
    );

    return {
      width: image.naturalWidth * scale * cropZoom,
      height: image.naturalHeight * scale * cropZoom,
    };
  }

  function clampPosition(x: number, y: number): CropPosition {
    const size = getImageSize();

    if (!size) return { x, y };

    const maxX = Math.max(0, (size.width - CROP_SIZE) / 2);
    const maxY = Math.max(0, (size.height - CROP_SIZE) / 2);

    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!cropImageLoaded) return;

    event.currentTarget.setPointerCapture(event.pointerId);

    dragStart.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: cropPosition.x,
      originY: cropPosition.y,
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const start = dragStart.current;

    if (!start || start.pointerId !== event.pointerId) return;

    const nextX = start.originX + event.clientX - start.startX;
    const nextY = start.originY + event.clientY - start.startY;

    setCropPosition(clampPosition(nextX, nextY));
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragStart.current?.pointerId === event.pointerId) {
      dragStart.current = null;
    }
  }

  function handleZoomChange(value: number) {
    setCropZoom(value);

    const image = cropImageRef.current;

    if (!image) return;

    const scale = Math.max(
      CROP_SIZE / image.naturalWidth,
      CROP_SIZE / image.naturalHeight,
    );

    const width = image.naturalWidth * scale * value;
    const height = image.naturalHeight * scale * value;

    const maxX = Math.max(0, (width - CROP_SIZE) / 2);
    const maxY = Math.max(0, (height - CROP_SIZE) / 2);

    setCropPosition((current) => ({
      x: Math.min(maxX, Math.max(-maxX, current.x)),
      y: Math.min(maxY, Math.max(-maxY, current.y)),
    }));
  }

  // Memotong foto sesuai posisi dan ukuran yang dipilih
  async function createCroppedImage(): Promise<Blob> {
    const image = cropImageRef.current;

    if (!image || !cropImageLoaded) {
      throw new Error("Foto belum siap diproses.");
    }

    const scale = Math.max(
      CROP_SIZE / image.naturalWidth,
      CROP_SIZE / image.naturalHeight,
    );

    const displayWidth = image.naturalWidth * scale * cropZoom;
    const displayHeight = image.naturalHeight * scale * cropZoom;

    const imageLeft = (CROP_SIZE - displayWidth) / 2 + cropPosition.x;

    const imageTop = (CROP_SIZE - displayHeight) / 2 + cropPosition.y;

    const sourceScale = displayWidth / image.naturalWidth;

    const sourceX = Math.max(0, -imageLeft / sourceScale);
    const sourceY = Math.max(0, -imageTop / sourceScale);

    const sourceSize = CROP_SIZE / sourceScale;

    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Gagal memproses foto.");
    }

    context.drawImage(
      image,
      sourceX,
      sourceY,
      sourceSize,
      sourceSize,
      0,
      0,
      OUTPUT_SIZE,
      OUTPUT_SIZE,
    );

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/webp", 0.85);
    });

    if (!blob) {
      throw new Error("Gagal menghasilkan foto profil.");
    }

    if (blob.size > MAX_FILE_SIZE) {
      throw new Error("Ukuran foto hasil penyesuaian lebih dari 4 MB.");
    }

    return blob;
  }

  // Simpan hasil potongan ke Supabase Storage
  async function confirmCrop() {
    if (!supabase || !profile || uploadingPhoto) return;

    clearMessages();
    setUploadingPhoto(true);

    let uploadedPath = "";

    try {
      await requireActiveSession(profile.id);
      const croppedBlob = await createCroppedImage();

      uploadedPath = `${profile.id}/avatar-${Date.now()}.webp`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(uploadedPath, croppedBlob, {
          contentType: "image/webp",
          upsert: false,
          cacheControl: "3600",
        });

      if (uploadError) throw uploadError;

      const { data: updatedUser, error: updateError } =
        await supabase.auth.updateUser({
          data: {
            full_name: name.trim(),
            phone: phone.trim(),
            avatar_path: uploadedPath,
          },
        });

      if (updateError) {
        await supabase.storage.from("avatars").remove([uploadedPath]);
        uploadedPath = "";
        throw updateError;
      }

      const { data: publicData } = supabase.storage
        .from("avatars")
        .getPublicUrl(uploadedPath);

      const oldPath = profile.avatarPath;

      setProfile({
        ...profile,
        name: updatedUser.user.user_metadata?.full_name ?? profile.name,
        phone: updatedUser.user.user_metadata?.phone ?? profile.phone,
        avatarPath: uploadedPath,
        avatarUrl: publicData.publicUrl,
      });

      if (oldPath && oldPath.startsWith(`${profile.id}/`)) {
        const { error: removeError } = await supabase.storage
          .from("avatars")
          .remove([oldPath]);

        if (removeError) {
          console.error("Foto lama belum terhapus:", removeError.message);
        }
      }

      closeCropper();
      setMessage("Foto profil berhasil diperbarui.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Gagal menyimpan foto profil.",
      );
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function removePhoto() {
    if (!supabase || !profile || !profile.avatarPath || uploadingPhoto) {
      return;
    }

    clearMessages();
    setUploadingPhoto(true);

    try {
      await requireActiveSession(profile.id);
      const oldPath = profile.avatarPath;

      const { error: updateError } = await supabase.auth.updateUser({
        data: {
          full_name: name.trim(),
          phone: phone.trim(),
          avatar_path: null,
        },
      });

      if (updateError) throw updateError;

      setProfile({
        ...profile,
        avatarPath: "",
        avatarUrl: "",
      });

      if (oldPath.startsWith(`${profile.id}/`)) {
        const { error: removeError } = await supabase.storage
          .from("avatars")
          .remove([oldPath]);

        if (removeError) {
          console.error("Foto lama belum terhapus:", removeError.message);
          setMessage(
            "Foto profil dilepas dari akun, tetapi file lama belum terhapus.",
          );
          return;
        }
      }

      setMessage("Foto profil berhasil dihapus.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Gagal menghapus foto.",
      );
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearMessages();

    if (!supabase || !profile || savingProfile) return;

    if (!name.trim()) {
      setErrorMessage("Nama lengkap tidak boleh kosong.");
      return;
    }

    setSavingProfile(true);

    try {
      await requireActiveSession(profile.id);

      const { data, error } = await supabase.auth.updateUser({
        data: {
          full_name: name.trim(),
          phone: phone.trim(),
          avatar_path: profile.avatarPath || null,
        },
      });

      if (error) throw error;

      setProfile((current) =>
        current
          ? {
              ...current,
              name: data.user.user_metadata?.full_name ?? name.trim(),
              phone: data.user.user_metadata?.phone ?? phone.trim(),
            }
          : current,
      );

      setMessage("Informasi profil berhasil diperbarui.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Gagal menyimpan profil.",
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function saveEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearMessages();

    if (!supabase || !profile || savingEmail) return;

    const email = newEmail.trim().toLowerCase();

    if (!email || !email.includes("@")) {
      setErrorMessage("Masukkan alamat email yang valid.");
      return;
    }

    if (email === profile.email.toLowerCase()) {
      setErrorMessage("Email baru sama dengan email saat ini.");
      return;
    }

    setSavingEmail(true);

    try {
      await requireActiveSession(profile.id);
      const { error } = await supabase.auth.updateUser({ email });

      if (error) throw error;

      setMessage(
        "Permintaan perubahan email dikirim. Periksa kotak masuk email untuk menyelesaikan konfirmasi. Email akun belum berubah sampai proses konfirmasi selesai.",
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Gagal mengubah email.",
      );
    } finally {
      setSavingEmail(false);
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearMessages();

    if (!supabase || savingPassword) return;

    if (newPassword.length < 8) {
      setErrorMessage("Password baru minimal 8 karakter.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage("Konfirmasi password tidak sama.");
      return;
    }

    setSavingPassword(true);

    try {
      await requireActiveSession(profile?.id);
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;

      setNewPassword("");
      setConfirmPassword("");

      setMessage("Password berhasil diperbarui.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Gagal mengubah password.",
      );
    } finally {
      setSavingPassword(false);
    }
  }

  if (loading) {
    return (
      <main className="account-page">
        <div className="account-settings-loading">
          Memuat pengaturan akun...
        </div>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="account-page">
        <div className="account-settings-loading">
          <p>{errorMessage || "Informasi akun tidak tersedia."}</p>
          <Link href="/account">Kembali ke Dashboard</Link>
        </div>
      </main>
    );
  }

  const cropImageSize = cropImageRef.current
    ? {
        width:
          cropImageRef.current.naturalWidth *
          Math.max(
            CROP_SIZE / cropImageRef.current.naturalWidth,
            CROP_SIZE / cropImageRef.current.naturalHeight,
          ) *
          cropZoom,
        height:
          cropImageRef.current.naturalHeight *
          Math.max(
            CROP_SIZE / cropImageRef.current.naturalWidth,
            CROP_SIZE / cropImageRef.current.naturalHeight,
          ) *
          cropZoom,
      }
    : null;

  return (
    <main className="account-page">
      <header className="account-header">
        <Link href="/account" className="account-brand">
          <span className="account-brand-icon">V</span>
          <span>
            <strong>VANTA</strong>
            <small>LAUNDRYUNAI</small>
          </span>
        </Link>

        <nav className="account-nav">
          <Link href="/account" className="account-nav-link">
            Dashboard
          </Link>
          <Link href="/scan" className="account-nav-link">
            Scan Tiket
          </Link>
          <Link href="/notifications" className="account-nav-link">
            Notifikasi
          </Link>
          <Link href="/account/settings" className="account-nav-link">
            Pengaturan
          </Link>
        </nav>
      </header>

      <div className="account-settings-layout">
        <div className="account-settings-heading">
          <span className="account-eyebrow">PENGATURAN PELANGGAN</span>
          <h1>Pengaturan Akun</h1>
          <p>Kelola informasi pribadi dan keamanan akun VANTA Anda.</p>
          <Link href="/account" className="account-settings-back">
            ← Kembali ke Dashboard
          </Link>
        </div>

        {message && (
          <div className="account-settings-message success" role="status">
            {message}
          </div>
        )}

        {errorMessage && (
          <div className="account-settings-message error" role="alert">
            {errorMessage}
          </div>
        )}

        <section className="account-settings-card">
          <div className="account-settings-card-heading">
            <div>
              <h2>Foto Profil</h2>
              <p>Atur posisi dan ukuran foto profil Anda.</p>
            </div>
          </div>

          <div className="account-photo-area">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt="Foto profil pelanggan"
                className="account-settings-photo"
              />
            ) : (
              <div className="account-settings-photo-placeholder">
                {profile.name.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="account-photo-actions">
              <strong>{profile.name}</strong>
              <span>JPG, PNG, atau WebP · Maksimal 4 MB</span>

              <div className="account-settings-buttons">
                <button
                  type="button"
                  className="account-settings-primary"
                  onClick={() => fileInput.current?.click()}
                  disabled={uploadingPhoto}
                >
                  Pilih Foto
                </button>

                {profile.avatarPath && (
                  <button
                    type="button"
                    className="account-settings-secondary"
                    onClick={removePhoto}
                    disabled={uploadingPhoto}
                  >
                    Hapus Foto
                  </button>
                )}
              </div>

              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleSelectPhoto}
                hidden
              />
            </div>
          </div>
        </section>

        <section className="account-settings-card">
          <div className="account-settings-card-heading">
            <div>
              <h2>Informasi Pribadi</h2>
              <p>Perbarui nama lengkap dan nomor telepon Anda.</p>
            </div>
          </div>

          <form className="account-settings-form" onSubmit={saveProfile}>
            <div className="account-settings-field">
              <label htmlFor="profile-name">Nama lengkap</label>
              <input
                id="profile-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={100}
                required
              />
            </div>

            <div className="account-settings-field">
              <label htmlFor="profile-phone">Nomor telepon</label>
              <input
                id="profile-phone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                maxLength={25}
                placeholder="Masukkan nomor telepon"
              />
            </div>

            <button
              className="account-settings-primary"
              type="submit"
              disabled={savingProfile}
            >
              {savingProfile ? "Menyimpan..." : "Simpan Informasi"}
            </button>
          </form>
        </section>

        <section className="account-settings-card">
          <div className="account-settings-card-heading">
            <div>
              <h2>Alamat Email</h2>
              <p>
                Email baru memerlukan konfirmasi sebelum menjadi email akun.
              </p>
            </div>
          </div>

          <form className="account-settings-form" onSubmit={saveEmail}>
            <div className="account-settings-field">
              <label htmlFor="current-email">Email saat ini</label>
              <input
                id="current-email"
                type="email"
                value={profile.email}
                readOnly
              />
            </div>

            <div className="account-settings-field">
              <label htmlFor="new-email">Email baru</label>
              <input
                id="new-email"
                type="email"
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
                required
              />
            </div>

            <button
              className="account-settings-primary"
              type="submit"
              disabled={savingEmail}
            >
              {savingEmail ? "Mengirim permintaan..." : "Ubah Email"}
            </button>
          </form>
        </section>

        <section className="account-settings-card">
          <div className="account-settings-card-heading">
            <div>
              <h2>Keamanan Password</h2>
              <p>Gunakan password baru yang kuat dan tidak mudah ditebak.</p>
            </div>
          </div>

          <form className="account-settings-form" onSubmit={savePassword}>
            <div className="account-settings-field">
              <label htmlFor="new-password">Password baru</label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                minLength={8}
                autoComplete="new-password"
                required
              />
            </div>

            <div className="account-settings-field">
              <label htmlFor="confirm-password">Konfirmasi password baru</label>
              <input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={8}
                autoComplete="new-password"
                required
              />
            </div>

            <button
              className="account-settings-primary"
              type="submit"
              disabled={savingPassword}
            >
              {savingPassword ? "Memperbarui..." : "Perbarui Password"}
            </button>
          </form>
        </section>

        <footer className="account-settings-footer">
          VANTA LaundryUNAI · Pengaturan Akun Pelanggan
        </footer>
      </div>

      {/* MODAL PENYESUAIAN FOTO */}
      {cropUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="crop-title"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(15, 23, 42, 0.72)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            overflowY: "auto",
          }}
        >
          <div
            style={{
              background: "#ffffff",
              width: "100%",
              maxWidth: 430,
              borderRadius: 18,
              padding: 22,
              color: "#17212b",
              boxShadow: "0 20px 60px rgba(0,0,0,0.25)",
              margin: "auto",
            }}
          >
            <h2
              id="crop-title"
              style={{
                fontSize: 20,
                fontWeight: 700,
                margin: "0 0 6px",
              }}
            >
              Sesuaikan Foto Profil
            </h2>

            <p
              style={{
                fontSize: 13,
                color: "#64748b",
                margin: "0 0 18px",
              }}
            >
              Geser foto untuk mengatur posisi. Gunakan slider untuk mengatur
              ukuran.
            </p>

            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                width: CROP_SIZE,
                height: CROP_SIZE,
                maxWidth: "100%",
                margin: "0 auto",
                position: "relative",
                overflow: "hidden",
                borderRadius: 12,
                background: "#e2e8f0",
                cursor: cropImageLoaded ? "grab" : "wait",
                touchAction: "none",
                border: "2px solid #0d9292",
              }}
            >
              <img
                ref={cropImageRef}
                src={cropUrl}
                alt="Pratinjau foto yang akan dipotong"
                onLoad={() => setCropImageLoaded(true)}
                draggable={false}
                style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  width: cropImageSize?.width ?? "auto",
                  height: cropImageSize?.height ?? "auto",
                  maxWidth: "none",
                  maxHeight: "none",
                  transform: `translate(calc(-50% + ${cropPosition.x}px), calc(-50% + ${cropPosition.y}px))`,
                  userSelect: "none",
                  pointerEvents: "none",
                }}
              />

              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  border: "2px solid rgba(255,255,255,0.9)",
                  boxShadow: "0 0 0 999px rgba(15,23,42,0.12)",
                  pointerEvents: "none",
                }}
              />
            </div>

            <div style={{ marginTop: 22 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <label
                  htmlFor="photo-zoom"
                  style={{ fontSize: 14, fontWeight: 600 }}
                >
                  Perbesar / Perkecil
                </label>

                <span
                  style={{
                    fontSize: 13,
                    color: "#0d9292",
                    fontWeight: 700,
                  }}
                >
                  {Math.round(cropZoom * 100)}%
                </span>
              </div>

              <input
                id="photo-zoom"
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={cropZoom}
                onChange={(event) =>
                  handleZoomChange(Number(event.target.value))
                }
                disabled={!cropImageLoaded || uploadingPhoto}
                style={{
                  width: "100%",
                  accentColor: "#0d9292",
                  cursor: "pointer",
                }}
              />

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 11,
                  color: "#64748b",
                  marginTop: 5,
                }}
              >
                <span>Ukuran normal</span>
                <span>Perbesar 3x</span>
              </div>
            </div>

            <p
              style={{
                fontSize: 12,
                color: "#64748b",
                textAlign: "center",
                margin: "16px 0",
              }}
            >
              Pratinjau berbentuk kotak. Foto akan disimpan dalam format WebP.
            </p>

            <div
              style={{
                display: "flex",
                gap: 10,
                justifyContent: "flex-end",
              }}
            >
              <button
                type="button"
                onClick={closeCropper}
                disabled={uploadingPhoto}
                style={{
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#334155",
                  padding: "11px 16px",
                  borderRadius: 9,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Batal
              </button>

              <button
                type="button"
                onClick={confirmCrop}
                disabled={!cropImageLoaded || uploadingPhoto}
                style={{
                  border: "none",
                  background: "#0d9292",
                  color: "#ffffff",
                  padding: "11px 18px",
                  borderRadius: 9,
                  fontWeight: 600,
                  cursor: "pointer",
                  opacity: !cropImageLoaded || uploadingPhoto ? 0.6 : 1,
                }}
              >
                {uploadingPhoto ? "Menyimpan..." : "Simpan Foto"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
