"use client";

import { useCallback, useEffect, useState } from "react";
import AdminSidebar from "@/components/admin-sidebar";
import { supabase } from "@/lib/supabase";

type Ticket = { id: string; status: string; payment_status: string; created_at: string };
type Payment = { amount: number; status: string; payment_method: string; paid_at: string | null; created_at: string };
const money = (v: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(v);

export default function AdminReportsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) throw new Error("Login Admin diperlukan.");
    const { data: role } = await supabase.from("staff_profiles").select("role").eq("user_id", user.user.id).maybeSingle();
    if (role?.role !== "admin") throw new Error("Akses Admin diperlukan.");
    const [t,p] = await Promise.all([
      supabase.from("tickets").select("id,status,payment_status,created_at").is("deleted_at",null),
      supabase.from("payments").select("amount,status,payment_method,paid_at,created_at"),
    ]);
    if (t.error || p.error) throw t.error ?? p.error;
    setTickets(t.data ?? []); setPayments((p.data ?? []) as Payment[]); setLoading(false);
  }, []);
  useEffect(()=>{ void load().catch(e=>{setError(e instanceof Error?e.message:"Laporan tidak dapat dimuat.");setLoading(false);}); },[load]);
  const paid = payments.filter(p=>p.status==="paid");
  const statusCounts = [...new Set(tickets.map(t=>t.status))].sort().map(status=>({status,count:tickets.filter(t=>t.status===status).length}));
  const methodCounts = [...new Set(paid.map(p=>p.payment_method))].sort().map(method=>({method,count:paid.filter(p=>p.payment_method===method).length,amount:paid.filter(p=>p.payment_method===method).reduce((s,p)=>s+Number(p.amount),0)}));
  return <main className="vanta-reports"><AdminSidebar/><section className="vanta-reports-content"><header><h1>Laporan Operasional</h1><p>Ringkasan dari tiket dan pembayaran aktif di Supabase.</p></header>{error&&<p role="alert">{error}</p>}{loading?<p>Memuat laporan…</p>:<>
    <section className="vanta-reports-summary"><article><span>Pesanan tersimpan</span><strong>{tickets.length}</strong></article><article><span>Pesanan lunas</span><strong>{tickets.filter(t=>t.payment_status==="Lunas").length}</strong></article><article><span>Transaksi terverifikasi</span><strong>{paid.length}</strong></article><article><span>Pendapatan terverifikasi</span><strong>{money(paid.reduce((s,p)=>s+Number(p.amount),0))}</strong></article></section>
    <section className="vanta-reports-bottom-grid"><article className="vanta-reports-card"><h2>Status pesanan</h2>{statusCounts.length?statusCounts.map(x=><p key={x.status}>{x.status} <strong>{x.count}</strong></p>):<p>Belum ada pesanan.</p>}</article><article className="vanta-reports-card"><h2>Metode pembayaran lunas</h2>{methodCounts.length?methodCounts.map(x=><p key={x.method}>{x.method||"Tidak dicatat"} · {x.count} transaksi · {money(x.amount)}</p>):<p>Belum ada transaksi lunas.</p>}</article></section>
  </>}</section></main>;
}
