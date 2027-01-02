// One instance per Bluetooth or USB connection. No handles, controller data or permissions
// are kept by this app after disconnect. Only the two quick-backup files persist.
(() => {
'use strict'
const {FACTORY,REGION,STEP,same,identify,u32}=Joy
const folderName='ColorMatch Backups',previousFolder='TrueColor Backups'
const light=[9,145,1,7,0,8,0,0,1,0,0,0,0,0,0,0]
const fail=message=>{throw new Error(message)}
const file=async(dir,key)=>{
  try{return await (await dir.getFileHandle(key)).getFile()}
  catch(e){if(e.name==='NotFoundError')return null;throw e}
}
// Keep the user's original even if the selected parent contains both app
// folders. A partial pair also counts so that normal verification can flag it.
async function backupDirectory(root,serial){
  if([folderName,previousFolder].includes(root.name))return root
  let found=null
  for(const name of [folderName,previousFolder]){
    let dir
    try{dir=await root.getDirectoryHandle(name)}
    catch(e){if(e.name==='NotFoundError')continue;throw e}
    if(await file(dir,serial+'.bin')||await file(dir,serial+'.quick.json')){
      if(found)fail('Backups exist in both folders. Select the original backup folder directly.')
      found=dir
    }
  }
  return found||await root.getDirectoryHandle(folderName,{create:true})
}
async function create(dir,key,content){
  if(await file(dir,key))fail('Backup already exists. No file was replaced.')
  const handle=await dir.getFileHandle(key,{create:true})
  const stream=await handle.createWritable({mode:'exclusive'})
  try{
    if((await handle.getFile()).size)fail('A backup appeared in this folder. No file was replaced.')
    await stream.write(content)
    await stream.close()
  }catch(e){await stream.abort().catch(()=>{});throw e}
}
class BrowserSession {
  static get supportsBackup(){
    return typeof window.showDirectoryPicker==='function'&&typeof navigator.locks?.request==='function'&&
      typeof window.crypto?.subtle?.digest==='function'
  }
  constructor(id,side,usb=false){
    this.usb=usb
    this.id=id;this.side=side;this.memory=new Map()
    this.area=new Uint8Array(REGION)
    this.reset()
  }
  reset(){
    this.busy=false;this.intent=null;this.operation=null
    this.waiting=null;this.offset=0;this.area.fill(0)
  }
  close(){
    this.closed=true;this.dir=null;this.base=null;this.memory.clear();this.reset()
  }
  check(pad){
    if(this.closed||pad.session!==this.id||pad.side!==this.side||!pad.id||pad.block||
       (this.serial&&this.serial!==pad.id.serial))fail('Reconnect and check the controller.')
  }
  async backup(pad,progress){
    this.check(pad)
    const checking=!!this.base&&pad.host.usb
    if(this.operation||(this.base&&!checking))fail('A backup is in progress or already verified.')
    if(!BrowserSession.supportsBackup)fail('Saving backups requires desktop Chrome or Edge with folder access.')
    this.serial=pad.id.serial
    this.operation='backup'
    try{
      const root=checking?null:await window.showDirectoryPicker({id:'truecolor-backup',mode:'readwrite'})
      this.check(pad)
      await navigator.locks.request('truecolor-backup-'+this.serial,{ifAvailable:true},async lock=>{
        if(!lock)fail('This controller is being backed up in another tab.')
        if(!checking)this.dir=await backupDirectory(root,this.serial)
        this.check(pad)
        await pad.backup(progress,true)
        this.check(pad)
        this.base={...pad.base,bytes:pad.base.bytes.slice(),colors:pad.base.colors.slice()}
      })
      return '8 KiB verified. Keep both files together in your backup folder.'
    }catch(e){
      this.dir=null;this.base=null;pad.base=null
      if(e.name==='AbortError')return 'Backup canceled. Writing stays locked.'
      if(e.name==='NotAllowedError'||e.name==='SecurityError')fail('Choose a private folder and allow access to save your backup.')
      throw e
    }finally{this.reset()}
  }
  async read(key){
    if(!this.dir||this.closed)return null
    const bin=key===this.serial+'.bin'
    if(!bin&&key!==this.serial+'.quick.json')return this.memory.get(key)??null
    const f=await file(this.dir,key)
    if(!f){
      if(this.base)fail('Backup missing. Reconnect and choose the original folder.')
      return null
    }
    if(bin){
      if(f.size!==REGION)fail('The backup must be exactly 8 KiB.')
      const bytes=new Uint8Array(await f.arrayBuffer())
      if(this.base&&!same(this.base.bytes,bytes))fail('The backup changed. Writing is locked.')
      return Joy.encode(bytes)
    }
    if(!f.size||f.size>4096)fail('Invalid backup record.')
    const text=await f.text()
    let meta
    try{meta=JSON.parse(text)}catch{fail('Unreadable backup record.')}
    if(meta?.serial!==this.serial||meta.side!==this.side||meta.bytes!==REGION||
       !Number.isFinite(Date.parse(meta.saved))||!/^[A-F0-9]{64}$/.test(meta.sha256)||
       (this.base&&this.base.sha256!==meta.sha256))fail('Backup details do not match the controller.')
    return text
  }
  async save(key,value){
    if(this.closed||!this.dir)fail('Choose a backup folder first.')
    if(this.operation==='write'&&this.busy&&[this.serial+'.probe',this.serial+'.history.json'].includes(key)){
      this.memory.set(key,value)
      return
    }
    if(this.operation!=='backup'||this.base||this.offset!==REGION)fail('No verified controller read is available.')
    if(key===this.serial+'.bin'&&same(Joy.decode(value),this.area))
      return create(this.dir,key,this.area.slice())
    if(key===this.serial+'.quick.json'&&JSON.parse(value).sha256===await Joy.hash(this.area))
      return create(this.dir,key,value)
    fail('Blocked an unexpected backup file.')
  }
  async write(pad,colors,progress,type,event){
    this.check(pad)
    if(!event?.isTrusted||event.type!=='click'||document.hidden||
       this.operation||!this.base||pad.base?.sha256!==this.base.sha256||
       !Array.isArray(colors)||!colors.every(Joy.valid)||
       type===null||Joy.targetType(pad.id,this.base,colors.length)!==type)
      fail('Review the controller, backup and colors before confirming a write.')
    const id=pad.id
    this.operation='write'
    this.intent={type,colors:colors.slice(),before:id.colors.slice(),from:id.type,
      probe:!this.usb&&this.memory.get(this.serial+'.probe')!==this.base.sha256,used:false}
    try{return await pad.write(colors.slice(),progress,type)}
    catch(error){
      if(!this.closed&&pad.connected&&!pad.block)await pad.refreshBackup()
      throw error
    }finally{this.reset()}
  }
  setBusy(value){
    if(value&&(this.operation!=='write'||!this.intent||this.busy||this.offset!==REGION))
      fail('Color change was not confirmed for this connection.')
    this.busy=!!value
  }
  // Only a complete, ordered sequence of requested replies can arm a write.
  expectRead(address){
    if(this.closed||!Number.isInteger(address)||address<FACTORY||address>=FACTORY+REGION||address%STEP)
      fail('Invalid backup address.')
    if(address===FACTORY)this.offset=0
    if((!this.operation&&address!==FACTORY)||address!==FACTORY+this.offset)
      fail('Blocked a read outside the active backup or verification.')
    this.waiting=address
  }
  receive(d){
    if(this.waiting===null||d.length<80||d[0]!==2||d[1]!==1||d[3]!==4||
       d[8]!==STEP||u32(d,12)!==this.waiting)return
    this.area.set(d.slice(16,80),this.offset)
    this.offset+=STEP
    this.waiting=null
  }
  async authorize(d){
    if(this.closed||!Array.isArray(d)||d.length>44||
       !Array.from(d).every(x=>Number.isInteger(x)&&x>=0&&x<=255))fail('Invalid controller packet.')
    if(!this.usb&&same(light,d))return
    const address=u32(d,12)
    if(!this.usb&&d.length===16&&same(d.slice(0,12),[2,145,1,4,0,8,0,0,64,126,0,0])&&
       address>=FACTORY&&address<FACTORY+REGION&&address%STEP===0){
      // Standalone Joy-Con stick range read after identification. Keep it
      // outside the sequential backup and preflight accounting.
      if((this.side==='L'||this.side==='R')&&address===FACTORY+0x80&&!this.busy&&
         !this.operation&&!this.intent&&this.waiting===null&&this.offset===STEP)return
      this.expectRead(address)
      return
    }
    const plan=this.intent
    if(!this.busy||!plan||plan.used||this.offset!==REGION||this.waiting!==null||document.hidden||
       !same(d.slice(0,16),[2,145,this.usb?0:1,253,0,d.length-8,0,0,d.length-16,126,0,0,24,48,1,0]))
      fail('Blocked an unconfirmed controller command.')
    const id=identify(this.area,this.side),record=d.slice(16)
    if(this.usb&&(this.side!=='P'||id.type!==plan.type||plan.probe||same(id.colors,plan.colors)))
      fail('USB-C requires changed colors in the current Pro Controller format.')
    if(id.serial!==this.serial||id.type!==plan.from||!same(id.colors,plan.before)||
       !Joy.matchesBackup(this.area,id,this.base)||!Joy.validRecord(id,record))
      fail('Controller or backup changed. Reconnect and review the colors.')
    const from=25+3*id.colors.length,to=25+3*plan.colors.length
    if(to>from&&this.area.slice(from,to).some(v=>v!==0&&v!==255))fail('Extra color slots contain data.')
    // Derive the only allowed bytes independently from the clicked preview.
    const expected=plan.probe?Array.from(this.area.slice(24,from)):
      [plan.type,...plan.colors.flatMap(c=>c.slice(1).match(/../g).map(h=>parseInt(h,16)))]
    if(!plan.probe&&to<from){
      const tail=this.base.colors.length===4?this.base.bytes.slice(to,from):new Uint8Array(from-to).fill(255)
      expected.push(...tail)
    }
    if(!same(expected,record))fail('Command differs from the confirmed colors.')
    this.offset=0
    if(plan.probe)plan.probe=false
    else plan.used=true
    // Reopen the pinned backup immediately before each hardware command.
    await Promise.all([this.read(this.serial+'.bin'),this.read(this.serial+'.quick.json')])
    if(this.closed||!this.busy||plan!==this.intent||document.hidden)fail('Keep this tab open and visible while writing.')
  }
}
window.ColorMatchSession=BrowserSession
})()
