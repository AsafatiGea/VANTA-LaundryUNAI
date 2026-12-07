import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonError(
      "Konfigurasi server belum lengkap. Tambahkan SUPABASE_SERVICE_ROLE_KEY di environment server.",
      500,
    );
  }

  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";
  if (!token) return jsonError("Sesi Admin diperlukan.", 401);

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } =
    await authClient.auth.getUser(token);
  if (authError || !authData.user)
    return jsonError("Sesi login tidak valid.", 401);

  const { data: profile, error: profileError } = await adminClient
    .from("staff_profiles")
    .select("role")
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (profileError) return jsonError(profileError.message, 500);
  if (profile?.role !== "admin")
    return jsonError("Hanya Admin yang dapat membuat akun Staff.", 403);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Format data tidak valid.", 400);
  }

  const input = body as {
    displayName?: unknown;
    email?: unknown;
    phone?: unknown;
    password?: unknown;
  };
  const displayName =
    typeof input.displayName === "string" ? input.displayName.trim() : "";
  const email =
    typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";

  if (!displayName || displayName.length > 120)
    return jsonError("Nama wajib diisi dan maksimal 120 karakter.", 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    return jsonError("Alamat email tidak valid.", 400);
  if (password.length < 8 || password.length > 72)
    return jsonError("Password harus terdiri dari 8–72 karakter.", 400);
  if (phone.length > 40)
    return jsonError("Nomor telepon terlalu panjang.", 400);

  const { data: created, error: createError } =
    await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: displayName, phone },
    });

  if (createError || !created.user) {
    return jsonError(createError?.message || "Akun Auth gagal dibuat.", 400);
  }

  const { error: insertError } = await adminClient
    .from("staff_profiles")
    .insert({
      user_id: created.user.id,
      display_name: displayName,
      role: "staff",
    });

  if (insertError) {
    // Rollback Auth user jika profil Staff gagal dibuat agar tidak tersisa akun tanpa role.
    await adminClient.auth.admin.deleteUser(created.user.id);
    return jsonError(`Profil Staff gagal dibuat: ${insertError.message}`, 400);
  }

  return NextResponse.json({
    success: true,
    staff: {
      id: created.user.id,
      email,
      display_name: displayName,
      role: "staff",
    },
  });
}
