(() => {
'use strict'
// In-memory simulated flash and backup storage never share a device session or disk key.
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
class DemoHost {
  constructor(){
    this.demo=true;this.number=0;this.writing=new Set();this.store=new Map();this.units={};this.listeners={};this.count=0
    for(const side of ['L','R','P']){
      const bytes=new Uint8Array(Joy.SIZE).fill(255)
      const offset=Joy.FACTORY, form=side==='P'?1:side==='L'?2:5
      bytes.set([1,0,...new TextEncoder().encode('DEMO00000000000'+side),126,5,side==='P'?105:side==='L'?103:102,32,1,8,form],offset)
      const initial=Joy.stock(side,form===5?5:4)
      bytes.set(initial.flatMap(c=>c.slice(1).match(/../g).map(n=>parseInt(n,16))),offset+25)
      this.units[side]=bytes
    }
  }
  async pace(address){
    if(++this.count%8===0)await sleep(address>=Joy.FACTORY && address<Joy.FACTORY+Joy.REGION ? 18 : 1)
  }
  listen(key,fn){this.listeners[key]=fn}
  async call(op,arg={}){
    const {session,key,value,data:d,side}=arg
    if(op==='connect'){await sleep(160);return side+(++this.number)}
    if(op==='busy'){if(value)this.writing.add(session);else this.writing.delete(session);return}
    if(op==='read')return this.store.get(key)??null
    if(op==='save'){
      if(/\.(bin|spi)$/.test(key) && this.store.has(key))throw new Error('Backup already exists.')
      this.store.set(key,value);return
    }
    if(op==='stats')return {rssi:-48,voltage:3950,charge:0}
    if(op!=='send')return
    const bytes=this.units[session[0]]
    let reply=[d[0],1,1,d[3],0,0,0,0]
    if(d[0]===16)reply.push(1,0,14)
    if(d[0]===21)reply.push(1,4,1,session[0]==='L'?1:2,0,0,0,0,2)
    if(d[0]===2){
      const a=Joy.u32(d,12)
      if(d[3]===4){
        await this.pace(a)
        reply.push(64,0,0,0,...d.slice(12,16),...bytes.slice(a,a+64))
      } else if(d[3]===253){
        const id=Joy.identify(bytes.subarray(Joy.FACTORY),session[0])
        if(!this.writing.has(session)||a!==Joy.FACTORY+24||!Joy.validRecord(id,d.slice(16))||
           d[5]!==d.length-8||d[8]!==d.length-16||
           (id.colors.length===4&&d[16]!==id.type&&bytes.slice(a+13,a+d[8]).some(v=>v!==0&&v!==255)))
          throw new Error('Invalid simulated write.')
        bytes.set(d.slice(16),a)
      }
    }
    this.listeners[session]?.({session,type:'packet',data:reply})
  }
}
window.Platform={DemoHost}
})()
