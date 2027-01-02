// ColorMatch for Switch 2 by GameTraderZero — controller protocol. Transport and storage are injected for testing.
(() => {
'use strict'
const FACTORY = 0x13000, REGION = 8192, SIZE = 2097152, STEP = 64
const same = (a,b) => a.length === b.length && a.every((v,i) => v === b[i])
const hex = a => Array.from(a, x => x.toString(16).padStart(2,'0')).join('').toUpperCase()
const valid = c => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)
const stock = (side,count=4) => {
  if(side==='P'){
    const standard=['#232323','#A0A0A0','#E6E6E6','#323232']
    return count===9?expand(side,standard):standard
  }
  const accent = side === 'L' ? '#9BE1E6' : '#FF8C5F'
  return ['#323232','#AAAAAA',accent,'#323232',...(count===5 ? [accent] : [])]
}
const fail = msg => { throw new Error(msg) }
const now = () => new Date().toISOString()
const encode = data => {
  let out=''
  for(let i=0;i<data.length;i+=24576) out+=btoa(String.fromCharCode(...data.subarray(i,i+24576)))
  return out
}
const decode = b => Uint8Array.from(atob(b), c=>c.charCodeAt(0))
async function hash(data) {
  if(!globalThis.crypto?.subtle) fail('Secure local checksums are unavailable. Open the desktop app.')
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',data)))
}
// Controller design formats refer to different parts on different models.
// Only interpret layouts documented for a Switch 2 Pro Controller.
const proParts = type => type===1 ? ['Body','Buttons','Accent','Grips'] :
  type===4 ? ['Body','Buttons','Top accent','Grips','Left trigger','Right trigger','Stick caps','Left stick ring','Right stick ring'] : []
const linkedSlots = side => side==='P' ? [0,1,2,3,2,2,0,2,2] : [0,1,2,3,2]
const expand = (side,colors) => colors.length===4 ? linkedSlots(side).map(i=>colors[i]) : colors.slice()
const countFor = (side,type) => side==='P' ? proParts(type).length :
  !['L','R'].includes(side)||!Number.isInteger(type)||type<2||type>254 ? 0 : type<=4 ? 4 : 5
const blank = bytes => bytes.every(v=>v===0||v===255)
// Never canonicalize a factory subtype during a same-mode edit.
function canSwitch(side,a,b) {
  const small=side==='P'?[1]:[2,3,4], extended=side==='P'?4:5
  return ['P','L','R'].includes(side) && ((small.includes(a)&&b===extended)||(a===extended&&small.includes(b)))
}
function targetType(id,base,count) {
  if(!id?.colors.length || ![4,linkedSlots(id.side).length].includes(count))return null
  if(count===id.colors.length)return id.type
  const other=count===4 ? (id.side==='P'?1:2) : (id.side==='P'?4:5)
  const type=base?.colors.length===count?base.type:other
  return canSwitch(id.side,id.type,type)?type:null
}
const colorEnd = (side,type) => 25+3*countFor(side,type)
// Outside the active color record, factory data must still match the backup.
// Reducing an originally extended layout to four colors leaves FF padding.
function matchesBackup(current,id,base){
  const from=colorEnd(id.side,id.type), original=colorEnd(id.side,base.type)
  return current.length===REGION && current.every((v,i)=>(i>=24 && i<from)||
    (i>=from&&i<original ? v===255 : base.bytes[i]===v))
}
function validRecord(id,record) {
  if(!id?.colors.length || !record.length)return false
  const type=record[0]
  if(type!==id.type&&!canSwitch(id.side,id.type,type))return false
  const n=countFor(id.side,type)
  return record.length===1+3*Math.max(n,id.colors.length) &&
    (n>=id.colors.length || blank(record.slice(13)))
}
function identify(data,side) {
  const product = side==='P'?105:side==='L'?103:side==='R'?102:null
  if(!product || data.length<64 || data[18]!==126 || data[19]!==5 || data[20]!==product || data[21]!==32)
    fail(side==='P'?'This device is not a Switch 2 Pro Controller.':'This device does not match the selected Joy-Con 2 side.')
  const serial = String.fromCharCode(...data.slice(2,18)).replace(/[\x00\xff]+$/g,'')
  if(!/^[A-Z0-9]{8,16}$/.test(serial)) fail('Cannot verify the controller serial number.')
  const type = data[24], count = countFor(side,type)
  const colors = Array.from({length:count},(_,i)=>'#'+hex(data.slice(25+i*3,28+i*3)))
  return {serial,side,type,colors}
}
const u32 = (arr,i) => (arr[i]|arr[i+1]<<8|arr[i+2]<<16|arr[i+3]<<24)>>>0
const build = (op,sub,payload=[]) => [op,145,1,sub,0,payload.length,0,0,...payload]
const flash = (op,addr,bytes=[]) => build(2,op,[bytes.length||STEP,126,0,0,addr&255,addr>>8&255,addr>>16&255,0,...bytes])
const light = build(9,7,[1,0,0,0,0,0,0,0])

class Pad {
  // The connection palette survives writes but never follows a controller
  // across a disconnect. The live record and the first backup have other jobs.
  #joyStart=null
  constructor(side,host,lost=()=>{}) {
    this.side=side; this.host=host; this.onLost=lost
    this.session=null; this.pending=null; this.lastLED=0; this.task=null
    this.info={}; this.id=null; this.base=null; this.block=''; this.pause=false
  }
  get connected(){return !!this.session}
  get joyStock(){
    const start=this.#joyStart
    if(!this.connected||!start||start.session!==this.session||start.side!==this.side||
       this.id?.side!==this.side||start.serial!==this.id.serial)return null
    return start.colors.slice()
  }
  async doTask(name,fn) {
    if(this.task) fail('Wait for this controller to finish.')
    this.task=name
    try {return await fn()} finally {this.task=null}
  }
  get prefix(){return this.id.serial}
  read(key){return this.host.call('read',this.host.sessionFiles?{key,session:this.session}:{key})}
  save(key,value){return this.host.call('save',this.host.sessionFiles?{key,value,session:this.session}:{key,value})}
  async json(key,otherwise) {
    const value=await this.read(this.prefix+key)
    if(!value) return otherwise
    try {return JSON.parse(value)} catch {fail('A local record is unreadable. Check the backup folder.')}
  }
  put(key,value){return this.save(this.prefix+key,JSON.stringify(value))}
  receive(e){
    if(!this.connected || e.session!==this.session) return
    if(e.type==='lost') this.closed(e.message||'The controller disconnected.')
    if(e.type==='packet' && this.pending && Array.isArray(e.data)) this.pending.match(Uint8Array.from(e.data))
  }
  closed(message){
    const session=this.session
    this.#joyStart=null
    if(!session) return
    clearInterval(this.timer); this.host.listen(session,null)
    this.usbProof=null
    this.session=null; this.pending?.reject(new Error(message||'Disconnected.'))
    if(message) this.onLost(message)
  }
  async disconnect(){
    const session=this.session
    this.closed()
    if(session) await this.host.call('disconnect',{session}).catch(()=>{})
  }
  async connect(){
    return this.doTask('Connecting',async()=>{
      if(this.host.usb&&this.side!=='P')fail('USB-C requires a Switch 2 Pro Controller.')
      if(this.connected) fail('This controller is already connected.')
      this.id=null; this.base=null; this.info={}; this.block=''; this.lastLED=0
      try {
        this.session=await this.host.call('connect',{side:this.side})
        if(!this.session) fail('No controller found.')
        this.host.listen(this.session,e=>this.receive(e))
        if(this.side==='P')this.id=await this.proHeader()
        else {
          const first=await this.blockAt(FACTORY)
          this.id=identify(first,this.side)
          if(this.host.doubleHeader&&!same(first,await this.blockAt(FACTORY)))fail('The two controller reads differed. Reconnect and try again.')
        }
        await this.refreshBackup()
        if(!this.connected) fail('The connection closed during setup.')
        if(this.side!=='P'&&this.id.colors.length){
          this.#joyStart={session:this.session,side:this.side,serial:this.id.serial,colors:this.id.colors.slice()}
        }
        if(!this.host.usb)this.timer=setInterval(()=>{
          if(!this.task && this.connected) this.heartbeat=this.doTask('Keepalive',()=>this.keepAlive()).catch(async e=>{
            const closing=this.disconnect()
            this.onLost(e.message)
            await closing
          })
        },950)
        return this.id
      } catch(e) {await this.disconnect(); throw e}
    })
  }
  async proHeader(){
    if(this.side!=='P')fail('Select the Pro Controller first.')
    const first=await this.blockAt(FACTORY)
    const info=identify(first,'P')
    if(this.id && (this.id.serial!==info.serial || this.id.type!==info.type))fail('The controller changed. Reconnect to read it again.')
    if(!same(first,await this.blockAt(FACTORY)))fail('The two Pro Controller reads differed. Reconnect and try again.')
    if(!this.connected)fail('The controller disconnected during the read.')
    return info
  }
  async refreshPro(){
    if(this.side!=='P' || !this.id || !this.connected)fail('Connect the Pro Controller first.')
    return this.doTask('Read Pro',async()=>{
      try{return this.id=await this.proHeader()}
      catch(e){await this.disconnect();throw e}
    })
  }
  // One in-flight request per side. Register first so a very fast reply is not lost.
  exchange(packet,accept,limit=1600){
    if(this.host.usb)fail('USB-C accepts backup reads only.')
    if(packet[0]===2 && packet[3]===253){
      if(this.task!=='Writing' || !this.base || this.block || !validRecord(this.id,packet.slice(16)) ||
         !same(packet,flash(253,FACTORY+24,packet.slice(16))))
        fail('Blocked an invalid '+(this.side==='P'?'Pro Controller':'Joy-Con')+' color change.')
    }
    if(!this.session) fail('Reconnect the controller.')
    if(this.pending) fail('A previous operation is still pending.')
    const session=this.session
    return new Promise((resolve,reject)=>{
      let done=false
      const finish=(fn,value)=>{
        if(done)return
        done=true;clearTimeout(timeout);this.pending=null;fn(value)
      }
      const timeout=setTimeout(()=>finish(resolve,null),limit)
      const err=e=>finish(reject,e instanceof Error?e:new Error(String(e)))
      this.pending={match:p=>{if(accept(p)) finish(resolve,p)}, reject:err}
      Promise.resolve().then(()=>this.host.call('send',{session,data:packet})).catch(err)
    })
  }
  async keepAlive(force=false){
    if(!force && Date.now()-this.lastLED<9000) return
    await this.exchange(light,p=>p[0]===9 && p[3]===7,1500)
    this.lastLED=Date.now()
  }
  // One read before input monitoring starts. Never mark it as a backup.
  async joyStickCalibration(){
    if(!['L','R'].includes(this.side)||!this.connected||!this.id||this.host.usb||this.host.demo)return null
    const session=this.session
    if(this.task==='Keepalive')await this.heartbeat
    if(this.session!==session)return null
    return this.doTask('Reading stick range',async()=>{
      const address=FACTORY+0x80
      const r=await this.exchange(flash(4,address),p=>p.length>=80&&p[0]===2&&p[1]===1&&p[3]===4&&
        p[8]===STEP&&u32(p,12)===address,1200)
      return r&&this.session===session?r.slice(16+0x28,16+0x31):null
    })
  }
  async blockAt(address){
    if(address<0 || address>=SIZE || address%STEP) fail('Invalid flash address.')
    if(this.host.usb)return this.host.readBlock(this.session,address)
    await this.keepAlive()
    for(let i=0;i<4;i++){
      const r=await this.exchange(flash(4,address),p=>p.length>=80 && p[0]===2 && p[1]===1 &&
        p[3]===4 && p[8]===STEP && u32(p,12)===address)
      if(r) return r.slice(16,80)
    }
    fail('The controller stopped replying. Reconnect it and try again.')
  }
  async area(progress=()=>{},expectedType=this.id.type){
    const bytes=new Uint8Array(REGION)
    for(let i=0;i<REGION;i+=STEP) {
      bytes.set(await this.blockAt(FACTORY+i),i)
      progress(i+STEP,REGION)
    }
    const info=identify(bytes,this.side)
    if(info.serial!==this.id.serial || info.type!==expectedType) fail('The controller identity or color format changed. Reconnect it.')
    return bytes
  }
  async details(){
    return this.doTask('Reading details',async()=>{
      await this.keepAlive()
      const get=op=>this.exchange(build(op,1),p=>p[0]===op && p[3]===1,1200)
      const fw=await get(16)
      if(fw?.[1]===1 && fw.length>=11) this.info.firmware=fw.slice(8,11).join('.')
      // An empty query asks for the peripheral address only. Never send pairing data.
      const mac=await get(21)
      if(mac?.[1]===1 && mac.length>=17 && mac[10]===1){
        const value=hex(mac.slice(11,17).reverse())
        if(!/^(0{12}|F{12})$/.test(value))this.info.mac=value.match(/../g).join(':')
      }
      await this.stats()
      return this.info
    })
  }
  async stats(){
    const session=this.session
    if(!session)return
    const result=await this.host.call('stats',{session}).catch(()=>null)
    if(this.session===session && result) Object.assign(this.info,result)
  }
  async baseline(){
    const [meta,saved]=await Promise.all([this.json('.quick.json',null),this.read(this.prefix+'.bin')])
    if(!meta && !saved)return null
    if(!meta || !saved)fail('Incomplete backup. Recover the missing backup file before writing.')
    const bytes=decode(saved)
    if(bytes.length!==REGION || meta.sha256!==await hash(bytes))fail('Backup checksum failed. Writing is locked.')
    const id=identify(bytes,this.side)
    if(id.serial!==this.prefix || meta.serial!==id.serial || meta.side!==id.side ||
       (id.type!==this.id.type&&!canSwitch(this.side,id.type,this.id.type)))
      fail('Backup belongs to a different controller or color format.')
    if(id.colors.length===4 && this.id.colors.length>4 && !blank(bytes.subarray(37,colorEnd(this.side,this.id.type))))
      fail('The original backup has data in the extra color slots. Writing is locked.')
    return {...meta,bytes,type:id.type,colors:id.colors}
  }
  async refreshBackup(){
    this.usbProof=null
    this.base=null
    try{this.base=await this.baseline()}catch(e){this.block=e.message}
  }
  async backup(progress,reuse=false){
    return this.doTask('Quick backup',async()=>{
      this.usbProof=null
      if(!this.connected || !this.id || this.block)fail(this.block||'Connect a controller first.')
      const previous=await this.baseline()
      if(this.host.usb&&this.base&&previous?.sha256!==this.base.sha256)
        fail('Original backup missing or changed. Check the folder and reconnect.')
      if(previous&&!reuse) fail('The original backup is already saved.')
      const first=await this.area((n,total)=>progress?.('Reading',n,total))
      const second=await this.area((n,total)=>progress?.('Checking',n,total))
      if(!same(first,second)) fail('The two reads differ. No backup was saved. Retry with the controller nearby.')
      if(!same(identify(first,this.side).colors,this.id.colors))fail('Colors changed. Reconnect before backing up.')
      if(previous){
        const verified=await this.baseline()
        if(!verified||verified.sha256!==previous.sha256||!matchesBackup(first,this.id,verified))
          fail('The saved backup does not match this controller. Writing is locked.')
        this.base=verified
        if(this.host.usb)this.usbProof={session:this.session,sha256:verified.sha256}
        return
      }
      const meta={serial:this.prefix,side:this.side,saved:now(),bytes:REGION,sha256:await hash(first)}
      await this.save(this.prefix+'.bin',encode(first))
      await this.put('.quick.json',meta)
      const verified=await this.baseline()
      if(!verified || !same(verified.bytes,first))fail('Unable to verify the saved backup.')
      this.base=verified
      if(this.host.usb)this.usbProof={session:this.session,sha256:verified.sha256}
    })
  }
  async history(){
    const entries=await this.json('.history.json',[])
    const ok=c=>Array.isArray(c)&&[4,linkedSlots(this.side).length].includes(c.length)&&c.every(valid)
    if(!Array.isArray(entries)||!entries.every(x=>ok(x?.colors)&&ok(x.before)&&typeof x.time==='string'))
      fail('Invalid color history. Check the local history file before writing.')
    return entries
  }
  async write(colors,progress,confirmedType=this.id?.type){
    const wired=this.host.usb
    if(wired&&(!this.host.canWrite||this.side!=='P'||this.usbProof?.session!==this.session||
        this.usbProof?.sha256!==this.base?.sha256||this.id?.type!==confirmedType))
      fail('USB-C requires a verified backup on this connection and the current color format.')
    return this.doTask('Writing',async()=>{
      if(!this.session || !this.base || this.block)fail(this.block||'Create a verified quick backup first.')
      const target=targetType(this.id,this.base,colors?.length)
      if(!Array.isArray(colors) || target===null || target!==confirmedType || !Array.from(colors).every(valid))
        fail('Invalid palette for this controller.')
      const draft=colors.map(c=>c.toUpperCase())
      if(same(draft,this.id.colors))fail('These colors are already on the controller.')
      const base=await this.baseline()
      if(!base || base.sha256!==this.base.sha256)fail('Original backup changed or missing.')
      const current=await this.area((n,t)=>progress?.('Checking backup',n,t))
      const from=colorEnd(this.side,this.id.type), to=colorEnd(this.side,target)
      const original=colorEnd(this.side,base.type)
      if(!matchesBackup(current,this.id,base)) {
        this.block='Factory data differs from the backup. Writing is locked.'
        fail(this.block)
      }
      if(!same(identify(current,this.side).colors,this.id.colors))fail('Colors changed externally. Reconnect to review.')
      if(to>from&&!blank(current.subarray(from,to)))fail('The extra color slots already contain data. Nothing was written.')
      const desired=current.slice()
      desired[24]=target
      if(to<from){
        if(original===to)desired.set(base.bytes.subarray(to,from),to)
        else desired.fill(255,to,from)
      }
      draft.forEach((c,i)=>desired.set(c.slice(1).match(/../g).map(h=>parseInt(h,16)),25+i*3))
      const history=await this.history()
      const tested=wired?base.sha256:await this.read(this.prefix+'.probe')
      let attempted=false
      const commit=async(expected,label,end)=>{
        if(!wired)await this.keepAlive(true)
        progress?.(label,0,REGION)
        attempted=true
        const acknowledged=wired?await this.host.writeColors(session,{
          serial:this.prefix,sha256:base.sha256,before:Array.from(current.slice(24,from)),
          rgb:Array.from(expected.slice(25,end))
        }):(await this.exchange(flash(253,FACTORY+24,Array.from(expected.slice(24,end))),
          p=>p.length>=4 && p[0]===2 && p[3]===253,5000))?.[1]===1
        const actual=await this.area((n,t)=>progress?.(label,n,t),expected[24])
        if(!same(actual,expected))fail(same(actual,current)?'The controller refused the change.':'Unexpected readback. Keep the original backup and stop writing.')
        if(!acknowledged)fail('Write was not acknowledged. Reconnect to inspect the colors.')
        attempted=false
      }
      const session=this.session
      if(!session)fail('Reconnect before writing.')
      await this.host.call('busy',{value:true,session})
      try{
        if(tested!==base.sha256) {
          await commit(current,'Verifying original',from)
          await this.save(this.prefix+'.probe',base.sha256)
        }
        await commit(desired,'Verifying colors',Math.max(from,to))
        const before=this.id.colors
        this.id=identify(desired,this.side)
        const changes=[{time:now(),before,colors:draft},...history].slice(0,150)
        try {await this.put('.history.json',changes)}
        catch {return 'Colors verified, but history could not be saved.'}
        return 'Colors written and verified.'
      } catch(e){
        if(attempted){this.block='Write interrupted. Reconnect and inspect the colors before continuing.';await this.disconnect()}
        throw e
      } finally {await this.host.call('busy',{value:false,session})}
    })
  }

  async archives(){
    const files=await this.json('.archives.json',[])
    if(!Array.isArray(files)||!files.every(f=>typeof f?.file==='string' && typeof f.sha256==='string' && typeof f.time==='string'))
      fail('Invalid archive index. Check the archive files.')
    return files
  }
  async partial(){return this.json('.resume.json',null)}
  async resetPartial(){
    await this.put('.resume.json',null)
    await this.save(this.prefix+'.partial','')
  }
  async verifyFile(meta){
    if(!new RegExp('^'+this.prefix+'-[0-9]+\\.spi$').test(meta.file))fail('Unexpected archive filename.')
    const bytes=decode(await this.read(meta.file)||'')
    if(bytes.length!==SIZE || await hash(bytes)!==meta.sha256 ||
      identify(bytes.subarray(FACTORY),this.side).serial!==this.prefix)fail('Archive verification failed.')
    return true
  }
  async archive(progress=()=>{}){
    if(this.host.usb)fail('USB-C only supports the 8 KiB backup.')
    return this.doTask('Full archive',async()=>{
      if(!this.id || !this.session)fail('Connect the controller first.')
      this.pause=false
      const meta=await this.partial()
      const bytes=new Uint8Array(SIZE)
      let count=0,checkpoint=0
      const path=this.prefix+'.partial'
      if(meta){
        const saved=decode(await this.read(path)||'')
        if(!Number.isInteger(meta.length)||meta.length<=0||meta.length>SIZE||meta.length%STEP||
          saved.length<meta.length || meta.sha256!==await hash(saved.subarray(0,meta.length)))
          fail('The partial archive failed its checksum. Discard it to start over.')
        bytes.set(saved.subarray(0,meta.length));count=checkpoint=meta.length
      }
      // Preserve address order in the file. Revalidate factory data on every resume.
      const fingerprint=await this.area((i,t)=>progress('Checking controller',i,t))
      const factoryHash=await hash(fingerprint)
      if(meta && meta.factory!==factoryHash)fail('Colors or factory data changed. Discard the partial archive to start over.')
      const journal=async()=>{
        if(checkpoint===count)return
        const data=bytes.subarray(0,count)
        await this.save(path,encode(data))
        await this.put('.resume.json',{length:count,sha256:await hash(data),factory:factoryHash})
        checkpoint=count
      }
      const started=performance.now(),start=count
      let tick=started-200
      try {
        while(count<SIZE && !this.pause) {
          bytes.set(await this.blockAt(count),count)
          count+=STEP
          const t=performance.now()
          if(t-tick>160||count===SIZE){
            const rate=(count-start)*1000/Math.max(1,t-started)
            progress('Reading flash',count,SIZE,t-started>1000?rate:0)
            tick=t
          }
          if(count-checkpoint>=16384)await journal()
        }
      } finally {await journal()}
      if(this.pause)return false
      const ranges=[[0x11000,0x15000],[0x1FA000,SIZE]]
      let checked=0
      if(!same(bytes.subarray(FACTORY,FACTORY+REGION),fingerprint))
        fail('The controller changed during the archive. Discard the partial file and retry.')
      for(const [from,to] of ranges)for(let i=from;i<to;i+=STEP){
        if(this.pause)return false
        if(!same(await this.blockAt(i),bytes.subarray(i,i+STEP)))
          fail('Verification found a changed block. Discard the partial archive and retry.')
        checked+=STEP
        if(checked%512===0)progress('Verifying key areas',checked,40960)
      }
      const entry={file:this.prefix+'-'+Date.now()+'.spi',time:now(),sha256:await hash(bytes)}
      const files=await this.archives()
      await this.save(entry.file,encode(bytes))
      await this.verifyFile(entry)
      await this.put('.archives.json',[entry,...files])
      await this.resetPartial()
      return true
    })
  }
}
globalThis.Joy={Pad,proParts,linkedSlots,expand,targetType,validRecord,matchesBackup,SIZE,REGION,FACTORY,STEP,valid,stock,same,identify,hash,u32,encode,decode}
})()

