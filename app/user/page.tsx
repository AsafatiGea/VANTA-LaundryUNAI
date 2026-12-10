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
import FloatingChatWidget from "@/components/chat/FloatingChatWidget";
import NotificationBell from "@/components/NotificationBell";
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
  request_review_status: string | null;
  review_rejection_reason: string | null;
  rejection_acknowledged_at: string | null;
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
type OrderQuote = {
  ticket_id: string;
  status: string;
  version: number;
  amount: number;
  note: string | null;
};

type CustomerOrderRating = {
  rating: number;
  comment: string | null;
};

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
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [showAllOrders, setShowAllOrders] = useState(false);
  const [historySelectionMode, setHistorySelectionMode] = useState(false);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState<string[]>([]);
  const [deletingHistory, setDeletingHistory] = useState(false);
  const [chartStartDate, setChartStartDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 29);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  });
  const [chartEndDate, setChartEndDate] = useState(() => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  });
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [acknowledgingOrderId, setAcknowledgingOrderId] = useState<
    string | null
  >(null);
  const [orderRatings, setOrderRatings] = useState<
    Record<string, CustomerOrderRating>
  >({});
  const [reviewingOrderId, setReviewingOrderId] = useState<string | null>(null);
  const [draftRating, setDraftRating] = useState(5);
  const [draftReview, setDraftReview] = useState("");
  const [savingRating, setSavingRating] = useState(false);
  const [ratingError, setRatingError] = useState("");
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
  const [requestedTicketCode, setRequestedTicketCode] = useState("");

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
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("tab");
    const ticketCode = (params.get("ticket") ?? "").trim().toUpperCase();

    if (requestedTab === "create-order") {
      setActiveTab("create-order");
    } else if (requestedTab === "track-ticket") {
      setActiveTab("track-ticket");
      if (/^VNT-[A-Z0-9]{5,10}$/.test(ticketCode)) {
        setRequestedTicketCode(ticketCode);
      }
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

  async function loadOrders(userId: string) {
    if (!supabase) return;

    // Ambil seluruh halaman data, bukan hanya batas default Supabase (umumnya 1.000 baris).
    const pageSize = 1000;
    const rows: Order[] = [];
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await supabase
        .from("tickets")
        .select(
          "id,ticket_code,service_code,created_at,estimated_at,status,payment_status,total_amount,request_review_status,review_rejection_reason,rejection_acknowledged_at",
        )
        .eq("user_id", userId)
        .is("deleted_at", null)
        .is("customer_hidden_at", null)
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1);

      if (error) throw error;
      const page = (data ?? []) as Order[];
      rows.push(...page);
      if (page.length < pageSize) break;
    }
    setOrders(rows);
    if (rows.length === 0) {
      setOrderQuotes({});
      setOrderRatings({});
      return;
    }

    // Baca rating yang sudah ada agar pelanggan tidak diminta mengulas ulang.
    const { data: ratingRows, error: ratingError } = await supabase
      .from("customer_ratings")
      .select("ticket_id,rating,comment")
      .in(
        "ticket_id",
        rows.map((order) => order.id),
      )
      .eq("user_id", userId);

    if (ratingError) {
      console.error("Gagal memuat rating pesanan:", ratingError);
    } else {
      const ratingMap: Record<string, CustomerOrderRating> = {};
      (ratingRows ?? []).forEach((row) => {
        ratingMap[row.ticket_id] = {
          rating: Number(row.rating),
          comment: row.comment ?? null,
        };
      });
      setOrderRatings(ratingMap);
    }
    const latest: Record<string, OrderQuote> = {};
    for (let index = 0; index < rows.length; index += 500) {
      const ticketIds = rows.slice(index, index + 500).map((order) => order.id);
      const { data: quoteRows, error: quoteError } = await supabase
        .from("order_quotes")
        .select("ticket_id,status,version,amount,note")
        .in("ticket_id", ticketIds)
        .order("version", { ascending: false });
      if (quoteError) throw quoteError;
      (quoteRows ?? []).forEach((quote) => {
        if (!latest[quote.ticket_id]) latest[quote.ticket_id] = quote;
      });
    }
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

  // Semua pesanan tetap terlihat; pesanan ditolak ditandai dan rincian dapat dibuka.
  const visibleOrders = orders;

  const filteredOrders = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return visibleOrders.filter((order) => {
      const matchesFilter =
        activeFilter === "Semua" || order.status === activeFilter;

      const code = (order.ticket_code ?? "").toLowerCase();
      const service = serviceName(order.service_code).toLowerCase();

      return (
        matchesFilter && (code.includes(keyword) || service.includes(keyword))
      );
    });
  }, [visibleOrders, activeFilter, search]);

  // Semua angka statistik mengikuti rentang tanggal analisis yang dipilih.
  // Perbandingan YYYY-MM-DD menghindari pergeseran tanggal akibat UTC.
  const chartRangeOrders = useMemo(() => {
    if (!chartStartDate || !chartEndDate || chartStartDate > chartEndDate) {
      return [];
    }

    return visibleOrders.filter((order) => {
      const created = new Date(order.created_at);
      if (Number.isNaN(created.getTime())) return false;
      const localOrderDate = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, "0")}-${String(created.getDate()).padStart(2, "0")}`;
      return localOrderDate >= chartStartDate && localOrderDate <= chartEndDate;
    });
  }, [visibleOrders, chartStartDate, chartEndDate]);

  const totalOrders = chartRangeOrders.length;
  const rejectedOrders = chartRangeOrders.filter(
    (order) => order.request_review_status === "rejected",
  ).length;
  const acceptedOrders = chartRangeOrders.filter(
    (order) => order.request_review_status === "approved",
  ).length;
  const completedOrders = chartRangeOrders.filter(
    (order) => order.status === "Selesai" || order.status === "Diambil",
  ).length;

  const chartData = useMemo(() => {
    // Rentang tanggal inklusif: seluruh pesanan dalam rentang dihitung,
    // termasuk permintaan yang ditolak Staff.
    const start = new Date(`${chartStartDate}T00:00:00`);
    const end = new Date(`${chartEndDate}T00:00:00`);
    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      start > end
    ) {
      return [];
    }

    const dayCount =
      Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
    const buckets = Array.from({ length: dayCount }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return { start: date, total: 0, accepted: 0, rejected: 0, completed: 0 };
    });

    for (const order of chartRangeOrders) {
      const created = new Date(order.created_at);
      if (Number.isNaN(created.getTime())) continue;
      const orderDay = new Date(
        created.getFullYear(),
        created.getMonth(),
        created.getDate(),
      );
      const index = Math.floor(
        (orderDay.getTime() - start.getTime()) / 86400000,
      );
      if (index < 0 || index >= buckets.length) continue;

      const bucket = buckets[index];
      bucket.total += 1;
      if (order.request_review_status === "approved") bucket.accepted += 1;
      if (order.request_review_status === "rejected") bucket.rejected += 1;
      if (order.status === "Selesai" || order.status === "Diambil")
        bucket.completed += 1;
    }

    return buckets.map((bucket) => ({
      ...bucket,
      label: bucket.start.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
      }),
    }));
  }, [chartRangeOrders, chartStartDate, chartEndDate]);

  const chartMax = Math.max(1, ...chartData.map((item) => item.total));
  const chartWidth = Math.max(720, chartData.length * 24);
  const chartHeight = 190;
  const chartSlot = chartWidth / Math.max(1, chartData.length);

  const totalSpending = visibleOrders
    .filter((order) => order.payment_status === "Lunas")
    .reduce((total, order) => total + Number(order.total_amount ?? 0), 0);

  function latestProof(ticketId: string) {
    return proofs.find((proof) => proof.ticket_id === ticketId);
  }

  async function submitOrderRating(ticketId: string) {
    if (!supabase || savingRating) return;
    if (draftRating < 1 || draftRating > 5) {
      setRatingError("Pilih rating antara 1 sampai 5 bintang.");
      return;
    }
    if (draftReview.trim().length > 1000) {
      setRatingError("Komentar maksimal 1000 karakter.");
      return;
    }

    setSavingRating(true);
    setRatingError("");
    try {
      const { error } = await supabase.rpc("customer_rate_order", {
        p_ticket_id: ticketId,
        p_rating: draftRating,
        p_comment: draftReview.trim() || null,
      });
      if (error) throw error;

      setOrderRatings((current) => ({
        ...current,
        [ticketId]: {
          rating: draftRating,
          comment: draftReview.trim() || null,
        },
      }));
      setReviewingOrderId(null);
      setDraftReview("");
      setDraftRating(5);
    } catch (error) {
      setRatingError(
        error instanceof Error ? error.message : "Ulasan gagal disimpan.",
      );
    } finally {
      setSavingRating(false);
    }
  }

  function toggleHistorySelection(ticketId: string, checked: boolean) {
    setSelectedHistoryIds((current) =>
      checked
        ? [...new Set([...current, ticketId])]
        : current.filter((id) => id !== ticketId),
    );
  }

  async function hideCustomerHistory(ticketIds: string[]) {
    if (!supabase || deletingHistory) return;
    const uniqueIds = [...new Set(ticketIds)].filter((id) =>
      orders.some((order) => order.id === id),
    );
    if (uniqueIds.length === 0) {
      setErrorMessage("Pilih minimal satu riwayat pesanan.");
      return;
    }

    const isAll = uniqueIds.length === orders.length;
    const confirmed = window.confirm(
      isAll
        ? `Sembunyikan seluruh ${uniqueIds.length} riwayat pesanan dari akun Anda? Data transaksi tetap tersimpan dan tetap dapat dilihat Staff.`
        : `Sembunyikan ${uniqueIds.length} riwayat pesanan terpilih dari akun Anda? Data transaksi tetap tersimpan dan tetap dapat dilihat Staff.`,
    );
    if (!confirmed) return;

    setDeletingHistory(true);
    setErrorMessage("");
    const hiddenTicketIds: string[] = [];
    try {
      for (const ticketId of uniqueIds) {
        const { error } = await supabase.rpc(
          "customer_hide_ticket_from_history",
          { p_ticket_id: ticketId },
        );
        if (error) throw error;
        hiddenTicketIds.push(ticketId);
      }

      setOrders((current) =>
        current.filter((order) => !hiddenTicketIds.includes(order.id)),
      );
      setSelectedHistoryIds([]);
      setHistorySelectionMode(false);
      setShowAllOrders(false);
    } catch (error) {
      if (hiddenTicketIds.length > 0) {
        setOrders((current) =>
          current.filter((order) => !hiddenTicketIds.includes(order.id)),
        );
      }
      console.error("Gagal menyembunyikan riwayat pesanan:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Riwayat pesanan gagal disembunyikan. Silakan coba lagi.",
      );
    } finally {
      setDeletingHistory(false);
    }
  }

  async function acknowledgeRejectedRequest(order: Order) {
    if (!supabase || acknowledgingOrderId) return;
    if (order.request_review_status !== "rejected") return;
    if (order.rejection_acknowledged_at) return;

    const confirmed = window.confirm(
      "Konfirmasi bahwa Anda memahami penolakan ini? Permintaan akan ditutup dari daftar aktif Staff. Jika masih ingin menggunakan layanan, silakan buat pesanan baru.",
    );
    if (!confirmed) return;

    setAcknowledgingOrderId(order.id);
    setErrorMessage("");
    try {
      const { error } = await supabase.rpc("customer_acknowledge_rejection", {
        p_ticket_id: order.id,
      });
      if (error) throw error;

      const acknowledgedAt = new Date().toISOString();
      setOrders((current) =>
        current.map((item) =>
          item.id === order.id
            ? { ...item, rejection_acknowledged_at: acknowledgedAt }
            : item,
        ),
      );
    } catch (error) {
      console.error("Gagal mengonfirmasi penolakan:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Konfirmasi penolakan gagal. Silakan coba lagi.",
      );
    } finally {
      setAcknowledgingOrderId(null);
    }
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
      <FloatingChatWidget />
      <header className="account-header">
        <div className="account-brand">
          <button
            type="button"
            className="account-brand-avatar-button"
            onClick={() => {
              setActiveTab("settings");
              setMobileMenuOpen(false);
            }}
            aria-label="Buka pengaturan profil"
            title="Ubah foto dan profil"
          >
            <Avatar customer={customer} className="account-brand-avatar" />
          </button>
          <Link href="/user" className="account-brand-copy">
            <strong>{customer?.name?.trim() || "Pelanggan VANTA"}</strong>
            <small>PROFIL PELANGGAN</small>
          </Link>
        </div>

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
          <NotificationBell
            role="customer"
            onNavigate={(target) => setActiveTab(target as "notifications")}
          />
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
            <>
              <div className="account-stats account-stats-four">
                <div className="account-stat-card">
                  <div className="account-stat-icon teal">▤</div>
                  <span>Total Pesanan</span>
                  <strong>{totalOrders}</strong>
                  <small>Seluruh transaksi tercatat</small>
                </div>
                <div className="account-stat-card">
                  <div className="account-stat-icon red">×</div>
                  <span>Ditolak</span>
                  <strong>{rejectedOrders}</strong>
                  <small>Permintaan ditolak Staff</small>
                </div>
                <div className="account-stat-card">
                  <div className="account-stat-icon blue">✓</div>
                  <span>Diterima</span>
                  <strong>{acceptedOrders}</strong>
                  <small>Disetujui Staff</small>
                </div>
                <div className="account-stat-card">
                  <div className="account-stat-icon green">✓</div>
                  <span>Selesai</span>
                  <strong>{completedOrders}</strong>
                  <small>Selesai atau sudah diambil</small>
                </div>
              </div>

              <section className="account-panel account-analytics-panel">
                <div className="account-panel-heading">
                  <div>
                    <h2>Analisis Pesanan</h2>
                    <p>
                      Jumlah di kartu dan legenda mengikuti tanggal awal–akhir
                      yang dipilih.
                    </p>
                  </div>
                  <div className="account-chart-date-range">
                    <label>
                      <span>Dari tanggal</span>
                      <input
                        type="date"
                        aria-label="Tanggal mulai analisis"
                        value={chartStartDate}
                        max={chartEndDate}
                        onChange={(event) =>
                          setChartStartDate(event.target.value)
                        }
                      />
                    </label>
                    <label>
                      <span>Sampai tanggal</span>
                      <input
                        type="date"
                        aria-label="Tanggal akhir analisis"
                        value={chartEndDate}
                        min={chartStartDate}
                        onChange={(event) =>
                          setChartEndDate(event.target.value)
                        }
                      />
                    </label>
                  </div>
                </div>
                <div className="account-chart-legend">
                  <span>
                    <i className="total" />
                    Total: <strong>{totalOrders}</strong>
                  </span>
                  <span>
                    <i className="accepted" />
                    Diterima: <strong>{acceptedOrders}</strong>
                  </span>
                  <span>
                    <i className="rejected" />
                    Ditolak: <strong>{rejectedOrders}</strong>
                  </span>
                  <span>
                    <i className="completed" />
                    Selesai: <strong>{completedOrders}</strong>
                  </span>
                </div>
                <div className="account-chart-scroll">
                  <svg
                    viewBox={`0 0 ${chartWidth} ${chartHeight + 28}`}
                    role="img"
                    aria-label="Grafik jumlah pesanan berdasarkan rentang waktu"
                    className="account-orders-chart"
                  >
                    {[0, 1, 2, 3].map((line) => {
                      const y = 8 + ((chartHeight - 24) * line) / 3;
                      return (
                        <g key={line}>
                          <line
                            x1="28"
                            y1={y}
                            x2={chartWidth - 4}
                            y2={y}
                            stroke="currentColor"
                            opacity="0.12"
                            strokeDasharray="3 4"
                          />
                          <text
                            x="20"
                            y={y + 4}
                            textAnchor="end"
                            fontSize="10"
                            fill="currentColor"
                            opacity="0.6"
                          >
                            {Math.ceil((chartMax * (3 - line)) / 3)}
                          </text>
                        </g>
                      );
                    })}
                    {chartData.map((item, index) => {
                      const groupX =
                        32 + index * ((chartWidth - 42) / chartData.length);
                      const barWidth = Math.max(
                        2,
                        Math.min(8, chartSlot * 0.13),
                      );
                      const values = [
                        item.total,
                        item.accepted,
                        item.rejected,
                        item.completed,
                      ];
                      const classes = [
                        "#3283b8",
                        "#16a36a",
                        "#d65b5b",
                        "#8b73c7",
                      ];
                      return (
                        <g key={`${item.label}-${index}`}>
                          {values.map((value, seriesIndex) => {
                            const height =
                              (value / chartMax) * (chartHeight - 30);
                            const x = groupX + seriesIndex * (barWidth + 1);
                            return (
                              <rect
                                key={seriesIndex}
                                x={x}
                                y={chartHeight - height}
                                width={barWidth}
                                height={Math.max(value ? 2 : 0, height)}
                                rx="2"
                                fill={classes[seriesIndex]}
                                opacity="0.9"
                              >
                                <title>
                                  {item.label}: {value}
                                </title>
                              </rect>
                            );
                          })}
                          {(chartData.length <= 31 ||
                            index % Math.ceil(chartData.length / 31) === 0) && (
                            <text
                              x={groupX + chartSlot / 2 - 5}
                              y={chartHeight + 16}
                              textAnchor="middle"
                              fontSize="9"
                              fill="currentColor"
                              opacity="0.65"
                            >
                              {item.label}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>
                <p className="account-chart-note">
                  Menampilkan {totalOrders} pesanan yang dibuat dari{" "}
                  {new Date(`${chartStartDate}T00:00:00`).toLocaleDateString(
                    "id-ID",
                  )}{" "}
                  sampai{" "}
                  {new Date(`${chartEndDate}T00:00:00`).toLocaleDateString(
                    "id-ID",
                  )}
                  , termasuk permintaan yang ditolak. Angka Total, Diterima,
                  Ditolak, dan Selesai di atas grafik memakai rentang tanggal
                  yang sama.
                </p>
                {chartData.length === 0 && (
                  <p className="account-chart-note">
                    Rentang tanggal tidak valid. Pilih tanggal mulai yang sama
                    atau lebih awal dari tanggal akhir.
                  </p>
                )}
              </section>
            </>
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

              {orders.length > 0 && (
                <div className={"vanta-user-inline-1"}>
                  <div className={"vanta-user-inline-2"}>
                    <button
                      type="button"
                      className="account-show-more-button"
                      onClick={() => {
                        setHistorySelectionMode((current) => !current);
                        setSelectedHistoryIds([]);
                      }}
                      disabled={deletingHistory}
                    >
                      {historySelectionMode ? "Batal memilih" : "Pilih riwayat"}
                    </button>
                    {historySelectionMode && (
                      <label className={"vanta-user-inline-3"}>
                        <input
                          type="checkbox"
                          checked={
                            filteredOrders.length > 0 &&
                            filteredOrders.every((order) =>
                              selectedHistoryIds.includes(order.id),
                            )
                          }
                          onChange={(event) => {
                            const visibleIds = filteredOrders.map(
                              (order) => order.id,
                            );
                            setSelectedHistoryIds((current) =>
                              event.target.checked
                                ? [...new Set([...current, ...visibleIds])]
                                : current.filter(
                                    (id) => !visibleIds.includes(id),
                                  ),
                            );
                          }}
                        />
                        Pilih semua hasil filter
                      </label>
                    )}
                    {historySelectionMode && (
                      <small className={"vanta-user-inline-4"}>
                        {selectedHistoryIds.length} dipilih
                      </small>
                    )}
                  </div>
                  <div className={"vanta-user-inline-5"}>
                    {historySelectionMode && (
                      <button
                        type="button"
                        className={
                          "account-show-more-button" +
                          " " +
                          "vanta-user-inline-6"
                        }
                        onClick={() =>
                          void hideCustomerHistory(selectedHistoryIds)
                        }
                        disabled={
                          deletingHistory || selectedHistoryIds.length === 0
                        }
                      >
                        {deletingHistory
                          ? "Memproses..."
                          : `Hapus terpilih (${selectedHistoryIds.length})`}
                      </button>
                    )}
                    <button
                      type="button"
                      className={
                        "account-show-more-button" + " " + "vanta-user-inline-7"
                      }
                      onClick={() =>
                        void hideCustomerHistory(
                          orders.map((order) => order.id),
                        )
                      }
                      disabled={deletingHistory || orders.length === 0}
                    >
                      {deletingHistory
                        ? "Memproses..."
                        : "Hapus semua riwayat saya"}
                    </button>
                  </div>
                </div>
              )}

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

                <div className={"vanta-user-inline-8"}>
                  <button
                    type="button"
                    className={
                      "account-scan-button" + " " + "vanta-user-inline-9"
                    }
                    onClick={() => setFilterMenuOpen((open) => !open)}
                    aria-expanded={filterMenuOpen}
                    aria-haspopup="listbox"
                  >
                    <span>Filter: {activeFilter}</span>
                    <span aria-hidden="true">{filterMenuOpen ? "▲" : "▼"}</span>
                  </button>
                  {filterMenuOpen && (
                    <div
                      role="listbox"
                      aria-label="Filter status pesanan"
                      className={"vanta-user-inline-10"}
                    >
                      {FILTERS.map((filter) => (
                        <button
                          key={filter}
                          type="button"
                          role="option"
                          aria-selected={activeFilter === filter}
                          onClick={() => {
                            setActiveFilter(filter);
                            setFilterMenuOpen(false);
                          }}
                          className={
                            "vanta-user-inline-11" +
                            " " +
                            (activeFilter === filter
                              ? "vanta-user-inline-11-background-yes"
                              : "vanta-user-inline-11-background-no")
                          }
                        >
                          {filter}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="account-order-list">
                {filteredOrders.length > 0 ? (
                  (showAllOrders
                    ? filteredOrders
                    : filteredOrders.slice(0, 3)
                  ).map((order, index) => {
                    const proof = latestProof(order.id);

                    return (
                      <article
                        className="account-order account-order-compact"
                        key={order.id}
                      >
                        {historySelectionMode && (
                          <label className={"vanta-user-inline-12"}>
                            <input
                              type="checkbox"
                              aria-label={`Pilih tiket ${order.ticket_code ?? order.id}`}
                              checked={selectedHistoryIds.includes(order.id)}
                              onChange={(event) =>
                                toggleHistorySelection(
                                  order.id,
                                  event.target.checked,
                                )
                              }
                            />
                          </label>
                        )}
                        <div
                          className={
                            "account-order-icon" + " " + "vanta-user-inline-13"
                          }
                          aria-label={`Pesanan nomor ${filteredOrders.length - index}`}
                        >
                          {filteredOrders.length - index}
                        </div>

                        <div className="account-order-info">
                          <strong>
                            {order.ticket_code ?? "Tiket belum diterbitkan"}
                          </strong>

                          <span>{serviceName(order.service_code)}</span>
                          <small>Pesanan: {formatDate(order.created_at)}</small>
                          <small>
                            Estimasi selesai: {formatDate(order.estimated_at)}
                          </small>

                          {order.request_review_status === "pending_review" && (
                            <small className={"vanta-user-inline-14"}>
                              Permintaan sedang menunggu pemeriksaan Staff.
                            </small>
                          )}

                          {order.request_review_status === "approved" && (
                            <small className={"vanta-user-inline-15"}>
                              Cucian telah diperiksa dan disetujui Staff. Total
                              harga ditetapkan oleh sistem.
                            </small>
                          )}

                          {order.request_review_status === "rejected" && (
                            <small className={"vanta-user-inline-16"}>
                              Permintaan ditolak:{" "}
                              {order.review_rejection_reason ||
                                "Silakan hubungi Staff."}
                            </small>
                          )}
                        </div>

                        <div className="account-order-details">
                          <span className="account-order-label">
                            Total pembayaran
                          </span>

                          <strong>
                            {formatRupiah(Number(order.total_amount ?? 0))}
                          </strong>

                          <span className="account-payment">
                            Pembayaran:{" "}
                            {proof?.status === "pending"
                              ? "Menunggu Verifikasi"
                              : proof?.status === "rejected"
                                ? "Bukti Ditolak"
                                : order.payment_status}
                          </span>

                          {order.status === "Diambil" && (
                            <div style={{ marginTop: 10, width: "100%" }}>
                              {orderRatings[order.id] ? (
                                <div
                                  style={{
                                    padding: "10px 12px",
                                    border: "1px solid #dcebe2",
                                    borderRadius: 10,
                                    background: "#f4faf6",
                                  }}
                                >
                                  <strong
                                    style={{ color: "#27845f", fontSize: 12 }}
                                  >
                                    ✓ Pesanan selesai dan sudah diulas
                                  </strong>
                                  <div
                                    aria-label={`Rating ${orderRatings[order.id].rating} dari 5`}
                                    style={{
                                      color: "#c28b25",
                                      letterSpacing: 2,
                                      marginTop: 4,
                                    }}
                                  >
                                    {"★".repeat(orderRatings[order.id].rating)}
                                    {"☆".repeat(
                                      5 - orderRatings[order.id].rating,
                                    )}
                                  </div>
                                  {orderRatings[order.id].comment && (
                                    <small
                                      style={{
                                        display: "block",
                                        marginTop: 4,
                                        color: "#52636d",
                                        whiteSpace: "normal",
                                      }}
                                    >
                                      {orderRatings[order.id].comment}
                                    </small>
                                  )}
                                </div>
                              ) : reviewingOrderId === order.id ? (
                                <div
                                  style={{
                                    padding: 12,
                                    border: "1px solid #dce5e8",
                                    borderRadius: 10,
                                    background: "#f8fafb",
                                  }}
                                >
                                  <strong
                                    style={{
                                      display: "block",
                                      fontSize: 13,
                                      marginBottom: 5,
                                    }}
                                  >
                                    Konfirmasi pesanan selesai
                                  </strong>
                                  <small
                                    style={{
                                      display: "block",
                                      color: "#687783",
                                      marginBottom: 8,
                                    }}
                                  >
                                    Pastikan cucian sudah Anda terima, lalu
                                    berikan penilaian.
                                  </small>
                                  <label
                                    htmlFor={`rating-${order.id}`}
                                    style={{
                                      display: "block",
                                      fontSize: 12,
                                      fontWeight: 700,
                                      marginBottom: 5,
                                    }}
                                  >
                                    Rating
                                  </label>
                                  <select
                                    id={`rating-${order.id}`}
                                    value={draftRating}
                                    onChange={(event) =>
                                      setDraftRating(Number(event.target.value))
                                    }
                                    style={{
                                      width: "100%",
                                      minHeight: 38,
                                      padding: "7px 9px",
                                      border: "1px solid #d8e1e5",
                                      borderRadius: 8,
                                      background: "#fff",
                                      marginBottom: 8,
                                    }}
                                  >
                                    <option value={5}>
                                      ★★★★★ — Sangat puas
                                    </option>
                                    <option value={4}>★★★★☆ — Puas</option>
                                    <option value={3}>★★★☆☆ — Cukup</option>
                                    <option value={2}>
                                      ★★☆☆☆ — Kurang puas
                                    </option>
                                    <option value={1}>
                                      ★☆☆☆☆ — Tidak puas
                                    </option>
                                  </select>
                                  <label
                                    htmlFor={`review-${order.id}`}
                                    style={{
                                      display: "block",
                                      fontSize: 12,
                                      fontWeight: 700,
                                      marginBottom: 5,
                                    }}
                                  >
                                    Ulasan (opsional)
                                  </label>
                                  <textarea
                                    id={`review-${order.id}`}
                                    value={draftReview}
                                    onChange={(event) =>
                                      setDraftReview(event.target.value)
                                    }
                                    maxLength={1000}
                                    rows={3}
                                    placeholder="Ceritakan pengalaman Anda..."
                                    style={{
                                      width: "100%",
                                      padding: 9,
                                      border: "1px solid #d8e1e5",
                                      borderRadius: 8,
                                      resize: "vertical",
                                      background: "#fff",
                                    }}
                                  />
                                  {ratingError && (
                                    <small
                                      role="alert"
                                      style={{
                                        display: "block",
                                        color: "#c74747",
                                        marginTop: 6,
                                      }}
                                    >
                                      {ratingError}
                                    </small>
                                  )}
                                  <div
                                    style={{
                                      display: "flex",
                                      gap: 8,
                                      marginTop: 9,
                                      flexWrap: "wrap",
                                    }}
                                  >
                                    <button
                                      type="button"
                                      className="account-scan-button"
                                      onClick={() =>
                                        void submitOrderRating(order.id)
                                      }
                                      disabled={savingRating}
                                    >
                                      {savingRating
                                        ? "Menyimpan..."
                                        : "Konfirmasi & Kirim Ulasan"}
                                    </button>
                                    <button
                                      type="button"
                                      className="account-show-more-button"
                                      onClick={() => {
                                        setReviewingOrderId(null);
                                        setRatingError("");
                                      }}
                                      disabled={savingRating}
                                    >
                                      Batal
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  className="account-scan-button"
                                  onClick={() => {
                                    setReviewingOrderId(order.id);
                                    setDraftRating(5);
                                    setDraftReview("");
                                    setRatingError("");
                                  }}
                                >
                                  Konfirmasi Pesanan Selesai & Beri Rating
                                </button>
                              )}
                            </div>
                          )}

                          {proof?.status === "pending" && (
                            <small className={"vanta-user-inline-17"}>
                              Bukti menunggu verifikasi
                            </small>
                          )}

                          {proof?.status === "rejected" && (
                            <small className={"vanta-user-inline-18"}>
                              Bukti ditolak
                            </small>
                          )}
                        </div>

                        <div className="account-order-status">
                          <span
                            className={`account-badge ${statusClass(order.status)}`}
                          >
                            {order.request_review_status === "rejected"
                              ? "Permintaan Ditolak"
                              : proof?.status === "pending"
                                ? "Menunggu Verifikasi Pembayaran"
                                : proof?.status === "rejected"
                                  ? "Pembayaran Ditolak"
                                  : order.payment_status === "Lunas"
                                    ? "Lunas"
                                    : order.request_review_status === "approved"
                                      ? "Menunggu Pembayaran"
                                      : order.request_review_status ===
                                          "pending_review"
                                        ? "Menunggu Pemeriksaan Staff"
                                        : order.status}
                          </span>

                          {order.payment_status !== "Lunas" &&
                            order.status !== "Dibatalkan" &&
                            order.status !== "Diambil" &&
                            order.request_review_status === "approved" &&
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
                          {order.request_review_status === "pending_review" && (
                            <Link
                              href={`/user/orders/${encodeURIComponent(order.id)}`}
                            >
                              Lihat Permintaan
                            </Link>
                          )}

                          {proof?.status === "pending" && (
                            <span className="account-payment">
                              Menunggu verifikasi
                            </span>
                          )}

                          {order.request_review_status === "rejected" ? (
                            <button
                              type="button"
                              className="account-scan-button"
                              onClick={() =>
                                setExpandedOrderId((current) =>
                                  current === order.id ? null : order.id,
                                )
                              }
                              aria-expanded={expandedOrderId === order.id}
                            >
                              {expandedOrderId === order.id
                                ? "Tutup Rincian"
                                : "Rincian Pesanan"}
                            </button>
                          ) : order.payment_status === "Lunas" ? (
                            <Link
                              href={`/user?tab=track-ticket&ticket=${encodeURIComponent(order.ticket_code ?? "")}`}
                              onClick={() => {
                                setRequestedTicketCode(
                                  (order.ticket_code ?? "").toUpperCase(),
                                );
                                setActiveTab("track-ticket");
                              }}
                            >
                              Lacak Tiket →
                            </Link>
                          ) : (
                            <Link
                              href={`/user/orders/${encodeURIComponent(order.id)}`}
                            >
                              Kelola Pesanan →
                            </Link>
                          )}

                          {order.request_review_status === "rejected" &&
                            expandedOrderId === order.id && (
                              <div className={"vanta-user-inline-19"}>
                                <strong>Rincian Penolakan</strong>
                                <p className={"vanta-user-inline-20"}>
                                  Permintaan laundry Anda ditolak oleh Staff.
                                </p>
                                <p className={"vanta-user-inline-21"}>
                                  <strong>Alasan:</strong>{" "}
                                  {order.review_rejection_reason ||
                                    "Tidak ada alasan yang dicantumkan."}
                                </p>
                                {order.rejection_acknowledged_at ? (
                                  <p className={"vanta-user-inline-22"}>
                                    ✓ Penolakan telah Anda konfirmasi. Silakan
                                    buat pesanan baru jika masih membutuhkan
                                    layanan.
                                  </p>
                                ) : (
                                  <button
                                    type="button"
                                    className={
                                      "account-scan-button" +
                                      " " +
                                      "vanta-user-inline-23"
                                    }
                                    onClick={() =>
                                      void acknowledgeRejectedRequest(order)
                                    }
                                    disabled={acknowledgingOrderId === order.id}
                                  >
                                    {acknowledgingOrderId === order.id
                                      ? "Menyimpan konfirmasi..."
                                      : "Saya Mengerti, Tutup Permintaan"}
                                  </button>
                                )}
                                <Link
                                  href={`/user/orders/${encodeURIComponent(order.id)}`}
                                  className={"vanta-user-inline-24"}
                                >
                                  Buka detail lengkap →
                                </Link>
                              </div>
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
              {filteredOrders.length > 3 && (
                <button
                  type="button"
                  className="account-show-more-button"
                  onClick={() => setShowAllOrders((current) => !current)}
                >
                  {showAllOrders
                    ? "Tampilkan lebih sedikit"
                    : `Lihat lebih banyak (${filteredOrders.length - 3} lainnya)`}
                </button>
              )}
            </section>
          )}

          {activeTab === "track-ticket" && customer && (
            <CustomerTicketTracker
              userId={customer.id}
              orders={orders}
              initialTicketCode={requestedTicketCode}
            />
          )}

          {activeTab === "notifications" && customer && (
            <CustomerNotifications userId={customer.id} />
          )}

          {activeTab === "settings" && (
            <CustomerSettingsPanel
              onProfileUpdated={(updatedProfile) => {
                setCustomer((current) =>
                  current
                    ? {
                        ...current,
                        name: updatedProfile.name,
                        phone: updatedProfile.phone,
                        avatarUrl: updatedProfile.avatarUrl,
                      }
                    : current,
                );
              }}
            />
          )}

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

      {/* PAYMENT MODAL */}
      {paymentOrder && (
        <div className={"vanta-payment-overlay"}>
          <section className={"vanta-payment-dialog"}>
            <div className={"vanta-payment-header"}>
              <div>
                <h2 className={"vanta-payment-title"}>Pembayaran Laundry</h2>
                <p className={"vanta-payment-ticket"}>
                  {paymentOrder.ticket_code ?? "Pesanan VANTA"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPaymentOrder(null)}
                disabled={paymentLoading}
                className={"vanta-payment-close"}
              >
                Tutup
              </button>
            </div>

            <div className={"vanta-payment-total"}>
              <span className={"vanta-payment-total-label"}>
                Total yang harus dibayar
              </span>
              <h2 className={"vanta-payment-total-value"}>
                {formatRupiah(Number(paymentOrder.total_amount ?? 0))}
              </h2>
            </div>

            <h3>Pilih metode pembayaran</h3>

            {methodsLoading ? (
              <p>Memuat metode pembayaran...</p>
            ) : paymentMethods.length === 0 ? (
              <p>Belum ada metode pembayaran aktif. Hubungi Staff VANTA.</p>
            ) : (
              <div className={"vanta-payment-methods"}>
                {paymentMethods.map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => setSelectedMethod(method)}
                    className={
                      "vanta-payment-method" +
                      " " +
                      (selectedMethod?.id === method.id
                        ? "vanta-payment-method-border-yes"
                        : "vanta-payment-method-border-no") +
                      " " +
                      (selectedMethod?.id === method.id
                        ? "vanta-payment-method-background-yes"
                        : "vanta-payment-method-background-no")
                    }
                  >
                    <strong>{method.display_name}</strong>
                    <div className={"vanta-payment-method-detail"}>
                      {method.bank_name && `${method.bank_name} · `}
                      {method.account_number ?? method.method_type}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {selectedMethod && (
              <div className={"vanta-payment-info"}>
                <h3 className={"vanta-payment-info-title"}>
                  Informasi pembayaran
                </h3>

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
                  <div className={"vanta-payment-qris"}>
                    <p className={"vanta-payment-qris-caption"}>
                      Pindai kode QRIS untuk membayar
                    </p>
                    {selectedMethod.qris_image_url ? (
                      <img
                        src={selectedMethod.qris_image_url}
                        alt={`Kode QRIS ${selectedMethod.display_name}`}
                        className={"vanta-payment-qris-image"}
                      />
                    ) : (
                      <p className={"vanta-payment-warning"}>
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

            <div className={"vanta-payment-upload"}>
              <h3>Upload bukti transfer</h3>

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) =>
                  setProofFile(event.target.files?.[0] ?? null)
                }
              />

              <p className={"vanta-payment-hint"}>
                Format JPG, PNG, WEBP. Maksimal 5 MB.
              </p>

              {proofFile && (
                <p className={"vanta-payment-file-name"}>
                  File dipilih: {proofFile.name}
                </p>
              )}
            </div>

            {paymentMessage && (
              <div
                role="status"
                className={
                  "vanta-payment-message" +
                  " " +
                  (paymentMessage.includes("berhasil")
                    ? "vanta-payment-message-background-yes"
                    : "vanta-payment-message-background-no") +
                  " " +
                  (paymentMessage.includes("berhasil")
                    ? "vanta-payment-message-color-yes"
                    : "vanta-payment-message-color-no")
                }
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
              className={
                "vanta-payment-submit" +
                " " +
                (paymentLoading ||
                !selectedMethod ||
                !proofFile ||
                methodsLoading
                  ? "vanta-payment-submit-opacity-yes"
                  : "vanta-payment-submit-opacity-no")
              }
            >
              {paymentLoading ? "Mengirim bukti..." : "Kirim Bukti Pembayaran"}
            </button>
          </section>
        </div>
      )}
    </main>
  );
}

function CustomerNotificationCount({ userId }: { userId: string }) {
  const [count, setCount] = useState(0);

  const loadCount = useCallback(async () => {
    if (!supabase || !userId) {
      setCount(0);
      return;
    }

    const { count: total, error } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);

    if (!error) setCount(total ?? 0);
  }, [userId]);

  useEffect(() => {
    void loadCount();
  }, [loadCount]);

  useEffect(() => {
    if (!supabase || !userId) return;

    // Listen to notification changes and always re-count from Supabase.
    // RLS keeps the count scoped to the authenticated customer's rows.
    const channel = supabase
      .channel(`customer-notification-count-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        () => void loadCount(),
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [userId, loadCount]);

  if (count < 1) return null;

  return (
    <span aria-label={`${count} notifikasi`} className={"vanta-user-inline-48"}>
      {count}
    </span>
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
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [showAllOrders, setShowAllOrders] = useState(false);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState<string[]>([]);
  const [bulkHiding, setBulkHiding] = useState(false);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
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

function CustomerSettingsPanel({
  onProfileUpdated,
}: {
  onProfileUpdated: (profile: {
    name: string;
    phone: string;
    avatarUrl: string;
  }) => void;
}) {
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

  // Posisi crop dikendalikan melalui variabel CSS yang didefinisikan di global.css.
  useEffect(() => {
    const image = cropImageRef.current;
    if (!image) return;
    const naturalWidth = image.naturalWidth;
    const naturalHeight = image.naturalHeight;
    if (naturalWidth > 0 && naturalHeight > 0) {
      const scale =
        Math.max(CROP_SIZE / naturalWidth, CROP_SIZE / naturalHeight) *
        cropZoom;
      image.style.setProperty(
        "--crop-image-width",
        `${naturalWidth * scale}px`,
      );
      image.style.setProperty(
        "--crop-image-height",
        `${naturalHeight * scale}px`,
      );
    } else {
      image.style.setProperty("--crop-image-width", "auto");
      image.style.setProperty("--crop-image-height", "auto");
    }
    image.style.setProperty("--crop-x", `${cropPosition.x}px`);
    image.style.setProperty("--crop-y", `${cropPosition.y}px`);
  }, [cropImageLoaded, cropZoom, cropPosition]);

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
      onProfileUpdated({
        name: updatedUser.user.user_metadata?.full_name ?? profile.name,
        phone: updatedUser.user.user_metadata?.phone ?? profile.phone,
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
      onProfileUpdated({
        name: profile.name,
        phone: profile.phone,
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
      onProfileUpdated({
        name: data.user.user_metadata?.full_name ?? name.trim(),
        phone: data.user.user_metadata?.phone ?? phone.trim(),
        avatarUrl: profile.avatarUrl,
      });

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
          className={"vanta-user-inline-49"}
        >
          <div className={"vanta-user-inline-50"}>
            <h2 id="crop-title" className={"vanta-user-inline-51"}>
              Sesuaikan Foto Profil
            </h2>

            <p className={"vanta-user-inline-52"}>
              Geser foto untuk mengatur posisi. Gunakan slider untuk mengatur
              ukuran.
            </p>

            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={
                "vanta-user-inline-53" +
                " " +
                (cropImageLoaded
                  ? "vanta-user-inline-53-cursor-yes"
                  : "vanta-user-inline-53-cursor-no")
              }
            >
              <img
                ref={cropImageRef}
                src={cropUrl}
                alt="Pratinjau foto yang akan dipotong"
                onLoad={() => setCropImageLoaded(true)}
                draggable={false}
                className={"vanta-user-inline-54"}
              />

              <div className={"vanta-user-inline-55"} />
            </div>

            <div className={"vanta-user-inline-56"}>
              <div className={"vanta-user-inline-57"}>
                <label htmlFor="photo-zoom" className={"vanta-user-inline-58"}>
                  Perbesar / Perkecil
                </label>

                <span className={"vanta-user-inline-59"}>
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
                className={"vanta-user-inline-60"}
              />

              <div className={"vanta-user-inline-61"}>
                <span>Ukuran normal</span>
                <span>Perbesar 3x</span>
              </div>
            </div>

            <p className={"vanta-user-inline-62"}>
              Pratinjau berbentuk kotak. Foto akan disimpan dalam format WebP.
            </p>

            <div className={"vanta-user-inline-63"}>
              <button
                type="button"
                onClick={closeCropper}
                disabled={uploadingPhoto}
                className={"vanta-user-inline-64"}
              >
                Batal
              </button>

              <button
                type="button"
                onClick={confirmCrop}
                disabled={!cropImageLoaded || uploadingPhoto}
                className={
                  "vanta-user-inline-65" +
                  " " +
                  (!cropImageLoaded || uploadingPhoto
                    ? "vanta-user-inline-65-opacity-yes"
                    : "vanta-user-inline-65-opacity-no")
                }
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

type TrackedTicket = {
  id: string;
  ticket_code: string;
  customer_name: string | null;
  customer_phone: string | null;
  service_code: string | null;
  weight_kg: number | null;
  total_amount: number | null;
  status: string;
  payment_status: string;
  created_at: string;
  estimated_at: string | null;
  note: string | null;
};

type TicketStatusEvent = {
  id: string;
  status: string;
  changed_at: string;
};

function CustomerTicketTracker({
  userId,
  orders,
  initialTicketCode,
}: {
  userId: string;
  orders: Order[];
  initialTicketCode: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<{ stop: () => void } | null>(null);
  const handled = useRef(false);

  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [manual, setManual] = useState(initialTicketCode);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [ticket, setTicket] = useState<TrackedTicket | null>(null);
  const [ticketLoading, setTicketLoading] = useState(false);
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [showProgress, setShowProgress] = useState(false);
  const [statusEvents, setStatusEvents] = useState<TicketStatusEvent[]>([]);
  const [progressLoading, setProgressLoading] = useState(false);
  const [progressError, setProgressError] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const stopCamera = useCallback(() => {
    controls.current?.stop();
    controls.current = null;
    setScanning(false);
    setStarting(false);
  }, []);

  const loadTicket = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      if (!/^VNT-[A-Z0-9]{5,10}$/.test(code)) {
        setError("Format kode tiket tidak valid. Contoh: VNT-00125.");
        setMessage("");
        setTicket(null);
        return;
      }
      if (!supabase || !userId) {
        setError(
          "Sesi pelanggan belum tersedia. Silakan muat ulang dashboard.",
        );
        return;
      }

      setTicketLoading(true);
      setError("");
      setMessage("Mencari tiket pesanan Anda...");
      setTicket(null);
      try {
        const { data, error: queryError } = await supabase
          .from("tickets")
          .select(
            "id,ticket_code,customer_name,customer_phone,service_code,weight_kg,total_amount,status,payment_status,created_at,estimated_at,note",
          )
          .eq("ticket_code", code)
          .eq("user_id", userId)
          .is("deleted_at", null)
          .maybeSingle();

        if (queryError) throw queryError;
        if (!data) {
          setError(
            "Tiket tidak ditemukan pada akun Anda. Periksa kode tiket atau pilih tiket dari Daftar Pesanan.",
          );
          setMessage("");
          return;
        }
        setTicket(data as TrackedTicket);
        setManual(code);
        setMessage("Tiket berhasil ditemukan.");
      } catch (loadError) {
        console.error("Gagal memuat tiket pelanggan:", loadError);
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Gagal memuat detail tiket.",
        );
        setMessage("");
      } finally {
        setTicketLoading(false);
      }
    },
    [userId],
  );

  useEffect(() => {
    if (initialTicketCode) {
      setManual(initialTicketCode);
    }
  }, [initialTicketCode]);

  // Nomor tiket mengikuti urutan pembuatan: tiket tertua #1, berikutnya #2, dst.
  // Nomor urut dinamis hanya untuk tiket yang masih tampil pada Daftar Pesanan.
  // Tiket yang sudah dihapus/disembunyikan oleh pelanggan tidak ikut dihitung.
  // Urutan: pesanan paling lama = 1, lalu berlanjut ke pesanan terbaru.
  const numberedOrders = useMemo(() => {
    const sortedOldestFirst = orders
      .filter((order) => Boolean(order.ticket_code))
      .slice()
      .sort((a, b) => {
        const dateDifference =
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return dateDifference || a.id.localeCompare(b.id);
      });

    // Nomor tetap berdasarkan umur tiket (tertua = 1), tetapi urutan tampil
    // dibalik agar tiket paling baru berada di bagian paling atas.
    const totalActiveTickets = sortedOldestFirst.length;
    return sortedOldestFirst
      .map((order, index) => ({
        ...order,
        ticketNumber: index + 1,
      }))
      .reverse()
      .map((order, displayIndex) => ({
        ...order,
        ticketNumber: totalActiveTickets - displayIndex,
      }));
  }, [orders]);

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
      const code = match[0].toUpperCase();
      setManual(code);
      void loadTicket(code);
    },
    [loadTicket, stopCamera],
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
    stopCamera();
    void loadTicket(manual);
  }

  useEffect(() => {
    return () => {
      controls.current?.stop();
      controls.current = null;
    };
  }, []);

  async function copyTicketCode() {
    if (!ticket?.ticket_code) return;
    try {
      await navigator.clipboard.writeText(ticket.ticket_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Kode tiket tidak dapat disalin. Silakan salin secara manual.");
    }
  }

  useEffect(() => {
    let active = true;

    async function loadStatusHistory() {
      if (!showProgress || !ticket || !supabase) return;
      setProgressLoading(true);
      setProgressError("");
      try {
        const { data, error: historyError } = await supabase
          .from("ticket_events")
          .select("id,status,changed_at")
          .eq("ticket_id", ticket.id)
          .order("changed_at", { ascending: true });

        if (historyError) throw historyError;
        if (active) setStatusEvents((data ?? []) as TicketStatusEvent[]);
      } catch (historyError) {
        console.error("Gagal memuat riwayat status tiket:", historyError);
        if (active) {
          setProgressError(
            historyError instanceof Error
              ? historyError.message
              : "Riwayat status belum dapat dimuat.",
          );
        }
      } finally {
        if (active) setProgressLoading(false);
      }
    }

    void loadStatusHistory();
    return () => {
      active = false;
    };
  }, [showProgress, ticket]);

  const ticketUrl =
    ticket && origin
      ? `${origin}/ticket/${encodeURIComponent(ticket.ticket_code)}`
      : "";
  const qrImageUrl = ticketUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&format=png&data=${encodeURIComponent(ticketUrl)}`
    : "";

  return (
    <section className="account-panel account-ticket-tracker">
      <div className="account-ticket-list">
        <div className="account-ticket-list-heading">
          <div>
            <span className="section-eyebrow">RIWAYAT TIKET</span>
            <h2>Daftar Tiket Laundry</h2>
            <p>
              Pilih salah satu tiket untuk melihat QR Code dan detail pesanan.
            </p>
          </div>
          <span className="account-ticket-count">
            {numberedOrders.length} tiket
          </span>
        </div>

        {numberedOrders.length === 0 ? (
          <p className="account-ticket-list-empty">
            Belum ada tiket laundry pada akun Anda.
          </p>
        ) : (
          <ol className="account-ticket-list-items">
            {numberedOrders.map((order) => {
              const isExpanded = ticket?.id === order.id;
              return (
                <li key={order.id}>
                  <button
                    type="button"
                    className={`account-ticket-list-item${isExpanded ? " is-selected" : ""}`}
                    onClick={() => {
                      if (isExpanded) {
                        setTicket(null);
                        setShowProgress(false);
                        setStatusEvents([]);
                        setProgressError("");
                      } else if (order.ticket_code) {
                        stopCamera();
                        void loadTicket(order.ticket_code);
                      }
                    }}
                    aria-expanded={isExpanded}
                  >
                    <span className="account-ticket-number">
                      {order.ticketNumber}
                    </span>
                    <span className="account-ticket-list-main">
                      <strong>{order.ticket_code}</strong>
                      <small>
                        {serviceName(order.service_code)} ·{" "}
                        {formatDate(order.created_at)}
                      </small>
                    </span>
                    <span className="account-ticket-list-status">
                      {order.status}
                    </span>
                    <span className="account-ticket-list-chevron">
                      {isExpanded ? "−" : "+"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {ticket && (
        <div className="account-ticket-result ticket-page">
          <div className="ticket-heading">
            <div>
              <span className="section-eyebrow">VANTA LAUNDRYUNAI</span>
              <h2>Tiket Laundry Anda</h2>
              <p>Simpan ID tiket dan QR Code untuk keperluan pengambilan.</p>
            </div>
            <span className="ticket-status-badge">{ticket.status}</span>
          </div>

          <div className="ticket-card">
            <div className="ticket-code-area">
              <div>
                <span>ID TIKET LAUNDRY</span>
                <strong>{ticket.ticket_code}</strong>
                <small>Gunakan ID ini untuk mencari pesanan Anda.</small>
              </div>
              <div className="ticket-code-symbol">✓</div>
            </div>

            <div
              className="ticket-qr-area"
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 12,
                padding: "24px 12px",
                marginTop: 20,
                border: "1px solid #e5e7eb",
                borderRadius: 14,
              }}
            >
              <strong>QR CODE TIKET</strong>
              {qrImageUrl ? (
                <img
                  src={qrImageUrl}
                  alt={`QR Code tiket ${ticket.ticket_code}`}
                  width={220}
                  height={220}
                  style={{ width: 220, height: 220, objectFit: "contain" }}
                />
              ) : (
                <p>Menyiapkan QR Code...</p>
              )}
              <small style={{ textAlign: "center" }}>
                Pindai QR Code untuk membuka detail tiket ini.
              </small>
            </div>

            <button
              type="button"
              className="secondary"
              onClick={copyTicketCode}
              style={{ marginTop: 16 }}
            >
              {copied ? "✓ Kode berhasil disalin" : "Salin ID Tiket"}
            </button>

            <div className="ticket-info-grid">
              <div className="ticket-info-item">
                <span>NAMA PELANGGAN</span>
                <b>{ticket.customer_name ?? "Pelanggan VANTA"}</b>
              </div>
              <div className="ticket-info-item">
                <span>LAYANAN</span>
                <b>{serviceName(ticket.service_code)}</b>
              </div>
              <div className="ticket-info-item">
                <span>BERAT CUCIAN</span>
                <b>{ticket.weight_kg ?? 0} kg</b>
              </div>
              <div className="ticket-info-item">
                <span>TOTAL PEMBAYARAN</span>
                <b>{formatRupiah(Number(ticket.total_amount ?? 0))}</b>
              </div>
              <div className="ticket-info-item">
                <span>TANGGAL MASUK</span>
                <b>{formatDate(ticket.created_at)}</b>
              </div>
              <div className="ticket-info-item">
                <span>ESTIMASI SELESAI</span>
                <b>{formatDate(ticket.estimated_at)}</b>
              </div>
              <div className="ticket-info-item">
                <span>STATUS CUCIAN</span>
                <b>{ticket.status}</b>
              </div>
              <div className="ticket-info-item">
                <span>STATUS PEMBAYARAN</span>
                <b>{ticket.payment_status}</b>
              </div>
            </div>

            {ticket.note && (
              <div className="ticket-note">
                <b>Catatan pesanan</b>
                <p>{ticket.note}</p>
              </div>
            )}

            <div className="ticket-actions">
              <button
                type="button"
                className="primary"
                onClick={() => setShowProgress((current) => !current)}
                aria-expanded={showProgress}
              >
                {showProgress
                  ? "Tutup perkembangan ↑"
                  : "Lihat perkembangan laundry →"}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setTicket(null);
                  setShowProgress(false);
                  setStatusEvents([]);
                  setProgressError("");
                }}
              >
                Tutup Detail
              </button>
            </div>

            {showProgress && (
              <section
                className="account-ticket-progress"
                aria-label="Riwayat status pesanan"
              >
                <div className="account-ticket-progress-heading">
                  <div>
                    <span className="section-eyebrow">STATUS PESANAN</span>
                    <h3>Riwayat Status Pesanan</h3>
                    <p>
                      Ikuti perkembangan cucian Anda. Pembaruan status dilakukan
                      oleh petugas Laundry UNAI.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      setShowProgress(false);
                      window.setTimeout(() => setShowProgress(true), 0);
                    }}
                    disabled={progressLoading}
                  >
                    ↻ Perbarui Riwayat
                  </button>
                </div>

                {progressLoading ? (
                  <p className="account-ticket-progress-message">
                    Memuat riwayat status...
                  </p>
                ) : progressError ? (
                  <p className="account-ticket-progress-error" role="alert">
                    {progressError}
                  </p>
                ) : statusEvents.length === 0 ? (
                  <p className="account-ticket-progress-message">
                    Belum ada riwayat perubahan status untuk tiket ini.
                  </p>
                ) : (
                  <ol className="account-ticket-timeline">
                    {statusEvents.map((event, index) => (
                      <li
                        key={event.id}
                        className="account-ticket-timeline-item"
                      >
                        <span
                          className="account-ticket-timeline-marker"
                          aria-hidden="true"
                        />
                        <div className="account-ticket-timeline-content">
                          <strong>{event.status}</strong>
                          <time dateTime={event.changed_at}>
                            {new Date(event.changed_at).toLocaleString(
                              "id-ID",
                              {
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            )}
                          </time>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}
          </div>

          <div className="ticket-bottom-info">
            <strong>Informasi penting</strong>
            <p>
              Simpan ID tiket dan QR Code Anda. Tunjukkan kepada petugas ketika
              diperlukan untuk pemeriksaan atau pengambilan laundry.
            </p>
          </div>
        </div>
      )}

      <div className="account-panel-heading">
        <div>
          <h2>Pemindai QR Code</h2>
          <p>
            Pindai QR Code pada tiket laundry atau masukkan kode tiket untuk
            melihat pesanan Anda.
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
      {ticketLoading && (
        <p className="account-ticket-message" role="status">
          Memuat detail tiket...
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
          <button type="submit" className="primary" disabled={ticketLoading}>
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

      <style jsx>{`
        .account-ticket-list {
          width: 100%;
          margin-bottom: 22px;
          padding: 20px;
          box-sizing: border-box;
          border: 1px solid var(--account-border, #e2e8f0);
          border-radius: 14px;
          background: var(--account-card, #fff);
        }
        .account-ticket-list-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 14px;
        }
        .account-ticket-list-heading h2 {
          margin: 5px 0;
          font-size: 1.1rem;
        }
        .account-ticket-list-heading p {
          margin: 0;
          color: var(--account-muted, #64748b);
          line-height: 1.5;
          font-size: 0.9rem;
        }
        .account-ticket-count {
          flex: 0 0 auto;
          padding: 6px 10px;
          border-radius: 999px;
          background: var(--account-soft, #f1f5f9);
          color: var(--account-muted, #475569);
          font-size: 0.8rem;
          font-weight: 700;
        }
        .account-ticket-list-items {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin: 0;
          padding: 0;
          list-style: none;
        }
        .account-ticket-list-item {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          min-width: 0;
          padding: 12px;
          text-align: left;
          border: 1px solid var(--account-border, #e2e8f0);
          border-radius: 11px;
          background: var(--account-card, #fff);
          color: var(--account-text, #17212b);
          cursor: pointer;
          font: inherit;
          transition:
            border-color 0.15s ease,
            background 0.15s ease;
        }
        .account-ticket-list-item:hover,
        .account-ticket-list-item.is-selected {
          border-color: var(--account-primary, #397da7);
          background: var(--account-soft, #f5f8fb);
        }
        .account-ticket-number {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 34px;
          width: 34px;
          height: 34px;
          border-radius: 9px;
          background: var(--account-soft, #eef4f8);
          color: var(--account-primary, #397da7);
          font-weight: 800;
          font-size: 0.9rem;
        }
        .account-ticket-list-main {
          display: flex;
          flex: 1 1 auto;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }
        .account-ticket-list-main strong {
          overflow-wrap: anywhere;
          font-size: 0.92rem;
        }
        .account-ticket-list-main small {
          color: var(--account-muted, #64748b);
          font-size: 0.8rem;
        }
        .account-ticket-list-status {
          flex: 0 0 auto;
          color: var(--account-muted, #64748b);
          font-size: 0.8rem;
          font-weight: 600;
        }
        .account-ticket-list-chevron {
          flex: 0 0 auto;
          font-size: 1.25rem;
          font-weight: 700;
          color: var(--account-primary, #397da7);
        }
        .account-ticket-list-empty {
          margin: 0;
          padding: 14px;
          border-radius: 10px;
          background: var(--account-soft, #f5f7fa);
          color: var(--account-muted, #64748b);
        }
        .account-ticket-result {
          width: 100%;
          min-width: 0;
          overflow: hidden;
        }
        .account-ticket-result :global(.ticket-card) {
          width: 100%;
          min-width: 0;
          box-sizing: border-box;
        }
        .account-ticket-result :global(.ticket-info-grid) {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
          margin-top: 18px;
        }
        .account-ticket-result :global(.ticket-info-item) {
          min-width: 0;
          padding: 14px;
          border: 1px solid var(--account-border, #e2e8f0);
          border-radius: 12px;
          background: var(--account-card, #fff);
          overflow-wrap: anywhere;
        }
        .account-ticket-result :global(.ticket-actions) {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 18px;
        }
        .account-ticket-result :global(.ticket-actions button) {
          min-height: 42px;
          cursor: pointer;
          font: inherit;
        }
        .account-ticket-progress {
          margin-top: 22px;
          padding: 20px;
          border: 1px solid var(--account-border, #e2e8f0);
          border-radius: 14px;
          background: var(--account-card, #fff);
          color: var(--account-text, #17212b);
        }
        .account-ticket-progress-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 14px;
          flex-wrap: wrap;
        }
        .account-ticket-progress-heading h3 {
          margin: 5px 0 7px;
          font-size: 1.15rem;
        }
        .account-ticket-progress-heading p {
          margin: 0;
          color: var(--account-muted, #64748b);
          line-height: 1.6;
        }
        .account-ticket-progress-message,
        .account-ticket-progress-error {
          margin: 16px 0 0;
          padding: 12px 14px;
          border-radius: 10px;
          background: var(--account-soft, #f5f7fa);
        }
        .account-ticket-progress-error {
          color: #b42318;
        }
        .account-ticket-timeline {
          list-style: none;
          margin: 22px 0 0;
          padding: 0;
        }
        .account-ticket-timeline-item {
          position: relative;
          display: flex;
          gap: 14px;
          min-height: 70px;
        }
        .account-ticket-timeline-item:not(:last-child)::before {
          content: "";
          position: absolute;
          left: 6px;
          top: 14px;
          bottom: -1px;
          width: 2px;
          background: var(--account-border, #dbe3ea);
        }
        .account-ticket-timeline-marker {
          position: relative;
          z-index: 1;
          flex: 0 0 14px;
          width: 14px;
          height: 14px;
          margin-top: 3px;
          border: 2px solid var(--account-primary, #397da7);
          border-radius: 50%;
          background: var(--account-card, #fff);
        }
        .account-ticket-timeline-content {
          display: flex;
          flex-direction: column;
          gap: 5px;
          padding-bottom: 18px;
        }
        .account-ticket-timeline-content strong {
          font-weight: 700;
        }
        .account-ticket-timeline-content time {
          color: var(--account-muted, #64748b);
          font-size: 0.85rem;
        }
        @media (max-width: 600px) {
          .account-ticket-list {
            padding: 14px;
          }
          .account-ticket-list-item {
            gap: 8px;
            padding: 10px;
          }
          .account-ticket-list-status {
            display: none;
          }
          .account-ticket-result :global(.ticket-info-grid) {
            grid-template-columns: minmax(0, 1fr);
          }
          .account-ticket-progress {
            padding: 15px;
          }
          .account-ticket-progress-heading {
            flex-direction: column;
          }
        }
      `}</style>
    </section>
  );
}
