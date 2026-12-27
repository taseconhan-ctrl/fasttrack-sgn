(()=>{
 const root=document.documentElement, id=k=>document.getElementById(k)
 const page=location.pathname.split('/').pop().replace(/\.html$/,'')||'index'
 root.dataset.page=page
 const narrow=matchMedia('(max-width:900px)')
 let density
 try{density=localStorage.getItem('sgn.density')}catch{}
 const picker=document.createElement('select')
 for(const [v,t] of [['auto','Theo thiết bị'],['compact','Gọn'],['standard','Tiêu chuẩn'],['comfortable','Thoáng']])picker.add(new Option(t,v))
 picker.value=density||'auto'
 function apply(){root.dataset.density=picker.value&&picker.value!=='auto'?picker.value:narrow.matches?'standard':'compact'}
 picker.onchange=()=>{apply();try{localStorage.setItem('sgn.density',picker.value)}catch{}}
 narrow.addEventListener('change',apply);apply()
 function setup(){
 const prefs=id('sgnPrefs')||document.querySelector('.ft-sidebar nav')
 if(prefs){const label=document.createElement('label');label.className='ops-settings';label.append('Mật độ hiển thị',picker);prefs.append(label)}
 for(const [key,title] of Object.entries({search:'Tìm khách, chuyến bay, đối tác hoặc mã đơn',raw:'Dữ liệu booking',serviceDate:'Ngày phục vụ',filterDate:'Lọc theo ngày',findJob:'Tìm đơn'})){
 const el=id(key);if(el&&!el.labels?.length&&!el.hasAttribute('aria-label'))el.setAttribute('aria-label',title)
 }
 if(page==='soan-booking-tu-do')document.title='Soạn Booking tự do | Fast Track SGN'
 if(page==='quan-ly-tai-khoan'){
 const list=document.querySelector('.staff-table')?.closest('section'),history=id('accessHistoryPanel')
 if(list&&history){
 const nav=document.createElement('div');nav.className='ops-nav';nav.setAttribute('role','group');nav.setAttribute('aria-label','Quản lý tài khoản')
 const show=i=>{[list,history].forEach((el,j)=>{el.classList.toggle('ops-away',i!==j);nav.children[j].setAttribute('aria-pressed',String(i===j))})}
 ;['Tài khoản','Lịch sử truy cập'].forEach((t,i)=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=()=>show(i);nav.append(b)})
 list.before(nav);show(0)
 }
 }
 const schedule=id('schedule')
 if(schedule&&id('month')){
 const paint=()=>{
 const now=new Date()
 schedule.querySelectorAll('thead th').forEach(th=>{
 const day=Number(th.textContent);if(!day)return
 const date=new Date(id('month').value+'-'+String(day).padStart(2,'0')+'T12:00:00')
 th.classList.toggle('ops-weekend',[0,6].includes(date.getDay()))
 th.classList.toggle('ops-today',date.toDateString()===now.toDateString())
 th.title=date.toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'numeric'})
 })
 schedule.querySelectorAll('select[data-day]').forEach(s=>{
 s.dataset.shift=s.value;s.setAttribute('aria-label',s.closest('tr').cells[0].textContent+', ngày '+s.dataset.day)
 })
 }
 new MutationObserver(paint).observe(schedule,{childList:true,subtree:true});schedule.addEventListener('change',paint);paint()
 }
 if(page==='bao-cao'&&id('result')){
 const numbers=()=>id('result').querySelectorAll('td').forEach(td=>td.classList.toggle('ops-number',/^-?[\d., ]+%?$/.test(td.textContent.trim())))
 new MutationObserver(numbers).observe(id('result'),{subtree:true,childList:true});numbers()
 }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup()
})()
