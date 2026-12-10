"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type TicketItem = {
  id: string;
  item_type: string;
  item_name: string | null;
  variant: string | null;
  quantity: number;
  unit_price: number | null;
  line_total: number | null;
  notes: string | null;
};
type CatalogItem = {
  item_code: string;
  item_name: string;
  variant: string | null;
  price: number;
};
type Ticket = {
  id: string;
  ticket_code: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  status: string;
  total_amount: number | null;
  created_at: string;
  service_code: string | null;
  weight_kg: number | null;
  request_review_status: string | null;
  review_rejection_reason: string | null;
  reviewed_at: string | null;
  ticket_items?: TicketItem[];
};
type Quote = {
  id: string;
  ticket_id: string;
  amount: number;
  status: string;
  version: number;
  note: string | null;
};
type Service = {
  service_code: string;
  service_name: string;
  price_per_kg: number;
};
type Fulfillment = {
  ticket_id: string;
  pickup_status: string;
  delivery_status: string;
  staff_notes: string | null;
  pickup_window_start: string | null;
  delivery_window_start: string | null;
  received_at?: string | null;
};
const money = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n || 0);
const dateFormat = (v: string | null) =>
  v
    ? new Date(v).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "-";
const pickupLabels: Record<string, string> = {
  not_requested: "Tidak diminta",
  requested: "Menunggu penjemputan",
  scheduled: "Terjadwal",
  collected: "Sudah dijemput",
};
const deliveryLabels: Record<string, string> = {
  not_requested: "Tidak diminta",
  scheduled: "Terjadwal",
  out_for_delivery: "Sedang diantar",
  delivered: "Sudah diterima pelanggan",
};
const reviewLabels: Record<string, string> = {
  pending_review: "Menunggu pemeriksaan",
  approved: "Permintaan disetujui",
  rejected: "Permintaan ditolak",
};

export default function StaffRequestsPanel() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [itemCatalog, setItemCatalog] = useState<CatalogItem[]>([]);
  const [itemQuantities, setItemQuantities] = useState<Record<string, number>>(
    {},
  );
  const [newItemCodes, setNewItemCodes] = useState<Record<string, string[]>>(
    {},
  );
  const [selectedCatalogItem, setSelectedCatalogItem] = useState<
    Record<string, string>
  >({});
  const [jobs, setJobs] = useState<Record<string, Fulfillment>>({});
  const [weights, setWeights] = useState<Record<string, string>>({});
  const [serviceCodes, setServiceCodes] = useState<Record<string, string>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>(
    {},
  );
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [quoteNotes, setQuoteNotes] = useState<Record<string, string>>({});
  const [pickupStatuses, setPickupStatuses] = useState<Record<string, string>>(
    {},
  );
  const [deliveryStatuses, setDeliveryStatuses] = useState<
    Record<string, string>
  >({});
  const [staffNotes, setStaffNotes] = useState<Record<string, string>>({});
  const [pickupTimes, setPickupTimes] = useState<Record<string, string>>({});
  const [deliveryTimes, setDeliveryTimes] = useState<Record<string, string>>(
    {},
  );
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [editing, setEditing] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!auth.user)
      throw new Error("Sesi Staff berakhir. Silakan masuk kembali.");
    const { data: role, error: roleError } = await supabase
      .from("staff_profiles")
      .select("role")
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (roleError) throw roleError;
    if (!role || !["staff", "admin"].includes(String(role.role).toLowerCase()))
      throw new Error("Akses Staff/Admin diperlukan.");

    const [t, q, f, s, catalog] = await Promise.all([
      supabase
        .from("tickets")
        .select(
          "id,ticket_code,customer_name,customer_phone,status,total_amount,created_at,service_code,weight_kg,request_review_status,review_rejection_reason,reviewed_at,ticket_items(id,item_type,item_name,variant,quantity,unit_price,line_total,notes)",
        )
        .not("user_id", "is", null)
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
      supabase
        .from("order_quotes")
        .select("id,ticket_id,amount,status,version,note")
        .order("version", { ascending: false }),
      supabase
        .from("fulfillment_requests")
        .select(
          "ticket_id,pickup_status,delivery_status,staff_notes,pickup_window_start,delivery_window_start,received_at",
        ),
      supabase
        .from("service_catalog")
        .select("service_code,service_name,price_per_kg")
        .eq("active", true)
        .order("service_code"),
      supabase
        .from("item_catalog")
        .select("item_code,item_name,variant,price")
        .eq("active", true)
        .order("item_name"),
    ]);
    for (const result of [t, q, f, s, catalog])
      if (result.error) throw result.error;
    const ticketRows = (t.data ?? []) as Ticket[];
    setTickets(ticketRows);
    setQuotes((q.data ?? []) as Quote[]);
    setServices((s.data ?? []) as Service[]);
    setItemCatalog((catalog.data ?? []) as CatalogItem[]);
    setItemQuantities((old) => {
      const next = { ...old };
      ticketRows.forEach((ticket) =>
        (ticket.ticket_items ?? []).forEach((item) => {
          if (next[item.id] === undefined) next[item.id] = item.quantity;
        }),
      );
      return next;
    });
    const jobMap: Record<string, Fulfillment> = {};
    (f.data ?? []).forEach((x) => {
      jobMap[x.ticket_id] = x;
    });
    setJobs(jobMap);
    setWeights((old) => {
      const next = { ...old };
      ticketRows.forEach((x) => {
        if (next[x.id] === undefined) next[x.id] = String(x.weight_kg ?? "");
      });
      return next;
    });
    setServiceCodes((old) => {
      const next = { ...old };
      ticketRows.forEach((x) => {
        if (next[x.id] === undefined) next[x.id] = x.service_code ?? "";
      });
      return next;
    });
    setAmounts((old) => {
      const next = { ...old };
      ticketRows.forEach((x) => {
        if (next[x.id] === undefined) {
          const latest = (q.data ?? [])
            .filter((quote) => quote.ticket_id === x.id)
            .sort((a, b) => b.version - a.version)[0];
          next[x.id] = String(latest?.amount ?? x.total_amount ?? "");
        }
      });
      return next;
    });
  }, []);

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        await load();
      } catch (e) {
        if (active)
          setError(e instanceof Error ? e.message : "Gagal memuat permintaan.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [load]);

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat permintaan.");
    } finally {
      setLoading(false);
    }
  }
  async function markReceived(id: string) {
    if (!supabase) return;
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const { error: e } = await supabase.rpc("staff_mark_laundry_received", {
        p_ticket_id: id,
      });
      if (e) throw e;
      setNotice("Penerimaan cucian berhasil dicatat.");
      await load();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Gagal mencatat penerimaan cucian.",
      );
    } finally {
      setBusyId("");
    }
  }
  async function approve(id: string) {
    if (!supabase) return;
    const weight = Number(weights[id]);
    const service = serviceCodes[id];
    if (!Number.isFinite(weight) || weight <= 0) {
      setError("Masukkan berat aktual lebih dari 0 kg.");
      return;
    }
    if (!service) {
      setError("Pilih layanan untuk pesanan ini.");
      return;
    }
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const { data: finalAmount, error: finalizeError } = await supabase.rpc(
        "staff_finalize_laundry_review",
        {
          p_ticket_id: id,
          p_weight_kg: weight,
          p_service_code: service,
          p_note: reviewNotes[id]?.trim() || null,
          p_quote_note:
            quoteNotes[id]?.trim() ||
            "Harga akhir berdasarkan berat aktual dan layanan yang diperiksa.",
        },
      );
      if (finalizeError) throw finalizeError;
      if (!Number.isFinite(Number(finalAmount)) || Number(finalAmount) <= 0) {
        throw new Error(
          "Pemeriksaan tersimpan, tetapi nominal penawaran dari database tidak valid.",
        );
      }
      setEditing((old) => ({ ...old, [id]: false }));
      setNotice(
        "Pemeriksaan berhasil disimpan, permintaan disetujui, dan penawaran harga dikirim kepada pelanggan.",
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Permintaan gagal disetujui.");
    } finally {
      setBusyId("");
    }
  }
  async function reject(id: string) {
    if (!supabase) return;
    const reason = rejectReasons[id]?.trim();
    if (!reason) {
      setError("Alasan penolakan wajib diisi.");
      return;
    }
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const { error: e } = await supabase.rpc("staff_reject_laundry_request", {
        p_ticket_id: id,
        p_reason: reason,
      });
      if (e) throw e;
      setEditing((old) => ({ ...old, [id]: false }));
      setNotice("Permintaan berhasil ditolak dan alasan dikirim ke pelanggan.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Permintaan gagal ditolak.");
    } finally {
      setBusyId("");
    }
  }
  async function issueQuote(id: string) {
    if (!supabase) return;
    const amount = Number(amounts[id]);
    if (!Number.isFinite(amount) || amount < 0) {
      setError("Masukkan nominal penawaran yang valid.");
      return;
    }
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const { error: e } = await supabase.rpc(
        "staff_submit_reviewed_order_quote",
        {
          p_ticket_id: id,
          p_amount: amount,
          p_note: quoteNotes[id]?.trim() || null,
        },
      );
      if (e) throw e;
      setNotice("Penawaran harga berhasil dikirim ke pelanggan.");
      await load();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Penawaran harga gagal dikirim.",
      );
    } finally {
      setBusyId("");
    }
  }
  async function updateJob(id: string) {
    if (!supabase) return;
    setBusyId(id);
    setError("");
    setNotice("");
    const current = jobs[id];
    try {
      const { error: e } = await supabase.rpc(
        "staff_update_fulfillment_status",
        {
          p_ticket_id: id,
          p_pickup_status:
            pickupStatuses[id] ?? current?.pickup_status ?? "not_requested",
          p_delivery_status:
            deliveryStatuses[id] ?? current?.delivery_status ?? "not_requested",
          p_staff_notes: staffNotes[id] ?? current?.staff_notes ?? null,
        },
      );
      if (e) throw e;
      const pickupTime = pickupTimes[id];
      const deliveryTime = deliveryTimes[id];
      if (pickupTime || deliveryTime) {
        const { error: se } = await supabase.rpc("staff_schedule_fulfillment", {
          p_ticket_id: id,
          p_pickup_window_start: pickupTime
            ? new Date(pickupTime).toISOString()
            : (current?.pickup_window_start ?? null),
          p_delivery_window_start: deliveryTime
            ? new Date(deliveryTime).toISOString()
            : (current?.delivery_window_start ?? null),
        });
        if (se) throw se;
      }
      setNotice("Jadwal dan status logistik berhasil diperbarui.");
      await load();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Status logistik gagal diperbarui.",
      );
    } finally {
      setBusyId("");
    }
  }
  async function saveChanges(id: string) {
    if (!supabase) return;
    const ticket = tickets.find((x) => x.id === id);
    if (!ticket) return;
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const review = ticket.request_review_status || "pending_review";
      const weight = Number(weights[id]);
      const service = serviceCodes[id];
      const weightChanged =
        Number.isFinite(weight) && weight !== Number(ticket.weight_kg ?? 0);
      const serviceChanged =
        Boolean(service) && service !== (ticket.service_code ?? "");
      let reviewWasFinalized = false;
      const existingItems = ticket.ticket_items ?? [];
      const addedCodes = newItemCodes[id] ?? [];
      const itemChanges =
        existingItems.some(
          (item) =>
            Number(itemQuantities[item.id] ?? item.quantity) !== item.quantity,
        ) || addedCodes.length > 0;
      if (itemChanges) {
        const itemPayload = [
          ...existingItems.map((item) => ({
            id: item.id,
            quantity: Number(itemQuantities[item.id] ?? item.quantity),
            notes: item.notes,
          })),
          ...addedCodes.map((item_code) => ({ item_code, quantity: 1 })),
        ];
        const { error: itemError } = await supabase.rpc(
          "staff_update_request_items",
          {
            p_ticket_id: id,
            p_items: itemPayload,
          },
        );
        if (itemError) throw itemError;
      }

      // Menyimpan pemeriksaan pada permintaan baru sekaligus menetapkan keputusan.
      // Satu RPC database memastikan simpan pemeriksaan, persetujuan, dan penawaran
      // harga berhasil bersama-sama atau seluruhnya dibatalkan.
      if (review === "pending_review") {
        if (!Number.isFinite(weight) || weight <= 0)
          throw new Error("Masukkan berat aktual lebih dari 0 kg.");
        if (!service) throw new Error("Pilih layanan untuk pesanan ini.");
        const { data: finalAmount, error: finalizeError } = await supabase.rpc(
          "staff_finalize_laundry_review",
          {
            p_ticket_id: id,
            p_weight_kg: weight,
            p_service_code: service,
            p_note: reviewNotes[id]?.trim() || null,
            p_quote_note:
              quoteNotes[id]?.trim() ||
              "Harga akhir berdasarkan berat aktual dan layanan yang diperiksa.",
          },
        );
        if (finalizeError) throw finalizeError;
        if (!Number.isFinite(Number(finalAmount)) || Number(finalAmount) <= 0) {
          throw new Error(
            "Pemeriksaan tersimpan, tetapi penawaran harga tidak valid.",
          );
        }
        reviewWasFinalized = true;
      } else if (
        review === "approved" &&
        (weightChanged || serviceChanged || itemChanges)
      ) {
        if (!Number.isFinite(weight) || weight <= 0)
          throw new Error("Masukkan berat aktual lebih dari 0 kg.");
        if (!service) throw new Error("Pilih layanan untuk pesanan ini.");
        const { data: recalculatedAmount, error: reviewError } =
          await supabase.rpc("staff_update_order_review", {
            p_ticket_id: id,
            p_weight_kg: weight,
            p_service_code: service,
            p_note: reviewNotes[id]?.trim() || null,
          });
        if (reviewError) throw reviewError;
        const amount = Number(recalculatedAmount);
        if (!Number.isFinite(amount) || amount <= 0)
          throw new Error("Total hasil pemeriksaan tidak valid.");
        const { error: quoteError } = await supabase.rpc(
          "staff_submit_reviewed_order_quote",
          {
            p_ticket_id: id,
            p_amount: amount,
            p_note:
              quoteNotes[id]?.trim() ||
              "Penawaran diperbarui berdasarkan hasil pemeriksaan terbaru.",
          },
        );
        if (quoteError) throw quoteError;
      }

      const current = jobs[id];
      if (current) {
        const { error: logisticsError } = await supabase.rpc(
          "staff_update_fulfillment_status",
          {
            p_ticket_id: id,
            p_pickup_status: pickupStatuses[id] ?? current.pickup_status,
            p_delivery_status: deliveryStatuses[id] ?? current.delivery_status,
            p_staff_notes: staffNotes[id] ?? current.staff_notes ?? null,
          },
        );
        if (logisticsError) throw logisticsError;
        const pickupTime = pickupTimes[id];
        const deliveryTime = deliveryTimes[id];
        if (pickupTime || deliveryTime) {
          const { error: scheduleError } = await supabase.rpc(
            "staff_schedule_fulfillment",
            {
              p_ticket_id: id,
              p_pickup_window_start: pickupTime
                ? new Date(pickupTime).toISOString()
                : (current.pickup_window_start ?? null),
              p_delivery_window_start: deliveryTime
                ? new Date(deliveryTime).toISOString()
                : (current.delivery_window_start ?? null),
            },
          );
          if (scheduleError) throw scheduleError;
        }
      }

      setEditing((old) => ({ ...old, [id]: false }));
      setNewItemCodes((old) => ({ ...old, [id]: [] }));
      setNotice(
        reviewWasFinalized
          ? "Pemeriksaan berhasil disimpan, permintaan disetujui, dan penawaran harga dikirim kepada pelanggan."
          : "Perubahan berhasil disimpan ke database.",
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Perubahan gagal disimpan.");
    } finally {
      setBusyId("");
    }
  }

  const latestQuote = (id: string) =>
    quotes
      .filter((q) => q.ticket_id === id)
      .sort((a, b) => b.version - a.version)[0];
  const serviceName = (code: string | null) =>
    services.find((s) => s.service_code === code)?.service_name ||
    code ||
    "Belum dipilih";
  const servicePrice = (code: string | null) =>
    services.find((s) => s.service_code === code)?.price_per_kg;

  // Nomor urut mengikuti waktu permintaan paling awal: permintaan pertama = 1.
  // Daftar tetap ditampilkan terbaru di bagian atas, sehingga nomor terbesar berada di atas.
  const requestNumbers: Record<string, number> = {};
  [...tickets]
    .sort((a, b) => {
      const byDate =
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      return byDate || a.id.localeCompare(b.id);
    })
    .forEach((ticket, index) => {
      requestNumbers[ticket.id] = index + 1;
    });

  return (
    <div className="staff-requests-panel">
      <div className="staff-section-heading">
        <div>
          <span className="section-eyebrow">PERMINTAAN PELANGGAN</span>
          <h2>Permintaan pelanggan</h2>
          <p>
            Periksa data cucian, catat berat aktual, setujui atau tolak
            permintaan, lalu kirim penawaran harga.
          </p>
        </div>
        <button
          type="button"
          className="secondary"
          onClick={() => void refresh()}
        >
          ↻ Perbarui
        </button>
      </div>
      {error && (
        <p role="alert" className={"vanta-requests-inline-1"}>
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className={"vanta-requests-inline-2"}>
          {notice}
        </p>
      )}
      {loading ? (
        <p>Memuat permintaan pelanggan…</p>
      ) : tickets.length === 0 ? (
        <p>Belum ada permintaan pelanggan.</p>
      ) : (
        tickets.map((ticket) => {
          const quote = latestQuote(ticket.id);
          const job = jobs[ticket.id];
          const review = ticket.request_review_status || "pending_review";
          const pending = review === "pending_review";
          const items = ticket.ticket_items ?? [];
          return (
            <article key={ticket.id} className={"vanta-requests-inline-3"}>
              <div className={"vanta-requests-inline-4"}>
                <div className={"vanta-requests-inline-5"}>
                  <div className={"vanta-requests-inline-6"}>
                    <span className={"vanta-requests-inline-7"}>
                      #{requestNumbers[ticket.id]}
                    </span>
                    <h2 className={"vanta-requests-inline-8"}>
                      {ticket.ticket_code ||
                        `Permintaan ${ticket.id.slice(0, 8)}`}
                    </h2>
                  </div>
                  <p className={"vanta-requests-inline-9"}>
                    {ticket.customer_name || "Nama tidak tersedia"} ·{" "}
                    {ticket.customer_phone || "Nomor tidak tersedia"}
                  </p>
                  <small className={"vanta-requests-inline-10"}>
                    Dikirim {dateFormat(ticket.created_at)} ·{" "}
                    {money(Number(ticket.total_amount ?? 0))}
                  </small>
                </div>
                <div className={"vanta-requests-inline-11"}>
                  <strong
                    data-review={review}
                    className={
                      "vanta-requests-inline-12" +
                      " vanta-requests-inline-12-status"
                    }
                  >
                    {review === "approved"
                      ? "✓ Disetujui"
                      : review === "rejected"
                        ? "✕ Ditolak"
                        : reviewLabels[review] || "Menunggu pemeriksaan"}
                  </strong>
                  <button
                    type="button"
                    disabled={busyId === ticket.id}
                    onClick={() =>
                      setEditing((old) => ({
                        ...old,
                        [ticket.id]: !old[ticket.id],
                      }))
                    }
                    className={"vanta-requests-inline-13"}
                  >
                    {editing[ticket.id] ? "Tutup" : "Lihat / Edit"}
                  </button>
                </div>
              </div>
              {editing[ticket.id] && (
                <>
                  <div className={"vanta-requests-inline-14"}>
                    <button
                      type="button"
                      disabled={busyId === ticket.id}
                      onClick={() => void saveChanges(ticket.id)}
                      className={"vanta-requests-inline-15"}
                    >
                      {busyId === ticket.id ? "Menyimpan…" : "Simpan Perubahan"}
                    </button>
                  </div>
                  <section className={"vanta-requests-inline-16"}>
                    <h3 className={"vanta-requests-inline-17"}>
                      Rincian barang dari pelanggan
                    </h3>
                    {items.length ? (
                      <div className={"vanta-requests-inline-18"}>
                        <table className={"vanta-requests-inline-19"}>
                          <thead>
                            <tr>
                              <th className={"vanta-requests-inline-20"}>
                                Nama barang
                              </th>
                              <th className={"vanta-requests-inline-21"}>
                                Jumlah
                              </th>
                              <th className={"vanta-requests-inline-22"}>
                                Subtotal
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {items.map((item, i) => (
                              <tr key={`${ticket.id}-${i}`}>
                                <td className={"vanta-requests-inline-23"}>
                                  {item.item_name || "Barang"}
                                </td>
                                <td className={"vanta-requests-inline-24"}>
                                  {item.quantity}
                                </td>
                                <td className={"vanta-requests-inline-25"}>
                                  {item.line_total == null
                                    ? "-"
                                    : money(Number(item.line_total))}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className={"vanta-requests-inline-26"}>
                        Tidak ada barang tambahan yang dicatat pada permintaan
                        ini.
                      </p>
                    )}
                  </section>
                  <section className={"vanta-requests-inline-27"}>
                    <h3 className={"vanta-requests-inline-28"}>
                      Penyesuaian rincian barang oleh Staff
                    </h3>
                    <p className={"vanta-requests-inline-29"}>
                      Rincian barang dari pelanggan di atas tetap ditampilkan.
                      Bagian ini hanya untuk menyesuaikan jumlah barang yang
                      diterima atau menambahkan barang dari katalog database.
                    </p>
                    {items.map((item) => (
                      <div key={item.id} className={"vanta-requests-inline-30"}>
                        <div>
                          <b>{item.item_name || "Barang"}</b>
                          {item.variant ? (
                            <small className={"vanta-requests-inline-31"}>
                              {item.variant}
                            </small>
                          ) : null}
                          <small className={"vanta-requests-inline-32"}>
                            Harga satuan:{" "}
                            {item.unit_price == null
                              ? "-"
                              : money(Number(item.unit_price))}
                          </small>
                        </div>
                        <label className={"vanta-requests-inline-33"}>
                          Jumlah
                          <input
                            type="number"
                            min="1"
                            step="1"
                            disabled={!editing[ticket.id]}
                            value={itemQuantities[item.id] ?? item.quantity}
                            onChange={(e) =>
                              setItemQuantities((old) => ({
                                ...old,
                                [item.id]: Number(e.target.value),
                              }))
                            }
                            className={"vanta-requests-inline-34"}
                          />
                        </label>
                      </div>
                    ))}
                    <div className={"vanta-requests-inline-35"}>
                      <select
                        disabled={!editing[ticket.id]}
                        value={selectedCatalogItem[ticket.id] ?? ""}
                        onChange={(e) =>
                          setSelectedCatalogItem((old) => ({
                            ...old,
                            [ticket.id]: e.target.value,
                          }))
                        }
                        className={"vanta-requests-inline-36"}
                      >
                        <option value="">Pilih barang dari katalog</option>
                        {itemCatalog.map((catalogItem) => (
                          <option
                            key={catalogItem.item_code}
                            value={catalogItem.item_code}
                          >
                            {catalogItem.item_name}
                            {catalogItem.variant
                              ? ` - ${catalogItem.variant}`
                              : ""}{" "}
                            · {money(Number(catalogItem.price))}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={
                          !editing[ticket.id] || !selectedCatalogItem[ticket.id]
                        }
                        onClick={() => {
                          const code = selectedCatalogItem[ticket.id];
                          if (!code) return;
                          setNewItemCodes((old) => ({
                            ...old,
                            [ticket.id]: [...(old[ticket.id] ?? []), code],
                          }));
                          setSelectedCatalogItem((old) => ({
                            ...old,
                            [ticket.id]: "",
                          }));
                        }}
                        className={"vanta-requests-inline-37"}
                      >
                        Tambah barang
                      </button>
                    </div>
                    {(newItemCodes[ticket.id] ?? []).length > 0 && (
                      <div className={"vanta-requests-inline-38"}>
                        <small>Barang yang akan ditambahkan:</small>
                        {(newItemCodes[ticket.id] ?? []).map((code, index) => {
                          const catalogItem = itemCatalog.find(
                            (x) => x.item_code === code,
                          );
                          return (
                            <div
                              key={`${code}-${index}`}
                              className={"vanta-requests-inline-39"}
                            >
                              <span>
                                {catalogItem
                                  ? `${catalogItem.item_name}${catalogItem.variant ? ` - ${catalogItem.variant}` : ""}`
                                  : code}{" "}
                                · 1
                              </span>
                              <button
                                type="button"
                                disabled={!editing[ticket.id]}
                                onClick={() =>
                                  setNewItemCodes((old) => ({
                                    ...old,
                                    [ticket.id]: (old[ticket.id] ?? []).filter(
                                      (_, i) => i !== index,
                                    ),
                                  }))
                                }
                                className={"vanta-requests-inline-40"}
                              >
                                Batalkan
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                  <section className={"vanta-requests-inline-41"}>
                    <h3 className={"vanta-requests-inline-42"}>
                      Informasi layanan dan harga
                    </h3>
                    <div className={"vanta-requests-inline-43"}>
                      <div>
                        <small>Layanan dipilih</small>
                        <div>
                          <b>{serviceName(ticket.service_code)}</b>
                        </div>
                      </div>
                      <div>
                        <small>Tarif layanan</small>
                        <div>
                          <b>
                            {servicePrice(ticket.service_code) == null
                              ? "-"
                              : `${money(Number(servicePrice(ticket.service_code)))}/kg`}
                          </b>
                        </div>
                      </div>
                      <div>
                        <small>Berat perkiraan pelanggan</small>
                        <div>
                          <b>
                            {ticket.weight_kg == null
                              ? "-"
                              : `${ticket.weight_kg} kg`}
                          </b>
                        </div>
                      </div>
                      <div>
                        <small>Estimasi total saat permintaan</small>
                        <div>
                          <b>{money(Number(ticket.total_amount ?? 0))}</b>
                        </div>
                      </div>
                      <div>
                        <small>Status pesanan</small>
                        <div>
                          <b>{ticket.status}</b>
                        </div>
                      </div>
                      <div>
                        <small>Penawaran terbaru</small>
                        <div>
                          <b>
                            {quote
                              ? `${money(Number(quote.amount))} · ${({ requested: "Menunggu penawaran", offered: "Menunggu jawaban pelanggan", accepted: "Disetujui pelanggan", rejected: "Ditolak pelanggan", expired: "Kedaluwarsa" } as Record<string, string>)[quote.status] || quote.status}`
                              : "Belum ada"}
                          </b>
                        </div>
                      </div>
                    </div>
                    {quote?.note && (
                      <p className={"vanta-requests-inline-44"}>
                        Catatan penawaran: {quote.note}
                      </p>
                    )}
                  </section>
                  {pending && (
                    <section className={"vanta-requests-inline-45"}>
                      <h3 className={"vanta-requests-inline-46"}>
                        Pemeriksaan dan keputusan permintaan
                      </h3>
                      <p className={"vanta-requests-inline-47"}>
                        Catat berat setelah cucian diterima. Rincian barang
                        pelanggan ditampilkan apa adanya dan tidak diubah pada
                        tahap ini.
                      </p>
                      <div className={"vanta-requests-inline-48"}>
                        <label>
                          Berat aktual (kg)
                          <input
                            type="number"
                            min="0.1"
                            step="0.1"
                            disabled={!editing[ticket.id]}
                            value={weights[ticket.id] ?? ""}
                            onChange={(e) =>
                              setWeights({
                                ...weights,
                                [ticket.id]: e.target.value,
                              })
                            }
                            className={"vanta-requests-inline-49"}
                          />
                        </label>
                        <label>
                          Layanan
                          <select
                            disabled={!editing[ticket.id]}
                            value={serviceCodes[ticket.id] ?? ""}
                            onChange={(e) =>
                              setServiceCodes({
                                ...serviceCodes,
                                [ticket.id]: e.target.value,
                              })
                            }
                            className={"vanta-requests-inline-50"}
                          >
                            <option value="">Pilih layanan</option>
                            {services.map((s) => (
                              <option
                                key={s.service_code}
                                value={s.service_code}
                              >
                                {s.service_name} ·{" "}
                                {money(Number(s.price_per_kg))}/kg
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <label className={"vanta-requests-inline-51"}>
                        Catatan pemeriksaan (opsional)
                        <textarea
                          disabled={!editing[ticket.id]}
                          value={reviewNotes[ticket.id] ?? ""}
                          onChange={(e) =>
                            setReviewNotes({
                              ...reviewNotes,
                              [ticket.id]: e.target.value,
                            })
                          }
                          maxLength={1000}
                          rows={2}
                          className={"vanta-requests-inline-52"}
                        />
                      </label>
                      <div className={"vanta-requests-inline-53"}>
                        <button
                          type="button"
                          disabled={busyId === ticket.id || !editing[ticket.id]}
                          onClick={() => void approve(ticket.id)}
                          className={"vanta-requests-inline-54"}
                        >
                          {busyId === ticket.id
                            ? "Memproses…"
                            : "Setujui Permintaan"}
                        </button>
                      </div>
                      <label className={"vanta-requests-inline-55"}>
                        Alasan penolakan
                        <textarea
                          disabled={!editing[ticket.id]}
                          value={rejectReasons[ticket.id] ?? ""}
                          onChange={(e) =>
                            setRejectReasons({
                              ...rejectReasons,
                              [ticket.id]: e.target.value,
                            })
                          }
                          maxLength={1000}
                          rows={2}
                          placeholder="Jelaskan alasan permintaan tidak dapat diterima"
                          className={"vanta-requests-inline-56"}
                        />
                      </label>
                      <button
                        type="button"
                        disabled={busyId === ticket.id || !editing[ticket.id]}
                        onClick={() => void reject(ticket.id)}
                        className={"vanta-requests-inline-57"}
                      >
                        {busyId === ticket.id
                          ? "Memproses…"
                          : "Tolak Permintaan"}
                      </button>
                    </section>
                  )}
                  {review === "rejected" && ticket.review_rejection_reason && (
                    <p className={"vanta-requests-inline-58"}>
                      Alasan penolakan: {ticket.review_rejection_reason}
                    </p>
                  )}
                  {review === "approved" && (
                    <section className={"vanta-requests-inline-59"}>
                      <h3 className={"vanta-requests-inline-60"}>
                        Kirim penawaran harga
                      </h3>
                      <p>
                        Berat pemeriksaan: <b>{ticket.weight_kg ?? "-"} kg</b> ·
                        Layanan: <b>{serviceName(ticket.service_code)}</b>
                      </p>
                      {quote?.status !== "accepted" && (
                        <>
                          <div className={"vanta-requests-inline-61"}>
                            <label>
                              Total harga
                              <input
                                type="number"
                                min="0"
                                step="1"
                                disabled={!editing[ticket.id]}
                                value={
                                  amounts[ticket.id] ??
                                  String(ticket.total_amount ?? "")
                                }
                                onChange={(e) =>
                                  setAmounts({
                                    ...amounts,
                                    [ticket.id]: e.target.value,
                                  })
                                }
                                className={"vanta-requests-inline-62"}
                              />
                            </label>
                            <label>
                              Catatan untuk pelanggan
                              <input
                                disabled={!editing[ticket.id]}
                                value={quoteNotes[ticket.id] ?? ""}
                                onChange={(e) =>
                                  setQuoteNotes({
                                    ...quoteNotes,
                                    [ticket.id]: e.target.value,
                                  })
                                }
                                className={"vanta-requests-inline-63"}
                              />
                            </label>
                          </div>
                          <button
                            type="button"
                            disabled={
                              busyId === ticket.id || !editing[ticket.id]
                            }
                            onClick={() => void issueQuote(ticket.id)}
                            className={"vanta-requests-inline-64"}
                          >
                            {busyId === ticket.id
                              ? "Mengirim…"
                              : "Kirim Penawaran Harga"}
                          </button>
                        </>
                      )}
                    </section>
                  )}
                  <section className={"vanta-requests-inline-65"}>
                    <h3 className={"vanta-requests-inline-66"}>
                      Penyerahan dan pengembalian cucian
                    </h3>
                    <p>
                      Penjemputan:{" "}
                      <b>
                        {job
                          ? pickupLabels[job.pickup_status] || job.pickup_status
                          : "Belum ada data"}
                      </b>{" "}
                      · Pengembalian:{" "}
                      <b>
                        {job
                          ? deliveryLabels[job.delivery_status] ||
                            job.delivery_status
                          : "Belum ada data"}
                      </b>
                    </p>
                    {job && (
                      <>
                        <p>
                          Jadwal jemput: {dateFormat(job.pickup_window_start)} ·
                          Jadwal antar: {dateFormat(job.delivery_window_start)}{" "}
                          · Penerimaan fisik:{" "}
                          <b>
                            {job.received_at
                              ? `Sudah diterima (${dateFormat(job.received_at)})`
                              : "Belum diterima"}
                          </b>
                        </p>
                        {!job.received_at && (
                          <button
                            type="button"
                            disabled={
                              busyId === ticket.id || !editing[ticket.id]
                            }
                            onClick={() => void markReceived(ticket.id)}
                          >
                            Tandai Cucian Diterima
                          </button>
                        )}
                        <div className={"vanta-requests-inline-67"}>
                          <label>
                            Jadwal jemput
                            <input
                              type="datetime-local"
                              disabled={!editing[ticket.id]}
                              value={
                                pickupTimes[ticket.id] ??
                                (job.pickup_window_start
                                  ? new Date(job.pickup_window_start)
                                      .toISOString()
                                      .slice(0, 16)
                                  : "")
                              }
                              onChange={(e) =>
                                setPickupTimes({
                                  ...pickupTimes,
                                  [ticket.id]: e.target.value,
                                })
                              }
                              className={"vanta-requests-inline-68"}
                            />
                          </label>
                          <label>
                            Jadwal antar
                            <input
                              type="datetime-local"
                              disabled={!editing[ticket.id]}
                              value={
                                deliveryTimes[ticket.id] ??
                                (job.delivery_window_start
                                  ? new Date(job.delivery_window_start)
                                      .toISOString()
                                      .slice(0, 16)
                                  : "")
                              }
                              onChange={(e) =>
                                setDeliveryTimes({
                                  ...deliveryTimes,
                                  [ticket.id]: e.target.value,
                                })
                              }
                              className={"vanta-requests-inline-69"}
                            />
                          </label>
                          <label>
                            Status penjemputan
                            <select
                              disabled={!editing[ticket.id]}
                              value={
                                pickupStatuses[ticket.id] ?? job.pickup_status
                              }
                              onChange={(e) =>
                                setPickupStatuses({
                                  ...pickupStatuses,
                                  [ticket.id]: e.target.value,
                                })
                              }
                              className={"vanta-requests-inline-70"}
                            >
                              {Object.entries(pickupLabels).map(([v, l]) => (
                                <option key={v} value={v}>
                                  {l}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Status pengantaran
                            <select
                              disabled={!editing[ticket.id]}
                              value={
                                deliveryStatuses[ticket.id] ??
                                job.delivery_status
                              }
                              onChange={(e) =>
                                setDeliveryStatuses({
                                  ...deliveryStatuses,
                                  [ticket.id]: e.target.value,
                                })
                              }
                              className={"vanta-requests-inline-71"}
                            >
                              {Object.entries(deliveryLabels).map(([v, l]) => (
                                <option key={v} value={v}>
                                  {l}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <label className={"vanta-requests-inline-72"}>
                          Catatan Staff logistik
                          <textarea
                            rows={2}
                            disabled={!editing[ticket.id]}
                            value={
                              staffNotes[ticket.id] ?? job.staff_notes ?? ""
                            }
                            onChange={(e) =>
                              setStaffNotes({
                                ...staffNotes,
                                [ticket.id]: e.target.value,
                              })
                            }
                            className={"vanta-requests-inline-73"}
                          />
                        </label>
                      </>
                    )}
                  </section>
                </>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}
