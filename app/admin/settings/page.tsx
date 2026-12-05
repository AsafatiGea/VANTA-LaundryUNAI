"use client";

import { useCallback, useEffect, useState } from "react";
import AdminSidebar from "@/components/admin-sidebar";
import { supabase } from "@/lib/supabase";

export default function AdminSettingsPage() {
  const [pickup, setPickup] = useState("2000");
  const [delivery, setDelivery] = useState("2000");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const load = useCallback(async () => {
    if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error("Login Admin diperlukan.");
    const { data: role } = await supabase.from("staff_profiles").select("role").eq("user_id", auth.user.id).maybeSingle();
    if (role?.role !== "admin") throw new Error("Akses Admin diperlukan.");
    const { data, error: e } = await supabase.from("operational_pricing").select("pickup_fee,delivery_fee").eq("singleton", true).single();
    if (e) throw e;
    setPickup(String(data.pickup_fee)); setDelivery(String(data.delivery_fee)); setBusy(false);
  }, []);
  useEffect(()=>{void load().catch(e=>{setError(e instanceof Error?e.message:"Konfigurasi gagal dimuat.");setBusy(false);});},[load]);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(""); setError("");
    if (!supabase) return;
    const { error: e } = await supabase.rpc("admin_set_operational_pricing", { p_pickup_fee: Number(pickup), p_delivery_fee: Number(delivery) });
    if (e) { setError(e.message); return; }
    setMessage("Tarif logistik tersimpan di Supabase.");
  }
  return <main className="vanta-settings"><AdminSidebar/><section className="vanta-settings-content"><header className="vanta-settings-header"><div><div>Admin / Pengaturan</div><h1>Tarif operasional</h1><p>Nilai ini digunakan server saat pelanggan mengirim permintaan.</p></div><span>Supabase</span></header>
    {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
    <form className="vanta-settings-panel" onSubmit={save}><h2>Biaya logistik per pesanan</h2><label>Penjemputan Staff (Rp)<input type="number" min="0" step="1" required value={pickup} onChange={e=>setPickup(e.target.value)} disabled={busy}/></label><label>Pengantaran Staff (Rp)<input type="number" min="0" step="1" required value={delivery} onChange={e=>setDelivery(e.target.value)} disabled={busy}/></label><p>Tarif pelanggan dihitung ulang di RPC server. Baris tarif hanya dapat dibaca client; perubahan wajib melalui RPC Admin.</p><button disabled={busy}>Simpan tarif</button></form>
  </section></main>;
}
