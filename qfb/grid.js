// Local contrast, sloping vertical rules, and independent printed columns.
function qfbGrid(gray,w,h){
const ink=new Uint8Array(w*h),sum=new Float64Array((w+1)*(h+1)),W=w+1,r=Math.round(w*.017)
for(let y=0;y<h;y++){
let s=0;for(let x=0;x<w;x++){s+=gray[y*w+x];sum[(y+1)*W+x+1]=s+sum[y*W+x+1]}}
let pts=[]
for(let y=0;y<h;y++){
let a=Math.max(0,y-r),b=Math.min(h,y+r)
for(let x=0;x<w;x++){
let l=Math.max(0,x-r),u=Math.min(w,x+r)
let mean=(sum[b*W+u]-sum[a*W+u]-sum[b*W+l]+sum[a*W+l])/((b-a)*(u-l))
if(mean-gray[y*w+x]>Math.max(19,mean*.155)){ink[y*w+x]=1;if(y%3===0)pts.push(x,y)}
}}
let peaks=[]
for(let j=-36;j<=36;j++){
let bins=new Int32Array(w),k=j*.003
for(let i=0;i<pts.length;i+=2){let x=Math.round(pts[i]-(pts[i+1]-h/2)*k);if(x>=0&&x<w)bins[x]++}
for(let x=2;x<w-2;x++){
let v=bins[x-1]+bins[x]+bins[x+1]
if(v>h*.12&&bins[x]>=bins[x+1]&&bins[x]>=bins[x-1])peaks.push({x,k,v})
}}
let rules=[]
for(let p of peaks.sort((a,b)=>b.v-a.v))if(!rules.some(t=>Math.abs(t.x-p.x)<.023*w)&&rules.length<18)rules.push(p)
rules.sort((a,b)=>a.x-b.x)
let best=0,g
for(let a of rules)for(let b of rules){
let d=b.x-a.x;if(d<w*.085||d>w*.238)continue
let group=[a,b],score=a.v+b.v
for(let n of [2.94,3.32,4.23]){
let p=rules.reduce((q,t)=>Math.abs((t.x-a.x)/d-n)<Math.abs((q.x-a.x)/d-n)?t:q)
let e=Math.abs((p.x-a.x)/d-n);if(e>.19)break
group.push(p);score+=p.v*(1-3*e)}
if(group.length===5&&score>best){best=score;g=group}}
if(!g)return []
function edge(i,y){
let {x,k}=g[i],z=Math.round(x+k*(y-h/2)),m=-1,res=z
for(let j=-Math.round(w*.009);j<=w*.009;j++){
let v=-Math.abs(j)*1.25
for(let dy=-r*4;dy<=r*4;dy+=2){let t=(y+dy)*w+z+j+Math.round(k*dy);v+=ink[t]||0}
if(v>m){m=v;res=z+j}}
return res}
let d=g[1].x-g[0].x, bands=[],start=-1,last=-1
for(let y=0;y<h;y++){
let x=Math.round(g[0].x+g[0].k*(y-h/2)+.04*d),s=0
for(let j=0;j<.92*d;j++)s+=ink[y*w+x+j]
if(s>d*.146){if(start<0)start=y;last=y}
if(start>=0&&y-last>.017*d){
if(last-start>.066*d&&last-start<.16*d)bands.push((start+last)/2)
start=-1}}
let results=[]
function box(x,y,width,height){
let x0=Math.round(x),x1=Math.round(x+width),y0=Math.round(y),y1=Math.round(y+height)
let col=new Uint16Array(w),row=new Uint16Array(h)
for(let j=x0;j<x1;j++)for(let i=y0;i<y1;i++)if(ink[i*w+j]){col[j]=(col[j]||0)+1;row[i]=(row[i]||0)+1}
while(x0<x1&&!(col[x0]>=2))x0++
while(x1>x0&&!(col[x1-1]>=2))x1--
while(y0<y1&&!(row[y0]>=2))y0++
while(y1>y0&&!(row[y1-1]>=2))y1--
let a=Array(96).fill(0)
for(let i=y0;i<y1;i++)for(let j=x0;j<x1;j++)if(ink[i*w+j])a[Math.floor((i-y0)*12/(y1-y0))*8+Math.floor((j-x0)*8/(x1-x0))]++
return {x0,x1,y0,y1,a:a.map(v=>Math.min(9,Math.round(v*864/((x1-x0)*(y1-y0))))).join('')}}
for(let y of bands){
let l=edge(0,y),right=edge(1,y),D=right-l
let code=Array.from({length:11},(_,i)=>box(l+D*(.037+i*.0846),y-D*.071,D*.0846,D*.142))
if(code.filter(b=>b.x1-b.x0>D*.04).length<10)continue; if(code.filter(b=>b.y1-b.y0>D*.075).length<9)continue
let q=edge(4,y),L=edge(3,y),u=q-L,cy=y-g[4].k*(q-l)
let bestY=cy,max=0
for(let i=Math.round(cy-D*.124);i<=cy+D*.125;i++){
let v=0;for(let j=Math.round(q-u*.46);j<q-u*.024;j++)v+=ink[i*w+j]
if(v>0&&v<u*.115){bestY+=i*v;max+=v}}
let yc=bestY/(max+1)
let spans=[],p=-1,end=-1
for(let j=Math.floor(q-u*.46);j<q;j++){
let v=0;if(j<q-u*.021)for(let i=Math.round(yc-D*.067);i<yc+D*.068;i++)v+=ink[i*w+j]
if(v>=2){if(p<0)p=j;end=j}
if(p>=0&&j-end>=2){if(end-p>=.009*u){
let n=Math.max(1,Math.round((end-p+1)/(.09*u)))
for(let i=0;i<n;i++)spans.push(box(p+i*(end-p+1)/n,yc-D*.069,(end-p+1)/n,D*.138))}
p=-1}}
results.push({y,l,right,q,yc,code,spans,D,nameEnd:edge(2,y),unitEnd:L})}
return results
}
function classify(b,d){
let costs=Object.values(glyphs).map(variants=>Math.min(...variants.map(v=>{
let s=0;for(let i=0;i<96;i++)s+=(v.charCodeAt(i)-b.a.charCodeAt(i))**2;return s/96
})))
if((b.x1-b.x0)<d*.054)costs[1]*=.5
let min=Math.min(...costs);return [String(costs.indexOf(min)),min,costs]
}
function decodeGrid(rows,catalog){
let out=[]
for(let row of rows){
let {code,spans,D}=row
let chars=code.map(b=>classify(b,D)),id=chars.map(c=>c[0]).join('')
let err=chars.reduce((s,c)=>s+c[1],0)/11
let ranked=catalog.map(a=>[a,chars.reduce((s,c,i)=>s+c[2][a[0][i]]-c[1],0)]).sort((a,b)=>a[1]-b[1])
let [item,delta]=ranked[0]
if(err>11||(!spans.length&&delta>6))continue
let q=spans.map(b=>{let h=(b.y1-b.y0)/D;if(h<.044)return b.y0>row.yc?'.':'';let [n,e]=classify(b,D);return e<13?n:'?'}).join('')
if(!/^\d+(\.\d+)?$/.test(q))q=''
let known=delta<6&&ranked[1][1]-delta>1
out.push({id,err,delta,gap:ranked[1][1]-delta,values:[...(known?item:[id,'','']),q,''],row})}
return out}
