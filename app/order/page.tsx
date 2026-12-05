"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import type { Json } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

type Service = { service_code: string; service_name: string; price_per_kg: number | null };
type Item = { item_code: string; item_name: string; variant: string | null; price: number };
const idr = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

export default function OrderPage() {
  const router = useRouter();
  const [services, setServices] = useState<Service[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [service, setService] = useState("");
  const [weight, setWeight] = useState("");
  const [phone, setPhone] = useState("");
  const [pickupMethod, setPickupMethod] = useState("self_dropoff");
  const [returnMethod, setReturnMethod] = useState("self_pickup");
  const [pickupAddress, setPickupAddress] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryTime, setDeliveryTime] = useState("");
  const [fees, setFees] = useState({ pickup_fee: 0, delivery_fee: 0 });
  const [note, setNote] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!supabase) { setError("Supabase belum dikonfigurasi."); return; }
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) { router.replace("/login?next=/order"); return; }
      const meta = auth.user.user_metadata ?? {};
      if (typeof meta.phone === "string") setPhone(meta.phone);
      else if (auth.user.phone) setPhone(auth.user.phone);
      const [s, i, pricing] = await Promise.all([
        supabase.from("service_catalog").select("service_code,service_name,price_per_kg").eq("active", true).order("service_name"),
        supabase.from("item_catalog").select("item_code,item_name,variant,price").eq("active", true).order("item_name"),
        supabase.from("operational_pricing").select("pickup_fee,delivery_fee").eq("singleton", true).single(),
      ]);
      if (!alive) return;
      if (s.error || i.error || pricing.error) { setError(s.error?.message ?? i.error?.message ?? pricing.error?.message ?? "Data pesanan tidak dapat dimuat."); return; }
      setServices(s.data ?? []); setItems(i.data ?? []); setService(s.data?.[0]?.service_code ?? "");
      setFees(pricing.data ?? { pickup_fee: 0, delivery_fee: 0 });
    }
    void load(); return () => { alive = false; };
  }, [router]);

  const selectedService = services.find((x) => x.service_code === service);
  const subtotal = Number(weight || 0) * Number(selectedService?.price_per_kg ?? 0)
    + items.reduce((sum, item) => sum + item.price * (quantities[item.item_code] ?? 0), 0);
  const logistics = (pickupMethod === "staff_pickup" ? Number(fees.pickup_fee) : 0) + (returnMethod === "staff_delivery" ? Number(fees.delivery_fee) : 0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSuccess("");
    if (!supabase) { setError("Supabase belum dikonfigurasi."); return; }
    setBusy(true);
    try {
      const payload = items.filter((item) => (quantities[item.item_code] ?? 0) > 0).map((item) => ({ item_code: item.item_code, quantity: quantities[item.item_code] }));
      const { data, error: rpcError } = await supabase.rpc("customer_create_laundry_request", {
        p_service_code: service, p_weight_kg: Number(weight), p_items: payload as Json,
        p_note: note.trim() || null, p_pickup_method: pickupMethod, p_return_method: returnMethod,
        p_pickup_address: pickupAddress.trim() || null,
        p_pickup_window_start: pickupTime ? new Date(pickupTime).toISOString() : null,
        p_delivery_address: deliveryAddress.trim() || null,
        p_delivery_window_start: deliveryTime ? new Date(deliveryTime).toISOString() : null,
      });
      if (rpcError) throw rpcError;
      setSuccess(`Permintaan tersimpan. Referensi ${String(data).slice(0, 8)}. Nomor kontak diambil dari profil (${phone || "belum tersedia"}); staff akan meninjau dan mengirim penawaran.`);
      setWeight(""); setNote(""); setQuantities({});
    } catch (e) { setError(e instanceof Error ? e.message : "Permintaan gagal disimpan."); }
    finally { setBusy(false); }
  }

  return <main style={{ maxWidth: 760, margin: "40px auto", padding: 24 }}>
    <Link href="/user">← Dashboard pelanggan</Link><h1>Pesan laundry</h1>
    <p>Kontak diambil dari profil. Staff memeriksa cucian dan mengirim harga final sebelum pembayaran tersedia.</p>
    {error && <p role="alert" style={{ color: "#b42318" }}>{error}</p>}
    {success && <p role="status" style={{ color: "#067647" }}>{success} <Link href="/user">Buka dashboard</Link></p>}
    <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
      <label>Layanan<select required value={service} onChange={(e) => setService(e.target.value)}><option value="">Pilih layanan</option>{services.map((x) => <option key={x.service_code} value={x.service_code}>{x.service_name} · {idr(Number(x.price_per_kg ?? 0))}/kg</option>)}</select></label>
      <label>Berat perkiraan (kg)<input required type="number" min="0.1" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} /></label>
      <p>Telepon dari profil: <strong>{phone || "Belum diatur — lengkapi pengaturan profil sebelum memesan."}</strong></p>
      <fieldset><legend>Penyerahan cucian</legend><label><input type="radio" name="pickup" checked={pickupMethod === "staff_pickup"} onChange={() => setPickupMethod("staff_pickup")} /> Dijemput Staff ({idr(Number(fees.pickup_fee))})</label><br/><label><input type="radio" name="pickup" checked={pickupMethod === "self_dropoff"} onChange={() => setPickupMethod("self_dropoff")} /> Saya antar sendiri (gratis)</label>{pickupMethod === "staff_pickup" && <><label>Alamat jemput<input required value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} /></label><label>Jadwal jemput<input required type="datetime-local" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} /></label></>}</fieldset>
      <fieldset><legend>Pengembalian cucian</legend><label><input type="radio" name="return" checked={returnMethod === "staff_delivery"} onChange={() => setReturnMethod("staff_delivery")} /> Diantar Staff ({idr(Number(fees.delivery_fee))})</label><br/><label><input type="radio" name="return" checked={returnMethod === "self_pickup"} onChange={() => setReturnMethod("self_pickup")} /> Saya ambil sendiri (gratis)</label>{returnMethod === "staff_delivery" && <><label>Alamat antar<input required value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} /></label><label>Jadwal antar<input required type="datetime-local" value={deliveryTime} onChange={(e) => setDeliveryTime(e.target.value)} /></label></>}</fieldset>
      <fieldset><legend>Item tambahan</legend>{items.map((x) => <label key={x.item_code} style={{ display: "flex", justifyContent: "space-between", gap: 12, margin: "8px 0" }}><span>{x.item_name}{x.variant ? ` · ${x.variant}` : ""} — {idr(x.price)}</span><input aria-label={`Jumlah ${x.item_name}`} type="number" min="0" step="1" value={quantities[x.item_code] ?? 0} onChange={(e) => setQuantities({ ...quantities, [x.item_code]: Math.max(0, Number(e.target.value)) })} style={{ width: 84 }} /></label>)}</fieldset>
      <label>Catatan untuk Staff<textarea maxLength={160} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <p>Estimasi: <strong>{idr(subtotal + logistics)}</strong> (logistik {idr(logistics)}). Nilai final menunggu pemeriksaan dan penawaran Staff.</p>
      <button disabled={busy || !service || Number(weight) <= 0 || !phone}>{busy ? "Menyimpan…" : "Kirim permintaan pesanan"}</button>
    </form>
  </main>;
}
