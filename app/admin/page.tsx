"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminSidebar from "@/components/admin-sidebar";
import { supabase } from "@/lib/supabase";

type Ticket = { id: string; ticket_code: string | null; customer_name: string | null; service_code: string | null; total_amount: number | null; payment_status: string; status: string; created_at: string };
const money = (v: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(v);

export default function AdminPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [paidCount, setPaidCount] = useState(0);
  const [revenue, setRevenue] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase belum dikonfigurasi."); setBusy(false); return; }
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError("Silakan masuk sebagai Admin."); setBusy(false); return; }
    const { data: role } = await supabase.from("staff_profiles").select("role").eq("user_id", auth.user.id).maybeSingle();
    if (role?.role !== "admin") { setError("Akses Admin diperlukan."); setBusy(false); return; }
    const [t, p] = await Promise.all([
      supabase.from("tickets").select("id,ticket_code,customer_name,service_code,total_amount,payment_status,status,created_at").is("deleted_at", null).order("created_at", { ascending: false }),
      supabase.from("payments").select("id,amount,status").eq("status", "paid"),
    ]);
    if (t.error || p.error) throw t.error ?? p.error;
    const all = t.data ?? []; setTickets(all);
    setPaidCount(p.data?.length ?? 0); setRevenue((p.data ?? []).reduce((sum, item) => sum + Number(item.amount), 0));
    setBusy(false);
  }, []);
  useEffect(() => { void load().catch((e) => { setError(e instanceof Error ? e.message : "Data dashboard gagal dimuat."); setBusy(false); }); }, [load]);
  const active = tickets.filter((t) => !["Selesai", "Diambil", "Dibatalkan"].includes(t.status)).length;
  const unpaid = tickets.filter((t) => t.payment_status !== "Lunas" && t.status !== "Dibatalkan").length;
  return <main className="admin-page"><AdminSidebar /><section className="admin-main">
    <header className="admin-topbar"><div><span className="admin-top-label">VANTA / ADMIN</span><h1>Dashboard</h1></div><span>Data aktif Supabase</span></header>
    {error && <p role="alert">{error}</p>}
    <div className="admin-welcome"><div><h2>Ringkasan Operasional</h2><p>Jumlah pesanan dari tiket aktif; pendapatan hanya dari pembayaran berstatus paid.</p></div><Link href="/staff" className="admin-primary-button">Kelola Pesanan</Link></div>
    <section className="admin-stats">{[["Total pesanan", tickets.length], ["Pesanan aktif", active], ["Belum lunas", unpaid], ["Pembayaran lunas", paidCount]].map(([label,value]) => <article className="admin-stat" key={label}><span>{label}</span><strong>{busy ? "…" : value}</strong></article>)}</section>
    <section className="admin-panel"><h3>Total pembayaran terverifikasi</h3><strong>{busy ? "Memuat…" : money(revenue)}</strong><p>Akumulasi seluruh baris payments berstatus paid dari Supabase.</p></section>
    <section className="admin-panel admin-orders-panel"><div className="admin-panel-heading"><div><h3>Pesanan terbaru</h3><p>Baris pesanan database, tanpa data contoh.</p></div><Link href="/staff">Lihat semua →</Link></div>
      {busy ? <p>Memuat pesanan…</p> : tickets.length === 0 ? <p>Belum ada pesanan.</p> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Kode</th><th>Pelanggan</th><th>Layanan</th><th>Total</th><th>Bayar</th><th>Status</th></tr></thead><tbody>{tickets.slice(0, 10).map((t) => <tr key={t.id}><td>{t.ticket_code ?? "Menunggu pembayaran"}</td><td>{t.customer_name ?? "—"}</td><td>{t.service_code ?? "—"}</td><td>{money(Number(t.total_amount ?? 0))}</td><td>{t.payment_status}</td><td>{t.status}</td></tr>)}</tbody></table></div>}
    </section>
  </section></main>;
}
