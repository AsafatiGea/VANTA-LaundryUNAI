"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import UnreadBadge from "@/components/UnreadBadge";

const navigation = [
  {
    label: "Inbox Live Chat",
    href: "/admin/chat",
    icon: "✉",
    badge: "chat" as const,
  },
  { label: "Rating pelanggan", href: "/admin/ratings", icon: "☆" },
  {
    label: "Permintaan User",
    href: "/staff/requests",
    icon: "↔",
    badge: "requests" as const,
  },
  { label: "Dashboard", href: "/admin", icon: "▦" },
  { label: "Pesanan", href: "/staff", icon: "▤" },
  { label: "Layanan & Tarif", href: "/admin/services", icon: "◇" },
  { label: "Pembayaran", href: "/admin/payments", icon: "▣" },
  { label: "Pengguna", href: "/admin/account", icon: "♙" },
  { label: "Laporan", href: "/admin/reports", icon: "▥" },
  { label: "Pengaturan", href: "/admin/settings", icon: "⚙" },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  return (
    <aside className="vanta-admin-sidebar">
      <Link href="/" className="vanta-admin-brand">
        <span className="vanta-admin-brand-icon">V</span>
        <span>
          <strong>VANTA</strong>
          <small>ADMIN PANEL</small>
        </span>
      </Link>
      <div className="vanta-admin-nav-label">MENU UTAMA</div>
      <nav className="vanta-admin-nav">
        {navigation.map((item) => {
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              href={item.href}
              key={item.href}
              className={active ? "active" : ""}
            >
              <span className="vanta-admin-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {"badge" in item && item.badge && (
                <UnreadBadge kind={item.badge} />
              )}
            </Link>
          );
        })}
      </nav>
      <div className="vanta-admin-sidebar-bottom">
        <div className="vanta-admin-profile">
          <div className="vanta-admin-avatar">A</div>
          <div>
            <strong>Administrator</strong>
            <small>Admin VANTA</small>
          </div>
        </div>
        <Link href="/login" className="vanta-admin-logout">
          Keluar
        </Link>
      </div>
    </aside>
  );
}
