// Toolkit controls on the Switch 2 shell traced from the supplied wireframe.
(() => {
'use strict'
const handle='M506 101Q311 87 226 104Q155 119 137 170C109 248 95 339 74 490C65 559 66 615 103 649C135 680 186 681 216 650C240 625 256 575 278 536Q290 513 321 513H691Q722 513 734 536C756 575 772 625 796 650C826 681 877 680 909 649C946 615 947 559 938 490C917 339 903 248 875 170Q857 119 786 104Q701 87 506 101Z'
const inset='M506 90C368 90 219 92 164 140C142 160 133 224 144 282C154 338 197 411 245 456C276 485 298 488 356 488H656C714 488 736 485 767 456C815 411 858 338 868 282C879 224 870 160 848 140C793 92 644 90 506 90Z'
const shoulder='M152 149L170 119Q176 108 208 91C235 74 263 66 326 59Q332 58 341 62L379 77V105Z'
const strip='M154 151Q173 101 315 84Q506 69 697 84Q839 101 858 151L831 158H181Z'
const centered=(x,y,s,content)=>`<g transform="translate(${x} ${y}) scale(${s})">${content}</g>`
let sequence=0
const neutral=['#29292c','#242427','#e6e6e6','#29292c','#202023','#202023','#202022','#18181b','#18181b']
const factory=['#232323','#A0A0A0','#E6E6E6','#323232']
window.switch2Front=(source,physical,selection)=>{
  const id='front'+(++sequence)+'-'
  const paint=name=>'url(#'+id+name+')'
  const active=source.length===9&&source.every(Joy.valid)
  const part=n=>active?`data-part="${n}"`:''
  const selected=n=>active&&(Array.isArray(selection)?selection.includes(n):selection===n)
  const [body,keys,plate,grips,lt,rt,cap,lr,rr]=neutral.map((c,i)=>
    !active||physical&&source[i]===factory[i]?c:source[i])
  const defs=`<defs>
    <linearGradient id="${id}heel" x2="0" y2="1">
      <stop stop-opacity="0"/><stop offset=".69" stop-opacity=".04"/><stop offset=".84" stop-opacity=".16"/><stop offset=".96" stop-opacity=".44"/><stop offset="1" stop-opacity=".68"/>
    </linearGradient>
    <radialGradient id="${id}upper" cx=".38" cy=".08" r=".76">
      <stop stop-color="white" stop-opacity=".083"/><stop offset=".44" stop-color="white" stop-opacity=".04"/><stop offset=".9" stop-color="white" stop-opacity=".004"/><stop offset="1" stop-opacity=".26"/>
    </radialGradient>
    <linearGradient id="${id}lip" x2=".45" y2="1">
      <stop stop-color="white" stop-opacity=".24"/><stop offset=".18" stop-color="white" stop-opacity=".075"/><stop offset=".46" stop-color="white" stop-opacity="0"/><stop offset="1" stop-opacity=".52"/>
    </linearGradient>
    <filter id="${id}soft" x="-30%" y="-50%" width="160%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
  </defs>`
  const line='#101116'
  const model=(n,path,color)=>`<path ${part(n)} d="${path}" fill="${color}" stroke="${selected(n)?'#84c7ff':line}" stroke-width="${selected(n)?3.4:2.4}" stroke-linejoin="round"/>`
  const finish=(d,fill,opacity)=>`<path d="${d}" fill="${paint(fill)}" opacity="${opacity}" pointer-events="none"/>`
  const shoulders=[lt,rt].map((c,i)=>`<g transform="${i?'translate(1012 0) scale(-1 1)':''}">
    ${model(4+i,shoulder,c)}
    <path d="M171 121Q212 77 327 62" stroke="white" stroke-opacity=".22" stroke-width="2.5" fill="none" pointer-events="none"/>
    </g>`).join('')
  const shell=`<defs>
    <clipPath id="${id}gripClip"><path d="${handle}"/></clipPath>
    <linearGradient id="${id}gripLight"><stop stop-color="#080910" stop-opacity=".62"/><stop offset=".065" stop-color="white" stop-opacity=".07"/><stop offset=".19" stop-color="black" stop-opacity="0"/><stop offset=".81" stop-color="black" stop-opacity="0"/><stop offset=".935" stop-color="white" stop-opacity=".055"/><stop offset="1" stop-color="#080910" stop-opacity=".62"/></linearGradient>
    </defs>
    ${model(3,handle,grips)}
    ${finish(handle,'gripLight',.32)}
    ${finish(handle,'heel',.36)}
    <g clip-path="${paint('gripClip')}" pointer-events="none">
      <path d="${inset}" transform="translate(0 6)" fill="#000" opacity="${.12}" filter="${paint('soft')}"/>
      <path d="M168 139C140 198 113 361 94 492" stroke="white" stroke-width="27" opacity="${.025}" filter="${paint('soft')}" fill="none"/>
    </g>
    ${shoulders}
    ${model(2,strip,plate)}
    <path d="M355 83Q506 72 657 83" fill="none" stroke="#fff" stroke-opacity=".27" stroke-width="2" pointer-events="none"/>
    ${model(0,inset,body)}
    ${finish(inset,'upper',.31)}
    <path d="${inset}" pointer-events="none" fill="none" stroke="${paint('lip')}" stroke-width="1.6" opacity=".65"/>`
  // Keep the Toolkit outlines and legends as individual pieces. Cropping the
  // controls out of the line layer avoids reusing the old grip seam or shell.
  const lineLayer=`<defs><image id="${id}lines" width="512" height="315" href="toolkit-lines.png"/>
    <clipPath id="${id}stickCrop"><circle r="36.1"/></clipPath>
    <linearGradient id="${id}rubber" x1=".26" y1="0" x2=".68" y2="1">
      <stop stop-color="#fff" stop-opacity=".16"/><stop offset=".34" stop-color="#fff" stop-opacity=".025"/>
      <stop offset=".76" stop-opacity=".07"/><stop offset="1" stop-opacity=".32"/>
    </linearGradient>
    <radialGradient id="${id}pad" cx=".58" cy=".68" r=".69">
      <stop stop-color="#fff" stop-opacity=".07"/><stop offset=".52" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".25"/>
    </radialGradient>
    <clipPath id="${id}crossCrop"><rect x="-13" y="-35" width="26" height="70"/><rect x="-35" y="-13" width="70" height="26"/></clipPath>
    <clipPath id="${id}legendCrop"><circle r="11.5"/></clipPath>
    <filter id="${id}legend" color-interpolation-filters="sRGB">
      <feFlood flood-color="#d4d4d7"/><feComposite in2="SourceGraphic" operator="in"/>
    </filter></defs>`
  const stamp=(x,y,u,v,size)=>`<svg x="${x-size/2}" y="${y-size/2}" width="${size}" height="${size}" viewBox="${u-size/2} ${v-size/2} ${size} ${size}" overflow="hidden" pointer-events="none"><use href="#${id}lines"/></svg>`
  const capAt=(x,y,n,color,u,v)=>
    centered(x,y,2.02,`<circle ${part(n)} r="35" fill="${color}"/><g clip-path="${paint('stickCrop')}">${stamp(0,0,u,v,73)}</g><circle r="25.5" fill="#101115"/>
      <g data-axis="${n===7?'L':'R'}">
        <circle ${part(6)} r="25" fill="${cap}" stroke="#0b0c0e" stroke-width="1.25"/>
        <g pointer-events="none">
          <circle r="24.3" fill="${paint('rubber')}"/>
          <circle r="23.2" fill="none" stroke="${paint('lip')}" stroke-width=".8"/>
          <circle r="16.6" fill="none" stroke="black" stroke-opacity=".5" stroke-width="1.05"/>
          <circle r="15.2" fill="${cap}" stroke="${paint('lip')}" stroke-width=".85"/>
          <circle r="15" fill="${paint('pad')}"/>
        </g>
      </g>`)
  const sticks=capAt(256,250,7,lr,135,98)+capAt(616,380,8,rr,315,158)
  const faceColor=physical&&source[1]==='#A0A0A0'?'#54545A':keys
  const [r,g,b]=[1,3,5].map(i=>parseInt(faceColor.slice(i,i+2),16))
  const lightInk=.21*r+.72*g+.07*b<130
  const face=[[743,185,374,67],[817,249,408,97],[743,314,374,127],[669,249,340,97]]
  const faceKeys=face.map(([x,y,u,v])=>
    centered(x,y,2.08,`<circle r="16" fill="${faceColor}"/>${stamp(0,0,u,v,36)}
      ${lightInk?`<g pointer-events="none" clip-path="${paint('legendCrop')}" filter="${paint('legend')}">${stamp(0,0,u,v,36)}</g>`:''}`)).join('')
  const cross=centered(374,378,2.18,`<path d="M-8-32H8Q10-32 10-30V-10H30Q32-10 32-8V8Q32 10 30 10H10V30Q10 32 8 32H-8Q-10 32-10 30V10H-30Q-32 10-32 8V-8Q-32-10-30-10H-10V-30Q-10-32-8-32Z" fill="${faceColor}"/><g clip-path="${paint('crossCrop')}">${stamp(0,0,188,158,69)}</g>`)
  const center=[[397,178,202,64,24,1.92],[616,178,311,64,24,1.92],[450,249,225,97,23,1.96],[562,249,288,97,33,1.56]]
    .map(([x,y,u,v,w,s])=>centered(x,y,s,stamp(0,0,u,v,w))).join('')
  // Match the fixed Toolkit system keys, even on bright custom shells.
  const chat=`<g class="chatKey" role="img" aria-label="C button" transform="translate(506 448)">
    <rect x="-19" y="-19" width="38" height="38" rx="5" fill="#646464" stroke="#000" stroke-width="3.5"/>
    <path d="M7-7C1-13-9-9-9 0S1 13 7 7" fill="none" stroke="#000" stroke-width="3.8" stroke-linecap="round"/>
  </g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="59 48 894 638" width="100%" height="100%" class="toolkitArt" role="img" aria-label="Switch 2 Pro Controller">
    ${defs}${lineLayer}${shell}${sticks}<g ${part(1)}>${faceKeys}${cross}</g>
    <g class="proSystemKeys">${center}${chat}</g></svg>`
}
})()
