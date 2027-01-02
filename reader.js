// Browser transport. Each connection owns its backup and color-write gate.
(() => {
'use strict'
if(Platform.native)return
const service='ab7de9be-89fe-49ad-828f-118f09df7fd0'
const command='649d4ac9-8eb7-4e6c-af44-1ea54fe5f005'
const response='c765a961-d9d8-4d36-a20a-5315b111836a'
const products={L:0x67,R:0x66,P:0x69}
const links=new Map()
let opening=null
// Browser identity affects the recommendation only. Use the actual APIs to
// decide what to enable, without prompting for Bluetooth or folder permissions.
const available=!!window.isSecureContext&&typeof navigator.bluetooth?.requestDevice==='function'&&
  typeof window.crypto?.randomUUID==='function'&&document.featurePolicy?.allowsFeature?.('bluetooth')!==false
const canBackup=available&&ColorMatchSession.supportsBackup
const limitation=!window.isSecureContext?'Open the HTTPS site in desktop Chrome to use Bluetooth.':
  !available?'Use desktop Chrome to connect a controller, or choose Try demo here.':
  !canBackup?'Read only. Open this page in desktop Chrome to back up and write colors.':''
function disconnect(link,lost=false){
  if(!link||link.closed)return
  link.closed=true
  window.ControllerTests?.release?.(link)
  link.guard.close()
  links.delete(link.id)
  link.device?.removeEventListener('gattserverdisconnected',link.onLost)
  link.input?.removeEventListener('characteristicvaluechanged',link.onInput)
  if(link.device?.gatt.connected)link.device.gatt.disconnect()
  if(lost)link.listen?.({session:link.id,type:'lost',message:'Bluetooth disconnected. Reconnect to read the controller again.'})
}
async function connect(side){
  if(!available)throw new Error('Use desktop Chrome or Edge on HTTPS or localhost for Bluetooth.')
  if(!Object.hasOwn(products,side)||opening||Array.from(links.values()).some(x=>x.side===side))
    throw new Error('Select one disconnected controller at a time.')
  // The browser strips the company ID. Match vendor, product and the six
  // zero pairing bytes in the remaining advertisement, as on Windows.
  const dataPrefix=new Uint8Array(16),mask=new Uint8Array(16)
  dataPrefix.set([126,5,products[side],32],3)
  mask.fill(255,3,7)
  mask.fill(255,10)
  const link={side,id:crypto.randomUUID(),sent:Promise.resolve()}
  link.guard=new ColorMatchSession(link.id,side)
  opening=link
  const check=()=>{
    if(link.closed){
      if(link.device?.gatt.connected)link.device.gatt.disconnect()
      throw new Error('Connection canceled.')
    }
  }
  try{
    const device=await navigator.bluetooth.requestDevice({
      filters:[{manufacturerData:[{companyIdentifier:0x0553,dataPrefix,mask}]}],
      optionalServices:[service]
    })
    if(link.closed)throw new Error('Connection canceled.')
    if(Array.from(links.values()).some(x=>x.device.id===device.id))throw new Error('That controller is already connected.')
    link.device=device
    link.onLost=()=>disconnect(link,true)
    device.addEventListener('gattserverdisconnected',link.onLost)
    const server=await device.gatt.connect()
    check()
    const channel=await server.getPrimaryService(service)
    link.channel=channel
    check()
    link.output=await channel.getCharacteristic(command)
    check()
    link.input=await channel.getCharacteristic(response)
    check()
    if(!link.output.properties.writeWithoutResponse||!link.input.properties.notify)
      throw new Error('Missing the controller command or notification channel.')
    link.onInput=e=>{
      const view=e.target.value
      const data=Array.from(new Uint8Array(view.buffer,view.byteOffset,view.byteLength))
      link.guard.receive(data)
      if(!link.closed)link.listen?.({session:link.id,type:'packet',data})
    }
    link.input.addEventListener('characteristicvaluechanged',link.onInput)
    await link.input.startNotifications()
    check()
    links.set(link.id,link)
    return link.id
  }catch(e){
    disconnect(link)
    if(e.name==='NotFoundError')throw new Error(link.device?'Controller service unavailable. Close other controller apps and retry.':'No controller selected. Hold SYNC while the browser picker is open.')
    if(e.name==='SecurityError'||e.name==='NotAllowedError')throw new Error('Check Bluetooth permission for this site and your browser.')
    throw e
  }finally{if(opening===link)opening=null}
}
function session(pad){
  const link=links.get(pad.session)
  if(!link||link.closed)throw new Error('Reconnect the controller.')
  return link.guard
}
Platform.reader={
  doubleHeader:true,sessionFiles:true,available,canBackup,limitation,
  backup:(pad,progress)=>session(pad).backup(pad,progress),
  write:(pad,colors,progress,type,event)=>session(pad).write(pad,colors,progress,type,event),
  listen(id,fn){const link=links.get(id);if(link)link.listen=fn},
  async call(op,args={}){
    const link=links.get(args.session)
    if(op==='connect')return connect(args.side)
    if(op==='abort')return disconnect(opening)
    if(op==='disconnect')return disconnect(link)
    if(op==='read')return link?link.guard.read(args.key):null
    if(op==='busy'&&!args.value&&!link)return
    if(!link||link.closed)throw new Error('Reconnect to the controller.')
    if(op==='test')return ControllerTests.ble(link,args)
    const reader=op==='send'&&link.hardware?.ready&&Array.isArray(args.data)&&ReaderTest.allows(link.side,args.data)
    if(link.hardware&&(op==='busy'&&args.value||op==='send'&&args.data?.[0]!==9&&!reader))throw Error('End hardware tests first.')
    if(op==='save')return link.guard.save(args.key,args.value)
    if(op==='busy')return link.guard.setBusy(args.value)
    if(op!=='send'||!Array.isArray(args.data))throw new Error('Unsupported browser command.')
    const packet=args.data.slice()
    const pending=link.sent.then(async()=>{
      if(reader){
        if(!link.hardware?.ready||link.guard.busy||link.guard.operation)throw Error('Reader unavailable. Reopen Tests.')
      }else await link.guard.authorize(packet)
      if(link.closed)throw new Error('Disconnected.')
      return link.output.writeValueWithoutResponse(Uint8Array.from(packet))
    })
    link.sent=pending.catch(()=>{})
    return pending
  }
}
window.addEventListener('beforeunload',event=>{
  if([...links.values()].some(link=>link.guard.operation==='write')){
    event.preventDefault()
    event.returnValue=true
  }
})
window.addEventListener('pagehide',()=>{
  disconnect(opening)
  for(const link of links.values())disconnect(link,true)
})
})()

// The public tool has no connection to the store beyond these outbound links.
document.addEventListener('DOMContentLoaded',()=>{
  const urls={
    shop:'https://gametraderzero.com/',
    toolkit:'https://github.com/CTCaer/jc_toolkit',
    ounce:'https://github.com/Common-Leap/ounce-controller-kit'
  }
  for(const el of document.querySelectorAll('#aboutPage [data-site]')){
    const a=document.createElement('a')
    a.textContent=el.textContent
    a.href=urls[el.dataset.site]
    a.target='_blank'
    a.rel='noopener noreferrer'
    el.replaceChildren(a)
  }
  const notice=document.getElementById('beta')
  const {available,canBackup}=Platform.reader
  const {userAgentData,userAgent}=navigator
  const desktopChrome=!(userAgentData?.mobile||/Android|Mobile|iPhone|iPad/.test(userAgent))&&
    (userAgentData?.brands?.length?userAgentData.brands.some(b=>b.brand==='Google Chrome'):
      /\bChrome\//.test(userAgent)&&!/(?:Edg|OPR|Electron)\//.test(userAgent))
  if(!canBackup||!desktopChrome){
    document.getElementById('browserTitle').textContent=canBackup?'Desktop Chrome recommended':'Use Chrome on a computer'
    document.getElementById('browserMessage').textContent=!window.isSecureContext?
      'Bluetooth requires HTTPS. You can still try the demo here.':
      !available&&Platform.usb?'Bluetooth is unavailable. You can still back up a Pro Controller over USB-C or try the demo.':
      !available?'This browser can’t connect to a controller. You can still try the demo.':
      !canBackup?'You can read colors here, but this browser can’t save the backup needed to write changes.':
      'If you have trouble connecting or saving a backup, open this page in Google Chrome on a computer.'
    document.getElementById('browserWarning').hidden=false
    notice.setAttribute('aria-describedby','browserWarning betaInfo betaRisk')
  }
  notice.addEventListener('cancel',event=>event.preventDefault())
  notice.addEventListener('close',()=>document.querySelector(available?'[data-action="connectL"]':'#demo')?.focus({preventScroll:true}))
  notice.showModal()
})
