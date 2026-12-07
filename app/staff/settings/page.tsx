"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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

type PaymentMethodType = "DANA" | "BRI" | "SEABANK" | "QRIS";

type ManagedPaymentMethod = {
  id: string;
  method_type: PaymentMethodType;
  display_name: string;
  account_name: string | null;
  account_number: string | null;
  bank_name: string | null;
  qris_image_path: string | null;
  instructions: string | null;
  is_active: boolean;
  sort_order: number;
};

const MAX_FILE_SIZE = 4 * 1024 * 1024;
const CROP_SIZE = 280;
const OUTPUT_SIZE = 1000;

export default function AccountSettingsPage() {
  const router = useRouter();
  const embedded = usePathname() === "/staff";
  const fileInput = useRef<HTMLInputElement>(null);
  const cropImageRef = useRef<HTMLImageElement>(null);
  const qrisInputRef = useRef<HTMLInputElement>(null);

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

  const [paymentMethods, setPaymentMethods] = useState<ManagedPaymentMethod[]>(
    [],
  );
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [paymentFormOpen, setPaymentFormOpen] = useState(false);
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [paymentType, setPaymentType] = useState<PaymentMethodType>("DANA");
  const [paymentDisplayName, setPaymentDisplayName] = useState("");
  const [paymentAccountName, setPaymentAccountName] = useState("");
  const [paymentAccountNumber, setPaymentAccountNumber] = useState("");
  const [paymentBankName, setPaymentBankName] = useState("");
  const [paymentInstructions, setPaymentInstructions] = useState("");
  const [paymentSortOrder, setPaymentSortOrder] = useState("0");
  const [paymentActive, setPaymentActive] = useState(true);
  const [qrisFile, setQrisFile] = useState<File | null>(null);
  const [existingQrisPath, setExistingQrisPath] = useState("");
  const [paymentNotice, setPaymentNotice] = useState("");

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
          router.replace("/staff");
          return;
        }

        const user = session.user;
        const { data: staffProfile, error: staffError } = await supabase
          .from("staff_profiles")
          .select("user_id,role")
          .eq("user_id", user.id)
          .maybeSingle();

        if (
          staffError ||
          !staffProfile ||
          !["staff", "admin"].includes(staffProfile.role)
        ) {
          await supabase.auth.signOut();
          router.replace("/staff");
          return;
        }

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
        void loadPaymentMethods();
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

  async function loadPaymentMethods() {
    const client = supabase;
    if (!client) return;

    setPaymentLoading(true);
    try {
      const { data, error } = await client
        .from("payment_methods")
        .select(
          "id,method_type,display_name,account_name,account_number,bank_name,qris_image_path,instructions,is_active,sort_order",
        )
        .order("sort_order", { ascending: true });
      if (error) throw error;
      setPaymentMethods((data ?? []) as ManagedPaymentMethod[]);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Gagal memuat metode pembayaran.",
      );
    } finally {
      setPaymentLoading(false);
    }
  }

  function resetPaymentForm() {
    setEditingPaymentId(null);
    setPaymentType("DANA");
    setPaymentDisplayName("");
    setPaymentAccountName("");
    setPaymentAccountNumber("");
    setPaymentBankName("");
    setPaymentInstructions("");
    setPaymentSortOrder("0");
    setPaymentActive(true);
    setQrisFile(null);
    setExistingQrisPath("");
    if (qrisInputRef.current) qrisInputRef.current.value = "";
  }

  function startEditPayment(method: ManagedPaymentMethod) {
    setEditingPaymentId(method.id);
    setPaymentType(method.method_type);
    setPaymentDisplayName(method.display_name);
    setPaymentAccountName(method.account_name ?? "");
    setPaymentAccountNumber(method.account_number ?? "");
    setPaymentBankName(method.bank_name ?? "");
    setPaymentInstructions(method.instructions ?? "");
    setPaymentSortOrder(String(method.sort_order ?? 0));
    setPaymentActive(method.is_active);
    setExistingQrisPath(method.qris_image_path ?? "");
    setQrisFile(null);
    if (qrisInputRef.current) qrisInputRef.current.value = "";
    setPaymentNotice("");
    setPaymentFormOpen(true);
  }

  async function savePaymentMethod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = supabase;
    if (!client || paymentSaving) return;

    if (!paymentDisplayName.trim()) {
      setPaymentNotice("Nama tampilan metode pembayaran wajib diisi.");
      return;
    }
    if (paymentType !== "QRIS" && !paymentAccountNumber.trim()) {
      setPaymentNotice("Nomor rekening atau nomor tujuan wajib diisi.");
      return;
    }
    if (qrisFile) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(qrisFile.type)) {
        setPaymentNotice("Gambar QRIS harus JPG, PNG, atau WEBP.");
        return;
      }
      if (qrisFile.size > 5 * 1024 * 1024) {
        setPaymentNotice("Ukuran gambar QRIS maksimal 5 MB.");
        return;
      }
    }
    if (paymentType === "QRIS" && !qrisFile && !existingQrisPath) {
      setPaymentNotice("Silakan unggah gambar QRIS terlebih dahulu.");
      return;
    }

    setPaymentSaving(true);
    setPaymentNotice("");
    setErrorMessage("");
    let uploadedPath = "";
    try {
      let qrisPath = paymentType === "QRIS" ? existingQrisPath : "";
      if (paymentType === "QRIS" && qrisFile) {
        const ext =
          qrisFile.type === "image/png"
            ? "png"
            : qrisFile.type === "image/webp"
              ? "webp"
              : "jpg";
        uploadedPath = `payment-methods/${crypto.randomUUID()}/qris.${ext}`;
        const { error: uploadError } = await client.storage
          .from("payment-method-assets")
          .upload(uploadedPath, qrisFile, {
            contentType: qrisFile.type,
            upsert: false,
            cacheControl: "3600",
          });
        if (uploadError) throw uploadError;
        qrisPath = uploadedPath;
      }

      const { data: savedId, error: saveError } = await client.rpc(
        "staff_save_payment_method",
        {
          p_id: editingPaymentId,
          p_method_type: paymentType,
          p_display_name: paymentDisplayName.trim(),
          p_account_name: paymentAccountName.trim() || undefined,
          p_account_number: paymentAccountNumber.trim() || undefined,
          p_bank_name: paymentBankName.trim() || undefined,
          p_qris_image_path: qrisPath || undefined,
          p_instructions: paymentInstructions.trim() || undefined,
          p_is_active: paymentActive,
          p_sort_order: Number.parseInt(paymentSortOrder, 10) || 0,
        },
      );
      if (saveError) throw saveError;

      // File QRIS lama dihapus hanya setelah perubahan database berhasil.
      if (
        uploadedPath &&
        existingQrisPath &&
        existingQrisPath !== uploadedPath
      ) {
        const { error: removeError } = await client.storage
          .from("payment-method-assets")
          .remove([existingQrisPath]);
        if (removeError)
          console.warn("Gambar QRIS lama belum terhapus:", removeError.message);
      }
      setMessage(
        editingPaymentId
          ? "Metode pembayaran berhasil diperbarui."
          : "Metode pembayaran berhasil ditambahkan.",
      );
      setPaymentFormOpen(false);
      resetPaymentForm();
      await loadPaymentMethods();
      void savedId;
    } catch (error) {
      if (uploadedPath)
        await client.storage
          .from("payment-method-assets")
          .remove([uploadedPath]);
      setPaymentNotice(
        error instanceof Error
          ? error.message
          : "Gagal menyimpan metode pembayaran.",
      );
    } finally {
      setPaymentSaving(false);
    }
  }

  async function togglePaymentMethod(method: ManagedPaymentMethod) {
    const client = supabase;
    if (!client) return;
    setPaymentLoading(true);
    setErrorMessage("");
    try {
      const { error } = await client.rpc("staff_toggle_payment_method", {
        p_id: method.id,
        p_is_active: !method.is_active,
      });
      if (error) throw error;
      setMessage(
        `Metode ${method.display_name} berhasil ${method.is_active ? "dinonaktifkan" : "diaktifkan"}.`,
      );
      await loadPaymentMethods();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Gagal mengubah status metode pembayaran.",
      );
    } finally {
      setPaymentLoading(false);
    }
  }

  function clearMessages() {
    setMessage("");
    setErrorMessage("");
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

      const { error: staffProfileError } = await supabase.rpc(
        "staff_update_own_profile",
        {
          p_display_name: name.trim() || profile.name,
        },
      );
      if (staffProfileError) throw staffProfileError;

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
      const { data, error } = await supabase.auth.updateUser({
        data: {
          full_name: name.trim(),
          phone: phone.trim(),
          avatar_path: profile.avatarPath || null,
        },
      });

      if (error) throw error;

      const { error: staffProfileError } = await supabase.rpc(
        "staff_update_own_profile",
        {
          p_display_name: name.trim(),
        },
      );
      if (staffProfileError) throw staffProfileError;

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
          <Link href="/staff">Kembali ke Dashboard</Link>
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
      {!embedded && (
        <header className="account-header">
          <Link href="/staff" className="account-brand">
            <span className="account-brand-icon">V</span>
            <span>
              <strong>VANTA</strong>
              <small>LAUNDRYUNAI</small>
            </span>
          </Link>

          <nav className="account-nav">
            <Link href="/staff" className="account-nav-link">
              Dashboard
            </Link>
            <Link href="/staff" className="account-nav-link">
              Scan Tiket
            </Link>
            <Link href="/staff" className="account-nav-link">
              Notifikasi
            </Link>
            <Link href="/staff/settings" className="account-nav-link">
              Pengaturan
            </Link>
          </nav>
        </header>
      )}

      <div className="account-settings-layout">
        <div className="account-settings-heading">
          <span className="account-eyebrow">PENGATURAN STAFF</span>
          <h1>Pengaturan Akun</h1>
          <p>Kelola informasi pribadi dan keamanan akun VANTA Anda.</p>
          {!embedded && (
            <Link href="/staff" className="account-settings-back">
              ← Kembali ke Dashboard
            </Link>
          )}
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
              <h2>Metode Pembayaran</h2>
              <p>
                Kelola rekening DANA, BRI, SeaBank, dan QRIS yang ditampilkan
                kepada pelanggan.
              </p>
            </div>
            <button
              type="button"
              className="account-settings-primary"
              onClick={() => {
                resetPaymentForm();
                setPaymentNotice("");
                setPaymentFormOpen((open) => !open);
              }}
            >
              {paymentFormOpen ? "Tutup Form" : "+ Tambah Metode"}
            </button>
          </div>

          {paymentFormOpen && (
            <form
              className="account-settings-form"
              onSubmit={savePaymentMethod}
            >
              <div className="account-settings-field">
                <label htmlFor="payment-type">Jenis metode</label>
                <select
                  id="payment-type"
                  value={paymentType}
                  onChange={(event) =>
                    setPaymentType(event.target.value as PaymentMethodType)
                  }
                >
                  <option value="DANA">DANA</option>
                  <option value="BRI">BRI</option>
                  <option value="SEABANK">SeaBank</option>
                  <option value="QRIS">QRIS</option>
                </select>
              </div>
              <div className="account-settings-field">
                <label htmlFor="payment-display-name">Nama tampilan</label>
                <input
                  id="payment-display-name"
                  value={paymentDisplayName}
                  onChange={(event) =>
                    setPaymentDisplayName(event.target.value)
                  }
                  placeholder="Contoh: Transfer BRI VANTA"
                  maxLength={100}
                  required
                />
              </div>
              {paymentType !== "QRIS" && (
                <>
                  <div className="account-settings-field">
                    <label htmlFor="payment-bank-name">
                      Nama bank / penyedia
                    </label>
                    <input
                      id="payment-bank-name"
                      value={paymentBankName}
                      onChange={(event) =>
                        setPaymentBankName(event.target.value)
                      }
                      placeholder="Contoh: BRI, SeaBank, DANA"
                    />
                  </div>
                  <div className="account-settings-field">
                    <label htmlFor="payment-account-number">
                      Nomor rekening / tujuan
                    </label>
                    <input
                      id="payment-account-number"
                      value={paymentAccountNumber}
                      onChange={(event) =>
                        setPaymentAccountNumber(event.target.value)
                      }
                      placeholder="Masukkan nomor rekening atau DANA"
                      required
                    />
                  </div>
                  <div className="account-settings-field">
                    <label htmlFor="payment-account-name">
                      Nama pemilik rekening
                    </label>
                    <input
                      id="payment-account-name"
                      value={paymentAccountName}
                      onChange={(event) =>
                        setPaymentAccountName(event.target.value)
                      }
                      placeholder="Nama pemilik rekening"
                    />
                  </div>
                </>
              )}
              {paymentType === "QRIS" && (
                <div className="account-settings-field">
                  <label htmlFor="qris-image">
                    Gambar QRIS (JPG, PNG, WEBP · Maks. 5 MB)
                  </label>
                  <input
                    ref={qrisInputRef}
                    id="qris-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                      setQrisFile(event.target.files?.[0] ?? null)
                    }
                  />
                  {existingQrisPath && !qrisFile && (
                    <small>
                      Gambar QRIS saat ini sudah tersimpan. Pilih file baru jika
                      ingin menggantinya.
                    </small>
                  )}
                  {qrisFile && <small>File dipilih: {qrisFile.name}</small>}
                </div>
              )}
              <div className="account-settings-field">
                <label htmlFor="payment-instructions">
                  Petunjuk pembayaran (opsional)
                </label>
                <textarea
                  id="payment-instructions"
                  value={paymentInstructions}
                  onChange={(event) =>
                    setPaymentInstructions(event.target.value)
                  }
                  rows={3}
                  placeholder="Contoh: Transfer sesuai nominal, lalu unggah bukti pembayaran."
                />
              </div>
              <div className="account-settings-field">
                <label htmlFor="payment-sort-order">Urutan tampil</label>
                <input
                  id="payment-sort-order"
                  type="number"
                  value={paymentSortOrder}
                  onChange={(event) => setPaymentSortOrder(event.target.value)}
                />
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  checked={paymentActive}
                  onChange={(event) => setPaymentActive(event.target.checked)}
                />
                Aktifkan metode pembayaran ini
              </label>
              {paymentNotice && (
                <div className="account-settings-message error" role="alert">
                  {paymentNotice}
                </div>
              )}
              <div className="account-settings-buttons">
                <button
                  className="account-settings-primary"
                  type="submit"
                  disabled={paymentSaving}
                >
                  {paymentSaving
                    ? "Menyimpan..."
                    : editingPaymentId
                      ? "Simpan Perubahan"
                      : "Simpan Metode"}
                </button>
                <button
                  className="account-settings-secondary"
                  type="button"
                  onClick={() => {
                    setPaymentFormOpen(false);
                    resetPaymentForm();
                    setPaymentNotice("");
                  }}
                  disabled={paymentSaving}
                >
                  Batal
                </button>
              </div>
            </form>
          )}

          {paymentLoading ? (
            <p>Memuat metode pembayaran...</p>
          ) : paymentMethods.length === 0 ? (
            <p>Belum ada metode pembayaran. Tambahkan metode pertama.</p>
          ) : (
            <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
              {paymentMethods.map((method) => (
                <article
                  key={method.id}
                  style={{
                    border: "1px solid #dbe2e8",
                    borderRadius: 12,
                    padding: 14,
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div>
                    <strong>{method.display_name}</strong>
                    <p
                      style={{
                        margin: "5px 0",
                        color: "#64748b",
                        fontSize: 13,
                      }}
                    >
                      {method.method_type === "QRIS"
                        ? "QRIS"
                        : `${method.bank_name ? `${method.bank_name} · ` : ""}${method.account_number ?? ""}`}
                    </p>
                    <small
                      style={{
                        color: method.is_active ? "#15803d" : "#b91c1c",
                      }}
                    >
                      {method.is_active
                        ? "Aktif · tampil kepada pelanggan"
                        : "Nonaktif · tidak ditampilkan"}
                    </small>
                  </div>
                  <div className="account-settings-buttons">
                    <button
                      type="button"
                      className="account-settings-secondary"
                      onClick={() => startEditPayment(method)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="account-settings-secondary"
                      onClick={() => void togglePaymentMethod(method)}
                      disabled={paymentLoading}
                    >
                      {method.is_active ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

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
                alt="Foto profil Staff"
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
          VANTA LaundryUNAI · Pengaturan Akun Staff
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
