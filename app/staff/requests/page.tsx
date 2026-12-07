"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Ticket = {
  id: string;
  ticket_code: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  status: string;
  total_amount: number | null;
  created_at: string;
};
type Quote = {
  id: string;
  ticket_id: string;
  amount: number;
  status: string;
  version: number;
  note: string | null;
};
type Fulfillment = {
  ticket_id: string;
  pickup_status: string;
  delivery_status: string;
  staff_notes: string | null;
  pickup_window_start: string | null;
  delivery_window_start: string | null;
};
type Consent = {
  ticket_id: string;
  phone: string | null;
  whatsapp_opt_in: boolean;
  withdrawn_at: string | null;
};
const money = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);

export default function StaffRequestsPanel() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [jobs, setJobs] = useState<Record<string, Fulfillment>>({});
  const [consents, setConsents] = useState<Record<string, Consent>>({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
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
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!supabase) {
      setError("Supabase belum dikonfigurasi.");
      setLoading(false);
      return;
    }
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setError("Sesi Staff berakhir. Silakan masuk kembali.");
      setLoading(false);
      return;
    }
    const { data: role, error: re } = await supabase
      .from("staff_profiles")
      .select("role")
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (re) throw re;
    if (!role || !["staff", "admin"].includes(role.role)) {
      setError("Akses Staff/Admin diperlukan.");
      setLoading(false);
      return;
    }
    const [t, q, f, c] = await Promise.all([
      supabase
        .from("tickets")
        .select(
          "id,ticket_code,customer_name,customer_phone,status,total_amount,created_at",
        )
        .not("user_id", "is", null)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("order_quotes")
        .select("id,ticket_id,amount,status,version,note")
        .order("version", { ascending: false }),
      supabase
        .from("fulfillment_requests")
        .select(
          "ticket_id,pickup_status,delivery_status,staff_notes,pickup_window_start,delivery_window_start",
        ),
      supabase
        .from("notification_preferences")
        .select("ticket_id,phone,whatsapp_opt_in,withdrawn_at")
        .order("created_at", { ascending: false }),
    ]);
    if (t.error) throw t.error;
    if (q.error) throw q.error;
    if (f.error) throw f.error;
    if (c.error) throw c.error;
    setTickets((t.data ?? []) as Ticket[]);
    setQuotes((q.data ?? []) as Quote[]);
    const jobMap: Record<string, Fulfillment> = {};
    (f.data ?? []).forEach((x) => {
      jobMap[x.ticket_id] = x as Fulfillment;
    });
    setJobs(jobMap);
    const consentMap: Record<string, Consent> = {};
    (c.data ?? []).forEach((x) => {
      if (!consentMap[x.ticket_id]) consentMap[x.ticket_id] = x as Consent;
    });
    setConsents(consentMap);
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch((e) => {
        setError(e instanceof Error ? e.message : "Gagal memuat permintaan.");
        setLoading(false);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function issueQuote(ticketId: string) {
    if (!supabase) return;
    setBusyId(ticketId);
    setError("");
    setNotice("");
    try {
      const { error: e } = await supabase.rpc("staff_submit_order_quote", {
        p_ticket_id: ticketId,
        p_amount: Number(amounts[ticketId]),
        p_note: notes[ticketId] || undefined,
      });
      if (e) throw e;
      setNotice("Penawaran harga berhasil dikirim ke dashboard pelanggan.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Penawaran gagal disimpan.");
    } finally {
      setBusyId("");
    }
  }

  async function updateJob(ticketId: string) {
    if (!supabase) return;
    setBusyId(ticketId);
    setError("");
    setNotice("");
    const current = jobs[ticketId];
    try {
      const { error: e } = await supabase.rpc(
        "staff_update_fulfillment_status",
        {
          p_ticket_id: ticketId,
          p_pickup_status:
            pickupStatuses[ticketId] ??
            current?.pickup_status ??
            "not_requested",
          p_delivery_status:
            deliveryStatuses[ticketId] ??
            current?.delivery_status ??
            "not_requested",
          p_staff_notes:
            staffNotes[ticketId] ?? current?.staff_notes ?? undefined,
        },
      );
      if (e) throw e;
      const pickupTime = pickupTimes[ticketId];
      const deliveryTime = deliveryTimes[ticketId];
      if (pickupTime || deliveryTime) {
        const { error: scheduleError } = await supabase.rpc(
          "staff_schedule_fulfillment",
          {
            p_ticket_id: ticketId,
            p_pickup_window_start: pickupTime
              ? new Date(pickupTime).toISOString()
              : undefined,
            p_delivery_window_start: deliveryTime
              ? new Date(deliveryTime).toISOString()
              : undefined,
          },
        );
        if (scheduleError) throw scheduleError;
      }
      setNotice("Status penjemputan/pengantaran diperbarui.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Status gagal diperbarui.");
    } finally {
      setBusyId("");
    }
  }

  function whatsappLink(ticket: Ticket) {
    const consent = consents[ticket.id];
    const rawPhone = consent?.phone || ticket.customer_phone || "";
    let number = rawPhone.replace(/[^0-9]/g, "");
    if (number.startsWith("0")) number = "62" + number.slice(1);
    if (!consent?.whatsapp_opt_in || consent.withdrawn_at || !number)
      return null;
    const text =
      "Halo " +
      (ticket.customer_name || "Pelanggan") +
      ", pembaruan pesanan VANTA " +
      (ticket.ticket_code || ticket.id.slice(0, 8)) +
      ".";
    return "https://wa.me/" + number + "?text=" + encodeURIComponent(text);
  }

  const latestQuote = (ticketId: string) =>
    quotes.find((q) => q.ticket_id === ticketId);

  return (
    <div className="staff-requests-panel">
      <div className="staff-section-heading">
        <div>
          <span className="section-eyebrow">CUSTOMER REQUESTS</span>
          <h2>Permintaan pelanggan</h2>
          <p>
            Kelola penawaran, jadwal jemput/antar, dan komunikasi WhatsApp yang
            telah disetujui.
          </p>
        </div>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setLoading(true);
            void load().catch((e) => {
              setError(
                e instanceof Error ? e.message : "Gagal memuat permintaan.",
              );
              setLoading(false);
            });
          }}
        >
          ↻ Perbarui
        </button>
      </div>
      {error && (
        <p role="alert" style={{ color: "#b42318" }}>
          {error}
        </p>
      )}
      {notice && (
        <p role="status" style={{ color: "#067647" }}>
          {notice}
        </p>
      )}
      {loading ? (
        <p>Memuat…</p>
      ) : tickets.length === 0 ? (
        <p>Belum ada permintaan pelanggan.</p>
      ) : (
        tickets.map((ticket) => {
          const quote = latestQuote(ticket.id);
          const job = jobs[ticket.id];
          const wa = whatsappLink(ticket);
          return (
            <article
              key={ticket.id}
              style={{
                border: "1px solid #d0d5dd",
                borderRadius: 12,
                padding: 18,
                margin: "14px 0",
              }}
            >
              <h2 style={{ marginTop: 0 }}>
                {ticket.ticket_code || "Permintaan " + ticket.id.slice(0, 8)}
              </h2>
              <p>
                {ticket.customer_name} · {ticket.customer_phone} ·{" "}
                {ticket.status}
              </p>
              <p>
                Penawaran:{" "}
                {quote
                  ? "v" +
                    quote.version +
                    " · " +
                    quote.status +
                    " · " +
                    money(Number(quote.amount))
                  : "belum dibuat"}
              </p>
              {quote?.status !== "accepted" && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(120px,220px) 1fr auto",
                    gap: 8,
                  }}
                >
                  <input
                    aria-label="Nilai penawaran"
                    type="number"
                    min="0"
                    step="1"
                    placeholder="Total penawaran"
                    value={amounts[ticket.id] ?? ticket.total_amount ?? ""}
                    onChange={(e) =>
                      setAmounts({ ...amounts, [ticket.id]: e.target.value })
                    }
                  />
                  <input
                    aria-label="Catatan penawaran"
                    placeholder="Catatan untuk pelanggan"
                    value={notes[ticket.id] ?? ""}
                    onChange={(e) =>
                      setNotes({ ...notes, [ticket.id]: e.target.value })
                    }
                  />
                  <button
                    disabled={busyId === ticket.id || amounts[ticket.id] === ""}
                    onClick={() => void issueQuote(ticket.id)}
                  >
                    {busyId === ticket.id ? "Menyimpan…" : "Kirim penawaran"}
                  </button>
                </div>
              )}
              {job && (
                <section style={{ marginTop: 16 }}>
                  <h3>
                    Logistik · {job.pickup_status} / {job.delivery_status}
                  </h3>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <label>
                      Jadwal jemput{" "}
                      <input
                        type="datetime-local"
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
                      />
                    </label>
                    <label>
                      Jadwal antar{" "}
                      <input
                        type="datetime-local"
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
                      />
                    </label>
                    <select
                      aria-label="Status penjemputan"
                      value={pickupStatuses[ticket.id] ?? job.pickup_status}
                      onChange={(e) =>
                        setPickupStatuses({
                          ...pickupStatuses,
                          [ticket.id]: e.target.value,
                        })
                      }
                    >
                      {[
                        "not_requested",
                        "requested",
                        "scheduled",
                        "collected",
                      ].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Status pengantaran"
                      value={deliveryStatuses[ticket.id] ?? job.delivery_status}
                      onChange={(e) =>
                        setDeliveryStatuses({
                          ...deliveryStatuses,
                          [ticket.id]: e.target.value,
                        })
                      }
                    >
                      {[
                        "not_requested",
                        "scheduled",
                        "out_for_delivery",
                        "delivered",
                      ].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                    <input
                      aria-label="Catatan Staff logistik"
                      placeholder="Catatan Staff"
                      value={staffNotes[ticket.id] ?? job.staff_notes ?? ""}
                      onChange={(e) =>
                        setStaffNotes({
                          ...staffNotes,
                          [ticket.id]: e.target.value,
                        })
                      }
                    />
                    <button
                      disabled={busyId === ticket.id}
                      onClick={() => void updateJob(ticket.id)}
                    >
                      Simpan status
                    </button>
                  </div>
                </section>
              )}
              {wa ? (
                <p>
                  <a href={wa} target="_blank" rel="noreferrer">
                    Buka WhatsApp dengan persetujuan pelanggan
                  </a>
                </p>
              ) : (
                <small>WhatsApp belum diizinkan untuk pesanan ini.</small>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}
