"use client";

import { useMemo, useState } from "react";
import AdminSidebar from "@/components/admin-sidebar";

type UserRole = "Pelanggan" | "Petugas" | "Admin";
type UserStatus = "Aktif" | "Nonaktif";

type UserData = {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: UserStatus;
  joined: string;
};

const initialUsers: UserData[] = [
  {
    id: 1,
    name: "Andreas Gea",
    email: "andreas@email.com",
    phone: "081234567890",
    role: "Pelanggan",
    status: "Aktif",
    joined: "20 Nov 2026",
  },
  {
    id: 2,
    name: "Maria Siregar",
    email: "maria@email.com",
    phone: "081234567891",
    role: "Pelanggan",
    status: "Aktif",
    joined: "19 Nov 2026",
  },
  {
    id: 3,
    name: "Daniel Manurung",
    email: "daniel@email.com",
    phone: "081234567892",
    role: "Petugas",
    status: "Aktif",
    joined: "15 Nov 2026",
  },
  {
    id: 4,
    name: "Ruth Simanjuntak",
    email: "ruth@email.com",
    phone: "081234567893",
    role: "Pelanggan",
    status: "Nonaktif",
    joined: "12 Nov 2026",
  },
  {
    id: 5,
    name: "Administrator",
    email: "admin@vanta.id",
    phone: "081234567894",
    role: "Admin",
    status: "Aktif",
    joined: "01 Nov 2026",
  },
];

export default function AdminUsersPage() {
  const [users, setUsers] = useState(initialUsers);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("Semua");
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    phone: "",
  });

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const keyword = search.toLowerCase();

      const matchesSearch =
        user.name.toLowerCase().includes(keyword) ||
        user.email.toLowerCase().includes(keyword) ||
        user.phone.includes(search);

      const matchesRole = roleFilter === "Semua" || user.role === roleFilter;

      const matchesStatus =
        statusFilter === "Semua" || user.status === statusFilter;

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const customers = users.filter((user) => user.role === "Pelanggan").length;

  const staff = users.filter((user) => user.role === "Petugas").length;

  const admins = users.filter((user) => user.role === "Admin").length;

  const activeUsers = users.filter((user) => user.status === "Aktif").length;

  function addUser(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const created: UserData = {
      id: Date.now(),
      name: newUser.name.trim(),
      email: newUser.email.trim(),
      phone: newUser.phone.trim(),
      role: "Petugas",
      status: "Aktif",
      joined: new Date().toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };

    setUsers((previous) => [created, ...previous]);

    setNewUser({
      name: "",
      email: "",
      phone: "",
    });

    setShowForm(false);
  }

  function toggleStatus(id: number) {
    setUsers((previous) =>
      previous.map((user) =>
        user.id === id
          ? {
              ...user,
              status: user.status === "Aktif" ? "Nonaktif" : "Aktif",
            }
          : user,
      ),
    );

    setSelectedUser(null);
  }

  return (
    <main className="admin-users-page">
      <AdminSidebar />

      <section className="admin-users-content">
        <header className="admin-users-header">
          <div>
            <div className="admin-users-breadcrumb">
              Admin / <strong>Pengguna</strong>
            </div>

            <h1>Manajemen Pengguna</h1>

            <p>Kelola akun pelanggan, petugas, dan administrator VANTA.</p>
          </div>

          <button
            type="button"
            className="admin-users-add-button"
            onClick={() => setShowForm(true)}
          >
            + Tambah Petugas
          </button>
        </header>

        <section className="admin-users-stats">
          <article>
            <span className="admin-users-stat-icon blue">♙</span>

            <div>
              <small>Total Pengguna</small>
              <strong>{users.length}</strong>
              <span>Semua akun terdaftar</span>
            </div>
          </article>

          <article>
            <span className="admin-users-stat-icon green">✓</span>

            <div>
              <small>Pelanggan</small>
              <strong>{customers}</strong>
              <span>Akun pelanggan</span>
            </div>
          </article>

          <article>
            <span className="admin-users-stat-icon orange">▣</span>

            <div>
              <small>Petugas</small>
              <strong>{staff}</strong>
              <span>Tim operasional</span>
            </div>
          </article>

          <article>
            <span className="admin-users-stat-icon purple">♛</span>

            <div>
              <small>Pengguna Aktif</small>
              <strong>{activeUsers}</strong>
              <span>{admins} administrator</span>
            </div>
          </article>
        </section>

        <section className="admin-users-panel">
          <div className="admin-users-panel-heading">
            <div>
              <h2>Daftar Pengguna</h2>
              <p>Informasi akun yang terdaftar dalam sistem.</p>
            </div>

            <span>{filteredUsers.length} pengguna</span>
          </div>

          <div className="admin-users-filters">
            <input
              type="search"
              placeholder="Cari nama, email, atau nomor telepon..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="Semua">Semua Peran</option>
              <option value="Pelanggan">Pelanggan</option>
              <option value="Petugas">Petugas</option>
              <option value="Admin">Admin</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="Semua">Semua Status</option>
              <option value="Aktif">Aktif</option>
              <option value="Nonaktif">Nonaktif</option>
            </select>
          </div>

          <div className="admin-users-table-wrap">
            <table className="admin-users-table">
              <thead>
                <tr>
                  <th>Pengguna</th>
                  <th>Kontak</th>
                  <th>Peran</th>
                  <th>Bergabung</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="admin-users-person">
                        <span>{user.name.charAt(0).toUpperCase()}</span>

                        <strong>{user.name}</strong>
                      </div>
                    </td>

                    <td>
                      <div className="admin-users-contact">
                        {user.email}
                        <small>{user.phone}</small>
                      </div>
                    </td>

                    <td>
                      <span
                        className={`admin-users-role ${user.role.toLowerCase()}`}
                      >
                        {user.role}
                      </span>
                    </td>

                    <td>{user.joined}</td>

                    <td>
                      <span
                        className={`admin-users-status ${user.status.toLowerCase()}`}
                      >
                        {user.status}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="admin-users-detail-button"
                        onClick={() => setSelectedUser(user)}
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="admin-users-empty">
                      Tidak ada pengguna yang sesuai dengan pencarian.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="admin-users-footer">
          VANTA — LaundryUNAI · Panel Administrasi
        </footer>
      </section>

      {showForm && (
        <div className="admin-users-overlay">
          <form className="admin-users-modal" onSubmit={addUser}>
            <div className="admin-users-modal-heading">
              <div>
                <h2>Tambah Petugas</h2>
                <p>Masukkan informasi petugas baru.</p>
              </div>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Tutup formulir"
              >
                ×
              </button>
            </div>

            <label>Nama lengkap</label>

            <input
              required
              value={newUser.name}
              onChange={(e) =>
                setNewUser({
                  ...newUser,
                  name: e.target.value,
                })
              }
              placeholder="Nama petugas"
            />

            <label>Email</label>

            <input
              required
              type="email"
              value={newUser.email}
              onChange={(e) =>
                setNewUser({
                  ...newUser,
                  email: e.target.value,
                })
              }
              placeholder="email@contoh.com"
            />

            <label>Nomor telepon</label>

            <input
              required
              value={newUser.phone}
              onChange={(e) =>
                setNewUser({
                  ...newUser,
                  phone: e.target.value,
                })
              }
              placeholder="08xxxxxxxxxx"
            />

            <div className="admin-users-modal-actions">
              <button type="button" onClick={() => setShowForm(false)}>
                Batal
              </button>

              <button type="submit">Simpan Pengguna</button>
            </div>

            <small className="admin-users-demo-note">
              Mode demonstrasi: data hanya tersimpan sementara di halaman ini.
              Pembuatan akun login belum diaktifkan.
            </small>
          </form>
        </div>
      )}

      {selectedUser && (
        <div
          className="admin-users-overlay"
          onClick={() => setSelectedUser(null)}
        >
          <section
            className="admin-users-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-detail-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-users-modal-heading">
              <div>
                <h2 id="user-detail-title">Detail Pengguna</h2>
                <p>Informasi akun pengguna VANTA.</p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                aria-label="Tutup detail"
              >
                ×
              </button>
            </div>

            <div className="admin-users-detail-avatar">
              {selectedUser.name.charAt(0).toUpperCase()}
            </div>

            <h3 className="admin-users-detail-name">{selectedUser.name}</h3>

            <p className="admin-users-detail-email">{selectedUser.email}</p>

            <div className="admin-users-detail-list">
              <div>
                <span>Nomor telepon</span>
                <strong>{selectedUser.phone}</strong>
              </div>

              <div>
                <span>Peran</span>
                <strong>{selectedUser.role}</strong>
              </div>

              <div>
                <span>Bergabung</span>
                <strong>{selectedUser.joined}</strong>
              </div>

              <div>
                <span>Status akun</span>
                <strong>{selectedUser.status}</strong>
              </div>
            </div>

            <div className="admin-users-modal-actions">
              <button type="button" onClick={() => setSelectedUser(null)}>
                Tutup
              </button>

              {selectedUser.role !== "Admin" && (
                <button
                  type="button"
                  className="admin-users-toggle-button"
                  onClick={() => toggleStatus(selectedUser.id)}
                >
                  {selectedUser.status === "Aktif"
                    ? "Nonaktifkan Akun"
                    : "Aktifkan Akun"}
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
