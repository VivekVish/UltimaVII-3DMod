// Built both on the main thread and in the architecture worker.
import * as T from './lib/three.module.min.js'

// The flag sprite covers seven tiles in each direction. Its support is
// another object entirely. Use the highest matching post under its hoist,
// even where a shorter mast rises out of a fortification.
export function pennantPost(o,objects) {
  if(o.shape!==232&&o.shape!==222&&o.shape!==248)return
  return objects?.find(p=>{
    if(p.shape!==713)return false
    const delta=o.z-p.z
    const step=delta===4?7:delta===2?6:delta===1?5:0
    return step&&o.x-p.x===step&&o.y-p.y===step
  })
}

// Cut a real V in the fly, leaving the sewn edges continuous across folds.
// Each field has a separate stripe in the same atlas. Keep padding between
// stripes so the mip levels don't pick up another dye at a distance.
const cuts=new Map()
function cut(row) {
  if(cuts.has(row))return cuts.get(row)
  const shape=new T.PlaneGeometry(1,1,40,14)
  const {position,uv}=shape.attributes
  for(let i=0;i<position.count;i++){
    const s=uv.getX(i),v=uv.getY(i)-.5
    const u=s-.235*(1-2*Math.abs(v))*Math.max(0,(s-.65)/.35)
    const y=v*(1-.08*u)
    position.setXY(i,u,y)
    uv.setXY(i,u,(2.5-row+.94*y)/3)
  }
  cuts.set(row,shape)
  return shape
}

export function pennant(b,o,objects) {
  const post=pennantPost(o,objects)
  if(!post)return
  const row=o.shape===232?0:o.shape===222?1:2
  const gold=0xd8aa58,iron=0x443b35
  b.origin(post.x,(post.z+5)*.5,post.y)
  // A socket over the square post's cap, finial and three clasps.
  b.cylinder('forged',iron,0,.37,0,.12,.92,.12)
  b.tower('forged',iron,0,-.012,0,.334,.25,.334,0,0,Math.PI/8)
  for(const y of [-.13,.102,.747])b.cylinder('brass',gold,0,y,0,.344,.045,.344)
  b.ball('brass',gold,0,.92,0,.241,.315,.241)
  b.cone('brass',gold,0,1.12,0,.131,.193,.131)
  b.cylinder('wood',0x6c4028,.209,.105,0,.045,1.25,.045)
  for(const y of [-.419,.003,.625]){
    b.cylinder('forged',iron,0,y,0,y<.2?.301:.19,.097,y<.2?.301:.19)
    b.block('brass',gold,.157,y,0,.173,.066,.092)
    b.cylinder('brass',gold,.209,y,0,.08,.091,.08)
  }
  // A raised post sits on another section or ends on the wall walk.
  const feet=objects.some(p=>p.shape===713&&p.x===post.x&&p.y===post.y&&p.z===post.z-5)?-5:-2.5
  b.tower('forged',iron,0,feet+.169,0,.376,.338,.376,0,0,Math.PI/8)
  b.tower('brass',gold,0,feet+.322,0,.399,.058,.399,0,0,Math.PI/8)
  if(b.near){
    b.tower('stone',0xae9e82,0,feet+.075,0,.543,.15,.543,0,0,Math.PI/8)
    for(const y of [-2.5,-.69]){
      if(y<=feet)continue
      b.tower('forged',iron,0,y,0,.329,.234,.329,0,0,Math.PI/8)
      for(const d of [-.11,.11])b.cylinder('brass',gold,0,y+d,0,.341,.027,.341)
    }
  }
  // Use the spare colour attribute for phase. Moving and rebuilding a
  // chunk leaves the cloth in exactly the same wind as its neighbours.
  const phase=(post.x*.173+post.y*.081)%(Math.PI*2)
  b.primitive(cut(row))('pennant',new T.Color(phase,0,0),.209,.105,0,3.02,1.19,1)
}

// Dyed fields with a raised gold rosette, interleaved leaves and a turned
// hem. Compress the horizontal axis while painting round embroidery.
export function pennantWeave(g,random) {
  const ochre='#bd8035',thread='#f1c567',flax='#ffe7a1',edge='#502521'
  const dyes=['#a02934','#31537a','#306142']
  for(const [index,dye] of dyes.entries()){
    g.save()
    g.translate(0,(index+.5)*512/3)
    g.fillStyle=dye
    g.fillRect(0,-86,512,172)
    // A double border follows the fork on both sides. The receding inner
    // chevrons repeat the outline without filling the negative space.
    function seam(inset,width,ink) {
      const tip=512-inset*3
      g.beginPath()
      g.moveTo(inset,-80+inset)
      g.lineTo(tip,-73.8+inset)
      g.lineTo(391.7-inset*1.87,0)
      g.lineTo(tip,73.8-inset)
      g.lineTo(inset,80-inset)
      g.closePath()
      g.strokeStyle=ink
      g.lineWidth=width
      g.stroke()
    }
    seam(3,10,edge)
    seam(5,5,thread)
    seam(11,1.9,ochre)
    seam(14,1,flax)
    for(const sign of [-1,1]){
      g.save()
      g.scale(1,sign)
      g.beginPath()
      g.moveTo(162,9)
      g.bezierCurveTo(240,65,278,5,373,21)
      g.bezierCurveTo(310,4,254,61,162,9)
      g.fillStyle=thread
      g.fill()
      for(const [x,y,w,h] of [[262,17,20,7],[302,8,12,5],[333,0,8,4],[384,41,22,8],[416,53,10,5]]){
        g.beginPath()
        g.moveTo(x-w,y)
        g.lineTo(x,y-h)
        g.lineTo(x+w,y)
        g.lineTo(x,y+h)
        g.fill()
      }
      g.restore()
    }
    g.save()
    g.translate(117,0)
    g.scale(1.264,1)
    function disc(radius,ink) {
      g.fillStyle=ink
      g.beginPath()
      g.arc(0,0,radius,0,2*Math.PI)
      g.fill()
    }
    disc(62,edge)
    disc(60,thread)
    disc(57,dye)
    disc(54,edge)
    for(let j=0;j<8;j++){
      g.fillStyle=j%2?ochre:thread
      g.beginPath()
      g.moveTo(0,6)
      g.bezierCurveTo(6,25,27,32,0,52)
      g.bezierCurveTo(-27,32,-6,25,0,6)
      g.fill()
      g.fillStyle=dye
      g.beginPath()
      g.moveTo(0,14)
      g.lineTo(5,31)
      g.lineTo(0,45)
      g.lineTo(-5,31)
      g.fill()
      g.rotate(Math.PI/8)
      g.fillStyle=flax
      g.fillRect(-1.7,29,3.4,21)
      g.rotate(Math.PI/8)
    }
    disc(17,edge)
    disc(14,thread)
    disc(10,ochre)
    disc(6,flax)
    g.restore()
    for(let x=0;x<512;x+=1){
      g.fillStyle=random()>.5?'#fbd89617':'#190d181f'
      g.fillRect(x,-85,.54,170)
    }
    for(let y=-84;y<85;y+=1.3){
      g.fillStyle=random()>.5?'#fbd8961c':'#190d1818'
      g.fillRect(0,y,512,.55)
    }
    g.restore()
  }
}

// Both passes deform the same surface. Recover the normal from the local
// slopes, including the rise and recoil of the trailing corners.
export function pennantWind(shader,clock) {
  shader.uniforms.standardTime=clock
  shader.vertexShader=shader.vertexShader
    .replace('#include <common>',`#include <common>
      attribute vec3 color;
      uniform float standardTime;
      vec3 silk(vec2 st){
        float u=st.x,v=(fract(3.*st.y)-.5)/.94,t=standardTime;
        float pulse=t+color.x;
        float gust=.5+.5*sin(.93*t+color.x-2.1*u);
        float a=sin(2.94*t+color.x-7.8*u+.86*v);
        float b=sin(4.88*t+color.x-13.7*u-1.35*v);
        float c=sin(7.6*t+color.x-21.*u+2.1*v);
        float curl=.15+.05*gust;
        float lift=.06*a-.12*(1.-gust)*u-.085+.047*u*b+.025*v*c;
        float slack=.069+.043*a*a+.032*b-.039*gust;
        return u*vec3(-slack,lift,curl*a+.076*b+.027*c+.115*sin(pulse-u));
      }`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      transformed+=silk(uv);`)
    .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
      vec3 drift=silk(uv);
      vec3 du=vec3(.0302,0.,0.)+silk(uv+vec2(.01,0.))-drift;
      vec3 dv=vec3(0.,.0119,0.)+silk(uv+vec2(0.,.0094/3.))-drift;
      objectNormal=normalize(cross(du,dv));`)
}
