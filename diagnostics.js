// Hardware checks are scoped to one controller session, with a read-only range lookup.
(() => {
'use strict'
const $=id=>document.getElementById(id)
const name={P:'Pro Controller',L:'Left Joy-Con 2',R:'Right Joy-Con 2'}
const label={Up:'Up',Right:'Right',Down:'Down',Left:'Left',Minus:'−',Plus:'+',LS:'L stick',RS:'R stick'}
const lists={
  P:'A B X Y LS Up Down Left Right RS L ZL R ZR GL GR Minus Plus Home Capture C',
  L:'Up Down Left Right L ZL LS Minus Capture SL SR',
  R:'A B X Y R ZR RS Plus Home C SL SR'
}
const usb='B A Y X R ZR Plus RS Down Right Left Up L ZL Minus LS Home Capture GR GL C'.split(' ')
const ble='Y X B A SRr SLr R ZR Minus Plus RS LS Home Capture C _ Down Up Right Left SRl SLl L ZL GR GL'.split(' ')
const bits=(side,wired,key)=>(wired?usb:ble).indexOf(key==='SL'||key==='SR'?key+side.toLowerCase():key)
const buttons=(side,wired)=>lists[side].split(' ').map(key=>({key,bit:1<<bits(side,wired,key)}))
const points={
 P:{X:[743,185],A:[817,249],B:[743,314],Y:[669,249],LS:[256,250,74],RS:[616,380,74],Up:[374,335,26],Down:[374,421,26],Left:[331,378,26],Right:[417,378,26],Minus:[397,178,26],Plus:[616,178,26],Capture:[450,249,26],Home:[562,249,27],C:[506,448,26],L:[218,129,23],R:[794,129,23],ZL:[300,88,23],ZR:[712,88,23],GL:[165,547,30],GR:[847,547,30]},
 L:{Up:[107,292],Down:[107,384],Left:[60,338],Right:[154,338],LS:[107,166,52],Minus:[166,78,21],Capture:[148,448,23],SL:[217,170,17],SR:[217,479,17],L:[72,54,17],ZL:[115,32,18]},
 R:{X:[133,120],B:[133,212],Y:[86,166],A:[180,166],RS:[133,338,52],Plus:[74,78,21],C:[92,513,22],Home:[92,448,24],SL:[23,479,17],SR:[23,170,17],R:[168,54,17],ZR:[125,32,18]}
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let view=null,closing=null
const live=v=>view===v.board&&view.units.includes(v)&&v.session===v.pad.session
const sideName=v=>v.side==='L'?'Left':v.side==='R'?'Right':'Pro'
function send(v,action,target=3,level=0){
 if(v.demo)return Promise.resolve([])
 return v.pad.host.call('test',{session:v.session,action,target,level})
}
function stopMotor(board,why){
 const run=board?.run
 if(!run)return board?.stopping
 board.run=null
 const v=run.active
 // Drain the outstanding pulse before silence. Never send a delayed stop
 // to a replacement device, or allow the next run to overtake this one.
 board.stopping=Promise.resolve(run.pending).catch(()=>{}).then(()=>{
   if(v&&v.pad.session===v.session)return send(v,'pulse',3,0)
 }).catch(()=>{}).finally(()=>{board.stopping=null;controls(board)})
 motorUI(board,why||'Stopped')
 return board.stopping
}
async function closeUnit(v,stop){
 clearInterval(v.timer)
 await Promise.allSettled([stop,v.opening,v.nfc?ReaderTest.cancel(v):null])
 if(v.started&&v.session===v.pad.session)await send(v,'end').catch(()=>{})
}
function end(){
 const board=view
 if(!board)return closing
 view=null
 const stop=stopMotor(board)
 if(board.reader)ReaderTest.cancel(board.reader)
 const pending=Promise.allSettled([closing,...board.units.map(v=>closeUnit(v,stop))])
 closing=pending
 pending.then(()=>{if(closing===pending)closing=null})
 return pending
}
function controls(board){
 if(view!==board)return
 const anyReady=board.units.some(v=>live(v)&&v.ready)
 const selected=targets(board)
 $('motorRun').disabled=!!board.stopping||!selected.length||selected.some(([v])=>!live(v)||!v.ready)
 $('motorChoice').disabled=!!board.run||!anyReady
 const r=board.reader
 $('nfcScan').disabled=!r?.ready||!!r?.nfc||!!board.run||!!board.stopping
 $('clearTests').disabled=!anyReady
}
function motorUI(board,description){
 if(view!==board)return
 const playing=!!board.run
 $('motorRun').textContent=playing?'Stop':'Run rumble'
 $('motorRun').classList.toggle('stop',playing)
 $('motorStage').textContent=description
 $('motorResult').hidden=playing||!board.finished||board.demo
 $('motorStage').hidden=!$('motorResult').hidden
 $('motorRun').title=playing?'Stop rumble (Esc)':board.demo?'Simulate pulses only':'Feel for weak or missing pulses and listen for rattling.'
 controls(board)
}
function targets(board){
 const choice=Number($('motorChoice').value)
 const first=board.units[0]
 if(first.side==='P')return (choice?[choice]:[1,2]).map(target=>[first,target])
 return board.units.map(v=>[v,v.side==='L'?1:2]).filter(([,target])=>!choice||choice===target)
}
async function play(board){
 if(view!==board||board.run||board.stopping||board.reader?.nfc||document.hidden)return
 const plan=targets(board)
 if(!plan.length||plan.some(([v])=>!live(v)||!v.ready))return
 const run=board.run={}
 board.finished=false
 $('motorResult').value=''
 const stages=[[1,560,'Low'],[0,140,'Pause'],[2,560,'High'],[0,140,'Pause'],[3,610,'Mixed'],[0,250,'Pause']]
 const ok=()=>view===board&&board.run===run&&!document.hidden&&plan.every(([v])=>live(v)&&v.ready)
 try{
  for(const [v,target] of plan)for(const [level,duration,text] of stages){
   if(!ok())return
   run.active=v
   motorUI(board,(target===1?'Left':target===2?'Right':'Both')+' · '+text)
   const until=performance.now()+duration
   do {
    if(!ok())return
    const now=performance.now()
    run.pending=send(v,'pulse',target,level)
    await run.pending
    await wait(level?Math.max(4,16-(performance.now()-now)):duration)
   }while(level&&performance.now()<until)
  }
  if(ok()){
   board.finished=true
   board.run=null
   motorUI(board,board.demo?'Demo finished':'Test finished.')
  }
 }catch(e){
  if(board.run===run)await stopMotor(board,sideName(run.active)+' · '+(e.message||'Rumble unavailable. Reconnect to retry.'))
 }finally{if(board.run===run)await stopMotor(board)}
}
function totals(board){
 const held=[]
 let complete=0,total=0
 for(const v of board.units){
   const count=v.keys.filter(b=>v.released&b.bit).length
   const down=v.keys.filter(b=>b.state==='held').map(b=>label[b.key]||b.key)
   if(down.length)held.push((board.paired?sideName(v)+' ':'')+down.join('  '))
   complete+=count;total+=v.keys.length
   if(v.counter){
     v.counter.textContent=count+' / '+v.keys.length
     v.progress.value=count
   }
 }
 $('testCount').textContent=complete+' / '+total
 $('testBar').value=complete
 $('hint').textContent=held.length?'Held · '+held.join('  ·  '):complete===total?'All buttons pressed and released':
   board.units.some(v=>v.ready)?(board.demo?'Click a button or drag a stick on the plot.':'Blue while held · Checked on release'):'Waiting for live input'
}
function paint(v,mask,seen=mask){
 if(!live(v))return
 v.down=mask
 if(mask>=0){
   v.touched|=seen|mask
   v.released|=v.touched&~mask
 }else v.touched=v.released
 for(const b of v.keys){
  const down=mask>=0&&!!(mask&b.bit),done=!!(v.released&b.bit)
  const status=down?'held':done?'checked':''
  if(b.state!==status){
   b.state=status
   b.el.className='testKey '+status
   b.el.setAttribute('aria-label',(v.board.paired?sideName(v)+' ':'')+(label[b.key]||b.key)+(down?' held':done?' checked':' untested'))
   b.overlay?.classList.toggle('held',down)
  }
 }
 totals(v.board)
}
function mountHighlights(v){
 const svg=document.querySelector('#preview [data-side="'+v.side+'"] svg')
 if(!svg)return
 svg.querySelector('.keyHighlights')?.remove()
 const root=document.createElementNS('http://www.w3.org/2000/svg','g')
 root.setAttribute('class','keyHighlights')
 svg.append(root)
 for(const b of v.keys){
   const [x,y,r=v.side==='P'?39:24]=points[v.side][b.key]
   const mark=document.createElementNS(svg.namespaceURI,'g')
   mark.innerHTML='<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>'+
     (/^(GL|GR|SL|SR|L|R|ZL|ZR)$/.test(b.key)?'<text x="'+x+'" y="'+(y+r*.25)+'" font-size="'+(r*.76)+'">'+b.key+'</text>':'')
   b.overlay=mark
   mark.classList.toggle('held',v.down>=0&&!!(v.down&b.bit))
   root.append(mark)
 }
 StickTests.mount(v,svg)
}
function showStatus(board){
 if(view!==board)return
 const notes=board.units.filter(v=>v.note)
 $('testNotice').hidden=!notes.length
 $('testLive').textContent=notes.map(v=>(board.paired?sideName(v)+' · ':'')+v.note).join('  ')
 const retry=board.units.some(v=>v.failed)
 $('testBegin').hidden=!(retry||!board.connected)
 $('testBegin').textContent=retry?'Retry':'Connect'
 controls(board)
}
function unavailable(v){
 v.receiving=false
 if(v.down!==-1){paint(v,-1);StickTests.sample(v,null,null)}
 stopMotor(v.board)
}
async function sample(v){
 if(!live(v)||v.sampling||v.demo||!v.ready)return
 v.sampling=true
 try{
  const [mask,seen,seq,left,right]=await send(v,'sample')
  if(!live(v))return
  if(![mask,seen,seq].every(Number.isInteger))throw Error('Unexpected input report.')
  if(seq&&seq!==v.seq){
   v.seq=seq;v.at=performance.now()
   if(!v.receiving){v.note='';v.receiving=true;showStatus(v.board)}
   if(mask!==v.down||(seen&~v.touched))paint(v,mask,seen)
   StickTests.sample(v,left,right)
  }else if(performance.now()-v.at>1700&&v.down!==-1){
   unavailable(v)
   v.note='No input reports. Reconnect and try again.'
   showStatus(v.board)
  }
 }catch(e){if(live(v))failed(v,e)}
 finally{v.sampling=false}
}
function failed(v,e){
 clearInterval(v.timer)
 v.ready=false
 unavailable(v)
 if(v.nfc)ReaderTest.cancel(v)
 v.failed=true
 v.note=e.message||'Input unavailable. Reconnect to retry.'
 showStatus(v.board)
}
function start(v){
 if(!live(v)||v.opening||v.ready)return
 v.failed=false
 v.note=v.pad.host.usb&&window.Platform?.reader?'Choose the same Pro Controller in the HID picker.':'Opening controller…'
 showStatus(v.board)
 const waitFor=closing
 v.opening=(async()=>{
  if(waitFor)await waitFor
  if(!live(v))return
  if(v.started){
    if(v.nfc)await ReaderTest.cancel(v)
    await send(v,'end').catch(()=>{})
    v.started=false
  }
  if(!live(v))return
  await StickTests.prepare(v,live)
  if(!live(v))return
  v.started=true
  await send(v,'start')
  if(!live(v))return
  v.ready=true;v.at=performance.now()
  v.seq=0;v.receiving=false
  v.note=v.demo?'':'Waiting for input…'
  showStatus(v.board)
  paint(v,0)
  if(v.demo)StickTests.demo(v)
  else {v.timer=setInterval(()=>sample(v),16);sample(v)}
 })().catch(e=>{if(live(v))failed(v,e)}).finally(()=>{v.opening=null})
}
const glyphs={
 Up:'M5 13.5 10 8l5 5.5',Down:'M5 6.5 10 12l5-5.5',Left:'M12.5 5 7 10l5.5 5',Right:'M7.5 5 13 10l-5.5 5',
 Capture:'M3 3h14v14H3z M13.6 10a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 1 1 7.2 0',
 Home:'M2 9.5 10 3l8 6.5M4.5 8v8H9v-5h2v5h4.5V8'
}
function buildKey(v,b){
 const el=b.el=document.createElement(v.demo?'button':'span')
 const key=b.key
 el.dataset.key=key
 el.title=key==='LS'?'Left stick click':key==='RS'?'Right stick click':label[key]||key
 if(v.side!=='P'&&glyphs[key]){
  el.innerHTML='<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="'+(key==='Capture'||key==='Home'?1.65:2.5)+'" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+glyphs[key]+'"/></svg>'
 }else el.textContent=label[key]||key
 b.state=null
 if(v.demo)el.onclick=()=>{
   if(!v.ready)return
   paint(v,Math.max(v.down,0)|b.bit)
   clearTimeout(b.timer)
   b.timer=setTimeout(()=>{if(live(v)&&v.down>=0)paint(v,v.down&~b.bit)},210)
 }
 return el
}
function keyGroup(v,grid){
 const keys=new Map(v.keys.map(b=>[b.key,buildKey(v,b)]))
 if(v.side==='P'){grid.append(...keys.values());return}
 const left=v.side==='L',section=document.createElement('section')
 section.className='joyColumn'
 section.dataset.hand=v.side
 section.setAttribute('aria-label',sideName(v)+' Joy-Con 2 buttons')
 if(v.board.paired){
   section.innerHTML='<h3>'+sideName(v)+'<span></span></h3><progress max="'+keys.size+'" aria-label="'+sideName(v)+' buttons checked"></progress>'
   v.counter=section.querySelector('h3 span')
   v.progress=section.querySelector('progress')
 }else v.counter=v.progress=null
 const map=document.createElement('div')
 map.className='joyMap'
 const add=(group,names)=>{
   const row=document.createElement('div')
   row.className=group
   row.append(...names.split(' ').map(key=>keys.get(key)))
   map.append(row)
 }
 add('faceKeys',left?'Up Left Right Down':'X Y A B')
 add('railKeys',left?'L ZL SL SR':'ZR R SL SR')
 add('systemKeys',left?'Minus Capture LS':'RS Home C Plus')
 section.append(map)
 grid.append(section)
}
function render(models,demo,readOnly,proHeading){
 const m=models[0],s=m.side,paired=models.length===2
 const connected=!!(m.pad.connected&&m.pad.id)
 // Retain the other hand's progress on signal loss. Never reuse state
 // for a different session, even when the controller serial is the same.
 let board=view
 const retained=model=>board?.units.find(v=>v.pad===model.pad&&v.session===model.pad.session)
 if(board&&!models.some(retained)){end();board=null}
 if(!board)board=view={units:[],demo,zoom:0}
 const units=models.map(model=>retained(model)||{
   pad:model.pad,session:model.pad.session,side:model.side,board,demo,keys:buttons(model.side,model.pad.host.usb),
   touched:0,released:0,down:0,note:'',get run(){return this.board.run}
 })
 const removed=board.units.filter(v=>!units.includes(v))
 if(removed.length){
  const stop=stopMotor(board)
  for(const old of removed)closeUnit(old,stop)
  board.finished=false
 }
 Object.assign(board,{units,paired,connected,reader:units.find(v=>v.side!=='L')})
 const heading=proHeading||'<div class="line"><h1>'+(paired?'Joy-Con 2 pair':name[s])+'</h1><span class="proState"><i class="dot '+(connected?'on':'')+'"></i>'+(connected?(demo?'Demo':paired?'Both connected':'Connected'):'Disconnected')+'</span></div>'
 $('summary').innerHTML='<section class="testTitle proDevice">'+heading+
 '<div id="testNotice" class="line"><span id="testLive" role="status"></span><button id="testBegin" class="primary" hidden>Connect</button></div></section>'
 $('testBegin').onclick=()=>{
   if(!connected){document.querySelector('[data-action="nav'+(s==='P'?'pro':'color')+'"]').click();return}
   units.filter(v=>v.failed).forEach(start)
 }
 const total=units.reduce((n,v)=>n+v.keys.length,0)
 $('panel').innerHTML='<section class="testPanel'+(paired?' paired':'')+'"><div class="line"><h2>Buttons <span id="testCount"></span></h2><button id="clearTests" class="quiet">Reset</button></div>'+
 '<progress id="testBar" aria-label="Buttons checked" value="0" max="'+total+'"></progress><div class="testGrid '+(s==='P'?'proKeys':'joyKeys')+'"></div></section>'+StickTests.html(units)
 $('footer').classList.remove('canWrite')
 $('footer').innerHTML='<div class="motorTitle line"><h2>Rumble</h2><select id="motorChoice" aria-label="Motors" '+(s==='P'||paired?'':'hidden')+'><option value="0">Left then right</option><option value="1">Left only</option><option value="2">Right only</option>'+(s==='P'?'<option value="3">Both together</option>':'')+'</select></div>'+
 '<div class="motorControls line"><div id="motorStage" role="status">Low, high and mixed pulses</div>'+
 '<select id="motorResult" aria-label="Rumble result for this session" hidden><option value="">Test finished · Rate it</option><option>Feels normal</option><option>Weak</option><option>Rattling</option><option>Missing pulses</option><option>No vibration</option></select>'+
 '<button id="motorRun" class="primary" disabled>Run rumble</button></div>'
 for(const v of units)keyGroup(v,document.querySelector('.testGrid'))
 $('motorChoice').onchange=()=>{board.finished=false;motorUI(board,'Low, high and mixed pulses')}
 $('motorRun').onclick=()=>board.run?stopMotor(board):play(board)
 $('clearTests').onclick=()=>{for(const v of units){v.touched=v.released=0;paint(v,v.down)}}
 StickTests.bind(board)
 ReaderTest.mount(board.reader||units[0],live)
 for(const v of units){
   mountHighlights(v)
   paint(v,v.down)
   if(!connected)v.note='Connect a controller to start.'
   else if(readOnly)v.note='Open a normal session to test.'
   else if(models.some(m=>m.busy))v.note='Wait for the current operation.'
   else if(!v.ready&&!v.failed)start(v)
 }
 showStatus(board)
 motorUI(board,'Low, high and mixed pulses')
}
addEventListener('keydown',e=>{if(e.key==='Escape'&&view)stopMotor(view)})
addEventListener('blur',()=>{if(view)stopMotor(view)})
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&view){stopMotor(view);if(view.reader)ReaderTest.cancel(view.reader)}
})
addEventListener('pagehide',()=>{end()})
window.ControllerTests={render,end,buttons,highlight(){if(view)for(const v of view.units){mountHighlights(v);paint(v,v.down)}}}
})()
