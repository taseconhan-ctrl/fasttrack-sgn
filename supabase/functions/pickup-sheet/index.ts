import { GoogleAuth } from "npm:google-auth-library@9.15.1";

const spreadsheet = "1eTcU6ydpv2KWLqW7tQTlEZ6_WyGPjfmTcWxJjsWwQJE";
const api = "https://sheets.googleapis.com/v4/spreadsheets/" + spreadsheet;
const columns = ["Agency", "Ống/Bãi", "ETA", "Flight", "Họ tên khách", "Loại dịch vụ", "Giờ", "Order", "NV phụ trách", "Liên hệ"];
function shortStaff(value: string) {
  const name=value.trim().replace(/^SGN\s*[-–:]\s*/i,"").replace(/\s*\+?\d[\d\s.-]{7,}$/,"").trim();
  const key=name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/[^a-z]/g,"");
  const map: Record<string,string>={tuankhanh:"Khanh",minhkhoa:"Khoa",vandiep:"Diệp",vietquang:"Quang",donghung:"Hưng",lengocduong:"Dương",ngocduong:"Dương",lyngocdung:"Dương",ngocnhan:"Nhân",thanhhung:"Hùng",thanhhang:"Hùng",nhatquang:"Nhật Quang",vuvanbinh:"Bình",trungan:"An",hungsgn:"Hùng",binhsgn:"Bình",khanh:"Khanh",khoa:"Khoa",diep:"Diệp",quang:"Quang",duong:"Dương",nhan:"Nhân",an:"An",binh:"Bình"};
  return map[key] || name;
}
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

// Restrict native hyperlinks to the existing operational services.
function safeSheetLink(value: unknown, kind: string): string | null {
  if (typeof value !== "string" || value.length > 24000 || /[\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const u=new URL(value);
    if(u.protocol!=="https:"||u.port||u.username||u.password||u.hash)return null;
    if(kind==="order"&&u.hostname==="fasttrack.tasecomedia.vn"&&
       /^\/staff\/booking\/[a-z0-9/_.?=-]+$/i.test(u.pathname+u.search)&&!value.includes(".."))return u.href;
    if(kind==="wa"&&u.hostname==="wa.me"&&/^\/[1-9]\d{7,14}$/.test(u.pathname)&&u.searchParams.get("text")&&
       [...u.searchParams.keys()].every(k=>k==="text"))return u.href;
    if(kind==="mail"&&u.hostname==="mail.google.com"&&u.pathname==="/mail/"&&u.searchParams.get("view")==="cm"&&
       /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.searchParams.get("to")||"")&&
       u.searchParams.get("su")&&u.searchParams.get("body")&&
       [...u.searchParams.keys()].every(k=>["view","fs","to","su","body"].includes(k)))return u.href;
    if(kind==="zalo"&&u.hostname==="zalo.me"&&/^\/\d{8,15}$/.test(u.pathname)&&!u.search)return u.href;
  } catch {}
  return null;
}
function sheetContactCell(row: {contacts?:unknown;zaloNote?:unknown}) {
  const labels: Record<string,string>={wa:"WhatsApp",mail:"Gmail",zalo:"Zalo"};
  const seen=new Set<string>();
  let text="";
  const runs: {startIndex:number;format:Record<string,unknown>}[]=[];
  if(Array.isArray(row.contacts))for(const c of row.contacts.slice(0,3)){
    if(!c||!Object.hasOwn(labels,c.kind)||seen.has(c.kind))continue;
    const uri=safeSheetLink(c.url,c.kind);
    if(!uri)continue;
    seen.add(c.kind);
    if(text){runs.push({startIndex:text.length,format:{}});text+=" · ";}
    runs.push({startIndex:text.length,format:{link:{uri}}});
    text+=(c.sent===true?"✓ ":"")+labels[c.kind];
  }
  const note=seen.has("zalo")&&typeof row.zaloNote==="string"&&row.zaloNote.trim()
    ?"Zalo: sao chép lời chào dưới đây và dán vào chat.\n\n"+row.zaloNote.slice(0,12000):"";
  return {text:text||"—",runs,note};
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
        !rows.every(row => Array.isArray(row?.values) && row.values.length === 9 &&
          row.values.every((v: unknown) => typeof v === "string" && v.length <= 50000) &&
          [row.bg, row.fg].every(c => typeof c === "string" && /^#[\da-f]{6}$/i.test(c)))) {
      return reply(400, "Dữ liệu xuất hoặc ngày đã chọn không hợp lệ.");
    }
    const secret = Deno.env.get("GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON");
    if (!secret) return reply(503, "Chưa cấu hình tài khoản Google cho chức năng xuất Sheet.");
    const auth = new GoogleAuth({credentials: JSON.parse(secret), scopes: ["https://www.googleapis.com/auth/spreadsheets"]});
    const headers = {Authorization: "Bearer " + await auth.getAccessToken(), "Content-Type": "application/json"};
    const title = (direction === "departure" ? "Tiễn " : direction === "all" ? "Tất cả " : "") + date.split("-").reverse().join("/");
    const existing = async () => {
      const res = await fetch(api + "?fields=sheets.properties(title)", {headers});
      if (!res.ok) throw new Error("lookup failed");
      return (await res.json()).sheets.some((s: {properties: {title: string}}) => s.properties.title === title);
    };
    const conflict = () => reply(409, "Tab " + title + " đã tồn tại. Dữ liệu cũ được giữ nguyên.");
    if (await existing()) return conflict();
    const sheetId = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
    // Agency colors sampled from the 26/12/2026 operational Sheet.
    // Determine the fill from the actual exported values, never the browser's theme.
    function colorKey(value: string) {
      return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d")
        .toUpperCase().trim().replace(/\s+/g," ");
    }
    function sheetFill(row: {values:string[]}) {
      const agency=colorKey(row.values[0]), service=colorKey(row.values[5]);
      if (/^FOCUS\b.*\b(?:MS\.?\s*)?LAN\b/.test(agency)) return "#3d85c6";
      if (/^FOCUS\b.*\b(?:MS\.?\s*)?HUE\b/.test(agency)) return "#674ea7";
      if (/^FOCUS\b/.test(agency)) return "#a64d79";
      if (/\bLINK\s*CARE\b/.test(agency)) return "#4a86e8";
      if (/\b(?:URBOX|TO QUA|TO HOA)\b/.test(agency)) return "#e69138";
      if (/\bSHINHAN\s*LIFE\b/.test(agency)) return "#bf9000";
      if (/\b(?:FULL|VIP|BUSINESS)\b|THUONG\s*GIA/.test(service)) return "#6aa84f";
      return null;
    }
    const data = [{values: columns, bg: "#ffffff", warning: ""}, ...rows.map(r=>({
      ...r, values:[...r.values.slice(0,5),r.values[6],r.values[5],r.values[7],shortStaff(r.values[8]),sheetContactCell(r).text],
      warning: typeof r.warning === "string" ? r.warning.slice(0,500) : ""
    }))].map((row, i) => {
      const orderUrl=i>0?safeSheetLink(row.orderUrl,"order"):null;
      const contact=i>0?sheetContactCell(row):null;
      return {values: row.values.map((text: string, j: number) => ({
        userEnteredValue: {stringValue: text},
        ...(i > 0 && row.warning && (j === 3 || j === 6) ? {note: row.warning} : {}),
        ...(j===9&&contact?.note?{note:contact.note}:{}),
        ...(j===9&&contact?.runs.length?{textFormatRuns:contact.runs}:{}),
        userEnteredFormat: {
          backgroundColorStyle: i > 0 && sheetFill(row) ? {rgbColor:color(sheetFill(row)!)} : {themeColor:"BACKGROUND"},
          textFormat: {bold: i === 0,...(j===7&&orderUrl&&text?{link:{uri:orderUrl}}:{})},
          wrapStrategy: "CLIP", verticalAlignment: "MIDDLE"
        },
      }))};
    });
    const requests = [
      {addSheet: {properties: {sheetId, title, gridProperties: {rowCount: Math.max(1000, data.length), columnCount: columns.length, frozenRowCount: 1}}}},
      {updateCells: {start: {sheetId, rowIndex: 0, columnIndex: 0}, rows: data, fields: "userEnteredValue,userEnteredFormat,note,textFormatRuns"}},
      ...[85,80,53,75,258,85,65,85,112,230].map((pixelSize,i)=>({updateDimensionProperties:{range:{sheetId,dimension:"COLUMNS",startIndex:i,endIndex:i+1},properties:{pixelSize},fields:"pixelSize"}})),
      {updateDimensionProperties:{range:{sheetId,dimension:"ROWS",startIndex:0,endIndex:data.length},properties:{pixelSize:21},fields:"pixelSize"}},
    ];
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

