// Web Bluetooth input and haptics, or WebUSB setup plus WebHID reports.
// No diagnostic action accepts an address, output bytes or custom strength.
(() => {
'use strict'
const haptic={
 L:'289326cb-a471-485d-a8f4-240c14f18241',
 R:'fa19b0fb-cd1f-46a7-84a1-bbb09e00c149',
 P:'cc483f51-9258-427d-a939-630c31f72b05'
}
const setup=[
 [16,145,0,1,0,0,0,0],[12,145,0,2,0,4,0,0,39,0,0,0],
 [12,145,0,4,0,4,0,0,35,0,0,0],[17,145,0,1,0,0,0,0],
 [3,145,0,10,0,4,0,0,9,0,0,0],[3,145,0,13,0,8,0,0,1,0,255,255,255,255,255,255]
]
function frame(s,target,level){
 if(![1,2,3].includes(target)||![0,1,2,3].includes(level))throw Error('Unknown rumble preset.')
 const bytes=new Uint8Array(s.wired?64:42)
 if(s.wired)bytes[0]=2
 for(let i=0;i<(s.pro?2:1);i++){
   const preset=(!s.pro||target&(1<<i))?level:0
   const low=[0,90,0,65][preset],high=[0,0,105,55][preset]
   const value=0x187+high*1024+0x112*2**20+low*2**30
   bytes[1+i*16]=0x50|(s.tick&15)
   for(let j=0;j<5;j++)bytes[2+i*16+j]=Math.floor(value/256**j)&255
 }
 s.tick++
 return bytes
}
async function timed(operation,ms=1100){
 let id
 try{
  return await Promise.race([operation,new Promise((_,reject)=>{
    id=setTimeout(()=>reject(Error('Controller test timed out. Reconnect to retry.')),ms)
  })])
 }finally{clearTimeout(id)}
}
function requireLive(link,s){
 if(link.hardware!==s||link.closed||link.released)throw Error('Controller test ended.')
}
function update(s,value,data,i){
 const stick=o=>data.getUint16(o,true)+data.getUint8(o+2)*65536
 s.down=value;s.seen|=value;s.seq++
 s.left=stick(i);s.right=stick(i+3)
}
async function bluetooth(link,s){
 const input=await link.channel.getCharacteristic('ab7de9be-89fe-49ad-828f-118f09df7fd2')
 const motor=await link.channel.getCharacteristic(haptic[link.side]).catch(()=>null)
 requireLive(link,s)
 if(!input.properties.notify)throw Error('Button reports unavailable. Reconnect the controller.')
 s.input=input
 s.listen=e=>{
  const data=e.target.value
  if(data.byteLength>=16)update(s,data.getUint32(4,true),data,10)
 }
 input.addEventListener('characteristicvaluechanged',s.listen)
 await input.startNotifications()
 requireLive(link,s)
 if(motor?.properties.writeWithoutResponse)s.send=(bytes,level)=>{
   const next=link.sent.then(()=>{
    if(level)requireLive(link,s)
    return motor.writeValueWithoutResponse(bytes)
   })
   link.sent=next.catch(()=>{})
   return next
 }
}
const pro=d=>d.vendorId===0x057e&&d.productId===0x2069
async function usb(link,s){
 if(!navigator.hid?.requestDevice)throw Error('USB tests need WebHID. Use desktop Chrome or Bluetooth.')
 const devices=await navigator.hid.requestDevice({filters:[{vendorId:0x057e,productId:0x2069}]})
 requireLive(link,s)
 const hid=devices[0]
 if(devices.length!==1||!pro(hid))throw Error('Choose your USB-C Pro Controller to test.')
 // The two browser APIs do not expose a common device ID. Require an
 // explicit HID selection and reject ambiguous or incompatible choices.
 const wires=(await navigator.usb.getDevices()).filter(pro)
 const pads=(await navigator.hid.getDevices()).filter(pro)
 if(wires.length!==1||wires[0]!==link.device||pads.length!==1||pads[0]!==hid)
  throw Error('Connect only one USB-C Pro Controller and select it in both pickers.')
 if(!hid.collections.some(c=>c.usagePage===1&&[4,5].includes(c.usage)&&
    c.inputReports.some(i=>i.reportId===9)&&c.outputReports.some(o=>o.reportId===2)))
  throw Error('Select the wired Switch 2 Pro gamepad, or try Bluetooth.')
 requireLive(link,s)
 if(hid.opened)throw Error('This gamepad is already open.')
 await hid.open()
 if(link.hardware!==s){await hid.close();throw Error('Test canceled.')}
 s.hid=hid
 s.listen=e=>{
   if(e.reportId===9&&e.data.byteLength>=11)update(s,e.data.getUint32(2,true)&0x1fffff,e.data,5)
 }
 hid.addEventListener('inputreport',s.listen)
 // The browser separates the one-byte report ID on both input and output.
 s.send=bytes=>hid.sendReport(2,bytes.subarray(1))
 for(const command of setup){
  requireLive(link,s)
  const sent=await timed(link.device.transferOut(2,Uint8Array.from(command)))
  if(sent.status!=='ok'||sent.bytesWritten!==command.length)throw Error('USB input setup failed. Reconnect.')
  const {status,data}=await timed(link.device.transferIn(2,1024))
  if(status!=='ok'||!data||data.byteLength<4||data.getUint8(0)!==command[0]||
    !(data.getUint8(1)&1)||data.getUint8(3)!==command[3])throw Error('Unexpected USB setup reply. Reconnect.')
 }
}
async function release(link){
 const s=link.hardware
 if(!s)return
 link.hardware=null
 s.input?.removeEventListener('characteristicvaluechanged',s.listen)
 s.hid?.removeEventListener('inputreport',s.listen)
 if(s.playing&&s.send)await timed(s.send(frame(s,3,0))).catch(()=>{})
 if(s.hid?.opened)await s.hid.close().catch(()=>{})
 if(!link.closed&&s.input)await timed(s.input.stopNotifications()).catch(()=>{})
}
async function test(link,{action,session,target,level},wired){
 if(session!==link.id||link.closed||link.released)throw Error('Reconnect the controller.')
 if(action==='end'){await release(link);return []}
 if(link.guard.operation||link.guard.busy||link.reading||link.writing)throw Error('Wait for verification to finish.')
 if(action==='start'){
   if(link.hardware)throw Error('End the current tests first.')
   const s=link.hardware={wired,pro:wired||link.side==='P',down:0,seen:0,seq:0,tick:0}
   try{
     if(wired)await usb(link,s)
     else await bluetooth(link,s)
     requireLive(link,s)
     s.ready=true
     return []
   }catch(e){
     if(link.hardware===s)await release(link)
     throw e
   }
 }
 const s=link.hardware
 if(!s?.ready)throw Error('Start hardware tests first.')
 if(wired&&['nfcStart','nfcStatus','nfcStop'].includes(action)){
  if(s.readingNFC||s.playing)throw Error('Wait for the current test to finish.')
  const cmd=Uint8Array.from(ReaderTest.packet(action))
  s.readingNFC=true
  try{
   const sent=await timed(link.device.transferOut(2,cmd))
   if(sent.status!=='ok'||sent.bytesWritten!==cmd.length)throw Error('USB request failed. Reconnect.')
   requireLive(link,s)
   const {status,data}=await timed(link.device.transferIn(2,1024))
   requireLive(link,s)
   if(status!=='ok'||!data||data.byteLength<8)throw Error('No NFC reply. Check the cable and reconnect.')
   return Array.from(new Uint8Array(data.buffer,data.byteOffset,Math.min(data.byteLength,27)))
  }finally{s.readingNFC=false}
 }
 if(action==='sample'){
  const out=[s.down,s.seen,s.seq,s.left||0,s.right||0]
  s.seen=0
  return out
 }
 if(action!=='pulse')throw Error('Unknown hardware test.')
 if(!s.send)throw Error('Rumble is unavailable on this connection.')
 const bytes=frame(s,target,level)
 if(level&&document.hidden)throw Error('Keep the test tab visible.')
 if(level)s.playing=true
 await timed(s.send(bytes,level))
 if(!level)s.playing=false
 return []
}
Object.assign(ControllerTests,{release,usb:(link,args)=>test(link,args,true),ble:(link,args)=>test(link,args,false)})
})()
