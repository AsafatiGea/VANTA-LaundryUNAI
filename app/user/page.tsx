"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { configured, supabase } from "@/lib/supabase";
import UnreadBadge from "@/components/UnreadBadge";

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
  const [orderQuotes, setOrderQuotes] = useState<Record<string, OrderQuote>>({});
  const [activeFilter, setActiveFilter] = useState<FilterStatus>("Semua");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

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

    const { data, error } = await supabase
      .from("tickets")
      .select(
        "id,ticket_code,service_code,created_at,estimated_at,status,payment_status,total_amount",
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const rows = (data ?? []) as Order[];
    setOrders(rows);
    if (rows.length === 0) { setOrderQuotes({}); return; }
    const { data: quoteRows, error: quoteError } = await supabase
      .from("order_quotes")
      .select("ticket_id,status,version")
      .in("ticket_id", rows.map((order) => order.id))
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

        <nav className="account-nav">
          <Link href="/order" className="account-nav-link">
            Pesan Laundry
          </Link>
          <Link href="/inbox" className="account-nav-link">Inbox <UnreadBadge kind="chat" /></Link>
          <Link href="/scan" className="account-nav-link">
            Scan Tiket
          </Link>

          <Link href="/notifications" className="account-nav-link">
            Notifikasi <UnreadBadge kind="notifications" />
          </Link>

          <Link href="/user/settings" className="account-nav-link">
            Pengaturan
          </Link>

          <Avatar customer={customer} className="account-avatar" />
        </nav>
      </header>

      <div className="account-layout">
        <aside className="account-sidebar">
          <div className="account-profile">
            <Avatar customer={customer} className="account-profile-avatar" />
            <strong>{customer?.name ?? "Pelanggan VANTA"}</strong>
            <span>{customer?.email ?? "-"}</span>
            <span className="account-member">MEMBER PELANGGAN</span>
          </div>

          <div className="account-side-menu">
            <Link href="#overview" className="active">
              <span>▦</span> Ringkasan
            </Link>

            <Link href="#orders">
              <span>▤</span> Riwayat Pesanan
            </Link>

            <Link href="/notifications">
              <span>♧</span> Notifikasi
            </Link>

            <Link href="/inbox">
              <span>✉</span> Inbox
            </Link>

            <Link href="/user/settings">
              <span>⚙</span> Pengaturan
            </Link>
          </div>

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
              <h1>Selamat datang, {customer?.name}!</h1>
              <p>Pantau pesanan laundry dan aktivitas akun Anda di sini.</p>
            </div>

            <Link href="/scan" className="account-scan-button">
              ⌗ Lacak Tiket
            </Link>
          </div>

          {errorMessage && (
            <div className="account-empty" role="alert">
              <strong>Informasi dashboard</strong>
              <p>{errorMessage}</p>
            </div>
          )}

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
                          (!orderQuotes[order.id] || orderQuotes[order.id].status === "accepted") &&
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
                        {orderQuotes[order.id] && orderQuotes[order.id].status !== "accepted" && (
                          <Link href={`/user/orders/${encodeURIComponent(order.id)}`}>
                            {orderQuotes[order.id].status === "offered" ? "Tinjau Penawaran" : "Lihat Permintaan"}
                          </Link>
                        )}

                        {proof?.status === "pending" && (
                          <span className="account-payment">
                            Menunggu verifikasi
                          </span>
                        )}

                        <Link href={`/user/orders/${encodeURIComponent(order.id)}`}>
                          Kelola Pesanan →
                        </Link>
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

          <footer className="account-footer">
            VANTA LaundryUNAI · Sistem Pelayanan Laundry
          </footer>
        </section>
      </div>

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
