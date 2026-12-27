import {templateXml,guestXml,templateParts} from './overtime-template-data.js';
const enc=new TextEncoder();
const table=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
const join=parts=>{const b=new Uint8Array(parts.reduce((a,x)=>a+x.length,0));let p=0;for(const x of parts){b.set(x,p);p+=x.length}return b};
function header(size,fill){const a=new Uint8Array(size);const d=new DataView(a.buffer);fill((p,v)=>d.setUint16(p,v,true),(p,v)=>d.setUint32(p,v,true));return a}
export function zipFiles(files){
 const local=[],central=[];let offset=0;
 for(const [name,data] of files){const nm=enc.encode(name),bytes=data instanceof Uint8Array?data:enc.encode(data),crc=crc32(bytes);
  const l=header(30,(w,d)=>{d(0,0x04034b50);w(4,20);w(6,0x800);w(12,33);d(14,crc);d(18,bytes.length);d(22,bytes.length);w(26,nm.length)});
  const c=header(46,(w,d)=>{d(0,0x02014b50);w(4,20);w(6,20);w(8,0x800);w(14,33);d(16,crc);d(20,bytes.length);d(24,bytes.length);w(28,nm.length);d(42,offset)});
  local.push(l,nm,bytes);central.push(c,nm);offset+=l.length+nm.length+bytes.length;
 }
 const cd=join(central),end=header(22,(w,d)=>{d(0,0x06054b50);w(8,files.length);w(10,files.length);d(12,cd.length);d(16,offset)});
 return join([...local,cd,end]);
}
const xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export function createWord({name,position,date,ranges,bookings}){
 const lines=bookings.map(b=>'TÊN: '+(b.guest_name||'')+' – CHUYẾN BAY: '+(b.flight||'')+' – LÚC: '+(b.service_time||'').slice(0,5));
 const para=guestXml.replace('<w:pPr>','<w:pPr><w:keepLines/>');
 const compact=lines.length>8;
 const list=lines.length?lines.map((line,i)=>{let p=para.replace('__GUEST__',()=>xml(line));if(i===0||compact)p=p.replace('<w:br/>','');if(compact)p=p.replace('<w:keepLines/>','<w:keepLines/><w:spacing w:after="80"/>');return p;}).join(''):para.replace('__GUEST__','').replace('<w:br/>','');
 const rangeText=ranges.map(x=>xml(x)).join('</w:t><w:br/><w:t>');
 const body=templateXml.replace('__STAFF__',()=>xml(name)).replace('__POSITION__',()=>xml(position)).replace('__DATE__',()=>xml(date.split('-').reverse().join('/'))).replace('__RANGES__',()=>rangeText).replace('__YEAR__',()=>xml(date.slice(0,4))).replace('__BOOKINGS__',()=>list);
 return zipFiles([...Object.entries(templateParts).map(([n,b])=>[n,decode(b)]),['word/document.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+body]]);
}
