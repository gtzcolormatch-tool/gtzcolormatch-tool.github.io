(() => {
'use strict'
const $=id=>document.getElementById(id)
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const icons={
  tests:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',
  pro:'<path d="M8 6h8c3 0 4 2.2 4.9 6.2l.9 4.2c.6 2.8-2.1 3.8-3.7 2.1L15 15H9l-3.1 3.5c-1.6 1.7-4.3.7-3.7-2.1l.9-4.2C4 8.2 5 6 8 6Z"/><path d="M6 10.6h4M8 8.6v4m7-2h.1M17.6 9h.1"/>',
  merge:'<path d="M4 4v3c0 3 2 5 5 5h11m-4-4 4 4-4 4M4 20v-3c0-3 2-5 5-5"/>',
  color:'<path d="m14 5 5 5M4 20l4.5-1 12-12a2.5 2.5 0 0 0-3.5-3.5l-12 12zM13 20h7"/>',
  bank:'<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
  upload:'<path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4M12 15V3m-5 5 5-5 5 5"/>',
  backup:'<path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4M12 3v12m-5-5 5 5 5-5"/>',
  about:'<path d="M4 4h5a4 4 0 0 1 3 1.5A4 4 0 0 1 15 4h5v15h-5a4 4 0 0 0-3 1.5A4 4 0 0 0 9 19H4zM12 5.5v15"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/>',
  bluetooth:'<path d="m6 7 11 10-6 5V2l6 5L6 17"/>',
  undo:'<path d="m8 4-5 5 5 5M3 9h11a6 6 0 0 1 0 12h-2"/>',
  reset:'<path d="M4 5v5h5M4 10a8 8 0 1 1 1 7"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  save:'<path d="M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5-7 5z"/>',
  cross:'<path d="M6 6l12 12M6 18 18 6"/>',
  star:'<path d="M12 2.5 15 9l7 .7-5 5 .9 6.8-5.9-3.4L6 21.5l1-6.8-5-5L9 9z"/>',
  contrast:'<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 0 0 17z" fill="currentColor"/>',
  folder:'<path d="M3 6a2 2 0 0 1 2-2h4l3 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-1 .8-2 1-2 2.5m0 3v.2"/>',
  bin:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>'
}
const ico=name=>'<svg class="symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>'
const btn=(action,text,icon='',cl='',off=false,title='')=>'<button type="button" data-action="'+action+'" class="'+cl+'" '+(off?'disabled ':'')+(title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':'')+'>'+(icon?ico(icon):'')+text+'</button>'
const webReader=Platform.reader,liveHost=webReader||Platform.native
const bank=Platform.native?new Library.Bank(Platform.local):null
const tabs={color:'Joy-Con',pro:'Pro Controller',tests:'Tests',...(bank?{bank:'Color bank'}:{}),backup:'Backups',info:'Device',about:'About'}
const name=s=>s==='P'?'Pro Controller':s==='L'?'Left':'Right'
const deviceName=s=>s==='P'?'Switch 2 Pro Controller':name(s).toLowerCase()+' Joy-Con 2'
const editorTab=s=>s==='P'?'pro':'color'
const parts=(n,s=side)=>s==='P'?Joy.proParts(n===9?4:n===4?1:0):n===5?['Shell','Buttons','Stick ring','Stick','Rail']:['Shell','Buttons','Ring & rail','Stick']
const chips=a=>'<span class="chips">'+a.map(c=>'<i style="background:'+c+'"></i>').join('')+'</span>'
const fmt=s=>new Date(s).toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})
const simulated=new Platform.DemoHost()
let physical=true,folders=null,changingFolders=false,readOnly=false
let lastJoy='L',demo=!liveHost,models={},side='L',tab='color',compare=false,filter='Saved',search='',writeLock=false,noticeTimer
const webLive=()=>!!webReader&&!demo
const connectUnavailable=()=>webLive()&&!webReader.available
const backupUnavailable=()=>webLive()&&!webReader.canBackup
const usbAvailable=()=>!!Platform.usb&&!demo
const usbWrites=()=>usbAvailable()&&Platform.usb.canWrite&&!readOnly
const usbState=()=>usbWrites()?'USB-C · Connected':'USB-C · Read only'
// Simple and Pro are views of the same draft. Keep the wire format (4 or 9)
// separate from the six visible rows, including while viewing a saved original.
const isPro=m=>m.side==='P'
const neutralJoy=['#323232','#AAAAAA','#9AA2AB','#323232']
const simplePro=m=>isPro(m)&&!m.advanced
// The standard wired format links the stick caps to Front and both rings
// and triggers to Accent. Keep every slot editable without a format change.
const linkedUSB=m=>simplePro(m)&&m.pad.connected&&m.pad.host.usb&&usbWrites()&&m.pad.id?.type===1&&m.colors.length===4
const proNames=['Front','Buttons','Top accent','Grips','Left trigger','Right trigger','Analogs','Left stick ring','Right stick ring']
const simpleRows=[0,1,2,4,6,3]
const proGroup=(m,i)=>linkedUSB(m)?Joy.linkedSlots('P')[i]:simplePro(m)?[0,1,2,3,4,4,6,0,0][i]:i
const visibleColors=m=>isPro(m)?Joy.expand('P',m.colors):m.colors
const fieldName=(m,i)=>isPro(m)?(linkedUSB(m)&&i===2?'Accent':simplePro(m)&&i===4?'Triggers':proNames[i]):parts(m.colors.length,m.side)[i]
function editPart(m,index,value){
  const next=visibleColors(m).slice()
  next.forEach((_,i)=>{if(proGroup(m,i)===index)next[i]=value})
  // Keep a four-slot device in its original format whenever it can represent
  // the exact edit. Never reduce an extended device just because colors match.
  if(isPro(m)&&(m.pad.id?.colors.length??m.colors.length)===4&&
     Joy.same(next,Joy.expand('P',next.slice(0,4))))return next.slice(0,4)
  return next
}
const current=()=>models[side]
const rows=()=>[models.L,models.R]
const allControllers=()=>Object.values(models)
const anyScanning=()=>allControllers().some(v=>v.busy==='Scanning')
const selected=id=>bank.all.find(x=>x.id===id)
function notify(text,error=false){
  clearTimeout(noticeTimer)
  $('notice').hidden=false;$('notice').className=error?'error':''
  $('notice').textContent=text
  noticeTimer=setTimeout(()=>$('notice').hidden=true,error?8500:3200)
}
function modal(title,html,accept,callback,focus){
  const d=$('dialog')
  if(d.open)d.close()
  d.innerHTML='<h2 id="dialogTitle">'+esc(title)+'</h2>'+html+'<div class="buttons">'+(callback?'<button id="cancel">Cancel</button>':'')+'<button id="accept" class="primary">'+esc(accept)+'</button></div>'
  if(callback)$('cancel').onclick=()=>d.close()
  $('accept').onclick=event=>{
    if(d.querySelector('input:invalid')){d.querySelector('input:invalid').reportValidity();return}
    d.close()
    if(callback)safe(()=>callback(event))
  }
  d.onkeydown=e=>{if(e.key==='Enter'&&e.target.id==='titleInput')$('accept').click()}
  d.showModal();(focus?$(focus):$('cancel')||$('accept')).focus()
}
async function safe(fn){try{await fn()}catch(e){notify(e.message||String(e),true)}}
function reset(){
  ControllerTests.end()
  for(const s of ['L','R','P']){
    const m={side:s,advanced:false,colors:Joy.stock(s),source:'empty',undo:[],part:2,busy:'',status:'',problem:'',history:[],files:[],partial:null,progress:null}
    m.pad=new Joy.Pad(s,demo?simulated:liveHost,msg=>{
      m.problem=msg;m.status='';compare=false
      if(tab==='tests'&&side!=='P'&&s!=='P'){
        const other=rows().find(item=>item.side!==s&&item.pad.connected&&item.pad.id)
        if(other){side=lastJoy=other.side;notify(name(s)+' disconnected. Continuing with '+name(other.side)+'.',true)}
      }
      if(m.side==='P'&&!m.colors.length){m.colors=Joy.stock('P');m.source='empty';m.part=0}
      render()
    })
    models[s]=m
  }
  compare=false;tab=editorTab(side);render()
}
function focusSide(s){
  if(s!==side){
    side=s
    if(s!=='P')lastJoy=s
    if(tab==='color'||tab==='pro')tab=editorTab(side)
    compare=false;render();$('panel').scrollTop=0
  }
}
function show(t){
  if(!Object.hasOwn(tabs,t))return
  if(tab==='tests'&&t!=='tests')ControllerTests.end()
  if(t==='about')return showAbout()
  $('aboutPage').hidden=true
  $('workspace').hidden=false
  if(t==='pro')side='P'
  if(t==='color')side=lastJoy
  tab=t;compare=false;render();$('panel').scrollTop=0
}
function checkDraft(m,colors){
  if(m.busy)throw new Error('Wait for the controller operation to finish.')
  if(!(m.side==='P'?[4,9]:[4,5]).includes(colors.length)||!colors.every(Joy.valid))throw new Error('Invalid colors.')
  if(m.pad.connected && Joy.targetType(m.pad.id,m.pad.base,colors.length)===null)
    throw new Error('This controller cannot switch to that color mode.')
}
function draft(m,colors,record=true){
  checkDraft(m,colors)
  if(m.colors.length>4&&colors.length===4){
    m.expanded=m.colors.slice()
    if(!isPro(m))m.part=Joy.linkedSlots(m.side)[m.part]
  }
  m.part=Math.min(m.part,isPro(m)?8:colors.length-1)
  if(record&&!Joy.same(m.colors,colors))m.undo=[m.colors,...m.undo].slice(0,50)
  m.colors=colors.slice();m.source='draft';m.status='';compare=false
  if(linkedUSB(m))m.part=proGroup(m,m.part)
}
function chooseMode(m,count){
  if(m.colors.length===count)return
  const next=count===4?m.colors.slice(0,4):Joy.expand(m.side,m.colors)
  // Keep independent edits when comparing layouts. A newly edited shared
  // color takes precedence on the parts that were linked to it.
  if(count>4&&m.expanded){
    const slots=Joy.linkedSlots(m.side)
    for(let i=4;i<count;i++)if(m.expanded[slots[i]]===m.colors[slots[i]])next[i]=m.expanded[i]
  }
  draft(m,next)
  render()
  $('panel').scrollTop=0
}
function apply(item){
  if(item.pro){
    const m=models.P
    draft(m,item.pro)
    return show('pro')
  }
  if(item.swatch){
    const m=current()
    draft(m,editPart(m,m.part,item.swatch))
    return show(editorTab(side))
  }
  if(item.L||item.unified){
    if(rows().some(v=>v.busy))throw new Error('Wait for both sides to finish.')
    if(rows().some(v=>v.pad.connected&&!v.pad.id?.colors.length))throw new Error('A Joy-Con has a fixed color layout.')
    const sets=rows().map(v=>[v,item.unified?item.colors:item[v.side]])
    for(const [v,colors] of sets)checkDraft(v,colors)
    for(const [v,colors] of sets)draft(v,colors)
  }else {
    const m=models[lastJoy]
    draft(m,item.colors)
  }
  show('color')
}
function art(){
  const m=current()
  $('sides').innerHTML=isPro(m)||tab==='tests'?'':['L','R'].map(s=>btn('side'+s,name(s),'',side===s?'active':'')).join('')
  const can=!!m.pad.connected && !!m.pad.id?.colors.length
  if(!can)compare=false
  $('originalView').disabled=!can
  $('originalView').setAttribute('aria-pressed',compare)
  $('draftView').setAttribute('aria-pressed',!compare)
  $('hint').textContent=compare?'Showing the colors on your controllers':'Select a part to edit its color'
  if(side==='P'){
    const v=m.pad,unknown=v.connected&&v.id&&!v.id.colors.length
    const values=unknown?[]:compare?Joy.expand('P',v.id.colors):visibleColors(m)
    const selected=simplePro(m)?proNames.map((_,i)=>i).filter(i=>proGroup(m,i)===m.part):m.part
    const graphic=switch2Front(values,physical,tab==='tests'?[]:selected)
    if(!v.connected&&m.source==='device')$('hint').textContent='Last seen · disconnected'
    if(unknown)$('hint').textContent='Unknown format · backup only'
    $('preview').innerHTML='<div class="proController" data-side="P" aria-label="Pro Controller preview">'+graphic+'</div>'
    return
  }
  $('preview').innerHTML=rows().map(v=>{
    const p=v.pad,s=v.side,live=p.connected && p.id
    const empty=!live&&(v.source==='empty'||compare)
    const colors=empty?neutralJoy:compare&&live?.colors?.length?live.colors:v.colors
    const status=v.busy||(!live?(empty?'Offline':v.source==='device'?'Last seen':'Preview'):
      demo?'Demo':!live.colors.length?'Fixed':!compare&&!Joy.same(v.colors,live.colors)?'Edited':'On device')
    if(tab==='tests')return '<div class="unit '+(live?'':'offline')+'" data-side="'+s+'"><div class="controller">'+joyArt(s,colors,physical)+'</div>'+
      '<div class="sideLabel"><span class="dot '+(live?'on':'')+'"></span>'+name(s)+' · '+(live?(demo?'Demo':'Connected'):'Offline')+'</div></div>'
    return '<div class="unit '+(s===side?'chosen ':'')+(empty?'offline':'')+'" data-side="'+s+'"><div class="controller">'+joyArt(s,colors,physical)+'</div>'+
      '<button class="sideLabel" data-action="side'+s+'"><span class="dot '+(live?'on':'')+'"></span>'+name(s)+' · '+esc(status)+'</button></div>'
  }).join('')
}
function controllerPanel(m){
  const p=m.pad,s=m.side,label=name(s),live=p.connected&&p.id
  const scanning=m.busy==='Scanning', busy=!!m.busy || changingFolders
  const link=scanning?btn('abort'+s,'Cancel','','',false,'Cancel '+label.toLowerCase()+' scan'):
    live?btn('disconnect'+s,'Disconnect','','',busy,'Disconnect '+label.toLowerCase()):
      btn('connect'+s,demo?'Simulate':'Connect',demo?'':'bluetooth','primary',busy||anyScanning()||connectUnavailable(),(demo?'Simulate ':'Connect ')+label.toLowerCase())
  const saved=live&&p.base&&!p.block
  const caption=saved?'8 KiB verified':m.busy==='Backing up'?'Backing up…':'Quick backup · 8 KiB'
  const quick=btn('quick'+s,caption,saved?'check':'backup',saved?'verified':'',busy||!live||!!p.block||!!saved||backupUnavailable(),
    saved?label+' backup verified · '+fmt(p.base.saved):'Quick backup · '+label.toLowerCase()+' · 8 KiB')
  const state=scanning?(m.scanState||'Scanning…'):live?(demo?'Demo':'Connected'):'Disconnected'
  return '<section class="deviceColumn '+(side===s?'selected':'')+'" aria-label="'+label+' Joy-Con 2">'+
    '<button class="deviceHeading" data-action="side'+s+'" aria-pressed="'+(side===s)+'"><strong>'+label+'</strong>'+
    '<span><i class="dot '+(live?'on':'')+'"></i>'+state+'</span></button>'+
    '<div class="serial"><span>Serial</span><code>'+(live?esc(p.id.serial):'—')+'</code></div>'+link+quick+(live&&m.history.length?'<span class="previousWork">Previously written</span>':'')+'</section>'
}
function canSwitchMode(){
  return !!liveHost&&$('aboutPage').hidden&&!changingFolders&&!writeLock&&
    allControllers().every(m=>!m.busy&&(demo||!m.pad.connected))
}
function updateMode(){
  $('demo').textContent=demo?(liveHost?'Exit demo':'Demo only'):'Try demo'
  $('demo').className=demo?'testing':''
  $('demo').disabled=!canSwitchMode()
  document.body.classList.toggle('demo',demo)
}
function navigation(){
  const page=$('aboutPage').hidden?tab:'about'
  const busy=changingFolders||writeLock||allControllers().some(m=>m.busy)
  $('nav').innerHTML=Object.keys(tabs).map(k=>btn('nav'+k,tabs[k],k,page===k?'active':'',k==='about'&&busy)).join('')
  $('nav').querySelector('.active')?.setAttribute('aria-current','page')
}
function showAbout(){
  if($('nfcDialog').open)return
  if($('dialog').open||changingFolders||writeLock||allControllers().some(m=>m.busy))return
  if(tab==='tests')ControllerTests.end()
  if(!$('aboutArt').hasChildNodes()){
    const violet=['#9384CC','#FFD051','#69539A','#282633','#66519C']
    $('aboutArt').innerHTML=joyArt('L',violet,true)+joyArt('R',violet,true)
  }
  $('workspace').hidden=true
  $('aboutPage').hidden=false
  $('notices').open=false
  $('aboutPage').scrollTop=0
  document.querySelector('.aboutCopy').scrollTop=0
  navigation()
  updateMode()
  $('aboutTitle').focus({preventScroll:true})
  window.scrollTo(0,0)
}
function render(){
  const m=current()
  navigation()
  updateMode()
  document.body.classList.toggle('proView',side==='P')
  document.body.classList.toggle('testView',tab==='tests')
  art()
  if(tab==='tests'){
    const units=side==='P'?[m]:rows().filter(v=>v.pad.connected&&v.pad.id)
    return ControllerTests.render(units.length?units:[m],demo,readOnly&&!demo,side==='P'?proPanel(true):null)
  }
  summary()
  $('panel').innerHTML=tab==='color'||tab==='pro'?editor(m):tab==='bank'?library():tab==='backup'?backups(m):details(m)
  if(tab==='bank')list()
  foot()
}
function foot(){
  const m=current(),p=m.pad, live=p.connected&&p.id
  let note=m.problem||p.block||m.status||'', buttons=''
  if(m.busy){
    note=m.busy==='Scanning'?(m.scanNote||'Hold SYNC on the '+deviceName(side)+' until the lights cycle, then release.'):m.busy
    if(m.busy==='Archiving')buttons=btn('pause','Pause','pause','wide')
    if(m.progress)note=m.progress
  }else if(live&&p.host.usb&&(!usbWrites()||!m.usbChecked||!p.usbProof)){
    note=note||(p.base?'USB-C · Original backup on file. Check it against two fresh reads.':'USB-C · Choose Quick backup to verify 8 KiB.')
  }else if(live&&p.host.usb&&p.id.colors.length&&m.colors.length!==p.id.colors.length){
    note='USB-C keeps the '+p.id.colors.length+'-color format. Undo this edit or use Bluetooth to switch formats.'
  }else if(!live&&side==='P'&&usbAvailable()){
    note=note||(usbWrites()?'Choose USB-C and connect the Pro Controller with a data cable.':connectUnavailable()?'Choose USB-C to back up your Pro Controller with a data cable.':
      'Choose USB-C for a read-only backup or Bluetooth to edit and write colors.')
  }else if(backupUnavailable()&&!p.host.usb){
    note=m.problem||p.block||webReader.limitation
  }else if(webLive()&&!live){
    note=note||'Choose Connect, hold SYNC and select your controller in the browser.'
  }else if(!liveHost&&!live){
    note=note||'This file only simulates controllers. Open the web tool in desktop Chrome or Edge to use Bluetooth.'
  }else if(!live){
    note=note||(demo?'Demo mode uses simulated controllers.':'Connect to back up and write colors.')
  }else if(!p.id.colors.length){
    note=note||(side==='P'?'Unrecognized color layout. Backup only.':'This controller has fixed colors. Backup only.')
  }else if(!p.base && !p.block){
    note=note||'Save the original colors before your first write.'
    if(!m.problem&&!(webLive()&&m.status))note=webLive()?'Choose Quick backup, then select a private folder to unlock writing.':(side==='P'?'Two matching reads. ':'')+'Choose Quick backup to verify 8 KiB and unlock writing.'
  }else if(!p.block){
    const changed=!Joy.same(m.colors,p.id.colors)
    const switching=m.colors.length!==p.id.colors.length
    note=note||(switching?'Experimental mode change · '+p.id.colors.length+' → '+m.colors.length+' colors':
      !changed?'Backup verified. Choose a color to edit.':'Backup verified. Ready to write to '+name(side).toLowerCase()+'.')
    if(!readOnly||demo)buttons=btn('write','Write colors','check','primary wide',!changed||writeLock||changingFolders)
  }
  if(readOnly&&!demo&&!webLive()&&!p.host.usb&&!m.busy&&live&&!m.problem&&!p.block&&!buttons){
    note=m.status?m.status+' Writing is disabled.':'Read-only test. Writing is disabled.'
  }
  $('footer').classList.toggle('canWrite',buttons.includes('data-action="write"'))
  $('footer').innerHTML='<div class="note '+(m.problem||p.block?'bad':'')+'" role="status">'+(m.progress?note:esc(note))+'</div>'+buttons
}
function proPanel(headingOnly=false){
  const m=models.P,p=m.pad,id=p.connected&&p.id,scan=m.busy==='Scanning'
  const wired=p.host.usb
  const state=scan?m.scanState||'Scanning…':id?(wired?usbState():demo?'Demo':m.busy||'Connected'):'Disconnected'
  const busy=!!m.busy||changingFolders
  const usbOption=usbAvailable()
  const button=scan?btn('abortP','Cancel scan'):id?btn('disconnectP','Disconnect','','',busy):
    '<div class="connectionChoices">'+btn('connectP',demo?'Simulate':usbOption?'Bluetooth':'Connect',demo?'':'bluetooth','primary',busy||anyScanning()||writeLock||connectUnavailable())+
    (usbOption?btn('connectUSB','USB-C','','',busy||anyScanning()||writeLock,usbWrites()?'Connect via USB-C':'Connect via USB-C · Read only'):'')+'</div>'
  const verified=id&&p.base&&!p.block
  const recheck=verified&&wired&&!m.usbChecked
  const quick=btn('quickP',m.busy==='Backing up'?'Backing up…':recheck?'Check backup · 8 KiB':verified?'8 KiB verified':'Quick backup · 8 KiB',verified&&!recheck?'check':'backup',verified&&!recheck?'verified':'',busy||!id||!!p.block||!!verified&&!recheck||(!wired&&backupUnavailable()))
  const layout=id?'On device · '+(id.colors.length?id.colors.length+' colors':'Unknown layout'):''
  const heading='<div class="line"><h1>Switch 2 Pro Controller</h1><span class="proState"><i class="dot '+(id?'on':'')+'"></i>'+esc(state)+'</span></div>'
  if(headingOnly)return heading
  return '<section class="proDevice">'+heading+
    '<div class="line proIdentity"><div class="serial"><span>Serial</span><code>'+(id?esc(id.serial):'—')+'</code></div>'+button+'</div>'+
    ('<div class="line proBackup">'+quick+(id?btn('proRefresh','Read again','reset','quiet',busy):'')+'</div>')+
    (id?'<div class="line proFormat"><span>'+layout+'</span>'+(m.history.length?'<span>Previously written</span>':'')+'</div>':'')+'</section>'
}
function summary(){
  $('summary').innerHTML=side==='P'?proPanel():rows().map(controllerPanel).join('')
}
function refreshPro(m){
  const perform=()=>run(m,'Reading',async()=>{
    const id=await m.pad.refreshPro()
    m.undo=[];m.expanded=null;m.colors=id.colors.slice();m.part=0;m.source='device'
    m.usbChecked=false
    await m.pad.refreshBackup()
    return 'Two matching reads. Loaded the current colors.'
  })
  if(m.source==='draft'&&!Joy.same(m.colors,m.pad.id.colors))
    return modal('Replace the preview?', '<p>Read the colors from this controller and discard the unsaved edits in this preview?</p>', 'Read again',perform)
  return perform()
}
function partLabel(m,i){
  const label=fieldName(m,i)
  if(m.side!=='P')return label
  const c=visibleColors(m)
  const hint={1:'ABXY & D-pad',3:'Rest of the body',6:'Both stick caps'}
  if(linkedUSB(m)){
    hint[0]='Includes both stick caps'
    hint[2]='Top, triggers and rings'
  }else if(simplePro(m)){
    hint[0]=c[7]===c[0]&&c[8]===c[0]?'Includes both rings':'Edits include both rings'
    hint[4]=c[4]===c[5]?'Left and right':'Edits change both triggers'
  }
  return hint[i]?'<span>'+label+'<small>'+hint[i]+'</small></span>':label
}
function modeChooser(m){
  const p=m.pad
  if(isPro(m))return '<div class="segment colorModes" role="group" aria-label="Pro Controller editing controls">'+
    ['Simple','Pro'].map((label,i)=>{
      const selected=!!m.advanced===!!i
      return '<button type="button" data-action="view'+label+'" aria-pressed="'+selected+'" class="'+(selected?'active':'')+'" '+(m.busy?'disabled':'')+'>'+label+'</button>'
    }).join('')+'</div>'
  return '<div class="segment colorModes" role="group" aria-label="'+name(m.side)+' color mode">'+
    [4,Joy.linkedSlots(m.side).length].map(n=>{
      const selected=m.colors.length===n
      const locked=!!m.busy||(p.connected&&Joy.targetType(p.id,p.base,n)===null)
      return '<button type="button" data-action="mode'+n+'" aria-pressed="'+selected+'" class="'+(selected?'active':'')+'" '+(locked?'disabled':'')+'>'+n+' colors</button>'
    }).join('')+'</div>'
}
function editor(m){
  if(m.pad.connected&&m.pad.id&&!m.pad.id.colors.length)
    return '<h2>Unrecognized '+(m.side==='P'?'Pro':'Joy-Con')+' layout</h2><p>The serial number is available. Backups and device information are supported, but color editing is disabled for this format.</p>'
  const p=m.pad,busy=!!m.busy,values=visibleColors(m)
  const stockHint=isPro(m)?'Stock · Standard Pro Controller colors':
    p.joyStock?'Stock · Colors and mode read when this Joy-Con connected':'Stock · Connect this Joy-Con to load its colors'
  const indices=linkedUSB(m)?[0,1,2,3]:simplePro(m)?simpleRows:values.map((_,i)=>i)
  return '<div class="line modeLine">'+modeChooser(m)+'<div class="buttons">'+btn('undo','','undo','icon',busy||!m.undo.length,'Undo edit')+btn('stock','Stock','','quiet',busy||(!isPro(m)&&!p.joyStock),stockHint)+btn('restore','Original','reset','quiet',busy||!p.base||!p.base.colors.length,'Load first verified colors and mode')+'</div></div>'+
    '<div class="fields">'+indices.map(i=>'<div class="field '+(i===m.part?'selected':'')+'" data-idx="'+i+'"><button class="part" data-action="part'+i+'" aria-pressed="'+(i===m.part)+'">'+partLabel(m,i)+'</button>'+
    '<input type="text" aria-label="'+fieldName(m,i)+' hex" spellcheck="false" class="hex" value="'+values[i]+'" maxlength="7" '+(busy?'disabled':'')+'><label class="sample" style="background:'+values[i]+'"><input type="color" aria-label="Pick '+fieldName(m,i)+' color" value="'+values[i]+'" '+(busy?'disabled':'')+'></label></div>').join('')+'</div>'+
    (bank?savedColors(m,busy):'')
}
function savedColors(m,busy){
  const swatches=Array.from(new Set(bank.items.flatMap(i=>i.swatch?[i.swatch]:i.pro||i.colors||i[m.side]||[...i.L,...i.R]))).slice(0,16)
  return '<div class="line"><h2>Saved swatches</h2>'+btn('navbank','Color bank','bank','quiet')+'</div>'+(swatches.length?'<div class="swatches">'+swatches.map(c=>'<button class="swatch" title="'+c+'" aria-label="Apply '+c+' to '+fieldName(m,m.part)+'" data-action="chip'+c+'" style="background:'+c+'" '+(busy?'disabled':'')+'></button>').join('')+'</div>':'<p class="emptyBank">Save a palette to reuse its colors here.</p>')+
    '<div class="line extra">'+btn('save','Save palette','save','',busy)+btn('history','History','clock','quiet',!m.history.length||busy)+'</div>'
}
function library(){
  return '<div class="line"><h2>Color bank</h2>'+btn('save','Save palette','save','quiet')+'</div>'+
    '<input id="search" placeholder="Search palettes and swatches" type="search" aria-label="Search colors" value="'+esc(search)+'">'+
    '<div class="filters">'+['Saved','Pro','Pairs','Swatches','Favorites'].map(x=>btn('filter'+x,x,'',x===filter?'active':'')).join('')+'</div>'+
    '<div class="line bankIO">'+btn('import','Import','upload','quiet',bank.locked)+btn('export','Back up bank','backup','',!bank.items.length||bank.locked)+'</div>'+
    '<p class="bankHelp">Back up all saved colors, pairs and favorites to a file. Import merges them with your bank.</p>'+
    '<div id="list"></div>'
}
function list(){
  const matches=bank.all.filter(x=>(filter==='Saved'||(filter==='Pro'?x.pro:filter==='Pairs'?x.L:filter==='Swatches'?x.swatch:bank.stars.includes(x.id)))&&x.name.toLowerCase().includes(search.toLowerCase().trim()))
  $('list').innerHTML=matches.map(item=>{
    const {name,id}=item,starred=bank.stars.includes(id)
    const description=item.pro?'Pro Controller · '+item.pro.length+' colors':item.unified?'Unified · both sides':item.L?'Separate left and right':item.colors?'Selected side':'Swatch'
    const preview=item.L?'<span class="pairChips"><span>L '+chips(item.L)+'</span><span>R '+chips(item.R)+'</span></span>':chips(item.pro||item.colors||[item.swatch])
    return '<div class="entry">'+btn('load'+id,'<span class="entryName"><span>'+esc(name)+'</span><small>'+description+'</small></span>'+preview,'','apply')+
      (item.L?btn('unify'+id,'','merge','icon',false,'Unify '+name):'')+
      btn('fav'+id,'','star','icon '+(starred?'favorite':''),false,(starred?'Unfavorite ':'Favorite ')+name)+
      (btn('del'+id,'','bin','icon',false,'Delete '+name))+'</div>'
  }).join('')||'<p>'+(search?'No matching colors.':filter==='Favorites'?'Star a palette to find it here.':filter==='Pro'?'Save a Pro Controller palette to see it here.':filter==='Pairs'?'Save separate left and right colors to see them here.':filter==='Swatches'?'Save a single swatch or import Toolkit colors.xml.':'Your bank is empty. Save a palette or import a backup.')+'</p>'
}
function folderRow(kind){
  if(demo)return ''
  const value=folders?.[kind],isDefault=value===folders?.default,locked=changingFolders||allControllers().some(v=>v.busy)||writeLock
  const label=kind==='quick'?'quick backup':'full archive'
  return '<div class="location"><div class="line"><strong>'+(isDefault?'Default folder':'Custom folder')+'</strong><div class="buttons">'+
    (!isDefault&&value?btn('resetFolder:'+kind,'Reset','','quiet',locked,'Reset '+label+' folder'):'')+
    btn('chooseFolder:'+kind,'Change…','','quiet',locked,'Change '+label+' folder')+
    btn('folder:'+kind,'Open','folder','quiet',!value||changingFolders,'Open '+label+' folder')+'</div></div>'+
    '<div class="path">'+esc(value||'Folder unavailable')+'</div></div>'
}
async function location(op,kind){
  if(demo||changingFolders||!['quick','archive'].includes(kind))return
  if(op==='folder')return Platform.local.call(op,{kind})
  if(writeLock||allControllers().some(m=>m.busy))throw new Error('Wait for the controllers to finish.')
  changingFolders=true
  render()
  try{
    const result=await Platform.local.call(op,{kind})
    if(!result)return
    folders=result
    for(const m of allControllers()){
      const p=m.pad
      if(!p.connected||!p.id)continue
      m.status='';m.problem=''
      if(kind==='quick'){
        m.usbChecked=false
        if(!p.base)p.block=''
        await p.refreshBackup()
        m.returning=!!p.base
      }else{
        m.files=[];m.partial=null
        try{[m.files,m.partial]=await Promise.all([p.archives(),p.partial()])}
        catch(e){m.problem=e.message}
      }
    }
    notify('Folder updated. Existing files stayed in their original folders.')
  }finally{changingFolders=false;render()}
}
function backups(m){
  const p=m.pad,b=p.base,live=p.connected&&p.id,busy=!!m.busy||changingFolders
  if(live&&p.host.usb)return '<h2>'+usbState()+'</h2><p>Quick backup reads the 8 KiB region twice and verifies the saved files. Checking an existing backup preserves the original colors.</p>'+
    (b&&!p.block?'<p>Original saved '+fmt(b.saved)+'</p>'+chips(b.colors)+'<details><summary>SHA-256</summary><code>'+esc(b.sha256)+'</code></details>':'')+
    (webLive()?'<p>Choose the same private folder next time.</p>':folderRow('quick'))
  if(backupUnavailable())return '<h2>Quick backup · '+name(side)+'</h2><p>'+esc(webReader.limitation)+'</p>'
  if(webLive())return '<h2>Quick backup · '+name(side)+'</h2>'+
    (live&&b&&!p.block?'<p>Verified 8 KiB · '+fmt(b.saved)+'</p><div class="line">'+chips(b.colors)+btn('restore','Load original','reset','',busy||!b.colors.length)+'</div>'+
      '<p>Keep the two backup files together. Original previews the first colors saved in this folder. Restoring them requires a separate write.</p><details><summary>SHA-256</summary><code>'+esc(b.sha256)+'</code></details>':
      '<p>'+(live?'Choose Quick backup above':'Connect a controller, choose Quick backup')+' and select a private subfolder inside Documents. Allow access when prompted. We compare two reads and check the saved files before enabling color writes.</p>'+
      '<p>Choose the same folder next time to verify your first backup again. Keep both files together in their original backup folder.</p>')+
    '<p>'+(isPro(m)?'Stock previews the standard Pro Controller colors.':'Stock previews the colors and mode read when this Joy-Con connected.')+' Full archives are available in the desktop app.</p>'
  return '<h2>Quick backup · '+name(side)+'</h2>'+
    '<p>'+(b?'Verified 8 KiB · '+fmt(b.saved):'Two matching 8 KiB reads unlock color writes. The original stays unchanged.')+'</p>'+
    (b?'<div class="line">'+chips(b.colors)+btn('restore','Load original','reset','',busy||!b.colors.length)+'</div><details><summary>SHA-256</summary><code>'+esc(b.sha256)+'</code></details>':'')+
    folderRow('quick')+
    '<hr><h2>Full archive · '+name(side)+'</h2><p>Optional · 2,048 KiB. Includes private Bluetooth pairing data. Keep this folder private. Archives are read-only.</p>'+
    (m.partial?'<p>'+Math.floor(m.partial.length/1024).toLocaleString('en-US')+' KiB saved</p>':'')+
    '<div class="buttons">'+btn('archive',m.partial?'Resume archive':'Create full archive','backup','',!live||busy)+(m.partial?btn('discard','Discard','','quiet',busy):'')+'</div>'+
    folderRow('archive')+
    (demo?'<p>Demo backups stay in memory.</p>':'<p>Folder choices apply to all controllers. Existing files stay in place. Select an older archive folder to view or resume its archives.</p>')+
    m.files.map((a,i)=>'<hr><div class="line"><span>'+fmt(a.time)+'</span>'+btn('verify'+i,'Verify','check','',busy)+'</div><p>'+esc(a.file)+'</p><details><summary>SHA-256</summary><code>'+esc(a.sha256)+'</code></details>').join('')
}
function details(m){
  const p=m.pad,live=p.connected&&p.id,i=p.info
  if(live&&p.host.usb)return '<h2>Switch 2 Pro Controller</h2><p>'+usbState()+'</p><p>Serial '+esc(p.id.serial)+' · '+(p.id.colors.length?p.id.colors.length+' stored colors':'Unknown color format')+'</p>'
  if(connectUnavailable())return '<h2>'+name(side)+' · Device</h2><p>'+esc(webReader.limitation)+'</p>'
  if(webLive())return '<h2>'+name(side)+' · Device</h2><p>'+(live?'Serial '+esc(p.id.serial)+' · '+(p.id.colors.length?p.id.colors.length+' stored colors':'Unknown layout'):'Connect to read the controller serial and colors.')+'</p><p>The browser checks the model and compares two reads. Backups include the serial number and stay in your chosen folder.</p>'
  const fields=[
    ['Serial number',live?.serial],['Bluetooth address',live&&i.mac],['Firmware',live&&i.firmware],
    ['Signal',live&&i.rssi?i.rssi+' dBm':null],['Battery',live&&i.voltage?i.voltage+' mV':null],
    ['Charge status',live&&i.charge===52?'Charging':live&&i.charge===32?'Full':null],
    ['Stored colors',live?String(p.id.colors.length):null],['Quick backup',p.base?'Verified':live?'Not saved':null]]
  if(!webReader&&isPro(m)&&live)fields.push(['Color format','0x'+p.id.type.toString(16).padStart(2,'0').toUpperCase()])
  const format=!webReader&&isPro(m)&&m.colors.length?
    '<hr><h2>Pro color format</h2><p>Simple and Pro share one draft. Edits that need separate colors use the nine-color format automatically. You can also preview a format change here.</p>'+
    btn('previewFormat','Preview '+(m.colors.length===4?9:4)+' colors','','',!!m.busy||!!p.block):''
  return '<div class="line"><h2>Controller details</h2>'+btn('refresh','Refresh','reset','quiet',!live||!!m.busy)+'</div><dl>'+fields.map(([key,val])=>'<div class="line"><dt>'+key+'</dt><dd>'+esc(val||'—')+'</dd></div>').join('')+'</dl><p>'+(live?'A dash means the value is unavailable.':'Choose Connect, then hold SYNC until the lights flash.')+'</p>'+format
}

function progress(m){
  return (stage,n,t,rate=0)=>{
    const kb=x=>(x/1024).toLocaleString('en-US',{maximumFractionDigits:2})
    const eta=rate?Math.ceil((t-n)/rate):0
    m.progress='<div class="line"><strong>'+esc(stage)+'</strong><span>'+kb(n)+' / '+kb(t)+' KiB</span></div><progress max="'+t+'" value="'+n+'"></progress><div>'+Math.floor(100*n/t)+'%'+(rate?' · '+kb(rate)+' KiB/s · '+Math.floor(eta/60)+'m '+eta%60+'s left':'')+'</div>'
    if(current()===m)foot()
  }
}
async function records(m){
  const p=m.pad
  if(!p.id)return
  if(p.host.usb){if(p.connected&&usbWrites())m.history=await p.history();return}
  ;[m.files,m.partial,m.history]=await Promise.all([p.archives(),p.partial(),p.history()])
}
async function run(m,action,fn){
  if(m.busy||changingFolders)return
  m.busy=action;m.problem='';m.status='';m.progress=null;render()
  try{
    if(m.pad.task==='Keepalive')await m.pad.heartbeat
    const status=await fn()
    if(status)m.status=status
  }catch(e){m.problem=e.message||String(e)}
  finally{
    if(m.pad.id)try{await records(m)}catch(e){m.problem=m.problem||e.message}
    if(m.side==='P'&&!m.pad.connected&&!m.colors.length){m.colors=Joy.stock('P');m.source='empty';m.part=0}
    m.busy='';m.progress=null
    if(action==='Writing')writeLock=false
    if(current()!==m && (m.problem || m.pad.block))notify(deviceName(m.side)+' · '+(m.problem||m.pad.block),true)
    render()
  }
}
async function connect(m,usb=false) {
  if(m.busy||m.pad.connected||anyScanning()||writeLock)return
  if(usb&&(!usbAvailable()||m.side!=='P'))return
  m.pad.host=usb?Platform.usb:demo?simulated:liveHost
  m.usbChecked=false
  m.files=[];m.history=[];m.partial=null;m.scanNote=null;m.scanState=null
  if(usb){
    m.scanState='USB-C…'
    m.scanNote=webLive()?'Choose the Switch 2 Pro Controller in the USB picker.':'Waiting for a Switch 2 Pro Controller. Plug in a USB-C data cable. No SYNC press needed.'
  }
  await run(m,'Scanning',async()=>{
    const id=await m.pad.connect()
    m.returning=!!m.pad.base
    m.undo=[];m.expanded=null;m.part=m.side==='P'?0:2
    m.colors=id.colors.length||m.side==='P'?id.colors.slice():neutralJoy.slice()
    m.source='device'
    if(usb)return m.pad.base?'USB-C · Original backup found. Check it against two fresh reads.':'USB-C · Identity confirmed twice. Choose Quick backup to verify 8 KiB.'
    return m.pad.base?'Backup on file from '+fmt(m.pad.base.saved)+'. Check the serial before reworking this controller.':''
  })
}
function save(){
  const available=v=>!v.busy&&(v.source==='draft'||(v.source==='device'&&v.pad.id?.colors.length))
  const m=available(current())?current():side==='P'?null:rows().find(available)
  if(!m)return notify('Choose colors or connect a controller first.')
  const source=m.colors.slice(),swatch=visibleColors(m)[m.part],label=fieldName(m,m.part)
  const pairReady=rows().every(available)
  const pair={L:models.L.colors.slice(),R:models.R.colors.slice()}
  const options=m.side==='P'?'<option value="pro">Pro Controller · '+source.length+' colors</option><option value="single">'+label+' swatch</option>':'<option value="unified">Unified · same colors for both sides</option>'+
    '<option value="colors">One side at a time</option>'+
    '<option value="pair" '+(pairReady?'':'disabled')+'>Pair · separate left and right colors</option>'+
    '<option value="single">'+label+' swatch</option>'
  modal('Save to color bank','<label>Name<input type="text" id="titleInput" required maxlength="48" placeholder="Palette name"></label><label>Save as<select id="kind">'+options+'</select></label><div id="savePreview"></div>','Save',async()=>{
    const kind=$('kind').value
    if(kind==='pair'&&!pairReady)throw new Error('Set colors for both sides before saving a split pair.')
    const entry=kind==='pro'?{pro:source}:kind==='pair'?pair:kind==='single'?{swatch}:{colors:source,...(kind==='unified'?{unified:true}:{})}
    await bank.add([{name:$('titleInput').value,...entry}]);filter='Saved';search='';notify('Saved to your color bank.');render()
  },'titleInput')
  const preview=()=>{
    const kind=$('kind').value
    const from=name(m.side)
    const hint=kind==='pro'?'Save one Pro Controller palette. Joy-Con previews stay separate.':kind==='unified'?'Save the '+from.toLowerCase()+' colors once. Load them on both previews and write each controller separately.':kind==='colors'?'Save the '+from.toLowerCase()+' colors. Load them on the selected side only.':kind==='pair'?'Each side keeps its own colors.':'Save this color from the '+from.toLowerCase()+' preview for use on any part.'
    $('savePreview').innerHTML=(kind==='pair'?'<div class="line">Left'+chips(pair.L)+'</div><div class="line">Right'+chips(pair.R)+'</div>':chips(kind==='single'?[swatch]:source))+
      '<p>'+hint+'</p>'+(!pairReady&&kind==='unified'?'<p class="subtle">Set both sides to save a pair with different colors.</p>':'')
  }
  $('kind').onchange=preview;preview()
}
function unify(item){
  if(!item?.L)return
  modal('Unify '+item.name+'?', '<label>Use colors from<select id="sourceSide"><option value="L">Left</option><option value="R">Right</option></select></label><div id="sourceChips"></div><p>This replaces the saved pair with one palette. It keeps the name and favorite status. No controller will be written.</p>', 'Unify',async()=>{
    await bank.unify(item.id,$('sourceSide').value)
    filter='Saved';render();notify('Saved one unified palette.')
  })
  $('sourceSide').value=lastJoy
  $('sourceSide').onchange=()=>{$('sourceChips').innerHTML=chips(item[$('sourceSide').value])}
  $('sourceSide').onchange()
}
function write(m){
  if(readOnly&&!demo)return
  const p=m.pad,colors=m.colors.slice(),session=p.session
  if(p.host.usb&&(!usbWrites()||!m.usbChecked||!p.usbProof||p.id?.colors.length!==colors.length))return
  if(!session||writeLock||!p.base||p.block||Joy.same(colors,p.id.colors))return
  const type=Joy.targetType(p.id,p.base,colors.length),before=p.id
  if(type===null)throw new Error('This layout cannot be written to the connected controller.')
  const switching=type!==before.type
  const old=switching||isPro(m)?Joy.expand(m.side,before.colors):before.colors
  const next=switching||isPro(m)?Joy.expand(m.side,colors):colors
  const changes=(isPro(m)?proNames:parts(next.length,m.side)).map((part,i)=>next[i]===old[i]?'':'<div class="line change"><span>'+part+'</span>'+chips([old[i],next[i]])+'<strong>'+next[i]+'</strong></div>').join('')
  const review=p.host.usb?'<p>USB-C · Only the colors will change. Leave the cable connected until all 8 KiB have been checked.</p>':switching?'<div class="modeWarning"><strong>'+before.colors.length+' → '+colors.length+' colors</strong><p>Experimental Bluetooth mode change. '+(changes?'':'Visible colors will stay the same. ')+
    (colors.length===4?(m.side==='P'?'The top, triggers and rings will share a color. Both caps will match the front.':'The ring and rail will share one color.'):'The extra colors will be stored on this controller.')+
    ' Original loads the first backed-up mode and colors for a separate restore.</p></div>':m.side==='P'&&!demo&&!webLive()?'<p>Experimental Pro Controller write. Only the listed colors will change. The first write also checks the unchanged color record.</p>':''
  modal(demo?'Simulate color write?':'Write to the '+deviceName(m.side)+'?',
    '<p>'+esc(before.serial)+' · 8 KiB backup verified</p>'+review+(m.history.length?'<p>Last written on this computer on '+fmt(m.history[0].time)+'.</p>':'')+changes+'<p>'+(webLive()?(p.host.usb?'Keep this tab visible. ':'Keep this tab visible. The first write in this connection tests the unchanged record first. '):'')+'Keep the controller nearby until verification finishes. This changes the colors shown on your console.</p>',
    demo?'Simulate write':switching?'Change mode & write':'Write colors',async event=>{
      if(p.host.usb&&(!event?.isTrusted||document.hidden||!m.usbChecked||!usbWrites()))throw new Error('Confirm the USB write in the active window.')
      if(!p.session||session!==p.session||before!==p.id||writeLock||m.busy||changingFolders||!Joy.same(colors,m.colors))throw new Error('Controller changed. Check the connection.')
      writeLock=true
      await run(m,'Writing',async()=>{
        const result=webLive()?await p.host.write(p,colors,progress(m),type,event):await p.write(colors,progress(m),type)
        m.undo=[];m.expanded=null;m.source='device';compare=false
        return demo?'Demo colors verified.':result
      })
    })
}
function history(m){
  const choices=m.history.flatMap((r,i)=>[{time:r.time,colors:r.colors},...(i===m.history.length-1?[{colors:r.before}]:[])])
  modal('Color history','<p>Choose a previous palette to preview it.</p><div class="history">'+choices.map((r,i)=>btn('prior'+i,'<span>'+(r.time?fmt(r.time):'Before first edit')+'</span>'+chips(r.colors),'','apply')).join('')+'</div>','Close')
  $('dialog').querySelectorAll('[data-action]').forEach((b,i)=>b.onclick=e=>{
    e.stopPropagation();$('dialog').close();draft(m,choices[i].colors);show(editorTab(m.side))
  })
}
async function act(a){
  if(changingFolders||(webLive()&&writeLock))return
  if(tab==='tests'){
    if(a==='navtests')return
    if(!a.startsWith('nav')&&!a.startsWith('side'))return
    if(a==='side'+side)return
    await ControllerTests.end()
  }
  if(a==='navtests'){
    if(writeLock||allControllers().some(v=>v.busy))return notify('Wait for the controller operation to finish.')
    if(!current().pad.connected){
      const available=allControllers().find(v=>v.pad.connected)
      if(available)focusSide(available.side)
    }
  }
  if(a==='proRefresh'&&side==='P')return refreshPro(current())
  const folderAction=/^(folder|chooseFolder|resetFolder):(quick|archive)$/.exec(a)
  if(folderAction)return location(folderAction[1],folderAction[2])
  const target=/^(connect|disconnect|quick|abort)([LRP])$/.exec(a)
  if(target){focusSide(target[2]);a=target[1]}
  const m=current(),p=m.pad
  if(isPro(m)&&(a==='viewSimple'||a==='viewPro')){
    if(m.busy)return
    m.advanced=a==='viewPro'
    m.part=proGroup(m,m.part)
    render();$('panel').scrollTop=0
    return
  }
  if(!webReader&&isPro(m)&&tab==='info'&&a==='previewFormat'){
    chooseMode(m,m.colors.length===4?9:4)
    return show('pro')
  }
  if(!isPro(m)&&/^mode[45]$/.test(a))return chooseMode(m,Number(a.slice(4)))
  if(a.startsWith('nav'))return show(a.slice(3))
  if(a.startsWith('side'))return focusSide(a.slice(4))
  if(a.startsWith('part')){m.part=Number(a.slice(4));mark(m);if(side==='P')art();return}
  if(a.startsWith('chip'))return apply({swatch:a.slice(4)})
  if(a.startsWith('filter')){filter=a.slice(6);return render()}
  if(a.startsWith('unify'))return unify(selected(a.slice(5)))
  if(a.startsWith('load'))return apply(selected(a.slice(4)))
  if(a.startsWith('fav')){await bank.star(a.slice(3));return list()}
  if(a.startsWith('del')){
    const id=a.slice(3)
    return modal('Delete saved color?','<p>'+esc(selected(id).name)+' will be removed from your library.</p>','Delete',async()=>{await bank.remove(id);render()})
  }
  if(a.startsWith('verify'))return run(m,'Verifying',async()=>{
    await p.verifyFile(m.files[Number(a.slice(6))]);return 'Archive checksum verified.'
  })
  switch(a){
    case 'connectUSB':return connect(m,true)
    case 'connect': return connect(m)
    case 'disconnect':
      await p.disconnect();m.problem='';m.status='';p.block=''
      if(m.side==='P'&&!m.colors.length){m.colors=Joy.stock('P');m.source='empty';m.part=0}
      return render()
    case 'abort':return p.session?p.disconnect():p.host.call('abort')
    case 'quick':return run(m,'Backing up',async()=>{
      if(p.host.usb){
        m.usbChecked=false
        const existing=!!p.base
        if(webLive()){
          const result=await p.host.backup(p,progress(m))
          if(!p.base)return result
        }else await p.backup(progress(m),true)
        m.usbChecked=true
        return existing?'USB-C · 8 KiB checked. Original backup preserved.':'USB-C · 8 KiB backup verified. Keep both files together.'
      }
      if(webLive())return webReader.backup(p,progress(m))
      await p.backup(progress(m))
      return '8 KiB backup saved and verified.'
    })
    case 'write':return write(m)
    case 'restore':draft(m,p.base.colors);show(editorTab(m.side));return notify('Original mode and colors loaded for preview.')
    case 'stock':{
      if(isPro(m)){draft(m,Joy.stock('P',m.colors.length));break}
      const colors=p.joyStock
      if(!colors)return notify('Connect this Joy-Con to load its colors.')
      draft(m,colors)
      // Expanding again should not resurrect a discarded rail edit.
      m.expanded=null
      if(Joy.same(colors,p.id.colors))m.source='device'
      notify('Loaded the colors read when the '+name(m.side).toLowerCase()+' Joy-Con connected.')
      break
    }
    case 'undo':if(m.undo.length)draft(m,m.undo.shift(),false);break
    case 'save':return save()
    case 'history':return history(m)
    case 'refresh':return run(m,'Reading details',async()=>{await p.details();return 'Available details refreshed.'})
    case 'archive':return run(m,'Archiving',async()=>await p.archive(progress(m))?'Full archive verified.':'Paused. Resume from Backups.')
    case 'discard':return modal('Discard partial archive?','<p>The original quick backup and completed archives will stay intact.</p>','Discard',()=>run(m,'Discarding',async()=>{await p.resetPartial()}))
    case 'pause':p.pause=true;return
    case 'import':$('import').click();return
    case 'export':if(await bank.export())notify('Color bank backup saved.');return
  }
  render()
}
function mark(m){
  document.querySelectorAll('.field').forEach(el=>{
    const i=Number(el.dataset.idx)
    el.classList.toggle('selected',i===m.part)
    el.firstElementChild.setAttribute('aria-pressed',i===m.part)
  })
  document.querySelectorAll('.swatch').forEach(el=>el.setAttribute('aria-label','Apply '+el.title+' to '+fieldName(m,m.part)))
}
$('panel').addEventListener('focusin',e=>{
  const row=e.target.closest('.field')
  if(!row)return
  const m=current(); m.part=+row.dataset.idx;mark(m)
  e.target.beforeEdit=m.colors.slice()
})
$('panel').addEventListener('input',e=>{
  const t=e.target
  if(t.id==='search'){search=t.value;return list()}
  const row=t.closest('.field')
  if(!row)return
  const m=current(),i=+row.dataset.idx
  m.part=i;mark(m)
  const value='#'+t.value.trim().replace(/^#/,'').toUpperCase()
  t.setAttribute('aria-invalid',!Joy.valid(value))
  if(!Joy.valid(value)){$('footer').querySelector('button[data-action="write"]')?.setAttribute('disabled','');return}
  if(!t.edited)t.beforeEdit=m.colors.slice()
  const next=editPart(m,i,value)
  draft(m,next,!t.edited);t.edited=true
  if(simplePro(m))row.querySelector('.part').innerHTML=partLabel(m,i)
  row.querySelector('.sample').style.background=value
  if(t.type==='color')row.querySelector('.hex').value=value
  else row.querySelector('input[type=color]').value=value
  document.querySelector('[data-action=undo]').disabled=!m.undo.length
  art();foot()
})
$('panel').addEventListener('focusout',e=>{
  const t=e.target,row=t.closest('.field')
  if(!row||t.tagName!=='INPUT')return
  if(t.getAttribute('aria-invalid')==='true'){
    notify('Enter a six-digit hex code. Kept the last valid color.',true)
    foot()
  }
  t.value=visibleColors(current())[+row.dataset.idx];t.removeAttribute('aria-invalid');t.edited=false
})
$('panel').addEventListener('change',e=>{if(e.target.type==='color')e.target.edited=false})
if(!bank)$('import')?.remove()
if(bank)$('import').onchange=()=>safe(async()=>{
  const file=$('import').files[0];$('import').value=''
  if(!file)return
  if(file.size>Library.maxFileSize)throw new Error('Choose a file up to 4 MB.')
  const {added,favorites}=await bank.add(Library.parse(await file.text()),{merge:true})
  filter='Saved';search='';show('bank')
  notify(added?added+' new '+(added===1?'entry':'entries')+' imported.':favorites?'Favorites restored.':'Your bank already includes these colors.')
})
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]')
  if(b?.matches('a'))e.preventDefault()
  if(b&&!b.disabled){safe(()=>act(b.dataset.action));return}
  const unit=e.target.closest('[data-side]')
  if(unit){
    if(tab==='tests')return
    const part=e.target.closest('[data-part]')?.dataset.part
    focusSide(unit.dataset.side)
    if(part!==undefined){
      const m=current()
      const index=isPro(m)?proGroup(m,+part):m.colors.length===4?Joy.linkedSlots(m.side)[+part]:+part
      if(!Number.isInteger(index)||index<0||index>=visibleColors(m).length)return
      m.part=index
      if(tab!==editorTab(side))show(editorTab(side))
      else {compare=false;mark(m);art()}
      document.querySelector('.field.selected')?.scrollIntoView({block:'nearest'})
    }
  }
})
$('material').onclick=()=>{
  physical=!physical
  $('material').textContent=physical?'Hardware':'Stored RGB'
  $('material').setAttribute('aria-pressed',physical)
  art()
  if(tab==='tests')ControllerTests.highlight()
}
$('contrast').innerHTML=ico('contrast')
$('contrast').onclick=()=>document.querySelector('.work').classList.toggle('dark')
$('draftView').onclick=()=>{compare=false;art()}
$('originalView').onclick=()=>{compare=true;art()}
$('help').innerHTML=ico('help')
const usbHelp=Platform.usb?'<p>Choose USB-C and use a data cable. No SYNC press is needed. Select Quick backup or Check backup. '+(usbWrites()?'Review the colors before confirming. Keep the cable connected until verification finishes. USB-C keeps the existing color format.':'Use Bluetooth for color writes.')+'</p>':''
const testHelp='<p>Connect both Joy-Con 2 controllers, one at a time, then open Tests. Both sides listen together. Press and release each button for a check mark. Run rumble tests the left motor first and the right motor next. Stop or Esc ends it.</p>'+
  '<p>Roll each stick slowly around the rim in Sweep. Coverage counts the directions you reached. A full sweep also shows average radial error. Use 10× center to see how the stick settles. Factory range uses the stick’s own center and directional travel. Raw range uses the full sensor scale. Tests never change calibration or colors.</p>'+
  '<p>On the right Joy-Con 2 or Pro Controller, choose Scan amiibo. Hold one known-good amiibo over the reader, lift it away when prompted, then present it again. The tag serial (UID) appears during the check and clears when you close it. The reader never writes to the tag.</p>'
$('help').onclick=()=>modal('ColorMatch for Switch 2 by GameTraderZero 0.1.15',
  usbHelp+testHelp+
  '<p>On the Pro Controller, Simple pairs both rings with Front and links the two triggers when you edit. Analogs adjusts both stick caps. Pro lets you set each trigger and ring separately. Switching views keeps all your colors.</p>'+
  '<p>The editor uses nine stored colors when needed. Device lets you preview a four- or nine-color format. Joy-Con 2 uses five colors to separate the ring and rail. Format changes are experimental and require confirmation.</p><p>On the Joy-Con tab, click Connect under Left or Right, then hold SYNC until the lights flash. Allow Bluetooth when asked.</p><p>Click Quick backup on that side to verify 8 KiB. Change folders in Backups. To apply an edit, confirm Write colors. Reconnect to the console to see the result.</p><p>On Joy-Con 2, Stock previews the colors and mode read at connection. On Pro Controller, Stock previews the standard palette. Original loads the first verified backup. On device shows the most recent read. Writing requires separate confirmation.</p><p>The full archive is optional and contains private pairing data. Keep it private. This test build cannot restore full flash images.</p><p>Hardware view shows molded buttons and accents. Click Hardware to switch to stored RGB values.</p><p>Unified palettes preview on both Joy-Cons. Pro palettes are saved separately. Write colors applies only to the selected controller.</p><p>Color bank → Back up bank saves a portable JSON file. Choose any folder, including a synced one. Import adds missing colors and favorites without replacing your current bank.</p><p>In demo mode the devices and their backups are simulated. Your color bank stays local.</p>','Close')
if(webReader)$('help').onclick=()=>modal('ColorMatch by GameTraderZero',
  usbHelp+testHelp+
  '<p>Use desktop Chrome or Edge. Click Connect, hold SYNC until the lights cycle, then select the controller in the browser picker. Keep this tab visible while connected.</p><p>Choose Quick backup and select a private subfolder inside Documents. Keep both files in their original folder. Select the same folder when you reconnect. Browser backups are separate from desktop backups.</p><p>Joy-Con 2 Stock previews the colors and mode read when that side connected. Pro Controller Stock previews the standard palette. Original previews the first colors saved in that folder. Simple links the front to both stick rings and adjusts both triggers together when you edit. Pro lets you change each trigger and ring separately. Switching views keeps your edits. The review shows any change in the stored color format. On Joy-Con, choose 5 colors to separate ring and rail.</p><p>Write colors opens a review. Confirm only after checking the serial and changes. Keep this tab open until verification finishes. Try demo uses simulated hardware and temporary backups.</p>','Close')
if(!liveHost)$('help').onclick=()=>modal('Demo only',
  '<p>This file simulates controllers, backups, and color writes. It cannot connect to a physical controller.</p><p>For Bluetooth, open the web tool in desktop Chrome or Edge, then choose Connect for your controller.</p>','Close')
$('demo').onclick=()=>{
  if(!canSwitchMode())return
  if(demo)for(const {pad} of allControllers())pad.closed()
  demo=!demo;reset()
}
document.addEventListener('keydown',e=>{
  if($('nfcDialog').open)return
  if(e.key==='Escape'&& !$('dialog').open)$('notice').hidden=true
  if(!$('aboutPage').hidden){
    if(e.key==='Escape'&&!$('dialog').open){
      show(tab)
      $('nav').querySelector('.active')?.focus()
    }
    return
  }
  if(e.target.tagName==='INPUT'||$('dialog').open||current().busy)return
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();safe(()=>act('undo'))}
})
window.joyStatus=event=>{
  if(demo||!Platform.native)return
  if(event.type==='bench'||event.type==='connectLeft'||event.type==='connectRight'||event.type==='connectPro'){
    readOnly=event.type==='bench'
    if(allControllers().some(m=>m.busy||m.pad.connected))return
    if(event.side==='P')show('pro')
    safe(async()=>{
      await act(event.side==='P'?(event.transport==='usb'?'connectUSB':'connectP'):event.side==='R'?'connectR':'connectL')
      if(event.tests==='yes'&&current().side===event.side&&current().pad.connected&&$('aboutPage').hidden)show('tests')
    })
  }else if(event.type==='scan'){
    const m=models[event.side]
    if(!m||m.busy!=='Scanning')return
    m.scanNote=event.message;m.scanState=event.state
    summary()
    if(m===current())foot()
  }
}
reset()
if(Platform.native)safe(async()=>{
  folders=await Platform.local.call('folders')
  if(tab==='backup')render()
})
if(bank)bank.open().then(()=>{if(tab==='bank'||((tab==='color'||tab==='pro')&&bank.items.length))render()}).catch(e=>{bank.locked=true;render();notify(e.message,true)})
})()
