// Spektran's south entrance, the court beyond it and the treasury.
// Use the fixed lintels and floor records as anchors. The gate leaf,
// guardian, locks, shelves and their contents all move independently.
import * as T from './lib/three.module.min.js'
import {tileCuts} from './arch-spektran-weave.js'

const half=Math.PI/2,step=Math.PI/4,sides=[-1,1]
const gold=0xeac069,bronze=0xae692c,ivory=0xf0dab2,sand=0xd0b38c
const ebony=0x352326,blue=0x17364b,ink=0x111729
const panels=new Map()
function glaze(g,key){
  const [x,y,w,h]=tileCuts[key],uv=g.attributes.uv
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(x+1+uv.getX(i)*(w-2))/512,1-(y+1+(1-uv.getY(i))*(h-2))/512)
  }
  return g
}
function tile(b,key,x,y,z,w,h,roll=0,pitch=0,tint=0xe9e2d9,yaw=0){
  if(!panels.has(key))panels.set(key,glaze(new T.PlaneGeometry(),key))
  b.primitive(panels.get(key))('palaceTile',tint,x,y,z,w,h,1,roll,pitch,yaw)
}

// A pointed arch cut into a deep rectangular spandrel. Recess the tile
// between two raised mouldings. The sides of the opening are solid too,
// so the relief reads from a grazing angle on the approach.
let reveal,facing,shaft,rose
function arch(b,x,y,z,w,h){
  if(!reveal){
    const profile=new T.Shape()
    profile.moveTo(-1.24,0)
    profile.lineTo(-1,0)
    profile.bezierCurveTo(-1,.66,-.31,.68,0,1)
    profile.bezierCurveTo(.31,.68,1,.66,1,0)
    profile.lineTo(1.24,0)
    profile.lineTo(1.24,1.21)
    profile.lineTo(-1.24,1.21)
    profile.closePath()
    reveal=new T.ExtrudeGeometry(profile,{depth:1,bevelEnabled:false,curveSegments:9})
    facing=new T.ShapeGeometry(profile,9)
    const p=facing.attributes.position,uv=facing.attributes.uv
    for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/2.48,p.getY(i)/1.21)
    glaze(facing,'field')
  }
  // Keep a common cornice line at the top of each layer.
  const trim=b.primitive(reveal)
  trim('brass',bronze,x,y,z,w,h,.106)
  trim('polished',blue,x,y+.034*h,z+.092,w*1.034,h*.972,.048)
  trim('brass',gold,x,y+.055*h,z+.12,w*1.055,h*.954,.044)
  b.primitive(facing)('palaceTile',0xdbdae2,x,y+.116*h,z+.169,w*1.055,h*.903,1)
}

function column(b,x,z,height,r){
  shaft??=new T.LatheGeometry([[.98,0],[.98,.08],[.85,.143],[.62,.19],
    [.544,.76],[.7,.852],[.988,.922],[.983,1]].map(p=>new T.Vector2(...p)),8)
  b.shade(x,0,z,4.3*r,3.5*r)
  b.primitive(shaft)('plaster',ivory,x,0,z,r,height,r)
  b.block('plaster',sand,x,.057,z,r*2.19,.114,r*2.09)
  b.block('plaster',ivory,x,height-.04,z,r*2.23,.092,r*2.18)
  if(!b.near)return
  for(const [t,d] of [[.155,1.72],[.773,1.36],[.85,1.57],[.945,2.18]]){
    b.tower('brass',t>.8?gold:bronze,x,height*t,z,r*d,.043*height,r*d)
  }
  for(let i=-2;i<=2;i++){
    const a=i*step*.7
    b.block('brass',bronze,x+Math.sin(a)*r*.593,height*.472,z+Math.cos(a)*r*.593,
      .017,height*.583,r*.097,0,0,a)
  }
}

// Filigree lanterns are also the nearby warm light sources. The engine
// selects just the closest lights from the full set in the streamed area.
function lantern(b,x,y,z,r,lights){
  b.tower('glass',0xffcf72,x,y,z,r*1.73,r*2.12,r*1.73)
  for(const s of sides){
    b.tower('brass',gold,x,y+s*r,z,r*2.24,r*.19,r*2.24)
    b.spire('brass',bronze,x,y+s*r*1.613,z,r*2.111,r*1.14,r*2.111,s<0?Math.PI:0)
    b.tower('brass',gold,x,y+s*r*2.116,z,r*.49,r*.48,r*.49)
    b.panel('aura',0xffffff,x,y,z+s*r*.91,r*7.9,r*7.9,1,0,0,s<0?Math.PI:0)
  }
  if(b.near)for(let i=0;i<8;i++){
    const a=i*step
    b.block('brass',bronze,x+r*.874*Math.sin(a),y,z+r*.874*Math.cos(a),
      .026,r*2,.032,0,0,a)
  }
  lights.push(b.point(x,y,z+r))
}

function inset(b,x,y,z,size){
  b.block('brass',bronze,x,y,z,size,size,.062,step)
  b.block('brass',gold,x,y,z+.009,size,size,.065)
  b.block('polished',blue,x,y,z+.02,size*.906,size*.906,.063,step)
  tile(b,'sun',x,y,z+.056,size*.831,size*.831)
}

// Five lifts of clearance for all three metal thresholds. The high
// bay frames the existing south window without introducing new glazing.
function gate(b,lights,high,lit){
  const w=high?5.64:5.06
  b.block('wood',ebony,0,2.788,.429,w,.566,.421)
  for(const s of sides){
    column(b,s*2.33,.525,2.524,.278)
    b.block('brass',bronze,0,2.789+s*.254,.651,w+.044,.066,.11)
    tile(b,'vine',s*w*.25,2.79,.647,w*.5,.466)
    if(high){
      b.block('plaster',sand,s*2.324,3.136,.494,.739,.317,.259)
      b.block('brass',bronze,s*2.323,3.278,.585,.784,.074,.247)
      b.block('polished',blue,s*2.115,3.596,.496,.42,.766,.254)
    }
    if(!lit)continue
    const x=s*3.41
    b.block('plaster',sand,x,1.504,.49,1.377,3.007,.208)
    b.block('polished',ink,x,1.491,.597,1.148,2.699,.058)
    tile(b,'field',x,.839,.632,1.074,1.124)
    inset(b,x,.854,.645,.682)
    b.block('brass',bronze,x,2.854,.81,.098,.105,.471)
    lantern(b,x,2.429,.941,.18,lights)
    arch(b,x,2.131,.623,.489,.687)
    b.block('plaster',ivory,x,.134,.516,1.401,.268,.353)
    for(const y of [.26,1.426,2.972])
      b.block('brass',bronze,x,y,.605,1.416,.065,.199)
  }
  if(high){
    b.block('wood',ebony,0,3.553,.47,4.154,.818,.17)
    b.block('polished',blue,0,3.566,.563,4.093,.683,.049)
    for(let i=-3;i<=3;i++)inset(b,i*.524,3.558,.594,i%2?.189:.32)
    for(const y of [3.234,3.905])b.block('brass',bronze,0,y,.588,4.159,.049,.047)
    arch(b,0,3.216,.57,2.045,1.87)
    b.block('plaster',ivory,0,5.456,.583,5.648,.139,.479)
    b.block('wood',ebony,0,5.544,.599,5.784,.094,.683)
    b.block('brass',bronze,0,3.149,.626,w,.088,.145)
    for(const s of sides)inset(b,s*2.243,4.926,.751,.544)
  }
}

function portal(b,lights){
  for(const s of sides){
    b.origin(1831.5,0,2571,s>0?0:Math.PI)
    if(!b.near&&s<0)continue
    gate(b,lights,true,b.near)
    if(!b.near)continue
    for(const t of sides){
      const x=t*5.89
      b.block('polished',ink,x,2.776,.471,3.562,.475,.136)
      tile(b,'braid',x,2.776,.544,3.55,.454)
      for(const y of [2.529,3.038])b.block('brass',bronze,x,y,.566,3.574,.051,.072)
    }
  }
}

// Straps and repoussé plates on the moving metal face. Match ironShutter's
// five descending courses. When it changes to a raised portcullis record
// there is no panel left to dress.
function straps(b,o){
  b.origin(1831.5,0,o.y)
  if(!b.near)return
  const rows=Math.min(5,(o.frame&31)+1)
  for(let i=0;i<rows;i++){
    const y=(rows-i)*.5-.244
    for(const t of sides)for(const s of sides){
      b.block('forged',0x393436,s*1.313,y,t*.172,.226,.482,.037)
      b.block('brass',bronze,s*1.313,y,t*.192,.069,.456,.02)
      b.block('brass',gold,s*1.313,y,t*.207,.109,.109,.036,step)
      b.block('forged',0x3a342d,s*.801,y,t*.173,.803,.131,.037)
      b.block('brass',bronze,s*.807,y,t*.193,.796,.028,.016)
      b.block('brass',bronze,s*.46,y,t*.186,.174,.174,.028,step)
    }
  }
}

function audience(b,lights){
  for(const s of sides){
    b.origin(1831.5,0,2550,s>0?0:Math.PI)
    gate(b,lights,false,false)
    if(!b.near||s<0)continue
    // Frame the native lit sconces on the north wall of the court.
    for(const t of sides){
      const x=t*5.5
      b.block('polished',blue,x,1.406,.421,2.422,2.187,.119)
      tile(b,'field',x,1.345,.487,2.138,1.973,0,0,0x778c9f)
      arch(b,x,1.516,.482,.972,.794)
      for(const u of sides)column(b,x+u*1.107,.501,1.529,.136)
      b.block('plaster',sand,x,.213,.467,2.543,.403,.298)
    }
  }
}

// The two stair cheeks face the throne. Follow each existing tread
// individually so the flanking band never bridges a step or its lip.
export function stairFace(b,o){
  const side=o.x===1826?1:-1,h=o.h*.5-.131
  b.block('polished',blue,side*1.493,h*.5,0,.019,h,.989)
  for(const y of [.057,h-.031])b.block('brass',bronze,side*1.504,y,0,.008,.041,.995)
  const d=Math.min(.679,h-.174)
  tile(b,'sun',side*1.509,h-.078-d*.5,0,d,d,0,0,0xc9b8a7,side*half)
  if(h>1)tile(b,'field',side*1.509,(h-.716)*.5,0,.701,h-.956,0,0,0x68798e,side*half)
}

export function tapestryArch(b){
  arch(b,0,1.683,.541,1.079,.489)
}

// Narrow engaged piers carry the perimeter cornice, leaving the upper
// shutters, real wall sconces and freestanding broken columns in place.
function perimeter(b){
  function bays(x,z,yaw,count,span){
    b.origin(x,0,z,yaw)
    const width=count*span
    for(const h of [2.561,2.972,5.292])
      b.block('brass',bronze,0,h,.528,width,.047,.098)
    b.block('wood',ebony,0,5.414,.463,width,.235,.403)
    for(let i=0;i<=count;i++){
      const u=span*(i-count*.5)
      b.block('plaster',sand,u,2.697,.436,.296,5.393,.231)
      b.block('plaster',ivory,u,.304,.489,.511,.602,.344)
      b.block('wood',ebony,u,2.742,.518,.494,.601,.37)
      b.block('brass',bronze,u,2.759,.69,.369,.365,.048,step)
      b.block('polished',blue,u,2.759,.719,.221,.222,.036,step)
      for(const h of [.659,2.446,3.063,5.176])
        b.block('plaster',sand,u,h,.515,.445,.141,.358)
      if(i<count){
        tile(b,'braid',u+span*.5,2.765,.542,span-.466,.38,0,0,0x969397)
        for(const s of sides)
          b.block('wood',ebony,u+span*.5+s*(span*.5-.408),5.032,.523,.941,.19,.246,s*.773)
      }
    }
  }
  bays(1812,2541,half,4,4)
  bays(1851,2541,-half,4,4)
  bays(1820,2532,0,4,3.75)
  bays(1843,2532,0,4,3.75)
  b.origin(1831.5,0,2532)
  for(const s of sides)for(const t of sides)
    b.block('wood',ebony,s*(10+t*1.929),4.702,.314,.155,1.447,.443)
}

// Keep the red border and the dark centre of the native carpet. Inlay
// the border with gilt running leaves and a roundel under the guardian.
function aisle(b){
  for(const s of sides){
    for(const d of [.03,.098,.846,.95]){
      const colour=d===.098||d===.846?bronze:gold
      b.panel('linen',colour,s*(3+d),.016,3,.033,10.872,1,0,-half)
      b.panel('linen',colour,0,.016,-2-d,6+d*2,.033,1,0,-half)
      b.panel('linen',colour,s*(2+d),.016,7+d,2,.033,1,0,-half)
    }
    for(const z of [0,3,6])tile(b,'vine',s*3.48,.017,z,3,.57,half,-half)
    for(const z of [-2,8])tile(b,'sun',s*3.48,.017,z,.716,.716,0,-half)
    tile(b,'vine',s*1.5,.017,-2,3,.57,0,-half)
  }
  for(const [d,y,c] of [[5.053,.012,bronze],[4.921,.014,ink],[4.722,.016,gold]]){
    b.tower('polished',c,0,y-.004,0,d,.008,d)
  }
  rose??=glaze(new T.CircleGeometry(.5,8),'sun')
  b.primitive(rose)('palaceTile',0xd3c1ac,0,.019,0,4.578,4.578,1,0,-half)
  b.shade(0,.001,0,3.814,3.857)
}

// A deep coffer in the double-height guard hall. Its four suspension
// points stay above the broken columns, out of the combat space below.
function hall(b,lights){
  b.origin(1831.5,0,2541.5)
  if(!b.near)return
  aisle(b)
  for(const [d,y,finish,c] of [[8.3,5.312,'wood',ebony],[8.056,5.186,'brass',bronze],
    [7.874,5.117,'polished',blue],[7.196,5.034,'brass',gold],[6.956,4.963,'wood',ebony]]){
    b.tower(finish,c,0,y+.143,0,d,.287,d)
  }
  b.primitive(rose)('palaceTile',0xa4a3a8,0,4.952,0,6.792,6.792,1,0,half)
  for(let i=0;i<8;i++){
    const a=(i+.5)*step
    b.block('wood',ebony,Math.sin(a)*5.02,5.317,Math.cos(a)*5.02,.269,.365,2.826,0,0,a)
    b.block('brass',bronze,Math.sin(a)*5.02,5.123,Math.cos(a)*5.02,.152,.044,2.853,0,0,a)
    b.block('wood',ebony,Math.sin(a)*6.363,5.369,Math.cos(a)*6.363,.454,.361,.335,0,0,a)
    b.tower('brass',bronze,Math.sin(a)*6.363,5.146,Math.cos(a)*6.363,.385,.136,.385)
  }
  for(const t of sides)for(const s of sides){
    const x=t*3.46,z=s*2.338
    b.cylinder('brass',bronze,x,4.562,z,.046,1.826,.046)
    b.tower('wood',ebony,x,5.383,z,.65,.27,.65)
    b.tower('brass',gold,x,5.236,z,.531,.059,.531)
    lantern(b,x,3.459,z,.197,lights)
  }
  b.tower('glass',0xffd076,0,4.868,0,.974,.173,.974)
  b.tower('brass',bronze,0,4.771,0,1.074,.084,1.074)
  b.tower('polished',ink,0,4.722,0,.918,.038,.918)
  b.tower('glass',0xffcc80,0,4.696,0,.778,.029,.778)
  lights.push([...b.point(0,3.924,.608),8.65])
  perimeter(b)
}

function vault(b,lights){
  b.origin(1831.5,0,2538)
  gate(b,lights,false,false)
  for(const s of sides){
    const x=s*3.043
    b.block('plaster',sand,x,1.524,.43,1.754,3.046,.227)
    b.block('polished',ink,x,1.425,.544,1.33,2.106,.139)
    tile(b,'field',x,1.42,.62,1.272,2.047,0,0,0x8593ad)
    b.block('brass',bronze,x,2.802,.788,.143,.112,.471)
    lantern(b,x,2.394,.964,.173,lights)
    inset(b,x,1.091,.645,.63)
    b.block('plaster',ivory,x,.193,.529,1.82,.386,.331)
    for(const h of [.429,2.577,3.082])b.block('brass',bronze,x,h,.572,1.883,.069,.193)
  }
  b.block('plaster',ivory,0,3.116,.438,7.893,.178,.433)
  b.block('brass',bronze,0,3.217,.616,7.949,.063,.163)
}

function treasury(b,lights){
  b.origin(1831.5,0,2532)
  if(!b.near)return
  // The shelf sits at lift three. The surrounding tilework is only on
  // the back wall so its three rings remain visible and individually usable.
  b.block('wood',ebony,0,1.443,.467,6.183,2.124,.133)
  b.block('linen',ink,0,1.719,.541,5.978,1.529,.018)
  for(let i=-2;i<=2;i++)
    b.block('brass',bronze,i,1.383,.554,.017,.842,.011)
  for(const s of sides){
    tile(b,'vine',s*1.5,.653,.543,2.996,.564,0,0,0xa1aaa3)
    for(const h of [.374,.951,2.449])b.block('brass',bronze,s*1.5,h,.553,2.994,.036,.027)
  }
  b.block('plaster',sand,0,.196,.464,6.071,.387,.213)
  for(const s of sides){
    b.origin(1831.5+s*3.5,0,2534.934,-s*half)
    b.block('polished',ink,0,1.422,.429,4.843,2.156,.107)
    for(const t of sides){
      const x=t*1.204
      tile(b,'sun',x,1.159,.491,1.239,1.239,0,0,0xa8abb4)
      arch(b,x,1.579,.486,.921,.738)
      b.block('brass',bronze,x,2.451,.781,.072,.081,.374)
      lantern(b,x,2.223,.801,.111,lights)
    }
    for(const x of [-2.139,0,2.139])column(b,x,.478,1.6,.174)
    b.block('plaster',sand,0,.164,.477,4.919,.316,.262)
  }
  b.origin(1831.5,0,2536)
  b.shade(-1,0,-2.5,3.932,3.839)
  b.tower('wood',ebony,0,2.473,0,2.261,.129,2.261)
  b.tower('brass',bronze,0,2.406,0,2.136,.071,2.136)
  rose??=glaze(new T.CircleGeometry(.5,8),'sun')
  b.primitive(rose)('palaceTile',0x898996,0,2.362,0,2.071,2.071,1,0,half)
  b.tower('glass',0xf1ebc6,0,2.304,0,.668,.122,.668)
  b.tower('brass',bronze,0,2.241,0,.732,.048,.732)
  b.tower('glass',0xffda89,0,2.209,0,.588,.022,.588)
  lights.push([...b.point(0,2.073,.219),5.3])
}

// The broken columns use several frames of shape 544. Cut a jagged
// fracture across the open end of a fluted drum, including the end cap.
let drum
function chippedDrum(){
  const g=new T.CylinderGeometry(.48,.5,1,32)
  const {position:p,uv}=g.attributes
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),a=Math.atan2(x,z)
    const groove=.947+.053*Math.cos(8*a)
    const cut=.314+.082*Math.sin(4*a)+.069*Math.cos(7*a)-.033*Math.sin(11*a)
    p.setXYZ(i,x*groove,p.getY(i)<0?-.5:cut,z*groove)
    uv.setX(i,uv.getX(i)*Math.PI)
  }
  g.computeVertexNormals()
  return g
}

export function brokenColumn(b,o){
  const f=o.frame
  drum??=chippedDrum()
  const shaft=b.primitive(drum)
  if(!o.z)b.shade(0,0,0,2.816,2.778)
  if(f===0||f===1){
    b.tower('masonry',sand,-.228,.154,-.228,1.49,.308,1.49)
    b.tower('brass',bronze,-.228,.319,-.228,1.203,.054,1.203)
    shaft('plaster',ivory,0,.492,0,.593,1.694,.593,1.332,0,-step)
    // The paired upper block is one tile north-west of the bottom one.
    // Place their bearing faces in their common tile at lift two.
    if(f===1)b.tower('plaster',sand,-.5,.65,-.5,.829,.7,.829)
  }else if(f===2||f===4){
    const u=f===2?.5:0,d=f===2?.972:1.568
    shaft('plaster',ivory,u,.368,u,d*.749,.736,d*.749)
    b.tower('plaster',sand,u,.628,u,d*.932,.214,d*.932)
    b.tower('brass',bronze,u,.736,u,d*.969,.062,d*.969)
    b.box('masonry',ivory,u,.858,u,d,.267,d)
  }else if(f===8){
    b.tower('masonry',sand,0,.094,0,1.639,.188,1.639)
    b.tower('plaster',ivory,0,.218,0,1.317,.111,1.317)
    b.tower('brass',bronze,0,.28,0,1.136,.071,1.136)
    shaft('plaster',ivory,0,.627,0,1.076,.745,1.076)
  }else{
    const a=f===7?.312:-.386,x=.682*Math.cos(a),z=-.682*Math.sin(a)
    shaft('plaster',ivory,0,.431,0,.859,1.637,.859,half,0,a)
    b.tower('brass',bronze,x,.438,z,.875,.047,.875,half,0,a)
    if(f===9)b.box('masonry',sand,x,.46,z,.172,.92,.928,0,0,a)
  }
  if(!o.z&&b.near)for(let i=0;i<3;i++){
    const a=f*1.65+i*1.87
    const x=.798*Math.sin(a),z=.798*Math.cos(a)
    b.shade(x,0,z,.562,.521)
    b.rock('plaster',i?sand:ivory,x,.089,z,
      .265,.192,.23,0,.16,a)
  }
}

export function palace(b,objects,lights){
  for(const o of objects){
    if(o.x===1833){
      if(o.shape===876&&o.z===0&&(o.y===2571||o.y===2550))straps(b,o)
      if(o.shape===899&&o.frame===0&&o.z===6&&o.y===2571)portal(b,lights)
      if(o.shape===896&&o.frame===2&&o.z===6&&o.y===2550)audience(b,lights)
      if(o.shape===896&&o.frame===2&&o.z===6&&o.y===2538)vault(b,lights)
    }
    if(o.x===1831){
      if(o.shape===167&&o.frame===1&&o.z===11&&o.y===2543)hall(b,lights)
      if(o.shape===368&&o.frame===12&&o.z===5&&o.y===2533)treasury(b,lights)
    }
  }
}
