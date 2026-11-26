"use client";

import { useState } from "react";
import AdminSidebar from "@/components/admin-sidebar";

type Service = {
  id: number;
  code: string;
  name: string;
  description: string;
  price: number | null;
  active: boolean;
};

const INITIAL_SERVICES: Service[] = [
  {
    id: 1,
    code: "CUCI",
    name: "Cuci Saja",
    description: "Layanan pencucian pakaian",
    price: null,
    active: true,
  },
  {
    id: 2,
    code: "CUCI_LIPAT",
    name: "Cuci dan Lipat",
    description: "Layanan pencucian dan pelipatan pakaian",
    price: null,
    active: true,
  },
  {
    id: 3,
    code: "PAKET_LENGKAP",
    name: "Paket Lengkap",
    description: "Cuci, setrika, dan lipat",
    price: null,
    active: true,
  },
];

function formatPrice(price: number | null) {
  if (price === null) return "Belum ditentukan";

  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(price);
}

export default function AdminServicesPage() {
  const [services, setServices] = useState(INITIAL_SERVICES);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [code, setCode] = useState("");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const activeCount = services.filter((item) => item.active).length;

  function resetForm() {
    setName("");
    setDescription("");
    setCode("");
    setPrice("");
    setEditingId(null);
    setError("");
    setShowForm(false);
  }

  function openAddForm() {
    resetForm();
    setShowForm(true);
  }

  function openEditForm(service: Service) {
    setEditingId(service.id);
    setName(service.name);
    setDescription(service.description);
    setCode(service.code);
    setPrice(service.price === null ? "" : String(service.price));
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function saveService(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!name.trim() || !code.trim()) {
      setError("Nama dan kode layanan wajib diisi.");
      return;
    }

    if (
      price.trim() !== "" &&
      (!Number.isFinite(Number(price)) || Number(price) < 0)
    ) {
      setError("Tarif harus berupa angka nol atau lebih.");
      return;
    }

    const normalizedCode = code.trim().toUpperCase();

    const duplicate = services.some(
      (item) =>
        item.code.toUpperCase() === normalizedCode && item.id !== editingId,
    );

    if (duplicate) {
      setError("Kode layanan sudah digunakan.");
      return;
    }

    const serviceData = {
      code: normalizedCode,
      name: name.trim(),
      description: description.trim(),
      price: price.trim() === "" ? null : Number(price),
    };

    if (editingId !== null) {
      setServices((current) =>
        current.map((item) =>
          item.id === editingId ? { ...item, ...serviceData } : item,
        ),
      );

      setSuccess("Layanan berhasil diperbarui pada data demonstrasi.");
    } else {
      setServices((current) => [
        ...current,
        {
          id: Math.max(0, ...current.map((item) => item.id)) + 1,
          ...serviceData,
          active: true,
        },
      ]);

      setSuccess("Layanan berhasil ditambahkan pada data demonstrasi.");
    }

    resetForm();
  }

  function toggleService(id: number) {
    setServices((current) =>
      current.map((item) =>
        item.id === id ? { ...item, active: !item.active } : item,
      ),
    );
  }

  return (
    <main className="services-page">
      <AdminSidebar />

      <section className="services-main">
        <header className="services-topbar">
          <div>
            <span>VANTA / ADMIN / LAYANAN</span>
            <h1>Layanan & Tarif</h1>
          </div>

          <div className="services-admin-avatar">A</div>
        </header>

        <div className="services-welcome">
          <div>
            <h2>Pengaturan Layanan Laundry</h2>
            <p>
              Kelola jenis layanan dan tarif yang digunakan dalam perhitungan
              transaksi pelanggan.
            </p>
          </div>

          <button
            type="button"
            className="services-add-button"
            onClick={openAddForm}
          >
            + Tambah Layanan
          </button>
        </div>

        {success && (
          <div className="services-success" role="status">
            {success}
          </div>
        )}

        <section className="services-stat-grid">
          <article>
            <span>Total Layanan</span>
            <strong>{services.length}</strong>
            <small>Seluruh jenis layanan</small>
          </article>

          <article>
            <span>Layanan Aktif</span>
            <strong>{activeCount}</strong>
            <small>Dapat digunakan</small>
          </article>

          <article>
            <span>Layanan Nonaktif</span>
            <strong>{services.length - activeCount}</strong>
            <small>Tidak tersedia untuk pesanan baru</small>
          </article>
        </section>

        {showForm && (
          <section className="services-form-panel">
            <div className="services-form-heading">
              <div>
                <h3>
                  {editingId !== null ? "Edit Layanan" : "Tambah Layanan Baru"}
                </h3>
                <p>Lengkapi informasi layanan di bawah ini.</p>
              </div>

              <button type="button" onClick={resetForm}>
                ×
              </button>
            </div>

            <form onSubmit={saveService}>
              <div className="services-form-grid">
                <label>
                  Nama layanan
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Cuci dan Lipat"
                    required
                  />
                </label>

                <label>
                  Kode layanan
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="Contoh: CUCI_LIPAT"
                    required
                  />
                </label>

                <label>
                  Tarif per kilogram (Rp)
                  <input
                    type="number"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="Kosongkan jika belum ditentukan"
                  />
                </label>

                <label>
                  Deskripsi
                  <input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Keterangan layanan"
                  />
                </label>
              </div>

              {error && <p className="services-error">{error}</p>}

              <div className="services-form-actions">
                <button type="button" onClick={resetForm}>
                  Batal
                </button>

                <button type="submit" className="services-save-button">
                  Simpan Layanan
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="services-table-panel">
          <div className="services-table-heading">
            <div>
              <h3>Daftar Layanan</h3>
              <p>Jenis layanan yang tersedia pada sistem VANTA.</p>
            </div>

            <span>{services.length} layanan</span>
          </div>

          <div className="services-table-wrap">
            <table className="services-table">
              <thead>
                <tr>
                  <th>KODE</th>
                  <th>NAMA LAYANAN</th>
                  <th>DESKRIPSI</th>
                  <th>TARIF / KG</th>
                  <th>STATUS</th>
                  <th>AKSI</th>
                </tr>
              </thead>

              <tbody>
                {services.map((service) => (
                  <tr key={service.id}>
                    <td>
                      <strong>{service.code}</strong>
                    </td>

                    <td>{service.name}</td>

                    <td>{service.description || "—"}</td>

                    <td>{formatPrice(service.price)}</td>

                    <td>
                      <span
                        className={`services-status ${
                          service.active ? "active" : "inactive"
                        }`}
                      >
                        {service.active ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>

                    <td>
                      <div className="services-row-actions">
                        <button
                          type="button"
                          onClick={() => openEditForm(service)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className={service.active ? "deactivate" : "activate"}
                          onClick={() => toggleService(service.id)}
                        >
                          {service.active ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {services.length === 0 && (
            <div className="services-empty">
              Belum ada layanan. Tambahkan layanan pertama Anda.
            </div>
          )}
        </section>

        <div className="services-info">
          <span>i</span>

          <div>
            <strong>Catatan pengaturan tarif</strong>
            <p>
              Tarif yang diatur pada halaman ini merupakan tarif per kilogram.
              Barang satuan seperti handuk, selimut, dan jaket memerlukan
              konfigurasi harga per item tersendiri.
            </p>
          </div>
        </div>

        <footer className="services-footer">
          VANTA LaundryUNAI · Manajemen Layanan
        </footer>
      </section>
    </main>
  );
}
