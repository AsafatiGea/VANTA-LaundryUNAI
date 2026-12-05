"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { supabase } from "@/lib/supabase";

type Ticket = { id: string; ticket_code: string | null; status: string; payment_status: string; total_amount: number | null; service_code: string | null; customer_phone: string | null };
type Quote = { id: string; version: number; amount: number; note: string | null; status: string; expires_at: string | null };
type Fulfillment = { pickup_address: string | null; pickup_notes: string | null; pickup_window_start: string | null; pickup_status: string; delivery_address: string | null; delivery_notes: string | null; delivery_window_start: string | null; delivery_status: string; staff_notes: string | null };
type Rating = { rating: number; comment: string | null };
const money = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

export default function CustomerOrderPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [fulfillment, setFulfillment] = useState<Fulfillment | null>(null);
  const [rating, setRating] = useState<Rating | null>(null);
  const [phone, setPhone] = useState("");
  const [pickup, setPickup] = useState(false);
  const [delivery, setDelivery] = useState(false);
  const [pickupAddress, setPickupAddress] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [pickupWindow, setPickupWindow] = useState("");
  const [deliveryWindow, setDeliveryWindow] = useState("");
  const [pickupNotes, setPickupNotes] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [score, setScore] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase belum dikonfigurasi."); return; }
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { router.replace("/login"); return; }
    const { data: t, error: te } = await supabase.from("tickets")
      .select("id,ticket_code,status,payment_status,total_amount,service_code,customer_phone")
      .eq("id", id).maybeSingle();
    if (te) throw te;
    if (!t) { setError("Pesanan tidak ditemukan atau bukan milik akun ini."); return; }
    const [q, f, r, n] = await Promise.all([
      supabase.from("order_quotes").select("id,version,amount,note,status,expires_at").eq("ticket_id", id).order("version", { ascending: false }),
      supabase.from("fulfillment_requests").select("*").eq("ticket_id", id).maybeSingle(),
      supabase.from("customer_ratings").select("rating,comment").eq("ticket_id", id).maybeSingle(),
      supabase.from("notification_preferences").select("phone,whatsapp_opt_in,withdrawn_at").eq("ticket_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (q.error) throw q.error;
    if (f.error) throw f.error;
    if (r.error) throw r.error;
    setTicket(t as Ticket); setQuotes((q.data ?? []) as Quote[]);
    setFulfillment(f.data as Fulfillment | null); setRating(r.data as Rating | null);
    setPhone(n.data?.phone ?? t.customer_phone ?? "");
    setWhatsappOptIn(Boolean(n.data?.whatsapp_opt_in && !n.data.withdrawn_at));
    if (f.data) {
      setPickup(f.data.pickup_status !== "not_requested");
      setDelivery(f.data.delivery_status !== "not_requested");
      setPickupAddress(f.data.pickup_address ?? "");
      setDeliveryAddress(f.data.delivery_address ?? "");
      setPickupWindow(f.data.pickup_window_start ? new Date(f.data.pickup_window_start).toISOString().slice(0, 16) : "");
      setDeliveryWindow(f.data.delivery_window_start ? new Date(f.data.delivery_window_start).toISOString().slice(0, 16) : "");
      setPickupNotes(f.data.pickup_notes ?? "");
      setDeliveryNotes(f.data.delivery_notes ?? "");
    }
  }, [id, router]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch((e) => setError(e instanceof Error ? e.message : "Gagal memuat pesanan."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function act(work: () => Promise<unknown>, message: string) {
    if (!supabase) return;
    setBusy(true); setError(""); setNotice("");
    try { await work(); setNotice(message); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Tindakan gagal."); }
    finally { setBusy(false); }
  }

  async function saveFulfillment(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    await act(async () => {
      const { error: e } = await supabase!.rpc("customer_request_fulfillment", {
        p_ticket_id: id, p_pickup: pickup, p_pickup_address: pickupAddress,
        p_pickup_notes: pickupNotes || null, p_pickup_window_start: pickupWindow ? new Date(pickupWindow).toISOString() : null,
        p_delivery: delivery, p_delivery_address: deliveryAddress,
        p_delivery_notes: deliveryNotes || null, p_delivery_window_start: deliveryWindow ? new Date(deliveryWindow).toISOString() : null,
      });
      if (e) throw e;
    }, "Permintaan penjemputan/pengantaran tersimpan.");
  }

  async function saveConsent(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    await act(async () => {
      const { error: e } = await supabase!.rpc("customer_set_whatsapp_consent", {
        p_ticket_id: id, p_phone: phone, p_opt_in: whatsappOptIn,
        p_consent_version: "vanta-whatsapp-consent-2026-12",
      });
      if (e) throw e;
    }, whatsappOptIn ? "Persetujuan WhatsApp tersimpan." : "Persetujuan WhatsApp dicabut.");
  }

  async function submitRating(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    await act(async () => {
      const { error: e } = await supabase!.rpc("customer_rate_order", {
        p_ticket_id: id, p_rating: score, p_comment: comment || undefined,
      });
      if (e) throw e;
    }, "Terima kasih atas rating Anda.");
  }

  if (!ticket) return <main style={{ maxWidth: 760, margin: "40px auto", padding: 24 }}><Link href="/user">← Dashboard</Link><p>{error || "Memuat detail pesanan…"}</p></main>;
  const latestQuote = quotes[0];
  const eligibleConfirm = ["Selesai", "Siap Diambil"].includes(ticket.status)
    && (!fulfillment || fulfillment.delivery_status === "not_requested" || fulfillment.delivery_status === "delivered");

  return <main style={{ maxWidth: 820, margin: "40px auto", padding: 24 }}>
    <Link href="/user">← Dashboard pelanggan</Link>
    <h1>Pesanan {ticket.ticket_code ?? id.slice(0, 8)}</h1>
    <p>Status: <strong>{ticket.status}</strong> · Pembayaran: {ticket.payment_status}</p>
    <p>Total saat ini: <strong>{money(Number(ticket.total_amount ?? 0))}</strong></p>
    {error && <p role="alert" style={{ color: "#b42318" }}>{error}</p>}
    {notice && <p role="status" style={{ color: "#067647" }}>{notice}</p>}

    <section><h2>Penawaran harga</h2>
      {quotes.length === 0 ? <p>Belum ada penawaran.</p> : quotes.map((q) => <article key={q.id} style={{ border: "1px solid #ddd", padding: 14, marginBottom: 10 }}>
        <strong>Penawaran v{q.version}: {money(Number(q.amount))}</strong>
        <p>{q.note || "Tidak ada catatan."} · {q.status}</p>
        {q.expires_at && <small>Berlaku sampai {new Date(q.expires_at).toLocaleString("id-ID")}</small>}
        {q.status === "offered" && <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button disabled={busy} onClick={() => void act(async () => { const { error: e } = await supabase!.rpc("customer_respond_order_quote", { p_quote_id: q.id, p_accept: true }); if (e) throw e; }, "Penawaran disetujui.")}>Setujui penawaran</button>
          <button disabled={busy} onClick={() => void act(async () => { const { error: e } = await supabase!.rpc("customer_respond_order_quote", { p_quote_id: q.id, p_accept: false }); if (e) throw e; }, "Penawaran ditolak.")}>Tolak</button>
        </div>}
      </article>)}
    </section>

    {latestQuote?.status === "accepted" && <section><h2>Penjemputan dan pengantaran</h2>
      <form onSubmit={saveFulfillment} style={{ display: "grid", gap: 10 }}>
        <label><input type="checkbox" checked={pickup} onChange={(e) => setPickup(e.target.checked)} /> Saya perlu penjemputan</label>
        {pickup && <><label>Alamat penjemputan<input required value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} /></label><label>Waktu yang diinginkan<input type="datetime-local" value={pickupWindow} onChange={(e) => setPickupWindow(e.target.value)} /></label><label>Catatan penjemputan<textarea value={pickupNotes} onChange={(e) => setPickupNotes(e.target.value)} /></label></>}
        <label><input type="checkbox" checked={delivery} onChange={(e) => setDelivery(e.target.checked)} /> Saya perlu pengantaran</label>
        {delivery && <><label>Alamat pengantaran<input required value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} /></label><label>Waktu yang diinginkan<input type="datetime-local" value={deliveryWindow} onChange={(e) => setDeliveryWindow(e.target.value)} /></label><label>Catatan pengantaran<textarea value={deliveryNotes} onChange={(e) => setDeliveryNotes(e.target.value)} /></label></>}
        <button disabled={busy}>{busy ? "Menyimpan…" : "Simpan permintaan logistik"}</button>
      </form>
      {fulfillment && <p>Jemput: {fulfillment.pickup_status} · Antar: {fulfillment.delivery_status}{fulfillment.staff_notes ? " · " + fulfillment.staff_notes : ""}</p>}
    </section>}

    <section><h2>Notifikasi WhatsApp</h2>
      <form onSubmit={saveConsent} style={{ display: "grid", gap: 10 }}>
        <label>Nomor WhatsApp<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label><input type="checkbox" checked={whatsappOptIn} onChange={(e) => setWhatsappOptIn(e.target.checked)} /> Saya setuju menerima pembaruan pesanan VANTA melalui WhatsApp pada nomor ini.</label>
        <small>Persetujuan dapat dicabut kapan saja. VANTA belum mengirim otomatis; Staff menghubungi secara manual melalui WhatsApp.</small>
        <button disabled={busy}>{whatsappOptIn ? "Simpan persetujuan" : "Simpan pencabutan persetujuan"}</button>
      </form>
    </section>

    {eligibleConfirm && <section><h2>Konfirmasi penerimaan</h2><p>Konfirmasi setelah cucian diterima.</p>
      <button disabled={busy} onClick={() => void act(async () => { const { error: e } = await supabase!.rpc("customer_confirm_receipt", { p_ticket_id: id }); if (e) throw e; }, "Penerimaan dikonfirmasi.")}>Saya sudah menerima cucian</button>
    </section>}

    {ticket.status === "Diambil" && <section><h2>Rating layanan</h2>
      {rating ? <p>Rating Anda: {rating.rating}/5 {rating.comment ? "· " + rating.comment : ""}</p> : <form onSubmit={submitRating} style={{ display: "grid", gap: 10 }}>
        <label>Nilai layanan<select value={score} onChange={(e) => setScore(Number(e.target.value))}>{[5,4,3,2,1].map((n) => <option key={n} value={n}>{n} / 5</option>)}</select></label>
        <label>Komentar (opsional)<textarea maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
        <button disabled={busy}>Kirim rating</button>
      </form>}
    </section>}
  </main>;
}
