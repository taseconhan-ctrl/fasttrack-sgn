// Only parse a flight field or the flight slot of a Taseco SGN row.
// Never search arbitrary notes, dates, guest names, ticket numbers or PNRs.
function sgnOrderCodes(source){
 return new Set(Array.from(source.matchAll(/^(?:Mã order|Mã đơn hàng|Order(?: ID)?)(?:\s*[:：]\s*|\s+)([a-z0-9]{6})\b/gim),m=>m[1].toUpperCase()));
}
function sgnTripFields(text,{airportRow=true,reserved}={}){
 if(!airportRow)text=text.replace(/[ \t]+(?=Chuyến\s+bay\s*[:：])/gi,'\n');
 const lines=text.normalize('NFC').split(/[\r\n\t]+/).map(x=>x.trim()).filter(Boolean);
 const airport=/^(?:Tân Sơn Nhất|Tan Son Nhat|SGN)(?=\s|$)\s*/i;
 const label=/^(?:Số hiệu chuyến bay|Mã chuyến bay|Chuyến\s+bay|Flight(?: number| no\.?)?)(?:\s*[:：]\s*|\s+|$)/i;
 const orderLabel=/^(?:Mã order|Mã đơn hàng|Order(?: ID)?)(?:\s*[:：]\s*|\s+|$)/i;
 const code=/^[a-z0-9]{6}$/i;
 const trimField=v=>v.split(/\s+(?=(?:Đón khách|Tiễn khách|Arrival|Departure|Dịch vụ chính|Ngày bay|Giờ bay|Giờ đến|PNR|Mã đặt chỗ|Ghi chú|\d{1,2}\/\d{1,2})(?:\s|:|\/|$))/i)[0].trim();
 function flightCode(value){
  const m=trimField(value).match(/^([a-z]{3}|[a-z][a-z0-9]|[0-9][a-z])[ -]?(\d{1,4})([a-z]?)$/i);
  return m&&Number(m[2])?(m[1]+m[2]+m[3]).toUpperCase():'';
 }
 const ids=new Set(),labelled=[],slots=[];
 const first=lines[0]||'';
 const lead=first.match(/^([a-z0-9]{6})\s+(?=(?:SGN|Tân Sơn Nhất|Tan Son Nhat)(?:\s|$))/i);
 if(lead)ids.add(lead[1]);
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(orderLabel.test(line)){
   const value=line.replace(orderLabel,'')||lines[i+1]||'';
   if(code.test(value))ids.add(value);
  }
  if(airportRow&&code.test(line)&&airport.test(lines[i+1]||''))ids.add(line);
  const match=line.match(label);
  const field=match?line.slice(match[0].length):null;
  const row=lead&&i===0?line.slice(lead[0].length):line;
  if(!match&&!(airportRow&&airport.test(row)))continue;
  const tail=match?field:row.replace(airport,'');
  const value=tail||lines[i+1]||'';
  const following=lines[i+(tail?1:2)]||'';
  // Two adjacent legs cannot be resolved without a specific flight field.
  const split=flightCode(following.replace(/^(?:\/|→|->|\+|&)\s*/,''));
  (match?labelled:slots).push(split?'':flightCode(value));
 }
 if(!ids.size&&airportRow&&code.test(first))ids.add(first);
 const order=ids.size===1?[...ids][0]:'';
 const values=new Set(labelled.length?labelled:slots);
 const flight=values.size===1?[...values][0]:'';
 return {order,flight:ids.size>1||reserved?.has(flight)||flight===order.toUpperCase()?'':flight};
}
