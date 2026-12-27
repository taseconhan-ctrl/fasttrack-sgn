// Read only spreadsheet values locally; the attendance file is never uploaded.
const decoder=new TextDecoder();
function unzipReader(buffer){
 const data=new Uint8Array(buffer),view=new DataView(buffer),u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true);
 let end=-1;for(let p=data.length-22;p>=Math.max(0,data.length-65557);p--){if(u32(p)===0x06054b50&&p+22+u16(p+20)===data.length){end=p;break}}
 if(end<0)throw Error('File Excel không hợp lệ.');
 let p=u32(end+16),count=u16(end+10),entry=new Map();
 if(count>3000)throw Error('File Excel quá lớn.');
 for(let i=0;i<count;i++){
  if(p+46>data.length||u32(p)!==0x02014b50)throw Error('File Excel lỗi cấu trúc.');
  const n=u16(p+28),x=u16(p+30),c=u16(p+32),name=decoder.decode(data.subarray(p+46,p+46+n));
  entry.set(name,{method:u16(p+10),compressed:u32(p+20),size:u32(p+24),offset:u32(p+42),encrypted:!!(u16(p+8)&1)});p+=46+n+x+c;
 }
 return async function read(name,optional=false){
  const f=entry.get(name);if(!f){if(optional)return '';throw Error('Thiếu thành phần '+name)}
  const o=f.offset;if(f.encrypted||f.size>20*1024*1024||o+30>data.length||u32(o)!==0x04034b50)throw Error('File Excel quá lớn, bị mã hóa hoặc không hợp lệ.');
  const start=o+30+u16(o+26)+u16(o+28);if(start+f.compressed>data.length)throw Error('File Excel bị lỗi.');
  const bytes=data.slice(start,start+f.compressed);
  if(f.method===0)return decoder.decode(bytes);
  if(f.method!==8)throw Error('Kiểu nén Excel không hỗ trợ.');
  let stream;try{stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))}catch{throw Error('Trình duyệt chưa hỗ trợ đọc XLSX. Hãy lưu bảng chấm công dạng CSV.')}
  const reader=stream.getReader(),parts=[];let total=0;
  while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>20*1024*1024||total>f.size){await reader.cancel();throw Error('File Excel vượt giới hạn giải nén.')}parts.push(value)}
  if(total!==f.size)throw Error('File Excel bị lỗi dữ liệu.');
  return new TextDecoder().decode(await new Blob(parts).arrayBuffer());
 }
}
function parse(s){
 const x=new DOMParser().parseFromString(s,'application/xml');if(x.getElementsByTagName('parsererror').length)throw Error('XML Excel không hợp lệ.');return x;
}
const nodes=(x,n)=>Array.from(x.getElementsByTagNameNS('*',n));
const first=(x,n)=>nodes(x,n)[0]?.textContent??'';
function colIndex(ref){const m=String(ref).match(/^[A-Z]+/i);if(!m)return -1;return [...m[0].toUpperCase()].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1}
export async function readXlsx(buffer){
 const read=unzipReader(buffer),workbook=parse(await read('xl/workbook.xml')),rels=parse(await read('xl/_rels/workbook.xml.rels'));
 const table=new Map(nodes(rels,'Relationship').filter(n=>n.getAttribute('TargetMode')!=='External').map(n=>[n.getAttribute('Id'),n.getAttribute('Target')]));
 const date1904=['1','true'].includes(nodes(workbook,'workbookPr')[0]?.getAttribute('date1904'));
 const sh=nodes(workbook,'sheet').map(s=>({name:s.getAttribute('name'),target:table.get(s.getAttribute('r:id')||s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'))})).filter(x=>x.target);
 const sharedRaw=await read('xl/sharedStrings.xml',true);const shared=sharedRaw?nodes(parse(sharedRaw),'si').map(si=>nodes(si,'t').map(t=>t.textContent).join('')):[];
 return {names:sh.map(s=>s.name),date1904,async rows(i){
  const target=sh[i]?.target;if(!target||target.includes('..')||target.includes(':'))throw Error('Không đọc được trang tính.');
  const doc=parse(await read(target.startsWith('/')?target.slice(1):'xl/'+target)),rows=[];
  for(const r of nodes(doc,'row')){
   const num=Number(r.getAttribute('r'))||rows.length+1;if(num>15000)throw Error('Bảng chấm công vượt 15.000 dòng.');
   const row=[];
   for(const c of nodes(r,'c')){
    const j=colIndex(c.getAttribute('r'));if(j<0||j>=250)continue;
    const type=c.getAttribute('t'),v=first(c,'v');
    row[j]=type==='s'?shared[Number(v)]??'':type==='inlineStr'?nodes(c,'t').map(t=>t.textContent).join(''):type==='str'||type==='e'?v:type==='b'?v==='1':v!==''&&Number.isFinite(Number(v))?Number(v):v;
   }
   rows[num-1]=row;
  }
  return Array.from(rows,r=>r||[]);
 }};
}
