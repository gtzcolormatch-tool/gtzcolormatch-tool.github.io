// Reader health check only. No tag pages, tag authentication or flash commands.
(() => {
'use strict'
const $=id=>document.getElementById(id)
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const operations={nfcStart:3,nfcStop:4,nfcStatus:5}
function packet(action){
 if(!Object.hasOwn(operations,action))throw Error('Unknown NFC operation.')
 return [1,145,0,operations[action],0,...(action==='nfcStart'?[5,0,0,0,232,3,44,1]:[0,0,0])]
}
function allows(side,bytes){
 return (side==='R'||side==='P')&&Object.keys(operations).some(key=>{
  const p=packet(key)
  return p.length===bytes.length&&p.every((x,i)=>x===bytes[i])
 })
}
function parse(action,bytes){
 const op=packet(action)[3]
 if(!bytes||bytes.length<8||bytes[0]!==1||bytes[3]!==op)throw Error('No matching NFC reply. Reconnect and try again.')
 if(bytes[1]!==1)throw Error('The controller declined the NFC request. Reconnect and retry.')
 if(op!==5)return null
 if(bytes.length<10)throw Error('Incomplete NFC status. Try again.')
 const state=bytes[8],detail=bytes[9]
 if(state===0||state===1)return null
 if(state===7&&detail===0x41)return {absent:true}
 if(state!==9||detail!==0)throw Error('NFC reader status '+state+'/'+detail+'. Move the tag away and retry.')
 const size=bytes[16]
 if(!Number.isInteger(size)||size<1||size>10||bytes.length<17+size)throw Error('Incomplete tag response. Hold the tag still and try again.')
 // Use the UID for this check and its visible result only. Never persist it.
 const id=Array.from(bytes.slice(17,17+size))
 if(id.every(x=>x===0)||id.every(x=>x===255))throw Error('No usable tag response. Try another known-good tag.')
 return {protocol:bytes[14],id}
}
function advance(check,reply){
 if(!reply)return
 if(reply.absent){
  if(check.step===1)check.step=2
  return
 }
 if(check.step===0){check.first=reply;check.step=1}
 else if(check.step===2){
  const a=check.first,b=reply
  if(a.protocol!==b.protocol||a.id.length!==b.id.length||a.id.some((x,i)=>b.id[i]!==x))
   throw Error('A different tag was detected. Retry with one amiibo.')
  check.step=3
 }
}
async function sequence(exchange,current,progress,delay=wait,now=()=>performance.now()){
 const check={step:0}
 const deadline=now()+45000
 const request=async action=>parse(action,await exchange(action))
 const active=()=>current()&&now()<deadline
 try{
  progress(0)
  while(active()&&check.step<3){
   // One round lasts about one second. A held tag can assert presence
   // repeatedly. Require an explicit no-tag report from a fresh round.
   let answered=false
   try{
    await request('nfcStart')
    const end=now()+2100
    while(active()&&now()<end){
     await delay(145)
     if(!active())break
     const reply=await request('nfcStatus')
     if(!active())break
     if(!reply)continue
     answered=true
     const before=check.step
     advance(check,reply)
     if(check.step!==before&&check.step<3)progress(check.step,check.first.protocol,check.first.id)
     break
    }
   }finally{await request('nfcStop')}
   if(!active())break
   if(!answered)throw Error('The reader did not finish polling. Reconnect and try again.')
   if(check.step!==3)await delay(check.step===1?200:100)
  }
  if(!current())return false
  if(check.step!==3)throw Error('Scan timed out. Check placement or try another known-good amiibo.')
  progress(3,check.first.protocol,check.first.id)
  return true
 }finally{check.first=null}
}
async function run(v,job,progress){
 const pad=v.pad
 const current=()=>!job.cancelled&&pad.connected&&pad.session===v.session&&!document.hidden
 if(v.demo){
  for(let i=0;i<=3;i++){if(!current())return false;progress(i,2,i?[4,171,205,18,52,86,120]:null);if(i<3)await wait(i===1?850:1150)}
  return true
 }
 if(pad.task==='Keepalive')await pad.heartbeat
 if(!current())return false
 return pad.doTask('Testing NFC',async()=>{
  const exchange=async action=>{
   if(!pad.connected||pad.session!==v.session)throw Error('Controller disconnected. Reconnect to try again.')
   if(pad.host.usb)return pad.host.call('test',{action,session:v.session,target:0,level:0})
   if(action==='nfcStart'){
    await pad.keepAlive()
    if(!current())throw Error('Scan ended.')
   }
   const bytes=packet(action)
   return pad.exchange(bytes,reply=>reply[0]===1&&reply[3]===bytes[3],1800)
  }
  return sequence(exchange,current,progress)
 })
}
function mount(v,live){
 const entry=$('nfcScan')
 entry.hidden=v.side==='L'
 entry.disabled=!v.ready||!!v.run
 entry.textContent=v.demo?'Demo NFC':v.nfcPassed?'NFC passed':'Scan amiibo'
 entry.onclick=()=>{
  if(!live(v)||!v.ready||v.run||v.nfc||v.side==='L')return
  const dialog=$('nfcDialog')
  if(dialog.open)return
  const place=v.side==='R'?'on the right stick':'over the center of the Pro Controller'
  const hints=['Hold a known-good amiibo '+place+'.','Move the amiibo away until the reader clears.','Place the same amiibo '+place+' again.','Tag detected twice with a clear gap between scans.']
  const titles=['Looking for a tag','Tag detected','Reader clear','Reader check passed']
  dialog.innerHTML='<div class="readerLabel">'+(v.demo?'Simulation':v.side==='R'?'Right Joy-Con 2':'Switch 2 Pro Controller')+' · NFC</div>'+
    '<h2 id="readerTitle" role="status"></h2><ol class="readerSteps"><li>Detect</li><li>Remove</li><li>Rescan</li></ol>'+
    '<p id="readerHint"></p><div class="readerSerial" hidden><span>'+(v.demo?'Sample serial':'Tag serial')+' (UID)</span><code id="readerUID"></code></div>'+
    '<p class="readerNote"></p><div class="buttons"><button id="readerRetry">Retry</button><button id="readerClose" class="primary">Stop</button></div>'
  const close=$('readerClose'),retry=$('readerRetry'),title=$('readerTitle'),hint=$('readerHint')
  const steps=dialog.querySelectorAll('li')
  const note=dialog.querySelector('.readerNote')
  const serial=$('readerUID')
  function showSerial(id){
   serial.textContent=id?id.map(b=>b.toString(16).padStart(2,'0')).join(':').toUpperCase():''
   serial.parentElement.hidden=!id
  }
  dialog.onclose=()=>showSerial(null)
  function progress(n,type,id){
   showSerial(id)
   title.textContent=(v.demo?'Demo · ':'')+titles[n]
   hint.textContent=hints[n]
   note.textContent=v.demo?'Simulated reader. No physical scan.':(type===2?'NFC Type 2 · ':'')+'Read-only. Checks detection, not authenticity.'
   steps.forEach((el,i)=>{el.className=i<n?'complete':i===n?'current':''})
  }
  function start(){
   if(!live(v)||v.nfc||!v.ready)return
   showSerial(null)
   const job=v.nfc={cancelled:false}
   v.nfcPassed=false
   entry.textContent=v.demo?'Demo NFC':'Scan amiibo'
   retry.hidden=true;close.textContent='Stop'
   job.done=run(v,job,progress).then(passed=>{
     if(passed&&live(v)&&!job.cancelled){
      v.nfcPassed=true
      retry.hidden=true
      entry.textContent=v.demo?'Demo NFC':'NFC passed'
      retry.textContent='Scan again'
     }
   }).catch(error=>{
     if(job.cancelled)return
     showSerial(null)
     title.textContent='Check incomplete'
     hint.textContent=error.message||'Reconnect and try again.'
     retry.textContent='Retry'
   }).finally(()=>{
     if(v.nfc===job)v.nfc=null
     if(live(v))entry.disabled=!v.ready||!!v.run
     if(job.cancelled||!live(v))dialog.close()
     else {close.textContent='Done';retry.hidden=false}
   })
   close.focus()
  }
  retry.onclick=start
  close.onclick=()=>cancel(v)
  dialog.oncancel=e=>{e.preventDefault();cancel(v)}
  dialog.showModal()
  start()
 }
}
function cancel(v){
 const job=v?.nfc,dialog=$('nfcDialog')
 if(!job){if(dialog.open)dialog.close();return}
 job.cancelled=true
 $('readerClose').textContent='Stopping…'
 return job.done
}
window.ReaderTest={packet,allows,parse,advance,sequence,mount,cancel}
})()
