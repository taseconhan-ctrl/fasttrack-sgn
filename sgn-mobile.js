(()=>{
 const id=x=>document.getElementById(x), side=id('ftSidebar'), menu=id('ftMenuToggle')
 const page=location.pathname.split('/').pop()||'index.html'
 const landing=page==='index.html', pickup=page==='ung-don-khach.html'
 const shift=pickup&&new URLSearchParams(location.search).get('tab')==='nhan-don'
 const css=document.createElement('style')
 css.textContent=`
 html body:not(.staff-authenticated) #ftApp #ftMain .ft-topbar:has(+ .ft-content #staffAuthPanel){display:none!important}
 #staffAuthPanel:before{content:"FAST TRACK SGN";display:block;font:700 13px system-ui;letter-spacing:1.5px;color:#3159a2;margin:0 0 14px}
 body.staff-authenticated #staffAuthPanel:before{display:none}
 html body #ftApp #ftMain #loginRequired:not([hidden]){max-width:440px!important;width:calc(100% - 24px)!important;margin:32px auto!important;text-align:left!important;border-radius:16px!important;padding:20px!important}
 #loginRequired form{display:grid!important;grid-template-columns:1fr!important;gap:12px}
 #loginRequired input{font-size:16px!important;width:100%!important;box-sizing:border-box}
 #loginRequired button{min-height:44px}
 body:has(#loginRequired:not([hidden])) :is(#ftSidebar,#ftMenuToggle,#pickupServerClock,#ftSidebarLogout){display:none!important}
 body:has(#loginRequired:not([hidden])) #ftMain{margin-left:0!important;width:100%!important}
 #sgnDock{display:none}
 #sgnPrefs{margin:8px 10px;padding:10px;border:1px solid #d6e1f1;border-radius:12px;color:#26477c;font:600 14px system-ui}
 #sgnPrefs summary{cursor:pointer;padding:5px}
 #sgnPrefs button{padding:8px;background:#e9f0fe;color:#204678;border:0;border-radius:8px;min-height:40px;margin-top:8px;cursor:pointer}
 #sgnPrefs div{display:flex;justify-content:space-between;align-items:center;gap:4px}
 html.sgnDark{color-scheme:dark;background:#101925}
 html.sgnDark body,html.sgnDark body #ftApp :is(#ftMain,#ftSidebar,.ft-content,.panel,.card,section,article,header,nav,details,table,td,th,tr,form,input,textarea,select,.ft-nav-link,.ft-topbar,#sgnPrefs),html.sgnDark #sgnDock{background:#172334!important;color:#edf3ff!important;border-color:#394e66!important}
 html.sgnDark body #ftApp :is(h1,h2,h3,h4,p,summary,label,small,.sub,.hint,.ft-nav-link span,td span,td strong,a:not(.btn)){color:#dceaff!important}
 html.sgnDark body #ftApp tr:hover td,html.sgnDark body #ftApp .ft-nav-link.active{background:#294462!important}
 html.sgnDark body #ftApp input::placeholder,html.sgnDark #sgnDock :is(button,a){color:#bbd3f3!important}
 #ftApp #ftMain [data-health]{background:#d5f8e6!important;color:#075139!important;border-radius:8px;padding:4px 7px;font-weight:700}
 #ftApp #ftMain [data-health="slow"]{color:#7a4600!important;background:#fff1c2!important}
 #ftApp #ftMain [data-health="error"]{color:#9a1622!important;background:#ffe1e2!important}
 @media(max-width:760px){
 body:has(#sgnDock:not([hidden])){padding-bottom:calc(70px + env(safe-area-inset-bottom))!important}
 body:has(#sgnDock:not([hidden])) #ftMain .ft-content{padding-bottom:calc(76px + env(safe-area-inset-bottom))!important}
 body:has(#ftApp.ft-mobile-open) #sgnDock,body:has(dialog[open]) #sgnDock{display:none!important}
 #sgnDock:not([hidden]){display:flex;position:fixed;inset:auto 0 0;z-index:950;background:#fff;border-top:1px solid #d4dfef;box-shadow:0 -3px 12px #0b255811;padding:5px 6px calc(5px + env(safe-area-inset-bottom))}
 #sgnDock :is(a,button){box-sizing:border-box;flex:1;display:grid;place-items:center;align-content:center;gap:2px;text-decoration:none;color:#334b70;font:600 12px system-ui;min-height:50px;background:none;border:0;padding:2px;border-radius:10px}
 #sgnDock svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
 #sgnDock [aria-current=page]{background:#dceaff;color:#113f8f}
 html.sgnDark #sgnDock [aria-current=page]{background:#305181}
 body:has(input:focus,textarea:focus) #sgnDock{display:none}
 }`
 document.head.append(css)
 if(!side||!menu)return
 const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}}
 const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
 const dock=document.createElement('nav');dock.id='sgnDock';dock.setAttribute('aria-label','Điều hướng nhanh');dock.hidden=true
 const prefs=document.createElement('details');prefs.id='sgnPrefs'
 const defs=[
 ['Danh sách','don-khach.html','M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1'],
 ['Nhận đơn','ung-don-khach.html?tab=nhan-don&view=list','M5 4h14v16H5zM9 12h6M12 9v6'],
 ['Đã nhận','ung-don-khach.html?tab=nhan-don&view=accepted','M4 12l5 5L20 6'],
 ['Menu','','M3 6h18M3 12h18M3 18h18']]
 let order=read('sgn.nav.order',[0,1,2,3])
 if(!Array.isArray(order)||[...order].sort().join()!=='0,1,2,3')order=[0,1,2,3]
 function refresh(){
  const approved=id('acceptedTab')?.getAttribute('aria-selected')==='true'
  const cur=shift?(approved?2:1):page==='don-khach.html'?0:-1
  dock.querySelectorAll('[data-key]').forEach(a=>a.setAttribute('aria-current',+a.dataset.key===cur?'page':'false'))
  dock.hidden=landing?!document.body.classList.contains('staff-authenticated'):pickup?!!id('app')?.hidden:false
 }
 function paint(){
  dock.replaceChildren();prefs.innerHTML='<summary>Tùy chỉnh giao diện</summary>'
  const dark=document.createElement('button');dark.type='button'
  function theme(on){document.documentElement.classList.toggle('sgnDark',on);dark.textContent=on?'Dùng giao diện sáng':'Dùng giao diện tối'}
  theme(read('sgn.night',false)===true)
  dark.onclick=()=>{const on=!document.documentElement.classList.contains('sgnDark');theme(on);write('sgn.night',on)}
  prefs.append(dark)
  order.forEach((k,i)=>{
   const [name,url,path]=defs[k],a=document.createElement(url?'a':'button')
   a.dataset.key=k;a.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'+name
   if(url)a.href=url
   else{a.type='button';a.onclick=e=>{e.stopPropagation();menu.click()}}
   if(shift&&(k===1||k===2))a.onclick=e=>{e.preventDefault();id(k===1?'pickupListTab':'acceptedTab')?.click();history.replaceState(null,'',url);refresh()}
   dock.append(a)
   const row=document.createElement('div');row.textContent=name
   if(i){const move=document.createElement('button');move.type='button';move.textContent='↑ Lên';move.setAttribute('aria-label','Đưa '+name+' lên')
    move.onclick=()=>{order.splice(i,1);order.splice(i-1,0,k);write('sgn.nav.order',order);paint()};row.append(move)}
   prefs.append(row)
  })
  refresh()
 }
 ;(side.querySelector('nav')||side).append(prefs);document.body.append(dock);paint()
 for(const el of [id('acceptedTab'),pickup?id('app'):null,document.body].filter(Boolean))
 new MutationObserver(refresh).observe(el,{attributes:true,attributeFilter:['aria-selected','hidden','class']})
 if(pickup){
  const clock=id(shift?'lastPull':'pickupServerClock')
  if(clock){
   function health(){
    const t=Date.parse(clock.dateTime),age=Date.now()-t
    clock.dataset.health=clock.dataset.stale||!navigator.onLine||age>180000?'error':!Number.isFinite(t)||age>60000?'slow':'ok'
   }
   new MutationObserver(health).observe(clock,{childList:true,attributes:true,attributeFilter:['data-stale']})
   health();setInterval(health,15000);window.addEventListener('offline',health);window.addEventListener('online',health)
  }
 }
})()
