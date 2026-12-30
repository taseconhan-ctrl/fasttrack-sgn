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

  const context=document.querySelector('.ft-topbar .ft-top-context');
  if(context&&page!=='qfb'){
   const brand=document.createElement('span');
   brand.className='ops-monogram';
   brand.setAttribute('aria-hidden','true');
   brand.innerHTML='FT<span>SGN</span>';
   context.before(brand);
  }
  if(root.dataset.sgnUi==='booking'){
   const icons=[
    'M5 19l4-1L20 7l-3-3L6 15z M14 7l3 3 M4 21h16',
    'M5 4h14v16H5z M8 9h8 M8 14l2 2 5-5',
    'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v5l3 2',
    'M14 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M19 8v6 M16 11h6'
   ];
   document.querySelectorAll('#bookingMain .workspace-choice').forEach((link,i)=>{
    if(!icons[i])return;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    svg.innerHTML='<path d="'+icons[i]+'"/>';
    link.prepend(svg);
    const title=link.querySelector('strong');
    if(title)title.textContent=['Soạn booking','Đối soát','Lịch sử','Khách phát sinh'][i];
   });
   const panel=id('staffProfile')?.closest('.panel');
   if(panel&&id('staff')&&id('phone')&&id('hotline')&&!new URLSearchParams(location.search).has('view')){
    const card=document.createElement('details');
    card.className='ops-profile';
    const summary=document.createElement('summary');
    summary.innerHTML='<span aria-hidden="true" class="ops-initial"></span><span><small>Nhân viên đang sử dụng</small><strong></strong></span><span class="ops-expand" aria-hidden="true"></span>';
    const message=document.createElement('p');
    message.className='ops-incomplete';message.setAttribute('role','status');
    panel.querySelector('h2')?.remove();
    card.append(summary,message,...panel.childNodes);panel.append(card);
    const name=summary.querySelector('strong'),initial=summary.querySelector('.ops-initial');
    let touched=false;
    function refreshProfile(){
     const label=id('staffProfile').value.trim(),staff=id('staff').value.trim();
     const hotline=id('phone').readOnly&&label==='Hotline';
     const complete=label&&staff&&id('hotline').value.trim()&&(hotline||id('phone').value.trim());
     name.textContent=label||staff||'Chọn nhân viên';
     initial.textContent=(label||staff||'FT').split(/\s+/).slice(-2).map(x=>x[0]).join('').toUpperCase();
     message.textContent=complete?'':'Kiểm tra tên và số liên hệ trước khi soạn booking.';
     message.hidden=!!complete;
     if(!complete)card.open=true;
     else if(!touched&&!card.contains(document.activeElement))card.open=false;
    }
    summary.addEventListener('click',e=>{
     touched=true;
     if(!message.hidden&&card.open)e.preventDefault();
    });
    card.addEventListener('input',()=>{touched=true;refreshProfile()});
    card.addEventListener('change',refreshProfile);
    document.querySelectorAll('a[href="#staffProfile"]').forEach(a=>a.addEventListener('click',()=>{touched=true;card.open=true}));
    const account=id('cloudAccountBar');
    if(account)new MutationObserver(refreshProfile).observe(account,{attributes:true,attributeFilter:['hidden'],childList:true,subtree:true});
    window.addEventListener('pageshow',refreshProfile);
    refreshProfile();
   }
  }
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

  if(page==='ung-don-khach'||page==='don-khach'){
   const drawer=document.createElement('dialog');
   drawer.className='ops-detail';
   drawer.setAttribute('aria-labelledby','ops-detail-title');
   drawer.innerHTML='<header><h2 id="ops-detail-title">Chi tiết booking</h2><button type="button" autofocus>Đóng</button></header><dl></dl>';
   document.body.append(drawer);
   const fields=drawer.querySelector('dl');
   let active;
   drawer.querySelector('button').onclick=()=>drawer.close();
   drawer.addEventListener('close',()=>{
    fields.replaceChildren();
    active=null;
   });
   const visible=el=>el?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!el.closest('[hidden],[aria-hidden=true],.ops-away');
   // Read rendered text and visible form values only. Never copy markup or link targets.
   function read(el){
    if(!visible(el))return '';
    if(el.matches('input[type=text],input[type=tel],input[type=time]'))return el.value;
    if(el.matches('select'))return el.selectedOptions[0]?.textContent||'';
    if(el.matches('input,button:not([data-edit]),svg,script,style,.ops-inspect'))return '';
    return Array.from(el.childNodes,node=>node.nodeType===3?node.textContent:node.nodeType===1?read(node):'').join(' ').trim();
   }
   function inspect(row){
    if(!visible(row))return;
    fields.replaceChildren();
    const quick=row.closest('.quick-table');
    const cells=quick?row.querySelectorAll('.quick-order,.quick-head strong,.quick-meta'):row.cells;
    for(const cell of cells){
     const label=quick?(cell.matches('.quick-order')?'Order':cell.matches('strong')?'Giờ · Khách':'Chuyến · Đối tác · Phụ trách'):cell.dataset.label||row.closest('table').tHead?.rows[0]?.cells[cell.cellIndex]?.textContent.trim();
     const value=read(cell);
     if(!label||!value||cell.hasAttribute('data-duty-hidden'))continue;
     const term=document.createElement('dt'),desc=document.createElement('dd');
     term.textContent=label;desc.textContent=value;
     fields.append(term,desc);
    }
    if(fields.childElementCount){active=row;drawer.showModal();drawer.scrollTop=0}
   }
   function decorate(){
    if(active&&(!visible(active)||!active.isConnected))drawer.close();
    for(const body of document.querySelectorAll('#arrivalRows,#departureRows,#cards :is(.desk,.worktable,.quick-table)>tbody')){
     let previous='';
     for(const row of body.rows){
      const list=body.id==='arrivalRows'||body.id==='departureRows';
      const guest=list?row.cells[3]:row.querySelector('.quick-meta,.person,[data-label="Họ tên khách"]');
      const flight=list?row.cells[2]:row.querySelector('.quick-meta b,.flight,[data-label="Flight"]');
      if(!guest||!flight){previous='';continue}
      const code=(flight.querySelector('input')?.value??flight.textContent).trim().toUpperCase();
      const key=/\d/.test(code)?code+'|'+(list?row.cells[4]?.textContent:row.querySelector('[data-label="Ngày"]')?.textContent||''):'';
      row.classList.toggle('ops-continuation',!!key&&key===previous);
      previous=key;
      if(guest.querySelector('.ops-inspect'))continue;
      const button=document.createElement('button');
      button.type='button';button.className='ops-inspect';
      button.setAttribute('aria-haspopup','dialog');
      button.setAttribute('aria-label','Xem chi tiết booking');
      button.onclick=e=>{e.stopPropagation();inspect(row)};
      guest.append(button);
     }
    }
   }
   for(const host of [id('cards'),id('arrivalRows'),id('departureRows')].filter(Boolean)){
    new MutationObserver(decorate).observe(host,{childList:true,subtree:true});
    host.addEventListener('change',decorate);
   }
   new MutationObserver(()=>{if(active&&!visible(active))drawer.close()})
    .observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden','class','style','aria-hidden']});
   decorate();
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
