import {SHIFTS,normalize,dayValue,dayText,timeValue,dateValue,clock,manualInterval,attendanceIntervals,dayGroups,datesFor,rangeLabel,selectBookings,parseCSV} from './overtime-core.js';
import {readXlsx} from './overtime-xlsx.js';
import {createWord,zipFiles} from './overtime-word.js';
const $=id=>document.getElementById(id),sessionKey='fasttrack_staff_pin_session_v1',base='https://xyhvgttywjleirsiabve.supabase.co/functions/v1/',key='sb_publishable_mM4JKOVatzvH8dfNHA92lw_s1Z-OMrP';
let session,profile,intervals=[],results=[],revision=0,loading=false,workbook=null,importRows=[],mappings={},loadSerial=0;
const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const dateDisplay=d=>d.split('-').reverse().join('/');
const hms=n=>Math.floor(n/60)+'h '+String(n%60).padStart(2,'0')+'p';
const elem=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const append=(parent,...children)=>{parent.append(...children);return parent};
function btn(text,action,cls=''){const b=elem('button',text,cls);b.type='button';b.addEventListener('click',action);return b}
function option(value,text){const o=elem('option',text);o.value=value;return o}
function status(text,kind=''){$('status').textContent=text;$('status').className='status '+kind}
function importStatus(text){$('importStatus').textContent=text}
function locked(){return loading}
async function call(fn,data){
 const response=await fetch(base+fn,{method:'POST',headers:{'Content-Type':'application/json',apikey:key,Authorization:'Bearer '+session.token},body:JSON.stringify(data),cache:'no-store'});
 let result={};try{result=await response.json()}catch{}
 if(!response.ok||!result.ok)throw Error(result.error||'Không kết nối được hệ thống.');
 return result;
}
function invalidate(){revision++;results=[];$('results').hidden=true;$('exportAll').disabled=true;status('')}
function setIntervals(list){intervals=list;invalidate();renderIntervals()}
function renderIntervals(){
 const host=$('intervals');host.replaceChildren();
 if(!intervals.length){host.append(elem('p','Chưa có khoảng tăng ca.','muted'));return buttons()}
 const table=elem('table'),tr=elem('tr');['Ngày bắt đầu','Khoảng tăng ca','Số phút',''].forEach(x=>tr.append(elem('th',x)));table.append(append(elem('thead'),tr));
 const body=elem('tbody');
 intervals.forEach((r,i)=>{const row=elem('tr'),cell=elem('td');cell.append(btn('Xóa',()=>{if(!locked())setIntervals(intervals.filter((_,j)=>j!==i))},'danger'));row.append(elem('td',dateDisplay(dayText(r.start))),elem('td',rangeLabel(r)),elem('td',String(r.end-r.start)),cell);body.append(row)});
 table.append(body);host.append(append(elem('div',undefined,'scroll'),table));
 const g=dayGroups(intervals),eligible=g.filter(x=>x.minutes>30);
 host.append(elem('p',eligible.length+' ngày đủ điều kiện / '+g.length+' ngày đã nhập. '+g.filter(x=>x.minutes<=30).length+' ngày không quá 30 phút.','muted'));
 buttons()
}
function buttons(){$('loadBookings').disabled=locked()||!dayGroups(intervals).some(x=>x.minutes>30);$('clear').disabled=locked()||!intervals.length;$('add').disabled=locked();$('importConfirm').disabled=locked();}
function mode(manual){$('manualMode').hidden=!manual;$('importMode').hidden=manual;$('manualTab').setAttribute('aria-selected',String(manual));$('importTab').setAttribute('aria-selected',String(!manual))}
$('manualTab').onclick=()=>mode(true);$('importTab').onclick=()=>mode(false);
$('workDate').value=today();
$('add').onclick=()=>{try{if(locked())return;const row=manualInterval($('workDate').value,$('start').value,$('end').value);setIntervals([...intervals,row]);$('start').value='';$('end').value=''}catch(e){status(e.message,'bad')}};
$('clear').onclick=()=>{if(!locked()&&confirm('Xóa các khoảng tăng ca đang nhập?'))setIntervals([])};
function saveBytes(bytes,name,type){const url=URL.createObjectURL(new Blob([bytes],{type})),a=elem('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
$('sample').onclick=()=>{const d=today().split('-').reverse().join('/');saveBytes('\ufeffNgày,Ca,Giờ vào,Giờ ra,Họ và tên\r\n'+d+',A0,04:30,14:00,Nhân viên mẫu\r\n','Cham-cong-mau.csv','text/csv;charset=utf-8')};
const headerPatterns={
 date:/^(ngay|date|ngay lam viec|ngay cham cong|ngay cong)$/,
 shift:/^(ca|ca lam|ca lam viec|shift|ma ca)$/,
 start:/^(gio vao|vao|check in|checkin|in|gio vao thuc te|vao ca|gio check in|cham vao)$/,
 end:/^(gio ra|ra|check out|checkout|out|gio ra thuc te|ra ca|gio check out|cham ra)$/,
 otStart:/^(tu gio|bat dau|gio bat dau|tang ca tu|ot start|gio tang ca tu|gio vao)$/,
 otEnd:/^(den gio|ket thuc|gio ket thuc|tang ca den|ot end|gio tang ca den|gio ra)$/,
 staff:/^(ho va ten|ho ten|ten nhan vien|nhan vien|ten|staff|employee|full name|name)$/
};
function fieldSpecs(){return $('importKind').value==='attendance'?[['date','Ngày'],['shift','Ca làm việc (hoặc dùng Xếp lịch)'],['start','Giờ vào thực tế'],['end','Giờ ra thực tế'],['staff','Họ tên (nếu có)']]:[['date','Ngày'],['otStart','Tăng ca từ'],['otEnd','Tăng ca đến'],['staff','Họ tên (nếu có)']]}
function rowHeader(){return Math.max(0,Math.min(99,(Number($('headerRow').value)||1)-1))}
function updateMapping(){
 const hdr=importRows[rowHeader()]||[];const width=Math.min(250,Math.max(0,hdr.length,...importRows.slice(rowHeader()+1,rowHeader()+8).map(r=>r.length)));
 const host=$('mapFields');host.replaceChildren();mappings={};
 for(const [k,label] of fieldSpecs()){
  const auto=Array.from({length:width},(_,i)=>i).find(i=>headerPatterns[k]?.test(normalize(hdr[i])));
  const l=elem('label',label),s=elem('select');s.id='map-'+k;s.append(option('','— Chọn cột —'));for(let i=0;i<width;i++)s.append(option(String(i),(String(hdr[i]??'').trim()||'Cột '+(i+1))+' ('+(i+1)+')'));
  if(auto!==undefined)s.value=String(auto);mappings[k]=s;
  s.addEventListener('change',()=>{if(k==='staff')updateEmployees()});l.append(s);host.append(l);
 }
 updateEmployees();renderImportPreview()
}
const importData=()=>importRows.slice(rowHeader()+1).filter(row=>row.some(x=>x!==null&&x!==undefined&&String(x).trim()));
function mapped(row,k){const i=mappings[k]?.value;return i!==undefined&&i!==''?row[Number(i)]:undefined}
function updateEmployees(){
 const f=$('employeeFilter'),s=$('employee');s.replaceChildren();const selected=mappings.staff?.value;
 if(selected===undefined||selected===''){f.hidden=true;return}
 f.hidden=false;s.append(option('','— Chọn nhân viên —'));const list=[...new Map(importData().map(r=>String(mapped(r,'staff')??'').trim()).filter(Boolean).map(n=>[normalize(n),n])).values()];for(const name of list)s.append(option(name,name));
 const own=normalize($('staffName').value),account=normalize(profile?.full_name);
 const match=list.filter(n=>[own,account].includes(normalize(n)));if(match.length===1)s.value=match[0];else if(list.length===1)s.value=list[0];
}
function renderImportPreview(){const p=$('importPreview');p.replaceChildren();const sample=importRows.slice(rowHeader(),rowHeader()+5);if(!sample.length){p.append(elem('p','Không thấy dữ liệu ở dòng đã chọn.','muted'));return}
 const t=elem('table');sample.forEach((r,i)=>{const row=elem('tr');const width=Math.min(12,Math.max(...sample.map(x=>x.length)));for(let n=0;n<width;n++)row.append(elem(i?'td':'th',String(r[n]??'')));t.append(row)});p.append(append(elem('div',undefined,'scroll'),t))}
async function selectSheet(){
 const n=++loadSerial;
 try{const rows=await workbook.rows(Number($('worksheet').value));if(n!==loadSerial)return;importRows=rows;const first=importRows.findIndex(r=>r.some(x=>headerPatterns.date.test(normalize(x))));$('headerRow').value=String(first>=0&&first<100?first+1:1);updateMapping();importStatus('Đã đọc '+importRows.length+' dòng. Kiểm tra cột trước khi tính.')}
 catch(e){if(n!==loadSerial)return;importStatus(e.message)}
}
$('file').onchange=async()=>{
 const f=$('file').files[0];if(!f||locked())return;$('mapping').hidden=true;importRows=[];importStatus('Đang đọc file…');
 try{if(f.size>10*1024*1024)throw Error('File vượt 10 MB. Hãy chia nhỏ.');
  if(/\.xlsx$/i.test(f.name))workbook=await readXlsx(await f.arrayBuffer());
  else if(/\.(csv|tsv)$/i.test(f.name)){const rows=parseCSV(await f.text());if(rows.length>15000)throw Error('CSV vượt 15.000 dòng.');workbook={names:['Dữ liệu CSV'],date1904:false,rows:async()=>rows}}
  else throw Error('Chỉ hỗ trợ XLSX, CSV và TSV. Hãy lưu lại file .xls thành .xlsx.');
  if(!workbook.names.length)throw Error('Không tìm thấy trang tính.');
  $('worksheet').replaceChildren(...workbook.names.map((name,i)=>option(String(i),name)));$('mapping').hidden=false;await selectSheet()
 }catch(e){importStatus(e.message)}
};
$('worksheet').onchange=selectSheet;$('headerRow').onchange=updateMapping;$('importKind').onchange=updateMapping;
function localShift(date,name){
 try{const s=JSON.parse(localStorage.getItem('ftsgn_fresh_scheduler_v1')||'null');if(s?.month!==date.slice(0,7))return '';const match=s.employees.map((e,i)=>({n:normalize(e.name),i})).filter(e=>e.n===normalize(name)||normalize(name).endsWith(' '+e.n));return match.length===1?s.schedule?.[Number(date.slice(-2))]?.[match[0].i]||'':''}catch{return ''}
}
$('importConfirm').onclick=()=>{
 if(locked())return;
 const attendance=$('importKind').value==='attendance',required=attendance?['date','start','end']:['date','otStart','otEnd'];
 if(required.some(k=>!mappings[k]||mappings[k].value===''))return importStatus('Hãy chọn đủ cột ngày và giờ.');
 const used=Object.values(mappings).map(s=>s.value).filter(x=>x!=='');if(new Set(used).size!==used.length)return importStatus('Một cột không thể được gán cho nhiều trường.');
 const filter=!$('employeeFilter').hidden?$('employee').value:'';
 if(!$('employeeFilter').hidden&&!filter)return importStatus('Hãy chọn nhân viên trong file.');
 if(filter&&normalize(filter)!==normalize($('staffName').value)&&!normalize($('staffName').value).endsWith(' '+normalize(filter))){
  if(!confirm('Tên trong file: '+filter+' khác tên trên phiếu: '+$('staffName').value+'. Vẫn nhập các khoảng giờ của '+filter+'?'))return;
 }
 let next=[],issues=[],noExtra=0,read=0,skipped=0;
 importRows.slice(rowHeader()+1).forEach((row,i)=>{
  if(!row.some(x=>x!==null&&x!==undefined&&String(x).trim()))return;
  if(filter&&normalize(mapped(row,'staff'))!==normalize(filter)){skipped++;return}
  read++;
  try{
   const date=dateValue(mapped(row,'date'),workbook.date1904);if(!date)throw Error('Ngày không hợp lệ.');
   let ranges;
   if(attendance){
    const shift=String(mapped(row,'shift')??'').trim()||localShift(date,filter||$('staffName').value);
    if(/^(OFF|P)$/i.test(shift))throw Error('Ngày OFF/P cần nhập tăng ca thủ công.');
    ranges=attendanceIntervals(date,shift,mapped(row,'start'),mapped(row,'end'));
   }else ranges=[manualInterval(date,mapped(row,'otStart'),mapped(row,'otEnd'))];
   next.push(...ranges);if(!ranges.length)noExtra++;
  }catch(e){issues.push('Dòng '+(rowHeader()+i+2)+': '+e.message)}
 });
 if(next.length)setIntervals([...intervals,...next]);
 const info='Đọc '+read+' dòng; thêm '+next.length+' khoảng; '+noExtra+' dòng không tăng ca; '+issues.length+' dòng cần kiểm tra.'+(skipped?' Bỏ qua '+skipped+' dòng nhân viên khác.':'');
 importStatus(info+(issues.length?' '+issues.slice(0,5).join(' | ')+(issues.length>5?' …':''):''));
 if(!next.length&&issues.length)status('Không nhập được khoảng tăng ca. Hãy kiểm tra thông báo trong mục chấm công.','warn')
};
function validIdentity(){return $('staffName').value.trim()&&$('position').value.trim()}
function selected(g){return g.bookings.filter(b=>b.selected)}
function renderSummary(){
 const n=results.filter(g=>selected(g).length>0).length;const count=results.reduce((a,g)=>a+selected(g).length,0),minutes=results.reduce((a,g)=>a+g.minutes,0);
 $('summary').replaceChildren(...[[String(results.length),'Ngày tăng ca'],[hms(minutes),'Tổng thời gian'],[String(count),'Booking chọn']].map(([v,label])=>append(elem('div',undefined,'metric'),elem('strong',v),elem('small',label))));
 $('exportAll').disabled=!n||!validIdentity();
}
function updateDay(g){
 if(g.count)g.count.textContent=selected(g).length+' / '+g.bookings.length+' đơn';
 if(g.export)g.export.disabled=!validIdentity()||!selected(g).length;
 renderSummary();
}
function renderDays(){
 $('days').replaceChildren();
 for(const g of results){
  const card=elem('article',undefined,'day'),head=elem('div',undefined,'day-head');
  g.count=elem('span','',g.bookings.length?'tag':'tag warn');g.export=btn('Xuất Word',()=>exportGroups([g]),'subtle');
  head.append(elem('h3',dateDisplay(g.date)+' · '+hms(g.minutes)),g.count,g.export);card.append(head,elem('p',g.ranges.map(rangeLabel).join(' • '),'muted'));
  if(!g.bookings.length)card.append(elem('p','Không tìm thấy booking trong dữ liệu đồng bộ của khung giờ này. Kiểm tra ngày/giờ trước khi làm phiếu.','info'));
  else{
   const actions=elem('div',undefined,'actions');actions.append(btn('Chọn tất cả',()=>{g.bookings.forEach(b=>{b.selected=!b.source_conflict;b.check.checked=b.selected});updateDay(g)}),btn('Bỏ chọn tất cả',()=>{g.bookings.forEach(b=>{b.selected=false;b.check.checked=false});updateDay(g)}));card.append(actions);
   const t=elem('table'),row=elem('tr');['Chọn','Giờ / chuyến bay','Họ tên khách','Mã đơn'].forEach(x=>row.append(elem('th',x)));t.append(append(elem('thead'),row));const body=elem('tbody');
   for(const b of g.bookings){
    const row=elem('tr'),cell=elem('td'),check=elem('input');check.type='checkbox';check.checked=b.selected;check.setAttribute('aria-label','Chọn booking '+b.order_id);b.check=check;check.onchange=()=>{b.selected=check.checked;updateDay(g)};cell.append(check);
    const flight=elem('td');flight.append(elem('strong',String(b.service_time||'').slice(0,5)+' · '+String(b.flight||'—')),elem('div',dateDisplay(b.service_date)+' · '+String(b.service_type||''),'muted'));
    const guest=elem('td'),name=elem('input');name.value=b.guest_name||'';name.maxLength=500;name.setAttribute('aria-label','Họ tên khách '+b.order_id);name.oninput=()=>{b.guest_name=name.value};guest.append(name);
    if(b.source_conflict)guest.append(elem('p','⚠ Nguồn cần đối chiếu','muted'));
    row.append(cell,flight,guest,elem('td',String(b.order_id||'—')));body.append(row);
   }
   t.append(body);card.append(append(elem('div',undefined,'scroll'),t));
  }
  $('days').append(card);updateDay(g);
 }
 $('results').hidden=false;renderSummary();
}
$('loadBookings').onclick=async()=>{
 if(locked())return;const groups=dayGroups(intervals).filter(g=>g.minutes>30);if(!groups.length)return status('Không có ngày tăng ca trên 30 phút.','warn');
 const dates=datesFor(groups);if(dates.length>62)return status('Vui lòng đối chiếu tối đa 62 ngày mỗi lần.','warn');
 loading=true;buttons();const current=revision;results=[];$('results').hidden=true;status('Đang lấy booking lịch sử từ Taseco đã đồng bộ…');
 try{
  const data=await call('overtime-bookings',{dates});if(current!==revision)return;
  results=groups.map(g=>({...g,bookings:selectBookings(data.bookings||[],g).map(b=>({...b,selected:!b.source_conflict}))}));
  renderDays();status('Đã đối chiếu '+groups.length+' ngày. Hãy kiểm tra danh sách và xuất phiếu.');$('results').scrollIntoView({block:'start',behavior:'smooth'});
 }catch(e){status(e.message,'bad')}
 finally{loading=false;buttons()}
};
function exportGroups(groups){
 if(!validIdentity())return status('Điền họ tên và chức vụ trước khi xuất.','warn');
 const ready=groups.filter(g=>selected(g).length);if(!ready.length)return status('Chưa có booking được chọn.','warn');
 if(ready.some(g=>selected(g).some(b=>!String(b.guest_name||'').trim()||!String(b.flight||'').trim())))return status('Có booking thiếu tên khách hoặc chuyến bay. Hãy bổ sung hoặc bỏ chọn.','warn');
 if(ready.some(g=>selected(g).some(b=>b.source_conflict))&&!confirm('Có booking được đánh dấu cần đối chiếu nguồn. Bạn đã kiểm tra và muốn đưa vào phiếu?'))return;
 try{
  const files=ready.map(g=>['Phieu-tang-ca-'+g.date+'.docx',createWord({name:$('staffName').value.trim(),position:$('position').value.trim(),date:g.date,ranges:g.ranges.map(rangeLabel),bookings:selected(g)})]);
  if(files.length===1)saveBytes(files[0][1],files[0][0],'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  else saveBytes(zipFiles(files),'Phieu-tang-ca-'+ready[0].date+'_'+ready.at(-1).date+'.zip','application/zip');
  status('Đã tạo '+files.length+' phiếu Word. Vui lòng kiểm tra và ký xác nhận trước khi trình duyệt.');
 }catch(e){status('Không thể tạo Word: '+e.message,'bad')}
}
$('exportAll').onclick=()=>exportGroups(results);
for(const k of ['staffName','position'])$(k).addEventListener('input',()=>{results.forEach(updateDay);if(workbook&&k==='staffName')updateEmployees()});
(async()=>{
 try{
  session=JSON.parse(localStorage.getItem(sessionKey)||'null');if(!session?.token||new Date(session.expiresAt).getTime()<=Date.now())throw Error('Vui lòng đăng nhập Fast Track SGN.');
  const me=await call('staff-bookings',{action:'me'});profile=me.profile;if(!profile?.active)throw Error('Tài khoản chưa hoạt động.');
  $('staffName').value=profile.username==='ngocnhan'?'Nguyễn Ngọc Nhân':profile.full_name||profile.username||'';$('account').textContent=profile.full_name||profile.username;
  $('loading').hidden=true;$('app').hidden=false;renderIntervals();
 }catch(e){$('loading').hidden=true;$('authError').hidden=false;$('authMessage').textContent=e.message||'Không xác nhận được tài khoản.'}
})();
