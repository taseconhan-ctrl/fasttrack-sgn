/* SGN Operations: display preferences and accessibility only. No booking or API writes. */
(()=>{
 const root=document.documentElement, id=k=>document.getElementById(k);
 if(!root.hasAttribute('data-sgn-ui'))return;
 const page=root.dataset.sgnUi==='qfb'?'qfb':(location.pathname.split('/').pop().replace(/\.html$/,'')||'index');
 root.dataset.page=page;
 const narrow=matchMedia('(max-width:900px)');
 const modes=['auto','compact','standard','comfortable'];
 let density='auto';
 try{const stored=localStorage.getItem('sgn.density');if(modes.includes(stored))density=stored}catch{}
 const picker=document.createElement('select');
 for(const [v,t] of [['auto','Theo thiết bị'],['compact','Gọn'],['standard','Tiêu chuẩn'],['comfortable','Thoáng']])picker.add(new Option(t,v));
 picker.value=density;
 function apply(){root.dataset.density=picker.value!=='auto'?picker.value:narrow.matches?'standard':'compact'}
 picker.addEventListener('change',()=>{apply();try{localStorage.setItem('sgn.density',picker.value)}catch{}});
 if(narrow.addEventListener)narrow.addEventListener('change',apply);else if(narrow.addListener)narrow.addListener(apply);
 apply();

 const labels={
  'ung-don-khach':{loginUsername:'Tên đăng nhập',loginPin:'PIN 4 chữ số',dateFilter:'Ngày phục vụ',search:'Tìm khách, chuyến bay hoặc mã đơn',editArrival:'Giờ đón hoặc tiễn',editGate:'Ống/Bãi',editFlight:'Chuyến bay',editGuest:'Họ tên khách',editAgency:'Đối tác',editTime:'Giờ phục vụ',editType:'Loại dịch vụ',editOrder:'Mã đơn',findJob:'Tìm đơn'},
  'don-khach':{search:'Tìm khách, chuyến bay, đối tác, mã đơn hoặc nhân viên',raw:'Dữ liệu booking',serviceDate:'Ngày phục vụ',filterDate:'Lọc theo ngày'},
  'soan-booking':{historySearch:'Tìm lịch sử booking'},
  'soan-booking-tu-do':{historySearch:'Tìm lịch sử booking'},
  'quan-ly-tai-khoan':{search:'Tìm tên hoặc tên đăng nhập'},
  qfb:{raw:'Văn bản nhận dạng phiếu xuất kho',find:'Tìm số phiếu, tên hàng hoặc mã hàng',scope:'Phạm vi báo cáo',period:'Kỳ báo cáo',query:'Tìm trong danh mục QFB'}
 };
 const accessible=(el,name)=>{
  if(!el||!el.matches('input,select,textarea,button')||el.labels?.length||el.hasAttribute('aria-label')||el.hasAttribute('aria-labelledby'))return;
  const preceding=el.previousElementSibling;
  const label=preceding?.tagName==='LABEL'?preceding:null;
  if(label&&el.id&&!label.htmlFor&&!label.querySelector('input,select,textarea'))label.htmlFor=el.id;
  else el.setAttribute('aria-label',name);
 };

 function setup(){
  const prefs=id('sgnPrefs')||document.querySelector('.ft-sidebar nav');
  if(prefs&&!prefs.querySelector('.ops-settings')){
   const label=document.createElement('label');
   label.className='ops-settings';label.append('Mật độ hiển thị',picker);prefs.append(label);
  }
  for(const [key,title] of Object.entries(labels[page]||{}))accessible(id(key),title);
  if(page==='soan-booking-tu-do')document.title='Soạn Booking tự do | Fast Track SGN';

  // Keep the existing two account views; explicit accessible control relationships.
  if(page==='quan-ly-tai-khoan'){
   const list=document.querySelector('.staff-table')?.closest('section'),history=id('accessHistoryPanel');
   if(list&&history&&!document.querySelector('.ops-nav')){
    const nav=document.createElement('div');nav.className='ops-nav';nav.setAttribute('role','group');nav.setAttribute('aria-label','Quản lý tài khoản');
    if(!list.id)list.id='opsAccountList';
    const panels=[list,history];
    const show=i=>panels.forEach((el,j)=>{el.classList.toggle('ops-away',i!==j);nav.children[j].setAttribute('aria-pressed',String(i===j))});
    ['Tài khoản','Lịch sử truy cập'].forEach((t,i)=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.setAttribute('aria-controls',panels[i].id);b.addEventListener('click',()=>show(i));nav.append(b)});
    list.before(nav);show(0);
   }
  }

  const schedule=id('schedule'),month=id('month');
  if(schedule&&month){
   const todayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'});
   const dayFormat=new Intl.DateTimeFormat('vi-VN',{timeZone:'UTC',weekday:'long',day:'numeric',month:'numeric'});
   const paint=()=>{
    const p=Object.fromEntries(todayFormat.formatToParts(new Date()).map(x=>[x.type,x.value]));
    const today=p.year+'-'+p.month+'-'+p.day;
    schedule.querySelectorAll('thead th').forEach(th=>{
     const day=Number(th.textContent.trim());
     if(!Number.isInteger(day)||day<1||day>31||!/^\d{4}-\d{2}$/.test(month.value))return;
     const key=month.value+'-'+String(day).padStart(2,'0');
     const date=new Date(key+'T12:00:00Z');
     if(Number.isNaN(date.getTime()))return;
     th.classList.toggle('ops-weekend',[0,6].includes(date.getUTCDay()));
     th.classList.toggle('ops-today',key===today);
     th.title=dayFormat.format(date);
    });
    schedule.querySelectorAll('select[data-day]').forEach(s=>{
     s.dataset.shift=s.value;
     if(!s.hasAttribute('aria-label'))s.setAttribute('aria-label',(s.closest('tr')?.cells[0]?.textContent.trim()||'Nhân viên')+', ngày '+s.dataset.day);
    });
   };
   new MutationObserver(paint).observe(schedule,{childList:true,subtree:true});
   schedule.addEventListener('change',paint);month.addEventListener('change',paint);paint();
  }
  if(page==='bao-cao'&&id('result')){
   const numbers=()=>id('result').querySelectorAll('td').forEach(td=>td.classList.toggle('ops-number',/^-?[\d., ]+%?$/.test(td.textContent.trim())));
   new MutationObserver(numbers).observe(id('result'),{subtree:true,childList:true});numbers();
  }

  // Only manage our own scroll-region attributes. Hidden and access-controlled content stays hidden.
  const scrollSelector='.tablewrap,.table-wrap,.deskWrap,.scroll,.preview';
  const managed=new WeakSet();
  let pending=false;
  const configureScroll=()=>{
   pending=false;
   document.querySelectorAll(scrollSelector).forEach(el=>{
    if(!el.querySelector('table')||el.closest('[hidden],.ops-away')||!el.getClientRects().length)return;
    const overflow=el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2;
    if(overflow&&!el.hasAttribute('tabindex')&&!el.hasAttribute('role')&&!el.hasAttribute('aria-label')&&!el.hasAttribute('aria-labelledby')){
     const heading=el.closest('section,.panel')?.querySelector('h2,h3')?.textContent.trim();
     el.tabIndex=0;el.setAttribute('role','region');el.setAttribute('aria-label',heading?'Bảng '+heading:'Bảng dữ liệu có thể cuộn');
     el.classList.add('ops-scroll-region');managed.add(el);
    }else if(!overflow&&managed.has(el)){
     el.removeAttribute('tabindex');el.removeAttribute('role');el.removeAttribute('aria-label');el.classList.remove('ops-scroll-region');managed.delete(el);
    }
   });
  };
  const queueScroll=()=>{if(!pending){pending=true;requestAnimationFrame(configureScroll)}};
  const container=document.querySelector('main')||document.body;
  new MutationObserver(queueScroll).observe(container,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  window.addEventListener('resize',queueScroll,{passive:true});
  picker.addEventListener('change',queueScroll);
  document.fonts?.ready.then(queueScroll);
  queueScroll();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();
