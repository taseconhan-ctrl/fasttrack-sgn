// Run from repo root with Node 24, Playwright, SGN_CHROMIUM and Python/openpyxl.
// All URLs are intercepted. No real session, guest data, Google or Taseco writes.
import fs from 'node:fs';
import {createRequire,stripTypeScriptTypes} from 'node:module';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import * as model from '../supabase/functions/shared/ds.js';
const {chromium}=createRequire(import.meta.url)('playwright');
const read=p=>fs.readFileSync(p,'utf8');
const date='2030-01-01',out=process.env.DS_OUT||'/tmp';
const fixtures=[
 ['LINKCARE','Arrival FULL','AA101','09:00','PS','08:00'],
 ['THRYVE','Arrival','BB102','08:30'],
 ['Focus','Arrival','AA101','10:00'],
 ['Phước Quang','Departure FULL','CC103','12:00'],
 ['Dragon Pass','Departure Domestic','DD104','11:00'],
 ['TEST','Departure FULL','EE104','13:00'],
 ['TEST','Arrival Domestic','FF105','11:00'],
 ['TEST','Arrival FULL','GG106','14:00'],
 ['TEST','Arrival','HH107','15:00']
].map(([agency,service_type,flight,service_time,parking_gate,estimated_arrival_time],i)=>({
 id:'00000000-0000-0000-0000-'+String(i+1).padStart(12,'0'),service_date:date,agency,service_type,flight,service_time,parking_gate,estimated_arrival_time,order_id:String(i+1).padStart(6,'0'),guest_name:'Demo '+i+(i===0?' (+2)':''),responsible_staff:i===0?'SGN - Thanh Hùng':'',pnr:'SHARED',source_conflict:i===7,export_note:i===3?'DEMO NOTE':''
}));
const list=[...fixtures,fixtures[0],{...fixtures[7],id:'00000000-0000-0000-0000-000000000099'}];
const records=fixtures.map((b,i)=>({id:b.id,order:b.order_id,date:i===1?'2030-01-02':date,flight:i===2?'ZZ000':b.flight,type:b.service_type,guest:b.guest_name,path:(i%2?'/staff/booking/':'/staff/booking/incoming/')+(100+i),phone:i===4||i===3?'':i===8?'invalid':'12025550100',zalo:i===0||i===3?'12025550101':'',email:i===4?'demo@example.invalid':'',phone_verified:true}));
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
function html(p){
 const s=read(p),don=p==='don-khach.html';
 const handler=don?part(s,'$("exportDS").onclick','$("exportArrival").onclick'):part(s,'let pickupExporting','function pickupGuestCount')+part(s,'function pickupExportButton','function pickupSort');
 const init=don?part(s,'function fromCloud','let cloudRevision')+';const filtered=()=>bookings.map(fromCloud),sessionToken=()=>"mock",API="/staff-bookings",PUBLISHABLE="mock",writingStaff=0;':
 'const filtered=()=>bookings,passesColumnFilters=()=>true,pickupSort=x=>x,pickupDirection="all",URL="",KEY="mock",token="mock";'+part(s,'function pickupFlightInfo','function pickupRowColor')+part(s,'async function pickupContactRequest','function sameContact');
 return s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')+'<script>const $=id=>document.getElementById(id),bookings='+JSON.stringify(list)+';'+init+handler+
 (don?'$("filterDate").value="2030-01-01";':'$("dateFilter").value="2030-01-01";const shiftView=false,acceptedOnly=false,listCompact=true,selectedFilters={agency:new Set(),service:new Set()},directionBookingCounts=()=>({arrival:6,departure:3,all:9});$("app").hidden=false;$("cards").hidden=false;pickupExportButton(bookings);')+'</script>';
}
assert.equal(model.orderLink('/staff/booking/unconfirmed'),'');
assert.equal(model.orderLink('/staff/booking/detail/123?redirect=bad'),'');
assert.equal(model.orderLink('/staff/booking/detail?id=123'),'https://fasttrack.tasecomedia.vn/staff/booking/detail?id=123');
assert.equal(model.callLink('invalid'),'');assert.equal(model.zaloLink('bad'),'');
const localDay=vm.runInNewContext(part(read('don-khach.html'),'function sgnToday','if(!$("filterDate")')+';sgnToday');
assert.equal(localDay(new Date('2029-12-31T16:59:59Z')),'2029-12-31');
assert.equal(localDay(new Date('2029-12-31T17:00:00Z')),'2030-01-01');
let payload,commonPayload;
const browser=await chromium.launch({executablePath:process.env.SGN_CHROMIUM,args:['--no-sandbox','--disable-gpu']});
try{
 const p=await browser.newPage({acceptDownloads:true,serviceWorkers:'block'});
 p.setDefaultTimeout(6000);
 p.on('pageerror',e=>console.error(e.message));p.on('dialog',async d=>{console.log('Dialog',d.message());await d.dismiss()});
 await p.route('**/*',async r=>{
  const req=r.request(),u=new URL(req.url()),file=u.pathname.slice(1);
  if(u.origin!=='https://fixture.invalid')return r.abort();
  if(file.endsWith('sgn-booking-contacts')){
   const q=req.postDataJSON();
   return r.fulfill({json:{ok:true,items:q.action==='index'?records.map(c=>({...c,phone:!!c.phone,zalo:!!c.zalo,email:!!c.email})):records.filter(c=>c.id===q.id)}});
  }
  if(file.endsWith('pickup-sheet')){payload=req.postDataJSON();return r.fulfill({json:{message:'MOCK'}})}
  if(['don-khach.html','ung-don-khach.html'].includes(file))return r.fulfill({body:html(file),contentType:'text/html'});
  if(/\.(js|css)$/.test(file)&&fs.existsSync(file))return r.fulfill({path:file});
  return r.abort();
 });
 for(const width of [1366,390])for(const don of [true,false]){
  await p.setViewportSize({width,height:844});
  await p.goto('https://fixture.invalid/'+(don?'don-khach':'ung-don-khach')+'.html');
  const selector=don?'#exportDS':'[data-xlsx]';
  await p.evaluate(()=>{for(const id of ['appLoading','loginRequired'])if(document.getElementById(id))document.getElementById(id).hidden=true});
  const dl=p.waitForEvent('download');
  await p.locator(selector).click();const file=await dl;
  const path=out+'/'+width+(don?'list':'pickup')+'.xlsx';
  await file.saveAs(path);
  console.log(execFileSync('python3',['scripts/check-ds.py',path],{encoding:'utf8'}).trim());
  const open=don?'#exportGoogle':'button.pickup-export-sheet';
  const dialog=p.locator('dialog:modal'),submit=dialog.locator('[type=submit]');
  payload=null;
  await p.click(open);await dialog.waitFor();
  assert.ok(await submit.isDisabled());
  await dialog.locator('[name=destination]').selectOption('common');
  assert.ok(await submit.isDisabled());
  await dialog.locator('[name=direction]').selectOption('departure');
  assert.ok(await submit.isDisabled());
  await dialog.locator('[type=button]').click();assert.equal(payload,null);
  for(const [destination,direction] of [['common','arrival'],['demo','departure'],['demo','all']]){
   await p.click(open);await dialog.waitFor();
   assert.equal(await dialog.locator('[name=destination]').inputValue(),'');
   await dialog.locator('[name=destination]').selectOption(destination);
   await dialog.locator('[name=direction]').selectOption(direction);
   assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth&&d.getBoundingClientRect().right<=innerWidth));
   if(don&&direction!=='departure')await dialog.screenshot({path:out+'/picker-'+width+'-'+destination+'.png'});
   const posted=p.waitForRequest(r=>r.url().endsWith('/pickup-sheet'));
   await submit.click();await posted;
   await p.waitForFunction(sel=>!document.querySelector(sel).disabled,open);
   assert.equal(payload.destination,destination);assert.equal(payload.direction,direction);
   assert.equal(payload.date,date);assert.equal(payload.sheetRows.length,direction==='all'?9:direction==='arrival'?6:3);
   if(direction!=='all')assert.ok(payload.sheetRows.every(r=>r.leg===direction));
   if(destination==='common')commonPayload=structuredClone(payload);
  }
  {
   assert.doesNotMatch(JSON.stringify(payload),/gmail|mailto|example\.invalid/i);
   const contact=num=>payload.sheetRows.find(r=>Number(r.values[7])===num).values[9];
   assert.equal(contact(1),'Gọi');assert.equal(contact(4),'Zalo');assert.equal(contact(5),'');assert.equal(contact(9),'')}
 }
}finally{await browser.close()}
let handler,body,exists=false,deny='',target;
const env={...model,headersDS:model.headers,URL,Response,crypto,
 Deno:{serve:f=>handler=f,env:{get:k=>k.includes('JSON')?'{}':'mock'}},
 GoogleAuth:class{getAccessToken(){return 'mock'}},
 fetch:async(url,opts)=>{
  if(url.includes('staff-bookings'))return new Response('{}',{status:deny==='auth'?401:200});
  target=url.split('spreadsheets/')[1].split(/[?:]/)[0];
  if(deny===(url.endsWith(':batchUpdate')?'write':'read'))return new Response(null,{status:403});
  if(url.endsWith(':batchUpdate')){body=JSON.parse(opts.body);return Response.json({})}
  return Response.json({sheets:exists?[{properties:{title:exists}}]:[]});
 }};
vm.runInNewContext(stripTypeScriptTypes(read('supabase/functions/pickup-sheet/index.ts').replace(/^import .*$/gm,'')),env);
const send=()=>handler(new Request('https://fixture.invalid',{method:'POST',headers:{authorization:'mock'},body:JSON.stringify(payload)}));
assert.equal((await send()).status,200);
assert.equal(target,'11BLWZrOmOV2T2A8Dc_st4Qxjo_F0geyO6dCMRp0LT8M');
assert.deepEqual(body.requests.filter(x=>x.addSheet).map(x=>x.addSheet.properties.title),['Đón 01/01/2030','Tiễn 01/01/2030']);
const tabs=body.requests.filter(x=>x.updateCells).map(x=>x.updateCells.rows);
assert.equal(tabs.length,2);
assert.equal(tabs[1][2].values[4].note,'DEMO NOTE');
assert.equal(tabs[0][5].values[3].note,'Trùng mã cùng chặng, khác ID. Chưa gắn liên kết.');
for(const [i,tab] of tabs.entries()){
 assert.deepEqual(tab[0].values.map(c=>c.userEnteredValue.stringValue),['Agency','Ống/Bãi','ETA','Flight','Họ và tên','Loại dịch vụ','Giờ booking','Order','NV thực hiện','Liên hệ']);
 assert.equal(tab.at(-1).values[5].userEnteredValue.numberValue,i?3:8);
 assert.equal(tab.at(-2).values.length+tab.at(-3).values.length,0);
 const g=model.groups(payload.sheetRows,'all')[i];
 for(const [j,r] of g.items.entries()){
  const cells=tab[j+1].values;
  for(const [k,c] of cells.entries()){
   const m=[2,6].includes(k)?model.minutes(r.values[k]):null;
   assert.equal(c.userEnteredValue.stringValue??c.userEnteredValue.numberValue,m==null?r.values[k]:m/1440);
   const rgb=c.userEnteredFormat.backgroundColorStyle.rgbColor;
   assert.equal(Object.values(rgb).map(n=>Math.round(n*255).toString(16).padStart(2,'0')).join('').toUpperCase(),model.fill(r.values,k));
   assert.equal(c.userEnteredFormat.textFormat.link?.uri||'',k===7?r.orderUrl:k===9?(r.wa||r.zalo):'');
  }
 }
}
const demo=payload;
for(const title of ['Đón 01/01/2030','Tiễn 01/01/2030']){
 body=null;exists=title;assert.equal((await send()).status,409);assert.equal(body,null);
}
exists=false;
payload={...demo,direction:'departure',sheetRows:demo.sheetRows.filter(r=>r.leg==='departure')};
assert.equal((await send()).status,200);assert.equal(body.requests[0].addSheet.properties.title,'Tiễn 01/01/2030');
payload=commonPayload;
assert.equal((await send()).status,200);
assert.equal(target,'1eTcU6ydpv2KWLqW7tQTlEZ6_WyGPjfmTcWxJjsWwQJE');
assert.equal(body.requests.filter(r=>r.addSheet).length,1);
assert.equal(body.requests[0].addSheet.properties.title,'01/01/2030');
assert.deepEqual(body.requests[1].updateCells.rows[0].values.map(c=>c.userEnteredValue.stringValue),model.headers);
const commonRows=body.requests[1].updateCells.rows;
const expected=structuredClone(tabs[0]);
expected[0].values.forEach((cell,i)=>cell.userEnteredValue.stringValue=model.headers[i]);
for(const row of expected)for(const c of row.values){
 c.userEnteredFormat.horizontalAlignment='LEFT';
 Object.assign(c.userEnteredFormat.textFormat,{fontFamily:'Arial',fontSize:10});
 if(c.userEnteredValue.stringValue==='Normal Arv')c.userEnteredValue.stringValue='Arrival';
}
expected[4].values[5].userEnteredValue.stringValue='Arrival';
expected[4].values[4].note='Dịch vụ nguồn: Arrival Domestic';
assert.deepEqual(commonRows,expected);
assert.ok(commonRows.slice(1,7).every(r=>['Arrival','Arrival FULL'].includes(r.values[5].userEnteredValue.stringValue)));
for(const [agency,type,color] of [['KLOOK','Arrival','FFFFFF'],['KLOOK','Arrival FULL','6AA84F'],['Dragon Pass','Arrival','FFFFFF'],['Ctrip','Arrival','FFFFFF'],['LINKCARE','Arrival FULL','4A86E8'],['THRYVE','Arrival','FF6D01'],['Phước Quang','Arrival','FF0000']]){
 assert.equal(model.fill([agency,'','','','',type],0),color);
}
assert.equal(commonRows[1].values[5].userEnteredValue.stringValue,'Arrival FULL');
assert.equal(commonRows[2].values[5].userEnteredValue.stringValue,'Arrival');
assert.deepEqual(commonRows.slice(1,4).map(r=>r.values[3].userEnteredValue.stringValue),['AA101','AA101','BB102']);
if(process.env.DS_PREVIEW)fs.writeFileSync(process.env.DS_PREVIEW,JSON.stringify([commonRows,...tabs]));
body=null;exists='01/01/2030';assert.equal((await send()).status,409);assert.equal(body,null);exists=false;
for(payload of [commonPayload,demo])for(deny of ['read','write']){
 assert.equal((await send()).status,403);assert.equal(body,null);
}
deny='';
deny='auth';assert.equal((await send()).status,401);assert.equal(body,null);deny='';
const wrong=demo.sheetRows.find(r=>r.leg==='departure');
for(payload of [{...demo,destination:'common'},{...demo,destination:'unknown'},{...demo,spreadsheetId:'arbitrary'},{...demo,date:'2030-02-30'},{...commonPayload,sheetRows:[{...wrong,leg:'arrival'}]},{...demo,destination:undefined}]){
 assert.equal((await send()).status,400);assert.equal(body,null);
}
console.log('PASS mock common + demo, headers, links, colors, scope, invalid date, permission, duplicate tabs, allowlist');
