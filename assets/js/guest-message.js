// Build draft links only. Sheet exports have a separate wa.me allowlist.
function sgnWhatsApp(number,body='',sheet=false){
 if(!/^[1-9]\d{7,14}$/.test(number||''))return '';
 const device=globalThis.navigator;
 const mobile=device?.userAgentData?.mobile||/Android|iPhone|iPad|iPod|Mobile/i.test(device?.userAgent||'')||
  (device?.platform==='MacIntel'&&device.maxTouchPoints>1);
 const short=sheet||mobile;
 const url=short?'https://wa.me/'+number:'https://web.whatsapp.com/send?phone='+number;
 return body?url+(short?'?':'&')+'text='+encodeURIComponent(body):url;
}

function sgnWelcome(b,partner,team,link){
 const sign=b.welcomeSignAttached===true?'Please look for the welcome sign in the attached photo before passport control.':
  partner?(team?'We’ll':'I’ll')+' be waiting for you before passport control with a welcome sign.':
  'Before passport control, please look for the welcome sign shown here: '+link;
 const help='If you cannot find the sign, please message '+(team?'us':'me')+
  (partner&&b.welcomeSignAttached!==true?' for help.':' or show the photo of the sign to someone holding a welcome sign nearby.');
 return sign+'\n\n'+help;
}
