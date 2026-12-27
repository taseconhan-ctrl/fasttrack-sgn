(()=>{
 const id=x=>document.getElementById(x), side=id('ftSidebar'), menu=id('ftMenuToggle')
 const page=location.pathname.split('/').pop()||'index.html'
 const pickup=page==='ung-don-khach.html'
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
 #sgnPrefs{margin:8px 10px;padding:10px;border:1px solid #d6e1f1;border-radius:12px;color:#26477c;font:600 14px system-ui}
 #sgnPrefs summary{cursor:pointer;padding:5px}
 #sgnPrefs button{padding:8px;background:#e9f0fe;color:#204678;border:0;border-radius:8px;min-height:40px;margin-top:8px;cursor:pointer}
 html.sgnDark{color-scheme:dark;background:#101925}
 html.sgnDark body,html.sgnDark body #ftApp :is(#ftMain,#ftSidebar,.ft-content,.panel,.card,section,article,header,nav,details,table,td,th,tr,form,input,textarea,select,.ft-nav-link,.ft-topbar,#sgnPrefs){background:#172334!important;color:#edf3ff!important;border-color:#394e66!important}
 html.sgnDark body #ftApp :is(h1,h2,h3,h4,p,summary,label,small,.sub,.hint,.ft-nav-link span,td span,td strong,a:not(.btn)){color:#dceaff!important}
 html.sgnDark body #ftApp tr:hover td,html.sgnDark body #ftApp .ft-nav-link.active{background:#294462!important}
 html.sgnDark body #ftApp input::placeholder{color:#bbd3f3!important}
 #ftApp #ftMain [data-health]{background:#d5f8e6!important;color:#075139!important;border-radius:8px;padding:4px 7px;font-weight:700}
 #ftApp #ftMain [data-health="slow"]{color:#7a4600!important;background:#fff1c2!important}
 #ftApp #ftMain [data-health="error"]{color:#9a1622!important;background:#ffe1e2!important}
`
 document.head.append(css)
 if(!side||!menu)return
 // Add the authenticated overtime module to the shared sidebar.
 if(!side.querySelector('a[href="phieu-tang-ca.html"]')){
  const holder=document.createElement('div');holder.innerHTML="<a class=\"ft-nav-link\" href=\"phieu-tang-ca.html\" title=\"Phiếu tăng ca\" aria-label=\"Phiếu tăng ca\"><span class=\"ft-nav-icon\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" width=\"19\" height=\"19\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"5\" y=\"4\" width=\"14\" height=\"16\" rx=\"2\"/><path d=\"M9 4V2h6v2M9 9h6M9 13h6M9 17h4\"/></svg></span><span>Phiếu tăng ca</span></a>";
  const target=side.querySelector('a[href="xep-lich.html"]');
  if(target)target.before(holder.firstElementChild);else (side.querySelector('nav')||side).append(holder.firstElementChild);
 }
 const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}}
 const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
 const prefs=document.createElement('details');prefs.id='sgnPrefs'
  prefs.innerHTML='<summary>Tùy chỉnh giao diện</summary>'
  const dark=document.createElement('button');dark.type='button'
  function theme(on){document.documentElement.classList.toggle('sgnDark',on);dark.textContent=on?'Dùng giao diện sáng':'Dùng giao diện tối'}
  theme(read('sgn.night',false)===true)
  dark.onclick=()=>{const on=!document.documentElement.classList.contains('sgnDark');theme(on);write('sgn.night',on)}
  prefs.append(dark)
 ;(side.querySelector('nav')||side).append(prefs)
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
