// Isolated UI smoke and interaction checks. This server strips all production
// scripts, never signs in, sends messages, writes bookings, or contacts production APIs.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright';
const root=process.cwd();
const pages=[
 'index.html','soan-booking.html','soan-booking-tu-do.html','don-khach.html',
 'ung-don-khach.html','ung-don-khach.html?tab=nhan-don','xep-lich.html',
 'quan-ly-tai-khoan.html','loc-khach-quoc-noi.html','bao-cao.html',
 'goi-y-phan-hoi.html','fasttrack-ai-agent.html','phieu-tang-ca.html',
 'bootstrap-managers.html','qfb/index.html','ui-shell-preview.html'
];
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://localhost');
  const p=path.resolve(root,'.'+decodeURIComponent(u.pathname));
  if(!p.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
  let content=await fs.readFile(p);
  if(p.endsWith('.html')){
   const legacy=u.searchParams.has('legacy');
   // Run only the presentation module and demo-only preview script.
   let html=content.toString().replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,script=>{
    if(legacy)return '';
    return /src=["'][^"']*assets\/js\/operations\.js\?v=/.test(script)
        ||(p.endsWith('ui-shell-preview.html')&&script.includes('const menuButtons='))?script:'';
   });
   if(legacy)html=html.replace(/ data-sgn-ui="[^"]+"/,'').replace(/<link rel="stylesheet" href="[^"]*(?:sgn-operations|\/operations)\.css[^"]*">/g,'');
   content=html;
  }
  res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});res.end(content);
 }catch{res.writeHead(404);res.end('Not found')}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser,checks=0,interactions=0;
try {
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.SGN_CHROMIUM?{executablePath:process.env.SGN_CHROMIUM}:{})});
 const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block',timezoneId:'Asia/Ho_Chi_Minh'});
 await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 const fixture=async route=>{
  await page.evaluate(route=>{
   const show=id=>{const x=document.getElementById(id);if(x)x.hidden=false};
   const hide=id=>{const x=document.getElementById(id);if(x)x.hidden=true};
   if(route.startsWith('ung-don-khach')){
    show('app');hide('loginRequired');hide('appLoading');
    const app=document.getElementById('app');
    if(route.includes('nhan-don')){app.classList.add('shift-work');show('shiftPanel')}
    else app.classList.add('list-compact');
    const cards=document.getElementById('cards');
    if(cards){
     cards.hidden=false;
     cards.innerHTML='<div class="tablewrap deskWrap wide"><table class="desk worktable"><thead><tr><th>Giờ</th><th>Flight</th><th>Khách</th><th>Đối tác</th><th>Order</th><th>Copy</th><th>Liên hệ</th><th>Trạng thái</th></tr></thead><tbody><tr class="pickup-color-priority"><td data-label="Giờ">19:20</td><td data-label="Flight">VN780</td><td data-label="Họ tên khách">DEMO GUEST WITH A LONG NAME (+5)</td><td data-label="Đối tác">DEMO PARTNER</td><td data-label="Order">TEST01 <a href="#fixture" class="sgn-order-link" aria-label="Mở đơn mẫu">↗</a><a class="sgn-order-link" hidden id="testHiddenOrder">Ẩn</a></td><td data-label="Copy"><div class="sgn-copy"><button type="button" id="testCopy">Copy</button></div></td><td data-label="Liên hệ"><div class="sgn-contact"><button type="button" id="testContact">WA</button></div></td><td data-label="Trạng thái">Đã nhận</td></tr></tbody></table></div>';
    }
   }
   if(route.startsWith('soan-booking')){
    const r=document.getElementById('results');
    r.innerHTML='<article class="booking"><h2>DEMO booking</h2><pre>ARRIVAL – 27/12 – TEST01 – DEMO GUEST WITH A LONG NAME – VN780 – 19:20</pre><div class="booking-copy-actions"><button type="button" id="testBookingCopy">Sao chép</button></div></article>';
   }
   if(route==='don-khach.html'){
    const rows=document.getElementById('arrivalRows');
    rows.innerHTML='<tr><td>DEMO PARTNER</td><td>Ống</td><td>VN780</td><td>DEMO GUEST WITH A LONG NAME (+5)</td><td>27/12</td><td>19:20</td><td>Normal Arv</td><td>TEST01</td><td>Nhân viên mẫu</td><td><button class="photo-mini" id="testPhoto" aria-label="Ảnh mẫu">Ảnh</button></td></tr>';
   }
   if(route==='xep-lich.html'){
    // This isolated page has no auth script or real data. Mirror the authorized visual state only.
    document.documentElement.classList.add('schedule-authorized');
    document.getElementById('month').value='2026-12';
    document.getElementById('schedule').innerHTML='<thead><tr><th>Nhân viên</th><th>1</th><th>2</th></tr></thead><tbody><tr><td>Nhân viên mẫu</td><td><select data-day="1" data-i="0"><option>A</option><option>B</option></select></td><td><select data-day="2" data-i="0"><option>C</option><option>OFF</option></select></td></tr></tbody>';
   }
   if(route==='phieu-tang-ca.html'){hide('loading');show('app')}
   if(route==='loc-khach-quoc-noi.html'||route==='goi-y-phan-hoi.html')show('aiMain');
   if(route==='goi-y-phan-hoi.html'){show('results')}
   if(route==='bao-cao.html'||route==='fasttrack-ai-agent.html')show('panel');
   if(route==='qfb/index.html'){show('stockroom')}
  },route);
 };
 async function measure(route,width,legacy=false){
  await page.setViewportSize({width,height:width<800?844:900});
  const suffix=legacy?(route.includes('?')?'&legacy=1':'?legacy=1'):'';
  await page.goto(origin+'/'+route+suffix,{waitUntil:'load'});
  await fixture(route);
  if(!legacy)await page.waitForFunction(()=>!!document.documentElement.dataset.density);
  return page.evaluate(()=>{
   const root=document.documentElement,body=getComputedStyle(document.body);
   const hidden=[...document.querySelectorAll('[hidden]')].filter(x=>getComputedStyle(x).display!=='none').map(x=>x.id||x.tagName);
   const sidebar=document.querySelector('.ft-sidebar');
   return {width:root.clientWidth,scroll:Math.max(root.scrollWidth,document.body.scrollWidth),
    font:body.fontFamily,bg:body.backgroundColor,token:getComputedStyle(root).getPropertyValue('--sgn-navy').trim(),
    menu:sidebar?getComputedStyle(sidebar).display:null,hidden,
    styles:[...document.styleSheets].filter(x=>x.href&&x.href.includes('sgn-operations.css')).length};
  });
 }
 async function checkHit(selector,label){
  const target=page.locator(selector);
  assert.equal(await target.count(),1,label);
  const r=await target.evaluate(el=>{const s=getComputedStyle(el);return {height:parseFloat(s.minHeight),width:parseFloat(s.minWidth),rect:el.getBoundingClientRect().height,visibility:s.visibility}});
  assert.ok(r.height>=44,label+' target min height '+JSON.stringify(r));
  assert.ok(r.rect>=43&&r.visibility==='visible',label+' visible hit area '+JSON.stringify(r));
  interactions++;
 }
 // Profile uses only the current form controls. Exercise asynchronous autofill and manual edits.
 for(const width of [375,390,402,430,1363]){
  await page.setViewportSize({width,height:844});
  await page.goto(origin+'/soan-booking.html');
  const card=page.locator('.ops-profile');
  assert.equal(await card.evaluate(el=>el.open),true);
  await page.evaluate(()=>{
   for(const id of ['staffProfile','staff','phone','hotline'])
    document.getElementById(id).value=id.startsWith('staff')?'Demo Staff':'000000000';
   document.getElementById('cloudAccountBar').hidden=false;
  });
  assert.equal(await card.evaluate(el=>el.open),false);
  assert.equal(await page.locator('.workspace-choice>svg').count(),4);
  assert.equal(await page.locator('#raw').evaluate(el=>getComputedStyle(el).fontSize),'16px');
  const run=await page.locator('#run').boundingBox();
  assert.ok(run&&run.y+run.height<670&&run.height>=44,JSON.stringify(run));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await page.locator('.ops-monogram>span').evaluate(el=>getComputedStyle(el).color),'rgb(237, 216, 161)');
  const originalTheme=await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  await page.evaluate(()=>document.documentElement.classList.add('sgnDark'));
  assert.notEqual(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),originalTheme);
  assert.equal(await page.locator('#run').isVisible(),true);
  await page.evaluate(()=>document.documentElement.classList.remove('sgnDark'));
  interactions+=2;
  await card.locator('summary').click();
  await page.locator('#phone').fill('');
  assert.ok(await card.locator('.ops-incomplete').isVisible());
  await card.locator('summary').click();
  assert.equal(await card.evaluate(el=>el.open),true);
  await page.locator('#phone').fill('000000000');
  await card.locator('summary').click();
  assert.equal(await card.evaluate(el=>el.open),false);
  await page.reload();
  await page.evaluate(()=>{
   for(const id of ['staffProfile','staff','phone'])document.getElementById(id).readOnly=true;
   document.getElementById('staffProfile').value=document.getElementById('staff').value='Hotline';
   document.getElementById('cloudAccountBar').hidden=false;
  });
  assert.equal(await card.evaluate(el=>el.open),false);
  assert.equal(await page.locator('#phone').evaluate(el=>el.readOnly),true);
  interactions+=12;
 }
 // Exercise the actual list renderer with local rows only, omitting all cloud and write handlers.
 const source=await fs.readFile('don-khach.html','utf8');
 const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)+1));
 for(const width of [375,1363]){
  await measure('don-khach.html',width);
  await page.addScriptTag({content:[
   'const $=id=>document.getElementById(id),STAFF=[],sgnFrame=f=>f;',
   section('const esc=', '\n'),
   section('function mins','for(const id of ["arrivalRows","departureRows"])'),
   section('function render(){','function save()'),
   section('function refilter()', '$("copyArrival").onclick'),
   'const data=Array.from({length:203},(_,i)=>["",i===1?"YY202":"XX101","",i===0?"07:00":i===1?"08:00":"09:00","Departure Domestic","","",i<3?sgnToday():"2000-01-01"]);render();'
  ].join('\n')});
  const rows=page.locator('#departureRows tr');
  assert.equal(await rows.count(),3);
  assert.deepEqual(await rows.locator('.dk-flight').allTextContents(),['XX101','XX101','YY202']);
  assert.equal(await rows.nth(1).locator('select').getAttribute('data-staff'),'2');
  await page.locator('#listMode').selectOption('time');
  assert.deepEqual(await rows.locator('.dk-flight').allTextContents(),['XX101','YY202','XX101']);
  await page.locator('#clearDate').click();
  assert.equal(await rows.count(),100);
  await page.locator('#departureRowsPager button').last().click();
  await page.locator('#departureRowsPager button').last().click();
  assert.equal(await rows.count(),3);
  interactions+=6;
 }
 for(const route of pages){
  for(const width of [375,390,430,768,1024,1440]){
   const before=await measure(route,width,true),after=await measure(route,width);
   assert.equal(after.styles,1,route+' design stylesheet');
   if(['goi-y-phan-hoi.html','loc-khach-quoc-noi.html'].includes(route)){
    const logo=page.locator('.ft-topbar .ops-monogram');
    assert.equal(await logo.count(),1);
    assert.equal(await logo.isVisible(),true);
    assert.equal(await logo.textContent(),'FTSGN');
    interactions+=3;
   }
   if(['soan-booking.html','don-khach.html','ung-don-khach.html','quan-ly-tai-khoan.html','fasttrack-ai-agent.html','phieu-tang-ca.html'].includes(route)){
    const header=page.locator('.ft-topbar,header.top,main>header').first();
    assert.equal(await header.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)',route);
    const sidebar=page.locator('.ft-sidebar').first();
    if(await sidebar.count())assert.equal(await sidebar.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(24, 38, 36)',route);
   }
   assert.equal(after.token,route.startsWith('qfb/')?'#142b45':'#182624',route+' design tokens');
   assert.match(after.font,/SGN Inter/,route+' font');
   assert.equal(after.bg,route.startsWith('qfb/')?'rgb(242, 245, 249)':'rgb(244, 246, 245)',route+' base canvas');
   assert.ok(after.scroll<=Math.max(width+4,before.scroll+4),route+' new document overflow at '+width+' ('+before.scroll+' -> '+after.scroll+')');
   assert.deepEqual(after.hidden.filter(x=>!before.hidden.includes(x)),[],route+' hidden element regression');
   if(before.menu==='none')assert.equal(after.menu,'none',route+' menu default');
   if(after.scroll>width+4)console.warn('Existing overflow requires review',route,width,after.scroll-width);
   if(width<=768){
    if(route.startsWith('ung-don-khach')){
     await checkHit('#testCopy',route+' Copy');await checkHit('#testContact',route+' contact');
     assert.equal(await page.locator('#testHiddenOrder').isVisible(),false,'Missing order URLs stay hidden');
    }
    if(route==='don-khach.html')await checkHit('#testPhoto','Photo action');
    if(route.startsWith('soan-booking'))await checkHit('#testBookingCopy','Booking copy');
    if(route==='xep-lich.html')await checkHit('#schedule select[data-day="1"]','Schedule edit');
   }
   checks++;
   console.log('PASS',route,width,'px','overflow',before.scroll-width,'→',after.scroll-width);
  }
 }

 // Exercise the real display-only module using fake data.
 for(const width of [375,1440]){
  for(const route of ['don-khach.html','ung-don-khach.html?tab=nhan-don']){
   await measure(route,width);
   const trigger=page.locator('.ops-inspect').first();
   await trigger.evaluate(el=>{
    const row=el.closest('tr');
    const copy=row.cloneNode(true);
    copy.querySelector('.ops-inspect').remove();
    copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
    row.after(copy);
    const hidden=document.createElement('span');
    hidden.hidden=true;hidden.textContent='RESTRICTED';row.cells[0].append(hidden);
   });
   await page.waitForSelector('.ops-continuation',{state:'attached'});
   await trigger.click();
   const dialog=page.locator('.ops-detail');
   assert.ok(await dialog.isVisible());
   assert.equal((await dialog.boundingBox()).width,Math.min(width,450));
   interactions++;
   assert.match(await dialog.innerText(),/VN780/);
   assert.doesNotMatch(await dialog.innerText(),/RESTRICTED/);
   assert.equal(await dialog.locator('input,select,a,textarea').count(),0);
   await page.keyboard.press('Escape');
   assert.equal(await dialog.isVisible(),false);
   assert.ok(await trigger.evaluate(el=>el===document.activeElement));
   await trigger.click();
   await trigger.evaluate(el=>el.closest('table').hidden=true);
   await dialog.waitFor({state:'hidden',timeout:2000});
   interactions+=7;
  }
 }
 await measure('xep-lich.html',768);
 const shift=page.locator('#schedule select[data-day="1"]');
 await page.waitForFunction(()=>document.querySelector('#schedule select[data-day="1"]')?.dataset.shift==='A');
 await shift.selectOption('B');
 await page.waitForFunction(()=>document.querySelector('#schedule select[data-day="1"]')?.dataset.shift==='B');
 assert.equal(await shift.getAttribute('aria-label'),'Nhân viên mẫu, ngày 1');
 interactions+=2;

 await measure('don-khach.html',375);
 const prefs=page.locator('.ops-settings select');
 assert.equal(await prefs.count(),1);
 await prefs.evaluate(el=>{el.value='comfortable';el.dispatchEvent(new Event('change',{bubbles:true}))});
 await page.waitForFunction(()=>document.documentElement.dataset.density==='comfortable');
 await page.reload({waitUntil:'load'});
 assert.equal(await page.locator('html').getAttribute('data-density'),'comfortable');
 await page.locator('.ops-settings select').evaluate(el=>{el.value='auto';el.dispatchEvent(new Event('change',{bubbles:true}))});
 assert.equal(await page.locator('html').getAttribute('data-density'),'standard');
 interactions+=3;

 await measure('ung-don-khach.html',375);
 for(const id of ['loginUsername','loginPin','dateFilter','search']){
  assert.equal(await page.locator('#'+id).evaluate(el=>!!(el.labels?.length||el.getAttribute('aria-label')||el.getAttribute('aria-labelledby'))),true,'Accessible label '+id);
  interactions++;
 }
 await measure('quan-ly-tai-khoan.html',768);
 const accountNav=page.locator('.ops-nav');
 assert.equal(await accountNav.count(),1);
 const history=accountNav.getByRole('button',{name:'Lịch sử truy cập'});
 await history.evaluate(el=>el.click());
 assert.equal(await history.getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('#accessHistoryPanel').evaluate(el=>el.classList.contains('ops-away')),false);
 await accountNav.getByRole('button',{name:'Tài khoản'}).evaluate(el=>el.click());
 assert.equal(await page.locator('#accessHistoryPanel').evaluate(el=>el.classList.contains('ops-away')),true);
 interactions+=2;

 for(const width of [375,1440]){
  await measure('ui-shell-preview.html',width);
  const sidebar=page.locator('#previewSidebar'),toggle=page.locator(width===375?'#mobileMenu':'#sidebarToggle');
  assert.equal(await sidebar.isVisible(),false,'Preview starts closed');
  await toggle.click();
  assert.equal(await sidebar.isVisible(),true,'Preview opens');
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await page.keyboard.press('Escape');
  assert.equal(await sidebar.isVisible(),false,'Escape closes preview');
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  interactions+=4;
 }
 assert.deepEqual(errors,[],'Unexpected presentation script errors');
 await context.close();
 console.log('Completed '+checks+' viewport smoke checks and '+interactions+' interaction assertions (isolated fixtures).');
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve))}
