"use client";

import { useEffect,useState } from "react";
import AdminSidebar from "@/components/admin-sidebar";
import { supabase } from "@/lib/supabase";

type Account={id:string;email:string|null;display_name:string|null;phone:string|null;role:string;created_at:string};
export default function AdminAccountsPage(){const [rows,setRows]=useState<Account[]>([]);const [error,setError]=useState("");const [loading,setLoading]=useState(true);useEffect(()=>{let active=true;async function load(){if(!supabase)throw new Error("Supabase belum dikonfigurasi.");const {data,error:e}=await supabase.rpc("admin_list_accounts");if(e)throw e;if(active){setRows((data??[]) as Account[]);setLoading(false);}}void load().catch(e=>{setError(e instanceof Error?e.message:"Direktori akun gagal dimuat.");setLoading(false);});return()=>{active=false;};},[]);return <main className="admin-page"><AdminSidebar/><section className="admin-main"><header><h1>Direktori Pengguna</h1><p>Akun aktif dari Supabase Auth dan role dari staff_profiles.</p></header>{error&&<p role="alert">{error}</p>}{loading?<p>Memuat akun…</p>:rows.length===0?<p>Belum ada akun.</p>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Nama</th><th>Email</th><th>Telepon</th><th>Role</th><th>Terdaftar</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td>{x.display_name??"—"}</td><td>{x.email??"—"}</td><td>{x.phone??"—"}</td><td>{x.role}</td><td>{new Date(x.created_at).toLocaleDateString("id-ID")}</td></tr>)}</tbody></table></div>}</section></main>}
