export const SHIFTS={A0:[300,780],A:[420,900],A1:[540,1020],HC:[660,1140],B0:[780,1260],B:[900,1380],C:[1380,1860]};
export const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').trim().toLowerCase().replace(/\s+/g,' ');
export function dayValue(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const n=Date.parse(s+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?n/60000:null}
export function dayText(n){return new Date(Math.floor(n/1440)*86400000).toISOString().slice(0,10)}
export function timeValue(v){
 if(v instanceof Date)return v.getUTCHours()*60+v.getUTCMinutes();
 if(typeof v==='number'&&Number.isFinite(v)&&(v>=0&&v<1||v>=20000&&v<100000))return Math.round((v%1)*1440)%1440;
 const s=String(v??'').trim(),m=s.match(/^(\d{1,2})[:hH](\d{2})(?::\d{2})?$/);
 if(m&&+m[1]<24&&+m[2]<60)return +m[1]*60+ +m[2];
 return null;
}
export function dateValue(v,date1904=false){
 if(v instanceof Date&&!isNaN(v))return v.toISOString().slice(0,10);
 if(typeof v==='number'&&v>20000&&v<100000){return new Date(Date.UTC(date1904?1904:1899,date1904?0:11,date1904?1:30)+Math.floor(v)*86400000).toISOString().slice(0,10)}
 const s=String(v??'').trim();if(dayValue(s)!==null)return s;
 const m=s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
 if(m){const d=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');if(dayValue(d)!==null)return d}
 return '';
}
export const clock=v=>String(Math.floor(((v%1440)+1440)%1440/60)).padStart(2,'0')+':'+String(((v%60)+60)%60).padStart(2,'0');
export function manualInterval(date,start,end){
 const base=dayValue(date),a=timeValue(start),b=timeValue(end);
 if(base===null||a===null||b===null||a===b)throw Error('Ngày hoặc giờ không hợp lệ; giờ bắt đầu và kết thúc phải khác nhau.');
 return {start:base+a,end:base+b+(b<a?1440:0)};
}
function closestMinute(t,target){return [t-1440,t,t+1440,t+2880].sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0]}
export function attendanceIntervals(date,shift,inTime,outTime){
 const base=dayValue(date),s=SHIFTS[String(shift??'').trim().toUpperCase()],a=timeValue(inTime),b=timeValue(outTime);
 if(base===null||a===null||b===null||!s)throw Error('Thiếu ngày, ca hợp lệ hoặc giờ vào/ra.');
 const start=closestMinute(a,s[0]),end=closestMinute(b,s[1]);
 if(end<=start||end-start>1440||end<=s[0]||start>=s[1])throw Error('Giờ vào/ra không khớp với ca; cần đối chiếu thủ công.');
 const intervals=[];
 if(start<s[0])intervals.push({start:base+start,end:base+s[0]});
 if(end>s[1])intervals.push({start:base+s[1],end:base+end});
 return intervals;
}
export function mergeIntervals(intervals){
 const out=[];
 for(const x of intervals.slice().sort((a,b)=>a.start-b.start||a.end-b.end)){
  const p=out.at(-1);
  if(p&&x.start<=p.end)p.end=Math.max(p.end,x.end);else out.push({...x});
 }
 return out;
}
export function dayGroups(entries){
 // One form per overtime start-date; merge overlaps before totaling.
 const by=new Map();
 for(const r of mergeIntervals(entries)){
  const date=dayText(r.start);
  if(!by.has(date))by.set(date,[]);
  by.get(date).push(r);
 }
 return [...by].map(([date,ranges])=>({date,ranges,minutes:ranges.reduce((n,r)=>n+r.end-r.start,0)})).sort((a,b)=>a.date.localeCompare(b.date));
}
export function datesFor(groups){
 const set=new Set();
 for(const g of groups)for(const r of g.ranges)for(let x=Math.floor(r.start/1440)*1440;x<r.end;x+=1440)set.add(dayText(x));
 return [...set].sort();
}
export function rangeLabel(r){const d=Math.floor(r.end/1440)-Math.floor(r.start/1440);return clock(r.start)+' – '+clock(r.end)+(d?' (+'+d+' ngày)':'')}
export function selectBookings(bookings,group){
 const found=new Map();
 for(const b of bookings){
  if(b.taseco_closed==='cancelled'||b.is_extra_booking||/huy|cancel/.test(normalize(b.status)))continue;
  const base=dayValue(String(b.service_date||'')),tm=timeValue(b.service_time);
  if(base===null||tm===null||!group.ranges.some(r=>base+tm>=r.start&&base+tm<r.end))continue;
  const key=b.order_id?JSON.stringify([b.service_date,b.order_id,b.service_type]):String(b.id);
  const old=found.get(key);
  if(!old||(!b.source_conflict&&old.source_conflict)||Boolean(b.source_conflict)===Boolean(old.source_conflict)&&String(b.updated_at)>String(old.updated_at))found.set(key,b);
 }
 return [...found.values()].sort((a,b)=>String(a.service_date).localeCompare(String(b.service_date))||String(a.service_time).localeCompare(String(b.service_time))||String(a.order_id).localeCompare(String(b.order_id)));
}
export function parseCSV(text){
 const raw=text.replace(/^\ufeff/,'');const first=raw.split(/\r?\n/)[0],delimiter=first.includes('\t')?'\t':first.includes(';')?';':',';
 let cell='',row=[],rows=[],quoted=false;for(let i=0;i<raw.length;i++){
  const c=raw[i];
  if(c==='"'){if(quoted&&raw[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
  else if(!quoted&&c===delimiter){row.push(cell);cell=''}
  else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&raw[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell=''}
  else cell+=c;
 }
 if(quoted)throw Error('CSV có dấu ngoặc kép chưa đóng.');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows;
}
