import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin":"*",
  "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods":"POST, OPTIONS",
};
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{...cors,"Cache-Control":"no-store"}});
const url=Deno.env.get("SUPABASE_URL")!;
const secretMap=Deno.env.get("SUPABASE_SECRET_KEYS");
const key=secretMap?JSON.parse(secretMap).default:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
function validDate(v:unknown): v is string {
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const t=Date.parse(v+"T00:00:00Z");
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.method!=="POST")return reply({error:"Chỉ hỗ trợ POST."},405);
 const authorization=req.headers.get("Authorization");
 if(!authorization)return reply({error:"Vui lòng đăng nhập."},401);
 try{
  // Reuse the existing staff-session validation. Do not accept browser-supplied roles.
  const me=await fetch(url+"/functions/v1/staff-bookings",{method:"POST",headers:{authorization,apikey:Deno.env.get("SUPABASE_ANON_KEY")!,"Content-Type":"application/json"},body:JSON.stringify({action:"me"})});
  if(!me.ok)return reply({error:"Phiên đăng nhập không hợp lệ."},me.status);
  const account=await me.json();
  if(!account.ok||!account.profile?.active)return reply({error:"Tài khoản không hoạt động."},403);
  const {dates}=await req.json();
  if(!Array.isArray(dates)||!dates.length||dates.length>62||!dates.every(validDate))return reply({error:"Chọn tối đa 62 ngày hợp lệ."},400);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const result:Record<string,unknown>[]=[];
  const unique=[...new Set(dates)];
  for(let offset=0;;offset+=500){
   const {data,error}=await db.from("bookings")
    .select("id,order_id,guest_name,flight,service_date,service_time,service_type,status,taseco_closed,source_conflict,is_extra_booking,updated_at")
    .in("service_date",unique).eq("is_extra_booking",false)
    .or("taseco_closed.is.null,taseco_closed.eq.completed")
    .order("service_date").order("service_time").order("id").range(offset,offset+499);
   if(error)throw error;
   const page=data||[];result.push(...page);if(page.length<500)break;
   if(result.length>20000)return reply({error:"Khoảng ngày có quá nhiều booking, vui lòng chia nhỏ."},400);
  }
  return reply({ok:true,bookings:result,server_time:new Date().toISOString()});
 }catch{return reply({error:"Không tải được dữ liệu tăng ca, vui lòng thử lại."},502)}
});
