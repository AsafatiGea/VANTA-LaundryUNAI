"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { FormEvent } from "react";

type LaundryStatus =
  | "Menunggu pembayaran"
  | "Diterima"
  | "Diproses"
  | "Selesai"
  | "Diambil";

type Order = {
  id: number;
  code: string | null;
  customer: string;
  phone: string;
  service: string;
  weight: number;
  total: number | null;
  payment: "Menunggu" | "Lunas";
  status: LaundryStatus;
  date: string;
};

type ItemInput = {
  type: string;
  quantity: number;
  notes: string;
};

const ITEM_TYPES = [
  "Pakaian biasa",
  "Sleeping bag",
  "Handuk",
  "Selimut kecil",
  "Selimut besar",
  "Sprei",
  "Bed cover",
  "Jaket",
  "Boneka",
  "Lainnya",
];

const SERVICES = ["Cuci Saja", "Cuci dan Lipat", "Cuci, Setrika, dan Lipat"];

const INITIAL_ORDERS: Order[] = [
  {
    id: 1,
    code: "VNT-00125",
    customer: "Pelanggan A",
    phone: "081234567890",
    service: "Cuci dan Lipat",
    weight: 3,
    total: 25000,
    payment: "Lunas",
    status: "Diproses",
    date: "26 Nov 2026, 08.30",
  },
  {
    id: 2,
    code: "VNT-00124",
    customer: "Pelanggan B",
    phone: "081234567891",
    service: "Cuci, Setrika, dan Lipat",
    weight: 4,
    total: 35000,
    payment: "Lunas",
    status: "Selesai",
    date: "26 Nov 2026, 09.15",
  },
  {
    id: 3,
    code: "VNT-00123",
    customer: "Pelanggan C",
    phone: "081234567892",
    service: "Cuci Saja",
    weight: 2,
    total: 18000,
    payment: "Lunas",
    status: "Diterima",
    date: "25 Nov 2026, 13.20",
  },
  {
    id: 4,
    code: null,
    customer: "Pelanggan D",
    phone: "081234567893",
    service: "Cuci dan Lipat",
    weight: 3,
    total: null,
    payment: "Menunggu",
    status: "Menunggu pembayaran",
    date: "25 Nov 2026, 14.10",
  },
];

const EMPTY_ITEM: ItemInput = {
  type: "Pakaian biasa",
  quantity: 1,
  notes: "",
};

const money = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

export default function Staff() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orders, setOrders] = useState(INITIAL_ORDERS);

  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [showForm, setShowForm] = useState(true);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [service, setService] = useState(SERVICES[0]);
  const [weight, setWeight] = useState("");
  const [estimated, setEstimated] = useState("");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<ItemInput[]>([{ ...EMPTY_ITEM }]);

  const filteredOrders = useMemo(() => {
    const query = search.toLowerCase();

    return orders.filter((order) => {
      const matchesSearch =
        (order.code || "belum terbit").toLowerCase().includes(query) ||
        order.customer.toLowerCase().includes(query) ||
        order.phone.includes(query);

      const matchesStatus =
        statusFilter === "Semua" || order.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);

  const stats = useMemo(
    () => ({
      total: orders.length,
      received: orders.filter((order) => order.status === "Diterima").length,
      processing: orders.filter((order) => order.status === "Diproses").length,
      completed: orders.filter(
        (order) => order.status === "Selesai" || order.status === "Diambil",
      ).length,
      unpaid: orders.filter((order) => order.payment === "Menunggu").length,
    }),
    [orders],
  );

  function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoggedIn(true);
    setMessage("Mode demonstrasi aktif. Tidak ada akun yang diautentikasi.");
  }

  function logout() {
    setLoggedIn(false);
    setPassword("");
    setMessage("");
  }

  function addItem() {
    setItems((current) => [...current, { ...EMPTY_ITEM }]);
  }

  function removeItem(index: number) {
    setItems((current) => current.filter((_, i) => i !== index));
  }

  function changeItem(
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

  function createOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!customerName.trim() || !customerPhone.trim()) {
      setMessage("Lengkapi informasi pelanggan terlebih dahulu.");
      return;
    }

    if (!/^[0-9+()\-\s]{8,20}$/.test(customerPhone.trim())) {
      setMessage("Format nomor HP belum benar.");
      return;
    }

    if (!weight || Number(weight) <= 0) {
      setMessage("Berat cucian harus lebih dari 0 kg.");
      return;
    }

    if (
      items.length === 0 ||
      items.some((item) => !item.quantity || item.quantity < 1)
    ) {
      setMessage("Periksa kembali jumlah barang.");
      return;
    }

    const newOrder: Order = {
      id: Date.now(),
      code: null,
      customer: customerName.trim(),
      phone: customerPhone.trim(),
      service,
      weight: Number(weight),
      total: null,
      payment: "Menunggu",
      status: "Menunggu pembayaran",
      date: new Date().toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    };

    setOrders((current) => [newOrder, ...current]);
    setCustomerName("");
    setCustomerPhone("");
    setService(SERVICES[0]);
    setWeight("");
    setEstimated("");
    setNote("");
    setItems([{ ...EMPTY_ITEM }]);
    setMessage(
      "Pesanan demonstrasi berhasil ditambahkan. Menunggu pembayaran.",
    );
    setShowForm(false);
  }

  function updateStatus(id: number, status: LaundryStatus) {
    setOrders((current) =>
      current.map((order) => {
        if (order.id !== id) return order;

        if (order.payment !== "Lunas") return order;

        return { ...order, status };
      }),
    );

    setMessage("Status pesanan demonstrasi diperbarui.");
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
            <p className="muted">Tampilan demonstrasi panel petugas VANTA.</p>

            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nama@email.com"
              required
            />

            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Masukkan password"
              required
            />

            <button className="primary wide" type="submit">
              Masuk ke dashboard
            </button>

            <p className="warning">
              Mode UI demonstrasi. Login ini tidak terhubung ke sistem
              autentikasi.
            </p>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="shell staff-app">
      <aside className="staff-sidebar">
        <Link className="logo" href="/">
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
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="user-avatar">P</div>
            <div>
              <b>Petugas VANTA</b>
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
              <i /> Mode demonstrasi
            </span>
            <button
              className="secondary"
              type="button"
              onClick={() => setMessage("Data demonstrasi sedang ditampilkan.")}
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
            <article className="staff-stat-card">
              <span>Total pesanan</span>
              <strong>{stats.total}</strong>
              <small>Pesanan tercatat</small>
            </article>
            <article className="staff-stat-card">
              <span>Baru diterima</span>
              <strong>{stats.received}</strong>
              <small>Menunggu pengerjaan</small>
            </article>
            <article className="staff-stat-card">
              <span>Sedang diproses</span>
              <strong>{stats.processing}</strong>
              <small>Dalam pengerjaan</small>
            </article>
            <article className="staff-stat-card">
              <span>Selesai / diambil</span>
              <strong>{stats.completed}</strong>
              <small>Pesanan selesai</small>
            </article>
            <article className="staff-stat-card">
              <span>Menunggu pembayaran</span>
              <strong>{stats.unpaid}</strong>
              <small>Belum memiliki tiket</small>
            </article>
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
                <p>Masukkan informasi pelanggan dan rincian cucian.</p>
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
                      onChange={(event) => setCustomerName(event.target.value)}
                      placeholder="Nama lengkap pelanggan"
                      maxLength={120}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>Nomor HP</label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(event) => setCustomerPhone(event.target.value)}
                      placeholder="08xxxxxxxxxx"
                      maxLength={20}
                      required
                    />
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
                      min="0.1"
                      step="0.1"
                      value={weight}
                      onChange={(event) => setWeight(event.target.value)}
                      placeholder="Contoh: 3.5"
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>Jenis layanan</label>
                    <select
                      value={service}
                      onChange={(event) => setService(event.target.value)}
                    >
                      {SERVICES.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Estimasi selesai</label>
                    <input
                      type="datetime-local"
                      value={estimated}
                      onChange={(event) => setEstimated(event.target.value)}
                    />
                  </div>
                </div>

                <div className="form-section-title">
                  <span>03</span>
                  <div>
                    <b>Rincian jenis barang</b>
                    <small>Tambahkan barang yang diserahkan pelanggan.</small>
                  </div>
                </div>

                <div className="item-list">
                  {items.map((item, index) => (
                    <div className="item-entry" key={index}>
                      <div className="item-entry-heading">
                        <b>Barang {index + 1}</b>
                        {items.length > 1 && (
                          <button
                            type="button"
                            className="remove-item"
                            onClick={() => removeItem(index)}
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                      <div className="form-grid item-grid">
                        <div className="form-field">
                          <label>Jenis barang</label>
                          <select
                            value={item.type}
                            onChange={(event) =>
                              changeItem(index, "type", event.target.value)
                            }
                          >
                            {ITEM_TYPES.map((type) => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="form-field">
                          <label>Jumlah barang</label>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={item.quantity}
                            onChange={(event) =>
                              changeItem(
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
                              changeItem(index, "notes", event.target.value)
                            }
                            placeholder="Catatan tambahan"
                            maxLength={160}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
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
                    placeholder="Catatan tambahan (opsional)"
                    maxLength={160}
                  />
                </div>

                <div className="order-summary">
                  <div>
                    <span>Berat cucian</span>
                    <b>{weight || "0"} kg</b>
                  </div>
                  <div>
                    <span>Jenis layanan</span>
                    <b>{service}</b>
                  </div>
                  <div>
                    <span>Jenis barang</span>
                    <b>{items.length} kategori</b>
                  </div>
                  <div className="summary-total">
                    <span>Estimasi total</span>
                    <strong>Menunggu konfigurasi tarif</strong>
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
                  <button className="primary" type="submit">
                    Buat pesanan <span>→</span>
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
                <p>Periksa dan perbarui perkembangan laundry.</p>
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
                  "Menunggu pembayaran",
                  "Diterima",
                  "Diproses",
                  "Selesai",
                  "Diambil",
                ].map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="empty-orders">
                <div>▤</div>
                <b>Belum ada pesanan</b>
                <p>Pesanan yang tercatat akan muncul di bagian ini.</p>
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
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((order) => (
                      <tr key={order.id}>
                        <td>
                          <b>{order.customer}</b>
                          <small>
                            {order.code || "Tiket belum diterbitkan"}
                          </small>
                          <small>{order.date}</small>
                        </td>
                        <td>{order.weight} kg</td>
                        <td>
                          {order.total === null
                            ? "Menunggu tarif"
                            : money(order.total)}
                        </td>
                        <td>
                          <select
                            className="status-select"
                            value={order.status}
                            disabled={order.payment !== "Lunas"}
                            onChange={(event) =>
                              updateStatus(
                                order.id,
                                event.target.value as LaundryStatus,
                              )
                            }
                          >
                            {[
                              "Menunggu pembayaran",
                              "Diterima",
                              "Diproses",
                              "Selesai",
                              "Diambil",
                            ].map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <span
                            className={`payment-pill ${order.payment === "Lunas" ? "paid" : "unpaid"}`}
                          >
                            {order.payment}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <footer className="staff-footer">
            VANTA · LaundryUNAI
            <span>Panel operasional petugas · Mode demonstrasi</span>
          </footer>
        </section>
      </div>
    </main>
  );
}
