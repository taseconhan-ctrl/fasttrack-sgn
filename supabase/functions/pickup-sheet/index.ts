import { GoogleAuth } from "npm:google-auth-library@9.15.1";

const spreadsheet = "1eTcU6ydpv2KWLqW7tQTlEZ6_WyGPjfmTcWxJjsWwQJE";
const api = "https://sheets.googleapis.com/v4/spreadsheets/" + spreadsheet;
const columns = ["Agency", "Ống/Bãi", "ETA", "Flight", "Họ tên khách", "Giờ", "Loại dịch vụ", "Order", "NV phụ trách"];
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
    const {date, rows} = await req.json();
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Array.isArray(rows) || !rows.length || rows.length > 10000 ||
        !rows.every(row => Array.isArray(row?.values) && row.values.length === columns.length &&
          row.values.every((v: unknown) => typeof v === "string" && v.length <= 50000) &&
          [row.bg, row.fg].every(c => typeof c === "string" && /^#[\da-f]{6}$/i.test(c)))) {
      return reply(400, "Dữ liệu xuất hoặc ngày đã chọn không hợp lệ.");
    }
    const secret = Deno.env.get("GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON");
    if (!secret) return reply(503, "Chưa cấu hình tài khoản Google cho chức năng xuất Sheet.");
    const auth = new GoogleAuth({credentials: JSON.parse(secret), scopes: ["https://www.googleapis.com/auth/spreadsheets"]});
    const headers = {Authorization: "Bearer " + await auth.getAccessToken(), "Content-Type": "application/json"};
    const title = date.split("-").reverse().join("/");
    const existing = async () => {
      const res = await fetch(api + "?fields=sheets.properties(title)", {headers});
      if (!res.ok) throw new Error("lookup failed");
      return (await res.json()).sheets.some((s: {properties: {title: string}}) => s.properties.title === title);
    };
    const conflict = () => reply(409, "Tab " + title + " đã tồn tại. Dữ liệu cũ được giữ nguyên.");
    if (await existing()) return conflict();
    const sheetId = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
    const data = [{values: columns, bg: "#ffffff", fg: "#111111"}, ...rows].map((row, i) => ({
      values: row.values.map((text: string) => ({
        userEnteredValue: {stringValue: text}, userEnteredFormat: {backgroundColor: color(row.bg),
          textFormat: {foregroundColor: color(row.fg), bold: i === 0}, wrapStrategy: "WRAP"},
      })),
    }));
    const requests = [
      {addSheet: {properties: {sheetId, title, gridProperties: {rowCount: Math.max(1000, data.length), columnCount: columns.length, frozenRowCount: 1}}}},
      {updateCells: {start: {sheetId, rowIndex: 0, columnIndex: 0}, rows: data, fields: "userEnteredValue,userEnteredFormat"}},
      {autoResizeDimensions: {dimensions: {sheetId, dimension: "COLUMNS", startIndex: 0, endIndex: columns.length}}},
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
