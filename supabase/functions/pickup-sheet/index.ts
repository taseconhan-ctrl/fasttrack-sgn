import { GoogleAuth } from "npm:google-auth-library@9.15.1";

const spreadsheet = "1eTcU6ydpv2KWLqW7tQTlEZ6_WyGPjfmTcWxJjsWwQJE";
const api = "https://sheets.googleapis.com/v4/spreadsheets/" + spreadsheet;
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
    const {date, rows, direction = "arrival"} = await req.json();
    if (!["arrival","departure","all"].includes(direction) || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Array.isArray(rows) || !rows.length || rows.length > 10000 ||
        !rows.every(row => Array.isArray(row?.values) && [9,10].includes(row.values.length) &&
          row.values.every((v: unknown) => typeof v === "string" && v.length <= 50000) &&
          (row.values.length===10||[row.bg, row.fg].every(c => typeof c === "string" && /^#[\da-f]{6}$/i.test(c))))) {
      return reply(400, "Dữ liệu xuất hoặc ngày đã chọn không hợp lệ.");
    }
    const prepared=rows.map((r:{values:string[],leg?:string,orderUrl?:string,wa?:string,zalo?:string,warning?:string,note?:string,contacts?:{kind:string,url:string}[]})=>{
      const v=r.values;
      const modern=v.length===10;
      const values=modern?[...v]:[...v.slice(0,5),v[6],v[5],v[7],v[8],''];
      const leg=modern?r.leg:(direction!=='all'?direction:/^(arrival|normal arv|đón)/i.test(values[5])?'arrival':/^(departure|normal dep|tiễn)/i.test(values[5])?'departure':'');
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
      const title=(leg==='departure'?'Tiễn ':'')+date.split('-').reverse().join('/');
      const sheetId=crypto.getRandomValues(new Uint32Array(1))[0]>>>1;
      const footer=['','','','','Tổng pax',total,'','','',''];
      const data=[{values:headersDS},...items,null,null,{values:footer}].map((row,i)=>{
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
              textFormat:{bold:!body,...(uri?{link:{uri}}:{})},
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
      if(!res.ok)throw Error('lookup failed');
      return (await res.json()).sheets.some((s:{properties:{title:string}})=>tabs.some(t=>s.properties.title===t.title));
    };
    const conflict=()=>reply(409,'Đã có tab trùng tên. Giữ nguyên dữ liệu cũ, chưa thêm tab nào.');
    if(await existing())return conflict();
    const requests=tabs.flatMap(t=>t.requests);
    const saved = await fetch(api + ":batchUpdate", {method: "POST", headers, body: JSON.stringify({requests})});
    if (!saved.ok) {
      if (saved.status === 400 && await existing()) return conflict();
      return reply(502, "Google Sheets chưa lưu được tab. Kiểm tra quyền chỉnh sửa của tài khoản Google.");
    }
    return reply(200, "Đã tạo tab " + title + " với " + rows.length + " booking.");
  } catch {
    return reply(502, "Không thể xác nhận kết quả xuất. Kiểm tra bảng Google Sheets trước khi thử lại.");
  }
});

