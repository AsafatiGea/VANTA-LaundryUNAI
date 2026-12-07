"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChangeEvent,
  FormEvent,
  PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Json } from "@/lib/database.types";
import { configured, supabase } from "@/lib/supabase";
import UnreadBadge from "@/components/UnreadBadge";
import ChatInbox from "@/components/chat/ChatInbox";
import { BrowserQRCodeReader } from "@zxing/browser";

type OrderStatus =
  | "Menunggu Pembayaran"
  | "Diterima"
  | "Diproses"
  | "Sedang Dicuci"
  | "Sedang Disetrika"
  | "Sedang Dilipat"
  | "Selesai"
  | "Siap Diambil"
  | "Diambil";

type FilterStatus = "Semua" | OrderStatus;

type Order = {
  id: string;
  ticket_code: string | null;
  service_code: string | null;
  created_at: string;
  estimated_at: string | null;
  status: string;
  payment_status: string;
  total_amount: number | null;
};

type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string;
};

type PaymentMethod = {
  id: string;
  method_type: string;
  display_name: string;
  account_name: string | null;
  account_number: string | null;
  bank_name: string | null;
  qris_image_path: string | null;
  qris_image_url?: string | null;
  instructions: string | null;
};

type PaymentProof = {
  id: string;
  ticket_id: string;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  submitted_at: string;
};
type OrderQuote = { ticket_id: string; status: string; version: number };

const FILTERS: FilterStatus[] = [
  "Semua",
  "Menunggu Pembayaran",
  "Diterima",
  "Diproses",
  "Sedang Dicuci",
  "Sedang Disetrika",
  "Sedang Dilipat",
  "Selesai",
  "Siap Diambil",
  "Diambil",
];

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string | null) {
  if (!value) return "Belum ditentukan";

  return new Date(value).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function serviceName(code: string | null) {
  const services: Record<string, string> = {
    CUCI: "Cuci Saja",
    CUCI_LIPAT: "Cuci dan Lipat",
    PAKET_LENGKAP: "Paket Lengkap",
  };

  return code ? (services[code] ?? code) : "Layanan Laundry";
}

function statusClass(status: string) {
  if (status === "Selesai" || status === "Diambil") {
    return "account-success";
  }

  if (status === "Diproses") {
    return "account-processing";
  }

  return "account-pending";
}

function Avatar({
  customer,
  className,
}: {
  customer: Customer | null;
  className: string;
}) {
  if (customer?.avatarUrl) {
    return (
      <img
        src={customer.avatarUrl}
        alt="Foto profil"
        className={`${className} account-avatar-image`}
      />
    );
  }

  return (
    <span className={className}>
      {customer?.name?.charAt(0).toUpperCase() ?? "P"}
    </span>
  );
}

export default function AccountPage() {
  const router = useRouter();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [proofs, setProofs] = useState<PaymentProof[]>([]);
  const [orderQuotes, setOrderQuotes] = useState<Record<string, OrderQuote>>(
    {},
  );
  const [activeFilter, setActiveFilter] = useState<FilterStatus>("Semua");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [activeTab, setActiveTab] = useState<
    | "overview"
    | "orders"
    | "notifications"
    | "settings"
    | "create-order"
    | "track-ticket"
    | "live-chat"
  >("overview");

  const [mobileMenuOpen, setMobileMenuOpen] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [themeReady, setThemeReady] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(max-width: 760px)").matches) {
      setMobileMenuOpen(false);
    }
  }, []);

  // Buka tab tertentu dari tautan internal, misalnya /user?tab=create-order.
  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (requestedTab === "create-order") {
      setActiveTab("create-order");
    } else if (requestedTab === "track-ticket") {
      setActiveTab("track-ticket");
    } else if (requestedTab === "live-chat") {
      setActiveTab("live-chat");
    }
  }, []);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("vanta-theme");
    setDarkMode(savedTheme === "dark");
    setThemeReady(true);
  }, []);

  useEffect(() => {
    if (!themeReady) return;
    document.documentElement.dataset.theme = darkMode ? "dark" : "light";
    window.localStorage.setItem("vanta-theme", darkMode ? "dark" : "light");
  }, [darkMode, themeReady]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileMenuOpen]);

  // PAYMENT
  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(
    null,
  );
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const [methodsLoading, setMethodsLoading] = useState(false);
  const [hidingOrderId, setHidingOrderId] = useState<string | null>(null);

  async function hideOrderFromHistory(order: Order) {
    if (!supabase || !customer?.id || hidingOrderId) return;

    const canHide = order.status === "Selesai" || order.status === "Diambil";
    if (!canHide) return;

    const confirmed = window.confirm(
      `Sembunyikan riwayat pesanan ${order.ticket_code ?? "ini"} dari dashboard Anda? Data transaksi tetap tersimpan dan tidak dapat dilihat lagi dari riwayat akun Anda.`,
    );
    if (!confirmed) return;

    setHidingOrderId(order.id);
    setErrorMessage("");

    try {
      const { error } = await supabase.rpc(
        "customer_hide_ticket_from_history",
        {
          p_ticket_id: order.id,
        },
      );
      if (error) throw error;

      setOrders((current) => current.filter((item) => item.id !== order.id));
      setOrderQuotes((current) => {
        const next = { ...current };
        delete next[order.id];
        return next;
      });
    } catch (error) {
      console.error("Gagal menyembunyikan riwayat pesanan:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Riwayat pesanan gagal disembunyikan. Silakan coba lagi.",
      );
    } finally {
      setHidingOrderId(null);
    }
  }

  async function loadOrders(userId: string) {
    if (!supabase) return;

    const { data, error } = await supabase
      .from("tickets")
      .select(
        "id,ticket_code,service_code,created_at,estimated_at,status,payment_status,total_amount",
      )
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const rows = (data ?? []) as Order[];
    setOrders(rows);
    if (rows.length === 0) {
      setOrderQuotes({});
      return;
    }
    const { data: quoteRows, error: quoteError } = await supabase
      .from("order_quotes")
      .select("ticket_id,status,version")
      .in(
        "ticket_id",
        rows.map((order) => order.id),
      )
      .order("version", { ascending: false });
    if (quoteError) throw quoteError;
    const latest: Record<string, OrderQuote> = {};
    (quoteRows ?? []).forEach((quote) => {
      if (!latest[quote.ticket_id]) latest[quote.ticket_id] = quote;
    });
    setOrderQuotes(latest);
  }

  async function loadProofs() {
    if (!supabase) return;

    const { data, error } = await supabase
      .from("payment_proofs")
      .select("id,ticket_id,status,rejection_reason,submitted_at")
      .order("submitted_at", { ascending: false });

    if (error) throw error;

    setProofs((data ?? []) as PaymentProof[]);
  }

  useEffect(() => {
    let active = true;
    let redirecting = false;

    async function loadAccount() {
      if (!supabase) {
        setErrorMessage("Konfigurasi Supabase belum tersedia.");
        setLoading(false);
        return;
      }

      try {
        // Pastikan konfigurasi dan session tersedia sebelum membaca tabel.
        if (!configured) {
          throw new Error(
            "Konfigurasi Supabase belum lengkap. Periksa NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY.",
          );
        }

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        console.info("VANTA CUSTOMER AUTH CHECK:", {
          hasSession: Boolean(session),
          hasSessionUser: Boolean(session?.user),
          hasAccessToken: Boolean(session?.access_token),
          configured,
        });

        if (!session?.user || !session.access_token) {
          router.replace("/login");
          return;
        }

        // Validasi token ke Supabase Auth. Ini membantu membedakan session
        // yang benar-benar valid dari data session lokal yang sudah kedaluwarsa.
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;

        if (!user) {
          router.replace("/login");
          return;
        }

        if (user.id !== session.user.id) {
          throw new Error(
            "ID pengguna dari session tidak cocok dengan pengguna yang divalidasi Supabase. Silakan keluar lalu login kembali.",
          );
        }

        // Cek apakah akun ini sebenarnya Staff atau Admin.
        // Akun tersebut tidak boleh masuk ke dashboard pelanggan.
        const { data: staffProfile, error: roleError } = await supabase
          .from("staff_profiles")
          .select("role")
          .eq("user_id", user.id)
          .maybeSingle();

        if (roleError) throw roleError;

        if (
          staffProfile &&
          ["staff", "admin"].includes(String(staffProfile.role).toLowerCase())
        ) {
          redirecting = true;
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

        const customerName =
          metadata.full_name ||
          metadata.name ||
          user.email?.split("@")[0] ||
          "Pelanggan VANTA";

        if (active) {
          setCustomer({
            id: user.id,
            name: customerName,
            email: user.email ?? "",
            phone: metadata.phone ?? "",
            avatarUrl,
          });
        }

        await loadOrders(user.id);
        await loadProofs();
      } catch (error) {
        if (!active) return;

        const details = error as {
          message?: string;
          code?: string;
          details?: string;
          hint?: string;
          name?: string;
        };

        // Log properti error satu per satu karena sebagian error Supabase
        // tidak terserialisasi dengan baik jika hanya dicetak sebagai objek.
        console.error("GAGAL MEMUAT DASHBOARD VANTA:", {
          name: details?.name ?? (error instanceof Error ? error.name : null),
          message:
            details?.message ??
            (error instanceof Error ? error.message : String(error)),
          code: details?.code ?? null,
          details: details?.details ?? null,
          hint: details?.hint ?? null,
          configured,
        });

        const message =
          details?.message ??
          (error instanceof Error
            ? error.message
            : "Gagal mengambil data pelanggan.");

        if (details?.code === "42501") {
          setErrorMessage(
            `Akses database ditolak (42501): ${message}. Periksa session login dan kebijakan RLS Supabase. Jangan memberikan akses tabel tickets kepada role anon.`,
          );
        } else if (details?.code === "PGRST301" || details?.code === "401") {
          setErrorMessage(
            "Session login tidak valid atau sudah kedaluwarsa. Silakan keluar, lalu login kembali.",
          );
        } else {
          setErrorMessage(message);
        }
      } finally {
        if (active && !redirecting) setLoading(false);
      }
    }

    void loadAccount();

    const {
      data: { subscription },
    } = supabase?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        router.replace("/login");
      } else if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        router.refresh();
      }
    }) ?? { data: { subscription: null } };

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [router]);

  const filteredOrders = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesFilter =
        activeFilter === "Semua" || order.status === activeFilter;

      const code = (order.ticket_code ?? "").toLowerCase();
      const service = serviceName(order.service_code).toLowerCase();

      return (
        matchesFilter && (code.includes(keyword) || service.includes(keyword))
      );
    });
  }, [orders, activeFilter, search]);

  const totalOrders = orders.length;

  const activeOrders = orders.filter(
    (order) =>
      order.status === "Menunggu Pembayaran" ||
      order.status === "Diterima" ||
      order.status === "Diproses",
  ).length;

  const completedOrders = orders.filter(
    (order) => order.status === "Selesai" || order.status === "Diambil",
  ).length;

  const totalSpending = orders
    .filter((order) => order.payment_status === "Lunas")
    .reduce((total, order) => total + Number(order.total_amount ?? 0), 0);

  function latestProof(ticketId: string) {
    return proofs.find((proof) => proof.ticket_id === ticketId);
  }

  async function openPayment(order: Order) {
    if (!supabase) return;

    setPaymentOrder(order);
    setSelectedMethod(null);
    setProofFile(null);
    setPaymentMessage("");
    setMethodsLoading(true);

    try {
      const { data, error } = await supabase
        .from("payment_methods")
        .select(
          "id,method_type,display_name,account_name,account_number,bank_name,qris_image_path,instructions",
        )
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (error) throw error;

      const methodsWithImages: PaymentMethod[] = await Promise.all(
        ((data ?? []) as PaymentMethod[]).map(async (method) => {
          if (method.method_type !== "QRIS" || !method.qris_image_path) {
            return { ...method, qris_image_url: null };
          }

          const client = supabase;
          if (!client) return { ...method, qris_image_url: null };

          const { data: signedData, error: signedError } = await client.storage
            .from("payment-method-assets")
            .createSignedUrl(method.qris_image_path, 3600);

          if (signedError) {
            console.error(
              "Gagal membuat URL gambar QRIS:",
              signedError.message,
            );
            return { ...method, qris_image_url: null };
          }

          return { ...method, qris_image_url: signedData.signedUrl };
        }),
      );

      setPaymentMethods(methodsWithImages);
    } catch (error) {
      setPaymentMessage(
        error instanceof Error
          ? error.message
          : "Gagal mengambil metode pembayaran.",
      );
    } finally {
      setMethodsLoading(false);
    }
  }

  async function submitPaymentProof() {
    if (!supabase || !customer || !paymentOrder || !selectedMethod) {
      setPaymentMessage("Pilih metode pembayaran terlebih dahulu.");
      return;
    }

    if (!proofFile) {
      setPaymentMessage("Silakan pilih foto bukti transfer.");
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(proofFile.type)) {
      setPaymentMessage("Format file harus JPG, PNG, atau WEBP.");
      return;
    }

    if (proofFile.size > 5 * 1024 * 1024) {
      setPaymentMessage("Ukuran foto maksimal 5 MB.");
      return;
    }

    setPaymentLoading(true);
    setPaymentMessage("");

    let uploadedPath = "";

    try {
      const extension =
        proofFile.type === "image/png"
          ? "png"
          : proofFile.type === "image/webp"
            ? "webp"
            : "jpg";

      const fileName = `${crypto.randomUUID()}.${extension}`;

      uploadedPath = `${paymentOrder.id}/${customer.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(uploadedPath, proofFile, {
          contentType: proofFile.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { error: submitError } = await supabase.rpc(
        "customer_submit_payment_proof",
        {
          p_ticket_id: paymentOrder.id,
          p_payment_method_id: selectedMethod.id,
          p_storage_path: uploadedPath,
        },
      );

      if (submitError) {
        // Hapus file jika RPC gagal, agar tidak meninggalkan file yatim.
        await supabase.storage.from("payment-proofs").remove([uploadedPath]);

        throw submitError;
      }

      setPaymentMessage(
        "Bukti pembayaran berhasil dikirim. Silakan tunggu verifikasi Staff.",
      );

      await loadProofs();

      setTimeout(() => {
        setPaymentOrder(null);
        setSelectedMethod(null);
        setProofFile(null);
      }, 1400);
    } catch (error) {
      console.error("Gagal mengirim bukti pembayaran:", error);

      setPaymentMessage(
        error instanceof Error
          ? error.message
          : "Gagal mengirim bukti pembayaran.",
      );
    } finally {
      setPaymentLoading(false);
    }
  }

  async function logout() {
    if (!supabase || loggingOut) return;

    const confirmed = window.confirm(
      "Apakah Anda yakin ingin keluar dari akun VANTA?",
    );

    if (!confirmed) return;

    setLoggingOut(true);
    setErrorMessage("");

    const { error } = await supabase.auth.signOut();

    if (error) {
      setErrorMessage(error.message);
      setLoggingOut(false);
      return;
    }

    // Logout dari dashboard pelanggan selalu kembali ke halaman utama VANTA.
    router.replace("/");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="account-page">
        <div className="account-empty">
          <strong>Memuat dashboard pelanggan...</strong>
          <p>Mengambil informasi akun dan pesanan Anda.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="account-page">
      <header className="account-header">
        <Link href="/user" className="account-brand">
          <span className="account-brand-icon">V</span>
          <span>
            <strong>VANTA</strong>
            <small>LAUNDRYUNAI</small>
          </span>
        </Link>

        <div className="account-header-context">
          <span>VANTA / PELANGGAN</span>
          <strong>
            {activeTab === "settings"
              ? "Pengaturan Akun"
              : activeTab === "orders"
                ? "Daftar Pesanan"
                : activeTab === "notifications"
                  ? "Notifikasi"
                  : activeTab === "create-order"
                    ? "Buat Pesanan"
                    : activeTab === "track-ticket"
                      ? "Lacak Tiket"
                      : activeTab === "live-chat"
                        ? "Live Chat"
                        : "Dashboard"}
          </strong>
        </div>
        <div className="vanta-mobile-actions">
          <button
            type="button"
            className="vanta-theme-toggle"
            onClick={() => setDarkMode((value) => !value)}
            aria-label={
              darkMode ? "Aktifkan mode terang" : "Aktifkan mode gelap"
            }
          >
            {darkMode ? "☀" : "☾"}
          </button>
          <button
            type="button"
            className="vanta-menu-toggle"
            onClick={() => setMobileMenuOpen((value) => !value)}
            aria-expanded={mobileMenuOpen}
            aria-controls="vanta-user-sidebar"
            aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
          >
            <span></span>
            <span></span>
            <span></span>
          </button>
        </div>
      </header>

      <div
        className={`account-layout${mobileMenuOpen ? " menu-open" : " menu-closed"}`}
      >
        {mobileMenuOpen && (
          <button
            type="button"
            className="vanta-drawer-backdrop is-open"
            aria-label="Tutup menu navigasi"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}
        <aside
          id="vanta-user-sidebar"
          className={`account-sidebar${mobileMenuOpen ? " is-open" : ""}`}
        >
          <div className="account-profile">
            <Avatar customer={customer} className="account-profile-avatar" />
            <strong>{customer?.name ?? "Pelanggan VANTA"}</strong>
            <span>{customer?.email ?? "-"}</span>
            <span className="account-member">MEMBER PELANGGAN</span>
          </div>

          <nav className="account-side-menu" aria-label="Navigasi pelanggan">
            <div className="account-side-group">
              <span className="account-side-group-title">MENU UTAMA</span>
              <button
                type="button"
                className={activeTab === "overview" ? "active" : ""}
                onClick={() => {
                  setActiveTab("overview");
                  if (window.matchMedia("(max-width: 760px)").matches) {
                    setMobileMenuOpen(false);
                  }
                }}
              >
                <span>▦</span> Dashboard
              </button>
            </div>

            <div className="account-side-group">
              <span className="account-side-group-title">PESANAN LAUNDRY</span>
              <button
                type="button"
                className={activeTab === "orders" ? "active" : ""}
                onClick={() => {
                  setActiveTab("orders");
                  if (window.matchMedia("(max-width: 760px)").matches) {
                    setMobileMenuOpen(false);
                  }
                }}
              >
                <span>▤</span> Daftar Pesanan
              </button>
              <button
                type="button"
                className={activeTab === "create-order" ? "active" : ""}
                onClick={() => {
                  setActiveTab("create-order");
                  if (window.matchMedia("(max-width: 760px)").matches) {
                    setMobileMenuOpen(false);
                  }
                }}
              >
                <span>＋</span> Buat Pesanan
              </button>
              <button
                type="button"
                className={activeTab === "track-ticket" ? "active" : ""}
                onClick={() => {
                  setActiveTab("track-ticket");
                  if (window.matchMedia("(max-width: 760px)").matches) {
                    setMobileMenuOpen(false);
                  }
                }}
              >
                <span>⌕</span> Lacak Tiket
              </button>
            </div>

            <div className="account-side-group">
              <span className="account-side-group-title">KOMUNIKASI</span>
              <button
                type="button"
                className={activeTab === "notifications" ? "active" : ""}
                onClick={() => {
                  setActiveTab("notifications");
                  if (window.matchMedia("(max-width: 760px)").matches) {
                    setMobileMenuOpen(false);
                  }
                }}
              >
                <span>♧</span> Notifikasi <UnreadBadge kind="notifications" />
              </button>
              <button
                type="button"
                className={activeTab === "live-chat" ? "active" : ""}
                onClick={() => {
                  setActiveTab("live-chat");
                  if (window.matchMedia("(max-width: 760px)").matches) {
                    setMobileMenuOpen(false);
                  }
                }}
              >
                <span>✉</span> Live Chat <UnreadBadge kind="chat" />
              </button>
            </div>

            <div className="account-side-group">
              <span className="account-side-group-title">AKUN</span>
              <button
                type="button"
                className={activeTab === "settings" ? "active" : ""}
                onClick={() => {
                  setActiveTab("settings");
                  if (window.matchMedia("(max-width: 760px)").matches) {
                    setMobileMenuOpen(false);
                  }
                }}
              >
                <span>⚙</span> Pengaturan Akun
              </button>
            </div>
          </nav>
          <div className="account-sidebar-bottom">
            <button
              type="button"
              className="account-home-link account-logout-button"
              onClick={logout}
              disabled={loggingOut}
            >
              {loggingOut ? "Keluar..." : "Keluar dari akun"}
            </button>
          </div>
        </aside>

        <section className="account-main">
          <div className="account-welcome" id="overview">
            <div>
              <span className="account-eyebrow">CUSTOMER DASHBOARD</span>
              <h1>
                {activeTab === "settings"
                  ? "Pengaturan Akun"
                  : activeTab === "notifications"
                    ? "Notifikasi"
                    : activeTab === "orders"
                      ? "Daftar Pesanan"
                      : activeTab === "create-order"
                        ? "Pesan Laundry"
                        : activeTab === "track-ticket"
                          ? "Lacak Tiket Laundry"
                          : activeTab === "live-chat"
                            ? "Live Chat"
                            : `Selamat datang, ${customer?.name ?? "Pelanggan"}!`}
              </h1>
              <p>
                {activeTab === "settings"
                  ? "Kelola foto profil, informasi pribadi, email, dan keamanan akun Anda."
                  : activeTab === "notifications"
                    ? "Informasi terbaru mengenai pesanan dan pembayaran laundry Anda."
                    : activeTab === "orders"
                      ? "Pantau seluruh transaksi dan status laundry Anda."
                      : activeTab === "create-order"
                        ? "Isi formulir untuk mengirim permintaan layanan laundry kepada Staff."
                        : activeTab === "track-ticket"
                          ? "Pindai QR Code atau masukkan kode tiket untuk melihat informasi laundry Anda."
                          : activeTab === "live-chat"
                            ? "Hubungi Staff VANTA dan pantau percakapan Anda di sini."
                            : "Pantau pesanan laundry dan aktivitas akun Anda di sini."}
              </p>
            </div>

            {activeTab !== "notifications" &&
              activeTab !== "settings" &&
              activeTab !== "create-order" &&
              activeTab !== "track-ticket" &&
              activeTab !== "live-chat" && (
                <button
                  type="button"
                  className="account-scan-button"
                  onClick={() => setActiveTab("track-ticket")}
                >
                  ⌗ Lacak Tiket
                </button>
              )}
          </div>

          {errorMessage && (
            <div className="account-empty" role="alert">
              <strong>Informasi dashboard</strong>
              <p>{errorMessage}</p>
            </div>
          )}

          {activeTab === "create-order" && (
            <CustomerOrderForm
              onCancel={() => setActiveTab("overview")}
              onCreated={() => {
                void (async () => {
                  if (customer) await loadOrders(customer.id);
                  setActiveTab("orders");
                })();
              }}
            />
          )}

          {activeTab === "overview" && (
            <div className="account-stats">
              <div className="account-stat-card">
                <div className="account-stat-icon teal">▤</div>
                <span>Total Pesanan</span>
                <strong>{totalOrders}</strong>
                <small>Seluruh transaksi</small>
              </div>

              <div className="account-stat-card">
                <div className="account-stat-icon orange">◷</div>
                <span>Sedang Diproses</span>
                <strong>{activeOrders}</strong>
                <small>Pesanan aktif</small>
              </div>

              <div className="account-stat-card">
                <div className="account-stat-icon green">✓</div>
                <span>Selesai</span>
                <strong>{completedOrders}</strong>
                <small>Pesanan selesai / diambil</small>
              </div>
            </div>
          )}

          {(activeTab === "overview" || activeTab === "orders") && (
            <section className="account-panel" id="orders">
              <div className="account-panel-heading">
                <div>
                  <h2>Riwayat Pesanan</h2>
                  <p>Daftar transaksi laundry Anda.</p>
                </div>

                <span className="account-order-count">
                  {filteredOrders.length} pesanan
                </span>
              </div>

              <div className="account-order-tools">
                <div className="account-search">
                  <span>⌕</span>
                  <input
                    type="search"
                    placeholder="Cari kode tiket atau layanan..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>

                <div className="account-filters">
                  {FILTERS.map((filter) => (
                    <button
                      key={filter}
                      type="button"
                      className={activeFilter === filter ? "selected" : ""}
                      onClick={() => setActiveFilter(filter)}
                      aria-pressed={activeFilter === filter}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>

              <div className="account-order-list">
                {filteredOrders.length > 0 ? (
                  filteredOrders.map((order) => {
                    const proof = latestProof(order.id);

                    return (
                      <article className="account-order" key={order.id}>
                        <div className="account-order-icon">▤</div>

                        <div className="account-order-info">
                          <strong>
                            {order.ticket_code ?? "Tiket belum diterbitkan"}
                          </strong>

                          <span>{serviceName(order.service_code)}</span>
                          <small>Pesanan: {formatDate(order.created_at)}</small>
                          <small>
                            Estimasi selesai: {formatDate(order.estimated_at)}
                          </small>
                        </div>

                        <div className="account-order-details">
                          <span className="account-order-label">
                            Total pembayaran
                          </span>

                          <strong>
                            {formatRupiah(Number(order.total_amount ?? 0))}
                          </strong>

                          <span className="account-payment">
                            Pembayaran: {order.payment_status}
                          </span>

                          {proof?.status === "pending" && (
                            <small style={{ color: "#b7791f" }}>
                              Bukti menunggu verifikasi
                            </small>
                          )}

                          {proof?.status === "rejected" && (
                            <small style={{ color: "#c53030" }}>
                              Bukti ditolak
                            </small>
                          )}
                        </div>

                        <div className="account-order-status">
                          <span
                            className={`account-badge ${statusClass(order.status)}`}
                          >
                            {order.status}
                          </span>

                          {order.payment_status !== "Lunas" &&
                            order.status !== "Dibatalkan" &&
                            order.status !== "Diambil" &&
                            (!orderQuotes[order.id] ||
                              orderQuotes[order.id].status === "accepted") &&
                            proof?.status !== "pending" && (
                              <button
                                type="button"
                                className="account-scan-button"
                                onClick={() => void openPayment(order)}
                              >
                                {proof?.status === "rejected"
                                  ? "Kirim Ulang Bukti"
                                  : "Bayar Sekarang"}
                              </button>
                            )}
                          {orderQuotes[order.id] &&
                            orderQuotes[order.id].status !== "accepted" && (
                              <Link
                                href={`/user/orders/${encodeURIComponent(order.id)}`}
                              >
                                {orderQuotes[order.id].status === "offered"
                                  ? "Tinjau Penawaran"
                                  : "Lihat Permintaan"}
                              </Link>
                            )}

                          {proof?.status === "pending" && (
                            <span className="account-payment">
                              Menunggu verifikasi
                            </span>
                          )}

                          <Link
                            href={`/user/orders/${encodeURIComponent(order.id)}`}
                          >
                            Kelola Pesanan →
                          </Link>

                          {(order.status === "Selesai" ||
                            order.status === "Diambil") && (
                            <button
                              type="button"
                              className="account-delete-history-button"
                              onClick={() => void hideOrderFromHistory(order)}
                              disabled={hidingOrderId !== null}
                              aria-label={`Sembunyikan riwayat pesanan ${order.ticket_code ?? ""}`}
                            >
                              {hidingOrderId === order.id
                                ? "Memproses..."
                                : "Hapus dari Riwayat"}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <div className="account-empty">
                    <span>▤</span>

                    <strong>
                      {orders.length === 0
                        ? "Belum ada pesanan"
                        : "Pesanan tidak ditemukan"}
                    </strong>

                    <p>
                      {orders.length === 0
                        ? "Pesanan yang terhubung dengan akun Anda akan muncul di sini."
                        : "Coba ubah pencarian atau filter status pesanan."}
                    </p>
                  </div>
                )}
              </div>
            </section>
          )}

          {activeTab === "track-ticket" && <CustomerTicketTracker />}

          {activeTab === "live-chat" && (
            <div className="account-live-chat-panel">
              <ChatInbox />
            </div>
          )}

          {activeTab === "notifications" && customer && (
            <CustomerNotifications userId={customer.id} />
          )}

          {activeTab === "settings" && <CustomerSettingsPanel />}

          {activeTab === "overview" && (
            <section className="account-profile-panel" id="profile">
              <div>
                <h2>Informasi Akun</h2>
                <p>Informasi profil pelanggan VANTA.</p>
              </div>

              <div className="account-profile-fields">
                <div>
                  <span>Nama pelanggan</span>
                  <strong>{customer?.name ?? "-"}</strong>
                </div>

                <div>
                  <span>Email</span>
                  <strong>{customer?.email ?? "-"}</strong>
                </div>

                <div>
                  <span>Nomor telepon</span>
                  <strong>{customer?.phone || "Belum diatur"}</strong>
                </div>

                <div>
                  <span>Status akun</span>
                  <strong className="account-verified">Terdaftar</strong>
                </div>

                <div>
                  <span>Total transaksi lunas</span>
                  <strong>{formatRupiah(totalSpending)}</strong>
                </div>
              </div>

              <Link
                href="/user/settings"
                className="account-scan-button account-profile-edit"
              >
                ⚙ Kelola Pengaturan Akun
              </Link>
            </section>
          )}

          <footer className="account-footer">
            VANTA LaundryUNAI · Sistem Pelayanan Laundry
          </footer>
        </section>
      </div>

      <style jsx>{`
        .account-delete-history-button {
          border: 1px solid #dc6b6b;
          background: transparent;
          color: #c53030;
          border-radius: 8px;
          padding: 8px 11px;
          font: inherit;
          font-size: 0.82rem;
          cursor: pointer;
          transition:
            background 0.2s ease,
            opacity 0.2s ease;
        }
        .account-delete-history-button:hover:not(:disabled) {
          background: rgba(197, 48, 48, 0.08);
        }
        .account-delete-history-button:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .account-side-menu {
          display: flex;
          flex-direction: column;
          gap: 15px;
        }
        .account-side-group {
          display: grid;
          gap: 5px;
        }
        .account-side-group-title {
          display: block;
          padding: 0 12px 4px;
          color: var(--account-muted, #89959b);
          font-size: 9px;
          font-weight: 750;
          letter-spacing: 0.12em;
        }
        .account-side-group :global(button) {
          width: 100%;
        }
        @media (max-width: 760px) {
          .account-side-menu {
            gap: 13px;
          }
        }
      `}</style>

      {/* PAYMENT MODAL */}
      {paymentOrder && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: 16,
            overflowY: "auto",
          }}
        >
          <section
            style={{
              background: "#fff",
              color: "#24313a",
              width: "100%",
              maxWidth: 560,
              maxHeight: "90vh",
              overflowY: "auto",
              borderRadius: 16,
              padding: 24,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
              }}
            >
              <div>
                <h2 style={{ margin: 0 }}>Pembayaran Laundry</h2>
                <p style={{ margin: "6px 0", color: "#64748b" }}>
                  {paymentOrder.ticket_code ?? "Pesanan VANTA"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPaymentOrder(null)}
                disabled={paymentLoading}
                style={{
                  border: 0,
                  background: "#f1f5f9",
                  borderRadius: 8,
                  padding: "8px 12px",
                  cursor: "pointer",
                }}
              >
                Tutup
              </button>
            </div>

            <div
              style={{
                background: "#f0fdfa",
                borderRadius: 12,
                padding: 16,
                margin: "16px 0",
              }}
            >
              <span style={{ color: "#64748b", fontSize: 13 }}>
                Total yang harus dibayar
              </span>
              <h2 style={{ margin: "5px 0", color: "#0f766e" }}>
                {formatRupiah(Number(paymentOrder.total_amount ?? 0))}
              </h2>
            </div>

            <h3>Pilih metode pembayaran</h3>

            {methodsLoading ? (
              <p>Memuat metode pembayaran...</p>
            ) : paymentMethods.length === 0 ? (
              <p>Belum ada metode pembayaran aktif. Hubungi Staff VANTA.</p>
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {paymentMethods.map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => setSelectedMethod(method)}
                    style={{
                      textAlign: "left",
                      padding: 14,
                      borderRadius: 10,
                      border:
                        selectedMethod?.id === method.id
                          ? "2px solid #0f766e"
                          : "1px solid #dbe2e8",
                      background:
                        selectedMethod?.id === method.id ? "#f0fdfa" : "#fff",
                      cursor: "pointer",
                    }}
                  >
                    <strong>{method.display_name}</strong>
                    <div style={{ fontSize: 13, marginTop: 5 }}>
                      {method.bank_name && `${method.bank_name} · `}
                      {method.account_number ?? method.method_type}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {selectedMethod && (
              <div
                style={{
                  marginTop: 18,
                  padding: 16,
                  border: "1px solid #dbe2e8",
                  borderRadius: 12,
                }}
              >
                <h3 style={{ marginTop: 0 }}>Informasi pembayaran</h3>

                <p>
                  <strong>Metode:</strong> {selectedMethod.display_name}
                </p>

                {selectedMethod.bank_name && (
                  <p>
                    <strong>Bank:</strong> {selectedMethod.bank_name}
                  </p>
                )}

                {selectedMethod.account_number && (
                  <p>
                    <strong>Nomor tujuan:</strong>{" "}
                    {selectedMethod.account_number}
                  </p>
                )}

                {selectedMethod.account_name && (
                  <p>
                    <strong>Atas nama:</strong> {selectedMethod.account_name}
                  </p>
                )}

                {selectedMethod.method_type === "QRIS" && (
                  <div
                    style={{
                      padding: 14,
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderRadius: 10,
                      textAlign: "center",
                    }}
                  >
                    <p style={{ marginTop: 0, fontWeight: 700 }}>
                      Pindai kode QRIS untuk membayar
                    </p>
                    {selectedMethod.qris_image_url ? (
                      <img
                        src={selectedMethod.qris_image_url}
                        alt={`Kode QRIS ${selectedMethod.display_name}`}
                        style={{
                          width: "100%",
                          maxWidth: 300,
                          height: "auto",
                          objectFit: "contain",
                          borderRadius: 8,
                          background: "#fff",
                        }}
                      />
                    ) : (
                      <p style={{ color: "#b45309" }}>
                        Gambar QRIS belum tersedia atau tidak dapat dimuat.
                        Silakan hubungi Staff VANTA.
                      </p>
                    )}
                  </div>
                )}

                {selectedMethod.instructions && (
                  <p>{selectedMethod.instructions}</p>
                )}
              </div>
            )}

            <div style={{ marginTop: 20 }}>
              <h3>Upload bukti transfer</h3>

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) =>
                  setProofFile(event.target.files?.[0] ?? null)
                }
              />

              <p style={{ color: "#64748b", fontSize: 12 }}>
                Format JPG, PNG, WEBP. Maksimal 5 MB.
              </p>

              {proofFile && (
                <p style={{ fontSize: 13 }}>File dipilih: {proofFile.name}</p>
              )}
            </div>

            {paymentMessage && (
              <div
                role="status"
                style={{
                  padding: 12,
                  borderRadius: 8,
                  marginTop: 14,
                  background: paymentMessage.includes("berhasil")
                    ? "#ecfdf5"
                    : "#fff7ed",
                  color: paymentMessage.includes("berhasil")
                    ? "#166534"
                    : "#9a3412",
                }}
              >
                {paymentMessage}
              </div>
            )}

            <button
              type="button"
              onClick={() => void submitPaymentProof()}
              disabled={
                paymentLoading ||
                !selectedMethod ||
                !proofFile ||
                methodsLoading
              }
              style={{
                width: "100%",
                marginTop: 18,
                padding: 14,
                border: 0,
                borderRadius: 9,
                background: "#0f766e",
                color: "#fff",
                fontWeight: 700,
                cursor: "pointer",
                opacity:
                  paymentLoading ||
                  !selectedMethod ||
                  !proofFile ||
                  methodsLoading
                    ? 0.6
                    : 1,
              }}
            >
              {paymentLoading ? "Mengirim bukti..." : "Kirim Bukti Pembayaran"}
            </button>
          </section>
        </div>
      )}
    </main>
  );
}

type NotificationRow = {
  id: string;
  user_id: string;
  ticket_id: string | null;
  ticket_code: string | null;
  title: string;
  description: string | null;
  category: string | null;
  created_at: string;
};

type FilterType = "Semua" | "Pesanan" | "Pembayaran" | "Lainnya";

function notificationType(item: NotificationRow): Exclude<FilterType, "Semua"> {
  const category = (item.category ?? "").toLowerCase();
  const title = item.title.toLowerCase();

  if (category.includes("pembayaran") || title.includes("pembayaran")) {
    return "Pembayaran";
  }
  if (
    category.includes("pesanan") ||
    category.includes("order") ||
    title.includes("pesanan") ||
    title.includes("tiket") ||
    title.includes("laundry")
  ) {
    return "Pesanan";
  }
  return "Lainnya";
}

function formatNotificationDate(value: string) {
  return new Date(value).toLocaleString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function CustomerNotifications({ userId }: { userId: string }) {
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [filter, setFilter] = useState<FilterType>("Semua");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingNotificationId, setDeletingNotificationId] = useState<
    string | null
  >(null);
  const [deletingAllNotifications, setDeletingAllNotifications] =
    useState(false);

  const loadNotifications = useCallback(async () => {
    if (!supabase || !userId) {
      setError("ID pelanggan tidak tersedia.");
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user || user.id !== userId) {
        throw new Error("Sesi pelanggan tidak valid. Silakan login kembali.");
      }

      const { data, error: queryError } = await supabase
        .from("notifications")
        .select(
          "id,user_id,ticket_id,ticket_code,title,description,category,created_at",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(100);

      if (queryError) throw queryError;
      setItems((data ?? []) as NotificationRow[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Notifikasi gagal dimuat.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!supabase || !userId) return;

    const channel = supabase
      .channel(`customer-notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        () => void loadNotifications(),
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [userId, loadNotifications]);

  const deleteNotification = async (item: NotificationRow) => {
    if (!supabase || deletingNotificationId || deletingAllNotifications) return;
    const confirmed = window.confirm(
      `Hapus notifikasi "${item.title}" dari akun Anda? Tindakan ini tidak dapat dibatalkan.`,
    );
    if (!confirmed) return;

    setDeletingNotificationId(item.id);
    setError("");
    try {
      const { error: deleteError } = await supabase
        .from("notifications")
        .delete()
        .eq("id", item.id)
        .eq("user_id", userId);
      if (deleteError) throw deleteError;
      setItems((current) =>
        current.filter((notification) => notification.id !== item.id),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Notifikasi gagal dihapus.",
      );
    } finally {
      setDeletingNotificationId(null);
    }
  };

  const deleteAllNotifications = async () => {
    if (
      !supabase ||
      items.length === 0 ||
      deletingNotificationId ||
      deletingAllNotifications
    )
      return;
    const confirmed = window.confirm(
      `Hapus semua ${items.length} notifikasi dari akun Anda? Tindakan ini tidak dapat dibatalkan.`,
    );
    if (!confirmed) return;

    setDeletingAllNotifications(true);
    setError("");
    try {
      const { error: deleteError } = await supabase
        .from("notifications")
        .delete()
        .eq("user_id", userId);
      if (deleteError) throw deleteError;
      setItems([]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Semua notifikasi gagal dihapus.",
      );
    } finally {
      setDeletingAllNotifications(false);
    }
  };

  const visibleItems = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return items.filter((item) => {
      const matchesFilter =
        filter === "Semua" || notificationType(item) === filter;
      const searchable = [
        item.title,
        item.description ?? "",
        item.ticket_code ?? "",
        item.category ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return matchesFilter && searchable.includes(keyword);
    });
  }, [items, filter, search]);

  const counts = useMemo(
    () => ({
      all: items.length,
      orders: items.filter((item) => notificationType(item) === "Pesanan")
        .length,
      payments: items.filter((item) => notificationType(item) === "Pembayaran")
        .length,
      others: items.filter((item) => notificationType(item) === "Lainnya")
        .length,
    }),
    [items],
  );

  return (
    <section className="customer-notifications">
      <div className="notification-summary-grid">
        <article className="notification-summary-card">
          <span className="notification-summary-icon">▤</span>
          <div>
            <small>Total Notifikasi</small>
            <strong>{counts.all}</strong>
            <span>Seluruh informasi</span>
          </div>
        </article>
        <article className="notification-summary-card">
          <span className="notification-summary-icon order">⌑</span>
          <div>
            <small>Pesanan</small>
            <strong>{counts.orders}</strong>
            <span>Informasi pesanan</span>
          </div>
        </article>
        <article className="notification-summary-card">
          <span className="notification-summary-icon payment">Rp</span>
          <div>
            <small>Pembayaran</small>
            <strong>{counts.payments}</strong>
            <span>Informasi pembayaran</span>
          </div>
        </article>
      </div>

      <section className="notification-panel">
        <div className="notification-panel-heading">
          <div>
            <h2>Informasi Terbaru</h2>
            <p>Notifikasi yang dikirim ke akun pelanggan Anda.</p>
          </div>
          <div className="notification-heading-actions">
            <button
              type="button"
              className="notification-delete-all"
              onClick={() => void deleteAllNotifications()}
              disabled={
                loading ||
                items.length === 0 ||
                deletingAllNotifications ||
                deletingNotificationId !== null
              }
            >
              {deletingAllNotifications ? "Menghapus..." : "Hapus semua"}
            </button>
            <button
              type="button"
              className="notification-refresh"
              onClick={() => void loadNotifications()}
              disabled={
                loading ||
                deletingAllNotifications ||
                deletingNotificationId !== null
              }
            >
              {loading ? "Memuat..." : "↻ Muat ulang"}
            </button>
          </div>
        </div>

        <div className="notification-tools">
          <div
            className="notification-filters"
            role="group"
            aria-label="Filter notifikasi"
          >
            {(
              ["Semua", "Pesanan", "Pembayaran", "Lainnya"] as FilterType[]
            ).map((item) => (
              <button
                key={item}
                type="button"
                className={filter === item ? "selected" : ""}
                onClick={() => setFilter(item)}
                aria-pressed={filter === item}
              >
                {item}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari notifikasi..."
            aria-label="Cari notifikasi"
          />
        </div>

        {loading ? (
          <div className="notification-empty">
            <strong>Memuat notifikasi...</strong>
            <p>Mohon tunggu sebentar.</p>
          </div>
        ) : error ? (
          <div className="notification-empty notification-error" role="alert">
            <strong>Notifikasi tidak dapat dimuat</strong>
            <p>{error}</p>
            <button type="button" onClick={() => void loadNotifications()}>
              Coba kembali
            </button>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="notification-empty">
            <span className="notification-empty-icon">♧</span>
            <strong>
              {items.length === 0
                ? "Belum ada notifikasi"
                : "Notifikasi tidak ditemukan"}
            </strong>
            <p>
              {items.length === 0
                ? "Informasi pesanan dan pembayaran akan muncul di sini."
                : "Coba ubah kata pencarian atau filter."}
            </p>
          </div>
        ) : (
          <div className="notification-list">
            {visibleItems.map((item) => {
              const type = notificationType(item);
              return (
                <article className="notification-item" key={item.id}>
                  <span
                    className={`notification-item-icon ${type.toLowerCase()}`}
                  >
                    {type === "Pembayaran"
                      ? "Rp"
                      : type === "Pesanan"
                        ? "▤"
                        : "♧"}
                  </span>
                  <div className="notification-item-content">
                    <div className="notification-item-topline">
                      <span
                        className={`notification-category ${type.toLowerCase()}`}
                      >
                        {type}
                      </span>
                      <time dateTime={item.created_at}>
                        {formatNotificationDate(item.created_at)}
                      </time>
                    </div>
                    <h3>{item.title}</h3>
                    {item.description && <p>{item.description}</p>}
                    {item.ticket_code && (
                      <small>Kode tiket: {item.ticket_code}</small>
                    )}
                    <button
                      type="button"
                      className="notification-delete-one"
                      onClick={() => void deleteNotification(item)}
                      disabled={
                        deletingAllNotifications ||
                        deletingNotificationId !== null
                      }
                    >
                      {deletingNotificationId === item.id
                        ? "Menghapus..."
                        : "Hapus notifikasi"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <p className="notification-footnote">
          Menampilkan maksimal 100 notifikasi terbaru.
        </p>
      </section>

      <style jsx>{`
        .customer-notifications {
          display: grid;
          gap: 18px;
          width: 100%;
          color: var(--account-text, #26343b);
        }
        .notification-summary-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
        }
        .notification-summary-card {
          display: flex;
          align-items: center;
          gap: 13px;
          min-width: 0;
          padding: 18px;
          background: var(--account-card, #fff);
          border: 1px solid var(--account-border, #e4e9ec);
          border-radius: 13px;
          box-shadow: 0 4px 14px rgba(22, 42, 52, 0.035);
        }
        .notification-summary-icon {
          display: grid;
          place-items: center;
          width: 42px;
          height: 42px;
          flex: 0 0 42px;
          border-radius: 11px;
          background: #eaf3f6;
          color: #286d80;
          font-weight: 800;
        }
        .notification-summary-icon.order {
          background: #fff5e8;
          color: #a96c20;
        }
        .notification-summary-icon.payment {
          background: #eaf6f0;
          color: #328363;
          font-size: 12px;
        }
        .notification-summary-card div {
          display: grid;
          gap: 3px;
        }
        .notification-summary-card small,
        .notification-summary-card span:not(.notification-summary-icon) {
          color: var(--account-muted, #849098);
          font-size: 11px;
        }
        .notification-summary-card strong {
          font-size: 24px;
          line-height: 1.15;
        }
        .notification-panel {
          padding: 22px;
          background: var(--account-card, #fff);
          border: 1px solid var(--account-border, #e4e9ec);
          border-radius: 14px;
          box-shadow: 0 5px 18px rgba(22, 42, 52, 0.035);
        }
        .notification-panel-heading {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 14px;
        }
        .notification-panel-heading h2 {
          margin: 0;
          font-size: 18px;
        }
        .notification-panel-heading p {
          margin: 6px 0 0;
          color: var(--account-muted, #849098);
          font-size: 12px;
        }
        .notification-heading-actions {
          display: flex;
          flex-wrap: wrap;
          justify-content: flex-end;
          gap: 8px;
        }
        .notification-refresh,
        .notification-delete-all,
        .notification-empty button {
          border: 1px solid var(--account-border, #dce4e8);
          border-radius: 8px;
          padding: 9px 12px;
          background: var(--account-card, #fff);
          color: var(--account-text, #26343b);
          font: inherit;
          font-size: 12px;
          font-weight: 650;
          cursor: pointer;
        }
        .notification-delete-all {
          border-color: #e6bcbc;
          color: #a33d3d;
        }
        .notification-delete-one {
          margin-top: 10px;
          border: 1px solid #e6bcbc;
          border-radius: 7px;
          padding: 6px 9px;
          background: transparent;
          color: #a33d3d;
          font: inherit;
          font-size: 11px;
          font-weight: 650;
          cursor: pointer;
        }
        .notification-refresh:disabled,
        .notification-delete-all:disabled,
        .notification-delete-one:disabled {
          opacity: 0.55;
          cursor: wait;
        }
        .notification-tools {
          display: grid;
          gap: 12px;
          margin: 20px 0;
        }
        .notification-filters {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }
        .notification-filters button {
          border: 1px solid var(--account-border, #e1e7ea);
          border-radius: 20px;
          padding: 8px 13px;
          background: var(--account-card, #fff);
          color: var(--account-muted, #687982);
          font: inherit;
          font-size: 11px;
          cursor: pointer;
        }
        .notification-filters button.selected {
          border-color: #2c7888;
          background: #2c7888;
          color: white;
        }
        .notification-tools input {
          width: 100%;
          max-width: 440px;
          box-sizing: border-box;
          border: 1px solid var(--account-border, #dce4e8);
          border-radius: 9px;
          padding: 11px 13px;
          background: var(--account-card, #fff);
          color: var(--account-text, #26343b);
          font: inherit;
          font-size: 12px;
          outline: none;
        }
        .notification-tools input:focus {
          border-color: #39899a;
          box-shadow: 0 0 0 3px rgba(57, 137, 154, 0.1);
        }
        .notification-list {
          display: grid;
          gap: 10px;
        }
        .notification-item {
          display: flex;
          gap: 13px;
          padding: 15px;
          border: 1px solid var(--account-border, #e7ecef);
          border-radius: 11px;
          background: var(--account-card, #fff);
        }
        .notification-item-icon {
          display: grid;
          place-items: center;
          width: 39px;
          height: 39px;
          flex: 0 0 39px;
          border-radius: 10px;
          background: #edf4f7;
          color: #286d80;
          font-size: 13px;
          font-weight: 800;
        }
        .notification-item-icon.pembayaran {
          background: #eaf6f0;
          color: #328363;
        }
        .notification-item-icon.pesanan {
          background: #fff5e8;
          color: #a96c20;
        }
        .notification-item-content {
          flex: 1;
          min-width: 0;
        }
        .notification-item-topline {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
        }
        .notification-category {
          border-radius: 20px;
          padding: 4px 8px;
          background: #edf4f7;
          color: #286d80;
          font-size: 10px;
          font-weight: 700;
        }
        .notification-category.pembayaran {
          background: #eaf6f0;
          color: #328363;
        }
        .notification-category.pesanan {
          background: #fff5e8;
          color: #a96c20;
        }
        .notification-item time,
        .notification-item small {
          color: var(--account-muted, #87939a);
          font-size: 10px;
        }
        .notification-item h3 {
          margin: 8px 0 4px;
          font-size: 13px;
        }
        .notification-item p {
          margin: 0 0 6px;
          color: var(--account-muted, #6f7d84);
          font-size: 12px;
          line-height: 1.6;
        }
        .notification-empty {
          display: grid;
          justify-items: center;
          gap: 8px;
          padding: 42px 16px;
          border: 1px dashed var(--account-border, #dce4e8);
          border-radius: 11px;
          text-align: center;
        }
        .notification-empty-icon {
          color: #8ba3ad;
          font-size: 28px;
        }
        .notification-empty strong {
          font-size: 13px;
        }
        .notification-empty p {
          margin: 0;
          color: var(--account-muted, #87939a);
          font-size: 12px;
        }
        .notification-error {
          border-color: #f0caca;
          background: #fffafa;
        }
        .notification-error strong {
          color: #a83b3b;
        }
        .notification-footnote {
          margin: 14px 0 0;
          color: var(--account-muted, #87939a);
          font-size: 10px;
        }
        @media (max-width: 760px) {
          .notification-summary-grid {
            grid-template-columns: 1fr;
          }
          .notification-panel {
            padding: 16px;
          }
          .notification-panel-heading {
            align-items: flex-start;
            flex-direction: column;
          }
          .notification-heading-actions {
            justify-content: flex-start;
          }
          .notification-item-topline {
            align-items: flex-start;
            flex-direction: column;
            gap: 6px;
          }
        }
      `}</style>
    </section>
  );
}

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

function CustomerSettingsPanel() {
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
      <div className="account-settings-layout customer-settings-embedded">
        <div className="account-settings-loading">
          Memuat pengaturan akun...
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="account-settings-layout customer-settings-embedded">
        <div className="account-settings-loading">
          <p>{errorMessage || "Informasi akun tidak tersedia."}</p>
        </div>
      </div>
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
    <div className="account-settings-layout customer-settings-embedded">
      <div className="account-settings-heading">
        <span className="account-eyebrow">PENGATURAN PELANGGAN</span>
        <h1>Pengaturan Akun</h1>
        <p>Kelola informasi pribadi dan keamanan akun VANTA Anda.</p>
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
            <p>Email baru memerlukan konfirmasi sebelum menjadi email akun.</p>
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
    </div>
  );
}

type OrderService = {
  service_code: string;
  service_name: string;
  price_per_kg: number | null;
};

type OrderItem = {
  item_code: string;
  item_name: string;
  variant: string | null;
  price: number;
};

function CustomerOrderForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: () => void;
}) {
  const [services, setServices] = useState<OrderService[]>([]);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [service, setService] = useState("");
  const [weight, setWeight] = useState("");
  const [phone, setPhone] = useState("");
  const [pickupMethod, setPickupMethod] = useState("self_dropoff");
  const [returnMethod, setReturnMethod] = useState("self_pickup");
  const [pickupAddress, setPickupAddress] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryTime, setDeliveryTime] = useState("");
  const [fees, setFees] = useState({ pickup_fee: 0, delivery_fee: 0 });
  const [note, setNote] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let alive = true;

    async function load() {
      if (!supabase) {
        setError("Supabase belum dikonfigurasi.");
        setLoading(false);
        return;
      }

      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!auth.user) {
          setError("Sesi login tidak ditemukan. Silakan login kembali.");
          setLoading(false);
          return;
        }

        const metadata = auth.user.user_metadata ?? {};
        if (typeof metadata.phone === "string") setPhone(metadata.phone);
        else if (auth.user.phone) setPhone(auth.user.phone);

        const [serviceResult, itemResult, pricingResult] = await Promise.all([
          supabase
            .from("service_catalog")
            .select("service_code,service_name,price_per_kg")
            .eq("active", true)
            .order("service_name"),
          supabase
            .from("item_catalog")
            .select("item_code,item_name,variant,price")
            .eq("active", true)
            .order("item_name"),
          supabase
            .from("operational_pricing")
            .select("pickup_fee,delivery_fee")
            .eq("singleton", true)
            .single(),
        ]);

        if (!alive) return;

        if (serviceResult.error || itemResult.error || pricingResult.error) {
          throw (
            serviceResult.error ??
            itemResult.error ??
            pricingResult.error ??
            new Error("Data pesanan tidak dapat dimuat.")
          );
        }

        setServices(serviceResult.data ?? []);
        setItems(itemResult.data ?? []);
        setService(serviceResult.data?.[0]?.service_code ?? "");
        setFees(pricingResult.data ?? { pickup_fee: 0, delivery_fee: 0 });
      } catch (loadError) {
        if (alive) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Data pesanan tidak dapat dimuat.",
          );
        }
      } finally {
        if (alive) setLoading(false);
      }
    }

    void load();
    return () => {
      alive = false;
    };
  }, []);

  const selectedService = services.find(
    (entry) => entry.service_code === service,
  );
  const subtotal =
    Number(weight || 0) * Number(selectedService?.price_per_kg ?? 0) +
    items.reduce(
      (sum, item) => sum + item.price * (quantities[item.item_code] ?? 0),
      0,
    );

  const logistics =
    (pickupMethod === "staff_pickup" ? Number(fees.pickup_fee) : 0) +
    (returnMethod === "staff_delivery" ? Number(fees.delivery_fee) : 0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!supabase) {
      setError("Supabase belum dikonfigurasi.");
      return;
    }

    if (!phone) {
      setError(
        "Nomor telepon belum tersedia. Lengkapi nomor telepon di Pengaturan Akun.",
      );
      return;
    }

    setBusy(true);

    try {
      const payload = items
        .filter((item) => (quantities[item.item_code] ?? 0) > 0)
        .map((item) => ({
          item_code: item.item_code,
          quantity: quantities[item.item_code],
        }));

      const { data, error: rpcError } = await supabase.rpc(
        "customer_create_laundry_request",
        {
          p_service_code: service,
          p_weight_kg: Number(weight),
          p_items: payload as Json,
          p_note: note.trim() || null,
          p_pickup_method: pickupMethod,
          p_return_method: returnMethod,
          p_pickup_address: pickupAddress.trim() || null,
          p_pickup_window_start: pickupTime
            ? new Date(pickupTime).toISOString()
            : null,
          p_delivery_address: deliveryAddress.trim() || null,
          p_delivery_window_start: deliveryTime
            ? new Date(deliveryTime).toISOString()
            : null,
        },
      );

      if (rpcError) throw rpcError;

      setSuccess(
        `Permintaan berhasil dikirim. Referensi ${String(data).slice(0, 8)}. Staff akan memeriksa cucian dan mengirim penawaran harga.`,
      );
      setWeight("");
      setNote("");
      setQuantities({});
      onCreated();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Permintaan gagal disimpan.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <section className="account-panel">
        <strong>Memuat formulir pesanan...</strong>
        <p>Menyiapkan layanan, item tambahan, dan biaya logistik.</p>
      </section>
    );
  }

  return (
    <section className="account-panel account-create-order">
      <div className="account-panel-heading">
        <div>
          <h2>Formulir Pesan Laundry</h2>
          <p>
            Kontak diambil dari profil. Staff memeriksa cucian dan mengirim
            harga final sebelum pembayaran tersedia.
          </p>
        </div>
      </div>

      {error && (
        <div className="account-empty" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="account-empty" role="status">
          {success}
        </div>
      )}

      <form className="account-order-form" onSubmit={submit}>
        <label>
          Layanan
          <select
            required
            value={service}
            onChange={(event) => setService(event.target.value)}
          >
            <option value="">Pilih layanan</option>
            {services.map((entry) => (
              <option key={entry.service_code} value={entry.service_code}>
                {entry.service_name} ·{" "}
                {formatRupiah(Number(entry.price_per_kg ?? 0))}/kg
              </option>
            ))}
          </select>
        </label>

        <label>
          Berat perkiraan (kg)
          <input
            required
            type="number"
            min="0.1"
            step="0.1"
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
          />
        </label>

        <p>
          Telepon dari profil: <strong>{phone || "Belum diatur"}</strong>
        </p>

        <fieldset>
          <legend>Penyerahan cucian</legend>
          <label>
            <input
              type="radio"
              name="customer-pickup"
              checked={pickupMethod === "staff_pickup"}
              onChange={() => setPickupMethod("staff_pickup")}
            />
            Dijemput Staff ({formatRupiah(Number(fees.pickup_fee))})
          </label>
          <label>
            <input
              type="radio"
              name="customer-pickup"
              checked={pickupMethod === "self_dropoff"}
              onChange={() => setPickupMethod("self_dropoff")}
            />
            Saya antar sendiri (gratis)
          </label>
          {pickupMethod === "staff_pickup" && (
            <>
              <label>
                Alamat jemput
                <input
                  required
                  value={pickupAddress}
                  onChange={(event) => setPickupAddress(event.target.value)}
                />
              </label>
              <label>
                Jadwal jemput
                <input
                  required
                  type="datetime-local"
                  value={pickupTime}
                  onChange={(event) => setPickupTime(event.target.value)}
                />
              </label>
            </>
          )}
        </fieldset>

        <fieldset>
          <legend>Pengembalian cucian</legend>
          <label>
            <input
              type="radio"
              name="customer-return"
              checked={returnMethod === "staff_delivery"}
              onChange={() => setReturnMethod("staff_delivery")}
            />
            Diantar Staff ({formatRupiah(Number(fees.delivery_fee))})
          </label>
          <label>
            <input
              type="radio"
              name="customer-return"
              checked={returnMethod === "self_pickup"}
              onChange={() => setReturnMethod("self_pickup")}
            />
            Saya ambil sendiri (gratis)
          </label>
          {returnMethod === "staff_delivery" && (
            <>
              <label>
                Alamat antar
                <input
                  required
                  value={deliveryAddress}
                  onChange={(event) => setDeliveryAddress(event.target.value)}
                />
              </label>
              <label>
                Jadwal antar
                <input
                  required
                  type="datetime-local"
                  value={deliveryTime}
                  onChange={(event) => setDeliveryTime(event.target.value)}
                />
              </label>
            </>
          )}
        </fieldset>

        <fieldset>
          <legend>Item tambahan</legend>
          {items.length === 0 ? (
            <p className="muted">Belum ada item tambahan yang tersedia.</p>
          ) : (
            items.map((item) => (
              <label className="account-order-item" key={item.item_code}>
                <span>
                  {item.item_name}
                  {item.variant ? ` · ${item.variant}` : ""} —{" "}
                  {formatRupiah(item.price)}
                </span>
                <input
                  aria-label={`Jumlah ${item.item_name}`}
                  type="number"
                  min="0"
                  step="1"
                  value={quantities[item.item_code] ?? 0}
                  onChange={(event) =>
                    setQuantities((current) => ({
                      ...current,
                      [item.item_code]: Math.max(0, Number(event.target.value)),
                    }))
                  }
                />
              </label>
            ))
          )}
        </fieldset>

        <label>
          Catatan untuk Staff
          <textarea
            maxLength={160}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>

        <div className="account-order-estimate">
          <span>Estimasi biaya</span>
          <strong>{formatRupiah(subtotal + logistics)}</strong>
          <small>
            Termasuk biaya logistik {formatRupiah(logistics)}. Nilai final
            menunggu pemeriksaan dan penawaran Staff.
          </small>
        </div>

        <div className="account-order-form-actions">
          <button type="button" className="secondary" onClick={onCancel}>
            Kembali ke Dashboard
          </button>
          <button
            type="submit"
            className="primary"
            disabled={busy || !service || Number(weight) <= 0 || !phone}
          >
            {busy ? "Mengirim permintaan..." : "Kirim permintaan pesanan"}
          </button>
        </div>
      </form>
    </section>
  );
}

function CustomerTicketTracker() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<{ stop: () => void } | null>(null);
  const handled = useRef(false);

  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [manual, setManual] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const stopCamera = useCallback(() => {
    controls.current?.stop();
    controls.current = null;
    setScanning(false);
    setStarting(false);
  }, []);

  const openTicket = useCallback(
    (rawCode: string) => {
      const match = rawCode.match(/VNT-[A-Z0-9]{5,10}/i);
      if (!match) {
        setError("QR Code tidak berisi kode tiket VANTA yang valid.");
        setMessage("");
        return;
      }
      handled.current = true;
      stopCamera();
      router.push(`/ticket/${encodeURIComponent(match[0].toUpperCase())}`);
    },
    [router, stopCamera],
  );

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
          openTicket(result.getText());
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

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    <section className="account-panel account-ticket-tracker">
      <div className="account-panel-heading">
        <div>
          <h2>Pemindai QR Code</h2>
          <p>
            Pindai QR Code pada tiket laundry untuk melihat informasi dan
            perkembangan cucian Anda.
          </p>
        </div>
        <span className={`account-scan-state${scanning ? " is-active" : ""}`}>
          <span />
          {starting ? "Mengaktifkan" : scanning ? "Aktif" : "Siap"}
        </span>
      </div>

      <div className="account-ticket-camera">
        <video ref={video} muted playsInline />
        {!scanning && (
          <div className="account-ticket-camera-placeholder">
            <span>⌗</span>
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
        <div className="account-ticket-scan-frame">
          {scanning && <div className="account-ticket-scan-line" />}
        </div>
      </div>

      {message && (
        <p className="account-ticket-message" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="account-ticket-error" role="alert">
          {error}
        </p>
      )}

      <div className="account-ticket-actions">
        {!scanning ? (
          <button
            type="button"
            className="primary"
            onClick={startCamera}
            disabled={starting}
          >
            {starting ? "Mengaktifkan..." : "⌗ Mulai Scan"}
          </button>
        ) : (
          <button type="button" className="secondary" onClick={stopCamera}>
            Hentikan Kamera
          </button>
        )}
      </div>

      <div className="account-ticket-divider">
        <span />
        ATAU MASUKKAN MANUAL
        <span />
      </div>

      <form onSubmit={handleManualSubmit} className="account-ticket-form">
        <label htmlFor="account-ticket-code">Kode tiket laundry</label>
        <div>
          <input
            id="account-ticket-code"
            type="text"
            value={manual}
            onChange={(event) => {
              setManual(event.target.value.toUpperCase());
              setError("");
            }}
            placeholder="Contoh: VNT-00125"
            maxLength={14}
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" className="primary">
            Cari Tiket →
          </button>
        </div>
        <small>
          Masukkan kode tiket yang tertera pada bukti transaksi laundry.
        </small>
      </form>

      <div className="account-ticket-help">
        <strong>Belum memiliki kode tiket?</strong>
        <p>
          Kode tiket diterbitkan setelah pembayaran pesanan berhasil
          dikonfirmasi.
        </p>
      </div>
    </section>
  );
}
