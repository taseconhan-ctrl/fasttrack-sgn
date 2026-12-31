import { GoogleAuth } from "npm:google-auth-library@9.15.1";

const destinations = {
  common: "1eTcU6ydpv2KWLqW7tQTlEZ6_WyGPjfmTcWxJjsWwQJE",
  demo: "11BLWZrOmOV2T2A8Dc_st4Qxjo_F0geyO6dCMRp0LT8M"
} as const;
import {headers as headersDS,groups,fill,minutes,callLink,zaloLink,orderLink,shortStaff} from "../shared/ds.js";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, message: string) => Response.json({message}, {status, headers: cors});
function color(value: string) {
  const [red, green, blue] = value.slice(1).match(/../g)!.map(x => parseInt(x, 16) / 255);
  return {red, green, blue};
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, {headers: cors});
  if (req.method !== "POST") return reply(405, "Chỉ hỗ trợ POST.");
  const authorization = req.headers.get("Authorization");
  if (!authorization) return reply(401, "Vui lòng đăng nhập lại.");
  try {
    const me = await fetch(Deno.env.get("SUPABASE_URL") + "/functions/v1/staff-bookings", {
      method: "POST", headers: {authorization, apikey: Deno.env.get("SUPABASE_ANON_KEY")!, "Content-Type": "application/json"},
      body: JSON.stringify({action: "me"}),
    });
    if (!me.ok) return reply(me.status, "Không thể xác nhận tài khoản nhân viên.");
    const input=await req.json();
    if(!input||Object.keys(input).some(k=>!["date","sheetRows","direction","destination"].includes(k)))
      return reply(400,"Tải lại trang và chọn đích xuất. Không nhận ID bảng tính.");
    const {date,sheetRows:rows,direction,destination}=input;
    if(destination!=="common"&&destination!=="demo")return reply(400,"Chọn DS chung hoặc DS Tiễn (Demo).");
    const common=destination==="common";
    if(common&&direction!=="arrival")return reply(400,"DS chung chỉ nhận đơn Đón.");
    const api="https://sheets.googleapis.com/v4/spreadsheets/"+(common?destinations.common:destinations.demo);
    const columns=common?headersDS:headersDS.map((v,i)=>i===4?"Họ và tên":i===6?"Giờ booking":i===8?"NV thực hiện":v);
    if (!["arrival","departure","all"].includes(direction) || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!Array.isArray(rows) || !rows.length || rows.length > 10000 ||
        !rows.every((row:{values:string[]}) => Array.isArray(row?.values) && row.values.length===10 &&
          row.values.every((v: unknown) => typeof v === "string" && v.length <= 50000))) {
      return reply(400, "Dữ liệu xuất hoặc ngày đã chọn không hợp lệ.");
    }
    const prepared=rows.map((r:{values:string[],leg?:string,orderUrl?:string,wa?:string,zalo?:string,warning?:string,note?:string,contacts?:{kind:string,url:string}[]})=>{
      const v=r.values;
      const values=[...v];
      const service=values[5].trim();
      const type=/^(arrival|normal arv|đón)(?:\s|$)/i.test(service)?'arrival':/^(departure|normal dep|tiễn)(?:\s|$)/i.test(service)?'departure':'';
      const leg=r.leg===type?type:'';
      const raw=r.wa||r.contacts?.find?.(c=>c.kind==='wa')?.url||'';
      const phone=typeof raw==='string'?raw.match(/^https:\/\/wa\.me\/([1-9]\d{7,14})(?:\?|$)/)?.[1]:'';
      const wa=callLink(phone);
      const rawZalo=r.zalo||r.contacts?.find?.(c=>c.kind==='zalo')?.url||'';
      const zalo=!wa&&typeof rawZalo==='string'?zaloLink(rawZalo.match(/^https:\/\/zalo\.me\/(\d+)$/)?.[1]):'';
      const orderUrl=typeof r.orderUrl==='string'&&r.orderUrl.startsWith('https://fasttrack.tasecomedia.vn/')?orderLink(r.orderUrl.slice('https://fasttrack.tasecomedia.vn'.length)):'';
      values[8]=shortStaff(values[8]);values[9]=wa?'Gọi':zalo?'Zalo':'';
      return {values,leg,wa,zalo,orderUrl,warning:typeof r.warning==='string'?r.warning.slice(0,500):'',note:typeof r.note==='string'?r.note.slice(0,2000):''};
    });
    if(prepared.some((r:{leg:string})=>!['arrival','departure'].includes(r.leg)||direction!=='all'&&r.leg!==direction))return reply(400,'Kiểm tra chiều dịch vụ.');
    const secret = Deno.env.get("GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON");
    if (!secret) return reply(503, "Chưa cấu hình tài khoản Google cho chức năng xuất Sheet.");
    const auth = new GoogleAuth({credentials: JSON.parse(secret), scopes: ["https://www.googleapis.com/auth/spreadsheets"]});
    const headers = {Authorization: "Bearer " + await auth.getAccessToken(), "Content-Type": "application/json"};
    const tabs = groups(prepared,direction).map(({leg,items,total})=>{
      const title=(common?'':leg==='departure'?'Tiễn ':'Đón ')+date.split('-').reverse().join('/');
      const sheetId=crypto.getRandomValues(new Uint32Array(1))[0]>>>1;
      // Normalize only the displayed label, after grouping by the original leg.
      if(common)for(const item of items){
        const service=item.values[5].trim();
        const full=/\b(full|vip|business)\b|thương\s*gia/i.test(service);
        item.values[5]=full?'Arrival FULL':'Arrival';
        if(!/^(normal arv|arrival|arrival full)$/i.test(service)){
          item.note=[item.note,'Dịch vụ nguồn: '+service].filter(Boolean).join('\n');
        }
      }
      const footer=['','','','','Tổng pax',total,'','','',''];
      const data=[{values:columns},...items,null,null,{values:footer}].map((row,i)=>{
        if(!row)return {values:[]};
        const body=i>0&&i<=items.length;
        return {values:row.values.map((value:string|number,j:number)=>{
          const time=body&&(j===2||j===6)?minutes(value):null;
          const uri=body?(j===7?row.orderUrl:j===9?(row.wa||row.zalo):''):'';
          const note=body?((j===3||j===6)?row.warning:j===4?row.note:''):'';
          return {
            userEnteredValue:time!==null?{numberValue:time/1440}:typeof value==='number'?{numberValue:value}:{stringValue:value},
            ...(note?{note}:{}),
            userEnteredFormat:{
              backgroundColorStyle:{rgbColor:color('#'+(body?fill(row.values,j):'FFFFFF'))},
              ...(common?{horizontalAlignment:'LEFT'}:{}),
              textFormat:{bold:!body,...(common?{fontFamily:'Arial',fontSize:10}:{}),...(uri?{link:{uri}}:{})},
              ...(time!==null?{numberFormat:{type:'TIME',pattern:'hh:mm'}}:j===7?{numberFormat:{type:'TEXT',pattern:'@'}}:{}),
              wrapStrategy:'CLIP',verticalAlignment:'MIDDLE'
            }
          };
        })};
      });
      return {title,requests:[
        {addSheet:{properties:{sheetId,title,gridProperties:{rowCount:Math.max(1000,data.length),columnCount:10,frozenRowCount:1}}}},
        {updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},rows:data,fields:'userEnteredValue,userEnteredFormat,note'}},
        ...[128,80,68,85,265,160,68,88,114,90].map((pixelSize,i)=>({updateDimensionProperties:{range:{sheetId,dimension:'COLUMNS',startIndex:i,endIndex:i+1},properties:{pixelSize},fields:'pixelSize'}})),
        {updateDimensionProperties:{range:{sheetId,dimension:'ROWS',startIndex:0,endIndex:data.length},properties:{pixelSize:22},fields:'pixelSize'}}
      ]};
    });
    const title=tabs.map(t=>t.title).join(', ');
    const existing=async()=>{
      const res=await fetch(api+'?fields=sheets.properties(title)',{headers});
      if([401,403,404].includes(res.status))throw Error("sheet-access");
      if(!res.ok)throw Error("lookup failed");
      return (await res.json()).sheets.some((s:{properties:{title:string}})=>tabs.some(t=>s.properties.title===t.title));
    };
    const conflict=()=>reply(409,'Đã có tab trùng tên. Giữ nguyên dữ liệu cũ, chưa thêm tab nào.');
    if(await existing())return conflict();
    const requests=tabs.flatMap(t=>t.requests);
    const saved = await fetch(api + ":batchUpdate", {method: "POST", headers, body: JSON.stringify({requests})});
    if (!saved.ok) {
      if([401,403,404].includes(saved.status))return reply(403,"Tài khoản dịch vụ không thể ghi vào bảng đã chọn.");
      if (saved.status === 400 && await existing()) return conflict();
      return reply(502, "Google Sheets chưa lưu được tab. Kiểm tra quyền chỉnh sửa của tài khoản Google.");
    }
    return reply(200, "Đã tạo tab " + title + " với " + rows.length + " booking.");
  } catch (error) {
    if(error instanceof Error&&error.message==="sheet-access")return reply(403,"Không thể truy cập bảng đã chọn. Kiểm tra quyền tài khoản dịch vụ.");
    return reply(502, "Không thể xác nhận kết quả xuất. Kiểm tra bảng Google Sheets trước khi thử lại.");
  }
});

