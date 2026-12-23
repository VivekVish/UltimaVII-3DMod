// The south door and the ridge tile of Brion's observatory. Both are
// decoration on native fixtures. Their door and roof remain engine-owned.
import * as T from './lib/three.module.min.js'

const pi=Math.PI,turn=pi*2,half=pi/2
const gold=0xf6c776,bronze=0xad6c39,copper=0x488083,slate=0x284652
const ivory=0xffe3b2,blue=0x133357,ink=0x191e29
let bead,arch,dome,masonry,sun
const hoop=b=>b.primitive(bead??=new T.TorusGeometry(1,.034,5,32))

function surface(geometry,u,v){
  const uv=geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,u*uv.getX(i),v*uv.getY(i))
  return geometry
}

function crown(b){
  // A ribbed shell swept through the same meridian as its seam battens.
  const profile=[[5.84,0],[5.77,.78],[5.55,1.57],[5.04,2.52],[4.34,3.34],
    [3.45,4],[2.4,4.48],[1.42,4.78],[.86,5.12],[0,5.12]]
  dome??=surface(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48),8,2.3)
  b.primitive(dome)('forged',copper,0,0,0,1,1,1)
  for(let i=0;i<16;i++){
    const a=i*turn/16
    for(let j=1;j<profile.length-1;j++){
      const [r,y]=profile[j-1],[r1,y1]=profile[j]
      const radius=(r+r1)/2
      b.block('brass',i%2?slate:bronze,Math.sin(a)*radius,(y+y1)/2,Math.cos(a)*radius,
        .125,Math.hypot(r1-r,y1-y)+.056,.148,0,Math.atan2(r1-r,y1-y),a)
    }
  }
  for(const [y,r,h,c] of [[5.07,1,.18,bronze],[5.2,.74,.15,slate],[5.3,.69,.1,gold],[5.54,.36,.43,copper]]){
    b.cylinder('brass',c,0,y,0,2*r,h,2*r)
  }
  const band=hoop(b)
  band('brass',gold,0,6.53,0,.93,.93,1.52)
  band('brass',bronze,0,6.53,0,.83,.83,1.35,0,0,half)
  band('brass',gold,0,6.53,0,1,1,1.74,0,1.18,.5)
  b.ball('brass',gold,0,6.53,0,.82,.82,.82)
  b.cylinder('brass',bronze,0,6.53,0,.137,2.42,.137)
  b.spire('brass',gold,0,8.09,0,.31,1.1,.31)
}

function telescope(b){
  // All barrel pieces share the same inclined axis. The socket intersects
  // the curved copper shell, with its front collar proud of the ribs.
  const tilt=1.09,heading=1.17
  const point=(d,h)=>{
    const r=d*Math.sin(tilt)-h*Math.cos(tilt)
    return [r*Math.sin(heading),d*Math.cos(tilt)+h*Math.sin(tilt)-1.38,r*Math.cos(heading)]
  }
  for(const [d,w,l,c] of [[5.6,3.32,1.65,slate],[6.42,3.5,.25,bronze],[6.64,3.02,.32,ink],
    [7.51,2.2,1.85,copper],[7.02,2.32,.18,gold],[8.39,2.37,.38,bronze],
    [9.43,1.8,1.76,slate],[9.89,1.96,.17,gold],[10.61,2.15,.88,bronze],
    [10.99,2.32,.24,gold],[11.14,1.92,.13,ink],[11.215,1.59,.068,0x5783a5]]){
    b.cylinder('brass',c,...point(d,0),w,l,w,0,tilt,heading)
  }
  // Brass brackets hold the smaller finder parallel to the main tube.
  for(const d of [7.02,8.39]){
    b.block('brass',bronze,...point(d,1.44),.23,.68,.18,0,tilt-half,heading)
    b.cylinder('brass',gold,...point(d,1.77),.52,.18,.52,0,tilt,heading)
  }
  for(const [d,w,l,c] of [[7.68,.411,3.45,slate],[6.23,.492,.15,gold],[9.38,.56,.43,bronze],[9.6,.63,.134,gold]]){
    b.cylinder('brass',c,...point(d,1.77),w,l,w,0,tilt,heading)
  }
}

// The stairwell leaves a double-height void between the flanking stairs.
// Suspend this armillary inside that opening, clear of the upper gallery.
function armillary(b,lights){
  b.origin(2887.5,3.92,1489.5)
  b.cylinder('forged',slate,0,1.5,0,1.46,.156,1.46)
  b.cylinder('brass',bronze,0,1.38,0,1.1,.093,1.1)
  b.cylinder('brass',gold,0,1.296,0,.53,.092,.53)
  b.cylinder('brass',bronze,0,.19,0,.063,2.36,.063)
  const band=hoop(b)
  band('brass',bronze,0,0,0,1.044,1.044,1.37)
  band('brass',gold,0,0,0,.961,.961,1.15,0,0,half)
  band('brass',bronze,0,0,0,.833,.833,1.64,0,.67,-.68)
  band('brass',gold,0,0,0,.796,.796,1.27,0,1.12,.48)
  for(const s of [-1,1]){
    b.tower('brass',gold,0,s*.985,0,.264,.129,.264)
    b.foliage('polished',0x2b9f9c,0,s*1.114,0,.211,.266,.211)
    band('brass',gold,0,s*.068,0,1.297,1.297,1.03,0,half)
  }
  for(let i=0;i<24;i++){
    const a=turn*i/24,x=Math.sin(a)*1.297,z=Math.cos(a)*1.297
    b.block('brass',bronze,x,0,z,.046,.179,.062,0,0,a)
    if(i%3)continue
    b.block('brass',bronze,x*.5,0,z*.5,.044,.047,1.297,0,0,a)
    b.tower('brass',gold,x,0,z,.18,.188,.18)
    b.ball('flame',0xffcc76,x,.171,z,.15,.218,.15)
    b.foliage('brass',bronze,x,-.196,z,.125,.327,.125)
  }
  b.ball('flame',0xffe1a0,0,0,0,.731,.731,.731)
  for(const [pitch,yaw] of [[0,0],[0,half],[half,0]]){
    b.panel('aura',0xffe9bf,0,0,0,3.88,3.88,1,0,pitch,yaw)
  }
  lights.push(b.point(0,-.52,0).concat(5.87))
}

export function observatoryRoof(b,o,lights){
  if(o.shape===908&&o.x===2887&&o.y===1491&&o.z===11)armillary(b,lights)
  if(o.shape!==156||o.x!==2887||o.y!==1483||o.z!==11)return
  // Tie the drum to one ridge tile rather than the bounding box, which
  // changes as the wings stream in. Leave the interior ceiling untouched.
  b.origin(2887.5,15.2,1481.5)
  const drum=(c,y,r,h,finish='brass')=>b.cylinder(finish,c,0,y,0,2*r,h,2*r,0,0,pi/12)
  masonry??=surface(new T.CylinderGeometry(.5,.5,1,12),pi,1)
  b.primitive(masonry)('masonry',0xecd5ac,0,-4.08,0,10.94,7.9,10.94,0,0,pi/12)
  for(const [y,r,h,c] of [[-3.02,5.72,.26,slate],[-2.84,5.74,.12,gold],[-2.65,5.61,.31,copper],
    [-.51,5.63,.28,bronze],[-.28,5.98,.26,slate],[-.093,6.15,.19,gold],[.095,6.13,.19,copper]]){
    drum(c,y,r,h)
  }
  for(let i=0;i<12;i++){
    const a=i*turn/12
    const bay=(m,c,x,y,z,w,h,d)=>b.block(m,c,x*Math.cos(a)+z*Math.sin(a),y,
      z*Math.cos(a)-x*Math.sin(a),w,h,d,0,0,a)
    bay('forged',slate,0,-1.59,5.31,2.01,1.86,.19)
    for(const k of [-1,0,1]){
      bay('glass',0xddbc85,k*.58,-1.62,5.426,.49,1.49,.08)
      bay('brass',bronze,k*.58,-1.36,5.485,.58,.076,.09)
    }
    for(const s of [-1,1]){
      bay('plaster',ivory,s*1.15,-1.52,5.41,.26,1.78,.26)
      bay('brass',gold,s*1.15,-.74,5.49,.4,.28,.39)
      bay('forged',slate,s*1.15,-2.36,5.49,.37,.29,.35)
    }
  }
  crown(b)
  telescope(b)
}

function lamp(b,x,lights,z=1.15){
  const y=1.61
  b.block('forged',ink,x,y-.2,z-.24,.146,.146,.58)
  b.ball('flame',0xffda80,x,y,z,.39,.42,.39)
  const band=hoop(b)
  for(const [r,p,a] of [[.272,0,0],[.262,0,1.28],[.287,1.21,-.47]]){
    band('brass',bronze,x,y,z,r,r,.67,0,p,a)
  }
  for(const s of [-1,1]){
    b.tower('brass',gold,x,y+s*.248,z,.177,.075,.177)
    b.foliage('brass',bronze,x,y+s*.334,z,.12,.182,.12)
  }
  b.panel('aura',0xffe5bb,x,y,z+.33,1.83,1.83)
  lights.push(b.point(x,y,z+.33))
}

export function observatoryColumn(b,o,lights){
  if(o.shape!==497||o.frame!==9||o.z!==0||(o.x!==2885&&o.x!==2890)||(o.y!==1482&&o.y!==1495))return
  // Keep the original timber post. Inset the brass lanterns on the
  // south-facing side, out of the central aisle and away from the stairs.
  b.box('forged',slate,0,1.359,.508,.572,1.78,.083)
  for(const s of [-1,1]){
    b.block('brass',bronze,s*.294,1.355,.55,.041,1.81,.051)
    b.block('brass',gold,0,1.355+s*.899,.527,.969,.043,.083)
    b.foliage('brass',bronze,0,1.061+s*.056,.571,.258,.349,.112)
  }
  lamp(b,0,lights,.81)
}

function starChart(b){
  // Brass astronomical relief on an indigo half-disc. Graduations and
  // stars use the same centre so they follow the arch at every LOD.
  arch??=new T.CylinderGeometry(1,1,1,48,1,false,half,pi)
  const shell=b.primitive(arch)
  for(const [r,c,z,t] of [[2.72,slate,.62,1.02],[2.51,bronze,1.13,.23],
    [2.37,gold,1.25,.119],[2.3,blue,1.31,.076]]){
    shell('brass',c,0,2.64,z,r,t,r,0,half)
  }
  for(let i=0;i<23;i++){
    const a=(i-11)*pi/23,k=i===11
    b.box('plaster',k?ivory:i%2?0xd4b486:0xe5cba5,-2.596*Math.sin(a),2.64+2.596*Math.cos(a),1.13,
      .345,k?.62:.367,k?.51:.31,a)
    if(i%2===1)b.foliage('brass',bronze,-2.599*Math.sin(a),2.64+2.599*Math.cos(a),1.32,
      .156,k?.37:.224,.143,a)
  }
  for(let i=1;i<64;i++){
    const a=i*pi/64,l=i%4?.099:.226,r=2.245-l/2
    b.block('brass',gold,Math.cos(a)*r,2.64+Math.sin(a)*r,1.366,i%4?.019:.05,l,.044,a-half)
    if(i%2){
      const radius=.79+(i*1.569)%1.16
      b.foliage('brass',ivory,radius*Math.cos(a),2.64+radius*Math.sin(a),1.374,.081,.119,.06)
    }
  }
  const band=hoop(b)
  band('brass',bronze,0,3.61,1.392,.953,.953,.84)
  band('brass',gold,0,3.61,1.44,.832,.832,.84)
  band('brass',gold,0,3.61,1.52,1.17,.247,.92,.48)
  for(let i=0;i<16;i++){
    const a=i*turn/16
    b.foliage('brass',i%2?bronze:gold,-.425*Math.sin(a),3.61+.425*Math.cos(a),1.449,
      .152,i%2?.216:.547,.123,a)
  }
  sun??=new T.SphereGeometry(.5,24,15)
  b.primitive(sun)('brass',gold,0,3.61,1.527,.724,.724,.34)
  for(const s of [-1,1]){
    band('brass',gold,s*1.39,3.413,1.398,.311,.311,.571)
    b.ball('polished',ivory,s*1.39,3.413,1.407,.439,.439,.117)
    b.ball('brass',blue,s*1.457,3.453,1.458,.393,.393,.091)
  }
}

export function observatoryPortal(b,o,lights){
  if(o.x!==2889||o.y!==1503||o.z!==0||!o.door)return false
  b.origin(2887.5,0,1503)
  for(const s of [-1,1]){
    const x=2.5*s
    b.box('masonry',0xf4d6ae,x,1.25,.56,.736,2.48,.56)
    b.box('forged',slate,x,1.29,.873,.52,1.97,.131)
    for(const p of [-.259,.259])b.block('brass',bronze,x+p,1.28,.944,.039,1.94,.057)
    for(const [y,h,w,c] of [[.15,.29,.91,slate],[.36,.14,.86,bronze],[.469,.076,.79,gold],
      [2.25,.118,.794,gold],[2.361,.106,.852,bronze],[2.468,.12,.914,slate]]){
      b.box('brass',c,x,y,.713,w,h,.789)
    }
    lamp(b,x,lights)
  }
  b.box('forged',slate,0,2.586,.76,5.928,.168,1.276)
  b.block('brass',gold,0,2.68,1.376,5.67,.059,.106)
  starChart(b)
  return true
}
