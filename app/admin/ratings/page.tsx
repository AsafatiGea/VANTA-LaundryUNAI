"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AdminSidebar from "@/components/admin-sidebar";
import { supabase } from "@/lib/supabase";

type RatingRow = { id: string; ticket_id: string; user_id: string; rating: number; comment: string | null; created_at: string };
type TicketRow = { id: string; ticket_code: string | null; customer_name: string | null };

export default function RatingsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<RatingRow[]>([]);
  const [tickets, setTickets] = useState<Record<string, TicketRow>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    async function load() {
      if (!supabase) { setError("Supabase belum dikonfigurasi."); setLoading(false); return; }
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) { router.replace("/login?next=/admin/ratings"); return; }
      const { data: profile, error: pe } = await supabase.from("staff_profiles").select("role").eq("user_id", user.user.id).maybeSingle();
      if (pe) throw pe;
      if (profile?.role !== "admin") { setError("Halaman ini hanya dapat diakses Admin."); setLoading(false); return; }
      const { data, error: re } = await supabase.from("customer_ratings").select("id,ticket_id,user_id,rating,comment,created_at").order("created_at", { ascending: false });
      if (re) throw re;
      const ids = (data ?? []).map((x) => x.ticket_id);
      const { data: related, error: te } = ids.length ? await supabase.from("tickets").select("id,ticket_code,customer_name").in("id", ids) : { data: [], error: null };
      if (te) throw te;
      if (!alive) return;
      const map: Record<string, TicketRow> = {};
      (related ?? []).forEach((t) => { map[t.id] = t; });
      setTickets(map); setRows((data ?? []) as RatingRow[]);
    }
    void load().catch((e) => setError(e instanceof Error ? e.message : "Rating gagal dimuat.")).finally(() => setLoading(false));
    return () => { alive = false; };
  }, [router]);
  const average = rows.length ? rows.reduce((sum, row) => sum + row.rating, 0) / rows.length : 0;
  return <main className="admin-page"><AdminSidebar /><section className="admin-main" style={{ padding: 28 }}>
    <Link href="/admin">← Admin</Link><h1>Rating Pelanggan</h1>
    {error && <p role="alert">{error}</p>}
    <p>{loading ? "Memuat…" : rows.length + " rating · rata-rata " + average.toFixed(1) + " / 5"}</p>
    {!loading && rows.map((row) => <article key={row.id} style={{ border: "1px solid #d0d5dd", padding: 16, borderRadius: 10, margin: "12px 0" }}>
      <strong>{row.rating} / 5</strong>
      <p>{row.comment || "Tidak ada komentar."}</p>
      <small>{tickets[row.ticket_id]?.ticket_code || row.ticket_id.slice(0, 8)} · {tickets[row.ticket_id]?.customer_name || "Pelanggan"} · {new Date(row.created_at).toLocaleString("id-ID")}</small>
    </article>)}
  </section></main>;
}
