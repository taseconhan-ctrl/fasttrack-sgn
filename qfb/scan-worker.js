importScripts('digits.js','grid.js?v=2')
onmessage=({data:{images,extra}})=>{
let results=[]
for(let {buf,w,h} of images){
let rgba=new Uint8ClampedArray(buf),gray=new Uint8Array(w*h)
for(let i=0;i<w*h;i++)gray[i]=Math.round(.2126*rgba[4*i]+.7152*rgba[4*i+1]+.0722*rgba[4*i+2])
let rows=decodeGrid(qfbGrid(gray,w,h),extra)
results.push(rows.map(({values,row,err,delta,gap})=>({values,err,delta,gap,y:row.y/h,size:row.D/h,x:row.right/w,end:row.nameEnd/w,unit:row.unitEnd/w,tilt:(row.yc-row.y)/h})))
}
postMessage(results)
}
