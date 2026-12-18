(()=>{
'use strict'
const root=el('counter'),stock=el('stockroom'),links=el('links'),dialog=document.createElement('dialog')
dialog.id='shiftDialog';document.body.append(dialog)
const navItems={home:'Tổng quan',sale:'Bán hàng',menu:'Thực đơn',shift:'Ca trực',stock:'Kho',stats:'Báo cáo'}
const paths={home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',sale:'M3 8h15v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z M18 9h2a3 3 0 0 1 0 6h-2M7 3v2m4-2v2m4-2v2',menu:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',shift:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',stock:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l10 5',stats:'M3 3v18h18M8 17v-5m5 5V6m5 11V9',money:'M2 5h20v14H2zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 12h1m12 0h1',bill:'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 4h6m-6 4h3',arrow:'M9 5l7 7-7 7'}
const ico=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>'
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const money=n=>Number(n).toLocaleString('vi-VN')+' đ',day=x=>x.split('-').reverse().join('/'),tm=t=>new Date(t).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit'})
const btn=(action,label,cls='',id='')=>'<button type="button" data-action="'+action+'" data-id="'+esc(id)+'" class="'+cls+'">'+label+'</button>'
const head=(title,sub='',actions='')=>'<div class="cHead"><div><h1>'+title+'</h1><p>'+sub+'</p></div><div class="cActions">'+actions+'</div></div>'
const box=(title,content,more='')=>'<section class="cBox"><div class="cHead"><h2>'+title+'</h2>'+more+'</div>'+content+'</section>'
const line=(name,sub,right='')=>'<div class="cLine"><div><b>'+name+'</b>'+(sub?'<p>'+sub+'</p>':'')+'</div>'+right+'</div>'
const blank=s=>'<div class="cEmpty">'+s+'</div>',note=s=>'<div class="cNote">'+s+'</div>'
const quick=(id,t,s)=>btn('go','<span class="cIcon">'+ico(id)+'</span><span>'+t+'<small>'+s+'</small></span>'+ico('arrow'),'cQuick',id)
const field=(k,t,v='',kind='text',required=true)=>'<label>'+t+'<input name="'+k+'" type="'+kind+'" '+(kind==='number'?'min="0" max="99999999999" step="1" inputmode="numeric"':'maxlength="90"')+' value="'+esc(v)+'" '+(required?'required':'')+'></label>'
const area=(t,req=false)=>'<label class="wide">'+t+'<textarea name="note" maxlength="1500" '+(req?'required':'')+'></textarea></label>'
const select=(name,label,values)=>'<label>'+label+'<select name="'+name+'">'+values.map(v=>'<option>'+esc(v)+'</option>').join('')+'</select></label>'
const now=()=>Date.now(),loadDB=()=>get('counter',{rev:0,menu:[],shifts:[],orders:[]})
let db=loadDB(),page='home',cart={},period=today(),filter='Tất cả',search='',timer
const shift=()=>db.shifts.find(s=>!s.end),paid=orders=>orders.filter(o=>!o.voided),total=a=>a.reduce((s,x)=>s+x.total,0),forShift=s=>db.orders.filter(o=>o.shift===s.id),cash=s=>s.opening+total(paid(forShift(s)).filter(o=>o.method==='Tiền mặt'))
const amount=a=>a.reduce((s,x)=>s+x.qty,0)
function toast(s){clearTimeout(timer);document.querySelector('.cToast')?.remove();let x=make('div',s,'cToast');x.setAttribute('role','status');document.body.append(x);timer=setTimeout(()=>x.remove(),3500)}
function update(fn){
let latest=loadDB()
if(latest.rev!==db.rev){db=latest;dialog.close();render();alert('Dữ liệu vừa thay đổi ở tab khác. Kiểm tra lại trước khi lưu.');return false}
fn(latest);latest.rev++
if(!put('counter',latest))return false
db=latest;return true
}
function form(title,sub,html,submit,save){
dialog.innerHTML='<form><div class="cHead"><h2>'+title+'</h2><button type="button" class="plain" id="dismiss" aria-label="Đóng">✕</button></div><p>'+sub+'</p><div class="cForm">'+html+'</div><div class="cActions"><button class="solid">'+submit+'</button></div></form>'
el('dismiss').onclick=()=>dialog.close()
dialog.querySelector('form').onsubmit=e=>{e.preventDefault();let values=Object.fromEntries(new FormData(e.target));for(let k in values)values[k]=values[k].trim()
if([...e.target.elements].some(x=>x.required&&!x.disabled&&!values[x.name]))return alert('Vui lòng nhập đủ thông tin.')
if(save(values)!==false){dialog.close();render()}}
dialog.showModal()
}
function cards(orders,dayKey){
let a=paid(orders),b=get('book',[]).filter(d=>dateKey(d)===dayKey)
return '<div class="cCards">'+[['money','Doanh thu',money(total(a))],['bill','Đơn đã bán',a.length],['sale','Món đã bán',a.reduce((n,o)=>n+amount(o.items),0)],['stock','Phiếu nhập',b.length]].map(([k,t,v])=>'<div class="cBox cMetric"><i>'+ico(k)+'</i><div><small>'+t+'</small><strong>'+v+'</strong></div></div>').join('')+'</div>'
}
function orderList(orders,allow=false){
return orders.length?orders.map(o=>line('#'+String(o.no).padStart(4,'0')+' · '+tm(o.at)+' · '+esc(o.method)+(o.voided?' · Đã hủy':''),o.items.map(i=>i.qty+' × '+esc(i.name)).join(', ')+(o.note?' · '+esc(o.note):'')+(o.voided?'<br>Lý do hủy · '+esc(o.voided):''),'<b>'+money(o.total)+'</b>'+(allow&&!o.voided?btn('void','Hủy đơn','plain cDanger',o.id):''))).join(''):blank('Chưa có đơn bán hàng.')
}
function home(){
let s=shift(),last=db.shifts.find(x=>x.end),orders=db.orders.filter(o=>o.day===today())
return '<div class="hero"><div class="eyebrow">TASECO  /  F&amp;B &nbsp; · &nbsp; SGN '+day(today())+'</div><h1>Quầy QFB</h1><p>Khu check-in · Nhà ga T2 · Tân Sơn Nhất</p>'+btn(s?'go':'open',s?'Bán hàng ngay &nbsp; →':'Mở ca làm việc &nbsp; →','','sale')+'</div>'+cards(orders,today())+
'<div class="cSplit"><div>'+box('Ca làm việc',s?line(esc(s.name)+' · '+esc(s.staff),'Mở lúc '+tm(s.start)+' · '+day(s.day),btn('go','Chi tiết ca','','shift'))+line('Doanh thu ca',paid(forShift(s)).length+' đơn',money(total(paid(forShift(s))))):blank('Chưa mở ca. Nhập tên người trực và tiền đầu ca để bắt đầu bán hàng.'),'<span class="cPill '+(s?'':'off')+'">'+(s?'Đang mở':'Chưa mở ca')+'</span>')+
(last?box('Bàn giao gần nhất',line(esc(last.staff)+' → '+esc(last.next||'Ca sau'),tm(last.end)+' · '+day(last.endDay))+'<p class="cMemo">'+esc(last.note||'Không có ghi chú.')+'</p>'):'')+box('Đơn gần đây',orderList(orders.slice(0,4)),btn('go','Xem báo cáo','plain green','stats'))+'</div>'+
box('Thao tác nhanh',quick('sale','Bán hàng','Chọn món và ghi nhận thanh toán')+quick('stock','Nhập kho','Chụp phiếu, đối chiếu và xuất Excel')+quick('menu','Thực đơn','Thiết lập món, giá và tình trạng còn hàng')+quick('shift','Bàn giao ca','Kiểm tiền và ghi việc cần theo dõi'))+'</div>'
}
function menu(){
return head('Thực đơn','Giá bán tại quầy · VND',btn('new','＋ Thêm món','solid'))+box('Món tại quầy',db.menu.length?db.menu.map(i=>line(esc(i.name),esc(i.cat)+' · '+money(i.price),'<div class="cActions">'+btn('toggle',i.off?'Hết món · Bật lại':'Còn bán',i.off?'cDanger':'green',i.id)+btn('edit','Sửa','',i.id)+btn('delete','Xóa','plain cDanger',i.id)+'</div>')).join(''):blank('Chưa có món. Dùng “Thêm món” để nhập thực đơn và giá thực tế của QFB.'))+note('Giá mới áp dụng cho đơn tiếp theo. Đơn đã ghi nhận giữ nguyên giá lúc bán.')
}
function edit(item){
form(item?'Sửa món':'Thêm món','Nhập tên và giá bán thực tế tại quầy.',field('name','Tên món',item?.name)+field('cat','Nhóm món',item?.cat||'Đồ uống')+field('price','Giá bán (đ)',item?.price??'','number'),'Lưu món',v=>{
if(db.menu.some(m=>m.id!==item?.id&&normalized(m.name)===normalized(v.name)))return alert('Tên món đã có. Thêm kích cỡ vào tên nếu là món khác.'),false
return update(d=>{let x={name:v.name,cat:v.cat,price:+v.price};if(item)Object.assign(d.menu.find(i=>i.id===item.id),x);else d.menu.push({...x,id:uid(),off:false})})
})
}
function lines(){return db.menu.filter(i=>!i.off&&cart[i.id]>0).map(i=>({...i,qty:cart[i.id],total:i.price*cart[i.id]}))}
function choices(){return db.menu.filter(i=>!i.off&&(filter==='Tất cả'||filter===i.cat)&&normalized(i.name).includes(normalized(search))).map(i=>btn('plus','<small>'+esc(i.cat)+'</small>'+esc(i.name)+'<strong>'+money(i.price)+'</strong>','',i.id)).join('')||blank('Không có món phù hợp.')}
function sale(){
let s=shift(),items=lines(),cats=['Tất cả',...new Set(db.menu.map(x=>x.cat))]
if(!cats.includes(filter))filter=cats[0]
return head('Bán hàng',s?esc(s.staff)+' · '+esc(s.name):'Mở ca trước khi ghi nhận đơn.',(s?'':btn('open','Mở ca','solid'))+btn('go','Quản lý món','','menu'))+
'<div class="cSplit">'+box('Chọn món',db.menu.length?'<div class="cMenu" id="food">'+choices()+'</div>':blank('Thêm món và giá bán của quầy để tạo đơn.')+btn('new','＋ Thêm món','solid'),db.menu.length?'<div class="cActions"><input id="searchFood" type="search" aria-label="Tìm món" placeholder="Tìm món…" value="'+esc(search)+'"><select aria-label="Nhóm món" id="foodCat">'+cats.map(c=>'<option '+(c===filter?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select></div>':'')+
box('Đơn hiện tại',items.length?items.map(i=>line(esc(i.name),money(i.total),'<div class="cActions cQty">'+btn('minus','−','',i.id)+i.qty+btn('plus','＋','',i.id)+'</div>')).join('')+'<div class="cLine cTotal">Tổng tiền <span>'+money(total(items))+'</span></div>'+btn(s?'pay':'open',s?'Ghi nhận thanh toán':'Mở ca bán hàng','solid'):blank('Chạm vào món để thêm vào đơn.'),items.length?btn('clear','Bỏ đơn nháp','plain cDanger'):'')+'</div>'+(s?'<br>'+box('Đơn trong ca',orderList(forShift(s),true)):'')
}
function pay(){
let s=shift(),items=lines(),due=total(items)
if(!s||!items.length)return
form('Xác nhận đơn',amount(items)+' món · '+money(due)+' · Chỉ ghi sổ sau khi đã nhận tiền.',select('method','Thanh toán',['Tiền mặt','Chuyển khoản','Thẻ','Khác'])+field('received','Tiền khách đưa (đ)',due,'number')+'<div id="changeDue" class="wide"></div>'+area('Ghi chú đơn'),'Đã nhận '+money(due),v=>{
if(v.method==='Tiền mặt'&&+v.received<due)return alert('Tiền khách đưa chưa đủ.'),false
if(!update(d=>d.orders.unshift({id:uid(),no:d.orders.length+1,day:today(),at:now(),shift:s.id,staff:s.staff,items,total:due,method:v.method,note:v.note,received:v.method==='Tiền mặt'?+v.received:due})))return false
cart={};toast('Đã ghi đơn · '+money(due))
})
let f=dialog.querySelector('form'),amountIn=f.elements.received
f.oninput=()=>{let isCash=f.elements.method.value==='Tiền mặt';amountIn.disabled=!isCash;amountIn.parentElement.hidden=!isCash;el('changeDue').textContent=isCash?'Tiền trả lại · '+money(+amountIn.value-due):''};f.oninput()
}
function openShift(){
if(shift())return
form('Mở ca','Chỉ mở một ca tại một thời điểm trên trình duyệt này.',field('staff','Người trực')+field('name','Tên ca','Ca '+tm(now()))+field('opening','Tiền mặt đầu ca (đ)',0,'number')+area('Ghi chú đầu ca'),'Bắt đầu ca',v=>{
if(!update(d=>d.shifts.unshift({id:uid(),day:today(),start:now(),name:v.name,staff:v.staff,opening:+v.opening,begin:v.note})))return false
toast('Đã mở ca · '+v.staff)
})
}
function closeShift(){
let s=shift();if(!s)return
if(lines().length)return alert('Còn đơn nháp. Hoàn tất hoặc bỏ đơn nháp ở mục Bán hàng trước khi bàn giao.')
form('Đóng ca và bàn giao',esc(s.staff)+' · Tiền mặt dự kiến '+money(cash(s)),field('actual','Tiền mặt kiểm đếm (đ)','','number')+field('next','Bàn giao cho','', 'text',false)+'<div class="wide" id="diff"></div>'+area('Việc còn lại, hàng sắp hết, lý do lệch tiền'),'Xác nhận đóng ca',v=>{
if(+v.actual!==cash(s)&&!v.note)return alert('Hãy ghi chú lý do chênh lệch tiền mặt.'),false
if(!update(d=>Object.assign(d.shifts.find(x=>x.id===s.id),{actual:+v.actual,end:now(),endDay:today(),next:v.next,note:v.note})))return false
toast('Đã bàn giao · Chúc bạn tan ca vui vẻ!')
})
let f=dialog.querySelector('form');f.oninput=()=>el('diff').textContent='Chênh lệch · '+money(+f.elements.actual.value-cash(s))
}
function breakdown(orders){
return ['Tiền mặt','Chuyển khoản','Thẻ','Khác'].map(k=>line(k,'',money(total(paid(orders).filter(o=>o.method===k))))).join('')+line('Doanh thu',paid(orders).length+' đơn · '+orders.filter(o=>o.voided).length+' đã hủy','<strong>'+money(total(paid(orders)))+'</strong>')
}
function shifts(){
let s=shift(),closed=db.shifts.filter(s=>s.end)
return head('Ca trực & bàn giao','Theo dõi tiền mặt và việc cần chuyển cho ca sau.',s?btn('close','Đóng ca','solid'):btn('open','Mở ca','solid'))+
'<div class="cSplit"><div>'+box(s?esc(s.name)+' · '+esc(s.staff):'Chưa có ca mở',s?line('Bắt đầu',day(s.day)+' · '+tm(s.start),'<span class="cPill">Đang mở</span>')+(s.begin?note(esc(s.begin)):'')+breakdown(forShift(s))+line('Tiền mặt đầu ca','',money(s.opening))+line('Tiền mặt dự kiến','Đầu ca + đơn tiền mặt',money(cash(s))):blank('Mở ca để bắt đầu ghi đơn và theo dõi doanh thu.'))+(s?box('Đơn trong ca',orderList(forShift(s),true)):'')+'</div>'+
box('Sổ bàn giao',closed.length?closed.map(c=>'<details><summary>'+day(c.day)+' · '+esc(c.staff)+' · '+esc(c.name)+'</summary>'+line('Thời gian',tm(c.start)+' → '+tm(c.end)+' · '+day(c.endDay))+breakdown(forShift(c))+line('Tiền đếm',money(c.actual),'Lệch '+money(c.actual-cash(c)))+note('Bàn giao cho '+esc(c.next||'ca sau')+'<br><span class="cMemo">'+esc(c.note||'Không có ghi chú')+'</span>')+'</details>').join(''):blank('Ghi chú sẽ xuất hiện khi đóng ca.'))+'</div>'
}
function stats(){
let a=db.orders.filter(o=>o.day===period),items=new Map()
for(let o of paid(a))for(let i of o.items){let k=items.get(i.name)||[0,0];k[0]+=i.qty;k[1]+=i.total;items.set(i.name,k)}
return head('Báo cáo ngày','Giờ Việt Nam · Không tính đơn đã hủy','<input type="date" aria-label="Ngày báo cáo" id="reportDate" value="'+period+'">'+btn('export','Xuất Excel','solid'))+cards(a,period)+'<div class="cSplit">'+box('Món đã bán',items.size?[...items].sort((a,b)=>b[1][0]-a[1][0]).map(([k,v])=>line(esc(k),v[0]+' phần',money(v[1]))).join(''):blank('Chưa có món đã bán trong ngày.'))+box('Thanh toán',breakdown(a))+'</div><br>'+box('Nhật ký đơn',orderList(a))
}
async function excelDay(){
try{
let book=new ExcelJS.Workbook(),a=db.orders.filter(o=>o.day===period)
function sheet(n,h,rows){
let sh=book.addWorksheet(n,{views:[{state:'frozen',ySplit:1}]});sh.addRows([h,...rows]);sh.getRow(1).height=25
sh.getRow(1).eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF104C40'}}})
sh.columns.forEach(c=>{c.width=22});sh.getColumn(h.length).width=42
}
sheet('Tổng quan',['Ngày','Đơn đã bán','Đơn hủy','Doanh thu','Tiền mặt','Chuyển khoản','Thẻ','Khác'],[[day(period),paid(a).length,a.length-paid(a).length,total(paid(a)),...['Tiền mặt','Chuyển khoản','Thẻ','Khác'].map(k=>total(paid(a).filter(o=>o.method===k)))]])
sheet('Bán hàng',['Số đơn','Giờ','Người trực','Món','SL','Đơn giá','Doanh thu','Thanh toán','Trạng thái','Ghi chú'],a.flatMap(o=>o.items.map(i=>[o.no,tm(o.at),o.staff,i.name,i.qty,i.price,o.voided?0:i.total,o.method,o.voided?'Đã hủy':'Đã nhận',o.voided||o.note])))
sheet('Ca bắt đầu trong ngày',['Ca','Người trực','Giờ mở','Ngày đóng','Giờ đóng','Đầu ca','Dự kiến','Thực đếm','Chênh lệch','Bàn giao cho','Ghi chú'],db.shifts.filter(s=>s.day===period).map(s=>[s.name,s.staff,tm(s.start),s.end?day(s.endDay):'',s.end?tm(s.end):'',s.opening,cash(s),s.actual??'',s.end?s.actual-cash(s):'',s.next||'',s.note||s.begin||'']))
let aTag=document.createElement('a');aTag.href=URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));aTag.download='QFB-'+period+'.xlsx';aTag.click();setTimeout(()=>URL.revokeObjectURL(aTag.href),60000)
}catch{toast('Chưa tải được báo cáo, thử lại sau khi trang tải xong.')}
}
const moods=[
['Thần thái hạng thương gia','Đeo kính cho ngầu.','Thật ra đang soi xem ca sau tới chưa.'],
['Chuyên gia tranh thủ','Quầy vắng suốt 30 phút.','Vừa mở hộp cơm, khách xếp hàng tới T1.'],
['Máy quét chạy bằng cơm','Đã tăng độ kính 3 lần.','Vẫn chưa thấy ai nhắn “Để tui đổi ca cho”.'],
['Tổ bay về nhà','Ảnh hơi rung.','Tại hai đứa vừa nghe câu “Bàn giao xong rồi”.'],
['CEO trả lời tin nhắn','Tin nhắn “Mai làm sớm nha”.','Đã xem bằng mắt. Chưa xem bằng nick.'],
['Chuyến bay bị hoãn','Khách delay 2 tiếng.','Bữa trưa của tui delay từ sáng.'],
['Phòng kiểm định QFB','Nhìn xa thì thấy máy bay.','Nhìn gần thì thiếu đúng một cái nắp ly.'],
['Hai hành khách cuối cùng','Khách bay đi Singapore.','Tụi tui bay ra bãi giữ xe.']
]
let moodIndex=0,version=0
const face=i=>'<span aria-hidden="true" class="cFace f'+(i%4)+'"></span>'
function funLink(){
return '<button class="moodLink" data-action="random"><span>'+face(0)+face(1)+face(2)+face(3)+'</span><b>Bốc mood ca trực<small>Hôm nay bạn là ai ở QFB?</small></b>'+ico('arrow')+'</button>'
}
function memes(){
let a=moods[moodIndex]
return head('Bốc mood ca trực','Một chút giải lao ở T2. Bốc lại thoải mái, không ảnh hưởng sổ ca.',btn('random','↻ Bốc lại','solid'))+
'<div class="cSplit funGrid"><div class="cBox"><canvas width="900" height="1100" id="meme" aria-label="Meme nhân viên QFB"></canvas></div>'+
box('Chọn gương mặt','<div class="faces">'+moods.slice(0,4).map((m,i)=>btn('face',face(i),i===moodIndex%4?'chosen':'',i)).join('')+'</div><div class="cForm"><label class="wide">Câu mở đầu<input id="setup" maxlength="68" value="'+esc(a[1])+'"></label><label class="wide">Câu chốt<input id="punch" maxlength="82" value="'+esc(a[2])+'"></label></div><div class="cActions">'+btn('another','Đổi câu')+btn('picture','Tải meme PNG','solid')+'</div>'+note('Ảnh chibi lấy cảm hứng từ đồng đội QFB. Sửa lời cho đúng tình hình ca hôm nay rồi tải về máy.'))+'</div>'
}
function draw(){
let c=el('meme');if(!c)return
let ctx=c.getContext('2d'),img=new Image(),i=moodIndex%4,seq=++version
el('counter').querySelector('[data-action=picture]').disabled=true
img.onload=async()=>{
if(document.fonts){try{await Promise.all([650,700].map(w=>document.fonts.load(w+' 42px QfbInter','Quầy QFB Đổi ca Hết giờ ư ơ ệ')))}catch{}}
if(seq!==version||!c.isConnected)return
ctx.fillStyle='#103e36';ctx.fillRect(0,0,900,1100)
let w=img.width/2,h=img.height/2
ctx.drawImage(img,(i%2)*w+24,Math.floor(i/2)*h+24,w-48,h-48,0,0,900,900)
ctx.fillStyle='#103e36';ctx.fillRect(0,805,900,295)
ctx.fillStyle='#ffdd91';ctx.font='650 29px QfbInter, sans-serif';ctx.textAlign='center';ctx.fillText('QFB   ✦   '+moods[moodIndex][0].toUpperCase(),450,852,825)
function wrap(t,y,size,col){
let lines
do{ctx.font='700 '+size+'px QfbInter, sans-serif';lines=[''];for(let word of t.trim().split(/\s+/)){let j=lines.length-1,s=(lines[j]+' '+word).trim();if(ctx.measureText(s).width>825&&lines[j])lines.push(word);else lines[j]=s}size-=2}while(lines.length>2&&size>22)
ctx.fillStyle=col;lines.forEach((s,j)=>ctx.fillText(s,450,y+(j-(lines.length-1)/2)*(size+12),825))
}
wrap(el('setup').value,920,42,'#ffffff');wrap(el('punch').value,1030,48,'#ffdf9c')
root.querySelector('[data-action=picture]').disabled=false
}
img.onerror=()=>toast('Chưa tải được hình chibi. Vui lòng tải lại trang.')
img.src='team.png'
}
navItems.fun='Meme'
paths.fun='M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 14q4 6 8 0M9 9h.1M15 9h.1'
const warehouseHelp=el('help').onclick
el('help').onclick=()=>page==='stock'?warehouseHelp():modal('Quầy QFB · T2','Thêm món và giá trong Thực đơn, mở ca rồi ghi đơn ở Bán hàng. Khi hết ca, kiểm đếm tiền và ghi chú bàn giao trên cùng máy. Báo cáo tính theo ngày bán. Kho vẫn quản lý phiếu nhập riêng. Dữ liệu chỉ lưu trong trình duyệt này, hãy xuất báo cáo trước khi xóa dữ liệu trình duyệt.')
function render(){
links.innerHTML=Object.entries(navItems).map(([k,v])=>btn('go',ico(k)+v,k===page?'selected':'',k)).join('')
stock.hidden=page!=='stock';root.hidden=!stock.hidden
if(page==='stock')return
root.innerHTML=({home,sale,menu,shift:shifts,stats,fun:memes})[page]()+'<div class="cFooter">QFB · Taseco · T2 Tân Sơn Nhất &nbsp; / &nbsp; Dữ liệu lưu riêng trên trình duyệt này</div>'
if(page==='home')root.querySelector('.cSplit>div').insertAdjacentHTML('afterbegin',funLink())
if(page==='fun'){root.querySelectorAll('.faces button').forEach((b,i)=>b.setAttribute('aria-label',moods[i][0]));el('setup').oninput=el('punch').oninput=draw;draw()}
if(el('searchFood')){el('searchFood').oninput=e=>{search=e.target.value;el('food').innerHTML=choices()};el('foodCat').onchange=e=>{filter=e.target.value;el('food').innerHTML=choices()}}
if(el('reportDate'))el('reportDate').onchange=e=>{period=e.target.value||today();render()}
}
function go(k){page=k;render();window.scrollTo(0,0)}
function action(e){
let b=e.target.closest('button[data-action]');if(!b)return
let {action:k,id}=b.dataset
if(k==='go')return go(id)
if(k==='open')return openShift()
if(k==='close')return closeShift()
if(k==='pay')return pay()
if(k==='export')return excelDay()
if(k==='new'||k==='edit')return edit(db.menu.find(i=>i.id===id))
if(k==='delete'||k==='toggle'){
if(cart[id])return alert('Hãy bỏ món khỏi đơn nháp trước.')
if(k==='delete'&&!confirm('Xóa món khỏi thực đơn? Lịch sử bán vẫn được giữ.'))return
update(d=>{if(k==='delete')d.menu=d.menu.filter(i=>i.id!==id);else{let i=d.menu.find(i=>i.id===id);i.off=!i.off}})
}
if(k==='plus'||k==='minus')cart[id]=Math.max(0,(cart[id]||0)+(k==='plus'?1:-1))
if(k==='clear'&&confirm('Bỏ đơn nháp này?'))cart={}
if(k==='void')return form('Hủy đơn','Đơn vẫn còn trong nhật ký và được loại khỏi doanh thu.',area('Lý do hủy',true),'Xác nhận hủy',v=>update(d=>{let o=d.orders.find(o=>o.id===id);o.voided=v.note;o.voidTime=now()}))
if(k==='random'){moodIndex=(moodIndex+1+Math.floor(Math.random()*7))%8;return go('fun')}
if(k==='face')moodIndex=+id
if(k==='another')moodIndex=(moodIndex+4)%8
if(k==='picture'){let n=moodIndex+1;el('meme').toBlob(blob=>{if(!blob)return toast('Chưa tạo được ảnh. Hãy thử lại.');let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='QFB-mood-'+n+'.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)},'image/png');return}
render()
}
root.onclick=links.onclick=action
window.addEventListener('storage',e=>{if(e.key==='qfb2.counter'&&!dialog.open){db=loadDB();render()}})
window.addEventListener('pageshow',()=>{if(!dialog.open){db=loadDB();render()}})
render()
})()
