// Browser smoke test with static fixtures only: never signs in, sends messages,
// writes bookings, talks to production APIs, or asserts real authenticated flows.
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
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://localhost');
  const p=path.resolve(root,'.'+decodeURIComponent(u.pathname));
  if(!p.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
  let content=await fs.readFile(p);
  if(p.endsWith('.html')){
   // Isolate the visual contract; no production scripts or real customer data.
   let html=content.toString().replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
   if(u.searchParams.has('legacy'))html=html.replace(/ data-sgn-ui="[^"]+"/,'').replace(/<link rel="stylesheet" href="[^"]*sgn-operations\.css[^"]*">/,'');
   content=html;
  }
  res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});res.end(content)
 }catch{res.writeHead(404);res.end('Not found')}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser,checks=0;
try {
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
 await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
 const page=await context.newPage();
 const fixture=async route=>{
  await page.evaluate(route=>{
   if(route.startsWith('ung-don-khach')){
    const app=document.getElementById('app');app.hidden=false;
    document.getElementById('loginRequired').hidden=true;
    document.getElementById('appLoading').hidden=true;
    if(route.includes('nhan-don'))app.classList.add('shift-work');
    const cards=document.getElementById('cards');
    if(cards){cards.hidden=false;cards.innerHTML='<div class="tablewrap deskWrap wide"><table class="desk worktable"><thead><tr><th>Giờ</th><th>Flight</th><th>Khách</th><th>Đối tác</th><th>Order</th><th>Trạng thái</th></tr></thead><tbody><tr><td>19:20</td><td>VN780</td><td>Demo Guest</td><td>DEMO</td><td>TEST01</td><td>Đã nhận</td></tr></tbody></table></div>'}
   }
   if(route==='phieu-tang-ca.html'){document.getElementById('loading').hidden=true;document.getElementById('app').hidden=false;}
  },route);
 };
 async function measure(route,width,legacy=false){
  await page.setViewportSize({width,height:width<800?844:900});
  const suffix=legacy?(route.includes('?')?'&legacy=1':'?legacy=1'):'';
  await page.goto(origin+'/'+route+suffix,{waitUntil:'load'});
  await fixture(route);
  return page.evaluate(()=>{
   const root=document.documentElement,body=getComputedStyle(document.body);
   const hidden=[...document.querySelectorAll('[hidden]')].filter(x=>getComputedStyle(x).display!=='none').map(x=>x.id||x.tagName);
   return {width:root.clientWidth,scroll:Math.max(root.scrollWidth,document.body.scrollWidth),
    font:body.fontFamily,bg:body.backgroundColor,token:getComputedStyle(root).getPropertyValue('--sgn-navy').trim(),
    menu:document.querySelector('.ft-sidebar')?getComputedStyle(document.querySelector('.ft-sidebar')).display:null,
    hidden, styles:[...document.styleSheets].filter(x=>x.href&&x.href.includes('sgn-operations.css')).length};
  });
 }
 for(const route of pages){
  for(const width of [390,1440]){
   const before=await measure(route,width,true),after=await measure(route,width);
   assert.equal(after.styles,1,route+' design stylesheet');
   assert.equal(after.token,'#142b45',route+' design tokens');
   assert.match(after.font,/SGN Inter/,route+' font');
   assert.equal(after.bg,'rgb(242, 245, 249)',route+' base canvas');
   assert.ok(after.scroll<=Math.max(width+4,before.scroll+4),route+' new document overflow at '+width+' ('+before.scroll+' -> '+after.scroll+')');
   assert.deepEqual(after.hidden.filter(x=>!before.hidden.includes(x)),[],route+' hidden element regression');
   if(before.menu==='none')assert.equal(after.menu,'none',route+' menu default');
   checks++;
   console.log('PASS',route,width,'px','overflow',before.scroll-width,'→',after.scroll-width);
  }
 }
 for(const route of ['index.html','soan-booking.html','don-khach.html','ung-don-khach.html?tab=nhan-don','phieu-tang-ca.html']){
  for(const width of [375,430,768,1024]){
   const before=await measure(route,width,true),after=await measure(route,width);
   assert.ok(after.scroll<=Math.max(width+4,before.scroll+4),route+' overflow '+width);
   assert.equal(after.token,'#142b45');
   checks++;
   console.log('PASS',route,width,'px');
  }
 }
 await context.close();
 console.log('Completed '+checks+' viewport smoke tests (static isolated fixtures).');
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve))}
