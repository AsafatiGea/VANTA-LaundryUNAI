import { redirect } from "next/navigation";

export default function ScanPage() {
  redirect("/user?tab=track-ticket");
}
