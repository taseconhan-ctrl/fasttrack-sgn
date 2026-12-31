import {headers,groups,callLink,zaloLink,orderLink,fill,minutes,shortStaff} from '../../supabase/functions/shared/ds.js';
const clean=v=>String(v??'').trim().replace(/[\t\r\n]+/g,' ');
const clock=v=>minutes(v)==null?'':clean(v).split(':').slice(0,2).map(n=>n.padStart(2,'0')).join(':');
async function contacts(list,request){
 const ids=[...new Set(list.map(b=>String(b.id)).filter(id=>/^[a-f0-9-]{36}$/i.test(id)))];
 const records=new Map(),pending=[];
 for(let i=0;i<ids.length;i+=200){
  const batch=ids.slice(i,i+200);
  for(const c of await request({action:'index',ids:batch})){
   if(!batch.includes(c.id))continue;
   records.set(c.id,{...c,phone:'',zalo:''});
   if(c.phone||c.zalo)pending.push(c.id);
  }
 }
 let failed=0;
 await Promise.all(Array.from({length:Math.min(6,pending.length)},async()=>{
  while(pending.length){
   const id=pending.pop();
   try{
    const items=await request({action:'lookup',id});
    if(items.length!==1||items[0].id!==id)throw Error();
    records.set(id,items[0]);
   }catch{failed++}
  }
 }));
 if(failed&&!confirm('Chưa tải được '+failed+' liên hệ. Xuất với các ô đó để trống?'))return null;
 return records;
}
export async function prepare(list,date,request){
 if(!date||list.some(b=>b.service_date!==date))throw Error('Chọn đúng một ngày để xuất DS chung.');
 if(!list.length)throw Error('Không có đơn theo bộ lọc.');
 const seen=new Map(),legs=new Map(),unique=[];
 for(const b of list){
  const signature=JSON.stringify([b.agency,b.parking_gate,b.estimated_arrival_time,b.flight,b.guest_name,b.service_type,b.service_time,b.order_id,b.responsible_staff,b.source_conflict,b.export_note]);
  if(b.id&&seen.has(b.id)){
   if(seen.get(b.id)!==signature)throw Error('Cùng ID có dữ liệu khác nhau. Tải lại danh sách.');
   continue;
  }
  seen.set(b.id,signature);
  // Collapse only identical legs. Never use a shared PNR, name or flight alone.
  if(/^[a-z0-9]{6}$/i.test(b.order_id)&&b.flight){
   const key=JSON.stringify([date,b.order_id.toUpperCase(),b.flight,b.service_type]);
   const other=legs.get(key);
   if(other){
    if(other.signature!==signature)throw Error('Trùng mã cùng chặng nhưng dữ liệu khác nhau. Kiểm tra trước khi xuất.');
    other.item.source_conflict=true;
    other.item.warning='Trùng mã cùng chặng, khác ID. Chưa gắn liên kết.';
    continue;
   }
   const item={...b};legs.set(key,{signature,item});unique.push(item);
  }else unique.push(b);
 }
 let records;
 try{records=await contacts(unique,request)}
 catch{if(!confirm('Chưa tải được liên kết. Xuất file không có liên kết?'))return;records=new Map()}
 if(!records)return;
 return unique.map(b=>{
  const c=records.get(String(b.id));
  const match=c&&!b.source_conflict&&c.id===String(b.id)&&/^[a-z0-9]{6}$/i.test(b.order_id)&&c.order===b.order_id&&c.date===date&&b.flight&&c.flight===b.flight&&b.guest_name&&c.guest===b.guest_name&&c.type===b.service_type;
  const eligible=match&&c.verified!==false&&!c.ambiguous&&!/^Arrival Domestic/i.test(b.service_type);
  const wa=eligible&&c.phone_verified!==false&&c.wa_verified!==false?callLink(c.phone):'';
  const zalo=eligible&&!wa&&c.zalo_verified!==false?zaloLink(c.zalo):'';
  const service=({'Arrival':'Normal Arv','Departure Kci':'Normal Dep','Departure Cao cấp':'Tiễn cao cấp'})[b.service_type]||b.service_type;
  const values=[b.agency,b.parking_gate,clock(b.estimated_arrival_time),b.flight,clean(b.guest_name).replace(/\s*\(?\+\s*(\d{1,3})\)?$/,' +$1'),service,clock(b.service_time),b.order_id,shortStaff(b.responsible_staff),wa?'Gọi':zalo?'Zalo':''].map(clean);
  return {leg:/^Arrival\b/i.test(b.service_type)?'arrival':'departure',values,wa,zalo,orderUrl:match?orderLink(c.path):'',warning:b.warning||'',note:clean(b.export_note).slice(0,2000)};
 });
}
export async function download(rows,date,direction='all'){
 if(!window.ExcelJS)await new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='qfb/exceljs.min.js';script.onload=resolve;script.onerror=()=>reject(Error('Không tải được ExcelJS'));document.head.append(script);
 });
 const book=new window.ExcelJS.Workbook();
 for(const {leg,items,total} of groups(rows,direction)){
  const sheet=book.addWorksheet(leg==='arrival'?'Đón':'Tiễn',{views:[{state:'frozen',ySplit:1}]});
  sheet.columns=[22,12,10,14,38,24,10,14,20,14].map(width=>({width}));
  const write=(values,row)=>{
   const line=sheet.addRow(values);line.height=22;
   values.forEach((value,i)=>{
    const cell=line.getCell(i+1),link=i===7?row?.orderUrl:i===9?(row?.wa||row?.zalo):'';
    cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF'+(row?fill(values,i):'FFFFFF')}};
    cell.font={name:'Arial',size:11,bold:!row,underline:!!link,color:{argb:'FF151515'}};
    cell.alignment={vertical:'middle'};
    if(link)cell.value={text:value,hyperlink:link};
    if(row&&i===7)cell.numFmt='@';
    if(row&&(i===2||i===6)&&minutes(value)!=null){cell.value=minutes(value)/1440;cell.numFmt='hh:mm'}
    if((i===3||i===6)&&row?.warning)cell.note=row.warning;
    if(i===4&&row?.note)cell.note=row.note;
   });
  };
  write(headers);
  for(const row of items)write(row.values,row);
  sheet.addRow([]);sheet.addRow([]);
  write(['','','','','Tổng pax',total,'','','','']);
 }
 const blob=new Blob([await book.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 const url=window.URL.createObjectURL(blob),a=document.createElement('a');
 a.download='DS-chung-'+date+'.xlsx';a.href=url;document.body.append(a);a.click();a.remove();
 setTimeout(()=>window.URL.revokeObjectURL(url),30000);
}
