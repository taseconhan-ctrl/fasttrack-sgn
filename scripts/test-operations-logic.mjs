// Execute only selected application logic with synthetic records and no network.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {manualInterval,dayGroups,datesFor,selectBookings} from '../assets/js/overtime-core.js';
const html=name=>readFileSync(name+'.html','utf8');
function part(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i+1);
 assert.ok(i>=0&&j>i,a);
 return s.slice(i,j);
}
const line=(s,a)=>part(s,a,'\n');
function run(src,extra={}){
 const ctx=vm.createContext({URL,TextEncoder,Blob,...extra});
 vm.runInContext(src,ctx,{timeout:2000});
 return ctx;
}
const book=html('soan-booking');
const composer=run([readFileSync('assets/js/guest-message.js','utf8'),part(book,'function clean(s)','function getValueAfter'),line(book,'function normalizeCountry'),part(book,'const ccMap=','function normalizePastedLine'),part(book,'function direction(b)','function linkHtml'),part(book,'function savedReviewKey','function loadSavedReview')].join('\n'),{bookingAccount:'demo',WELCOME:'example.invalid'});
const b={agency:'TEST',names:['One','Two'],pax:2,service:'Arrival FULL',date:'01/01/2030',time:'08:30',order:'XX0001',flight:'XX101',phone:'+12025550100',email:'test@example.invalid',status:'Đã xác nhận',raw:''};
const compose=x=>composer.buildOne(x,'Test','','','Test');
const result=compose(b);
assert.match(result.sub,/One \(\+1\)/);
assert.match(result.en,/One and Two/);
assert.equal(new URL(result.wa).searchParams.get('text'),result.en);
const mail=new URL(result.gm).searchParams;
assert.equal(mail.get('body'),result.en);
assert.match(mail.get('su'),/Arrival.*XX0001/);
assert.ok(!result.reviewSubject.includes(b.order));
const dep=compose({...b,service:'Departure',phone:''});
assert.equal(dep.wa,'');
assert.match(new URL(dep.gm).searchParams.get('su'),/Departure/);
assert.equal(compose({...b,email:''}).gm,'');
assert.equal(compose({...b,service:'Arrival Domestic'}).wa,'');
assert.equal(composer.dedupeSavedReviews([result,result,{...result,order:'EXPIRE',savedAt:Date.now()-49*3600000}]).length,1);
console.log('PASS composer channels, group, missing contacts, review, history expiry');
const pickup=html('ung-don-khach');
const p=run([line(pickup,'function roleCanManage'),line(pickup,'function timeText'),part(pickup,'function serviceKey','function serviceLabel'),part(pickup,'function isArrivalBooking','function pickupStaffLabel'),line(pickup,'const shiftHours='),part(pickup,'function shiftLead','function shiftTimeNote'),part(pickup,'function matchesDirection','function pickupFilterLabel'),part(pickup,'function sameContact','function renderHandover'),part(pickup,'function pickupGuestCount','function pickupGuestTotal'),part(pickup,'function isAccepted','function cacheMark'),part(pickup,'function pickupCopyButtons','$("cards").addEventListener')].join('\n'),{
 shiftView:true,acceptedOnly:false,selectedShift:'C',personalMarks:new Map(),quickMode:false,importantAgency:()=>false,skipDomesticArrival:()=>false,pickupForms:()=>({}),showVietnameseCopy:()=>false,esc:String,copyLabels:{sub:'Subject',en:'English'},actionDone:()=>false
});
for(const role of ['staff','manager','admin']){p.profile={role};assert.equal(p.roleCanManage(),role!=='staff')}
const row={id:'1',order_id:b.order,flight:b.flight,service_type:'Arrival',guest_name:'Test (+2)',service_date:'2030-01-02',service_time:'06:59'};
assert.ok(p.inPickupShift(row,'2030-01-01'));
assert.ok(!p.inPickupShift({...row,service_time:'07:00'},'2030-01-01'));
p.pickupDirection='departure';assert.ok(!p.matchesDirection(row));
p.pickupDirection='arrival';assert.ok(p.matchesDirection(row));
p.personalMarks.set('1',true);assert.ok(p.isAccepted(row));
assert.equal(p.pickupGuestCount(row),3);
assert.equal(p.uniquePickupRows([row,row]).length,1);
assert.match(p.pickupCopyButtons(row),/data-copy-field="sub".*data-copy-field="en"/);
const c={id:row.id,order:b.order,date:row.service_date,flight:b.flight,guest:row.guest_name,type:'Arrival',path:'/staff/booking/detail/123'};
assert.ok(p.sameContact(row,c));assert.ok(!p.sameContact({...row,source_conflict:true},c));
const link={removeAttribute(){delete this.href}},box={children:[],replaceChildren(){}};
const tr={querySelector:q=>q==='.sgn-order-link'?link:q==='.sgn-contact'?box:null};
p.paintContact(tr,row,c);assert.ok(!link.hidden&&link.href.endsWith(c.path));
p.paintContact(tr,row,{...c,date:'2030-01-03'});assert.ok(link.hidden&&!link.href);
const list=html('don-khach'),tsv=run(line(list,'const HEAD=')+'\n'+line(list,'function tsv'));
assert.equal(tsv.tsv([['A','XX101','Test','12:00','Arrival','XX0001','','2030-01-01']]).split('\n')[1].split('\t')[6],'XX0001');
console.log('PASS shift C, tabs, management, copy, contact link, status, guest count and TSV');
const qn=html('loc-khach-quoc-noi');
const q=run(readFileSync('assets/js/booking-flight.js','utf8')+part(qn,'function dateValue','let allDomestic')+part(qn,'function parseCounter','const $=id=>document.getElementById(id),month'));
const text='Tên khách: Test\nChuyến bay: XX101\nGiờ bay: 12:00\nNgày bay: 01/01/2030';
assert.equal(q.parseDomestic(text+'\nGiờ đến: 10:00').warnings.length,0);
assert.ok(q.parseDomestic('Tên khách: Test\nChuyến bay: XX101').warnings.length);
const counter=q.parseCounter(text+'\nPNR: ABC123\nGhi chú: Xin quầy');
assert.equal(counter.rows.length,1);assert.equal(counter.rows[0][4],'ABC123');
assert.ok(q.parseCounter(text).warnings.length);
assert.ok(q.parseCounter(text.replace('12:00','25:90')+'\nPNR: ABC123').warnings.length);
assert.ok(q.parseCounter(text.split('Ngày bay')[0]+'PNR: ABC123').warnings.length);
const sheet=q.excel69([{name:'Test',date:'2030-01-01',flight:'XX101',note:'Test'}],2030,1);
assert.equal((await sheet.slice(0,2).text()),'PK');
console.log('PASS domestic lane, counter 69, missing PNR/date/time, XLSX');
const shifts=html('xep-lich'),s=run(line(shifts,'function validTransition'));
assert.ok(s.validTransition('C','OFF')&&!s.validTransition('C','A')&&!s.validTransition('B','A0'));
const report=html('bao-cao'),fields={day:{value:'2030-01-07'},rows:{replaceChildren(){},insertRow:()=>({insertCell:()=>({})})}};
const weekly=run(part(report,'const DAY=','function number(')+part(report,'function render(){','function changeDay')+'\n data=sample;render();globalThis.sum=summary[4]',{
 $:key=>fields[key]??={dataset:{}},sample:[{d:Date.parse('2030-01-01'),g:0,q:2,cash:50},{d:Date.parse('2030-01-07'),g:3,q:3,cash:75}]
});
assert.deepEqual([...weekly.sum],[2,50,3,75,1,25,.5]);
const ot=(a,z)=>manualInterval('2030-01-01',a,z);
const threshold=dayGroups([ot('23:30','00:00')])[0];
assert.equal(threshold.minutes,30);
assert.match(readFileSync('assets/js/overtime-page.js','utf8'),/dayGroups\(intervals\)\.filter\(g=>g.minutes>30\)/);
const groups=dayGroups([ot('23:45','00:16'),ot('23:50','00:02')]);
assert.equal(groups[0].minutes,31);assert.equal(datesFor(groups).length,2);
const item={...row,service_time:'00:15'};
assert.equal(selectBookings([item,item,{...item,order_id:'XX0002',service_time:'00:16'},{...item,order_id:'XX0003',taseco_closed:'cancelled'}],groups[0]).length,1);
const accounts=html('quan-ly-tai-khoan'),a=run(line(accounts,'function state(s)'));
assert.match(a.state({}),/Chưa cấp/);assert.match(a.state({account_id:1,active:true}),/hoạt động/);
assert.match(a.state({account_id:1,active:false}),/khóa/);
for(const role of ['staff','manager','admin']){
 const panel={hidden:true,style:{}},nav={hidden:true};let allowed=false;
 const auth=run('globalThis.done='+line(accounts,'(async()=>{try{const d=await api("can_manage")'),{
 api:async()=>({can_manage:role!=='staff',role}),$:()=>panel,document:{querySelectorAll:()=>[nav]},load:()=>{allowed=true},setTimeout:()=>{}
 });
 await auth.done;
 assert.equal(allowed,role!=='staff');assert.equal(panel.hidden,role!=='admin');assert.equal(nav.hidden,role==='staff');
}
console.log('PASS schedule transitions, weekly totals, overtime threshold, account roles and schedule navigation');
