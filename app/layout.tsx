import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./taend-theme.css";

export const metadata: Metadata = {
  title: {
    default: "VANTA — LaundryUNAI",
    template: "%s | VANTA LaundryUNAI",
  },
  description:
    "VANTA adalah sistem layanan laundry UNAI untuk pemesanan, pembayaran, dan pelacakan cucian.",
  applicationName: "VANTA",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
