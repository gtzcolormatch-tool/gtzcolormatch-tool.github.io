// Switch 2 Pro Controller USB-C. No raw send or arbitrary write operation.
(() => {
'use strict'
const {FACTORY,REGION,STEP,u32}=Joy
const native=Platform.native
const browser=!!(Platform.reader&&window.isSecureContext&&typeof navigator.usb?.requestDevice==='function'&&
  typeof window.crypto?.randomUUID==='function'&&ColorMatchSession.supportsBackup&&
  document.featurePolicy?.allowsFeature?.('usb')!==false)
if(native?!window.colorMatchUSB:!browser)return
const canWrite=native?window.colorMatchUSBColors===true:browser
let active=null, opening=null
const sleep=ms=>new Promise(done=>setTimeout(done,ms))
const requireLink=id=>{
  if(!active||active.id!==id)throw Error('Reconnect the USB-C controller.')
  return active
}
async function release(link){
  if(!link||link.released)return
  link.released=true
  if(active===link)active=null
  clearInterval(link.watch)
  if(native){
    if(link.id)await native.call('usbClose',{session:link.id})
  }else{
    await window.ControllerTests?.release?.(link)
    link.guard?.close()
    if(link.device?.opened)await link.device.close().catch(()=>{})
  }
}
function lost(link){
  if(active!==link)return
  const notify=link.listen
  release(link).catch(()=>{})
  notify?.({type:'lost',session:link.id,message:'USB-C disconnected. Reconnect the Pro Controller.'})
}
async function choose(link){
  const device=link.device=await navigator.usb.requestDevice({filters:[{vendorId:0x057e,productId:0x2069}]})
  if(device.vendorId!==0x057e||device.productId!==0x2069)throw Error('Choose a Switch 2 Pro Controller.')
  if(link.cancel)return
  await device.open()
  if(!device.configuration)await device.selectConfiguration(1)
  const iface=device.configuration?.interfaces.find(i=>i.interfaceNumber===1)?.alternate
  const pipe=dir=>iface?.endpoints.find(e=>e.type==='bulk'&&e.direction===dir&&e.endpointNumber===2)
  if(iface?.interfaceClass!==255||!pipe('in')||!pipe('out'))throw Error('Unexpected Pro Controller USB interface.')
  if(link.cancel)return
  await device.claimInterface(1)
  link.id=crypto.randomUUID()
  link.guard=new ColorMatchSession(link.id,'P',true)
}
async function open(side){
  if(side!=='P'||active||opening)throw Error('Select one disconnected Switch 2 Pro Controller.')
  const link=opening={cancel:false}
  try{
    if(native){
      while(!link.cancel){
        link.id=await native.call('usbOpen',{side:'P'})
        if(link.id)break
        await sleep(600)
      }
    }else await choose(link)
    if(link.cancel)throw Error('USB-C connection canceled.')
    active=link
    if(native)link.watch=setInterval(async()=>{
      if(link.polling||link.reading||link.writing||active!==link)return
      link.polling=true
      try{if(!await native.call('usbPresent',{session:link.id}))lost(link)}
      catch{lost(link)}
      finally{link.polling=false}
    },1500)
    return link.id
  }catch(e){
    await release(link)
    if(e.name==='NotFoundError')throw Error('No USB device selected. Check your data cable and try again.')
    if(e.name==='SecurityError'||e.name==='NetworkError')throw Error('USB interface unavailable. Close other controller apps and check USB access.')
    throw e
  }finally{opening=null}
}
async function bulkRead(link,a){
  link.guard.expectRead(a)
  const request=Uint8Array.of(2,0x91,0,4,0,8,0,0,64,0x7e,0,0,a,a>>>8,a>>>16,0)
  const sent=await link.device.transferOut(2,request)
  if(sent.status!=='ok'||sent.bytesWritten!==16)throw Error('Could not send the USB read request.')
  const packet=await link.device.transferIn(2,1024)
  const v=packet.data
  if(packet.status!=='ok'||!v||v.byteLength<80)throw Error('Incomplete USB reply. Reconnect the controller.')
  const data=new Uint8Array(v.buffer,v.byteOffset,v.byteLength)
  if(data[0]!==2||data[1]!==1||data[3]!==4||data[8]!==STEP||u32(data,12)!==a)
    throw Error('Unexpected USB reply. Reconnect the controller.')
  link.guard.receive(data)
  return data.slice(16,80)
}
async function readBlock(session,address){
  const link=requireLink(session)
  if(link.hardware)throw Error('End hardware tests first.')
  if(link.reading||!Number.isInteger(address)||address%STEP||address<FACTORY||address>=FACTORY+REGION)
    throw Error('USB-C is limited to the 8 KiB backup region.')
  link.reading=true
  let timer
  try{
    const bytes=await Promise.race([
      native?native.call('usbRead',{session,address}):bulkRead(link,address),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('USB read timed out. Check the cable and reconnect.')),4500)})
    ])
    requireLink(session)
    if(bytes?.length!==STEP||!Array.from(bytes).every(b=>Number.isInteger(b)&&b>=0&&b<=255))
      throw Error('Invalid USB read. No backup saved.')
    return Uint8Array.from(bytes)
  }catch(e){
    lost(link)
    throw e
  }finally{clearTimeout(timer);link.reading=false}
}
async function browserColors(link,{serial,sha256,before,rgb}){
  const guard=link.guard
  if(serial!==guard.serial||sha256!==guard.base?.sha256||
     !Joy.same(before,guard.area.slice(24,25+rgb.length)))throw Error('Reconnect and verify the USB backup.')
  const packet=[2,145,0,253,0,9+rgb.length,0,0,1+rgb.length,126,0,0,24,48,1,0,before[0],...rgb]
  await guard.authorize(packet)
  requireLink(link.id)
  if(document.hidden)throw Error('Keep this tab visible to confirm the USB write.')
  const sent=await link.device.transferOut(2,Uint8Array.from(packet))
  if(sent.status!=='ok'||sent.bytesWritten!==packet.length)throw Error('USB transfer interrupted. Reconnect to inspect the colors.')
  const reply=await link.device.transferIn(2,1024)
  const v=reply.data
  return reply.status==='ok'&&v?.byteLength>=4&&v.getUint8(0)===2&&v.getUint8(1)===1&&v.getUint8(3)===253
}
Platform.usb={
  usb:true,sessionFiles:true,readBlock,canWrite,
  write(pad,colors,progress,type,event){return requireLink(pad.session).guard.write(pad,colors,progress,type,event)},
  async writeColors(session,change){
    const link=requireLink(session)
    if(!canWrite||!link.writing||link.used||link.reading)throw Error('Review the USB colors before writing.')
    link.used=true
    let timer
    try{
      const ack=native?await native.call('usbWriteColors',{session,...change}):await Promise.race([
        browserColors(link,change),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('USB acknowledgement timed out. Reconnect and inspect the colors.')),6500)})
      ])
      requireLink(session)
      return ack===true
    }finally{clearTimeout(timer)}
  },
  listen(id,fn){if(active?.id===id)active.listen=fn},
  backup(pad,progress){return requireLink(pad.session).guard.backup(pad,progress)},
  async call(op,args={}){
    if(op==='connect')return open(args.side)
    if(op==='test'){
      const link=requireLink(args.session)
      if(link.writing||link.reading)throw Error('Wait for verification to finish.')
      if(native)return native.call('test',args)
      return ControllerTests.usb(link,args)
    }
    if(op==='abort'){if(opening)opening.cancel=true;return}
    if(op==='disconnect'){if(active?.id===args.session)await release(active);return}
    if(op==='busy'&&canWrite){
      if(!args.value){
        if(active?.id===args.session)active.writing=false
        return native?native.call('usbBusy',args):active?.id===args.session?active.guard.setBusy(false):undefined
      }
      const link=requireLink(args.session)
      if(link.writing)throw Error('A USB write is already in progress.')
      if(link.hardware)throw Error('End hardware tests first.')
      if(native)await native.call('usbBusy',args)
      else link.guard.setBusy(true)
      link.used=false;link.writing=true
      return
    }
    if(op!=='read'&&op!=='save')throw Error('Unsupported USB operation.')
    const link=requireLink(args.session)
    if(native)return native.call(op,args)
    return op==='read'?link.guard.read(args.key):link.guard.save(args.key,args.value)
  }
}
if(browser)navigator.usb.addEventListener('disconnect',e=>{
  if(active?.device===e.device)lost(active)
})
if(browser)window.addEventListener('beforeunload',event=>{
  if(active?.guard?.operation==='write'){event.preventDefault();event.returnValue=true}
})
window.addEventListener('pagehide',()=>{
  if(opening)opening.cancel=true
  if(active)release(active).catch(()=>{})
})
})()
