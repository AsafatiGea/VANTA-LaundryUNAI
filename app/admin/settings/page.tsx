"use client";

import { useState } from "react";
import AdminSidebar from "@/components/admin-sidebar";

type SettingsTab = "umum" | "operasional" | "pembayaran" | "notifikasi";

export default function AdminSettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>("umum");
  const [saved, setSaved] = useState(false);

  const [general, setGeneral] = useState({
    name: "VANTA LaundryUNAI",
    email: "laundry@unai.edu",
    phone: "",
    address: "Universitas Advent Indonesia",
    description: "Layanan laundry untuk mahasiswa dan civitas UNAI.",
  });

  const [operation, setOperation] = useState({
    openTime: "07:00",
    closeTime: "18:00",
    estimatedDays: "2",
    maxWeight: "20",
    acceptingOrders: true,
  });

  const [payments, setPayments] = useState({
    qris: true,
    dana: true,
    seabank: true,
    bri: true,
  });

  const [notifications, setNotifications] = useState({
    newOrder: true,
    payment: true,
    completed: true,
    feedback: false,
  });

  function saveSettings(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  }

  return (
    <main className="vanta-settings">
      <AdminSidebar />

      <section className="vanta-settings-content">
        <header className="vanta-settings-header">
          <div>
            <div className="vanta-settings-breadcrumb">
              Admin / <strong>Pengaturan</strong>
            </div>

            <h1>Pengaturan Sistem</h1>

            <p>Kelola konfigurasi dan preferensi operasional VANTA.</p>
          </div>

          <span className="vanta-settings-mode">Mode demonstrasi</span>
        </header>

        <div className="vanta-settings-layout">
          <nav className="vanta-settings-tabs">
            <button
              type="button"
              className={activeTab === "umum" ? "active" : ""}
              onClick={() => setActiveTab("umum")}
            >
              <span>▣</span>

              <span>
                <strong>Informasi Umum</strong>
                <small>Identitas dan kontak laundry</small>
              </span>
            </button>

            <button
              type="button"
              className={activeTab === "operasional" ? "active" : ""}
              onClick={() => setActiveTab("operasional")}
            >
              <span>◷</span>

              <span>
                <strong>Operasional</strong>
                <small>Jam dan kapasitas layanan</small>
              </span>
            </button>

            <button
              type="button"
              className={activeTab === "pembayaran" ? "active" : ""}
              onClick={() => setActiveTab("pembayaran")}
            >
              <span>▤</span>

              <span>
                <strong>Pembayaran</strong>
                <small>Metode pembayaran tersedia</small>
              </span>
            </button>

            <button
              type="button"
              className={activeTab === "notifikasi" ? "active" : ""}
              onClick={() => setActiveTab("notifikasi")}
            >
              <span>♧</span>

              <span>
                <strong>Notifikasi</strong>
                <small>Pemberitahuan sistem</small>
              </span>
            </button>
          </nav>

          <form className="vanta-settings-panel" onSubmit={saveSettings}>
            {activeTab === "umum" && (
              <>
                <div className="vanta-settings-panel-heading">
                  <h2>Informasi Umum</h2>
                  <p>Informasi identitas yang digunakan pada layanan VANTA.</p>
                </div>

                <div className="vanta-settings-logo">
                  <div>V</div>

                  <span>
                    <strong>Logo VANTA</strong>
                    <small>Identitas visual aplikasi</small>
                  </span>

                  <button type="button" disabled>
                    Ubah logo
                  </button>
                </div>

                <label>Nama layanan</label>

                <input
                  required
                  value={general.name}
                  onChange={(e) =>
                    setGeneral({
                      ...general,
                      name: e.target.value,
                    })
                  }
                />

                <label>Email layanan</label>

                <input
                  type="email"
                  value={general.email}
                  onChange={(e) =>
                    setGeneral({
                      ...general,
                      email: e.target.value,
                    })
                  }
                />

                <label>Nomor telepon / WhatsApp</label>

                <input
                  value={general.phone}
                  onChange={(e) =>
                    setGeneral({
                      ...general,
                      phone: e.target.value,
                    })
                  }
                  placeholder="Masukkan nomor kontak laundry"
                />

                <label>Alamat</label>

                <input
                  value={general.address}
                  onChange={(e) =>
                    setGeneral({
                      ...general,
                      address: e.target.value,
                    })
                  }
                />

                <label>Deskripsi layanan</label>

                <textarea
                  rows={3}
                  value={general.description}
                  onChange={(e) =>
                    setGeneral({
                      ...general,
                      description: e.target.value,
                    })
                  }
                />
              </>
            )}

            {activeTab === "operasional" && (
              <>
                <div className="vanta-settings-panel-heading">
                  <h2>Pengaturan Operasional</h2>
                  <p>Atur jadwal dan kapasitas penerimaan cucian.</p>
                </div>

                <div className="vanta-settings-switch-row">
                  <div>
                    <strong>Penerimaan pesanan</strong>
                    <small>Izinkan pelanggan mengirim pesanan baru.</small>
                  </div>

                  <button
                    type="button"
                    className={`vanta-settings-switch ${
                      operation.acceptingOrders ? "on" : ""
                    }`}
                    aria-label="Ubah penerimaan pesanan"
                    aria-pressed={operation.acceptingOrders}
                    onClick={() =>
                      setOperation({
                        ...operation,
                        acceptingOrders: !operation.acceptingOrders,
                      })
                    }
                  >
                    <span />
                  </button>
                </div>

                <div className="vanta-settings-two-columns">
                  <div>
                    <label>Jam buka</label>

                    <input
                      type="time"
                      value={operation.openTime}
                      onChange={(e) =>
                        setOperation({
                          ...operation,
                          openTime: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div>
                    <label>Jam tutup</label>

                    <input
                      type="time"
                      value={operation.closeTime}
                      onChange={(e) =>
                        setOperation({
                          ...operation,
                          closeTime: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <label>Estimasi pengerjaan (hari)</label>

                <input
                  type="number"
                  min="1"
                  value={operation.estimatedDays}
                  onChange={(e) =>
                    setOperation({
                      ...operation,
                      estimatedDays: e.target.value,
                    })
                  }
                />

                <label>Batas berat per pesanan (kg)</label>

                <input
                  type="number"
                  min="1"
                  value={operation.maxWeight}
                  onChange={(e) =>
                    setOperation({
                      ...operation,
                      maxWeight: e.target.value,
                    })
                  }
                />

                <div className="vanta-settings-info">
                  <strong>Catatan operasional</strong>
                  <p>
                    Jam layanan dan kapasitas di sini masih berupa pengaturan
                    tampilan. Nantinya perlu disesuaikan dengan kebijakan
                    operasional Laundry UNAI.
                  </p>
                </div>
              </>
            )}

            {activeTab === "pembayaran" && (
              <>
                <div className="vanta-settings-panel-heading">
                  <h2>Metode Pembayaran</h2>
                  <p>
                    Pilih metode pembayaran yang ingin ditampilkan kepada
                    pelanggan.
                  </p>
                </div>

                {(
                  [
                    ["qris", "QRIS", "Pembayaran melalui kode QR"],
                    ["dana", "DANA", "Dompet digital DANA"],
                    ["seabank", "SeaBank", "Transfer melalui SeaBank"],
                    ["bri", "BRI", "Transfer bank BRI"],
                  ] as const
                ).map(([key, title, description]) => (
                  <div className="vanta-settings-switch-row" key={key}>
                    <div>
                      <strong>{title}</strong>
                      <small>{description}</small>
                    </div>

                    <button
                      type="button"
                      className={`vanta-settings-switch ${
                        payments[key] ? "on" : ""
                      }`}
                      aria-label={`Ubah metode ${title}`}
                      aria-pressed={payments[key]}
                      onClick={() =>
                        setPayments({
                          ...payments,
                          [key]: !payments[key],
                        })
                      }
                    >
                      <span />
                    </button>
                  </div>
                ))}

                <div className="vanta-settings-info">
                  <strong>Konfigurasi pembayaran belum terhubung</strong>

                  <p>
                    Pengaktifan metode di halaman ini belum menghubungkan
                    rekening, QRIS resmi, atau sistem verifikasi otomatis.
                    Detail pembayaran perlu dikonfigurasi dan diverifikasi
                    sebelum digunakan pelanggan.
                  </p>
                </div>
              </>
            )}

            {activeTab === "notifikasi" && (
              <>
                <div className="vanta-settings-panel-heading">
                  <h2>Preferensi Notifikasi</h2>
                  <p>Atur jenis pemberitahuan yang ingin diterima pengelola.</p>
                </div>

                {(
                  [
                    [
                      "newOrder",
                      "Pesanan baru",
                      "Pemberitahuan ketika ada pesanan baru.",
                    ],
                    [
                      "payment",
                      "Pembayaran",
                      "Pemberitahuan ketika pembayaran terkonfirmasi.",
                    ],
                    [
                      "completed",
                      "Pesanan selesai",
                      "Pemberitahuan ketika cucian selesai diproses.",
                    ],
                    [
                      "feedback",
                      "Ulasan pelanggan",
                      "Pemberitahuan ketika pelanggan mengirim ulasan.",
                    ],
                  ] as const
                ).map(([key, title, description]) => (
                  <div className="vanta-settings-switch-row" key={key}>
                    <div>
                      <strong>{title}</strong>
                      <small>{description}</small>
                    </div>

                    <button
                      type="button"
                      className={`vanta-settings-switch ${
                        notifications[key] ? "on" : ""
                      }`}
                      aria-label={`Ubah notifikasi ${title}`}
                      aria-pressed={notifications[key]}
                      onClick={() =>
                        setNotifications({
                          ...notifications,
                          [key]: !notifications[key],
                        })
                      }
                    >
                      <span />
                    </button>
                  </div>
                ))}
              </>
            )}

            <div className="vanta-settings-save-row">
              {saved && (
                <span className="vanta-settings-saved">
                  ✓ Perubahan tersimpan sementara
                </span>
              )}

              <button type="submit">Simpan Pengaturan</button>
            </div>
          </form>
        </div>

        <footer className="vanta-settings-footer">
          VANTA — LaundryUNAI · Panel Administrasi
        </footer>
      </section>
    </main>
  );
}
