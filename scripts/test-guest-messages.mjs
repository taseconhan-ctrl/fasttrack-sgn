// Offline templates and URL construction. No window.open, network, or real contacts.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const helper=readFileSync('assets/js/guest-message.js','utf8');
const slice=(s,a,b)=>{
 const start=s.indexOf(a),end=s.indexOf(b,start+1);
 assert.ok(start>=0&&end>start,a);return s.slice(start,end);
};
const line=(s,a)=>slice(s,a,'\n');
const phone='12025550100',privateNumber='TEST-PRIVATE',hotline='TEST-HOTLINE';
const names=['Alpha','Beta','Gamma','Delta','Epsilon'];
const input={order:'XX0001',names:names.slice(0,4),pax:4,agency:'TEST',service:'Arrival',flight:'XX101',date:'02/01/2030',time:'11:00',phone:'+'+phone,email:'guest@example.invalid',status:'Đã xác nhận',raw:''};
const fresh=text=>{
 assert.doesNotMatch(text,/Phone\s*\/\s*WhatsApp|Me: |clock area|TEST-PRIVATE|đồng hồ/i);
 assert.match(text,/before passport control/i);
 assert.match(text,/message (me|us)/);
};
const checkLink=(href,body,mobile=false)=>{
 const u=new URL(href);
 assert.equal(u.origin,mobile?'https://wa.me':'https://web.whatsapp.com');
 assert.equal(u.pathname,mobile?'/'+phone:'/send');
 if(!mobile)assert.equal(u.searchParams.get('phone'),phone);
 assert.equal(u.searchParams.get('text'),body);
 assert.ok(!u.searchParams.has('send'));
};
for(const page of ['soan-booking','soan-booking-tu-do','ung-don-khach']){
 const src=readFileSync(page+'.html','utf8');
 assert.match(src,/src="assets\/js\/guest-message\.js/);
 assert.doesNotMatch(src,/Phone\/WhatsApp|clock area|https:\/\/wa\.me\//i);
 const navigator={userAgent:'Desktop'},ctx=vm.createContext({navigator,URL,window:{URL},bookingAccount:'test',WELCOME:'https://example.invalid/sign'});
 vm.runInContext(helper,ctx);
 const special='A & B + café\nĐón #1 ? % 🎫';
 checkLink(ctx.sgnWhatsApp(phone,special),special);
 checkLink(ctx.sgnWhatsApp(phone),null);
 for(const bad of ['0','+1','0'+phone,phone+'&text=x',''])assert.equal(ctx.sgnWhatsApp(bad,special),'');
 navigator.userAgent='iPhone Mobile';checkLink(ctx.sgnWhatsApp(phone,special),special,true);
 navigator.userAgent='Desktop';
 if(page!=='ung-don-khach'){
  const body=[slice(src,'function clean(s)','function getValueAfter'),line(src,'function normalizeCountry'),slice(src,'const ccMap=','function normalizePastedLine'),slice(src,'function direction(b)','function linkHtml'),line(src,'function parseDateTime'),line(src,'function fmtDateTime'),slice(src,'function savedContactCell','function savedPremiumColor')];
  vm.runInContext(body.join('\n'),ctx);
  const make=(override={})=>ctx.buildOne({...input,...override},'Agent',privateNumber,hotline,'Agent');
  for(let count=1;count<=5;count++){
   const b=make({names:names.slice(0,count),pax:count});
   fresh(b.en);assert.ok(b.en.includes(hotline)&&b.en.includes('Agent')&&b.en.includes(ctx.WELCOME));
   if(count<5)for(const name of names.slice(0,count))assert.ok(b.en.includes(name));
   else assert.match(b.en,/Dear Valued Guests/);
   assert.ok(b.sub.includes('XX0001')&&b.sub.includes('XX101')&&b.sub.includes('02/01')&&b.sub.includes('11:00'));
   if(count>1)assert.ok(b.sub.includes('Alpha (+'+(count-1)+')'));
   checkLink(b.wa,b.en);assert.equal(new URL(b.gm).searchParams.get('body'),b.en);
  }
  assert.ok(!make({welcomeSignAttached:true}).en.includes(ctx.WELCOME));
  const partner=make({service:'Departure',agency:'LINKCARE'});
  assert.match(partner.vi,/Em chào anh\/chị/);assert.doesNotMatch(partner.en,/H-10/);
  const domestic=make({service:'Departure Domestic'});
  assert.ok(domestic.refundMessage);assert.doesNotMatch(domestic.refundMessage,/TEST-PRIVATE/);
  assert.doesNotMatch(make({service:'Arrival FULL'}).en,/clock area/);
  const archived=ctx.savedContactCell({...input,intl:phone});
  checkLink(archived.match(/href="([^"]+)"/)[1],null);
  navigator.userAgent='Android';const mobile=make();checkLink(mobile.wa,mobile.en,true);
  if(page==='soan-booking'){
   ctx.bookingAccount='hotline';const team=make();
   assert.match(team.en,/Fast Track Team/);assert.doesNotMatch(team.en,/Agent/);
  }
 }else{
  const history=new Map([[input.order,{...input,dir:'ARRIVAL'}]]);
  Object.assign(ctx,{copyHistory:history,pickupStaffLabel:v=>v,showVietnameseCopy:()=>false});
  const code=[slice(src,'const pickupCompose=','const contactCache='),slice(src,'function copySource','function domesticPNR'),slice(src,'function pickupGuestName','function showVietnameseCopy'),slice(src,'function pickupGuestCount','function pickupGuestTotal'),slice(src,'function serviceKey','function serviceLabel'),slice(src,'function skipDomesticArrival','function copyFields'),line(src,'function timeText'),slice(src,'function isArrivalBooking','function uniquePickupRows'),'globalThis.compose=pickupCompose;'];
  vm.runInContext(code.join('\n'),ctx);
  const row={order_id:input.order,guest_name:'Alpha (+3)',flight:input.flight,service_type:'Arrival',service_date:'2030-01-02',service_time:'11:00',agency:'TEST'};
  const person={full_name:'Test Agent',username:'demo'},contact={phone,email:input.email};
  const draft=(channel,account=person)=>ctx.compose(row,contact,channel,account);
  const copy=draft('copy');fresh(copy.en);
  for(const name of input.names)assert.ok(copy.en.includes(name));
  checkLink(draft('wa'),copy.en);assert.equal(new URL(draft('mail')).searchParams.get('body'),copy.en);
  assert.match(draft('copy',{username:'hotline'}).en,/Fast Track Team/);
  checkLink(ctx.compose(row,contact,'wa',person,null,true),copy.en,true);
  navigator.userAgent='iPhone';checkLink(draft('wa'),copy.en,true);
  row.service_date='2030-01-03';assert.doesNotMatch(draft('copy').en,/Beta/);
  row.guest_name='Alpha (+4)';assert.match(draft('copy').en,/Dear Valued Guests/);
 }
 console.log('PASS',page,'new signatures, greetings, verified names, URL encoding, desktop/mobile');
}
