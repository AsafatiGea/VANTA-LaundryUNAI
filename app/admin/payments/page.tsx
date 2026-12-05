"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import AdminSidebar from "@/components/admin-sidebar";
import { supabase } from "@/lib/supabase";

type Payment = { id: string; ticket_id: string | null; provider: string; payment_method: string; amount: number; status: string; created_at: string; paid_at: string | null };
type Ticket = { id: string; ticket_code: string | null; customer_name: string | null };
const money = (v: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(v);

export default function AdminPaymentsPage() {
  const [rows, setRows] = useState<Payment[]>([]);
  const [tickets, setTickets] = useState<Record<string, Ticket>>({});
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error("Login Admin diperlukan.");
    const { data: role } = await supabase.from("staff_profiles").select("role").eq("user_id", auth.user.id).maybeSingle();
    if (role?.role !== "admin") throw new Error("Akses Admin diperlukan.");
    const { data, error: e } = await supabase.from("payments").select("id,ticket_id,provider,payment_method,amount,status,created_at,paid_at").order("created_at", { ascending: false });
    if (e) throw e;
    const payments = (data ?? []) as Payment[]; setRows(payments);
    const ids = [...new Set(payments.map((p) => p.ticket_id).filter((x): x is string => Boolean(x)))];
    if (!ids.length) { setTickets({}); setLoading(false); return; }
    const { data: ts, error: te } = await supabase.from("tickets").select("id,ticket_code,customer_name").in("id", ids);
    if (te) throw te;
    setTickets(Object.fromEntries(((ts ?? []) as Ticket[]).map((t) => [t.id, t]))); setLoading(false);
  }, []);
  useEffect(() => { void load().catch((e) => { setError(e instanceof Error ? e.message : "Pembayaran gagal dimuat."); setLoading(false); }); }, [load]);
  const filtered = useMemo(() => rows.filter((p) => (status === "all" || p.status === status) && `${tickets[p.ticket_id ?? ""]?.customer_name ?? ""} ${tickets[p.ticket_id ?? ""]?.ticket_code ?? ""} ${p.payment_method}`.toLowerCase().includes(search.toLowerCase())), [rows, status, search, tickets]);
  const paid = rows.filter((p) => p.status === "paid");
  const pending = rows.filter((p) => p.status === "pending");
  return <main className="payments-page"><AdminSidebar /><section className="payments-main"><header className="payments-topbar"><div><span>VANTA / ADMIN / PEMBAYARAN</span><h1>Manajemen Pembayaran</h1></div></header>
    {error && <p role="alert">{error}</p>}
    <section className="payments-stats"><article><span>Total transaksi</span><strong>{loading ? "…" : rows.length}</strong></article><article><span>Pembayaran lunas</span><strong>{loading ? "…" : paid.length}</strong><small>{money(paid.reduce((sum,p)=>sum+Number(p.amount),0))} terverifikasi</small></article><article><span>Menunggu verifikasi</span><strong>{loading ? "…" : pending.length}</strong><small>{money(pending.reduce((sum,p)=>sum+Number(p.amount),0))}</small></article></section>
    <section className="payments-panel"><div className="payments-panel-heading"><div><h3>Transaksi tersimpan</h3><p>Sumber: tabel payments aktif.</p></div><span>{filtered.length} transaksi</span></div>
    <div className="payments-filters"><input type="search" value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Cari pelanggan, tiket, metode"/><select value={status} onChange={(e)=>setStatus(e.target.value)}><option value="all">Semua status</option><option value="paid">Lunas</option><option value="pending">Menunggu</option><option value="failed">Gagal</option></select></div>
    {loading ? <p>Memuat pembayaran…</p> : filtered.length === 0 ? <p>Belum ada transaksi yang cocok.</p> : <div className="payments-table-wrap"><table className="payments-table"><thead><tr><th>TIKET</th><th>PELANGGAN</th><th>METODE</th><th>TANGGAL</th><th>JUMLAH</th><th>STATUS</th></tr></thead><tbody>{filtered.map((p)=><tr key={p.id}><td>{tickets[p.ticket_id ?? ""]?.ticket_code ?? "Belum diterbitkan"}</td><td>{tickets[p.ticket_id ?? ""]?.customer_name ?? "—"}</td><td>{p.payment_method || p.provider}</td><td>{new Date(p.paid_at ?? p.created_at).toLocaleString("id-ID")}</td><td>{money(Number(p.amount))}</td><td>{p.status}</td></tr>)}</tbody></table></div>}
    </section></section></main>;
}
