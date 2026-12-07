"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import UnreadBadge from "@/components/UnreadBadge";
import ChatInbox from "@/components/chat/ChatInbox";
import StaffRequestsPage from "./requests/page";
import AccountSettingsPage from "./settings/page";

type StaffPresenceMember = {
  id: string;
  role: "user" | "staff" | "admin";
  displayName: string;
};

type Service = {
  service_code: string;
  service_name: string;
  price_per_kg: number;
  active: boolean;
};

type CatalogItem = {
  item_code: string;
  item_name: string;
  variant: string | null;
  price: number;
  active: boolean;
};

type OrderItem = {
  item_name: string | null;
  quantity: number;
  line_total: number | null;
};

type Order = {
  id: string;
  ticket_code: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  service_code: string | null;
  weight_kg: number | null;
  total_amount: number | null;
  status: string;
  payment_status: string;
  created_at: string;
  estimated_at: string | null;
  created_by?: string | null;
  ticket_items?: OrderItem[];
};

type ItemInput = {
  item_code: string;
  quantity: number;
  notes: string;
};

type Customer = {
  user_id: string;
  email: string;
  display_name: string;
  registered_at: string;
};

type PaymentProof = {
  id: string;
  payment_id: string;
  ticket_id: string | null;
  storage_path: string;
  status: "pending" | "approved" | "rejected";
  submitted_at: string;
  rejection_reason: string | null;
  method_type: string | null;
  destination_name: string | null;
  destination_number: string | null;
  destination_bank: string | null;
  image_url?: string;
  customer_name?: string;
  ticket_code?: string | null;
  total_amount?: number;
};

const STATUSES = [
  "Diterima",
  "Diproses",
  "Sedang Dicuci",
  "Sedang Disetrika",
  "Sedang Dilipat",
  "Selesai",
  "Siap Diambil",
  "Diambil",
];

const money = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

const dateFormat = (value: string) =>
  new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });

function toLocalDateInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toLocalTimeInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export default function Staff() {
  const pathname = usePathname();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);

  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const [orders, setOrders] = useState<Order[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);

  const [staffName, setStaffName] = useState("Petugas VANTA");
  const [staffRole, setStaffRole] = useState("");
  const [staffAvatarUrl, setStaffAvatarUrl] = useState("");
  const [onlineCustomers, setOnlineCustomers] = useState<StaffPresenceMember[]>(
    [],
  );

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerLoading, setCustomerLoading] = useState(false);

  const [paymentProofs, setPaymentProofs] = useState<PaymentProof[]>([]);
  const [proofLoading, setProofLoading] = useState(false);
  const [proofError, setProofError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [estimateInputs, setEstimateInputs] = useState<
    Record<string, { date: string; time: string }>
  >({});
  const [showPermanentDeleteModal, setShowPermanentDeleteModal] =
    useState(false);
  const [permanentDeleteReason, setPermanentDeleteReason] = useState("");
  const [showForm, setShowForm] = useState(true);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(true);

  // Pada layar kecil, sidebar tertutup saat halaman Staff pertama kali dibuka.
  useEffect(() => {
    if (window.matchMedia("(max-width: 800px)").matches) {
      setMobileMenuOpen(false);
    }
  }, []);
  const [activeSection, setActiveSection] = useState<
    | "dashboard"
    | "pesanan"
    | "permintaan-user"
    | "live-chat"
    | "pengaturan-akun"
    | "buat-pesanan"
    | "pelanggan"
    | "verifikasi-pembayaran"
  >(pathname === "/staff/chat" ? "live-chat" : "dashboard");

  // Sinkronkan halaman Live Chat dengan URL.
  // Bagian internal Staff lainnya tetap berada di route /staff.
  useEffect(() => {
    if (pathname === "/staff/chat") {
      setActiveSection("live-chat");
    } else if (pathname === "/staff") {
      setActiveSection((current) =>
        current === "live-chat" ? "dashboard" : current,
      );
    }
  }, [pathname]);

  // Saat berpindah dari Live Chat ke menu Staff lain, kembalikan URL ke /staff.
  // Jika sudah berada di /staff, cukup ganti konten tanpa reload halaman.
  function navigateToSection(
    section:
      | "dashboard"
      | "pesanan"
      | "permintaan-user"
      | "pengaturan-akun"
      | "buat-pesanan"
      | "pelanggan"
      | "verifikasi-pembayaran",
  ) {
    setActiveSection(section);
    setMobileMenuOpen(false);

    if (pathname === "/staff/chat") {
      router.push("/staff");
    }
  }
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("vanta-theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? "dark" : "light";
    window.localStorage.setItem("vanta-theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [serviceCode, setServiceCode] = useState("");
  const [weight, setWeight] = useState("");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<ItemInput[]>([]);

  // ==========================================
  // LOAD DASHBOARD
  // ==========================================

  const loadDashboard = useCallback(async () => {
    if (!supabase) return;

    setLoading(true);

    try {
      const [ordersResult, servicesResult, itemsResult] = await Promise.all([
        supabase
          .from("tickets")
          .select(
            `
              id,
              ticket_code,
              customer_name,
              customer_phone,
              service_code,
              weight_kg,
              total_amount,
              status,
              payment_status,
              created_at,
              estimated_at,
              created_by,
              ticket_items (
                item_name,
                quantity,
                line_total
              )
            `,
          )
          .is("deleted_at", null)
          .order("created_at", { ascending: false }),

        supabase
          .from("service_catalog")
          .select("service_code,service_name,price_per_kg,active")
          .eq("active", true)
          .order("service_code"),

        supabase
          .from("item_catalog")
          .select("item_code,item_name,variant,price,active")
          .eq("active", true)
          .order("item_name"),
      ]);

      if (ordersResult.error) throw ordersResult.error;
      if (servicesResult.error) throw servicesResult.error;
      if (itemsResult.error) throw itemsResult.error;

      setOrders((ordersResult.data ?? []) as Order[]);
      setServices((servicesResult.data ?? []) as Service[]);
      setCatalog((itemsResult.data ?? []) as CatalogItem[]);

      if (!serviceCode && servicesResult.data?.length) {
        setServiceCode(servicesResult.data[0].service_code);
      }
    } catch (error) {
      console.error(error);

      setMessage(
        error instanceof Error
          ? `Gagal mengambil data: ${error.message}`
          : "Gagal mengambil data dashboard.",
      );
    } finally {
      setLoading(false);
    }
  }, [serviceCode]);

  // ==========================================
  // LOAD CUSTOMERS
  // ==========================================

  async function loadCustomers() {
    if (!supabase) return;

    setCustomerLoading(true);

    try {
      const { data, error } = await supabase.rpc("staff_list_customers");

      if (error) throw error;

      setCustomers((data ?? []) as Customer[]);
    } catch (error) {
      console.error(error);

      setMessage(
        error instanceof Error
          ? `Gagal mengambil data pelanggan: ${error.message}`
          : "Gagal mengambil data pelanggan.",
      );
    } finally {
      setCustomerLoading(false);
    }
  }

  // ==========================================
  // LOAD PAYMENT PROOFS
  // ==========================================

  async function loadPaymentProofs() {
    const client = supabase;
    if (!client) return;

    setProofLoading(true);
    setProofError("");

    try {
      // Gunakan kolom inti yang sudah dipakai oleh proses unggah bukti.
      // Kolom metode/tujuan tidak diasumsikan berada di payment_proofs,
      // karena informasi metode pembayaran tersimpan pada tabel pembayaran.
      const { data: proofs, error } = await client
        .from("payment_proofs")
        .select(
          "id,payment_id,ticket_id,storage_path,status,submitted_at,rejection_reason",
        )
        .order("submitted_at", { ascending: false });

      if (error) throw error;

      const rows = proofs ?? [];
      const ticketIds = [
        ...new Set(
          rows
            .map((proof) => proof.ticket_id)
            .filter((ticketId): ticketId is string => Boolean(ticketId)),
        ),
      ];

      let tickets: {
        id: string;
        customer_name: string | null;
        ticket_code: string | null;
        total_amount: number | null;
      }[] = [];

      // Detail tiket hanya data pelengkap. Jika pembacaan tiket gagal,
      // bukti pembayaran tetap ditampilkan agar tidak hilang dari dashboard.
      if (ticketIds.length > 0) {
        const { data, error: ticketError } = await client
          .from("tickets")
          .select("id,customer_name,ticket_code,total_amount")
          .in("id", ticketIds);

        if (ticketError) {
          console.error(
            "Detail tiket bukti pembayaran tidak dapat dimuat:",
            ticketError,
          );
        } else {
          tickets = data ?? [];
        }
      }

      const enriched = await Promise.all(
        rows.map(async (proof) => {
          let imageUrl: string | undefined;

          const { data: imageData, error: imageError } = await client.storage
            .from("payment-proofs")
            .createSignedUrl(proof.storage_path, 900);

          if (imageError) {
            console.error(
              `Gagal membuat URL bukti pembayaran ${proof.id}:`,
              imageError,
            );
          } else {
            imageUrl = imageData?.signedUrl;
          }

          const ticket = tickets.find((item) => item.id === proof.ticket_id);

          return {
            ...proof,
            method_type: null,
            destination_name: null,
            destination_number: null,
            destination_bank: null,
            image_url: imageUrl,
            customer_name: ticket?.customer_name ?? "Pelanggan",
            ticket_code: ticket?.ticket_code ?? null,
            total_amount: Number(ticket?.total_amount ?? 0),
          } as PaymentProof;
        }),
      );

      setPaymentProofs(enriched);
    } catch (error) {
      console.error("Gagal mengambil bukti pembayaran:", error);
      const details = error as {
        message?: string;
        code?: string;
        hint?: string;
      };
      const readable =
        details?.message ??
        (error instanceof Error
          ? error.message
          : "Gagal mengambil bukti pembayaran.");
      setProofError(
        details?.code ? `${readable} (Kode: ${details.code})` : readable,
      );
      setPaymentProofs([]);
    } finally {
      setProofLoading(false);
    }
  }

  // ==========================================
  // VERIFY STAFF
  // ==========================================

  const verifyStaff = useCallback(async () => {
    if (!supabase) {
      setMessage("Konfigurasi Supabase belum tersedia.");
      setLoading(false);
      return;
    }

    const { data, error } = await supabase.auth.getSession();

    if (error || !data.session) {
      setLoggedIn(false);
      setLoading(false);
      return;
    }

    const user = data.session.user;

    const { data: profile, error: profileError } = await supabase
      .from("staff_profiles")
      .select("display_name,role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      await supabase.auth.signOut();

      setLoggedIn(false);
      setMessage("Akun ini belum terdaftar sebagai petugas VANTA.");
      setLoading(false);
      return;
    }

    if (!["staff", "admin"].includes(profile.role)) {
      await supabase.auth.signOut();

      setLoggedIn(false);
      setMessage("Akun tidak memiliki hak akses Staff atau Admin.");
      setLoading(false);
      return;
    }

    setEmail(user.email ?? "");

    setStaffName(
      user.user_metadata?.full_name || profile.display_name || "Petugas VANTA",
    );

    setStaffRole(profile.role || "staff");

    const avatarPath =
      typeof user.user_metadata?.avatar_path === "string"
        ? user.user_metadata.avatar_path
        : "";
    if (avatarPath) {
      const { data: avatarData } = supabase.storage
        .from("avatars")
        .getPublicUrl(avatarPath);
      setStaffAvatarUrl(avatarData.publicUrl);
    } else {
      setStaffAvatarUrl("");
    }

    setLoggedIn(true);

    await Promise.all([loadDashboard(), loadCustomers(), loadPaymentProofs()]);
  }, [loadDashboard]);

  useEffect(() => {
    void verifyStaff();

    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setLoggedIn(false);
        setOrders([]);
        setPaymentProofs([]);
        window.location.replace("/");
      }

      if (event === "SIGNED_IN") {
        window.location.reload();
      }
    });

    return () => subscription.unsubscribe();
  }, [verifyStaff]);

  // Satu channel Presence untuk Staff: mempublikasikan status Staff
  // sekaligus menerima daftar pelanggan online. Listener dipasang SEBELUM subscribe.
  useEffect(() => {
    if (!supabase || !loggedIn || !staffRole) return;

    let cancelled = false;
    let presenceChannel: ReturnType<
      NonNullable<typeof supabase>["channel"]
    > | null = null;

    async function publishStaffPresence() {
      const { data, error } = await supabase!.auth.getUser();
      if (error || !data.user || cancelled) return;

      const channel = supabase!.channel("vanta-live-chat-presence", {
        config: { presence: { key: data.user.id } },
      });

      presenceChannel = channel;

      const updateOnlineCustomers = () => {
        const members = Object.values(
          channel.presenceState<StaffPresenceMember>(),
        ).flat();

        const customers = members.filter((member) => member.role === "user");
        const uniqueCustomers = Array.from(
          new Map(customers.map((member) => [member.id, member])).values(),
        );

        if (!cancelled) setOnlineCustomers(uniqueCustomers);
      };

      channel
        .on("presence", { event: "sync" }, updateOnlineCustomers)
        .on("presence", { event: "join" }, updateOnlineCustomers)
        .on("presence", { event: "leave" }, updateOnlineCustomers)
        .subscribe(async (status) => {
          if (status !== "SUBSCRIBED" || cancelled) return;

          const identity: StaffPresenceMember = {
            id: data.user.id,
            role: staffRole === "admin" ? "admin" : "staff",
            displayName: staffName || "Staff VANTA",
          };

          const trackStatus = await channel.track(identity);
          if (trackStatus !== "ok") {
            console.error(
              "Gagal mengirim status online Staff VANTA:",
              trackStatus,
            );
          }

          updateOnlineCustomers();
        });
    }

    void publishStaffPresence();

    return () => {
      cancelled = true;
      setOnlineCustomers([]);
      if (presenceChannel && supabase) {
        void supabase.removeChannel(presenceChannel);
        presenceChannel = null;
      }
    };
  }, [loggedIn, staffRole]);

  async function logout() {
    if (!supabase) return;

    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(error.message);
      return;
    }

    setLoggedIn(false);
    setOrders([]);
    setPaymentProofs([]);

    // Setelah logout, kembalikan pengguna ke halaman utama VANTA.
    window.location.replace("/");
  }

  // ==========================================
  // ITEM MANAGEMENT
  // ==========================================

  function addItem() {
    if (!catalog.length) {
      setMessage("Belum ada item aktif di katalog.");
      return;
    }

    setItems((current) => [
      ...current,
      {
        item_code: catalog[0].item_code,
        quantity: 1,
        notes: "",
      },
    ]);
  }

  function updateItem(
    index: number,
    field: keyof ItemInput,
    value: string | number,
  ) {
    setItems((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    );
  }

  function removeItem(index: number) {
    setItems((current) => current.filter((_, i) => i !== index));
  }

  // ==========================================
  // CALCULATIONS
  // ==========================================

  const selectedService = services.find(
    (service) => service.service_code === serviceCode,
  );

  const laundrySubtotal =
    Number(weight || 0) * Number(selectedService?.price_per_kg ?? 0);

  const itemSubtotal = items.reduce((sum, item) => {
    const product = catalog.find((entry) => entry.item_code === item.item_code);

    return sum + Number(product?.price ?? 0) * item.quantity;
  }, 0);

  const estimatedTotal = laundrySubtotal + itemSubtotal;

  const filteredOrders = useMemo(() => {
    const query = search.toLowerCase();

    return orders.filter((order) => {
      const matchesSearch =
        (order.ticket_code ?? "belum terbit").toLowerCase().includes(query) ||
        (order.customer_name ?? "").toLowerCase().includes(query) ||
        (order.customer_phone ?? "").includes(query);

      const matchesStatus =
        statusFilter === "Semua" || order.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);

  const stats = {
    total: orders.length,

    received: orders.filter((order) => order.status === "Diterima").length,

    processing: orders.filter((order) =>
      [
        "Diproses",
        "Sedang Dicuci",
        "Sedang Disetrika",
        "Sedang Dilipat",
      ].includes(order.status),
    ).length,

    completed: orders.filter((order) =>
      ["Selesai", "Siap Diambil", "Diambil"].includes(order.status),
    ).length,

    unpaid: orders.filter((order) => order.payment_status === "Belum Bayar")
      .length,
  };

  const pendingProofCount = paymentProofs.filter(
    (proof) => proof.status === "pending",
  ).length;

  // ==========================================
  // CREATE ORDER
  // ==========================================

  async function createOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = supabase;

    if (!client) {
      setMessage(
        "Konfigurasi Supabase belum tersedia. Periksa environment variables.",
      );
      return;
    }

    if (!customerName.trim() || !customerPhone.trim()) {
      setMessage("Nama pelanggan dan nomor HP wajib diisi.");
      return;
    }

    if (
      customerEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())
    ) {
      setMessage("Format email pelanggan belum benar.");
      return;
    }

    if (!/^[0-9+()\-\s]{8,20}$/.test(customerPhone.trim())) {
      setMessage("Format nomor HP belum benar.");
      return;
    }

    const numericWeight = Number(weight);

    if (!Number.isFinite(numericWeight) || numericWeight <= 0) {
      setMessage("Berat cucian harus lebih dari 0 kg.");
      return;
    }

    if (!serviceCode) {
      setMessage("Pilih layanan laundry terlebih dahulu.");
      return;
    }

    if (
      items.some(
        (item) =>
          !item.item_code ||
          !Number.isInteger(item.quantity) ||
          item.quantity < 1,
      )
    ) {
      setMessage("Periksa kembali jenis dan jumlah barang.");
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      const payload = items.map((item) => ({
        item_code: item.item_code,
        quantity: item.quantity,
        notes: item.notes.trim() || null,
      }));

      const { data, error } = await client.rpc("create_laundry_order", {
        p_customer_name: customerName.trim(),
        p_customer_phone: customerPhone.trim(),
        p_service_code: serviceCode,
        p_weight_kg: numericWeight,
        p_items: payload,
        p_note: note.trim() || null,
        p_customer_email: customerEmail.trim()
          ? customerEmail.trim().toLowerCase()
          : undefined,
      });

      if (error) throw error;

      const result = Array.isArray(data) ? data[0] : data;

      setCustomerName("");
      setCustomerPhone("");
      setCustomerEmail("");
      setWeight("");
      setNote("");
      setItems([]);
      setShowForm(false);

      setMessage(
        `Pesanan berhasil disimpan. Total ${money(
          Number(result?.order_total ?? estimatedTotal),
        )}. Menunggu pembayaran.`,
      );

      await loadDashboard();
    } catch (error) {
      console.error(error);

      setMessage(
        error instanceof Error
          ? `Pesanan gagal disimpan: ${error.message}`
          : "Pesanan gagal disimpan.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ==========================================
  // UPDATE ORDER STATUS
  // ==========================================

  async function updateStatus(id: string, status: string) {
    if (!supabase) return;

    const order = orders.find((entry) => entry.id === id);

    if (!order || order.payment_status !== "Lunas") {
      setMessage("Status hanya dapat diperbarui setelah pembayaran lunas.");
      return;
    }

    if (!STATUSES.includes(status)) {
      setMessage("Status yang dipilih tidak didukung.");
      return;
    }

    setSubmitting(true);

    try {
      const { error } = await supabase.rpc("staff_update_ticket_status", {
        p_ticket_id: id,
        p_status: status,
      });

      if (error) throw error;

      setMessage("Status pesanan berhasil diperbarui.");

      await loadDashboard();
    } catch (error) {
      console.error(error);

      setMessage(
        error instanceof Error
          ? `Gagal memperbarui status: ${error.message}`
          : "Gagal memperbarui status.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ==========================================
  // UPDATE ESTIMATED COMPLETION
  // ==========================================

  function changeEstimateInput(
    id: string,
    field: "date" | "time",
    value: string,
    currentEstimate: string | null,
  ) {
    setEstimateInputs((current) => {
      const existing = current[id] ?? {
        date: toLocalDateInput(currentEstimate),
        time: toLocalTimeInput(currentEstimate),
      };
      return {
        ...current,
        [id]: {
          ...existing,
          [field]: value,
        },
      };
    });
  }

  async function updateEstimatedCompletion(
    id: string,
    currentEstimate: string | null,
  ) {
    if (!supabase) return;

    const order = orders.find((entry) => entry.id === id);
    if (!order) {
      setMessage("Pesanan tidak ditemukan.");
      return;
    }

    if (order.status === "Dibatalkan") {
      setMessage("Estimasi tidak dapat diubah untuk pesanan yang dibatalkan.");
      return;
    }

    const values = estimateInputs[id] ?? {
      date: toLocalDateInput(currentEstimate),
      time: toLocalTimeInput(currentEstimate),
    };

    if (!values.date || !values.time) {
      setMessage("Tanggal dan jam estimasi selesai wajib diisi.");
      return;
    }

    const estimatedDate = new Date(`${values.date}T${values.time}:00`);
    if (Number.isNaN(estimatedDate.getTime())) {
      setMessage("Tanggal atau jam estimasi tidak valid.");
      return;
    }

    if (estimatedDate.getTime() <= Date.now()) {
      setMessage("Estimasi selesai harus berada pada waktu mendatang.");
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      const { error } = await supabase
        .from("tickets")
        .update({
          estimated_at: estimatedDate.toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select("id")
        .single();

      if (error) throw error;

      setMessage(
        `Estimasi selesai ${order.ticket_code ?? "pesanan"} berhasil diperbarui.`,
      );

      setEstimateInputs((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });

      await loadDashboard();
    } catch (error) {
      console.error("Gagal memperbarui estimasi selesai:", error);
      setMessage(
        error instanceof Error
          ? `Gagal memperbarui estimasi selesai: ${error.message}`
          : "Gagal memperbarui estimasi selesai.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function clearEstimatedCompletion(id: string) {
    if (!supabase) return;

    const order = orders.find((entry) => entry.id === id);
    if (!order) return;

    if (order.status === "Dibatalkan") {
      setMessage("Estimasi tidak dapat diubah untuk pesanan yang dibatalkan.");
      return;
    }

    const confirmed = window.confirm(
      `Hapus estimasi selesai untuk ${order.ticket_code ?? "pesanan ini"}?`,
    );
    if (!confirmed) return;

    setSubmitting(true);
    setMessage("");

    try {
      const { error } = await supabase
        .from("tickets")
        .update({
          estimated_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select("id")
        .single();

      if (error) throw error;

      setEstimateInputs((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
      setMessage("Estimasi selesai berhasil dikosongkan.");
      await loadDashboard();
    } catch (error) {
      console.error("Gagal menghapus estimasi selesai:", error);
      setMessage(
        error instanceof Error
          ? `Gagal menghapus estimasi: ${error.message}`
          : "Gagal menghapus estimasi selesai.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ==========================================
  // CASH PAYMENT
  // ==========================================

  async function confirmCashPayment(id: string) {
    if (!supabase) return;

    const order = orders.find((entry) => entry.id === id);

    if (!order) {
      setMessage("Pesanan tidak ditemukan.");
      return;
    }

    if (order.payment_status === "Lunas") {
      setMessage("Pesanan ini sudah lunas.");
      return;
    }

    const confirmed = window.confirm(
      `Konfirmasi pembayaran tunai sebesar ${money(
        Number(order.total_amount ?? 0),
      )} dari ${order.customer_name ?? "pelanggan"}?`,
    );

    if (!confirmed) return;

    setSubmitting(true);
    setMessage("");

    try {
      const { error } = await supabase.rpc("staff_confirm_cash_payment", {
        p_ticket_id: id,
      });

      if (error) throw error;

      setMessage(
        "Pembayaran tunai berhasil dikonfirmasi. Status pesanan sekarang Diterima.",
      );

      await loadDashboard();
    } catch (error) {
      console.error(error);

      setMessage(
        error instanceof Error
          ? `Gagal mengonfirmasi pembayaran: ${error.message}`
          : "Gagal mengonfirmasi pembayaran tunai.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ==========================================
  // APPROVE TRANSFER PAYMENT
  // ==========================================

  async function approvePayment(proofId: string) {
    if (!supabase) return;

    const confirmed = window.confirm(
      "Apakah bukti transfer ini sudah benar dan pembayaran sudah masuk?",
    );

    if (!confirmed) return;

    setSubmitting(true);
    setMessage("");

    try {
      const { error } = await supabase.rpc("staff_approve_payment_proof", {
        p_proof_id: proofId,
      });

      if (error) throw error;

      setMessage("Pembayaran berhasil disetujui. Tiket telah diproses.");

      await Promise.all([loadPaymentProofs(), loadDashboard()]);
    } catch (error) {
      console.error(error);

      setMessage(
        error instanceof Error
          ? `Gagal menyetujui pembayaran: ${error.message}`
          : "Gagal menyetujui pembayaran.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ==========================================
  // REJECT TRANSFER PAYMENT
  // ==========================================

  async function rejectPayment(proofId: string) {
    if (!supabase) return;

    const reason = window.prompt("Masukkan alasan penolakan bukti transfer:");

    if (reason === null) return;

    if (!reason.trim()) {
      setMessage("Alasan penolakan wajib diisi.");
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      const { error } = await supabase.rpc("staff_reject_payment_proof", {
        p_proof_id: proofId,
        p_reason: reason,
      });

      if (error) throw error;

      setMessage("Bukti transfer ditolak. Pelanggan dapat mengirim ulang.");

      await loadPaymentProofs();
    } catch (error) {
      console.error(error);

      setMessage(
        error instanceof Error
          ? `Gagal menolak pembayaran: ${error.message}`
          : "Gagal menolak pembayaran.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ==========================================
  // CANCEL ORDER
  // ==========================================

  async function cancelOrder(id: string) {
    if (!supabase) return;

    const order = orders.find((entry) => entry.id === id);

    if (!order) return;

    if (order.payment_status === "Lunas") {
      setMessage(
        "Pesanan lunas tidak dapat dibatalkan langsung. Selesaikan proses pengembalian dana terlebih dahulu.",
      );
      return;
    }

    const reason = window.prompt("Alasan pembatalan pesanan:");

    if (reason === null) return;

    if (!reason.trim()) {
      setMessage("Alasan pembatalan wajib diisi.");
      return;
    }

    const confirmed = window.confirm(
      `Batalkan pesanan ${
        order.ticket_code ?? order.id
      }? Pesanan tidak dihapus permanen dan riwayatnya tetap tersimpan.`,
    );

    if (!confirmed) return;

    setSubmitting(true);
    setMessage("");

    try {
      const { error } = await supabase.rpc("staff_cancel_ticket", {
        p_ticket_id: id,
        p_reason: reason,
      });

      if (error) throw error;

      setMessage("Pesanan berhasil dibatalkan. Riwayat tetap tersimpan.");

      await loadDashboard();
    } catch (error) {
      console.error(error);

      setMessage(
        error instanceof Error
          ? `Gagal membatalkan pesanan: ${error.message}`
          : "Gagal membatalkan pesanan.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ==========================================
  // DELETE ORDER (SOFT DELETE)
  // ==========================================

  function toggleOrderSelection(id: string, checked: boolean) {
    setSelectedOrderIds((current) =>
      checked
        ? [...new Set([...current, id])]
        : current.filter((item) => item !== id),
    );
  }

  function toggleAllVisibleOrders(checked: boolean) {
    const visibleIds = filteredOrders
      .filter((order) => order.payment_status === "Lunas")
      .map((order) => order.id);
    setSelectedOrderIds((current) =>
      checked
        ? [...new Set([...current, ...visibleIds])]
        : current.filter((id) => !visibleIds.includes(id)),
    );
  }

  async function permanentlyDeleteSelectedOrders() {
    if (!supabase) return;

    const selectedOrders = orders.filter((order) =>
      selectedOrderIds.includes(order.id),
    );

    if (!selectedOrders.length) {
      setMessage("Pilih minimal satu pesanan yang akan dihapus.");
      return;
    }

    const reason = permanentDeleteReason.trim();
    if (!reason) {
      setMessage("Alasan penghapusan wajib diisi.");
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      const { error } = await supabase.rpc("staff_permanently_delete_tickets", {
        p_ticket_ids: selectedOrders.map((order) => order.id),
        p_reason: reason,
      });
      if (error) throw error;

      setSelectedOrderIds([]);
      setShowPermanentDeleteModal(false);
      setPermanentDeleteReason("");
      setMessage(`${selectedOrders.length} pesanan berhasil dihapus permanen.`);
      await Promise.all([loadDashboard(), loadPaymentProofs()]);
    } catch (error) {
      console.error("Gagal menghapus pesanan permanen:", error);
      setMessage(
        error instanceof Error
          ? `Gagal menghapus permanen: ${error.message}`
          : "Gagal menghapus pesanan secara permanen.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ==========================================
  // SHARED AUTHENTICATION
  // ==========================================

  // Staff tidak memiliki formulir login tersendiri.
  // Semua akun menggunakan halaman login utama VANTA di /login.
  useEffect(() => {
    if (!loading && !loggedIn) {
      window.location.replace("/login");
    }
  }, [loading, loggedIn]);

  if (!loggedIn) {
    return (
      <main className="shell staff-app staff-auth-state" aria-live="polite">
        <section className="staff-login-layout">
          <div className="staff-login-card">
            <p className="muted">
              Memeriksa sesi akun dan mengarahkan ke halaman login VANTA...
            </p>
          </div>
        </section>
      </main>
    );
  }

  // ==========================================
  // STAFF DASHBOARD
  // ==========================================

  return (
    <main
      className={`shell staff-app${mobileMenuOpen ? " sidebar-open" : " sidebar-closed"}`}
    >
      <aside
        id="vanta-staff-sidebar"
        className={`staff-sidebar${mobileMenuOpen ? " is-open" : ""}`}
      >
        <Link className="logo" href="/staff">
          VANTA
        </Link>

        <span className="sidebar-caption">LAUNDRY MANAGEMENT</span>

        <div className="sidebar-group">
          <span className="sidebar-label">MENU UTAMA</span>

          <button
            type="button"
            className={`sidebar-link${activeSection === "dashboard" ? " active" : ""}`}
            onClick={() => navigateToSection("dashboard")}
          >
            ▦ Dashboard
          </button>
        </div>

        <div className="sidebar-group">
          <span className="sidebar-label">OPERASIONAL</span>

          <button
            type="button"
            className={`sidebar-link${activeSection === "pesanan" ? " active" : ""}`}
            onClick={() => navigateToSection("pesanan")}
          >
            ▤ Daftar pesanan
          </button>

          <button
            type="button"
            className={`sidebar-link${activeSection === "buat-pesanan" ? " active" : ""}`}
            onClick={() => navigateToSection("buat-pesanan")}
          >
            ＋ Buat pesanan
          </button>

          <button
            type="button"
            className={`sidebar-link${activeSection === "verifikasi-pembayaran" ? " active" : ""}`}
            onClick={() => navigateToSection("verifikasi-pembayaran")}
          >
            ◈ Verifikasi Pembayaran
            {pendingProofCount > 0 && (
              <span className="order-count">{pendingProofCount}</span>
            )}
          </button>
        </div>

        <div className="sidebar-group">
          <span className="sidebar-label">PELAYANAN PELANGGAN</span>

          <button
            type="button"
            className={`sidebar-link${activeSection === "permintaan-user" ? " active" : ""}`}
            onClick={() => navigateToSection("permintaan-user")}
          >
            Permintaan User <UnreadBadge kind="requests" />
          </button>

          <Link
            href="/staff/chat"
            className={`sidebar-link${activeSection === "live-chat" ? " active" : ""}`}
            onClick={() => {
              setActiveSection("live-chat");
              if (window.matchMedia("(max-width: 800px)").matches) {
                setMobileMenuOpen(false);
              }
            }}
          >
            ◉ Live Chat
          </Link>

          <button
            type="button"
            className={`sidebar-link${activeSection === "pelanggan" ? " active" : ""}`}
            onClick={() => navigateToSection("pelanggan")}
          >
            ♙ Data pelanggan
          </button>
        </div>

        <div className="sidebar-group">
          <span className="sidebar-label">AKUN</span>

          <button
            type="button"
            className={`sidebar-link${activeSection === "pengaturan-akun" ? " active" : ""}`}
            onClick={() => navigateToSection("pengaturan-akun")}
          >
            ⚙ Pengaturan Akun
          </button>
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="user-avatar">
              {staffAvatarUrl ? (
                <img
                  src={staffAvatarUrl}
                  alt="Foto profil Staff"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    borderRadius: "50%",
                  }}
                />
              ) : (
                staffName.charAt(0).toUpperCase()
              )}
            </div>

            <div>
              <b>{staffName}</b>
              <small>{staffRole.toUpperCase()}</small>
              <small>{email}</small>
            </div>
          </div>

          <button className="sidebar-logout" onClick={logout} type="button">
            Keluar dari akun
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <button
          type="button"
          className="vanta-drawer-backdrop is-open"
          aria-label="Tutup menu navigasi"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <div className="staff-main">
        <header className="staff-topbar">
          <Link
            className="staff-mobile-brand"
            href="/staff"
            aria-label="VANTA Staff"
          >
            <span>V</span>
          </Link>
          <div className="staff-topbar-heading">
            <span className="section-eyebrow">LAUNDRYUNAI / OPERASIONAL</span>
            <h1>
              {
                (
                  {
                    dashboard: "Dashboard",
                    pesanan: "Daftar Pesanan",
                    "permintaan-user": "Permintaan User",
                    "live-chat": "Live Chat",
                    "pengaturan-akun": "Pengaturan Akun",
                    "buat-pesanan": "Buat Pesanan",
                    pelanggan: "Data Pelanggan",
                    "verifikasi-pembayaran": "Verifikasi Pembayaran",
                  } as const
                )[activeSection]
              }
            </h1>
          </div>

          <div className="staff-top-actions">
            <span className="connection-status">
              <i /> Terhubung ke Supabase
            </span>

            <button
              className="secondary"
              type="button"
              onClick={() => {
                void loadDashboard();
                void loadPaymentProofs();
              }}
              disabled={loading || proofLoading}
            >
              ↻ Perbarui
            </button>

            <button
              type="button"
              className="vanta-theme-toggle"
              onClick={() => setDarkMode((value) => !value)}
              aria-label={
                darkMode ? "Aktifkan mode terang" : "Aktifkan mode gelap"
              }
              title={darkMode ? "Mode terang" : "Mode gelap"}
            >
              {darkMode ? "☀" : "☾"}
            </button>

            <button
              type="button"
              className="vanta-menu-toggle"
              onClick={() => setMobileMenuOpen((value) => !value)}
              aria-expanded={mobileMenuOpen}
              aria-controls="vanta-staff-sidebar"
              aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
              title={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
            >
              <span></span>
              <span></span>
              <span></span>
            </button>
          </div>
        </header>

        <section className="staff-content">
          {message && (
            <div className="staff-message" role="status">
              <span>{message}</span>
              <button
                type="button"
                onClick={() => setMessage("")}
                aria-label="Tutup pesan"
              >
                ×
              </button>
            </div>
          )}
          {activeSection === "dashboard" && (
            <>
              {/* RINGKASAN DASHBOARD */}

              <div className="welcome-row">
                <div>
                  <h2>Selamat bekerja!</h2>
                  <p>Berikut ringkasan aktivitas laundry saat ini.</p>
                </div>

                <button
                  className="primary"
                  type="button"
                  onClick={() => {
                    navigateToSection("buat-pesanan");
                    setShowForm(true);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  + Buat pesanan
                </button>
              </div>

              <div className="staff-stats">
                {[
                  ["Total pesanan", stats.total, "Pesanan tercatat"],
                  ["Baru diterima", stats.received, "Menunggu pengerjaan"],
                  ["Sedang diproses", stats.processing, "Dalam pengerjaan"],
                  ["Selesai / diambil", stats.completed, "Pesanan selesai"],
                  ["Menunggu pembayaran", stats.unpaid, "Belum lunas"],
                ].map(([label, value, description]) => (
                  <article className="staff-stat-card" key={String(label)}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                    <small>{description}</small>
                  </article>
                ))}
              </div>
            </>
          )}

          {activeSection === "permintaan-user" && (
            <section className="staff-section-card staff-requests-host">
              <StaffRequestsPage />
            </section>
          )}

          {activeSection === "live-chat" && (
            <div
              className="staff-live-chat-page"
              style={{
                width: "100%",
                minWidth: 0,
                padding: "8px 0 18px",
              }}
            >
              <nav
                aria-label="Breadcrumb"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "9px",
                  marginBottom: "22px",
                  color: "#89959e",
                  fontSize: "11px",
                  fontWeight: 600,
                }}
              >
                <Link
                  href="/staff"
                  style={{ color: "#3976a8", textDecoration: "none" }}
                >
                  Dashboard Staff
                </Link>
                <span>/</span>
                <span>Pelayanan pelanggan</span>
                <span>/</span>
                <strong style={{ color: "#42515b" }}>Live Chat</strong>
              </nav>

              <header
                style={{
                  display: "flex",
                  alignItems: "flex-end",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "20px",
                  marginBottom: "24px",
                }}
              >
                <div>
                  <span
                    style={{
                      display: "inline-block",
                      marginBottom: "9px",
                      color: "#3976a8",
                      fontSize: "10px",
                      fontWeight: 800,
                      letterSpacing: "1.35px",
                    }}
                  >
                    CUSTOMER COMMUNICATION
                  </span>
                  <h2
                    style={{
                      margin: 0,
                      color: "var(--text, #202c35)",
                      fontSize: "clamp(25px, 3vw, 32px)",
                      fontWeight: 800,
                      letterSpacing: "-1px",
                    }}
                  >
                    Live Chat VANTA
                  </h2>
                  <p
                    style={{
                      maxWidth: "680px",
                      margin: "9px 0 0",
                      color: "var(--muted, #71808a)",
                      fontSize: "13px",
                      lineHeight: 1.7,
                    }}
                  >
                    Kelola percakapan pelanggan, tanggapi pertanyaan, dan bantu
                    pelanggan mendapatkan informasi layanan laundry.
                  </p>
                </div>

                <Link
                  href="/staff"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "9px",
                    minHeight: "42px",
                    padding: "0 15px",
                    border: "1px solid #dce4e9",
                    borderRadius: "10px",
                    background: "#fff",
                    color: "#405361",
                    fontSize: "12px",
                    fontWeight: 700,
                    textDecoration: "none",
                    whiteSpace: "nowrap",
                  }}
                >
                  ← Kembali ke Dashboard
                </Link>
              </header>

              <section
                aria-label="Pusat Live Chat"
                style={{
                  minWidth: 0,
                  overflow: "hidden",
                  border: "1px solid #e1e7ec",
                  borderRadius: "17px",
                  background: "#fff",
                  boxShadow: "0 8px 28px rgba(26, 42, 54, 0.055)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "16px",
                    padding: "19px 22px",
                    borderBottom: "1px solid #e9eef1",
                  }}
                >
                  <div>
                    <h3
                      style={{
                        margin: 0,
                        color: "#2a3740",
                        fontSize: "14px",
                        fontWeight: 800,
                      }}
                    >
                      Pusat Percakapan
                    </h3>
                    <p
                      style={{
                        margin: "5px 0 0",
                        color: "#84919a",
                        fontSize: "11px",
                      }}
                    >
                      Daftar pelanggan dan pesan masuk.
                    </p>
                  </div>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "7px",
                      padding: "7px 10px",
                      border: "1px solid #dcefe5",
                      borderRadius: "999px",
                      background: "#f0f8f3",
                      color: "#287653",
                      fontSize: "10px",
                      fontWeight: 700,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: "7px",
                        height: "7px",
                        borderRadius: "50%",
                        background: "#2e9a68",
                      }}
                    />
                    Layanan chat
                  </span>
                </div>

                <div
                  className="staff-chat-content"
                  style={{
                    minWidth: 0,
                    minHeight: "600px",
                    background: "#fff",
                  }}
                >
                  <ChatInbox onlineCustomers={onlineCustomers} />
                </div>
              </section>

              <footer
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "16px",
                  padding: "17px 3px 0",
                  color: "#98a3aa",
                  fontSize: "10px",
                }}
              >
                <span>VANTA · LaundryUNAI</span>
                <span>Sistem Pelayanan Pelanggan</span>
              </footer>
            </div>
          )}

          {activeSection === "pengaturan-akun" && (
            <section className="staff-section-card staff-settings-host">
              <AccountSettingsPage />
            </section>
          )}

          {activeSection === "buat-pesanan" && (
            <section id="buat-pesanan" className="staff-section-card">
              <div className="staff-section-heading">
                <div>
                  <span className="section-eyebrow">ORDER MANAGEMENT</span>

                  <h2>Buat pesanan laundry</h2>

                  <p>Data pesanan akan disimpan ke Supabase.</p>
                </div>

                <button
                  className="secondary"
                  type="button"
                  onClick={() => setShowForm(!showForm)}
                >
                  {showForm ? "Tutup formulir" : "Buka formulir"}
                </button>
              </div>

              {showForm && (
                <form className="order-form" onSubmit={createOrder}>
                  <div className="form-section-title">
                    <span>01</span>

                    <div>
                      <b>Informasi pelanggan</b>
                      <small>Data identitas pelanggan laundry.</small>
                    </div>
                  </div>

                  <div className="form-grid">
                    <div className="form-field">
                      <label>Nama pelanggan</label>

                      <input
                        value={customerName}
                        onChange={(event) =>
                          setCustomerName(event.target.value)
                        }
                        maxLength={120}
                        required
                      />
                    </div>

                    <div className="form-field">
                      <label>Nomor HP</label>

                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(event) =>
                          setCustomerPhone(event.target.value)
                        }
                        maxLength={20}
                        required
                      />
                    </div>

                    <div className="form-field">
                      <label>Email akun pelanggan (opsional)</label>

                      <input
                        type="email"
                        value={customerEmail}
                        onChange={(event) =>
                          setCustomerEmail(event.target.value)
                        }
                        placeholder="Kosongkan jika pelanggan belum memiliki akun"
                        maxLength={254}
                        autoComplete="off"
                      />

                      <small>
                        Jika email terdaftar di VANTA, pesanan akan terhubung
                        dengan akun pelanggan. Jika tidak, pesanan dibuat
                        sebagai pelanggan tamu.
                      </small>
                    </div>
                  </div>

                  <div className="form-section-title">
                    <span>02</span>

                    <div>
                      <b>Informasi cucian</b>
                      <small>Pilih layanan dan masukkan berat cucian.</small>
                    </div>
                  </div>

                  <div className="form-grid">
                    <div className="form-field">
                      <label>Berat cucian (kg)</label>

                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={weight}
                        onChange={(event) => setWeight(event.target.value)}
                        required
                      />
                    </div>

                    <div className="form-field">
                      <label>Jenis layanan</label>

                      <select
                        value={serviceCode}
                        onChange={(event) => setServiceCode(event.target.value)}
                        required
                      >
                        {services.map((service) => (
                          <option
                            key={service.service_code}
                            value={service.service_code}
                          >
                            {service.service_name} —{" "}
                            {money(service.price_per_kg)}
                            /kg
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-section-title">
                    <span>03</span>

                    <div>
                      <b>Barang tambahan</b>
                      <small>
                        Semua barang tambahan dihitung per buah (pcs).
                      </small>
                    </div>
                  </div>

                  <div className="item-list">
                    {items.map((item, index) => {
                      const product = catalog.find(
                        (entry) => entry.item_code === item.item_code,
                      );

                      return (
                        <div
                          className="item-entry"
                          key={`${item.item_code}-${index}`}
                        >
                          <div className="item-entry-heading">
                            <b>Barang {index + 1}</b>

                            <button
                              type="button"
                              className="remove-item"
                              onClick={() => removeItem(index)}
                            >
                              Hapus
                            </button>
                          </div>

                          <div className="form-grid item-grid">
                            <div className="form-field">
                              <label>Jenis barang</label>

                              <select
                                value={item.item_code}
                                onChange={(event) =>
                                  updateItem(
                                    index,
                                    "item_code",
                                    event.target.value,
                                  )
                                }
                              >
                                {catalog.map((entry) => (
                                  <option
                                    key={entry.item_code}
                                    value={entry.item_code}
                                  >
                                    {entry.item_name}
                                    {entry.variant ? ` - ${entry.variant}` : ""}
                                    {" — "}
                                    {money(entry.price)}/pcs
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="form-field">
                              <label>Jumlah (pcs)</label>

                              <input
                                type="number"
                                min="1"
                                step="1"
                                value={item.quantity}
                                onChange={(event) =>
                                  updateItem(
                                    index,
                                    "quantity",
                                    Number(event.target.value),
                                  )
                                }
                              />
                            </div>

                            <div className="form-field">
                              <label>Catatan</label>

                              <input
                                value={item.notes}
                                onChange={(event) =>
                                  updateItem(index, "notes", event.target.value)
                                }
                                maxLength={160}
                                placeholder="Opsional"
                              />
                            </div>
                          </div>

                          <small>
                            {product
                              ? `${money(product.price)} × ${
                                  item.quantity
                                } = ${money(product.price * item.quantity)}`
                              : "Harga tidak tersedia"}
                          </small>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    className="add-item-button"
                    onClick={addItem}
                  >
                    + Tambah jenis barang
                  </button>

                  <div className="form-section-title">
                    <span>04</span>

                    <div>
                      <b>Catatan pesanan</b>
                      <small>Informasi tambahan untuk petugas.</small>
                    </div>
                  </div>

                  <div className="form-field">
                    <label>Catatan</label>

                    <input
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      maxLength={160}
                      placeholder="Catatan tambahan (opsional)"
                    />
                  </div>

                  <div className="order-summary">
                    <div>
                      <span>Berat cucian</span>
                      <b>{weight || "0"} kg</b>
                    </div>

                    <div>
                      <span>Subtotal layanan</span>
                      <b>{money(laundrySubtotal)}</b>
                    </div>

                    <div>
                      <span>Subtotal barang tambahan</span>
                      <b>{money(itemSubtotal)}</b>
                    </div>

                    <div className="summary-total">
                      <span>Estimasi total</span>
                      <strong>{money(estimatedTotal)}</strong>
                    </div>
                  </div>

                  <p className="warning">
                    Pesanan akan menunggu pembayaran. Kode tiket baru
                    diterbitkan setelah pembayaran berhasil diverifikasi.
                  </p>

                  <div className="form-submit-row">
                    <p className="tiny">
                      Periksa kembali data sebelum membuat pesanan.
                    </p>

                    <button
                      className="primary"
                      type="submit"
                      disabled={submitting || !services.length}
                    >
                      {submitting ? "Menyimpan..." : "Buat pesanan →"}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {activeSection === "pesanan" && (
            <section id="pesanan" className="staff-section-card">
              <div className="staff-section-heading">
                <div>
                  <span className="section-eyebrow">ORDER OVERVIEW</span>

                  <h2>Daftar pesanan</h2>

                  <p>Data langsung dari database VANTA.</p>
                </div>

                <span className="order-count">
                  {filteredOrders.length} pesanan
                </span>
              </div>

              <div className="order-toolbar">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Cari ID, nama, atau nomor HP..."
                />

                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  <option value="Semua">Semua status</option>

                  {[
                    "Menunggu Pembayaran",
                    "Diterima",
                    "Diproses",
                    "Sedang Dicuci",
                    "Sedang Disetrika",
                    "Sedang Dilipat",
                    "Selesai",
                    "Siap Diambil",
                    "Diambil",
                    "Dibatalkan",
                  ].map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                  margin: "14px 0",
                  padding: 12,
                  border: "1px solid #fecaca",
                  borderRadius: 12,
                  background: "#fffafa",
                }}
              >
                <span>{selectedOrderIds.length} pesanan dipilih</span>
                <button
                  type="button"
                  className="remove-item"
                  disabled={submitting || selectedOrderIds.length === 0}
                  onClick={() => {
                    setPermanentDeleteReason("");
                    setShowPermanentDeleteModal(true);
                  }}
                  style={{ color: "#b91c1c", fontWeight: 700 }}
                >
                  {submitting
                    ? "Memproses..."
                    : `Hapus permanen (${selectedOrderIds.length})`}
                </button>
              </div>

              {loading ? (
                <p className="muted">Memuat data pesanan...</p>
              ) : filteredOrders.length === 0 ? (
                <div className="empty-orders">
                  <div>▤</div>
                  <b>Belum ada pesanan</b>
                  <p>Pesanan dari database akan muncul di bagian ini.</p>
                </div>
              ) : (
                <div className="orders-table-wrap">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>
                          <label
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 8,
                            }}
                          >
                            <input
                              type="checkbox"
                              aria-label="Pilih semua pesanan yang tampil"
                              checked={
                                filteredOrders.filter(
                                  (order) => order.payment_status === "Lunas",
                                ).length > 0 &&
                                filteredOrders
                                  .filter(
                                    (order) => order.payment_status === "Lunas",
                                  )
                                  .every((order) =>
                                    selectedOrderIds.includes(order.id),
                                  )
                              }
                              onChange={(event) =>
                                toggleAllVisibleOrders(event.target.checked)
                              }
                              disabled={
                                submitting ||
                                !filteredOrders.some(
                                  (order) => order.payment_status === "Lunas",
                                )
                              }
                            />
                            PELANGGAN / TIKET
                          </label>
                        </th>
                        <th>BERAT</th>
                        <th>TOTAL</th>
                        <th>STATUS CUCIAN</th>
                        <th>ESTIMASI SELESAI</th>
                        <th>PEMBAYARAN</th>
                        <th>AKSI</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredOrders.map((order) => (
                        <tr key={order.id}>
                          <td>
                            <label
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 8,
                                marginBottom: 8,
                              }}
                            >
                              <input
                                type="checkbox"
                                aria-label={`Pilih pesanan ${order.ticket_code ?? order.customer_name ?? order.id}`}
                                checked={selectedOrderIds.includes(order.id)}
                                onChange={(event) =>
                                  toggleOrderSelection(
                                    order.id,
                                    event.target.checked,
                                  )
                                }
                                disabled={
                                  submitting || order.payment_status !== "Lunas"
                                }
                              />
                              Pilih pesanan
                            </label>
                            <b>{order.customer_name ?? "Pelanggan"}</b>

                            <small>
                              {order.ticket_code ?? "Tiket belum diterbitkan"}
                            </small>

                            <small>{order.customer_phone}</small>

                            <small>{dateFormat(order.created_at)}</small>
                          </td>

                          <td>{order.weight_kg ?? 0} kg</td>

                          <td>
                            {order.total_amount == null
                              ? "Belum dihitung"
                              : money(Number(order.total_amount))}
                          </td>

                          <td>
                            <select
                              className="status-select"
                              value={order.status}
                              disabled={
                                submitting ||
                                order.payment_status !== "Lunas" ||
                                !STATUSES.includes(order.status)
                              }
                              onChange={(event) =>
                                void updateStatus(order.id, event.target.value)
                              }
                            >
                              {STATUSES.map((status) => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td>
                            <div
                              style={{
                                display: "grid",
                                gap: 7,
                                minWidth: 190,
                              }}
                            >
                              <small style={{ color: "#64748b" }}>
                                Saat ini:{" "}
                                {order.estimated_at
                                  ? dateFormat(order.estimated_at)
                                  : "Belum ditentukan"}
                              </small>
                              <input
                                type="date"
                                aria-label={`Tanggal estimasi selesai ${order.ticket_code ?? order.id}`}
                                value={
                                  estimateInputs[order.id]?.date ??
                                  toLocalDateInput(order.estimated_at)
                                }
                                onChange={(event) =>
                                  changeEstimateInput(
                                    order.id,
                                    "date",
                                    event.target.value,
                                    order.estimated_at,
                                  )
                                }
                                disabled={
                                  submitting || order.status === "Dibatalkan"
                                }
                                style={{
                                  width: "100%",
                                  minWidth: 0,
                                  boxSizing: "border-box",
                                  padding: "8px",
                                  border: "1px solid #cbd5e1",
                                  borderRadius: 8,
                                  font: "inherit",
                                }}
                              />
                              <input
                                type="time"
                                aria-label={`Jam estimasi selesai ${order.ticket_code ?? order.id}`}
                                value={
                                  estimateInputs[order.id]?.time ??
                                  toLocalTimeInput(order.estimated_at)
                                }
                                onChange={(event) =>
                                  changeEstimateInput(
                                    order.id,
                                    "time",
                                    event.target.value,
                                    order.estimated_at,
                                  )
                                }
                                disabled={
                                  submitting || order.status === "Dibatalkan"
                                }
                                style={{
                                  width: "100%",
                                  minWidth: 0,
                                  boxSizing: "border-box",
                                  padding: "8px",
                                  border: "1px solid #cbd5e1",
                                  borderRadius: 8,
                                  font: "inherit",
                                }}
                              />
                              <button
                                type="button"
                                className="primary"
                                disabled={
                                  submitting ||
                                  order.status === "Dibatalkan" ||
                                  !(
                                    estimateInputs[order.id]?.date ??
                                    toLocalDateInput(order.estimated_at)
                                  ) ||
                                  !(
                                    estimateInputs[order.id]?.time ??
                                    toLocalTimeInput(order.estimated_at)
                                  )
                                }
                                onClick={() =>
                                  void updateEstimatedCompletion(
                                    order.id,
                                    order.estimated_at,
                                  )
                                }
                                style={{ whiteSpace: "nowrap" }}
                              >
                                Simpan estimasi
                              </button>
                              {order.estimated_at && (
                                <button
                                  type="button"
                                  className="secondary"
                                  disabled={
                                    submitting || order.status === "Dibatalkan"
                                  }
                                  onClick={() =>
                                    void clearEstimatedCompletion(order.id)
                                  }
                                >
                                  Hapus estimasi
                                </button>
                              )}
                            </div>
                          </td>

                          <td>
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "8px",
                              }}
                            >
                              <span
                                className={`payment-pill ${
                                  order.payment_status === "Lunas"
                                    ? "paid"
                                    : "unpaid"
                                }`}
                              >
                                {order.payment_status}
                              </span>

                              {order.payment_status !== "Lunas" && (
                                <button
                                  type="button"
                                  className="primary"
                                  disabled={submitting}
                                  onClick={() =>
                                    void confirmCashPayment(order.id)
                                  }
                                >
                                  {submitting ? "Memproses..." : "Bayar Tunai"}
                                </button>
                              )}

                              {order.payment_status === "Lunas" && (
                                <small>Pembayaran: Tunai / Lunas</small>
                              )}
                            </div>
                          </td>

                          <td>
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "8px",
                                alignItems: "flex-start",
                              }}
                            >
                              {order.status !== "Dibatalkan" ? (
                                <button
                                  type="button"
                                  className="remove-item"
                                  disabled={submitting}
                                  onClick={() => void cancelOrder(order.id)}
                                >
                                  Batalkan
                                </button>
                              ) : (
                                <span className="payment-pill unpaid">
                                  Dibatalkan
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activeSection === "verifikasi-pembayaran" && (
            <section id="verifikasi-pembayaran" className="staff-section-card">
              <div className="staff-section-heading">
                <div>
                  <span className="section-eyebrow">PAYMENT MANAGEMENT</span>

                  <h2>Verifikasi pembayaran</h2>

                  <p>Periksa bukti transfer sebelum melunasi pesanan.</p>
                </div>

                <button
                  type="button"
                  className="secondary"
                  onClick={() => void loadPaymentProofs()}
                  disabled={proofLoading}
                >
                  {proofLoading ? "Memuat..." : "↻ Perbarui"}
                </button>
              </div>

              <div className="order-count">
                {pendingProofCount} bukti menunggu pemeriksaan
              </div>

              {proofError && (
                <div className="empty-orders" role="alert">
                  <b>Bukti pembayaran gagal dimuat</b>
                  <p>{proofError}</p>
                  <p>
                    Periksa izin SELECT pada payment_proofs dan izin membaca
                    objek pada bucket payment-proofs.
                  </p>
                </div>
              )}

              {proofLoading ? (
                <p className="muted">Memuat bukti pembayaran...</p>
              ) : paymentProofs.length === 0 ? (
                <div className="empty-orders">
                  <b>Belum ada bukti pembayaran</b>
                  <p>Bukti transfer pelanggan akan muncul di sini.</p>
                </div>
              ) : (
                <div className="orders-table-wrap">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>PELANGGAN / TIKET</th>
                        <th>METODE</th>
                        <th>JUMLAH</th>
                        <th>BUKTI TRANSFER</th>
                        <th>STATUS</th>
                        <th>AKSI</th>
                      </tr>
                    </thead>

                    <tbody>
                      {paymentProofs.map((proof) => (
                        <tr key={proof.id}>
                          <td>
                            <b>{proof.customer_name ?? "Pelanggan"}</b>

                            <small>
                              {proof.ticket_code ?? "Tiket belum diterbitkan"}
                            </small>

                            <small>{dateFormat(proof.submitted_at)}</small>
                          </td>

                          <td>
                            <b>{proof.method_type ?? "-"}</b>

                            <small>{proof.destination_name ?? "-"}</small>

                            <small>{proof.destination_number ?? "-"}</small>

                            {proof.destination_bank && (
                              <small>{proof.destination_bank}</small>
                            )}
                          </td>

                          <td>{money(proof.total_amount ?? 0)}</td>

                          <td>
                            {proof.image_url ? (
                              <a
                                href={proof.image_url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <img
                                  src={proof.image_url}
                                  alt="Bukti transfer pelanggan"
                                  style={{
                                    width: 110,
                                    height: 110,
                                    objectFit: "cover",
                                    borderRadius: 10,
                                  }}
                                />

                                <small>Lihat gambar</small>
                              </a>
                            ) : (
                              <small>
                                Gambar tidak dapat dibuka. Periksa Storage
                                Policy bucket payment-proofs.
                              </small>
                            )}
                          </td>

                          <td>
                            <span
                              className={`payment-pill ${
                                proof.status === "approved" ? "paid" : "unpaid"
                              }`}
                            >
                              {proof.status === "pending"
                                ? "Menunggu"
                                : proof.status === "approved"
                                  ? "Disetujui"
                                  : "Ditolak"}
                            </span>

                            {proof.rejection_reason && (
                              <small>Alasan: {proof.rejection_reason}</small>
                            )}
                          </td>

                          <td>
                            {proof.status === "pending" ? (
                              <div
                                style={{
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: 8,
                                }}
                              >
                                <button
                                  type="button"
                                  className="primary"
                                  disabled={submitting}
                                  onClick={() => void approvePayment(proof.id)}
                                >
                                  Setujui
                                </button>

                                <button
                                  type="button"
                                  className="remove-item"
                                  disabled={submitting}
                                  onClick={() => void rejectPayment(proof.id)}
                                >
                                  Tolak
                                </button>
                              </div>
                            ) : (
                              <small>Pemeriksaan selesai</small>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activeSection === "pelanggan" && (
            <section id="pelanggan" className="staff-section-card">
              <div className="staff-section-heading">
                <div>
                  <span className="section-eyebrow">CUSTOMER MANAGEMENT</span>

                  <h2>Data pelanggan</h2>

                  <p>Daftar akun pelanggan yang terdaftar di VANTA.</p>
                </div>

                <button
                  type="button"
                  className="secondary"
                  onClick={() => void loadCustomers()}
                  disabled={customerLoading}
                >
                  {customerLoading ? "Memuat..." : "↻ Perbarui"}
                </button>
              </div>

              <div className="order-count">
                {customers.length} pelanggan terdaftar
              </div>

              {customerLoading ? (
                <p className="muted">Mengambil data pelanggan...</p>
              ) : customers.length === 0 ? (
                <div className="empty-orders">
                  <b>Belum ada pelanggan terdaftar</b>

                  <p>Data pelanggan akan muncul setelah akun terdaftar.</p>
                </div>
              ) : (
                <div className="orders-table-wrap">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>NAMA PELANGGAN</th>
                        <th>EMAIL</th>
                        <th>TANGGAL PENDAFTARAN</th>
                        <th>AKSES</th>
                      </tr>
                    </thead>

                    <tbody>
                      {customers.map((customer) => (
                        <tr key={customer.user_id}>
                          <td>
                            <b>{customer.display_name}</b>
                          </td>

                          <td>{customer.email}</td>

                          <td>{dateFormat(customer.registered_at)}</td>

                          <td>
                            <span className="payment-pill paid">Terdaftar</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="tiny">
                Staff hanya dapat melihat data pelanggan. Perubahan akun
                pelanggan hanya dapat dilakukan oleh Admin.
              </p>
            </section>
          )}

          {activeSection === "dashboard" && (
            <footer className="staff-footer">
              VANTA · LaundryUNAI
              <span>Panel operasional petugas · Data Supabase</span>
            </footer>
          )}
        </section>
      </div>
      {showPermanentDeleteModal && (
        <div
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget && !submitting) {
              setShowPermanentDeleteModal(false);
            }
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
            background: "rgba(15, 23, 42, 0.58)",
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="permanent-delete-title"
            style={{
              width: "min(100%, 540px)",
              maxHeight: "85vh",
              overflowY: "auto",
              padding: 24,
              borderRadius: 18,
              background: "#ffffff",
              color: "#172033",
              boxShadow: "0 24px 70px rgba(0,0,0,.25)",
            }}
          >
            <h2
              id="permanent-delete-title"
              style={{ margin: "0 0 8px", color: "#b91c1c" }}
            >
              Hapus pesanan secara permanen
            </h2>
            <p style={{ margin: "0 0 14px", lineHeight: 1.55 }}>
              Kamu memilih <b>{selectedOrderIds.length} pesanan</b>. Hanya
              pesanan dengan pembayaran Lunas yang dapat dipilih untuk dihapus.
              Tindakan ini tidak dapat dibatalkan.
            </p>
            <div
              style={{
                maxHeight: 130,
                overflowY: "auto",
                padding: 12,
                border: "1px solid #e5e7eb",
                borderRadius: 10,
                marginBottom: 16,
              }}
            >
              {orders
                .filter((order) => selectedOrderIds.includes(order.id))
                .map((order) => (
                  <div
                    key={order.id}
                    style={{ padding: "4px 0", fontSize: 13 }}
                  >
                    <b>{order.ticket_code ?? order.id}</b> —{" "}
                    {order.customer_name ?? "Pelanggan"} —{" "}
                    {money(Number(order.total_amount ?? 0))}
                  </div>
                ))}
            </div>
            <label
              htmlFor="permanent-delete-reason"
              style={{ display: "block", fontWeight: 700, marginBottom: 7 }}
            >
              Alasan penghapusan <span style={{ color: "#dc2626" }}>*</span>
            </label>
            <textarea
              id="permanent-delete-reason"
              value={permanentDeleteReason}
              onChange={(event) => setPermanentDeleteReason(event.target.value)}
              placeholder="Contoh: Pesanan duplikat / kesalahan input data..."
              rows={4}
              maxLength={500}
              required
              style={{
                width: "100%",
                boxSizing: "border-box",
                resize: "vertical",
                padding: 12,
                border: "1px solid #cbd5e1",
                borderRadius: 10,
                font: "inherit",
                marginBottom: 6,
              }}
            />
            <small style={{ color: "#64748b" }}>
              {permanentDeleteReason.length}/500 karakter
            </small>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
                flexWrap: "wrap",
                marginTop: 20,
              }}
            >
              <button
                type="button"
                className="secondary"
                disabled={submitting}
                onClick={() => setShowPermanentDeleteModal(false)}
              >
                Kembali
              </button>
              <button
                type="button"
                className="remove-item"
                disabled={
                  submitting ||
                  !permanentDeleteReason.trim() ||
                  selectedOrderIds.length === 0
                }
                onClick={() => void permanentlyDeleteSelectedOrders()}
                style={{
                  background: "#b91c1c",
                  color: "#ffffff",
                  borderColor: "#b91c1c",
                  fontWeight: 700,
                }}
              >
                {submitting
                  ? "Menghapus..."
                  : `Konfirmasi hapus ${selectedOrderIds.length} pesanan`}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
