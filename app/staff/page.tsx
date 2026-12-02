"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "@/lib/supabase";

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

const STATUSES = ["Diterima", "Diproses", "Selesai", "Diambil"];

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

export default function Staff() {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [staffName, setStaffName] = useState("Petugas VANTA");
  const [staffRole, setStaffRole] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [showForm, setShowForm] = useState(true);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [serviceCode, setServiceCode] = useState("");
  const [weight, setWeight] = useState("");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<ItemInput[]>([]);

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
              created_by,
              ticket_items (
                item_name,
                quantity,
                line_total
              )
            `,
          )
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
    setLoggedIn(true);
    await Promise.all([loadDashboard(), loadCustomers()]);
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
      }

      if (event === "SIGNED_IN") {
        window.location.reload();
      }
    });

    return () => subscription.unsubscribe();
  }, [verifyStaff]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase) {
      setMessage("Supabase belum dikonfigurasi.");
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;

      await verifyStaff();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Login gagal. Periksa kembali akun.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function logout() {
    if (!supabase) return;

    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(error.message);
      return;
    }

    setLoggedIn(false);
    setPassword("");
    setOrders([]);
    setMessage("Kamu telah keluar dari akun.");
  }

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
    received: orders.filter((o) => o.status === "Diterima").length,
    processing: orders.filter((o) =>
      [
        "Diproses",
        "Sedang Dicuci",
        "Sedang Disetrika",
        "Sedang Dilipat",
      ].includes(o.status),
    ).length,
    completed: orders.filter((o) =>
      ["Selesai", "Siap Diambil", "Diambil"].includes(o.status),
    ).length,
    unpaid: orders.filter((o) => o.payment_status === "Belum Bayar").length,
  };

  async function createOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Pastikan klien Supabase tersedia sebelum membuat pesanan.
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

    // Email opsional. Format diperiksa hanya jika email diisi.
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
          : null,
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
      `Batalkan pesanan ${order.ticket_code ?? order.id}? Pesanan tidak dihapus permanen dan riwayatnya tetap tersimpan.`,
    );
    if (!confirmed) return;
    setSubmitting(true);
    setMessage("");
    try {
      const { error } = await supabase.rpc("staff_cancel_ticket", {
        p_ticket_id: id,
        p_reason: reason.trim(),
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

  if (!loggedIn) {
    return (
      <main className="shell">
        <header className="topbar">
          <Link className="logo" href="/">
            VANTA
          </Link>
          <Link href="/">Halaman mahasiswa</Link>
        </header>

        <section className="staff-login-layout">
          <div className="staff-login-intro">
            <span className="section-eyebrow">VANTA MANAGEMENT</span>
            <h1>Kelola layanan laundry dengan lebih teratur.</h1>
            <p>
              Dashboard operasional LaundryUNAI untuk mengelola pelanggan,
              pesanan, pembayaran, dan proses laundry.
            </p>
            <div className="staff-login-features">
              <div>✓ Manajemen pesanan</div>
              <div>✓ Pemantauan pembayaran</div>
              <div>✓ Status pengerjaan laundry</div>
            </div>
          </div>

          <form className="staff-login-card" onSubmit={handleLogin}>
            <div className="staff-login-icon">V</div>
            <span className="section-eyebrow">STAFF ACCESS</span>
            <h2>Masuk ke dashboard</h2>
            <p className="muted">Login petugas VANTA.</p>

            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nama@email.com"
              autoComplete="username"
              required
            />

            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Masukkan password"
              autoComplete="current-password"
              required
            />

            {message && <p className="warning">{message}</p>}

            <button
              className="primary wide"
              type="submit"
              disabled={submitting}
            >
              {submitting ? "Memeriksa akun..." : "Masuk ke dashboard"}
            </button>

            <p className="tiny">
              Akses hanya untuk akun yang terdaftar pada staff_profiles.
            </p>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="shell staff-app">
      <aside className="staff-sidebar">
        <Link className="logo" href="/staff">
          VANTA
        </Link>
        <span className="sidebar-caption">LAUNDRY MANAGEMENT</span>

        <div className="sidebar-group">
          <span className="sidebar-label">MENU UTAMA</span>
          <a className="sidebar-link active" href="#dashboard">
            ▦ Dashboard
          </a>
          <a className="sidebar-link" href="#pesanan">
            ▤ Daftar pesanan
          </a>
          <a className="sidebar-link" href="#buat-pesanan">
            ＋ Buat pesanan
          </a>
          <a className="sidebar-link" href="#pelanggan">
            ♙ Data pelanggan
          </a>
          <Link className="sidebar-link" href="/staff/settings">
            ⚙ Pengaturan Akun
          </Link>
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="user-avatar">P</div>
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

      <div className="staff-main">
        <header className="staff-topbar">
          <div>
            <span className="section-eyebrow">LAUNDRYUNAI / OPERASIONAL</span>
            <h1>Dashboard</h1>
          </div>
          <div className="staff-top-actions">
            <span className="connection-status">
              <i /> Terhubung ke Supabase
            </span>
            <button
              className="secondary"
              type="button"
              onClick={() => void loadDashboard()}
              disabled={loading}
            >
              ↻ Perbarui
            </button>
          </div>
        </header>

        <section id="dashboard" className="staff-content">
          <div className="welcome-row">
            <div>
              <h2>Selamat bekerja!</h2>
              <p>Berikut ringkasan aktivitas laundry saat ini.</p>
            </div>
            <button
              className="primary"
              type="button"
              onClick={() => {
                setShowForm(true);
                document.getElementById("buat-pesanan")?.scrollIntoView({
                  behavior: "smooth",
                });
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

          {message && (
            <div className="staff-message">
              <span>{message}</span>
              <button type="button" onClick={() => setMessage("")}>
                ×
              </button>
            </div>
          )}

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
                      onChange={(e) => setCustomerName(e.target.value)}
                      maxLength={120}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>Nomor HP</label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      maxLength={20}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>Email akun pelanggan (opsional)</label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="Kosongkan jika pelanggan belum memiliki akun"
                      maxLength={254}
                      autoComplete="off"
                    />
                    <small>
                      Jika email terdaftar di VANTA, pesanan akan terhubung
                      dengan akun pelanggan. Jika tidak, pesanan dibuat sebagai
                      pelanggan tamu.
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
                      onChange={(e) => setWeight(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>Jenis layanan</label>
                    <select
                      value={serviceCode}
                      onChange={(e) => setServiceCode(e.target.value)}
                      required
                    >
                      {services.map((service) => (
                        <option
                          key={service.service_code}
                          value={service.service_code}
                        >
                          {service.service_name} — {money(service.price_per_kg)}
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
                              onChange={(e) =>
                                updateItem(index, "item_code", e.target.value)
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
                              onChange={(e) =>
                                updateItem(
                                  index,
                                  "quantity",
                                  Number(e.target.value),
                                )
                              }
                            />
                          </div>

                          <div className="form-field">
                            <label>Catatan</label>
                            <input
                              value={item.notes}
                              onChange={(e) =>
                                updateItem(index, "notes", e.target.value)
                              }
                              maxLength={160}
                              placeholder="Opsional"
                            />
                          </div>
                        </div>

                        <small>
                          {product
                            ? `${money(product.price)} × ${item.quantity} = ${money(product.price * item.quantity)}`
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
                    onChange={(e) => setNote(e.target.value)}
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
                  Pesanan akan menunggu pembayaran. Kode tiket baru diterbitkan
                  setelah pembayaran berhasil diverifikasi.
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
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari ID, nama, atau nomor HP..."
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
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
                      <th>PELANGGAN / TIKET</th>
                      <th>BERAT</th>
                      <th>TOTAL</th>
                      <th>STATUS CUCIAN</th>
                      <th>PEMBAYARAN</th>
                      <th>AKSI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((order) => (
                      <tr key={order.id}>
                        <td>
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
                            onChange={(e) =>
                              void updateStatus(order.id, e.target.value)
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
                          {order.status !== "Dibatalkan" ? (
                            <button
                              type="button"
                              className="remove-item"
                              disabled={
                                submitting || order.payment_status === "Lunas"
                              }
                              onClick={() => void cancelOrder(order.id)}
                            >
                              Batalkan
                            </button>
                          ) : (
                            <span className="payment-pill unpaid">
                              Dibatalkan
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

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
              Staff hanya dapat melihat data pelanggan. Perubahan akun pelanggan
              hanya dapat dilakukan oleh Admin.
            </p>
          </section>

          <footer className="staff-footer">
            VANTA · LaundryUNAI
            <span>Panel operasional petugas · Data Supabase</span>
          </footer>
        </section>
      </div>
    </main>
  );
}
