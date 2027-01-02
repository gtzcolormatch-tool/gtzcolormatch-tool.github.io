// The two 12-bit sensor values are sampled together with the buttons.
// Use per-device factory values only for display. No calibration writes.
(() => {
'use strict'
const pair=value=>[value&4095,(value>>>12)&4095]
const raw={center:[2048,2048],plus:[2047,2047],minus:[2048,2048],factory:false}
function reference(pad,stick){
 const bytes=pad.base?.bytes
 if(pad.block||!pad.connected||!pad.id||pad.base?.serial!==pad.id.serial||pad.base?.side!==pad.side||bytes?.length!==8192)return raw
 // Each individual Joy-Con stores its single stick in the first slot.
 const offset=pad.side==='P'&&stick==='R'?0xe8:0xa8
 return calibration(bytes.subarray(offset,offset+9))
}
function calibration(bytes){
 if(bytes?.length!==9)return raw
 const at=i=>pair(bytes[i]+bytes[i+1]*256+bytes[i+2]*65536)
 const center=at(0),plus=at(3),minus=at(6)
 if(!center.every((c,i)=>c>512&&c<3584&&plus[i]>128&&minus[i]>128&&c+plus[i]<=4095&&c-minus[i]>=0))return raw
 return {center,plus,minus,factory:true}
}
function position(packed,ref){
 const [x,y]=pair(packed)
 const axis=(value,i)=>(value-ref.center[i])/(value>=ref.center[i]?ref.plus[i]:ref.minus[i])
 return {rawX:x,rawY:y,x:axis(x,0),y:axis(y,1)}
}
const tau=Math.PI*2, bins=48
const axisName=id=>id==='L'?'Left stick':'Right stick'
const number=x=>(x<0?'−':'+')+Math.abs(x*100).toFixed(1)+'%'
function panel(id){
 return '<div class="analogPlot" data-stick="'+id+'"><h3>'+axisName(id)+'</h3>'+
 '<canvas width="480" height="480" role="img" aria-label="'+axisName(id)+' position"></canvas>'+
 '<div class="axisNumbers"><span>X <b>—</b></span><span>Y <b>—</b></span></div>'+
 '<div class="rawAxis">Raw —</div><div class="travel">Waiting for input</div></div>'
}
function html(units){
 const sides=units[0].side==='P'?['L','R']:units.map(v=>v.side)
 return '<section class="analogTest"><div class="line"><h2>Analog sticks</h2>'+
 '<button class="quiet" id="clearTrail" aria-label="Clear trace" title="Clear trace">Clear</button>'+
 '<div class="segment axisModes" role="group" aria-label="Stick display">'+
 ['Live','10× center','Sweep'].map((label,i)=>'<button data-scope="'+i+'" aria-pressed="'+(!i)+'">'+label+'</button>').join('')+'</div></div>'+
 '<div class="axisPlots">'+sides.map(panel).join('')+'</div><p id="scopeHelp"></p></section>'
}
function bind(v){
 const root=document.querySelector('.analogTest')
 v.analogPanel=root
 v.zoom=v.zoom||0
 v.sticks=[...root.querySelectorAll('.analogPlot')].map(el=>{
   const id=el.dataset.stick,owner=v.units.find(u=>u.side===id||u.side==='P')
   const old=owner.sticks?.find(s=>s.id===id)
   const ref=old?.ref||reference(owner.pad,id)
   const canvas=el.querySelector('canvas'),ctx=canvas.getContext('2d')
   const stick={el,id,ref,owner,canvas,ctx,trail:old?.trail||[],sectors:old?.sectors||Array(bins).fill(0),value:old?.value||null}
   if(v.demo){
     const drag=e=>{
       if(!owner.ready||!canvas.hasPointerCapture(e.pointerId))return
       const box=canvas.getBoundingClientRect()
       let x=(e.clientX-box.left-box.width/2)/(box.width*.422),y=(box.top+box.height/2-e.clientY)/(box.height*.422)
       const scale=Math.max(1,Math.hypot(x,y))*(v.zoom===1?10:1)
       const rawAt=(value,i)=>Math.round(ref.center[i]+value/scale*(value>=0?ref.plus[i]:ref.minus[i]))
       set(owner,stick,rawAt(x,0)+(rawAt(y,1)<<12))
     }
     canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag(e)}
     canvas.onpointermove=drag
     canvas.onlostpointercapture=()=>set(owner,stick,ref.center[0]+(ref.center[1]<<12))
   }
   return stick
 })
 for(const unit of v.units)unit.sticks=v.sticks.filter(s=>s.owner===unit)
 root.querySelectorAll('[data-scope]').forEach(el=>el.onclick=()=>{v.zoom=Number(el.dataset.scope);refresh(v)})
 root.querySelector('#clearTrail').onclick=()=>{
   for(const stick of v.sticks){stick.trail=[];stick.sectors.fill(0)}
   refresh(v)
 }
 refresh(v)
}
function refresh(v){
 v.analogPanel.querySelectorAll('[data-scope]').forEach(el=>el.setAttribute('aria-pressed',String(Number(el.dataset.scope)===v.zoom)))
 const scale=v.demo?'Demo · Drag on the plot':v.sticks.every(s=>s.ref.factory)?'Factory range':
  v.sticks.some(s=>s.ref.factory)?v.sticks.map(s=>s.id+(s.ref.factory?' factory':' raw')).join(' · '):'Raw range'
 const message=['No dead zone','Center magnified 10×','Coverage at 75% travel'][v.zoom]
 const help=v.analogPanel.querySelector('#scopeHelp')
 help.textContent=scale+' · '+message
 help.title=v.demo?'Release to return to center.':'Factory uses the center and four directional spans of each stick. Raw uses 2048 as center. Sweep counts directions reached, not circularity.'
 for(const stick of v.sticks)draw(v,stick)
}
async function prepare(unit,live){
 if(unit.demo||unit.side==='P'||unit.sticks[0]?.ref.factory)return
 const bytes=await unit.pad.joyStickCalibration().catch(()=>null)
 if(!live(unit))return
 unit.sticks[0].ref=calibration(bytes)
 refresh(unit.board)
}
function mount(v,svg){
 for(const stick of v.sticks){
   stick.cap=svg.querySelector('[data-axis="'+stick.id+'"]')
   stick.highlight=v.keys.find(b=>b.key===stick.id+'S')?.overlay
   move(v,stick)
 }
}
function move(v,s){
 const {x=0,y=0}=s.value||{}
 const pro=v.side==='P',range=(pro?21:15)/Math.max(1,Math.hypot(x,y))
 const dx=x*range,dy=-y*range
 s.cap?.setAttribute('transform','translate('+(pro?dx/2.02:dx)+' '+(pro?dy/2.02:dy-2.8)+')')
 s.highlight?.setAttribute('transform','translate('+dx+' '+dy+')')
}
function draw(v,s){
 const {ctx:c,value:p}=s
 const zoom=v.zoom===1?10:1
 const color=s.id==='L'?'#225acd':'#047c70'
 const radius=101
 c.setTransform(2,0,0,2,240,240)
 c.clearRect(-120,-120,240,240)
 function circle(r,fill,line,width=1,x=0,y=0){
   c.beginPath();c.arc(x,y,r,0,tau)
   if(fill){c.fillStyle=fill;c.fill()}
   if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
 }
 circle(radius,'#f5f8fc','#9facbf',1.4)
 circle(radius/2,null,'#d5deea')
 c.beginPath()
 for(let i=0;i<bins;i++){
   const a=tau*i/bins,outer=i%12?i%3?104:108:112
   c.moveTo(Math.cos(a)*(i%12?101:0),Math.sin(a)*(i%12?101:0))
   c.lineTo(Math.cos(a)*outer,Math.sin(a)*outer)
 }
 c.strokeStyle='#b1bfd0';c.lineWidth=1;c.stroke()
 if(v.zoom===2){
   for(let i=0;i<bins;i++){
     if(!s.sectors[i])continue
     const a=tau*i/bins
     c.beginPath();c.arc(0,0,108,a-.054,a+.054);c.lineWidth=6;c.strokeStyle=color;c.stroke()
     c.beginPath();c.arc(0,0,radius*Math.min(1.13,s.sectors[i]),a-.063,a+.063);c.lineWidth=3;c.stroke()
   }
 }else{
   c.save()
   c.beginPath();c.arc(0,0,115,0,tau);c.clip()
   c.beginPath()
   for(const q of s.trail)c.lineTo(q.x*radius*zoom,-q.y*radius*zoom)
   c.strokeStyle=color+'66';c.lineWidth=2.5;c.lineJoin='round';c.stroke()
   c.restore()
 }
 circle(3.5,'#61718a')
 const numbers=s.el.querySelectorAll('b')
 const rawLabel=s.el.querySelector('.rawAxis'),travel=s.el.querySelector('.travel')
 if(!p){
   for(const n of numbers)n.textContent='—'
   travel.title=''
   rawLabel.textContent='Raw —';travel.textContent='Waiting for input'
   return
 }
 const distance=Math.hypot(p.x,p.y)
 const scale=radius*zoom/Math.max(1,distance*zoom/1.105)
 const x=p.x*scale,y=-p.y*scale
 c.beginPath();c.moveTo(0,0);c.lineTo(x,y);c.lineWidth=2;c.strokeStyle=color;c.stroke()
 circle(10,color+'26',null,0,x,y)
 circle(6,color,'#fff',2,x,y)
 numbers[0].textContent=number(p.x);numbers[1].textContent=number(p.y)
 rawLabel.textContent='Raw '+p.rawX+' / '+p.rawY
 if(v.zoom!==2){
   travel.textContent=(distance*100).toFixed(1)+'% from center'
   travel.title=s.ref.factory?'Relative to this stick’s factory travel.':'Relative to the raw 12-bit range.'
 }
 else{
   const visited=s.sectors.filter(a=>a>0)
   const full=visited.length===bins
   travel.textContent=Math.round(100*visited.length/bins)+'% coverage'
   if(full){
     const error=visited.reduce((n,r)=>n+Math.abs(1-r),0)/bins
     travel.textContent+=' · '+(100*error).toFixed(1)+'% error'
   }
   travel.title='Directions reached out of 48. Error is the average absolute difference between peak reach in each direction and the reference radius.'
 }
}
function set(v,s,packed){
 const valid=Number.isInteger(packed)&&packed>=0&&packed<=0xffffff
 if(s.packed===packed&&valid)return
 s.packed=packed
 const p=s.value=valid?position(packed,s.ref):null
 if(p){
   s.trail.push(p)
   if(s.trail.length>128)s.trail.shift()
   if(v.board.zoom===2){
     const distance=Math.hypot(p.x,p.y)
     const bin=(Math.round(Math.atan2(-p.y,p.x)*bins/tau)+bins)%bins
     if(distance>=.75)s.sectors[bin]=Math.max(s.sectors[bin],distance)
   }
 }else{s.trail=[];s.sectors.fill(0)}
 move(v,s)
 draw(v.board,s)
}
function sample(v,left,right){
 for(const s of v.sticks)set(v,s,s.id==='L'?left:right)
}
function demo(v){
 for(const s of v.sticks)set(v,s,s.ref.center[0]+(s.ref.center[1]<<12))
}
window.StickTests={html,bind,mount,sample,demo,refresh,position,reference,calibration,prepare}
})()
