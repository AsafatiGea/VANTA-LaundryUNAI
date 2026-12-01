"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Ticket = {
  id: string;
  ticket_code: string | null;
  customer_name: string | null;
  service_code: string | null;
  status: string;
  payment_status: string;
  total_amount: number;
  created_at: string;
  estimated_at: string | null;
};

type TicketEvent = {
  id: string;
  status: string;
  changed_at: string;
};

function formatDate(value: string | null) {
  if (!value) return "Belum ditentukan";

  return new Date(value).toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function statusColor(status: string) {
  switch (status) {
    case "Menunggu Pembayaran":
      return "bg-amber-100 text-amber-800";
    case "Diterima":
      return "bg-blue-100 text-blue-800";
    case "Diproses":
      return "bg-indigo-100 text-indigo-800";
    case "Selesai":
      return "bg-emerald-100 text-emerald-800";
    case "Diambil":
      return "bg-gray-100 text-gray-800";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

export default function StatusPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [events, setEvents] = useState<TicketEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const code = decodeURIComponent(params.code || "")
    .trim()
    .toUpperCase();

  const loadTicket = useCallback(async () => {
    if (!supabase) {
      setError("Koneksi Supabase belum dikonfigurasi.");
      setLoading(false);
      return;
    }

    if (!code) {
      setError("Kode tiket tidak valid.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: ticketData, error: ticketError } = await supabase
        .from("tickets")
        .select(
          "id,ticket_code,customer_name,service_code,status,payment_status,total_amount,created_at,estimated_at",
        )
        .eq("ticket_code", code)
        .maybeSingle();

      if (ticketError) {
        throw ticketError;
      }

      if (!ticketData) {
        setTicket(null);
        setEvents([]);
        setError(
          "Pesanan tidak ditemukan atau Anda tidak memiliki akses untuk melihat pesanan ini.",
        );
        return;
      }

      setTicket(ticketData as Ticket);

      const { data: eventData, error: eventError } = await supabase
        .from("ticket_events")
        .select("id,status,changed_at")
        .eq("ticket_id", ticketData.id)
        .order("changed_at", { ascending: true });

      if (eventError) {
        throw eventError;
      }

      setEvents((eventData || []) as TicketEvent[]);
    } catch (err) {
      console.error("Gagal memuat status pesanan:", err);
      setError("Terjadi kesalahan saat mengambil data pesanan.");
    } finally {
      setLoading(false);
    }
  }, [code, router]);

  useEffect(() => {
    loadTicket();
  }, [loadTicket]);

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 px-4 py-16">
        <div className="mx-auto max-w-2xl rounded-2xl bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600" />
          <p className="font-medium text-gray-700">Mengambil data pesanan...</p>
        </div>
      </main>
    );
  }

  if (error || !ticket) {
    return (
      <main className="min-h-screen bg-gray-50 px-4 py-16">
        <div className="mx-auto max-w-2xl rounded-2xl bg-white p-8 text-center shadow-sm">
          <h1 className="mb-3 text-xl font-bold text-gray-900">
            Pesanan tidak dapat ditampilkan
          </h1>

          <p className="mb-6 text-sm leading-6 text-gray-600">
            {error || "Data pesanan tidak tersedia."}
          </p>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={loadTicket}
              className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Coba Lagi
            </button>

            <Link
              href="/account"
              className="rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Kembali ke Akun
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8">
          <Link
            href="/account"
            className="text-sm font-medium text-blue-600 hover:underline"
          >
            ← Kembali ke Akun
          </Link>

          <h1 className="mt-5 text-2xl font-bold text-gray-900 sm:text-3xl">
            Pelacakan Pesanan
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Informasi status dan riwayat pesanan laundry Anda.
          </p>
        </div>

        <section className="mb-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-gray-500">Kode Pesanan</p>
              <h2 className="mt-1 text-xl font-bold tracking-wide text-gray-900">
                {ticket.ticket_code || "-"}
              </h2>
            </div>

            <span
              className={`rounded-full px-4 py-2 text-xs font-semibold ${statusColor(
                ticket.status,
              )}`}
            >
              {ticket.status}
            </span>
          </div>

          <div className="my-6 border-t border-gray-100" />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <p className="text-xs text-gray-500">Nama Customer</p>
              <p className="mt-1 font-semibold text-gray-900">
                {ticket.customer_name || "-"}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Layanan</p>
              <p className="mt-1 font-semibold text-gray-900">
                {ticket.service_code || "-"}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Tanggal Pesanan</p>
              <p className="mt-1 font-semibold text-gray-900">
                {formatDate(ticket.created_at)}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Estimasi Selesai</p>
              <p className="mt-1 font-semibold text-gray-900">
                {formatDate(ticket.estimated_at)}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Status Pembayaran</p>
              <p className="mt-1 font-semibold text-gray-900">
                {ticket.payment_status}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Total Pembayaran</p>
              <p className="mt-1 font-semibold text-gray-900">
                {formatRupiah(Number(ticket.total_amount))}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900">
            Riwayat Status Pesanan
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Riwayat ini berasal dari catatan perubahan status di database.
          </p>

          {events.length === 0 ? (
            <div className="mt-6 rounded-xl bg-gray-50 p-5 text-center">
              <p className="font-medium text-gray-700">
                Belum ada riwayat perubahan status.
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Riwayat akan muncul setelah perubahan status tercatat.
              </p>
            </div>
          ) : (
            <div className="mt-6">
              {events.map((event, index) => (
                <div
                  key={event.id}
                  className="relative flex gap-4 pb-7 last:pb-0"
                >
                  <div className="flex flex-col items-center">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">
                      {index + 1}
                    </div>

                    {index !== events.length - 1 && (
                      <div className="mt-2 h-full min-h-8 w-px bg-gray-200" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 pt-1">
                    <p className="font-semibold text-gray-900">
                      {event.status}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {formatDate(event.changed_at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="mt-6 flex justify-end">
          <button
            onClick={loadTicket}
            className="rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Perbarui Status
          </button>
        </div>
      </div>
    </main>
  );
}
