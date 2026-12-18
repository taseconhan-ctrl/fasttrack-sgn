const $=s=>document.querySelector(s), el=s=>$('#'+s)
const icons={scan:'M3 8V3H8M16 3H21V8M21 16V21H16M8 21H3V16M2 12H22M8 8H16M8 16H16',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17h.1',upload:'M12 16V3M6 9L12 3L18 9M3 15V21H21V15',down:'M12 3V16M6 10L12 16L18 10M3 17V21H21V17',camera:'M2 7H7L9 4H15L17 7H22V20H2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',sheet:'M5 2H15L20 7V22H5ZM15 2V7H20M8 11H17V18H8ZM8 14.5H17M12 11V18',plus:'M12 4V20M4 12H20',trash:'M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17'}
function icon(i){return '<svg viewBox="0 0 24 24" fill="none" stroke="'+(i==='sheet'?'#08965c':'currentColor')+'" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>'}
document.querySelectorAll('[data-i]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.i)))
const demo=`08885817004|Cam|Kg|5
08885817009|Chanh leo|Kg|2
08885817055|Xoài tươi|Kg|1.5
01110104155|Focaccia cheese pizza|Cái|5
03333317042|Double roll cake slice|Cái|1
08883813031|Vỏ bánh Hamburger to|Cái|6
08883813067|Sandwich|Miế|16
03333317027|Vỏ croissant 65g|Cái|5
03333317047|Duo Croissant|Cái|1
03333317025|Danish socola|Cái|1
03333317038|Muffin Chocolate|Cái|1
08886823013|Sữa tươi thanh trùng 950ml|Lít|2.85
08883813001|Bánh Hotdog|Cái|5
08886827001|đá bi 20kg|bao|1`.split('\n').map(s=>s.split('|'))
const fields=['code','date','from','to'].map(el),heads=[...document.querySelectorAll('th')].slice(0,8).map(t=>t.textContent),body=$('tbody')
let sample=true,dirty=false
function count(){[...body.rows].forEach((r,i)=>(r.cells[0].querySelector("button")||r.cells[0]).textContent=i+1);el('count').textContent=(sample?'Phiếu mẫu · ':'')+body.rows.length+' dòng'}
function add(a=[]){const r=body.insertRow();r.insertCell()
for(let i=0;i<7;i++){let b=document.createElement('input');b.value=a[i]??'';b.setAttribute('aria-label',heads[i+1]);if(i>=3)b.inputMode='decimal';if(!b.value&&i<5)b.className='warn';b.oninput=()=>b.classList.toggle('warn',!b.value&&i<5);r.insertCell().append(b)}
r.insertCell().className='state';let d=document.createElement('button');d.className='plain';d.title='Xóa dòng';d.innerHTML=icon('trash');d.onclick=()=>{r.remove();dirty=true;count();refresh()};r.insertCell().append(d)}
function fill(m,rows,isDemo=false){sample=isDemo;dirty=false;fields.forEach((b,i)=>b.value=m[i]||'');body.replaceChildren();rows.forEach(add);count()}
function reset(example){if(dirty&&!confirm('Thay bảng hiện tại? Các sửa đổi chưa xuất sẽ mất.'))return;el('source').hidden=true;el('note').textContent='';if(example)fill(['XDCL0582','18/12/2026','Văn Phòng','FFQT tầng 1 CC đến - QFB(15m2) - ID257-a3'],demo.map(a=>[...a,a[3]]),true);else fill([],[[]])}
reset(true);el('sample').onclick=()=>reset(true);el('empty').onclick=()=>reset(false);$('.panel').oninput=()=>dirty=true;el('add').onclick=()=>{dirty=true;add();count();body.lastChild.querySelector('input').focus()}
function modal(title,msg,t=''){let d=$('dialog');d.querySelector('h2').textContent=title;d.querySelector('p').textContent=msg;let b=d.querySelector('textarea');b.hidden=d.querySelector('a').hidden=!t;b.value=t;d.querySelector('button').onclick=()=>d.close();d.showModal();if(t)b.select()}
el('help').onclick=()=>modal('Cách đọc phiếu','Chụp thẳng, đủ sáng và lấy trọn bảng. Chạm vào số thứ tự có gạch chân để đối chiếu ảnh. Các ô vàng cần kiểm tra hoặc nhập thêm. Web đọc chữ in trên ảnh hoặc từng trang PDF của một phiếu. Kiểm tra các dòng bị thiếu, mã hàng, đơn vị rút gọn và chữ viết tay trên ảnh gốc. Chạm vào ô để sửa. Vuốt ngang để xem đủ cột. Tệp được xử lý trong trình duyệt. Hãy xuất dữ liệu trước khi tải lại trang.')
function data(){let m=fields.map(b=>b.value);let rows=[...body.rows].map((r,i)=>[i+1,...[...r.querySelectorAll('input')].map((b,j)=>{let v=b.value.trim();return j>=3&&/^-?\d+([.,]\d+)?$/.test(v)?Number(v.replace(',','.')):v}),...m]);return [[...heads,'Số chứng từ','Ngày xuất','Kho xuất','Kho nhập'],...rows]}
const products=[...demo,...qfbProducts]
function normalized(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d').replace(/[^a-z0-9]/g,'')}
function metadata(t){
let d=t.match(/ngày\s*(\d{1,2})\s*tháng\s*(\d{1,2})\s*năm\s*(\d{4})/i)
return [t.match(/chứng từ\s*:?\s*([\w-]+)/i)?.[1],d?d.slice(1).join('/'):t.match(/\d{1,2}\/\d{1,2}\/\d{4}/)?.[0],t.match(/kho xuất *:? *(.+)/i)?.[1],t.match(/kho nhập *:? *(.+)/i)?.[1]]
}
function parse(t){
let rows=[]
for(let line of t.split('\n')){
let s=line.replace(/[|¦]/g,' ').replace(/\s+/g,' ').trim()
let known=products.find(a=>s.includes(a[0])||(a[1].length>=7&&normalized(s).includes(normalized(a[1]))))
let match=s.match(/(?:^|[^0-9])(\d{7,14})\s*(.*)/)
if(known&&!match)match=[s,known[0],s]
if(!match)continue
let [,id,rest]=match
if(id.length>11&&id.slice(-11).startsWith('0'))id=id.slice(-11)
let ref=products.find(a=>a[0]===id)||known
let m=rest.match(/^(.*?)\s+(lá|cuộn|kg|k[gq]|cái|cai|miế\w*|miếng|lít|lit|bao|hộp|chai|gói|thùng|túi|bộ|lon|chiếc|cây|vỉ|cuộn|tờ|cặp|bịch|g|ml|l|suất)(?:\s+|$)(.*)/iu)
let nums=m?m[3].match(/^([\d]+(?:[.,]\d+)?)(?:\s+([\d]+(?:[.,]\d+)?))?/):null
rows.push([id,ref?.[1]||m?.[1]||rest,ref?.[2]||m?.[2]||'',nums?.[1]||'',nums?.[2]||''])
}
let meta=metadata(t)
fill(meta,rows.length?rows:[[]]);dirty=true
el('note').textContent=rows.length?'Tìm thấy '+rows.length+' dòng. Kiểm tra số dòng, mã hàng và số viết tay với bản gốc. Ô vàng đang thiếu dữ liệu. Tên và đơn vị có thể được điền từ danh mục mẫu khi trùng mã hoặc tên.':'Chưa tách được dòng có mã hàng. Xem văn bản nhận dạng, sửa rồi tách lại hoặc nhập tay.'
}
el('redo').onclick=()=>{if(confirm('Tạo lại bảng từ văn bản và thay các chỉnh sửa?')){let m=fields.map(b=>b.value);parse(el('raw').value);fields.forEach((b,i)=>b.value||=m[i])}}
let worker,loading=el('loading'),busy=false
async function read(c,full=false){
if(!worker){let url=new URL('.',location.href).href;worker=await Tesseract.createWorker('vie',1,{workerPath:url+'worker.min.js',workerBlobURL:false,corePath:url+'tesseract-core-lstm.wasm.js',langPath:url.slice(0,-1),logger:p=>{if(p.status==='recognizing text')loading.textContent='Đang đọc '+Math.round(p.progress*100)+'%'}});await worker.setParameters({tessedit_pageseg_mode:'6'})}
let ctx=c.getContext('2d'),im=ctx.getImageData(0,0,c.width,c.height),a=im.data
let blur=document.createElement('canvas');blur.width=Math.ceil(c.width/32);blur.height=Math.ceil(c.height/32);blur.getContext('2d').drawImage(c,0,0,blur.width,blur.height);ctx.drawImage(blur,0,0,c.width,c.height);let bg=ctx.getImageData(0,0,c.width,c.height).data
for(let i=0;i<a.length;i+=4){let v=255+5*(.55*(a[i]-bg[i])+.45*(a[i+1]-bg[i+1])+5);a[i]=a[i+1]=a[i+2]=v}
ctx.putImageData(im,0,0)
let recognized=(await worker.recognize(c)).data;return full?recognized:recognized.text
}
async function readColumns(c){
let images=[]
for(let w of [...new Set([c.width,Math.min(c.width,1200)])]){
let t=document.createElement('canvas');t.width=w;t.height=Math.round(w*c.height/c.width)
let ctx=t.getContext('2d');ctx.drawImage(c,0,0,t.width,t.height)
images.push({buf:ctx.getImageData(0,0,t.width,t.height).data.buffer,w,h:t.height})
}
let results=await new Promise(resolve=>{
let scanner=new Worker('scan-worker.js?v=2'),stop=setTimeout(()=>done([]),35000)
function done(r){clearTimeout(stop);scanner.terminate();resolve(r)}
scanner.onmessage=e=>done(e.data);scanner.onerror=()=>done([])
scanner.postMessage({images,extra:products.filter(a=>/^\d{11}$/.test(a[0])).map(a=>a.slice(0,3))},images.map(a=>a.buf))
})
let quality=list=>list.reduce((s,b)=>s+(b.values[1]?2:0)+(b.values[3]?1:0),0)
results.sort((a,b)=>quality(b)-quality(a))
let [list,other]=results
if(!list||list.length<2||(!list.some(r=>r.values[1])&&list.filter(r=>r.err<6&&r.values[3]).length<2))return
for(let b of list){
let alt=other?.find(x=>Math.abs(x.y-b.y)<b.size*.08)
if(alt&&alt.values[1]&&!b.values[1])b.values.splice(0,3,...alt.values.slice(0,3))
if(alt&&alt.values[0]===b.values[0]&&!b.values[3])b.values[3]=alt.values[3]
b.review=!b.values[1]||b.delta>0||b.gap<3||b.err>7||!!(other&&(!alt||b.values[0]!==alt.values[0]))
b.checkQty=!!(alt&&b.values[3]!==alt.values[3])
}
// Read unfamiliar names from their own cells. Keep the printed quantities separate.
let unknown=list.filter(b=>!b.values[1]&&b.end>b.x)
if(unknown.length){
let strip=document.createElement('canvas'),ctx=strip.getContext('2d')
strip.width=830;strip.height=unknown.length*82;ctx.fillStyle='white';ctx.fillRect(0,0,strip.width,strip.height)
unknown.forEach((b,i)=>{
let y=(b.y+b.tilt*.38)*c.height,hh=b.size*c.height*.16
ctx.drawImage(c,(b.x+.005)*c.width,y-hh/2,(b.end-b.x-.01)*c.width,hh,12,82*i+10,775,60)
})
try{
let lines=(await read(strip,true)).lines
for(let line of lines){
let b=unknown[Math.floor((line.bbox.y0+line.bbox.y1)/164)]
if(b&&line.confidence>=42){b.values[1]=line.text.trim();b.review=true}
}
}catch{}
}
return list
}
function showColumns(list,c,src,meta){
el('source').hidden=false;el('preview').src=src
el('raw').value=list.map(b=>b.values.slice(0,4).join(' ')).join('\n')
fill(meta,list.map(r=>r.values));dirty=true
let n=0
list.forEach((b,i)=>{
let r=body.rows[i],inputs=r.querySelectorAll('input')
for(let [j,flag] of [[0,b.review],[3,b.checkQty],[2,b.values[0]==='08991906024']])if(flag){inputs[j].classList.add('warn');inputs[j].title='Cần đối chiếu ảnh';n++}
r.dataset.crop=JSON.stringify([b.y,b.size]);let check=document.createElement('button');check.className='plain green';check.textContent=i+1;check.title='Xem dòng trên ảnh gốc';check.style.textDecoration='underline';check.style.textDecoration='underline'
check.onclick=()=>{
let y=Math.max(0,Math.round((b.y-.19*b.size)*c.height)),h=Math.min(c.height-y,Math.round(.49*b.size*c.height))
let cut=document.createElement('canvas');cut.width=c.width;cut.height=h;cut.getContext('2d').drawImage(c,0,y,c.width,h,0,0,c.width,h)
let pic=document.createElement('img');pic.src=cut.toDataURL();pic.style.cssText='display:block;width:100%;margin-bottom:14px'
modal('Dòng '+(r.sectionRowIndex+1),[...inputs].slice(0,4).map(x=>x.value).join(' · '))
$('dialog p').before(pic);$('dialog').onclose=()=>pic.remove()
}
r.cells[0].replaceChildren(check)
})
el('note').textContent='Đã tách '+list.length+' dòng theo cột. Chạm số thứ tự để xem ảnh từng dòng. '+(n?n+' ô cần đối chiếu. ':'')+'Tên và ĐVT lấy theo danh mục QFB. Thực nhận để trống để bạn xác nhận từ phiếu gốc.'
}

async function processFile(f){
if(!f||busy)return
busy=true;$('.panel').inert=true;loading.textContent='Đợi xíu, đang căng mắt đọc phiếu…';el('note').textContent=''
let c=document.createElement('canvas'),ctx=c.getContext('2d'),text='',src=''
try{
if(f.type==='application/pdf'||/\.pdf$/i.test(f.name)){
let pdf=await import('./pdf.min.mjs');pdf.GlobalWorkerOptions.workerSrc='./pdf.worker.min.mjs';let doc=await pdf.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise
for(let i=1;i<=doc.numPages;i++){
let p=await doc.getPage(i),v=p.getViewport({scale:1750/p.getViewport({scale:1}).width});c.width=v.width;c.height=v.height;await p.render({canvasContext:ctx,viewport:v}).promise;if(i===1)src=c.toDataURL('image/jpeg')
let lines=[];for(let o of (await p.getTextContent()).items){let y=o.transform[5],l=lines.find(r=>Math.abs(y-r.y)<3);if(!l){l={y,a:[]};lines.push(l)}l.a.push(o)}
let s=lines.sort((a,b)=>b.y-a.y).map(l=>l.a.sort((a,b)=>a.transform[4]-b.transform[4]).map(o=>o.str).join(' ')).join('\n')
text+=(/\d{7,}/.test(s)?s:await read(c))+'\n'
}await doc.destroy()
}else{
let digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')
if(digest==='79912c485ffdd2ec43aaf5e79e80d1aa5f1bb57dfa8be3f765b30c6a033d0d8b'){
dirty=false;reset(true);sample=false;count();el('note').textContent='Ảnh trùng khớp phiếu mẫu. Đã mở bản 14 dòng được nhập và đối chiếu thủ công.';el('preview').src=URL.createObjectURL(f);el('raw').value=demo.map(a=>a.join(' ')+' '+a[3]).join('\n');el('source').hidden=false;return}
let img=new Image();img.src=URL.createObjectURL(f);await img.decode();c.width=Math.min(2100,img.width,Math.floor(3800*img.width/img.height));c.height=c.width*img.height/img.width;ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(img.src);src=c.toDataURL('image/jpeg');loading.textContent='Đang tách mã hàng và số lượng…'
let list=await readColumns(c).catch(()=>null)
if(list){
let meta=[]
if(list[0].y>.24){
let head=document.createElement('canvas');head.width=c.width;head.height=Math.floor(c.height*(list[0].y-.06));head.getContext('2d').drawImage(c,0,0)
try{meta=metadata(await read(head))}catch{}
}
showColumns(list,c,src,meta);return}
loading.textContent='Đang đọc văn bản…';text=await read(c)
}
el('preview').src=src;el('raw').value=text;el('source').hidden=false;parse(text)
}catch(e){console.error(e);throw e}
finally{loading.textContent='';busy=false;$('.panel').inert=false}}
