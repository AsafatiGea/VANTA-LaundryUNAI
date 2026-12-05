"use client";

import { useCallback, useEffect, useState } from "react";
import AdminSidebar from "@/components/admin-sidebar";
import { supabase } from "@/lib/supabase";

type Service = { service_code: string; service_name: string; price_per_kg: number | null; active: boolean };
export default function AdminServicesPage() {
  const [rows,setRows]=useState<Service[]>([]); const [code,setCode]=useState(""); const [name,setName]=useState(""); const [price,setPrice]=useState(""); const [active,setActive]=useState(true); const [message,setMessage]=useState(""); const [error,setError]=useState(""); const [loading,setLoading]=useState(true);
  const load=useCallback(async()=>{if(!supabase)throw new Error("Supabase belum dikonfigurasi.");const {data:a}=await supabase.auth.getUser();if(!a.user)throw new Error("Login Admin diperlukan.");const {data:r}=await supabase.from("staff_profiles").select("role").eq("user_id",a.user.id).maybeSingle();if(r?.role!=="admin")throw new Error("Akses Admin diperlukan.");const {data,e}=await (async()=>{const x=await supabase.from("service_catalog").select("service_code,service_name,price_per_kg,active").order("service_name");return {data:x.data,e:x.error};})();if(e)throw e;setRows(data??[]);setLoading(false);},[]);
  useEffect(()=>{void load().catch(e=>{setError(e instanceof Error?e.message:"Katalog gagal dimuat.");setLoading(false);});},[load]);
  async function save(event:React.FormEvent){event.preventDefault();setError("");setMessage("");if(!supabase)return;const {error:e}=await supabase.rpc("admin_upsert_service",{p_service_code:code,p_service_name:name,p_price_per_kg:Number(price),p_active:active});if(e){setError(e.message);return;}setMessage("Layanan tersimpan di katalog Supabase.");setCode("");setName("");setPrice("");await load();}
  async function edit(row:Service){const next=window.prompt("Tarif per kg (Rp)",String(row.price_per_kg??0));if(next===null)return;const {error:e}=await supabase!.rpc("admin_upsert_service",{p_service_code:row.service_code,p_service_name:row.service_name,p_price_per_kg:Number(next),p_active:row.active});if(e){setError(e.message);return;}await load();}
  return <main className="services-page"><AdminSidebar/><section className="services-main"><header className="services-topbar"><div><span>VANTA / ADMIN / LAYANAN</span><h1>Layanan & Tarif</h1></div></header>{message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
    <form onSubmit={save} className="services-form-panel"><h2>Tambah layanan ke katalog</h2><label>Kode<input required value={code} onChange={e=>setCode(e.target.value.toUpperCase())}/></label><label>Nama<input required value={name} onChange={e=>setName(e.target.value)}/></label><label>Tarif per kg (Rp)<input required type="number" min="0" value={price} onChange={e=>setPrice(e.target.value)}/></label><label><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/> Aktif untuk pesanan baru</label><button>Simpan ke Supabase</button></form>
    <section className="services-form-panel"><h2>Katalog layanan aktif</h2>{loading?<p>Memuat…</p>:rows.length===0?<p>Belum ada layanan dalam katalog.</p>:rows.map(row=><article key={row.service_code} style={{display:"flex",justifyContent:"space-between",padding:12,borderBottom:"1px solid #ddd"}}><span><strong>{row.service_name}</strong> ({row.service_code}) · Rp{Number(row.price_per_kg??0).toLocaleString("id-ID")}/kg · {row.active?"Aktif":"Nonaktif"}</span><button type="button" onClick={()=>void edit(row)}>Ubah tarif</button></article>)}</section>
  </section></main>;
}
