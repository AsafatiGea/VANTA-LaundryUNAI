"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import ChatInbox from "@/components/chat/ChatInbox";

type Section =
  | "dashboard"
  | "live-chat"
  | "services"
  | "reports"
  | "ratings"
  | "staff"
  | "payments"
  | "logistics"
  | "settings";

type Ticket = {
  id: string;
  ticket_code: string | null;
  customer_name: string | null;
  service_code: string | null;
  total_amount: number | null;
  payment_status: string;
  status: string;
  created_at: string;
};

type Service = {
  service_code: string;
  service_name: string;
  price_per_kg: number | null;
  active: boolean;
};

type ReportPayment = {
  amount: number;
  status: string;
  payment_method: string;
  paid_at: string | null;
  created_at: string;
};

type RatingRow = {
  id: string;
  ticket_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
};

type RatingTicket = {
  id: string;
  ticket_code: string | null;
  customer_name: string | null;
};

type Payment = {
  id: string;
  ticket_id: string | null;
  provider: string;
  payment_method: string;
  amount: number;
  status: string;
  created_at: string;
  paid_at: string | null;
};
type PaymentTicket = {
  id: string;
  ticket_code: string | null;
  customer_name: string | null;
};

type Account = {
  id: string;
  email: string | null;
  display_name: string | null;
  phone: string | null;
  role: string;
  created_at: string;
};

const money = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

export default function AdminPage() {
  // Dashboard
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [paidCount, setPaidCount] = useState(0);
  const [revenue, setRevenue] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  // Navigasi dan tampilan
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [themeReady, setThemeReady] = useState(false);
  const [activeSection, setActiveSection] = useState<Section>("dashboard");
  const [signingOut, setSigningOut] = useState(false);

  // Layanan
  const [rows, setRows] = useState<Service[]>([]);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [serviceActive, setServiceActive] = useState(true);
  const [serviceMessage, setServiceMessage] = useState("");
  const [serviceError, setServiceError] = useState("");
  const [serviceLoading, setServiceLoading] = useState(true);
  const [serviceSaving, setServiceSaving] = useState(false);

  // Laporan operasional
  const [reportTickets, setReportTickets] = useState<
    { id: string; status: string; payment_status: string; created_at: string }[]
  >([]);
  const [reportPayments, setReportPayments] = useState<ReportPayment[]>([]);
  const [reportError, setReportError] = useState("");
  const [reportLoading, setReportLoading] = useState(true);

  // Ulasan pelanggan
  const [ratingRows, setRatingRows] = useState<RatingRow[]>([]);
  const [ratingTickets, setRatingTickets] = useState<
    Record<string, RatingTicket>
  >({});
  const [ratingError, setRatingError] = useState("");
  const [ratingLoading, setRatingLoading] = useState(true);

  // Direktori akun
  const [accountRows, setAccountRows] = useState<Account[]>([]);
  const [accountError, setAccountError] = useState("");
  const [accountLoading, setAccountLoading] = useState(true);

  // Pembuatan akun Staff oleh Admin
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPhone, setStaffPhone] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffCreating, setStaffCreating] = useState(false);
  const [staffError, setStaffError] = useState("");
  const [staffMessage, setStaffMessage] = useState("");

  // Pembayaran
  const [paymentRows, setPaymentRows] = useState<Payment[]>([]);
  const [paymentTickets, setPaymentTickets] = useState<
    Record<string, PaymentTicket>
  >({});
  const [paymentSearch, setPaymentSearch] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [paymentError, setPaymentError] = useState("");
  const [paymentLoading, setPaymentLoading] = useState(true);

  // Pengaturan tarif operasional
  const [pickup, setPickup] = useState("2000");
  const [delivery, setDelivery] = useState("2000");
  const [settingsMessage, setSettingsMessage] = useState("");
  const [settingsError, setSettingsError] = useState("");
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsSaving, setSettingsSaving] = useState(false);

  // Profil akun Admin (Supabase Auth user metadata)
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileAvatarUrl, setProfileAvatarUrl] = useState("");
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [profilePassword, setProfilePassword] = useState("");
  const [profilePasswordConfirm, setProfilePasswordConfirm] = useState("");
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");

  useEffect(() => {
    if (window.matchMedia("(max-width: 800px)").matches) {
      setSidebarOpen(false);
    }

    const savedTheme = window.localStorage.getItem("vanta-theme");
    setDarkMode(savedTheme === "dark");
    setThemeReady(true);

    const sectionFromPath = () => {
      const path = window.location.pathname.replace(/\/+$/, "") || "/admin";
      const pathSections: Record<string, Section> = {
        "/admin": "dashboard",
        "/admin/services": "services",
        "/admin/reports": "reports",
        "/admin/ratings": "ratings",
        "/admin/live-chat": "live-chat",
        "/admin/staff": "staff",
        "/admin/payments": "payments",
        "/admin/logistics": "logistics",
        "/admin/settings": "settings",
      };

      return pathSections[path] ?? "dashboard";
    };

    setActiveSection(sectionFromPath());

    const handlePopState = () => setActiveSection(sectionFromPath());
    window.addEventListener("popstate", handlePopState);

    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadAdminProfile() {
      if (!supabase) {
        setProfileError("Supabase belum dikonfigurasi.");
        setProfileLoading(false);
        return;
      }

      try {
        const { data, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!data.user) throw new Error("Silakan login sebagai Admin.");

        if (cancelled) return;
        setProfileName(
          String(
            data.user.user_metadata?.display_name ??
              data.user.user_metadata?.full_name ??
              "",
          ),
        );
        setProfileEmail(data.user.email ?? "");
        setProfilePhone(String(data.user.user_metadata?.phone ?? ""));
        setProfileAvatarUrl(String(data.user.user_metadata?.avatar_url ?? ""));
        setProfileError("");
      } catch (loadError) {
        if (!cancelled) {
          setProfileError(
            loadError instanceof Error
              ? loadError.message
              : "Profil Admin gagal dimuat.",
          );
        }
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    }

    void loadAdminProfile();
    return () => {
      cancelled = true;
    };
  }, []);

  async function uploadAdminAvatar(file: File) {
    setProfileError("");
    setProfileMessage("");

    if (!supabase) {
      setProfileError("Supabase belum dikonfigurasi.");
      return;
    }
    if (!file.type.startsWith("image/")) {
      setProfileError("File foto harus berupa gambar.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setProfileError("Ukuran foto maksimal 5 MB.");
      return;
    }

    setAvatarUploading(true);
    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) throw new Error("Sesi Admin tidak ditemukan.");

      const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `${authData.user.id}/admin-avatar-${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: true,
          contentType: file.type,
        });
      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);
      const avatarUrl = publicUrlData.publicUrl;

      const { error: metadataError } = await supabase.auth.updateUser({
        data: {
          display_name: profileName.trim(),
          phone: profilePhone.trim(),
          avatar_url: avatarUrl,
        },
      });
      if (metadataError) throw metadataError;

      setProfileAvatarUrl(avatarUrl);
      setProfileMessage(
        "Foto profil berhasil diunggah dan disimpan di Supabase Storage.",
      );
    } catch (uploadError) {
      setProfileError(
        uploadError instanceof Error
          ? uploadError.message
          : "Foto profil gagal diunggah.",
      );
    } finally {
      setAvatarUploading(false);
    }
  }

  async function saveAdminProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError("");
    setProfileMessage("");

    if (!supabase) {
      setProfileError("Supabase belum dikonfigurasi.");
      return;
    }
    if (!profileName.trim() || !profileEmail.trim()) {
      setProfileError("Nama dan email Admin wajib diisi.");
      return;
    }
    if (profilePassword && profilePassword.length < 8) {
      setProfileError("Password baru minimal 8 karakter.");
      return;
    }
    if (profilePassword !== profilePasswordConfirm) {
      setProfileError("Konfirmasi password baru tidak sama.");
      return;
    }

    setProfileSaving(true);
    try {
      const attributes: {
        email?: string;
        password?: string;
        data?: Record<string, string>;
      } = {
        data: {
          display_name: profileName.trim(),
          phone: profilePhone.trim(),
          avatar_url: profileAvatarUrl,
        },
      };

      const currentEmail =
        (await supabase.auth.getUser()).data.user?.email ?? "";
      if (profileEmail.trim().toLowerCase() !== currentEmail.toLowerCase()) {
        attributes.email = profileEmail.trim().toLowerCase();
      }
      if (profilePassword) attributes.password = profilePassword;

      const { error: updateError } = await supabase.auth.updateUser(attributes);
      if (updateError) throw updateError;

      setProfilePassword("");
      setProfilePasswordConfirm("");
      setProfileMessage(
        attributes.email
          ? "Profil berhasil diperbarui. Periksa email untuk konfirmasi perubahan alamat email jika diminta Supabase."
          : "Profil Admin berhasil diperbarui.",
      );
    } catch (updateError) {
      setProfileError(
        updateError instanceof Error
          ? updateError.message
          : "Profil Admin gagal diperbarui.",
      );
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleAdminSignOut() {
    if (!supabase || signingOut) return;

    setSigningOut(true);
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      window.location.replace("/login");
    } catch (signOutError) {
      window.alert(
        signOutError instanceof Error
          ? `Gagal keluar dari akun: ${signOutError.message}`
          : "Gagal keluar dari akun. Silakan coba kembali.",
      );
      setSigningOut(false);
    }
  }

  const navigateSection = (section: Section) => {
    const sectionPaths: Record<Section, string> = {
      dashboard: "/admin",
      services: "/admin/services",
      reports: "/admin/reports",
      ratings: "/admin/ratings",
      "live-chat": "/admin/live-chat",
      staff: "/admin/staff",
      payments: "/admin/payments",
      logistics: "/admin/logistics",
      settings: "/admin/settings",
    };

    const nextPath = sectionPaths[section];
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ adminSection: section }, "", nextPath);
    }
    setActiveSection(section);
    if (window.matchMedia("(max-width: 800px)").matches) {
      setSidebarOpen(false);
    }
  };

  useEffect(() => {
    if (!themeReady) return;

    document.documentElement.dataset.theme = darkMode ? "dark" : "light";

    window.localStorage.setItem("vanta-theme", darkMode ? "dark" : "light");
  }, [darkMode, themeReady]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };

    window.addEventListener("keydown", closeOnEscape);

    return () => {
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  // Memuat data dashboard
  const load = useCallback(async () => {
    if (!supabase) {
      setError("Supabase belum dikonfigurasi.");
      setBusy(false);
      return;
    }

    setBusy(true);
    setError("");

    const { data: auth, error: authError } = await supabase.auth.getUser();

    if (authError) throw authError;

    if (!auth.user) {
      setError("Silakan masuk sebagai Admin.");
      setBusy(false);
      return;
    }

    const { data: role, error: roleError } = await supabase
      .from("staff_profiles")
      .select("role")
      .eq("user_id", auth.user.id)
      .maybeSingle();

    if (roleError) throw roleError;

    if (role?.role !== "admin") {
      setError("Akses Admin diperlukan.");
      setBusy(false);
      return;
    }

    const [ticketsResult, paymentsResult] = await Promise.all([
      supabase
        .from("tickets")
        .select(
          "id,ticket_code,customer_name,service_code,total_amount,payment_status,status,created_at",
        )
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),

      supabase
        .from("payments")
        .select("id,amount,status,payment_method,created_at,paid_at"),
    ]);

    if (ticketsResult.error || paymentsResult.error) {
      throw ticketsResult.error ?? paymentsResult.error;
    }

    const allTickets = ticketsResult.data ?? [];
    const allPayments = paymentsResult.data ?? [];
    const paidPayments = allPayments.filter(
      (payment) => payment.status === "paid",
    );

    setTickets(allTickets);
    setPaidCount(paidPayments.length);

    setRevenue(
      paidPayments.reduce(
        (sum, payment) => sum + Number(payment.amount ?? 0),
        0,
      ),
    );

    setBusy(false);
  }, []);

  useEffect(() => {
    void load().catch((loadError: unknown) => {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Data dashboard gagal dimuat.",
      );

      setBusy(false);
    });
  }, [load]);

  // Memuat katalog layanan
  const loadServices = useCallback(async () => {
    if (!supabase) {
      throw new Error("Supabase belum dikonfigurasi.");
    }

    const { data: auth, error: authError } = await supabase.auth.getUser();

    if (authError) throw authError;

    if (!auth.user) {
      throw new Error("Login Admin diperlukan.");
    }

    const { data: profile, error: profileError } = await supabase
      .from("staff_profiles")
      .select("role")
      .eq("user_id", auth.user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (profile?.role !== "admin") {
      throw new Error("Akses Admin diperlukan.");
    }

    const { data, error: queryError } = await supabase
      .from("service_catalog")
      .select("service_code,service_name,price_per_kg,active")
      .order("service_name");

    if (queryError) throw queryError;

    setRows(data ?? []);
    setServiceLoading(false);
  }, []);

  useEffect(() => {
    void loadServices().catch((loadError: unknown) => {
      setServiceError(
        loadError instanceof Error
          ? loadError.message
          : "Katalog layanan gagal dimuat.",
      );

      setServiceLoading(false);
    });
  }, [loadServices]);

  // Menambahkan layanan
  async function saveService(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setServiceError("");
    setServiceMessage("");

    if (!supabase) {
      setServiceError("Supabase belum dikonfigurasi.");
      return;
    }

    const numericPrice = Number(price);

    if (!code.trim() || !name.trim()) {
      setServiceError("Kode dan nama layanan wajib diisi.");
      return;
    }

    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setServiceError("Tarif harus berupa angka nol atau lebih.");
      return;
    }

    setServiceSaving(true);

    try {
      const { error: saveError } = await supabase.rpc("admin_upsert_service", {
        p_service_code: code.trim().toUpperCase(),
        p_service_name: name.trim(),
        p_price_per_kg: numericPrice,
        p_active: serviceActive,
      });

      if (saveError) throw saveError;

      setServiceMessage("Layanan berhasil disimpan ke katalog Supabase.");

      setCode("");
      setName("");
      setPrice("");
      setServiceActive(true);

      await loadServices();
    } catch (saveError) {
      setServiceError(
        saveError instanceof Error
          ? saveError.message
          : "Layanan gagal disimpan.",
      );
    } finally {
      setServiceSaving(false);
    }
  }

  // Mengubah tarif layanan
  async function editService(row: Service) {
    if (!supabase) {
      setServiceError("Supabase belum dikonfigurasi.");
      return;
    }

    const next = window.prompt(
      `Ubah tarif per kg untuk ${row.service_name} (Rp)`,
      String(row.price_per_kg ?? 0),
    );

    if (next === null) return;

    const numericPrice = Number(next);

    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setServiceError("Tarif harus berupa angka nol atau lebih.");
      return;
    }

    setServiceError("");
    setServiceMessage("");

    try {
      const { error: updateError } = await supabase.rpc(
        "admin_upsert_service",
        {
          p_service_code: row.service_code,
          p_service_name: row.service_name,
          p_price_per_kg: numericPrice,
          p_active: row.active,
        },
      );

      if (updateError) throw updateError;

      setServiceMessage(`Tarif ${row.service_name} berhasil diperbarui.`);

      await loadServices();
    } catch (updateError) {
      setServiceError(
        updateError instanceof Error
          ? updateError.message
          : "Tarif gagal diperbarui.",
      );
    }
  }

  // Memuat laporan operasional
  const loadReports = useCallback(async () => {
    if (!supabase) throw new Error("Supabase belum dikonfigurasi.");

    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!auth.user) throw new Error("Login Admin diperlukan.");

    const { data: role, error: roleError } = await supabase
      .from("staff_profiles")
      .select("role")
      .eq("user_id", auth.user.id)
      .maybeSingle();

    if (roleError) throw roleError;
    if (role?.role !== "admin") throw new Error("Akses Admin diperlukan.");

    const [ticketsResult, paymentsResult] = await Promise.all([
      supabase
        .from("tickets")
        .select("id,status,payment_status,created_at")
        .is("deleted_at", null),
      supabase
        .from("payments")
        .select("amount,status,payment_method,paid_at,created_at"),
    ]);

    if (ticketsResult.error || paymentsResult.error) {
      throw ticketsResult.error ?? paymentsResult.error;
    }

    setReportTickets(ticketsResult.data ?? []);
    setReportPayments((paymentsResult.data ?? []) as ReportPayment[]);
    setReportLoading(false);
    setReportError("");
  }, []);

  useEffect(() => {
    void loadReports().catch((loadError: unknown) => {
      setReportError(
        loadError instanceof Error
          ? loadError.message
          : "Laporan tidak dapat dimuat.",
      );
      setReportLoading(false);
    });
  }, [loadReports]);

  // Memuat ulasan pelanggan
  const loadRatings = useCallback(async () => {
    if (!supabase) throw new Error("Supabase belum dikonfigurasi.");

    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!auth.user) throw new Error("Login Admin diperlukan.");

    const { data: profile, error: profileError } = await supabase
      .from("staff_profiles")
      .select("role")
      .eq("user_id", auth.user.id)
      .maybeSingle();

    if (profileError) throw profileError;
    if (profile?.role !== "admin") {
      throw new Error("Halaman ini hanya dapat diakses Admin.");
    }

    const { data, error: ratingsQueryError } = await supabase
      .from("customer_ratings")
      .select("id,ticket_id,user_id,rating,comment,created_at")
      .order("created_at", { ascending: false });

    if (ratingsQueryError) throw ratingsQueryError;

    const ratingData = (data ?? []) as RatingRow[];
    const ticketIds = [...new Set(ratingData.map((item) => item.ticket_id))];

    const { data: related, error: ticketsQueryError } = ticketIds.length
      ? await supabase
          .from("tickets")
          .select("id,ticket_code,customer_name")
          .in("id", ticketIds)
      : { data: [], error: null };

    if (ticketsQueryError) throw ticketsQueryError;

    const ticketMap: Record<string, RatingTicket> = {};
    (related ?? []).forEach((ticket) => {
      ticketMap[ticket.id] = ticket as RatingTicket;
    });

    setRatingTickets(ticketMap);
    setRatingRows(ratingData);
    setRatingError("");
    setRatingLoading(false);
  }, []);

  useEffect(() => {
    void loadRatings().catch((loadError: unknown) => {
      setRatingError(
        loadError instanceof Error ? loadError.message : "Rating gagal dimuat.",
      );
      setRatingLoading(false);
    });
  }, [loadRatings]);

  // Memuat direktori akun
  const loadAccounts = useCallback(async () => {
    setAccountLoading(true);
    if (!supabase) throw new Error("Supabase belum dikonfigurasi.");

    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!auth.user) throw new Error("Login Admin diperlukan.");

    const { data: profile, error: profileError } = await supabase
      .from("staff_profiles")
      .select("role")
      .eq("user_id", auth.user.id)
      .maybeSingle();

    if (profileError) throw profileError;
    if (profile?.role !== "admin") {
      throw new Error("Direktori akun hanya dapat diakses Admin.");
    }

    const { data, error: queryError } = await supabase.rpc(
      "admin_list_accounts",
    );
    if (queryError) throw queryError;

    setAccountRows((data ?? []) as Account[]);
    setAccountError("");
    setAccountLoading(false);
  }, []);

  useEffect(() => {
    void loadAccounts().catch((loadError: unknown) => {
      setAccountError(
        loadError instanceof Error
          ? loadError.message
          : "Direktori akun gagal dimuat.",
      );
      setAccountLoading(false);
    });
  }, [loadAccounts]);

  // Memuat transaksi pembayaran
  const loadPayments = useCallback(async () => {
    if (!supabase) {
      setPaymentError("Supabase belum dikonfigurasi.");
      setPaymentLoading(false);
      return;
    }

    setPaymentLoading(true);
    setPaymentError("");

    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Login Admin diperlukan.");

      const { data: profile, error: profileError } = await supabase
        .from("staff_profiles")
        .select("role")
        .eq("user_id", auth.user.id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (profile?.role !== "admin") throw new Error("Akses Admin diperlukan.");

      const { data, error: paymentQueryError } = await supabase
        .from("payments")
        .select(
          "id,ticket_id,provider,payment_method,amount,status,created_at,paid_at",
        )
        .order("created_at", { ascending: false });

      if (paymentQueryError) throw paymentQueryError;

      const payments = (data ?? []) as Payment[];
      setPaymentRows(payments);

      const ticketIds = [
        ...new Set(
          payments
            .map((payment) => payment.ticket_id)
            .filter((id): id is string => Boolean(id)),
        ),
      ];

      if (ticketIds.length === 0) {
        setPaymentTickets({});
        return;
      }

      const { data: ticketData, error: ticketError } = await supabase
        .from("tickets")
        .select("id,ticket_code,customer_name")
        .in("id", ticketIds);

      if (ticketError) throw ticketError;

      setPaymentTickets(
        Object.fromEntries(
          ((ticketData ?? []) as PaymentTicket[]).map((ticket) => [
            ticket.id,
            ticket,
          ]),
        ),
      );
    } catch (loadError) {
      setPaymentError(
        loadError instanceof Error
          ? loadError.message
          : "Pembayaran gagal dimuat.",
      );
    } finally {
      setPaymentLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const loadSettings = useCallback(async () => {
    if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!auth.user) throw new Error("Login Admin diperlukan.");
    const { data: profile, error: profileError } = await supabase
      .from("staff_profiles")
      .select("role")
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (profile?.role !== "admin") throw new Error("Akses Admin diperlukan.");
    const { data, error: queryError } = await supabase
      .from("operational_pricing")
      .select("pickup_fee,delivery_fee")
      .eq("singleton", true)
      .single();
    if (queryError) throw queryError;
    setPickup(String(data.pickup_fee));
    setDelivery(String(data.delivery_fee));
    setSettingsError("");
    setSettingsLoading(false);
  }, []);

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSettingsMessage("");
    setSettingsError("");
    if (!supabase) {
      setSettingsError("Supabase belum dikonfigurasi.");
      return;
    }
    const pickupValue = Number(pickup);
    const deliveryValue = Number(delivery);
    if (
      !Number.isFinite(pickupValue) ||
      pickupValue < 0 ||
      !Number.isFinite(deliveryValue) ||
      deliveryValue < 0
    ) {
      setSettingsError("Tarif harus berupa angka nol atau lebih.");
      return;
    }
    setSettingsSaving(true);
    try {
      const { error: saveError } = await supabase.rpc(
        "admin_set_operational_pricing",
        { p_pickup_fee: pickupValue, p_delivery_fee: deliveryValue },
      );
      if (saveError) throw saveError;
      setSettingsMessage("Tarif logistik tersimpan di Supabase.");
    } catch (saveError) {
      setSettingsError(
        saveError instanceof Error
          ? saveError.message
          : "Tarif gagal disimpan.",
      );
    } finally {
      setSettingsSaving(false);
    }
  }

  useEffect(() => {
    void loadSettings().catch((loadError: unknown) => {
      setSettingsError(
        loadError instanceof Error
          ? loadError.message
          : "Pengaturan gagal dimuat.",
      );
      setSettingsLoading(false);
    });
  }, [loadSettings]);

  const paidPayments = paymentRows.filter(
    (payment) => payment.status === "paid",
  );
  const pendingPayments = paymentRows.filter(
    (payment) => payment.status === "pending",
  );

  const paidPaymentTotal = paidPayments.reduce(
    (sum, payment) => sum + Number(payment.amount ?? 0),
    0,
  );

  const pendingPaymentTotal = pendingPayments.reduce(
    (sum, payment) => sum + Number(payment.amount ?? 0),
    0,
  );

  const filteredPayments = paymentRows.filter((payment) => {
    const ticket = paymentTickets[payment.ticket_id ?? ""];
    const matchesStatus =
      paymentStatus === "all" || payment.status === paymentStatus;
    const searchText = [
      ticket?.customer_name ?? "",
      ticket?.ticket_code ?? "",
      payment.payment_method ?? "",
      payment.provider ?? "",
    ]
      .join(" ")
      .toLowerCase();

    return (
      matchesStatus && searchText.includes(paymentSearch.trim().toLowerCase())
    );
  });

  async function createStaff(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStaffError("");
    setStaffMessage("");

    if (!supabase) {
      setStaffError("Supabase belum dikonfigurasi.");
      return;
    }

    const cleanName = staffName.trim();
    const cleanEmail = staffEmail.trim().toLowerCase();
    const cleanPhone = staffPhone.trim();
    if (!cleanName || !cleanEmail || staffPassword.length < 8) {
      setStaffError(
        "Nama, email, dan password minimal 8 karakter wajib diisi.",
      );
      return;
    }

    setStaffCreating(true);
    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const accessToken = sessionData.session?.access_token;
      if (!accessToken)
        throw new Error("Sesi Admin tidak ditemukan. Silakan login kembali.");

      const response = await fetch("/api/admin/staff", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          displayName: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          password: staffPassword,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(result.error || "Akun Staff gagal dibuat.");

      setStaffMessage(
        `Akun Staff untuk ${cleanName} berhasil dibuat. Berikan email dan password awal kepada petugas tersebut secara pribadi.`,
      );
      setStaffName("");
      setStaffEmail("");
      setStaffPhone("");
      setStaffPassword("");
      await loadAccounts();
    } catch (createError) {
      setStaffError(
        createError instanceof Error
          ? createError.message
          : "Akun Staff gagal dibuat.",
      );
    } finally {
      setStaffCreating(false);
    }
  }

  const active = tickets.filter(
    (ticket) => !["Selesai", "Diambil", "Dibatalkan"].includes(ticket.status),
  ).length;

  const unpaid = tickets.filter(
    (ticket) =>
      ticket.payment_status !== "Lunas" && ticket.status !== "Dibatalkan",
  ).length;

  const stats = [
    { label: "Total pesanan", value: tickets.length, tone: "blue" },
    { label: "Pesanan aktif", value: active, tone: "green" },
    { label: "Belum lunas", value: unpaid, tone: "orange" },
    { label: "Pembayaran lunas", value: paidCount, tone: "gold" },
  ];

  // Analitik manajemen: dihitung dari tiket, pembayaran, akun, layanan, dan ulasan.
  const completedOrders = tickets.filter((ticket) =>
    ["selesai", "diambil"].includes(ticket.status.toLowerCase()),
  ).length;
  const cancelledOrders = tickets.filter((ticket) =>
    ["dibatalkan", "batal", "cancelled", "canceled"].includes(
      ticket.status.toLowerCase(),
    ),
  ).length;
  const paidRevenueThisMonth = paymentRows
    .filter((payment) => {
      if (payment.status !== "paid") return false;
      const paidDate = new Date(payment.paid_at ?? payment.created_at);
      const now = new Date();
      return (
        paidDate.getFullYear() === now.getFullYear() &&
        paidDate.getMonth() === now.getMonth()
      );
    })
    .reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0);
  const outstandingAmount = pendingPayments.reduce(
    (sum, payment) => sum + Number(payment.amount ?? 0),
    0,
  );
  const staffAccountCount = accountRows.filter(
    (account) => account.role.toLowerCase() === "staff",
  ).length;
  const userAccountCount = accountRows.filter((account) =>
    ["user", "customer", "pelanggan"].includes(
      (account.role ?? "").toLowerCase(),
    ),
  ).length;
  const averageRating = ratingRows.length
    ? ratingRows.reduce((sum, rating) => sum + Number(rating.rating ?? 0), 0) /
      ratingRows.length
    : 0;
  const orderStatusSummary = [
    ...new Set(tickets.map((ticket) => ticket.status || "Tidak diketahui")),
  ]
    .map((status) => ({
      status,
      count: tickets.filter((ticket) => ticket.status === status).length,
    }))
    .sort((a, b) => b.count - a.count);
  const serviceDemand = [
    ...new Set(tickets.map((ticket) => ticket.service_code || "Tidak dicatat")),
  ]
    .map((service) => ({
      service,
      count: tickets.filter(
        (ticket) => (ticket.service_code || "Tidak dicatat") === service,
      ).length,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const maxServiceDemand = Math.max(
    1,
    ...serviceDemand.map((item) => item.count),
  );
  const cancellationRate = tickets.length
    ? (cancelledOrders / tickets.length) * 100
    : 0;

  const activeServiceCount = rows.filter((row) => row.active).length;

  const inactiveServiceCount = rows.length - activeServiceCount;

  const sectionTitle = {
    dashboard: "Dashboard",
    "live-chat": "Live Chat",
    services: "Layanan & Harga",
    reports: "Laporan Operasional",
    ratings: "Ulasan Pelanggan",
    staff: "Tambah Staff",
    payments: "Manajemen Pembayaran",
    logistics: "Biaya Logistik per Pesanan",
    settings: "Pengaturan Admin",
  }[activeSection];

  const sectionDescription = {
    dashboard: "Ringkasan dan pemantauan operasional laundry.",
    "live-chat": "Inbox dan moderasi percakapan pelanggan VANTA.",
    services: "Kelola katalog layanan dan tarif laundry.",
    reports: "Ringkasan tiket dan pembayaran dari database Supabase.",
    ratings: "Penilaian dan komentar pelanggan VANTA Laundry.",
    staff: "Buat akun petugas VANTA yang hanya dapat didaftarkan oleh Admin.",
    payments: "Pantau transaksi dan status pembayaran pelanggan.",
    logistics: "Atur biaya penjemputan dan pengantaran untuk setiap pesanan.",
    settings: "Kelola informasi profil dan keamanan akun Admin.",
  }[activeSection];

  return (
    <main className={`admin-page${sidebarOpen ? "" : " sidebar-closed"}`}>
      {/* SIDEBAR UTAMA ADMIN */}
      <aside id="vanta-admin-sidebar" className="admin-sidebar">
        <Link href="/admin" className="admin-sidebar-brand">
          <span className="admin-brand-mark">V</span>

          <span>
            <strong>VANTA</strong>
            <small>ADMINISTRATION</small>
          </span>
        </Link>

        <div
          className="admin-sidebar-section"
          style={{ display: "flex", flexDirection: "column", gap: 4 }}
        >
          <span
            className="admin-sidebar-label"
            style={{
              display: "block",
              margin: "0 0 7px",
              padding: "0 10px",
              color: "#91a0aa",
              fontSize: 9,
              fontWeight: 800,
              letterSpacing: "1.05px",
              lineHeight: 1.4,
            }}
          >
            MENU UTAMA
          </span>
          <button
            type="button"
            className={`admin-sidebar-link${activeSection === "dashboard" ? " active" : ""}`}
            onClick={() => navigateSection("dashboard")}
            aria-current={activeSection === "dashboard" ? "page" : undefined}
          >
            <span aria-hidden="true">▦</span>
            Dashboard
          </button>
        </div>

        <div
          className="admin-sidebar-section admin-sidebar-group"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            marginTop: 17,
          }}
        >
          <span
            className="admin-sidebar-label"
            style={{
              display: "block",
              margin: "0 0 7px",
              padding: "0 10px",
              color: "#91a0aa",
              fontSize: 9,
              fontWeight: 800,
              letterSpacing: "1.05px",
              lineHeight: 1.4,
            }}
          >
            OPERASIONAL
          </span>
          <button
            type="button"
            className={`admin-sidebar-link${activeSection === "services" ? " active" : ""}`}
            onClick={() => navigateSection("services")}
            aria-current={activeSection === "services" ? "page" : undefined}
          >
            <span aria-hidden="true">▤</span>
            Layanan &amp; Harga
          </button>
          <button
            type="button"
            className={`admin-sidebar-link${activeSection === "payments" ? " active" : ""}`}
            onClick={() => navigateSection("payments")}
            aria-current={activeSection === "payments" ? "page" : undefined}
          >
            <span aria-hidden="true">◈</span>
            Pembayaran
          </button>
          <button
            type="button"
            className={`admin-sidebar-link${activeSection === "reports" ? " active" : ""}`}
            onClick={() => navigateSection("reports")}
            aria-current={activeSection === "reports" ? "page" : undefined}
          >
            <span aria-hidden="true">▥</span>
            Laporan
          </button>
        </div>

        <div
          className="admin-sidebar-section admin-sidebar-group"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            marginTop: 17,
          }}
        >
          <span
            className="admin-sidebar-label"
            style={{
              display: "block",
              margin: "0 0 7px",
              padding: "0 10px",
              color: "#91a0aa",
              fontSize: 9,
              fontWeight: 800,
              letterSpacing: "1.05px",
              lineHeight: 1.4,
            }}
          >
            PELAYANAN PELANGGAN
          </span>
          <button
            type="button"
            className={`admin-sidebar-link${activeSection === "live-chat" ? " active" : ""}`}
            onClick={() => navigateSection("live-chat")}
            aria-current={activeSection === "live-chat" ? "page" : undefined}
          >
            <span aria-hidden="true">◎</span>
            Live Chat
          </button>
          <button
            type="button"
            className={`admin-sidebar-link${activeSection === "ratings" ? " active" : ""}`}
            onClick={() => navigateSection("ratings")}
            aria-current={activeSection === "ratings" ? "page" : undefined}
          >
            <span aria-hidden="true">☆</span>
            Ulasan Pelanggan
          </button>
        </div>

        <div
          className="admin-sidebar-section admin-sidebar-group"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            marginTop: 17,
          }}
        >
          <span
            className="admin-sidebar-label"
            style={{
              display: "block",
              margin: "0 0 7px",
              padding: "0 10px",
              color: "#91a0aa",
              fontSize: 9,
              fontWeight: 800,
              letterSpacing: "1.05px",
              lineHeight: 1.4,
            }}
          >
            MANAJEMEN PENGGUNA
          </span>
          <button
            type="button"
            className={`admin-sidebar-link${activeSection === "staff" ? " active" : ""}`}
            onClick={() => navigateSection("staff")}
            aria-current={activeSection === "staff" ? "page" : undefined}
          >
            <span aria-hidden="true">♧</span>
            Tambah Staff
          </button>
        </div>

        <div
          className="admin-sidebar-section admin-sidebar-group"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            marginTop: 17,
          }}
        >
          <span
            className="admin-sidebar-label"
            style={{
              display: "block",
              margin: "0 0 7px",
              padding: "0 10px",
              color: "#91a0aa",
              fontSize: 9,
              fontWeight: 800,
              letterSpacing: "1.05px",
              lineHeight: 1.4,
            }}
          >
            KONFIGURASI
          </span>
          <button
            type="button"
            className={`admin-sidebar-link${activeSection === "logistics" ? " active" : ""}`}
            onClick={() => navigateSection("logistics")}
            aria-current={activeSection === "logistics" ? "page" : undefined}
          >
            <span aria-hidden="true">↗</span>
            Biaya Logistik per Pesanan
          </button>
          <button
            type="button"
            className={`admin-sidebar-link${activeSection === "settings" ? " active" : ""}`}
            onClick={() => navigateSection("settings")}
            aria-current={activeSection === "settings" ? "page" : undefined}
          >
            <span aria-hidden="true">⚙</span>
            Pengaturan Admin
          </button>
        </div>

        <div className="admin-sidebar-bottom">
          <div className="admin-sidebar-user">
            <span className="admin-sidebar-avatar">
              {profileAvatarUrl ? (
                <img src={profileAvatarUrl} alt="Foto profil Admin" />
              ) : (
                profileName.trim().charAt(0).toUpperCase() || "A"
              )}
            </span>

            <span>
              <strong>{profileName.trim() || "Administrator"}</strong>
              <small>{profileEmail || "VANTA ADMIN"}</small>
            </span>
          </div>

          <button
            type="button"
            className="admin-sidebar-logout"
            onClick={() => void handleAdminSignOut()}
            disabled={signingOut}
          >
            <span aria-hidden="true">↪</span>
            {signingOut ? "Keluar..." : "Keluar dari akun"}
          </button>
        </div>
      </aside>

      {/* OVERLAY: klik area di luar sidebar untuk menutup menu pada mobile */}
      {sidebarOpen && (
        <button
          type="button"
          className="admin-sidebar-backdrop"
          aria-label="Tutup menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* KONTEN UTAMA ADMIN */}
      <section className="admin-main" aria-label="Dashboard Admin">
        <header className="admin-topbar">
          <div className="admin-topbar-copy">
            <span className="admin-top-label">VANTA / ADMIN</span>
            <h1>{sectionTitle}</h1>
            <p>{sectionDescription}</p>
          </div>

          <div className="admin-topbar-actions">
            <span className="admin-data-indicator">
              <span className="admin-data-indicator-dot" />
              Data aktif Supabase
            </span>

            <button
              type="button"
              className="vanta-theme-toggle admin-desktop-theme-toggle"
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
              className="vanta-menu-toggle admin-menu-toggle"
              onClick={() => setSidebarOpen((value) => !value)}
              aria-expanded={sidebarOpen}
              aria-controls="vanta-admin-sidebar"
              aria-label={sidebarOpen ? "Tutup menu" : "Buka menu"}
              title={sidebarOpen ? "Tutup menu" : "Buka menu"}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </header>

        {/* TAB LIVE CHAT */}
        {activeSection === "live-chat" && (
          <section className="admin-chat-content" aria-label="Live Chat Admin">
            <ChatInbox />
          </section>
        )}

        {/* TAB LAYANAN */}
        {activeSection === "services" && (
          <div className="services-content">
            {serviceMessage && (
              <div className="services-feedback success" role="status">
                <span>✓</span>
                {serviceMessage}
              </div>
            )}

            {serviceError && (
              <div className="services-feedback error" role="alert">
                <span>!</span>
                {serviceError}
              </div>
            )}

            <section className="services-overview">
              <article className="services-summary-card">
                <span>Total layanan</span>
                <strong>{serviceLoading ? "…" : rows.length}</strong>
                <small>Seluruh katalog layanan</small>
              </article>

              <article className="services-summary-card">
                <span>Layanan aktif</span>
                <strong>{serviceLoading ? "…" : activeServiceCount}</strong>
                <small>Tersedia untuk pesanan baru</small>
              </article>

              <article className="services-summary-card">
                <span>Layanan nonaktif</span>
                <strong>{serviceLoading ? "…" : inactiveServiceCount}</strong>
                <small>Tidak tersedia untuk pesanan baru</small>
              </article>
            </section>

            <section className="admin-panel services-panel">
              <div className="admin-panel-heading">
                <div>
                  <span className="admin-section-eyebrow">
                    SERVICE MANAGEMENT
                  </span>

                  <h2>Tambah layanan</h2>

                  <p>Masukkan informasi layanan baru ke katalog laundry.</p>
                </div>
              </div>

              <form onSubmit={saveService} className="services-form">
                <div className="services-form-grid">
                  <label>
                    Kode layanan
                    <input
                      required
                      value={code}
                      onChange={(event) =>
                        setCode(event.target.value.toUpperCase())
                      }
                      placeholder="Contoh: REG"
                    />
                  </label>

                  <label>
                    Nama layanan
                    <input
                      required
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Contoh: Reguler"
                    />
                  </label>

                  <label>
                    Tarif per kg (Rp)
                    <input
                      required
                      type="number"
                      min="0"
                      step="1"
                      value={price}
                      onChange={(event) => setPrice(event.target.value)}
                      placeholder="Masukkan tarif"
                    />
                  </label>
                </div>

                <label className="services-checkbox">
                  <input
                    type="checkbox"
                    checked={serviceActive}
                    onChange={(event) => setServiceActive(event.target.checked)}
                  />

                  <span>Aktif untuk pesanan baru</span>
                </label>

                <div className="services-form-actions">
                  <button
                    type="submit"
                    className="services-save-button"
                    disabled={serviceSaving}
                  >
                    {serviceSaving ? "Menyimpan…" : "Simpan layanan"}

                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </form>
            </section>

            <section className="admin-panel services-panel">
              <div className="admin-panel-heading">
                <div>
                  <span className="admin-section-eyebrow">SERVICE CATALOG</span>

                  <h2>Daftar layanan</h2>

                  <p>Daftar layanan dan tarif yang tersimpan di Supabase.</p>
                </div>

                <span className="services-total-badge">
                  {serviceLoading ? "Memuat…" : `${rows.length} layanan`}
                </span>
              </div>

              {serviceLoading ? (
                <div className="services-empty">Memuat katalog layanan…</div>
              ) : rows.length === 0 ? (
                <div className="services-empty">
                  <strong>Belum ada layanan</strong>
                  <span>Tambahkan layanan melalui formulir di atas.</span>
                </div>
              ) : (
                <div className="services-table-wrap">
                  <table className="services-table">
                    <thead>
                      <tr>
                        <th>Kode</th>
                        <th>Nama layanan</th>
                        <th>Tarif per kg</th>
                        <th>Status</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>

                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.service_code}>
                          <td>
                            <span className="services-code">
                              {row.service_code}
                            </span>
                          </td>

                          <td>
                            <strong>{row.service_name}</strong>
                          </td>

                          <td className="services-price">
                            Rp
                            {Number(row.price_per_kg ?? 0).toLocaleString(
                              "id-ID",
                            )}
                            <small>/kg</small>
                          </td>

                          <td>
                            <span
                              className={`services-status ${
                                row.active ? "is-active" : "is-inactive"
                              }`}
                            >
                              {row.active ? "Aktif" : "Nonaktif"}
                            </span>
                          </td>

                          <td>
                            <button
                              type="button"
                              className="services-edit-button"
                              onClick={() => void editService(row)}
                            >
                              Ubah tarif
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB LAPORAN */}
        {activeSection === "reports" && (
          <div className="reports-content">
            {reportError && (
              <div className="reports-alert" role="alert">
                <strong>Informasi</strong>
                <span>{reportError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setReportLoading(true);
                    void loadReports().catch((loadError: unknown) => {
                      setReportError(
                        loadError instanceof Error
                          ? loadError.message
                          : "Laporan tidak dapat dimuat.",
                      );
                      setReportLoading(false);
                    });
                  }}
                >
                  Coba lagi
                </button>
              </div>
            )}

            {reportLoading ? (
              <div className="reports-empty">Memuat laporan operasional…</div>
            ) : (
              <>
                <section className="reports-summary">
                  <article className="reports-summary-card">
                    <span>Pesanan tersimpan</span>
                    <strong>
                      {reportTickets.length.toLocaleString("id-ID")}
                    </strong>
                    <small>Seluruh tiket aktif</small>
                  </article>
                  <article className="reports-summary-card">
                    <span>Pesanan lunas</span>
                    <strong>
                      {reportTickets
                        .filter((ticket) => ticket.payment_status === "Lunas")
                        .length.toLocaleString("id-ID")}
                    </strong>
                    <small>Berdasarkan status tiket</small>
                  </article>
                  <article className="reports-summary-card">
                    <span>Transaksi terverifikasi</span>
                    <strong>
                      {reportPayments
                        .filter((payment) => payment.status === "paid")
                        .length.toLocaleString("id-ID")}
                    </strong>
                    <small>Pembayaran berstatus paid</small>
                  </article>
                  <article className="reports-summary-card reports-revenue-card">
                    <span>Pendapatan terverifikasi</span>
                    <strong>
                      {money(
                        reportPayments
                          .filter((payment) => payment.status === "paid")
                          .reduce(
                            (sum, payment) => sum + Number(payment.amount),
                            0,
                          ),
                      )}
                    </strong>
                    <small>Akumulasi pembayaran lunas</small>
                  </article>
                </section>

                <section className="reports-bottom-grid">
                  <article className="admin-panel reports-card">
                    <div className="admin-panel-heading">
                      <div>
                        <span className="admin-section-eyebrow">
                          ORDER REPORT
                        </span>
                        <h2>Status pesanan</h2>
                        <p>Jumlah tiket berdasarkan status saat ini.</p>
                      </div>
                    </div>
                    {(() => {
                      const counts = [
                        ...new Set(
                          reportTickets.map((ticket) => ticket.status),
                        ),
                      ]
                        .sort()
                        .map((status) => ({
                          status,
                          count: reportTickets.filter(
                            (ticket) => ticket.status === status,
                          ).length,
                        }));
                      return counts.length ? (
                        <div className="reports-list">
                          {counts.map((item) => (
                            <div className="reports-list-row" key={item.status}>
                              <span>{item.status || "Tidak dicatat"}</span>
                              <strong>
                                {item.count.toLocaleString("id-ID")}
                              </strong>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="reports-empty">Belum ada pesanan.</div>
                      );
                    })()}
                  </article>

                  <article className="admin-panel reports-card">
                    <div className="admin-panel-heading">
                      <div>
                        <span className="admin-section-eyebrow">
                          PAYMENT REPORT
                        </span>
                        <h2>Metode pembayaran lunas</h2>
                        <p>
                          Rincian transaksi terverifikasi berdasarkan metode.
                        </p>
                      </div>
                    </div>
                    {(() => {
                      const paidPayments = reportPayments.filter(
                        (payment) => payment.status === "paid",
                      );
                      const methods = [
                        ...new Set(
                          paidPayments.map((payment) => payment.payment_method),
                        ),
                      ]
                        .sort()
                        .map((method) => {
                          const items = paidPayments.filter(
                            (payment) => payment.payment_method === method,
                          );
                          return {
                            method,
                            count: items.length,
                            amount: items.reduce(
                              (sum, payment) => sum + Number(payment.amount),
                              0,
                            ),
                          };
                        });
                      return methods.length ? (
                        <div className="reports-list">
                          {methods.map((item) => (
                            <div
                              className="reports-method-row"
                              key={item.method}
                            >
                              <div>
                                <strong>
                                  {item.method || "Tidak dicatat"}
                                </strong>
                                <small>{item.count} transaksi</small>
                              </div>
                              <b>{money(item.amount)}</b>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="reports-empty">
                          Belum ada transaksi lunas.
                        </div>
                      );
                    })()}
                  </article>
                </section>
              </>
            )}
          </div>
        )}

        {/* TAB ULASAN PELANGGAN */}
        {activeSection === "ratings" && (
          <div className="ratings-content">
            {ratingError && (
              <div className="ratings-alert" role="alert">
                <strong>Informasi</strong>
                <span>{ratingError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setRatingLoading(true);
                    void loadRatings().catch((loadError: unknown) => {
                      setRatingError(
                        loadError instanceof Error
                          ? loadError.message
                          : "Rating gagal dimuat.",
                      );
                      setRatingLoading(false);
                    });
                  }}
                >
                  Coba lagi
                </button>
              </div>
            )}

            {ratingLoading ? (
              <div className="ratings-empty">Memuat ulasan pelanggan…</div>
            ) : (
              <>
                <section className="ratings-summary">
                  <article className="ratings-summary-card">
                    <span>Total ulasan</span>
                    <strong>{ratingRows.length.toLocaleString("id-ID")}</strong>
                    <small>Seluruh rating pelanggan</small>
                  </article>
                  <article className="ratings-summary-card">
                    <span>Rata-rata rating</span>
                    <strong>
                      {ratingRows.length
                        ? (
                            ratingRows.reduce(
                              (sum, row) => sum + Number(row.rating || 0),
                              0,
                            ) / ratingRows.length
                          ).toFixed(1)
                        : "0.0"}{" "}
                      <small className="ratings-out-of">/ 5</small>
                    </strong>
                    <small>Nilai rata-rata penilaian</small>
                  </article>
                  <article className="ratings-summary-card">
                    <span>Rating 5 bintang</span>
                    <strong>
                      {ratingRows
                        .filter((row) => Number(row.rating) === 5)
                        .length.toLocaleString("id-ID")}
                    </strong>
                    <small>Ulasan dengan nilai tertinggi</small>
                  </article>
                </section>

                <section className="admin-panel ratings-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <span className="admin-section-eyebrow">
                        CUSTOMER FEEDBACK
                      </span>
                      <h2>Daftar ulasan pelanggan</h2>
                      <p>Rating dan komentar yang dikirim oleh pelanggan.</p>
                    </div>
                    <span className="ratings-count">
                      {ratingRows.length.toLocaleString("id-ID")} ulasan
                    </span>
                  </div>

                  {ratingRows.length === 0 ? (
                    <div className="ratings-empty">
                      Belum ada ulasan pelanggan.
                    </div>
                  ) : (
                    <div className="ratings-list">
                      {ratingRows.map((row) => (
                        <article className="ratings-item" key={row.id}>
                          <div className="ratings-item-top">
                            <div
                              className="ratings-stars"
                              aria-label={`${row.rating} dari 5 bintang`}
                            >
                              <strong>{row.rating}</strong>
                              <span aria-hidden="true">/ 5</span>
                            </div>
                            <time dateTime={row.created_at}>
                              {new Date(row.created_at).toLocaleString("id-ID")}
                            </time>
                          </div>
                          <p className="ratings-comment">
                            {row.comment?.trim() || "Tidak ada komentar."}
                          </p>
                          <div className="ratings-meta">
                            <strong>
                              {ratingTickets[row.ticket_id]?.customer_name ||
                                "Pelanggan"}
                            </strong>
                            <span>
                              Tiket:{" "}
                              {ratingTickets[row.ticket_id]?.ticket_code ||
                                row.ticket_id.slice(0, 8)}
                            </span>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}

        {/* TAB TAMBAH STAFF */}
        {activeSection === "staff" && (
          <div className="staff-create-content">
            {staffError && (
              <div className="services-feedback error" role="alert">
                {staffError}
              </div>
            )}
            {staffMessage && (
              <div className="services-feedback success" role="status">
                {staffMessage}
              </div>
            )}
            <section className="admin-panel staff-create-panel">
              <div className="admin-panel-heading">
                <div>
                  <span className="admin-section-eyebrow">
                    STAFF MANAGEMENT
                  </span>
                  <h2>Buat akun petugas baru</h2>
                  <p>
                    Hanya Admin yang dapat membuat akun Staff. Petugas tidak
                    perlu mendaftar sendiri.
                  </p>
                </div>
              </div>
              <form className="staff-create-form" onSubmit={createStaff}>
                <label>
                  Nama lengkap
                  <input
                    required
                    autoComplete="name"
                    value={staffName}
                    onChange={(event) => setStaffName(event.target.value)}
                    placeholder="Nama petugas"
                    disabled={staffCreating}
                  />
                </label>
                <label>
                  Email login
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    value={staffEmail}
                    onChange={(event) => setStaffEmail(event.target.value)}
                    placeholder="staff@email.com"
                    disabled={staffCreating}
                  />
                </label>
                <label>
                  Nomor telepon <span>(opsional)</span>
                  <input
                    type="tel"
                    autoComplete="tel"
                    value={staffPhone}
                    onChange={(event) => setStaffPhone(event.target.value)}
                    placeholder="08xxxxxxxxxx"
                    disabled={staffCreating}
                  />
                </label>
                <label>
                  Password awal
                  <input
                    required
                    type="password"
                    minLength={8}
                    autoComplete="new-password"
                    value={staffPassword}
                    onChange={(event) => setStaffPassword(event.target.value)}
                    placeholder="Minimal 8 karakter"
                    disabled={staffCreating}
                  />
                </label>
                <div className="staff-create-note">
                  Peran akun otomatis ditetapkan sebagai <strong>Staff</strong>,
                  bukan Admin. Simpan dan sampaikan password awal kepada petugas
                  dengan aman.
                </div>
                <button type="submit" disabled={staffCreating}>
                  {staffCreating ? "Membuat akun…" : "＋ Buat akun Staff"}
                </button>
              </form>
            </section>
            <section className="admin-panel staff-list-panel">
              <div className="admin-panel-heading">
                <div>
                  <span className="admin-section-eyebrow">
                    REGISTERED STAFF
                  </span>
                  <h2>Staff terdaftar</h2>
                  <p>
                    Daftar akun dengan peran Staff yang tercatat di direktori
                    pengguna.
                  </p>
                </div>
                <div className="staff-list-actions">
                  <strong>
                    {
                      accountRows.filter(
                        (account) => account.role?.toLowerCase() === "staff",
                      ).length
                    }{" "}
                    Staff
                  </strong>
                  <button
                    type="button"
                    className="payments-refresh-button"
                    onClick={() => {
                      setAccountLoading(true);
                      void loadAccounts().catch((loadError: unknown) => {
                        setAccountError(
                          loadError instanceof Error
                            ? loadError.message
                            : "Daftar Staff gagal dimuat.",
                        );
                        setAccountLoading(false);
                      });
                    }}
                    disabled={accountLoading}
                  >
                    {accountLoading ? "Memuat…" : "↻ Muat ulang"}
                  </button>
                </div>
              </div>
              {accountLoading ? (
                <div className="accounts-empty">Memuat daftar Staff…</div>
              ) : accountError ? (
                <div className="accounts-alert" role="alert">
                  {accountError}
                </div>
              ) : accountRows.filter(
                  (account) => account.role?.toLowerCase() === "staff",
                ).length === 0 ? (
                <div className="accounts-empty">Belum ada akun Staff.</div>
              ) : (
                <div className="accounts-table-wrap">
                  <table className="accounts-table">
                    <thead>
                      <tr>
                        <th>Nama</th>
                        <th>Email</th>
                        <th>Telepon</th>
                        <th>Tanggal dibuat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accountRows
                        .filter(
                          (account) => account.role?.toLowerCase() === "staff",
                        )
                        .map((account) => (
                          <tr key={account.id}>
                            <td>
                              <strong>
                                {account.display_name || "Staff VANTA"}
                              </strong>
                            </td>
                            <td>{account.email || "—"}</td>
                            <td>{account.phone || "—"}</td>
                            <td>
                              {account.created_at
                                ? new Date(
                                    account.created_at,
                                  ).toLocaleDateString("id-ID")
                                : "—"}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB PEMBAYARAN */}
        {activeSection === "payments" && (
          <div className="payments-content">
            {paymentError && (
              <div className="payments-alert" role="alert">
                <strong>Terjadi kesalahan</strong>
                <span>{paymentError}</span>
              </div>
            )}

            <section className="payments-stats">
              <article className="payments-stat-card">
                <span>Total transaksi</span>
                <strong>{paymentLoading ? "…" : paymentRows.length}</strong>
                <small>Seluruh transaksi tercatat</small>
              </article>

              <article className="payments-stat-card">
                <span>Pembayaran lunas</span>
                <strong>{paymentLoading ? "…" : paidPayments.length}</strong>
                <small>{money(paidPaymentTotal)} terverifikasi</small>
              </article>

              <article className="payments-stat-card">
                <span>Menunggu pembayaran</span>
                <strong>{paymentLoading ? "…" : pendingPayments.length}</strong>
                <small>{money(pendingPaymentTotal)}</small>
              </article>
            </section>

            <section className="admin-panel payments-panel">
              <div className="admin-panel-heading">
                <div>
                  <span className="admin-section-eyebrow">
                    PAYMENT MANAGEMENT
                  </span>
                  <h2>Transaksi pembayaran</h2>
                  <p>Daftar transaksi yang tersimpan di database Supabase.</p>
                </div>

                <button
                  type="button"
                  className="payments-refresh-button"
                  onClick={() => void loadPayments()}
                  disabled={paymentLoading}
                >
                  {paymentLoading ? "Memuat…" : "↻ Refresh"}
                </button>
              </div>

              <div className="payments-filters">
                <input
                  type="search"
                  value={paymentSearch}
                  onChange={(event) => setPaymentSearch(event.target.value)}
                  placeholder="Cari pelanggan, kode tiket, atau metode..."
                  aria-label="Cari transaksi pembayaran"
                />

                <select
                  value={paymentStatus}
                  onChange={(event) => setPaymentStatus(event.target.value)}
                  aria-label="Filter status pembayaran"
                >
                  <option value="all">Semua status</option>
                  <option value="paid">Lunas</option>
                  <option value="pending">Menunggu</option>
                  <option value="failed">Gagal</option>
                </select>
              </div>

              <div className="payments-result-count">
                Menampilkan {paymentLoading ? "…" : filteredPayments.length}{" "}
                transaksi
              </div>

              {paymentLoading ? (
                <div className="payments-empty">Memuat data pembayaran...</div>
              ) : filteredPayments.length === 0 ? (
                <div className="payments-empty">
                  <strong>Tidak ada transaksi ditemukan</strong>
                  <span>Coba ubah kata pencarian atau filter status.</span>
                </div>
              ) : (
                <div className="payments-table-wrap">
                  <table className="payments-table">
                    <thead>
                      <tr>
                        <th>KODE TIKET</th>
                        <th>PELANGGAN</th>
                        <th>METODE PEMBAYARAN</th>
                        <th>TANGGAL</th>
                        <th>JUMLAH</th>
                        <th>STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPayments.map((payment) => {
                        const ticket = paymentTickets[payment.ticket_id ?? ""];

                        return (
                          <tr key={payment.id}>
                            <td>
                              <span className="payments-ticket-code">
                                {ticket?.ticket_code ?? "Belum diterbitkan"}
                              </span>
                            </td>
                            <td>
                              <strong>{ticket?.customer_name ?? "—"}</strong>
                            </td>
                            <td>
                              {payment.payment_method ||
                                payment.provider ||
                                "—"}
                            </td>
                            <td>
                              {new Date(
                                payment.paid_at ?? payment.created_at,
                              ).toLocaleString("id-ID", {
                                dateStyle: "medium",
                                timeStyle: "short",
                              })}
                            </td>
                            <td className="payments-amount">
                              {money(Number(payment.amount ?? 0))}
                            </td>
                            <td>
                              <span
                                className={`payments-status payments-status-${payment.status}`}
                              >
                                {payment.status === "paid"
                                  ? "Lunas"
                                  : payment.status === "pending"
                                    ? "Menunggu"
                                    : payment.status === "failed"
                                      ? "Gagal"
                                      : payment.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB PENGATURAN */}
        {activeSection === "logistics" && (
          <div className="settings-content">
            {settingsError && (
              <div className="services-feedback error" role="alert">
                {settingsError}
              </div>
            )}
            {settingsMessage && (
              <div className="services-feedback success" role="status">
                {settingsMessage}
              </div>
            )}
            <section className="admin-panel settings-panel">
              <div className="admin-panel-heading">
                <div>
                  <span className="admin-section-eyebrow">
                    LOGISTICS PRICING
                  </span>
                  <h2>Biaya logistik per pesanan</h2>
                  <p>
                    Nilai ini digunakan server saat pelanggan mengirim
                    permintaan.
                  </p>
                </div>
              </div>
              <form onSubmit={saveSettings} className="settings-form">
                <label>
                  Penjemputan Staff (Rp)
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={pickup}
                    onChange={(event) => setPickup(event.target.value)}
                    disabled={settingsLoading || settingsSaving}
                  />
                </label>
                <label>
                  Pengantaran Staff (Rp)
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={delivery}
                    onChange={(event) => setDelivery(event.target.value)}
                    disabled={settingsLoading || settingsSaving}
                  />
                </label>
                <p>
                  Tarif pelanggan dihitung ulang di RPC server. Perubahan wajib
                  melalui RPC Admin.
                </p>
                <button
                  type="submit"
                  disabled={settingsLoading || settingsSaving}
                >
                  {settingsLoading
                    ? "Memuat..."
                    : settingsSaving
                      ? "Menyimpan..."
                      : "Simpan tarif"}
                </button>
              </form>
            </section>
          </div>
        )}

        {/* TAB PENGATURAN PROFIL ADMIN */}
        {activeSection === "settings" && (
          <div className="settings-content">
            {profileError && (
              <div className="services-feedback error" role="alert">
                {profileError}
              </div>
            )}
            {profileMessage && (
              <div className="services-feedback success" role="status">
                {profileMessage}
              </div>
            )}
            <section className="admin-panel settings-panel">
              <div className="admin-panel-heading">
                <div>
                  <span className="admin-section-eyebrow">ADMIN PROFILE</span>
                  <h2>Profil dan keamanan akun</h2>
                  <p>
                    Perbarui nama, email, nomor telepon, atau password akun
                    Admin yang sedang login.
                  </p>
                </div>
              </div>
              {profileLoading ? (
                <div className="accounts-empty">Memuat profil Admin…</div>
              ) : (
                <form
                  onSubmit={saveAdminProfile}
                  className="settings-form admin-profile-form"
                >
                  <div className="admin-avatar-editor">
                    <div className="admin-avatar-preview">
                      {profileAvatarUrl ? (
                        <img
                          src={profileAvatarUrl}
                          alt="Pratinjau foto profil Admin"
                        />
                      ) : (
                        <span>
                          {profileName.trim().charAt(0).toUpperCase() || "A"}
                        </span>
                      )}
                    </div>
                    <label className="admin-avatar-upload">
                      {avatarUploading
                        ? "Mengunggah foto…"
                        : "Unggah foto profil"}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={profileSaving || avatarUploading}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void uploadAdminAvatar(file);
                          event.currentTarget.value = "";
                        }}
                      />
                    </label>
                    <small>
                      Format gambar, maksimal 5 MB. Foto disimpan di Supabase
                      Storage.
                    </small>
                  </div>
                  <label>
                    Nama Admin
                    <input
                      type="text"
                      autoComplete="name"
                      required
                      value={profileName}
                      onChange={(event) => setProfileName(event.target.value)}
                      disabled={profileSaving}
                      placeholder="Nama Admin"
                    />
                  </label>
                  <label>
                    Email Admin
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      value={profileEmail}
                      onChange={(event) => setProfileEmail(event.target.value)}
                      disabled={profileSaving}
                      placeholder="admin@email.com"
                    />
                  </label>
                  <label>
                    Nomor telepon
                    <input
                      type="tel"
                      autoComplete="tel"
                      value={profilePhone}
                      onChange={(event) => setProfilePhone(event.target.value)}
                      disabled={profileSaving}
                      placeholder="08xxxxxxxxxx"
                    />
                  </label>
                  <label>
                    Password baru{" "}
                    <span>(kosongkan jika tidak ingin mengubah)</span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      value={profilePassword}
                      onChange={(event) =>
                        setProfilePassword(event.target.value)
                      }
                      disabled={profileSaving}
                      placeholder="Minimal 8 karakter"
                    />
                  </label>
                  <label>
                    Konfirmasi password baru
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      value={profilePasswordConfirm}
                      onChange={(event) =>
                        setProfilePasswordConfirm(event.target.value)
                      }
                      disabled={profileSaving}
                      placeholder="Ulangi password baru"
                    />
                  </label>
                  <p>
                    Perubahan email atau password diproses melalui Supabase
                    Auth. Supabase mungkin meminta konfirmasi email.
                  </p>
                  <button type="submit" disabled={profileSaving}>
                    {profileSaving
                      ? "Menyimpan profil…"
                      : "Simpan perubahan profil"}
                  </button>
                </form>
              )}
            </section>
          </div>
        )}

        {/* TAB DASHBOARD */}
        {activeSection === "dashboard" && (
          <>
            {error && (
              <div className="admin-alert" role="alert">
                <strong>Informasi</strong>
                <span>{error}</span>
              </div>
            )}

            <section className="admin-welcome">
              <div className="admin-welcome-copy">
                <span className="admin-section-eyebrow">OVERVIEW</span>

                <h2>Ringkasan Operasional</h2>

                <p>
                  Jumlah pesanan dihitung dari tiket aktif. Pendapatan hanya
                  berasal dari pembayaran dengan status <strong>paid</strong>.
                </p>
              </div>

              <Link href="/staff" className="admin-primary-button">
                Kelola Pesanan
                <span aria-hidden="true">→</span>
              </Link>
            </section>

            <section className="admin-stats" aria-label="Statistik pesanan">
              {stats.map((stat) => (
                <article
                  className={`admin-stat admin-stat-${stat.tone}`}
                  key={stat.label}
                >
                  <span className="admin-stat-label">{stat.label}</span>

                  <strong className="admin-stat-value">
                    {busy ? "…" : stat.value.toLocaleString("id-ID")}
                  </strong>

                  <span className="admin-stat-caption">Data terbaru</span>
                </article>
              ))}
            </section>

            <section className="admin-panel admin-revenue-panel">
              <div className="admin-revenue-copy">
                <span className="admin-section-eyebrow">PEMBAYARAN</span>

                <h2>Total pembayaran terverifikasi</h2>

                <p>
                  Akumulasi pembayaran berstatus paid dari database Supabase.
                </p>
              </div>

              <strong className="admin-revenue-value">
                {busy ? "Memuat…" : money(revenue)}
              </strong>
            </section>

            <section
              className="admin-analytics-grid"
              aria-label="Analisis operasional"
            >
              <article className="admin-panel admin-analytics-card admin-status-analysis">
                <div className="admin-panel-heading">
                  <div>
                    <span className="admin-section-eyebrow">
                      MONITORING PEKERJAAN
                    </span>
                    <h2>Status seluruh pesanan</h2>
                    <p>
                      Pantau tahap pekerjaan laundry berdasarkan status tiket.
                    </p>
                  </div>
                  <span className="admin-analytics-total">
                    {busy ? "…" : tickets.length}
                  </span>
                </div>
                {busy ? (
                  <div className="admin-empty-state">
                    Memuat status pesanan…
                  </div>
                ) : orderStatusSummary.length ? (
                  <div className="admin-status-list">
                    {orderStatusSummary.map((item) => (
                      <div className="admin-status-row" key={item.status}>
                        <span>{item.status}</span>
                        <strong>{item.count}</strong>
                        <div className="admin-status-track">
                          <span
                            style={{
                              width: `${tickets.length ? (item.count / tickets.length) * 100 : 0}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="admin-empty-state">
                    Belum ada data pekerjaan.
                  </div>
                )}
                <div className="admin-mini-metrics">
                  <div>
                    <span>Selesai / diambil</span>
                    <strong>{busy ? "…" : completedOrders}</strong>
                  </div>
                  <div>
                    <span>Dibatalkan</span>
                    <strong>{busy ? "…" : cancelledOrders}</strong>
                  </div>
                </div>
              </article>

              <article className="admin-panel admin-analytics-card">
                <div className="admin-panel-heading">
                  <div>
                    <span className="admin-section-eyebrow">KEUANGAN</span>
                    <h2>Ringkasan pendapatan</h2>
                    <p>Transaksi yang sudah berstatus paid.</p>
                  </div>
                </div>
                <div className="admin-finance-highlight">
                  <span>Pendapatan bulan ini</span>
                  <strong>
                    {paymentLoading ? "Memuat…" : money(paidRevenueThisMonth)}
                  </strong>
                </div>
                <div className="admin-finance-line">
                  <span>Total transaksi lunas</span>
                  <strong>{paymentLoading ? "…" : paidPayments.length}</strong>
                </div>
                <div className="admin-finance-line">
                  <span>Nilai pembayaran menunggu</span>
                  <strong>
                    {paymentLoading ? "…" : money(outstandingAmount)}
                  </strong>
                </div>
                <div className="admin-finance-line">
                  <span>Transaksi menunggu</span>
                  <strong>
                    {paymentLoading ? "…" : pendingPayments.length}
                  </strong>
                </div>
                <button
                  type="button"
                  className="admin-inline-action"
                  onClick={() => navigateSection("payments")}
                >
                  Buka manajemen pembayaran →
                </button>
              </article>

              <article className="admin-panel admin-analytics-card">
                <div className="admin-panel-heading">
                  <div>
                    <span className="admin-section-eyebrow">
                      LAYANAN TERPOPULER
                    </span>
                    <h2>Permintaan layanan</h2>
                    <p>
                      Jenis layanan yang paling banyak tercatat pada pesanan.
                    </p>
                  </div>
                </div>
                {busy ? (
                  <div className="admin-empty-state">Memuat layanan…</div>
                ) : serviceDemand.length ? (
                  <div className="admin-demand-list">
                    {serviceDemand.map((item) => (
                      <div className="admin-demand-row" key={item.service}>
                        <div>
                          <span>{item.service}</span>
                          <strong>{item.count} pesanan</strong>
                        </div>
                        <div className="admin-demand-track">
                          <span
                            style={{
                              width: `${(item.count / maxServiceDemand) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="admin-empty-state">
                    Belum ada permintaan layanan.
                  </div>
                )}
                <button
                  type="button"
                  className="admin-inline-action"
                  onClick={() => navigateSection("services")}
                >
                  Kelola layanan →
                </button>
              </article>

              <article className="admin-panel admin-analytics-card">
                <div className="admin-panel-heading">
                  <div>
                    <span className="admin-section-eyebrow">
                      TIM & PELANGGAN
                    </span>
                    <h2>Kondisi akun dan kepuasan</h2>
                    <p>
                      Gambaran pengguna terdaftar dan umpan balik pelanggan.
                    </p>
                  </div>
                </div>
                <div className="admin-account-metrics">
                  <div>
                    <span>Total akun terdaftar</span>
                    <strong>{accountLoading ? "…" : accountRows.length}</strong>
                  </div>
                  <div>
                    <span>Pengguna terdaftar</span>
                    <strong>{accountLoading ? "…" : userAccountCount}</strong>
                  </div>
                  <div>
                    <span>Staff</span>
                    <strong>{accountLoading ? "…" : staffAccountCount}</strong>
                  </div>
                  <div>
                    <span>Ulasan pelanggan</span>
                    <strong>{ratingLoading ? "…" : ratingRows.length}</strong>
                  </div>
                </div>
                <div className="admin-rating-summary">
                  <span>Rata-rata penilaian</span>
                  <strong>
                    {ratingLoading
                      ? "…"
                      : ratingRows.length
                        ? `${averageRating.toFixed(1)} / 5`
                        : "Belum ada ulasan"}
                  </strong>
                </div>
                <button
                  type="button"
                  className="admin-inline-action"
                  onClick={() => navigateSection("ratings")}
                >
                  Lihat ulasan pelanggan →
                </button>
              </article>
            </section>

            <section
              className="admin-panel admin-insight-strip"
              aria-label="Indikator operasional"
            >
              <div>
                <span className="admin-section-eyebrow">
                  INDIKATOR PENGELOLAAN
                </span>
                <h2>Hal yang perlu diperhatikan</h2>
                <p>
                  Angka berikut membantu Admin menentukan bagian yang perlu
                  ditindaklanjuti.
                </p>
              </div>
              <div className="admin-insight-items">
                <div>
                  <span>Pesanan belum lunas</span>
                  <strong>{busy ? "…" : unpaid}</strong>
                </div>
                <div>
                  <span>Pesanan dibatalkan</span>
                  <strong>
                    {busy ? "…" : `${cancellationRate.toFixed(1)}%`}
                  </strong>
                </div>
                <div>
                  <span>Layanan aktif</span>
                  <strong>{serviceLoading ? "…" : activeServiceCount}</strong>
                </div>
              </div>
            </section>

            <section className="admin-panel admin-orders-panel">
              <div className="admin-panel-heading">
                <div>
                  <span className="admin-section-eyebrow">ORDER OVERVIEW</span>

                  <h2>Pesanan terbaru</h2>

                  <p>Menampilkan maksimal 10 pesanan terbaru dari database.</p>
                </div>

                <Link href="/staff" className="admin-text-link">
                  Lihat semua
                  <span aria-hidden="true">→</span>
                </Link>
              </div>

              {busy ? (
                <div className="admin-empty-state">Memuat pesanan…</div>
              ) : tickets.length === 0 ? (
                <div className="admin-empty-state">Belum ada pesanan.</div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">Kode tiket</th>
                        <th scope="col">Pelanggan</th>
                        <th scope="col">Layanan</th>
                        <th scope="col">Total</th>
                        <th scope="col">Pembayaran</th>
                        <th scope="col">Status cucian</th>
                      </tr>
                    </thead>

                    <tbody>
                      {tickets.slice(0, 10).map((ticket) => (
                        <tr key={ticket.id}>
                          <td data-label="Kode tiket">
                            <span className="admin-ticket-code">
                              {ticket.ticket_code ?? "Menunggu pembayaran"}
                            </span>
                          </td>

                          <td data-label="Pelanggan">
                            {ticket.customer_name ?? "—"}
                          </td>

                          <td data-label="Layanan">
                            {ticket.service_code ?? "—"}
                          </td>

                          <td data-label="Total" className="admin-amount-cell">
                            {money(Number(ticket.total_amount ?? 0))}
                          </td>

                          <td data-label="Pembayaran">
                            <span
                              className={`admin-status ${
                                ticket.payment_status === "Lunas"
                                  ? "admin-status-success"
                                  : "admin-status-pending"
                              }`}
                            >
                              {ticket.payment_status}
                            </span>
                          </td>

                          <td data-label="Status cucian">
                            <span className="admin-status admin-status-neutral">
                              {ticket.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </section>

      {/* CSS KHUSUS KONTEN LAYANAN */}
      <style jsx>{`
        .services-content {
          width: 100%;
          max-width: 1450px;
          margin: 0 auto;
          padding: 24px 30px 40px;
        }

        .services-feedback {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 13px 15px;
          margin-bottom: 17px;
          border: 1px solid;
          border-radius: 10px;
          font-size: 12px;
          line-height: 1.5;
        }

        .services-feedback.success {
          color: #246b50;
          background: #eaf6ef;
          border-color: #cce8d7;
        }

        .services-feedback.error {
          color: #922f2f;
          background: #fff0f0;
          border-color: #f1d2d2;
        }

        .services-overview {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 13px;
          margin-bottom: 19px;
        }

        .services-summary-card {
          min-width: 0;
          min-height: 112px;
          padding: 17px;
          display: grid;
          align-content: center;
          gap: 6px;
          background: #fff;
          border: 1px solid var(--vanta-border, #e4e9ee);
          border-radius: 13px;
          box-shadow: 0 2px 8px rgba(26, 42, 54, 0.04);
        }

        .services-summary-card span {
          color: var(--vanta-muted, #687783);
          font-size: 11px;
        }

        .services-summary-card strong {
          color: var(--vanta-text, #26323b);
          font-size: 27px;
        }

        .services-summary-card small {
          color: #929da6;
          font-size: 10px;
        }

        .services-panel {
          margin-bottom: 19px;
        }

        .services-form {
          display: grid;
          gap: 19px;
        }

        .services-form-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 15px;
        }

        .services-form-grid label {
          display: grid;
          align-content: start;
          gap: 8px;
          color: #53656e;
          font-size: 11px;
          font-weight: 700;
        }

        .services-form-grid input {
          width: 100%;
          min-width: 0;
          min-height: 43px;
          padding: 10px 12px;
          border: 1px solid #dce5e8;
          border-radius: 9px;
          outline: none;
          background: #fff;
          color: var(--vanta-text, #26323b);
          font-size: 12px;
        }

        .services-form-grid input:focus {
          border-color: var(--vanta-blue, #3976a8);
          box-shadow: 0 0 0 3px rgba(57, 118, 168, 0.1);
        }

        .services-checkbox {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          color: #53656e;
          font-size: 12px;
          font-weight: 600;
        }

        .services-checkbox input {
          width: 16px;
          height: 16px;
          accent-color: var(--vanta-blue, #3976a8);
        }

        .services-form-actions {
          display: flex;
          justify-content: flex-end;
          padding-top: 15px;
          border-top: 1px solid var(--vanta-border, #e4e9ee);
        }

        .services-save-button {
          min-height: 42px;
          padding: 0 17px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          border: 0;
          border-radius: 9px;
          background: var(--vanta-blue, #3976a8);
          color: #fff;
          font-size: 12px;
          font-weight: 750;
        }

        .services-save-button:hover {
          background: var(--vanta-blue-hover, #285d87);
        }

        .services-save-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .services-total-badge {
          padding: 7px 10px;
          border-radius: 8px;
          background: var(--vanta-blue-soft, #eaf2f9);
          color: var(--vanta-blue-hover, #285d87);
          font-size: 10px;
          font-weight: 750;
          white-space: nowrap;
        }

        .services-table-wrap {
          width: 100%;
          overflow-x: auto;
        }

        .services-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }

        .services-table th {
          padding: 12px 13px;
          background: #f7f9fb;
          color: #73818c;
          font-size: 10px;
          font-weight: 800;
          white-space: nowrap;
        }

        .services-table td {
          padding: 14px 13px;
          border-bottom: 1px solid #edf0f3;
          color: #42515c;
          font-size: 12px;
          white-space: nowrap;
        }

        .services-table tbody tr:last-child td {
          border-bottom: 0;
        }

        .services-table td strong {
          color: var(--vanta-text, #26323b);
        }

        .services-code {
          display: inline-block;
          padding: 5px 8px;
          border-radius: 6px;
          background: #f0f4f7;
          color: #526675;
          font-size: 10px;
          font-weight: 800;
        }

        .services-price {
          font-weight: 750;
          color: var(--vanta-text, #26323b);
        }

        .services-price small {
          margin-left: 3px;
          color: #89959e;
          font-size: 10px;
          font-weight: 500;
        }

        .services-status {
          display: inline-flex;
          padding: 5px 9px;
          border-radius: 20px;
          font-size: 10px;
          font-weight: 750;
        }

        .services-status.is-active {
          background: #e9f5ef;
          color: #27845f;
        }

        .services-status.is-inactive {
          background: #f1f3f5;
          color: #77838d;
        }

        .services-edit-button {
          min-height: 32px;
          padding: 0 11px;
          border: 1px solid #dce5ec;
          border-radius: 7px;
          background: #fff;
          color: var(--vanta-blue-hover, #285d87);
          font-size: 10px;
          font-weight: 750;
        }

        .services-edit-button:hover {
          background: var(--vanta-blue-soft, #eaf2f9);
        }

        .services-empty {
          min-height: 110px;
          display: grid;
          align-content: center;
          justify-items: center;
          gap: 7px;
          border: 1px dashed #dce3e8;
          border-radius: 10px;
          color: #89959e;
          font-size: 12px;
          text-align: center;
        }

        .services-empty strong {
          color: var(--vanta-text, #26323b);
        }

        @media (max-width: 900px) {
          .services-content {
            padding: 20px 18px 30px;
          }

          .services-form-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .services-content {
            padding: 16px 12px 25px;
          }

          .services-overview {
            grid-template-columns: 1fr;
            gap: 9px;
          }

          .services-summary-card {
            min-height: 88px;
          }

          .services-form-grid {
            grid-template-columns: 1fr;
          }

          .services-form-actions {
            justify-content: stretch;
          }

          .services-save-button {
            width: 100%;
          }
        }

        .reports-content {
          width: 100%;
          max-width: 1450px;
          margin: 0 auto;
          padding: 24px 30px 40px;
        }

        .reports-alert {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
          margin-bottom: 18px;
          padding: 14px 16px;
          border: 1px solid #f1d2d2;
          border-radius: 11px;
          background: #fff5f5;
          color: #922f2f;
          font-size: 12px;
        }

        .reports-alert span {
          flex: 1;
        }
        .reports-alert button {
          padding: 7px 11px;
          border: 1px solid #e8caca;
          border-radius: 7px;
          background: #fff;
          color: #922f2f;
          font-size: 11px;
          font-weight: 700;
        }

        .reports-summary {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 13px;
          margin-bottom: 19px;
        }

        .reports-summary-card {
          min-width: 0;
          min-height: 125px;
          padding: 18px;
          display: grid;
          align-content: center;
          gap: 7px;
          background: #fff;
          border: 1px solid var(--vanta-border, #e4e9ee);
          border-radius: 13px;
          box-shadow: 0 2px 8px rgba(26, 42, 54, 0.04);
        }

        .reports-summary-card span {
          color: var(--vanta-muted, #687783);
          font-size: 11px;
        }

        .reports-summary-card strong {
          color: var(--vanta-text, #26323b);
          font-size: clamp(21px, 2.2vw, 28px);
          overflow-wrap: anywhere;
        }

        .reports-summary-card small {
          color: #929da6;
          font-size: 10px;
        }

        .reports-revenue-card strong {
          color: var(--vanta-green, #27845f);
        }

        .reports-bottom-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 17px;
        }

        .reports-card {
          min-width: 0;
        }

        .reports-list {
          display: grid;
        }

        .reports-list-row,
        .reports-method-row {
          min-height: 54px;
          padding: 12px 2px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          border-top: 1px solid #edf0f3;
          color: #53616b;
          font-size: 12px;
        }

        .reports-list-row strong,
        .reports-method-row b {
          color: var(--vanta-text, #26323b);
          font-size: 13px;
        }

        .reports-method-row > div {
          display: grid;
          gap: 5px;
        }

        .reports-method-row strong {
          color: var(--vanta-text, #26323b);
          font-size: 12px;
        }

        .reports-method-row small {
          color: var(--vanta-muted, #687783);
          font-size: 10px;
        }

        .reports-empty {
          min-height: 100px;
          display: grid;
          place-items: center;
          color: #89959e;
          font-size: 12px;
        }

        @media (max-width: 1000px) {
          .reports-summary {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 700px) {
          .reports-content {
            padding: 18px 14px 28px;
          }
          .reports-bottom-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 420px) {
          .reports-summary {
            grid-template-columns: 1fr;
          }
          .reports-summary-card {
            min-height: 95px;
          }
        }

        .ratings-content {
          width: 100%;
          max-width: 1450px;
          margin: 0 auto;
          padding: 24px 30px 40px;
        }

        .ratings-alert {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
          margin-bottom: 18px;
          padding: 14px 16px;
          border: 1px solid #f1d2d2;
          border-radius: 11px;
          background: #fff5f5;
          color: #922f2f;
          font-size: 12px;
        }

        .ratings-alert span {
          flex: 1;
        }

        .ratings-alert button {
          padding: 7px 11px;
          border: 1px solid #e8caca;
          border-radius: 7px;
          background: #fff;
          color: #922f2f;
          font-size: 11px;
          font-weight: 700;
        }

        .ratings-summary {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 13px;
          margin-bottom: 19px;
        }

        .ratings-summary-card {
          min-width: 0;
          min-height: 118px;
          padding: 18px;
          display: grid;
          align-content: center;
          gap: 7px;
          background: #fff;
          border: 1px solid var(--vanta-border, #e4e9ee);
          border-radius: 13px;
          box-shadow: 0 2px 8px rgba(26, 42, 54, 0.04);
        }

        .ratings-summary-card > span {
          color: var(--vanta-muted, #687783);
          font-size: 11px;
        }

        .ratings-summary-card > strong {
          color: var(--vanta-text, #26323b);
          font-size: 27px;
        }

        .ratings-summary-card > small {
          color: #929da6;
          font-size: 10px;
        }

        .ratings-summary-card .ratings-out-of {
          color: #929da6;
          font-size: 13px;
          font-weight: 600;
        }

        .ratings-panel {
          min-width: 0;
        }

        .ratings-count {
          flex-shrink: 0;
          padding: 7px 10px;
          border-radius: 20px;
          background: var(--vanta-blue-soft, #eaf2f9);
          color: var(--vanta-blue-hover, #285d87);
          font-size: 10px;
          font-weight: 750;
        }

        .ratings-list {
          display: grid;
        }

        .ratings-item {
          padding: 17px 2px;
          border-top: 1px solid #edf0f3;
        }

        .ratings-item-top,
        .ratings-meta {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .ratings-stars {
          display: inline-flex;
          align-items: baseline;
          gap: 4px;
          color: #b88735;
        }

        .ratings-stars strong {
          font-size: 15px;
        }

        .ratings-stars span {
          color: #929da6;
          font-size: 10px;
        }

        .ratings-item-top time {
          color: #929da6;
          font-size: 10px;
        }

        .ratings-comment {
          margin: 12px 0;
          color: var(--vanta-text, #26323b);
          font-size: 13px;
          line-height: 1.65;
          overflow-wrap: anywhere;
        }

        .ratings-meta {
          flex-wrap: wrap;
          color: var(--vanta-muted, #687783);
          font-size: 10px;
        }

        .ratings-meta strong {
          color: var(--vanta-text, #26323b);
          font-size: 11px;
        }

        .ratings-empty {
          min-height: 110px;
          display: grid;
          place-items: center;
          color: #89959e;
          font-size: 12px;
          text-align: center;
        }

        @media (max-width: 700px) {
          .ratings-content {
            padding: 18px 14px 28px;
          }

          .ratings-summary {
            grid-template-columns: 1fr;
            gap: 9px;
          }

          .ratings-summary-card {
            min-height: 90px;
          }
        }

        @media (max-width: 420px) {
          .ratings-item-top,
          .ratings-meta {
            align-items: flex-start;
            flex-direction: column;
          }
        }

        .accounts-content {
          width: 100%;
          max-width: 1450px;
          margin: 0 auto;
          padding: 24px 30px 40px;
        }

        .accounts-summary {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 13px;
          margin-bottom: 19px;
        }

        .accounts-summary-card {
          min-width: 0;
          min-height: 112px;
          padding: 17px;
          display: grid;
          align-content: center;
          gap: 6px;
          background: #fff;
          border: 1px solid var(--vanta-border, #e4e9ee);
          border-radius: 13px;
          box-shadow: 0 2px 8px rgba(26, 42, 54, 0.04);
        }

        .accounts-summary-card span,
        .accounts-summary-card small {
          color: var(--vanta-muted, #687783);
          font-size: 11px;
        }

        .accounts-summary-card strong {
          color: var(--vanta-text, #26323b);
          font-size: 27px;
        }

        .accounts-panel {
          margin-bottom: 19px;
          overflow: hidden;
        }

        .accounts-heading {
          padding: 22px 22px 17px;
        }

        .accounts-heading h2 {
          margin: 7px 0;
        }

        .accounts-heading p {
          margin: 0;
          color: var(--vanta-muted, #687783);
          font-size: 12px;
        }

        .accounts-count {
          flex-shrink: 0;
          padding: 7px 11px;
          color: #3976a8;
          background: #eaf2f9;
          border-radius: 20px;
          font-size: 11px;
          font-weight: 700;
        }

        .accounts-table-wrap {
          width: 100%;
          overflow-x: auto;
        }

        .accounts-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }

        .accounts-table th {
          padding: 13px 18px;
          color: #687783;
          background: #f8fafb;
          border-top: 1px solid #e8edf1;
          border-bottom: 1px solid #e8edf1;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.45px;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .accounts-table td {
          padding: 15px 18px;
          color: #52616c;
          border-bottom: 1px solid #edf0f2;
          font-size: 12px;
          vertical-align: middle;
        }

        .accounts-table tbody tr:last-child td {
          border-bottom: 0;
        }

        .accounts-table td strong {
          color: #26323b;
          font-weight: 700;
        }

        .accounts-role {
          display: inline-flex;
          padding: 5px 9px;
          border-radius: 20px;
          color: #52616c;
          background: #f0f2f4;
          font-size: 10px;
          font-weight: 800;
          text-transform: capitalize;
        }

        .accounts-role-admin {
          color: #8a6725;
          background: #fbf3df;
        }

        .accounts-role-staff {
          color: #26704f;
          background: #e9f5ef;
        }

        .accounts-alert {
          margin: 0 20px 16px;
          padding: 12px 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          color: #922f2f;
          background: #fff0f0;
          border: 1px solid #f1d2d2;
          border-radius: 10px;
          font-size: 12px;
        }

        .accounts-alert button {
          flex-shrink: 0;
          padding: 7px 11px;
          color: #922f2f;
          background: #fff;
          border: 1px solid #efcaca;
          border-radius: 7px;
          font-size: 11px;
          font-weight: 700;
        }

        .accounts-empty {
          padding: 36px 20px;
          display: grid;
          justify-items: center;
          gap: 7px;
          color: #687783;
          font-size: 12px;
          text-align: center;
        }

        .accounts-empty strong {
          color: #26323b;
          font-size: 14px;
        }

        @media (max-width: 900px) {
          .accounts-content {
            padding: 20px 18px 32px;
          }
        }

        @media (max-width: 700px) {
          .accounts-summary {
            grid-template-columns: 1fr;
            gap: 9px;
          }

          .accounts-summary-card {
            min-height: 88px;
          }

          .accounts-heading {
            align-items: flex-start;
            flex-direction: column;
          }

          .accounts-table thead {
            display: none;
          }

          .accounts-table,
          .accounts-table tbody,
          .accounts-table tr,
          .accounts-table td {
            display: block;
            width: 100%;
          }

          .accounts-table tr {
            padding: 9px 15px;
            border-bottom: 1px solid #edf0f2;
          }

          .accounts-table td {
            padding: 7px 0;
            display: flex;
            justify-content: space-between;
            gap: 14px;
            border: 0;
            text-align: right;
            overflow-wrap: anywhere;
          }

          .accounts-table td::before {
            content: attr(data-label);
            flex-shrink: 0;
            color: #89959e;
            font-size: 10px;
            font-weight: 800;
            text-align: left;
          }

          .accounts-alert {
            align-items: flex-start;
            flex-direction: column;
          }
        }

        /* Admin dashboard visual refinement: scoped to this page */
        .admin-page {
          min-height: 100vh;
          display: flex;
          align-items: stretch;
          background: #f5f7fa;
          color: #26323b;
          font-family: "DM Sans", "Plus Jakarta Sans", Arial, sans-serif;
        }

        .admin-page > .admin-sidebar {
          position: sticky;
          top: 0;
          align-self: flex-start;
          height: 100vh;
          min-height: 100vh;
          flex: 0 0 250px;
          width: 250px;
          padding: 25px 17px 18px;
          background: #fff;
          border-right: 1px solid #e5ebf0;
          box-shadow: 4px 0 22px rgba(25, 45, 60, 0.025);
          z-index: 30;
        }

        .admin-page > .admin-main {
          flex: 1 1 auto;
          width: calc(100% - 250px);
          min-width: 0;
          padding: 0 30px 42px;
          background: #f5f7fa;
        }

        .admin-page > .admin-main > .admin-topbar {
          min-height: 94px;
          margin: 0 -30px 25px;
          padding: 19px 30px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          background: #fff;
          border-bottom: 1px solid #e5ebf0;
          box-shadow: 0 3px 14px rgba(25, 45, 60, 0.025);
        }

        .admin-page .admin-topbar h1 {
          margin: 4px 0 0;
          color: #202d36;
          font-size: clamp(21px, 2vw, 26px);
          font-weight: 800;
          letter-spacing: -0.7px;
        }

        .admin-page .admin-topbar p {
          margin: 5px 0 0;
          color: #71808b;
          font-size: 12px;
          line-height: 1.55;
        }

        .admin-page .admin-sidebar-group {
          margin-top: 17px;
        }

        .admin-page .admin-sidebar-section {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .admin-page .admin-sidebar-label {
          display: block;
          margin: 0 0 7px;
          padding: 0 10px;
          color: #91a0aa;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.05px;
          line-height: 1.4;
        }

        .admin-page .admin-sidebar-link {
          width: 100%;
          min-height: 43px;
          padding: 0 12px;
          display: flex;
          align-items: center;
          gap: 11px;
          border: 1px solid transparent;
          border-radius: 10px;
          color: #596a76;
          background: transparent;
          font-size: 12px;
          font-weight: 650;
          text-align: left;
          transition:
            background 0.18s ease,
            color 0.18s ease,
            border-color 0.18s ease;
        }

        .admin-page .admin-sidebar-link:hover,
        .admin-page .admin-sidebar-link.active {
          color: #236d70;
          background: #eaf5f3;
          border-color: #dcefeb;
        }

        .admin-page .admin-sidebar-link.active {
          font-weight: 800;
        }

        .admin-page .services-content,
        .admin-page .reports-content,
        .admin-page .ratings-content,
        .admin-page .accounts-content {
          width: 100%;
          max-width: 1480px;
          margin: 0 auto;
        }

        .admin-page .services-summary-card,
        .admin-page .reports-summary-card,
        .admin-page .ratings-summary-card,
        .admin-page .accounts-summary-card,
        .admin-page .admin-panel {
          border: 1px solid #e5ebf0;
          border-radius: 15px;
          background: #fff;
          box-shadow: 0 5px 18px rgba(27, 48, 62, 0.035);
        }

        .admin-page .services-table-wrap,
        .admin-page .reports-table-wrap,
        .admin-page .ratings-table-wrap,
        .admin-page .accounts-table-wrap {
          overflow-x: auto;
          border: 1px solid #e8edf1;
          border-radius: 12px;
          background: #fff;
        }

        .admin-page .admin-data-indicator {
          color: #34765f;
          background: #edf7f1;
          border: 1px solid #dcefe3;
          border-radius: 30px;
          padding: 8px 12px;
          font-size: 11px;
          font-weight: 700;
        }

        .admin-page.sidebar-closed > .admin-sidebar {
          display: none;
        }

        .admin-page.sidebar-closed > .admin-main {
          width: 100%;
        }

        @media (max-width: 800px) {
          .admin-page > .admin-sidebar {
            position: fixed;
            left: 0;
            top: 0;
            height: 100dvh;
            min-height: 0;
            width: min(280px, 84vw);
            flex-basis: min(280px, 84vw);
            box-shadow: 12px 0 35px rgba(20, 35, 45, 0.12);
          }

          .admin-page > .admin-main {
            width: 100%;
            padding: 0 16px 30px;
          }

          .admin-page > .admin-main > .admin-topbar {
            margin: 0 -16px 20px;
            padding: 14px 16px;
          }
        }

        @media (max-width: 520px) {
          .admin-page > .admin-main {
            padding: 0 12px 24px;
          }

          .admin-page > .admin-main > .admin-topbar {
            margin: 0 -12px 18px;
            padding: 12px;
          }

          .admin-page .admin-topbar h1 {
            font-size: 20px;
          }
        }
        .payments-content {
          width: 100%;
          max-width: 1450px;
          margin: 0 auto;
          padding: 24px 30px 40px;
        }

        .payments-alert {
          display: grid;
          gap: 5px;
          padding: 14px 16px;
          margin-bottom: 17px;
          color: #922f2f;
          background: #fff0f0;
          border: 1px solid #f1d2d2;
          border-radius: 10px;
          font-size: 12px;
        }

        .payments-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 13px;
          margin-bottom: 19px;
        }

        .payments-stat-card {
          min-width: 0;
          min-height: 112px;
          padding: 18px;
          display: grid;
          align-content: center;
          gap: 7px;
          background: #fff;
          border: 1px solid var(--vanta-border, #e4e9ee);
          border-radius: 13px;
          box-shadow: 0 2px 8px rgba(26, 42, 54, 0.04);
        }

        .payments-stat-card > span {
          color: var(--vanta-muted, #687783);
          font-size: 11px;
        }

        .payments-stat-card strong {
          color: var(--vanta-text, #26323b);
          font-size: 27px;
        }

        .payments-stat-card small {
          color: #89959e;
          font-size: 10px;
        }

        .payments-panel {
          margin-bottom: 20px;
        }

        .payments-refresh-button {
          min-height: 36px;
          padding: 0 13px;
          border: 1px solid #dce5ec;
          border-radius: 8px;
          background: #fff;
          color: var(--vanta-blue-hover, #285d87);
          font-size: 11px;
          font-weight: 750;
          white-space: nowrap;
          cursor: pointer;
        }

        .payments-refresh-button:hover {
          background: var(--vanta-blue-soft, #eaf2f9);
        }
        .payments-refresh-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .payments-filters {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 190px;
          gap: 12px;
          margin: 20px 0 12px;
        }

        .payments-filters input,
        .payments-filters select {
          width: 100%;
          min-width: 0;
          min-height: 42px;
          padding: 10px 12px;
          border: 1px solid #dce5e8;
          border-radius: 9px;
          outline: none;
          background: #fff;
          color: var(--vanta-text, #26323b);
          font-size: 12px;
        }

        .payments-filters input:focus,
        .payments-filters select:focus {
          border-color: var(--vanta-blue, #3976a8);
          box-shadow: 0 0 0 3px rgba(57, 118, 168, 0.1);
        }

        .payments-result-count {
          margin: 12px 0;
          color: #89959e;
          font-size: 11px;
        }
        .payments-table-wrap {
          width: 100%;
          overflow-x: auto;
        }
        .payments-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }

        .payments-table th {
          padding: 13px;
          background: #f7f9fb;
          color: #73818c;
          font-size: 10px;
          font-weight: 800;
          white-space: nowrap;
        }

        .payments-table td {
          padding: 14px 13px;
          border-bottom: 1px solid #edf0f3;
          color: #53616b;
          font-size: 11px;
          white-space: nowrap;
        }

        .payments-table tbody tr:last-child td {
          border-bottom: 0;
        }
        .payments-table td strong {
          color: var(--vanta-text, #26323b);
        }
        .payments-ticket-code {
          color: var(--vanta-blue-hover, #285d87);
          font-size: 10px;
          font-weight: 800;
        }
        .payments-amount {
          color: var(--vanta-text, #26323b) !important;
          font-weight: 750;
        }

        .payments-status {
          display: inline-flex;
          align-items: center;
          padding: 5px 9px;
          border-radius: 20px;
          font-size: 10px;
          font-weight: 750;
        }

        .payments-status-paid {
          color: #27845f;
          background: #e9f5ef;
        }
        .payments-status-pending {
          color: #a66b16;
          background: #fff4df;
        }
        .payments-status-failed {
          color: #c74747;
          background: #fff0f0;
        }

        .payments-empty {
          min-height: 130px;
          display: grid;
          align-content: center;
          justify-items: center;
          gap: 8px;
          border: 1px dashed #dce3e8;
          border-radius: 10px;
          color: #89959e;
          font-size: 12px;
          text-align: center;
        }

        .payments-empty strong {
          color: var(--vanta-text, #26323b);
        }

        @media (max-width: 900px) {
          .payments-content {
            padding: 20px 18px 30px;
          }
        }

        @media (max-width: 600px) {
          .payments-content {
            padding: 16px 12px 25px;
          }
          .payments-stats {
            grid-template-columns: 1fr;
            gap: 9px;
          }
          .payments-stat-card {
            min-height: 90px;
          }
          .payments-filters {
            grid-template-columns: 1fr;
          }
          .payments-panel .admin-panel-heading {
            align-items: flex-start;
          }
        }

        .staff-create-content {
          width: 100%;
          max-width: 1450px;
          margin: 0 auto;
          padding: 24px 30px 40px;
          display: grid;
          gap: 18px;
        }
        .staff-create-panel,
        .staff-list-panel {
          padding: 24px;
        }
        .staff-create-form {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
        }
        .staff-create-form label {
          display: grid;
          gap: 8px;
          color: #344054;
          font-size: 13px;
          font-weight: 650;
        }
        .staff-create-form label span {
          color: #89949d;
          font-weight: 400;
        }
        .staff-create-form input {
          width: 100%;
          min-height: 44px;
          padding: 10px 12px;
          border: 1px solid #d0d5dd;
          border-radius: 9px;
          background: #fff;
          color: #101828;
          font: inherit;
        }
        .staff-create-form input:focus {
          outline: 3px solid rgba(34, 130, 117, 0.13);
          border-color: #228275;
        }
        .staff-create-note {
          grid-column: 1/-1;
          padding: 13px 15px;
          border-radius: 9px;
          background: #f0f7f5;
          color: #52645f;
          font-size: 12px;
          line-height: 1.6;
        }
        .staff-create-form button {
          justify-self: start;
          min-height: 43px;
          padding: 0 20px;
          border: 0;
          border-radius: 9px;
          background: #167d70;
          color: #fff;
          font-weight: 750;
          cursor: pointer;
        }
        .staff-create-form button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .staff-list-panel .admin-panel-heading > strong {
          color: #167d70;
          font-size: 13px;
        }
        .staff-list-actions {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }
        .staff-list-actions > strong {
          color: #167d70;
          font-size: 13px;
        }
        .admin-profile-form {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .admin-profile-form label span {
          color: #89949d;
          font-size: 11px;
          font-weight: 400;
        }
        @media (max-width: 700px) {
          .admin-profile-form {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 700px) {
          .staff-create-content {
            padding: 18px 14px 28px;
          }
          .staff-create-form {
            grid-template-columns: 1fr;
          }
        }

        .settings-content {
          width: 100%;
          max-width: 1450px;
          margin: 0 auto;
          padding: 24px 30px 40px;
        }
        .settings-panel {
          padding: 24px;
        }
        .settings-form {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
        }
        .settings-form label {
          display: grid;
          gap: 8px;
          color: #344054;
          font-size: 13px;
          font-weight: 600;
        }
        .settings-form input {
          width: 100%;
          min-height: 44px;
          padding: 10px 12px;
          border: 1px solid #d0d5dd;
          border-radius: 9px;
          background: #fff;
          color: #101828;
          font: inherit;
        }
        .settings-form p {
          grid-column: 1/-1;
          margin: 0;
          color: #667085;
          font-size: 12px;
        }
        .settings-form button {
          justify-self: start;
          min-height: 42px;
          padding: 0 20px;
          border: 0;
          border-radius: 9px;
          background: #167d70;
          color: #fff;
          font-weight: 700;
          cursor: pointer;
        }
        .settings-form button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        @media (max-width: 700px) {
          .settings-content {
            padding: 18px 14px 28px;
          }
          .settings-form {
            grid-template-columns: 1fr;
          }
        }

        /* ADMIN MOBILE HEADER: hanya tombol tema dan hamburger */
        @media (max-width: 800px) {
          .admin-page > .admin-main > .admin-topbar {
            min-height: 66px !important;
            height: 66px !important;
            display: flex !important;
            align-items: center !important;
            justify-content: flex-end !important;
            gap: 10px !important;
          }

          .admin-page > .admin-main > .admin-topbar .admin-topbar-copy,
          .admin-page > .admin-main > .admin-topbar .admin-data-indicator {
            display: none !important;
          }

          .admin-page > .admin-main > .admin-topbar .admin-topbar-actions {
            display: flex !important;
            align-items: center !important;
            justify-content: flex-end !important;
            gap: 9px !important;
            width: auto !important;
            margin-left: auto !important;
          }

          .admin-page > .admin-main > .admin-topbar .admin-desktop-theme-toggle,
          .admin-page > .admin-main > .admin-topbar .admin-menu-toggle {
            display: inline-flex !important;
            flex: 0 0 42px !important;
            width: 42px !important;
            height: 42px !important;
            min-width: 42px !important;
            align-items: center !important;
            justify-content: center !important;
          }
        }

        .admin-page .admin-sidebar-logout {
          display: flex;
          width: 100%;
          min-height: 42px;
          align-items: center;
          justify-content: flex-start;
          gap: 10px;
          margin-top: 12px;
          padding: 0 12px;
          border: 1px solid var(--vanta-border, #e4e9ee);
          border-radius: 10px;
          background: var(--vanta-surface, #fff);
          color: var(--vanta-text, #26323b);
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          text-align: left;
          cursor: pointer;
        }

        .admin-page .admin-sidebar-logout:hover {
          border-color: #e8caca;
          background: #fff5f5;
          color: #b42318;
        }

        .admin-page .admin-sidebar-logout:disabled {
          opacity: 0.6;
          cursor: wait;
        }

        :root[data-theme="dark"] .admin-page .admin-sidebar-logout {
          background: #202a34;
          border-color: #303b46;
          color: #e7edf2;
        }

        @media (max-width: 800px) {
          .admin-page > .admin-sidebar {
            z-index: 1202 !important;
          }
        }

        /* ADMIN MOBILE BACKDROP: area luar sidebar dapat diklik untuk menutup menu */
        .admin-sidebar-backdrop {
          display: none;
        }

        @media (max-width: 800px) {
          .admin-sidebar-backdrop {
            display: block;
            position: fixed;
            inset: 0;
            width: 100%;
            height: 100%;
            padding: 0;
            border: 0;
            background: rgba(24, 39, 50, 0.35);
            z-index: 1201;
            cursor: pointer;
          }

          .admin-page > .admin-sidebar {
            z-index: 1202 !important;
          }
        }

        /* ADMIN SIDEBAR: seluruh isi, termasuk profil dan tombol keluar, ikut di-scroll */
        .admin-page > .admin-sidebar {
          display: flex !important;
          flex-direction: column !important;
          align-items: stretch !important;
          height: 100vh !important;
          height: 100dvh !important;
          max-height: 100vh !important;
          max-height: 100dvh !important;
          min-height: 0 !important;
          overflow-x: hidden !important;
          overflow-y: auto !important;
          overscroll-behavior: contain;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: thin;
          scrollbar-color: #aeb9c1 transparent;
          box-sizing: border-box;
        }

        .admin-page > .admin-sidebar > * {
          flex: 0 0 auto !important;
          min-height: max-content;
        }

        .admin-page > .admin-sidebar > .admin-sidebar-bottom {
          position: static !important;
          inset: auto !important;
          bottom: auto !important;
          margin-top: 22px !important;
          padding-bottom: max(18px, env(safe-area-inset-bottom)) !important;
          flex: 0 0 auto !important;
          width: 100%;
          box-sizing: border-box;
        }

        @media (max-width: 800px) {
          .admin-page > .admin-sidebar {
            top: 0 !important;
            bottom: 0 !important;
            height: 100dvh !important;
            max-height: 100dvh !important;
            min-height: 0 !important;
            padding-top: max(18px, env(safe-area-inset-top)) !important;
            padding-bottom: max(12px, env(safe-area-inset-bottom)) !important;
          }

          .admin-page > .admin-sidebar > .admin-sidebar-bottom {
            margin-top: 22px !important;
            padding-bottom: 12px !important;
          }
        }

        .admin-avatar-editor {
          grid-column: 1 / -1;
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 14px;
          padding: 14px;
          border: 1px solid var(--vanta-border, #e4e9ee);
          border-radius: 12px;
          background: var(--vanta-surface, #fff);
        }
        .admin-avatar-preview,
        .admin-sidebar-avatar {
          overflow: hidden;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #eaf2f9;
          color: #3976a8;
          font-weight: 800;
        }
        .admin-avatar-preview {
          width: 76px;
          height: 76px;
          flex: 0 0 76px;
          font-size: 27px;
        }
        .admin-avatar-preview img,
        .admin-sidebar-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .admin-avatar-upload {
          display: inline-flex !important;
          width: fit-content;
          min-height: 38px;
          padding: 0 13px;
          align-items: center;
          justify-content: center;
          border-radius: 8px;
          background: var(--vanta-blue, #3976a8);
          color: #fff !important;
          font-size: 11px !important;
          font-weight: 750 !important;
          cursor: pointer;
        }
        .admin-avatar-upload input {
          display: none;
        }
        .admin-avatar-editor > small {
          flex-basis: 100%;
          color: var(--vanta-muted, #687783);
          font-size: 10px;
        }
        .admin-page .admin-sidebar-avatar {
          width: 38px;
          height: 38px;
          flex: 0 0 38px;
        }
      `}</style>
    </main>
  );
}
