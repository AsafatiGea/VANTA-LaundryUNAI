export type Status =
  | "Menunggu Pembayaran"
  | "Diterima"
  | "Diproses"
  | "Sedang Dicuci"
  | "Sedang Disetrika"
  | "Sedang Dilipat"
  | "Selesai"
  | "Siap Diambil"
  | "Diambil";

export const STATUSES: Status[] = [
  "Menunggu Pembayaran",
  "Diterima",
  "Diproses",
  "Sedang Dicuci",
  "Sedang Disetrika",
  "Sedang Dilipat",
  "Selesai",
  "Siap Diambil",
  "Diambil",
];

export type PaymentStatus = "Belum Bayar" | "DP" | "Lunas";

export const PAYMENT_STATUSES: PaymentStatus[] = ["Belum Bayar", "DP", "Lunas"];

export type ServiceCode = "CUCI" | "CUCI_LIPAT" | "PAKET_LENGKAP";

export type Service = {
  service_code: ServiceCode;
  service_name: string;
  price_per_kg: number | null;
  active: boolean;
};

export type LaundryItemType =
  | "Pakaian biasa"
  | "Sleeping bag"
  | "Handuk"
  | "Selimut kecil"
  | "Selimut besar"
  | "Sprei"
  | "Bed cover"
  | "Jaket"
  | "Boneka"
  | "Lainnya";

export const LAUNDRY_ITEM_TYPES: LaundryItemType[] = [
  "Pakaian biasa",
  "Sleeping bag",
  "Handuk",
  "Selimut kecil",
  "Selimut besar",
  "Sprei",
  "Bed cover",
  "Jaket",
  "Boneka",
  "Lainnya",
];

export type TicketItem = {
  id?: string;
  ticket_id?: string;
  item_type: LaundryItemType;
  quantity: number;
  notes?: string | null;
};

export type Ticket = {
  id?: string;
  ticket_code: string;
  created_at: string;
  estimated_at: string | null;
  status: Status;
  note?: string | null;
  updated_at?: string;

  customer_name?: string | null;
  customer_phone?: string | null;
  weight_kg?: number | null;
  service_code?: ServiceCode | null;

  subtotal?: number;
  extra_fee?: number;
  discount?: number;
  total_amount?: number;

  payment_status?: PaymentStatus;
};

export function fmt(v: string | null | undefined) {
  if (!v) return "Belum ditentukan";

  return new Date(v).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
