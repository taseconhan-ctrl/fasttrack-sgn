import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const helper=read('assets/js/booking-flight.js');
const flights=['VN772','VJ086','JX0711','9G1510','QV516'];
function part(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i+1);
 assert.ok(i>=0&&j>i,a);
 return s.slice(i,j);
}
for(const page of ['soan-booking','soan-booking-tu-do']){
 const src=read(page+'.html');
 assert.match(src,/src="assets\/js\/booking-flight.js/);
 const c=vm.createContext({URL,window:{URL},navigator:{userAgent:'Desktop'},bookingAccount:'test',WELCOME:'https://example.invalid/sign'});
 vm.runInContext([helper,read('assets/js/guest-message.js'),part(src,'function clean(s)','function linkHtml'),part(src,'function parseDateTime','\n'),part(src,'function fmtDateTime','\n'),page==='soan-booking'?part(src,'function domesticClock','function domesticDay'):''].join('\n'),c);
 const row=(value,service='Đón khách Quốc tế')=>['XX0001','SGN',value,service,'01/01/2030 10:15','Demo One, Demo Two','_','Đã xác nhận'].join('\n');
 const build=b=>c.buildOne({...b,phone:'+12025550100',email:'test@example.invalid'},'Agent','','TEST','Agent');
 for(const code of flights){
  for(const field of [code,'Số hiệu chuyến bay: '+code,'Số hiệu chuyến bay\n'+code]){
   for(const service of ['Đón khách Quốc tế','Tiễn khách Quốc nội']){
    const [b]=c.parseBlocks(row(field,service));
    assert.equal(b.order,'XX0001');assert.equal(b.flight,code,field);
    if(service.includes('Quốc tế')){
     const msg=build(b);
     assert.ok(msg.sub.includes(code)&&msg.sub.includes(b.order),msg.sub);
     assert.ok(msg.en.includes(code));
     assert.equal(new URL(msg.wa).searchParams.get('text'),msg.en);
    }
   }
  }
 }
 for(const field of ['','XX0001','Số hiệu chuyến bay: XX0001','PNR: VN772','VN772/VJ086','VN772\nVJ086','Flight: VN772\nFlight: VJ086','Ghi chú: QV516']){
  const [b]=c.parseBlocks(row(field));
  assert.equal(b.flight,'',field);assert.ok(build(b).warnings.includes('Thiếu chuyến bay'));
 }
 assert.equal(c.parseBlocks('Mã order: XX0001\nGhi chú: VN772')[0].flight,'');
 assert.equal(c.parseBlocks('XX0001 SGN 9G1510 Đón khách Quốc tế')[0].flight,'9G1510');
 assert.equal(c.parseBlocks(row('VN772')+'\n'+row('VJ086').replace('XX0001','XX0002')).map(b=>b.flight).join(','),'VN772,VJ086');
 console.log('PASS',page);
}
const q=read('loc-khach-quoc-noi.html'),ctx=vm.createContext({});
vm.runInContext(helper+part(q,'function dateValue','let allDomestic')+part(q,'function parseCounter','function excel69'),ctx);
for(const parse of [ctx.parseDomestic,ctx.parseCounter]){
 assert.equal(parse('Mã order: XX0001\nTên khách: Demo\nChuyến bay: XX0001\nGiờ bay: 12:00').rows[0][2],'');
 for(const code of [...flights,'VN772/VJ086','XX0001','']){
  const result=parse('Tên khách: Demo\nChuyến bay: '+code+'\nMã order: XX0001\nGiờ bay: 12:00\nNgày bay: 01/01/2030\nGiờ đến: 10:00\nPNR: ABC123');
  assert.equal(result.rows[0][2],flights.includes(code)?code:'');
  if(!flights.includes(code))assert.ok(result.warnings.length);
 }
}
vm.runInContext(part(read('ung-don-khach.html'),'function pickupFlightInfo','function pickupRowColor'),ctx);
for(const flight of flights)assert.ok(ctx.pickupFlightInfo(flight).valid);
for(const flight of ['','VN772/VJ086'])assert.equal(ctx.pickupFlightWarnings([{id:1,order_id:'XX0001',flight}]).size,1);
console.log('PASS domestic filters and structured pickup');
