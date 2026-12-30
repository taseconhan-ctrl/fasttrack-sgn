// Run the production view functions without loading authentication, network or writes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const list=readFileSync('don-khach.html','utf8');
const pickup=readFileSync('ung-don-khach.html','utf8');
function part(src,start,end){
 const i=src.indexOf(start),j=src.indexOf(end,i+1);
 assert.ok(i>=0&&j>i,start);
 return src.slice(i,j);
}
const controls={};
const context=vm.createContext({$:id=>controls[id]??={value:''},data:[],Date,
 document:{createElement:()=>({})}});
vm.runInContext([
 part(list,'const clean=',String.fromCharCode(10)),
 part(list,'function normalizeType','function normalizeStaff'),
 part(list,'function mins','function renderTable'),
 part(list,'function sgnToday','if(!$("filterDate")'),
 part(pickup,'function serviceKey','function serviceLabel'),
 part(pickup,'function uniquePickupRows','function pickupStaffLabel')
].join('\n'),context);
const day='2030-01-01',later='2030-02-01';
assert.equal(context.sgnToday(new Date('2029-12-31T17:01:00Z')),day);
const type=context.normalizeType('Tiễn khách Quốc nội Tiêu chuẩn Thương gia');
assert.equal(type,'Departure Domestic');
assert.ok(context.isListBooking({service_type:type}));
const row=(flight,time,date=day,status='Đã phân công')=>['',flight,'',time,type,'','',date,status];
const rows=[row('XX101','07:00'),row('YY202','08:00'),row('XX101','09:00',day,'Đã đón'),row('XX101', '08:00',later),row('XX101/XX102','08:30')];
context.data=rows;
context.$('filterDate').value=day;
assert.deepEqual(Array.from(context.flightView(rows)),[rows[0],rows[2],rows[1],rows[4],rows[3]]);
assert.deepEqual(Array.from(context.rowsFor('Departure')),[rows[0],rows[1],rows[4],rows[2]]);
context.$('statusFilter').value='Đã đón';
assert.deepEqual(context.filtered(),[rows[2]]);
context.$('statusFilter').value='';
context.$('filterDate').value=later;
assert.deepEqual(context.filtered(),[rows[3]]);
context.$('filterDate').value='';
const pages=[];
controls.testPager={replaceChildren(){pages.length=0},append(item){pages.push(item)}};
controls.test={closest:()=>({})};
context.render=()=>{};
context.data=Array.from({length:201},()=>row('XX101','07:00'));
const all=[];
for(let i=0;i<3;i++){
 all.push(...context.pageRows('test',context.data));
 if(i<2)pages.at(-1).onclick();
}
assert.deepEqual(all,context.data);
assert.equal(context.rowsFor('Departure').length,201);
const item={order_id:'TEST',service_date:day,service_type:type,status:'Đã đón'};
assert.equal(context.uniquePickupRows([item,{...item,service_date:later}]).length,2);
console.log('PASS list view, status, date changes, domestic departure, split flights, paging and full export');
