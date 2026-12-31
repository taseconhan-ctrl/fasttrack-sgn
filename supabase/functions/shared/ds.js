export const headers=['Agency','Ống/Bãi','ETA','Flight','Họ tên khách','Loại dịch vụ','Giờ','Order','NV phụ trách','Liên hệ'];
const greeting="Hello, I'm a Fast Track staff member at Tan Son Nhat International Airport.";
export function callLink(phone){
 return typeof phone==='string'&&/^[1-9]\d{7,14}$/.test(phone)?'https://wa.me/'+phone+'?text='+encodeURIComponent(greeting).replace(/'/g,'%27'):'';
}
// Only an explicit Zalo destination can be passed here. Never infer it from a phone.
export function zaloLink(number){
 if(typeof number!=='string'||!/^(?:0[35789]\d{8}|[1-9]\d{7,14})$/.test(number))return '';
 return 'https://zalo.me/'+number.replace(/^84(?=[35789]\d{8}$)/,'0');
}
const clean=v=>String(v??'').replace(/[\t\n\r]+/g,' ').trim();
const key=v=>clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toUpperCase();
export function fill(values,column){
 if(column===1&&key(values[1])==='PS')return 'E9D5FF';
 const a=key(values[0]);
 for(const [match,color] of [
  [/\bLINK\s*CARE\b/,'4A86E8'],[/\bTHRYVE\b/,'FF6D01'],[/\bPHUOC QUANG\b/,'FF0000'],
  [/^FOCUS\b.*\b(?:MS\.?\s*)?LAN\b/,'3D85C6'],[/^FOCUS\b.*\b(?:MS\.?\s*)?HUE\b/,'674EA7'],
  [/^FOCUS\b/,'BF9000'],[/\b(?:URBOX|TO QUA|TO HOA)\b/,'E69138'],[/\bSHINHAN\s*LIFE\b/,'BF9000']
 ])if(match.test(a))return color;
 return /\b(FULL|VIP|BUSINESS)\b|THUONG\s*GIA/.test(key(values[5]))?'6AA84F':'FFFFFF';
}
export function shortStaff(v){
 const name=clean(v).replace(/\s*\+?\d[\d\s.-]{7,}$/,'').replace(/^SGN\s*[-–:]?\s*|\s*[-–:]?\s*\bSGN$/gi,'').trim();
 if(/^(?:_|—|-|chưa phân công|chưa nhận|chưa nhận việc|chưa có nv|chưa có nhân viên)$/i.test(name))return '';
 const names={'TUAN KHANH':'Khanh','MINH KHOA':'Khoa','VAN DIEP':'Diệp','VIET QUANG':'Quang','DONG HUNG':'Hưng','NGOC DUONG':'Dương','LE NGOC DUONG':'Dương','LY NGOC DUNG':'Dương','NGOC NHAN':'Nhân','THANH HUNG':'Hùng','NHAT QUANG':'Nhật Quang','VU VAN BINH':'Bình','TRUNG AN':'An'};
 return names[key(name)]||name;
}
export function minutes(v){
 const m=clean(v).match(/^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/);
 return m?Number(m[1])*60+Number(m[2]):null;
}
export function pax(name){
 const m=clean(name).match(/\+\s*(\d{1,3})\s*\)?(?=$|[\s_.,;:|/-]+(?:q\.?\s*t\.?|quốc tịch|nationality))/iu);
 return m?1+Number(m[1]):1;
}
export function orderRows(rows){
 const groups=new Map();
 for(const row of rows){
  const v=row.values, f=key(v[3]).replace(/[\s-]/g,'');
  const id=/^(?:[A-Z]{3}|[A-Z][A-Z0-9]|\d[A-Z])\d{1,4}[A-Z]?$/.test(f)?[row.leg,/\bdomestic\b/i.test(v[5]),f].join('|'):row;
  if(!groups.has(id))groups.set(id,{time:Infinity,rows:[]});
  const g=groups.get(id);
  g.time=Math.min(g.time,minutes(v[2])??minutes(v[6])??Infinity);
  g.rows.push(row);
 }
 return [...groups.values()].sort((a,b)=>a.time-b.time).flatMap(g=>g.rows);
}
export function groups(rows,direction){
 return (direction==='all'?['arrival','departure']:[direction]).map(leg=>{
  const items=orderRows(rows.filter(r=>r.leg===leg));
  return {leg,items,total:items.reduce((n,r)=>n+pax(r.values[4]),0)};
 });
}
export function orderLink(path){
 if(typeof path!=='string')return '';
 const detail=/^\/staff\/booking\/(?:incoming\/)?(?:(?:detail|details|view|show)\/)?(?:[0-9]+|[a-f0-9]{6,}|[a-f0-9-]{36}|FT[A-Z0-9]+)\/?$/i;
 const query=/^\/staff\/booking\/(?:incoming|detail|details|view|show)\/?\?(?:booking_id|id)=\d+$/i;
 return detail.test(path)||query.test(path)?'https://fasttrack.tasecomedia.vn'+path:'';
}
