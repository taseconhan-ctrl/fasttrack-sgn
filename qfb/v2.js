const get=(k,f)=>{try{return JSON.parse(localStorage.getItem('qfb2.'+k))??f}catch{return f}}
function put(k,v){try{localStorage.setItem('qfb2.'+k,JSON.stringify(v));return true}catch{alert('Không lưu được trên trình duyệt này. Vui lòng xuất Excel để giữ dữ liệu.');return false}}
const uid=()=>crypto.randomUUID(), today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date())
const original=products.map(a=>a.slice(0,3)), Num=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0
let saved=get('book',[]),custom=get('catalog',{}),batch=[],active=null,running=false
function rebuild(){products.splice(0,products.length,...Object.values(custom),...original.filter(x=>!custom[x[0]]))}
rebuild()
function flash(t){el('flash').textContent=t}
function make(tag,t,cls=''){let x=document.createElement(tag);x.textContent=t;x.className=cls;return x}
function button(t,fn,cls=''){let b=make('button',t,cls);b.onclick=fn;return b}
function entry(root,t,sub,...buttons){let line=make('div','','entry'),d=make('div','');d.append(make('b',t),make('small',sub));line.append(d,...buttons);root.append(line)}
function rowStatus(a){
if(!a[0]||!a[1]||!a[2]||!Num(a[3])||!Num(a[4]))return 'Cần kiểm tra'
return a[3]===a[4]?'Khớp':a[4]<a[3]?'Thiếu':'Dư'
}
const color=s=>s==='Khớp'?'ok':s==='Cần kiểm tra'?'pending':'bad'
function refresh(){
let rows=data().slice(1),missing=0,bad=0
Array.from(body.rows).forEach((r,i)=>{
let a=rows[i].slice(1,8),s=rowStatus(a)
if(s==='Khớp'&&r.querySelector('.warn'))s='Cần kiểm tra'
let cell=r.querySelector('.state');cell.textContent=s;cell.className='state '+color(s)
r.hidden=el('problems').checked&&s==='Khớp'
if(s==='Cần kiểm tra')missing++;else if(s!=='Khớp')bad++
})
el('stats').textContent=(rows.length-missing-bad)+' khớp · '+bad+' chênh lệch · '+missing+' cần xem'
}
function snapshot(){
let rows=data().slice(1).map(a=>a.slice(1,8)),m=fields.map(x=>x.value.trim())
let marks=Array.from(body.rows,r=>Array.from(r.querySelectorAll('input'),x=>x.classList.contains('warn')))
let crops=Array.from(body.rows,r=>r.dataset.crop||'')
return {rows,m,marks,crops,note:el('note').textContent,raw:el('raw').value,src:el('source').hidden?'':el('preview').src}
}
function sync(){if(active&&!running)Object.assign(active,snapshot())}
function restore(doc){
active=doc;el('problems').checked=false;el('raw').value=doc?.raw||'';el('preview').src=doc?.src||'';el('source').hidden=!doc?.src;el('source').open=false
if(!doc){dirty=false;reset(true)}else{
fill(doc.m,doc.rows);el('note').textContent=doc.note||''
Array.from(body.rows).forEach((r,i)=>{
Array.from(r.querySelectorAll('input')).forEach((x,j)=>{if(doc.marks?.[i]?.[j])x.classList.add('warn')})
let crop=doc.crops?.[i]
if(crop&&doc.src){r.dataset.crop=crop
let b=button(i+1,async()=>{
let pic=new Image();pic.src=doc.src;await pic.decode()
let [y,k]=JSON.parse(crop),cut=document.createElement('canvas');cut.width=pic.width;cut.height=Math.round(pic.height*k*.49)
cut.getContext('2d').drawImage(pic,0,-Math.max(0,Math.round(pic.height*(y-.19*k))))
cut.style.width='100%';modal('Dòng '+(r.sectionRowIndex+1),Array.from(r.querySelectorAll('input'),x=>x.value).slice(0,4).join(' · '));$('dialog p').before(cut);$('dialog').onclose=()=>cut.remove()
},'plain green');b.style.textDecoration='underline';r.cells[0].replaceChildren(b)}
})
}
renderBatch();refresh()
}
function renderBatch(){el('batch').replaceChildren();batch.forEach((d,i)=>el('batch').append(button((i+1)+'. '+(d.m[0]||d.name)+' · '+d.rows.length,()=>{sync();restore(d)},active===d?'active':'')))
el('remove').disabled=!active;el('save').disabled=!active;el('save').textContent=batch.length>1?'Lưu '+batch.length+' phiếu':'Lưu lịch sử'
}
function newDoc(){sync();let d={id:uid(),name:'Nhập tay',m:['',today().split('-').reverse().join('/'),'','QFB'],rows:[[]]};batch.push(d);restore(d)}
el('blank').onclick=newDoc;el('empty').onclick=newDoc
el('sample').onclick=()=>{sync();restore(null)}
el('remove').onclick=()=>{if(active&&confirm('Gỡ phiếu khỏi danh sách đang mở? Lịch sử đã lưu vẫn được giữ.')){batch=batch.filter(d=>d!==active);restore(batch.at(-1))}}
el('problems').onchange=refresh
$('.panel').addEventListener('input',()=>{if(!active){active={id:uid(),name:'Bản sửa mẫu',...snapshot()};batch.push(active);sample=false;count();renderBatch()}refresh()})
body.addEventListener('change',e=>{let x=e.target,r=x.closest('tr'),a=r.querySelectorAll('input')
if(x===a[0]){let item=products.find(p=>p[0]===x.value.trim());if(item){for(let i of [1,2]){a[i].value=item[i];a[i].classList.remove('warn')}}else a[1].classList.add('warn')}
refresh()})
el('add').onclick=()=>{if(!active)newDoc();else add();count();el('problems').checked=false;refresh();body.lastChild.querySelector('input').focus()}
el('redo').addEventListener('click',refresh)
function same(a,b){return a.id!==b.id&&((a.hash&&a.hash===b.hash)||(a.m[0]&&a.m[0].toUpperCase()===b.m[0].toUpperCase()))}
function dateKey(d){let v=d.m[1]||'';let a=v.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);return a?a[3]+'-'+a[2].padStart(2,'0')+'-'+a[1].padStart(2,'0'):/^\d{4}-\d\d-\d\d$/.test(v)?v:d.date||today()}
async function ingest(files){
if(running||!files.length)return
sync();running=true
let old=active,first=null,notices=[],n=0
for(let x of ['tabs','actions','batch','source','drop'])el(x).inert=true
try{
for(let f of files){
flash('Đang đọc '+(++n)+'/'+files.length+' · '+f.name)
try{
let hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('')
let dup=[...batch,...saved].find(x=>x.hash===hash)
if(dup){notices.push('Phiếu đã có · '+f.name);let opened=batch.find(d=>d.id===dup.id);if(!opened){opened={...dup};batch.push(opened)}if(!opened.src&&f.type.startsWith('image/')){opened.src=URL.createObjectURL(f);opened.raw=opened.rows.map(r=>r.slice(0,5).join(' ')).join('\n')}first??=opened;continue}
dirty=false;el('source').hidden=true;el('raw').value='';await processFile(f)
let d={...snapshot(),id:uid(),name:f.name,hash}
if([...batch,...saved].some(x=>same(d,x)))notices.push('Trùng số chứng từ '+d.m[0]+'. Kiểm tra trước khi lưu.')
if(!d.rows.some(r=>r[0]))notices.push('Chưa đọc được mã từ '+f.name+'. Kiểm tra ảnh gốc.')
batch.push(d);first??=d
}catch(e){notices.push('Không đọc được '+f.name)}
}
}finally{running=false;for(let x of ['tabs','actions','batch','source','drop'])el(x).inert=false
restore(first||old);flash(notices.join(' • ')||'Đã đọc xong. Kiểm tra các ô vàng trước khi lưu.')}
}
for(let [b,i] of [['pick','file'],['camera','cam']]){el(b).onclick=()=>el(i).click();el(i).onchange=e=>{ingest([...e.target.files]);e.target.value=''}}
el('drop').ondragover=e=>e.preventDefault();el('drop').ondrop=e=>{e.preventDefault();ingest([...e.dataTransfer.files])}
el('code').addEventListener('change',()=>{sync();renderBatch()})
function useful(d){return d.rows.some(r=>r[0]||r[1])}
el('save').onclick=()=>{
sync();saved=get('book',[])
if(batch.some(d=>!useful(d)))return flash('Có phiếu trống. Nhập hàng hoặc gỡ phiếu trống trước khi lưu.')
let rest=saved.filter(d=>!batch.some(x=>x.id===d.id))
let dup=batch.find(d=>[...batch,...rest].some(x=>same(x,d)))
if(dup)return flash('Trùng phiếu '+(dup.m[0]||dup.name)+'. Kiểm tra số chứng từ hoặc gỡ bản trùng.')
let list=batch.map(({id,hash,name,m,rows,marks,crops,date})=>({id,hash,name,m,rows,marks,crops,date:date||today()}))
if(put('book',[...list,...rest])){saved=[...list,...rest];dirty=false;flash('Đã lưu '+list.length+' phiếu trên trình duyệt này. Ảnh gốc không lưu vào lịch sử.')}
}
function historyView(){
let root=el('records');root.replaceChildren();saved=get('book',[])
for(let d of saved){
let date=dateKey(d)
if(el('since').value>date||el('until').value&&date>el('until').value||!normalized(JSON.stringify([d.name,d.m,d.rows])).includes(normalized(el('find').value)))continue
entry(root,d.m[0]||d.name,(d.m[1]||'Lưu '+d.date)+' · '+d.rows.length+' dòng · '+(d.m[3]||'QFB'),button('Mở',()=>{let a=batch.find(x=>x.id===d.id);if(!a){a={...d};batch.push(a)}restore(a);view('work')}),button('Xóa',()=>{if(confirm('Xóa phiếu này khỏi lịch sử trên thiết bị?')){put('book',get('book',[]).filter(x=>x.id!==d.id));historyView()}}))}
if(!root.children.length)root.append(make('p','Chưa có phiếu nào phù hợp.'))
}
for(let k of ['find','since','until'])el(k).oninput=historyView
el('clear').onclick=()=>{for(let k of ['find','since','until'])el(k).value='';historyView()}
function learn(a){if(!/^\d{7,14}$/.test(a[0])||!a[1]||!a[2])return false;custom[a[0]]=a.slice(0,3);return true}
el('learn').onclick=()=>{let rows=snapshot().rows.filter(a=>!products.some(b=>a.slice(0,3).every((v,i)=>v===b[i]))&&/^\d{7,14}$/.test(a[0])&&a[1]&&a[2])
if(!rows.length)return modal('Danh mục QFB','Chưa có mã mới hoặc thay đổi hợp lệ. Mỗi dòng cần mã 7–14 chữ số, tên và đơn vị.')
if(confirm('Ghi nhớ trên thiết bị này?\n'+rows.map(a=>a.slice(0,3).join(' · ')).join('\n'))){rows.forEach(learn);if(put('catalog',custom)){rebuild();flash('Đã cập nhật danh mục QFB.')}}}
function editItem(a){
let code=a?.[0]??prompt('Mã hàng gồm 7–14 chữ số');if(!code)return
let name=prompt('Tên hàng',a?.[1]||'');if(!name)return
let u=prompt('Đơn vị tính',a?.[2]||'');if(!u)return
if(!a&&products.some(x=>x[0]===code.trim())&&!confirm('Mã này đã có. Cập nhật tên và đơn vị?'))return
if(!learn([code.trim(),name.trim(),u.trim()]))return alert('Kiểm tra mã hàng, tên và đơn vị.')
if(put('catalog',custom)){rebuild();itemsView()}}
function itemsView(){let root=el('items');root.replaceChildren()
for(let a of products.filter(x=>normalized(x.slice(0,3).join(' ')).includes(normalized(el('query').value)))){
let controls=[button('Sửa',()=>editItem(a))]
if(custom[a[0]])controls.push(button(original.some(o=>o[0]===a[0])?'Khôi phục':'Xóa',()=>{if(confirm('Bỏ thông tin tự lưu của mã '+a[0]+'?')){delete custom[a[0]];put('catalog',custom);rebuild();itemsView()}}))
entry(root,a[1],a[0]+' · '+a[2]+(custom[a[0]]?' · Đã nhớ':''),...controls)}
if(!root.children.length)root.append(make('p','Không tìm thấy mã phù hợp.'))}
el('query').oninput=itemsView;el('newItem').onclick=()=>editItem()
const detailHead=[...heads,'Số chứng từ','Ngày xuất','Kho xuất','Kho nhập','Kiểm tra','Nguồn'],totalHead=['STT','Mã hàng','Tên hàng hóa','ĐVT','Yêu cầu','Thực nhận','Chênh lệch','Dòng thiếu thực nhận','Kiểm tra','Kỳ báo cáo']
function details(docs){return [detailHead,...docs.flatMap(d=>d.rows.map((a,i)=>[i+1,...a,...d.m,rowStatus(a)==='Khớp'&&d.marks?.[i]?.some(Boolean)?'Cần kiểm tra':rowStatus(a),d.name]))]}
function group(docs,label){
let map=new Map(),round=x=>Math.round(x*1e8)/1e8
for(let d of docs)for(let [i,a] of d.rows.entries()){
let [id,name,unit,req,rec]=a,k=id?JSON.stringify([id,unit.trim().toLowerCase()]):d.id+'#'+i
if(!map.has(k))map.set(k,{id,name,unit,q:0,r:0,m:0,noQ:false,warn:false})
let t=map.get(k)
if(Num(req))t.q+=req;else t.noQ=true
if(Num(rec))t.r+=rec;else t.m++
if(name!==t.name||!id||!name||!unit||d.marks?.[i]?.some(Boolean))t.warn=true
}
return [totalHead,...[...map.values()].map((t,i)=>{
let q=t.noQ?'':round(t.q),r=t.m?'':round(t.r),diff=t.m||t.noQ?'':round(t.r-t.q)
return [i+1,t.id,t.name,t.unit,q,r,diff,t.m,t.warn||diff===''?'Cần kiểm tra':diff===0?'Khớp':diff>0?'Dư':'Thiếu',label]})]
}
function selected(){
let scope=el('scope').value,iso=el('period').value||today(),start=new Date(iso+'T00:00:00Z'),end=new Date(start)
if(scope==='batch')return [batch.filter(useful),'Đang mở']
if(scope==='all')return [saved,'Tất cả lịch sử']
if(scope==='week'){start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);end=new Date(start);end.setUTCDate(end.getUTCDate()+6)}
if(scope==='month'){start.setUTCDate(1);end.setUTCMonth(end.getUTCMonth()+1,0)}
let [a,b]=[start,end].map(d=>d.toISOString().slice(0,10))
return [saved.filter(d=>dateKey(d)>=a&&dateKey(d)<=b),a===b?a:a+' – '+b]
}
let reportData
function report(){
el('period').hidden=['all','batch'].includes(el('scope').value)
let [docs,label]=selected(),root=el('results');root.replaceChildren()
let duplicate=docs.some(d=>docs.some(x=>same(x,d)))
let tab=make('table',''),rows=group(docs,label)
reportData={docs,rows}
el('summary').textContent=duplicate?'Có số chứng từ trùng. Hãy xử lý bản trùng trước khi tổng hợp.':label+' · '+docs.length+' phiếu · '+(rows.length-1)+' nhóm mã và đơn vị. Nếu thiếu thực nhận, tổng thực nhận và chênh lệch để trống.'
el('repExcel').disabled=el('repSheets').disabled=duplicate||!docs.length
if(duplicate||!docs.length)return
rows.forEach((a,i)=>{let tr=tab.insertRow();a.forEach((x,j)=>tr.append(make(i?'td':'th',x,i&&j===8?color(x):'')))})
root.append(tab)
}
el('period').value=today();el('scope').onchange=el('period').onchange=report
function view(v){
sync();flash('');for(let b of el('tabs').children){b.classList.toggle('active',b.dataset.view===v);el(b.dataset.view).hidden=b.dataset.view!==v}
if(v==='book')historyView()
if(v==='catalog')itemsView()
if(v==='report'){saved=get('book',[]);report()}
}
for(let b of el('tabs').children)b.onclick=()=>view(b.dataset.view)
function current(){sync();return [active||{...snapshot(),name:'Phiếu mẫu'}]}
async function excel(docs,summary){
try{
let w=new ExcelJS.Workbook()
function sheet(name,rows,widths){
let s=w.addWorksheet(name,{views:[{state:'frozen',ySplit:1,xSplit:2}]});s.addRows(rows);widths.forEach((v,i)=>s.getColumn(i+1).width=v);s.getColumn(2).numFmt='@'
s.autoFilter={from:'A1',to:{row:rows.length,column:widths.length}}
s.eachRow((r,i)=>{r.height=25;r.eachCell(c=>{c.font={name:'Calibri',size:11,bold:i===1,color:{argb:i===1?'FFFFFFFF':'FF203748'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:i===1?'FF08604E':i%2?'FFEAF7F5':'FFFFFFFF'}}})})}
if(summary)sheet('Tổng hợp',summary,[8,18,37,12,14,15,16,24,18,30])
sheet('Chi tiết',details(docs),[8,18,37,11,14,15,16,17,18,16,20,48,18,28])
let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([await w.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download='QFB-'+(summary?'Tong-hop':docs[0].m[0]||'Phieu')+'-'+today()+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}catch(e){console.error(e);modal('Chưa xuất được Excel','Thử lại khi trang tải xong hoặc sao chép qua Google Sheets.')}}
const linkId=new URLSearchParams(location.hash.slice(1)).get('so')
if(linkId&&/^[\w-]{25,100}$/.test(linkId)&&(!sheetId()||sheetId()===linkId||confirm('Thay liên kết sổ Google Sheets đang lưu bằng liên kết mới?'))){put('sheet',linkId);put('qfbTemplate',true);history.replaceState(null,'',location.pathname)}
function sheetId(){return get('sheet','')}
function configSheet(){
let url=prompt('Dán đường dẫn Google Sheets có hai trang Chi tiết và Tổng hợp. Để trống để bỏ liên kết.',sheetId()?'https://docs.google.com/spreadsheets/d/'+sheetId()+'/edit':'')
if(url===null)return
let id=url.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]{25,100})/i)?.[1]
if(url&&!id)return alert('Đường dẫn Google Sheets chưa đúng.')
put('sheet',id||'');put('qfbTemplate',false);flash(id?'Đã lưu liên kết sổ trên thiết bị này.':'Đã bỏ liên kết sổ.')}
el('book').append(button('Cài đặt sổ Google Sheets',configSheet))
async function copy(rows,summary=false){
let id=sheetId(),tab=summary?'Tổng hợp':'Chi tiết'
if(rows.length<2)return modal('Bảng trống','Thêm dòng hàng trước khi sao chép.')
let t=rows.slice(id?1:0).map(r=>r.map((x,j)=>typeof x==='number'?String(x).replace('.',','):((j===1&&x&&x!==heads[1]||/^[=+@-]/.test(x)?"'":"")+String(x).replace(/[\t\n\r]/g,' '))).join('\t')).join('\n')
let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch{}
let a=$('dialog a');a.href=id?'https://docs.google.com/spreadsheets/d/'+id+'/edit':'https://sheets.new'
if(id&&get('qfbTemplate',false))a.href+='#gid='+(summary?222:50651840)
a.textContent=id?'Mở sổ Google Sheets ↗':'Tạo Google Sheets ↗'
modal(ok?'Đã sao chép '+(rows.length-1)+' dòng':'Sao chép bảng dưới đây',(ok?'':'Chọn tất cả và sao chép. ')+(id?'Mở trang “'+tab+'” và dán vào cột A của dòng trống đầu tiên dưới tiêu đề.':'Dán vào A1. Để dùng sổ cố định, vào Lịch sử → Cài đặt sổ Google Sheets.'),t)}
el('excel').onclick=()=>excel(current())
el('sheets').onclick=()=>copy(details(current()))
el('repExcel').onclick=()=>excel(reportData.docs,reportData.rows)
el('repSheets').onclick=()=>copy(reportData.rows,true)
el('help').onclick=()=>modal('QFB 2.0','Chọn nhiều ảnh hoặc PDF, mỗi tệp là một phiếu. Chạm số thứ tự gạch chân để xem ảnh. Kiểm tra mã, ĐVT, số lượng và ngày. Chọn “Nhớ mã đã sửa” để dùng lại tên và ĐVT. “Lưu lịch sử” lưu cả nhóm trên trình duyệt này, không lưu ảnh. Dùng Tổng hợp để xuất cả nhóm. Mã và đơn vị giống nhau được cộng chung. Ngày trống dùng ngày lưu. Google Sheets cần dán dữ liệu sau khi sao chép.')
renderBatch();refresh()

// Import a QFB workbook without sharing local storage across websites.
const transfer=document.createElement('input')
transfer.type='file';transfer.accept='.xlsx';transfer.hidden=true
const importButton=button('Nhập lịch sử Excel',()=>transfer.click(),'solid')
el('book').querySelector('p').after(importButton,transfer)
transfer.onchange=async()=>{
const file=transfer.files[0];transfer.value=''
if(!file)return
importButton.disabled=true
try{
const w=new ExcelJS.Workbook();await w.xlsx.load(await file.arrayBuffer())
const s=w.getWorksheet('Chi tiết')
if(!s||detailHead.some((x,i)=>s.getRow(1).getCell(i+1).text!==x))throw Error()
let docs=[],current
s.eachRow((r,i)=>{
 if(i===1)return
 let a=Array.from({length:14},(_,j)=>{const v=r.getCell(j+1).value;if(v==null)return '';if(typeof v!=='string'&&typeof v!=='number')throw Error();return v})
 let m=a.slice(8,12).map(String)
 if(a[0]===1){current={id:uid(),m,rows:[],marks:[],name:String(a[13]||file.name),date:today()};docs.push(current)}
 if(!current||a[0]!==current.rows.length+1||JSON.stringify(m)!==JSON.stringify(current.m))throw Error()
 const row=a.slice(1,8).map((x,j)=>j<3?String(x):x)
 current.rows.push(row);current.marks.push(row.map((x,j)=>j<5&&(x===''||j===0&&a[12]==='Cần kiểm tra'&&rowStatus(row)==='Khớp')))
})
if(!docs.length)throw Error()
let existing=get('book',[]),fresh=[]
for(let d of docs)if(![...existing,...fresh].some(x=>same(d,x)||JSON.stringify([x.m,x.rows])===JSON.stringify([d.m,d.rows])))fresh.push(d)
if(!fresh.length)return flash('Các phiếu này đã có trong lịch sử.')
if(confirm('Nhập '+fresh.length+' phiếu vào lịch sử? Bỏ qua '+(docs.length-fresh.length)+' bản trùng. Không thay thế dữ liệu đã có.')&&put('book',[...fresh,...existing])){historyView();flash('Đã nhập '+fresh.length+' phiếu từ Excel.')}
}catch{modal('Chưa nhập được lịch sử','Chọn tệp .xlsx xuất từ mục Tổng hợp của QFB 2.0, có trang Chi tiết nguyên bản.')}
finally{importButton.disabled=false}
}
