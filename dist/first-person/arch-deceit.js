// The entrance is cut through natural rock. Build only on the surviving
// pairs of masonry walls in the two eight-tile passages. The live wall
// objects, cobwebs, floor, portal and magical doors keep their own targets.
import * as T from './lib/three.module.min.js'
import {cuts} from './arch-deceit-tiles.js'

const sides=[-1,1],half=Math.PI/2
const basalt=0x4a4547,slate=0x625c57,earth=0x6f5949,ash=0x958878
const aged=0x846449,patina=0x375453,gilt=0xc4975b
const blocks=[0x9a8971,0x9e9586,0x877c6b,0x897b72,0xb7a891,0x73685f]
const lintels=[
  [2711.5,1101,0],[2711.5,1093,0],[2711.5,1085.5,0],
  [2719.5,1079.5,1],[2727.5,1079.5,1],[2735.5,1079.5,1],
  [2743.5,1073,0]
]

const panels=new Map()
function tile(b,key,tint,x,y,z,w,h,roll=0,pitch=0,yaw=0){
  if(!panels.has(key)){
    const [u,v,width,height]=cuts[key],panel=new T.PlaneGeometry(),uv=panel.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,
      (u+1+uv.getX(i)*(width-2))/512,1-(v+1+(1-uv.getY(i))*(height-2))/512)
    panels.set(key,panel)
  }
  b.primitive(panels.get(key))('deceitTile',tint,x,y,z,w,h,1,roll,pitch,yaw)
}

// Divide the paving at the existing ribs. The bands pass beneath the
// threshold stones, and stop short of the moving leaves at the north gate.
function paving(b,length,seed,bend=false){
  const rows=Math.ceil(length/4),d=length/rows
  for(let j=0;j<rows;j++){
    const z=(j-(rows-1)/2)*d,quadrant=(j+seed)%4,turn=quadrant*half
    function flags(tint,x,w,side=0){
      const flip=(quadrant+side)%2
      tile(b,'flags',tint,x,.004,z,flip?d:w,flip?w:d,turn+side*half,-half)
    }
    flags(quadrant<2?0xe8e3d9:0xd6d2c9,0,3.948)
    for(const s of sides){
      flags(0xbabbb4,s*2.987,2.026,s)
      tile(b,'braid',0xece1cd,s*2.067,.007,z,.485,d,quadrant%2*Math.PI,-half)
      if(b.near&&!bend)b.shade(s*4.033,0,z,2.146,d*1.74)
    }
  }
  if(bend){
    tile(b,'seal',0xfff7ec,0,.011,0,4.743,4.743,0,-half)
    for(const s of sides)tile(b,'braid',0xfbf0dc,0,.009,s*2.067,.485,8,half,-half)
  }
}

// A shallow vault follows the spring of the existing ribs. The old
// mountain roof is still visible where its rock breaks through the stone.
const curve=[[0,2.929],[1.342,2.862],[2.816,2.642],[4.117,2.119]]
let vaultEnd
function endStone(){
  // A single face avoids coplanar end-grain where the vault facets meet.
  const left=curve.slice(1).reverse().map(([x,y])=>[-x,y])
  const face=left.concat(curve).map(([x,y])=>[x,y+.124])
  return cut([...face,[4.117,3.931],[-4.117,3.931]],.21,0)
}
function vault(b,length,lip){
  const rows=Math.ceil(length/2),d=length/rows
  const edge=lip*length*.5
  b.block('plaster',basalt,0,2.887,0,.106,.112,length)
  if(lip){
    // Close the cut edge of the vault against the irregular cave roof.
    b.primitive(vaultEnd??=endStone())('masonry',basalt,0,0,edge,1,1,1)
    b.block('forged',patina,0,2.979,edge,.333,.333,.405,half/2)
    b.block('brass',aged,0,2.979,edge,.233,.233,.458,half/2)
    b.block('plaster',basalt,0,2.979,edge,.149,.149,.486,half/2)
  }
  for(const s of sides){
    for(let j=1;j<curve.length;j++){
      const [x,y]=curve[j-1],[end,height]=curve[j]
      const slope=s*Math.atan2(height-y,end-x)
      const width=Math.hypot(end-x,height-y)
      const mx=s*(x+end)/2,my=(y+height)/2
      b.block('masonry',slate,mx,my+.105,0,width+.077,.21,length,slope)
      if(lip){
        b.block('plaster',ash,mx,my+.081,edge,width+.041,.317,.328,slope)
        b.block('brass',aged,mx,my+.056,edge,width,.036,.361,slope)
      }
      if(x===0){
        for(let i=0;i<rows;i++){
          const z=(i-(rows-1)/2)*d
          tile(b,'coffer',(i+s)%3?0xaaabac:0x897f75,mx,my-.015,z,d,width,0,half-slope,half)
          if(i)b.block('plaster',earth,mx,my-.051,z-d*.5,width,.103,.089,slope)
        }
        b.block('plaster',earth,s*end,height-.039,0,.123,.116,length)
        b.block('brass',aged,s*end,height-.102,0,.049,.022,length)
      }
    }
    b.block('plaster',slate,s*4.011,2.162,0,.261,.158,length)
    b.block('brass',aged,s*3.919,2.066,0,.081,.043,length)
    b.block('masonry',slate,s*4.025,.187,0,.19,.374,length)
    b.block('plaster',earth,s*3.991,.384,0,.183,.094,length)
  }
}

// Louvered stone niches and small bronze lamp baskets hang entirely
// within the ledge of each wall. Borrow the normal nearby torch lights.
function lamp(b,lights){
  b.block('plaster',basalt,0,1.227,.428,1.151,1.633,.208)
  tile(b,'recess',0xffecda,0,1.229,.539,1.024,1.487)
  for(const s of sides){
    b.block('plaster',ash,s*.577,1.228,.522,.142,1.56,.147)
    b.block('forged',patina,s*.577,1.225,.602,.064,1.512,.025)
    b.block('plaster',slate,0,1.215+s*.781,.518,1.41,.131,.243)
    b.block('brass',aged,0,1.215+s*.781,.643,1.361,.032,.023)
  }
  b.block('forged',aged,0,1.018,.628,.112,.115,.256)
  b.foliage('forged',patina,0,1.093,.75,.461,.345,.344)
  b.block('brass',gilt,0,1.159,.748,.401,.065,.289)
  b.foliage('flame',0xff9634,0,1.348,.747,.291,.481,.249)
  for(const s of sides){
    b.block('forged',aged,s*.138,1.36,.83,.033,.416,.035,-s*.21)
    b.block('brass',gilt,s*.097,1.35,.873,.025,.395,.028,s*.422)
  }
  b.block('brass',aged,0,1.562,.738,.409,.055,.308)
  b.foliage('forged',aged,0,1.588,.741,.554,.248,.383)
  b.foliage('brass',gilt,0,1.733,.745,.072,.187,.078)
  b.panel('aura',0xffffff,0,1.352,.915,1.04,1.107)
  lights.push(b.point(0,1.402,1.173))
}

// Each entry is the joint between two arches, or between an arch and
// the corner of a passage. The last value, when present, marks which
// end meets a corner. Require both original supports for every bay.
const bays=[
  [2711.5,1102.25,0,2.5],[2711.5,1097,0,8],[2711.5,1089.25,0,7.5],[2711.5,1084.5,0,2,-1],
  [2717.5,1079.5,1,4,1],[2723.5,1079.5,1,8],[2731.5,1079.5,1,8],[2737.5,1079.5,1,4,-1],
  [2743.5,1074.25,0,2.5,1],[2743.5,1071.06,0,3.88]
]
function passage(b,wall,lit,lights){
  for(const [i,[x,y,east,length,lip=0]] of bays.entries()){
    const yaw=east?-half:0
    b.origin(x,0,y,yaw)
    const supports=sides.map(s=>b.point(s*4.5,0,0))
    if(!supports.every(([x,,y])=>wall(Math.round(x),Math.round(y))))continue
    paving(b,length,i)
    // Return the braid across the approach before the untouched moving door.
    if(y===1071.06)for(const s of sides)
      tile(b,'braid',0xece1cd,2*s,.008,.245-length*.5,.485,4,half,-half)
    vault(b,length,lip)
    if(lit&&length>7)for(const [j,[wx,,wy]] of supports.entries()){
      // Recess the basket into the wall, clear of the outside lane.
      const face=yaw-sides[j]*half
      b.origin(wx-.135*Math.sin(face),0,wy-.135*Math.cos(face),face)
      lamp(b,lights)
    }
  }
}

// A square spike drawn out from a blackened shoulder. Each side has
// a shallow hollow and a narrow silver bevel where the scale wore off.
// Share the same die among all four points and all five stars.
let spike
function groundSpike(){
  const pos=[],paint=[],tri=[]
  const section=[]
  for(let i=0;i<4;i++){
    const a=i*half,c=Math.cos(a),s=Math.sin(a)
    for(const [x,z] of [[.427,.073],[.213,.213],[.073,.427]])
      section.push([x*c-z*s,z*c+x*s])
  }
  const levels=[[0,.69,.018],[.23,1,.07],[.56,.68,.22],[.79,.34,.66],[1,0,1]]
  function vertex(index,level,bright){
    const [x,z]=section[index%section.length], [y,r,wear]=levels[level]
    pos.push(x*r,y,z*r)
    const tone=bright*wear
    paint.push(.72*tone,.87*tone,tone)
  }
  for(let i=0;i<section.length;i++){
    const polished=i%3===2
    for(let j=0;j<levels.length-1;j++){
      const at=pos.length/3
      // The honed end reflects a broader strip than the forged root.
      const light=polished?8.8:i%3?.47:j>=2?2.48:1.22
      vertex(i,j,light)
      vertex(i,j+1,light)
      if(j+2===levels.length){
        vertex(i+1,j,light)
        tri.push(at,at+1,at+2)
      }else{
        vertex(i+1,j+1,light)
        vertex(i+1,j,light)
        tri.push(at,at+1,at+2,at,at+2,at+3)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(paint,3))
  geo.setIndex(tri)
  geo.computeVertexNormals()
  geo.userData.bakedPaint=true
  return geo
}

// The five silver glints in shape 756 are scattered over a two-tile
// patch. The three outward points land on the floor, the fourth stays
// inside the low targeting volume. All are relative to the native patch.
export function floorScatter(b,o) {
  const stars=[[.34,-.68],[-.69,-.28],[.04,.05],[.65,.39],[-.34,.68]]
  const turn=((o.x*13+o.y*7)&3)*half
  const tine=b.primitive(spike??=groundSpike())
  for(const [i,[u,v]] of stars.entries()) {
    const x=u*Math.cos(turn)-v*Math.sin(turn),z=v*Math.cos(turn)+u*Math.sin(turn)
    const angle=turn*.31+i*1.64
    b.shade(x,0,z,.611,.565)
    b.rock('forged',0x645552,x,.083,z,.141,.119,.131,.075,0,angle)
    tine('brass',0xffffff,x,.074,z,.147,.222,.147,.101,-.059,angle)
    if(b.near){
      b.tower('forged',0x6b6062,x,.108,z,.122,.036,.122,.052,0,angle)
      b.tower('brass',0xd6b38f,x,.124,z,.124,.009,.124,.052,0,angle)
    }
    for(let j=0;j<3;j++) {
      const yaw=angle+j*Math.PI*2/3
      tine('brass',0xffffff,x,.089,z,.102,.279,.133,-half-.31,0,yaw)
      if(b.near)b.shade(x+.204*Math.cos(yaw),0,z-.204*Math.sin(yaw),.15,.15)
    }
  }
}

// Both the west switch passage and the southern return to the metal
// gates have walkable IREG sections. Frame 8 has no visible stonework.
const archways=[[2703,919],[2707,919],[2751,983],[2755,983]]
// The passage north of the sisters' camp crosses two horizontal
// illusions. The invisible backing between them is offset one tile.
const westPassage=o=>o.frame===1&&(o.x===2615||o.x===2619)&&(o.y===972||o.y===975)||
  o.frame===8&&(o.x===2614||o.x===2618)&&o.y===973
export function falseWall(o) {
  if(o.solid||o.z!==0)return false
  if(o.shape===152){
    if(westPassage(o))return true
    // Also reveal the installed sections in the Isle of Fire trials.
    if(o.frame===1)return o.y===1647&&[2165,2169,2173,2213,2217,2221].includes(o.x)||
      o.y===1616&&o.x===2121||o.y===1471&&[2261,2265,2269,2357,2361,2365].includes(o.x)
    if(o.frame===8)return o.x===2121&&o.y===1617||o.x===2351&&o.y===1440||
      o.x===2319&&o.y===1616||o.x===2255&&o.y===1632
    return o.frame===2&&o.x===2105&&o.y===1667
  }
  if(o.shape!==151)return false
  if(o.frame===1)return archways.some(([x,y])=>o.x===x&&(o.y===y||o.y===y+4))
  return o.frame===8&&(o.x===2704&&(o.y===919||o.y===923)||
    o.x===2752&&(o.y===982||o.y===984||o.y===988))
}

// Match the surrounding stone in Deceit and the Isle of Fire trials. The
// illusion breaks up near the viewer and disappears at the crossing.
let veil
export function illusionWall(o,stone) {
  if(!veil) {
    const time={value:0}
    veil=stone.clone()
    veil.vertexColors=false
    veil.transparent=true
    veil.depthWrite=false
    veil.side=T.DoubleSide
    veil.forceSinglePass=true
    veil.onBeforeRender=()=>{
      time.value=performance.now()*.001
      if(!veil.map&&stone.map) {
        veil.map=stone.map
        veil.normalMap=stone.normalMap
        veil.aoMap=stone.aoMap
        veil.roughnessMap=stone.roughnessMap
        veil.needsUpdate=true
      }
      veil.color.setHex(0xb8aa94).multiply(stone.color)
    }
    veil.onBeforeCompile=shader=>{
      shader.uniforms.mirageTime=time
      const varyings='varying vec3 illusionPos; varying vec2 illusionAxis;\n'
      shader.vertexShader=varyings+shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nillusionPos=(modelMatrix*vec4(position,1.)).xyz; illusionAxis=abs(modelMatrix[2].xz);')
      shader.fragmentShader='uniform float mirageTime;\n'+varyings+shader.fragmentShader.replace(
        '#include <opaque_fragment>',`
          vec2 q=vec2(dot(illusionPos.xz,illusionAxis.yx),illusionPos.y);
          float d=distance(illusionPos,cameraPosition);
          // Reveal the Truth passages only on close inspection. A distant
          // false wall should match its neighbours down to the mortar.
          d*=1.+illusionAxis.y;
          float mineral=clamp(diffuseColor.r*3.2,0.,1.);
          float wave=sin(q.x*2.7+mirageTime*.43)+.4*sin(q.y*6.7+q.x*2.8-mirageTime);
          #ifdef USE_MAP
            vec2 mist=texture2D(map,q*.16+mirageTime*vec2(.013,.034)).rg;
            wave+=4.3*mist.r+1.9*mist.g;
          #endif
          float ripple=sin(q.y*3.7+wave+.4*sin(q.x*7.4)+mirageTime*.72);
          float shore=smoothstep(1.1,5.3,d+.56*ripple);
          float glint=pow(max(ripple,.0),12.)*(.26+1.26*mineral);
          float strength=.1+.51*shore+(.36+.03*illusionAxis.y)*smoothstep(3.,6.,d);
          float plane=abs(dot(cameraPosition.xz-illusionPos.xz,illusionAxis));
          diffuseColor.a=strength*smoothstep(.03,.73,plane);
          outgoingLight+=vec3(.074,.28,.62)*(.29+1.18*glint)*(1.-(.93+.07*illusionAxis.y)*shore);
          #include <opaque_fragment>`)
    }
  }
  const horizontal=o.shape===152
  const width=horizontal?o.w:o.d,height=horizontal?2.5:2.82
  const geometry=new T.PlaneGeometry(width,height)
  const uv=geometry.attributes.uv
  const left=horizontal?o.x-width+.5:o.y-919
  for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)*width+left)*.3,uv.getY(i)*.75)
  const part=new T.Mesh(geometry,veil)
  part.name=!horizontal||westPassage(o)?'Deceit illusion':o.x>=2208?'Courage illusion':'Truth illusion'
  part.rotation.y=horizontal?0:-half
  part.position.set(o.x-(o.w-1)*.5,height*.5,o.y-(o.d-1)*.5)
  return part
}

// Segmented, shallow stone ribs. Reuse the same cut stones along the
// passage. A recessed backing sits in the mortar joints behind them.
let courses
function cut(points,d,bevel){
  const section=new T.Shape(points.map(p=>new T.Vector2(...p)))
  return new T.ExtrudeGeometry(section,{depth:d,bevelEnabled:!!bevel,bevelSegments:1,
    bevelThickness:bevel,bevelSize:bevel}).translate(0,0,-d*.5)
}
function archStones(){
  const spring=x=>2.657-.514*x*x-.134*x**6
  const stones=[],back=[]
  for(let j=-8;j<=8;j++){
    const l=(j-.5)/8.5,r=(j+.5)/8.5
    const L=4*l+.023,R=4*r-.023
    const height=j===0?.51:.362
    const drop=j===0?.078:.013*Math.cos(j*5.77)
    back.push([4*l,spring(l)+.083])
    if(j===8)back.push([4*r,spring(r)+.083])
    stones.push(cut([[L,spring(l)-drop],[R,spring(r)-drop],
      [R*1.045,spring(r)+height],[L*1.045,spring(l)+height]],j===0?.847:.697+.034*Math.cos(j*7),.018))
  }
  back.push([4,3.616],[-4,3.616])
  return {stones,spandrel:cut(back,.548,0)}
}

function pier(b,s,seed) {
  const x=s*4.319
  b.shade(s*4,0,0,1.664,2.144)
  b.box('masonry',ash,x,1.067,0,.699,2.134,.968)
  b.box('plaster',slate,x,.143,0,.813,.286,1.267)
  b.box('plaster',ash,x,.338,0,.771,.127,1.135)
  b.box('plaster',ash,x,1.912,0,.826,.234,1.219)
  b.block('plaster',slate,x,2.074,0,.921,.123,1.312)
  b.block('masonry',slate,x,2.821,0,.716,1.458,.958)
  if(!b.near)return
  b.block('forged',patina,x,1.792,0,.762,.128,1.08)
  b.block('brass',aged,x,1.826,0,.783,.022,1.097)
  for(const t of sides){
    const z=t*.386
    b.box('plaster',blocks[(seed+(t===s?2:3))%6],s*3.987,1.071,z,.164,1.317,.187)
    b.block('brass',aged,s*3.912,1.075,z,.029,1.228,.043)
    b.block('brass',aged,s*3.887,1.969,t*.339,.033,.074,.074,0,half/2)
    // Shallow worn reliefs facing down the run.
    b.block('plaster',basalt,s*4.016,1.394,t*.489,.121,.121,.057,half/2)
    b.block('brass',aged,s*4.016,1.394,t*.522,.081,.081,.019,half/2)
  }
  for(const y of [.51,1.664])b.block('plaster',earth,s*3.952,y,0,.061,.059,.581)
  b.block('plaster',basalt,s*3.963,1.079,0,.054,1.043,.52)
  b.block('forged',patina,s*3.928,1.079,0,.028,.309,.309,0,half/2)
  b.block('brass',aged,s*3.909,1.079,0,.023,.212,.212,0,half/2)
  b.block('plaster',basalt,s*3.896,1.079,0,.023,.141,.141,0,half/2)
}

function arch(b,seed) {
  const {stones,spandrel}=courses??=archStones()
  b.primitive(spandrel)('masonry',slate,0,0,0,1,1,1)
  for(let i=0;i<stones.length;i++)
    b.primitive(stones[i])('plaster',i===8?0xc3ad8f:blocks[(i+seed)%6],0,0,0,1,1,1)
  for(const s of sides){
    pier(b,s,seed)
    b.block('forged',patina,0,2.764,s*.449,.251,.251,.027,half/2)
    b.block('brass',gilt,0,2.764,s*.472,.172,.172,.021,half/2)
    b.block('plaster',basalt,0,2.764,s*.491,.104,.104,.019,half/2)
    if(!b.near)continue
    for(let j=0;j<3;j++){
      const x=s*(3.81-j*.267)
      b.block('plaster',j===1?basalt:slate,x,.009,0,.247,.018,1.003)
    }
  }
  if(!b.near)return
  // The floor stones are a narrow inlay, well below stair height.
  for(let i=0;i<10;i++){
    const x=(i-4.5)*.66,y=.012+.002*Math.sin(i+seed)
    b.block('masonry',i%3?slate:ash,x,y*.5,0,.657,y,.676)
    for(const t of sides)b.block('plaster',earth,x,.006,t*.37,.655,.012,.038)
  }
}

// A worn relief cut into the wall at each bend. The wedges and sloping
// ribs read as a single piece of masonry, including from the side.
const rim=new T.TorusGeometry(.465,.035,6,32)
function medallion(b) {
  b.box('masonry',slate,0,1.312,.422,3.941,2.027,.205)
  b.block('plaster',basalt,0,1.309,.536,3.568,1.696,.061)
  b.cylinder('plaster',slate,0,1.318,.556,1.589,.089,1.589,0,half)
  b.primitive(rim)('plaster',ash,0,1.318,.601,1.571,1.571,1.136)
  b.primitive(rim)('forged',patina,0,1.318,.614,1.382,1.382,.963)
  b.triangle('plaster',ash,0,.959,.615,1.129,.969)
  b.triangle('forged',patina,0,1.027,.623,.89,.766)
  b.triangle('plaster',slate,0,1.376,.631,.431,.348,Math.PI)
  b.block('plaster',ash,0,1.604,.642,.036,.479,.039)
  for(const s of sides){
    b.box('plaster',ash,0,1.309+s*.942,.539,4.056,.132,.236)
    b.block('plaster',ash,s*1.828,1.318,.551,.119,1.772,.141)
    b.block('plaster',ash,s*.23,1.174,.642,.583,.039,.037,-s*.663)
    for(let j=0;j<6;j++){
      const y=1.761-j*.168,length=1.074-.079*j,x=s*(.696+.5*length)
      b.box('plaster',blocks[(j+(s>0?2:0))%6],x,y,.57,length,.126,.121,s*.336)
      if(b.near)b.block('forged',patina,x,y,.634,length*.955,.024,.015,s*.336)
    }
  }
  if(b.near)for(let i=0;i<24;i++){
    const a=Math.PI*i/12
    b.block('plaster',i%3?earth:ash,.688*Math.sin(a),1.318+.688*Math.cos(a),.643,
      .041,i%3?.047:.072,.026,-a)
  }
}

// Block the sliver of sky between the two-and-a-half unit masonry and
// the irregular rock vault. Do not cap passages, doorways or cave mouths.
function header(b,wall) {
  const {x,y,w,d}=wall
  const width=Math.max(w,d)
  b.origin(x-(w-1)/2,0,y-(d-1)/2,d>w?-half:0)
  b.block('masonry',slate,0,3.23,0,width,1.54,.758)
  b.block('plaster',basalt,0,2.571,0,width,.131,.919)
  if(width<2)return
  b.block('forged',patina,0,2.235,0,width,.169,.841)
  b.block('plaster',ash,0,2.14,0,width,.037,.864)
  if(!b.near)return
  for(let i=0;i<width;i++){
    b.block('brass',aged,i+.5-width/2,2.236,0,.09,.09,.853,half/2)
    b.block('plaster',slate,i+.5-width/2,2.644,0,.916,.095,.885)
  }
}

// Repeat the entrance relief on the room-facing masonry of the Tetrahedron
// hall. The jambs on either side of its paired doors remain unobstructed.
export function generatorWall(b,o,lights) {
  const {x,y,z,h,w,d,shape}=o
  if(z!==0||h!==5||x<2721||x>2766||y<849||y>894)return
  if(x!==2721&&x!==2766&&y!==849&&y!==894)return
  if(![253,273,308,344,348,362,425].includes(shape))return
  header(b,o)
  const vertical=d>w
  if(Math.max(w,d)!==4)return
  const front=vertical?(x===2721?half:-half):(y===849?0:Math.PI)
  b.origin(x-(w-1)*.5,0,y-(d-1)*.5,front)
  if((vertical?y-855:x-2727)%12===0) {
    medallion(b)
    b.triangle('flame',0x417fb3,0,1.355,.653,.252,.197,Math.PI)
    for(const s of sides)b.block('flame',0x294c7b,s*.23,1.174,.668,.556,.019,.008,-s*.663)
    lights.push([...b.point(0,1.446,1.137),3.13])
  } else {
    b.block('masonry',slate,0,1.256,.393,.691,2.512,.24)
    for(const y of [.257,2.071])b.box('plaster',ash,0,y,.448,.828,.19,.27)
    for(const s of sides)b.block('forged',patina,s*.238,1.173,.511,.046,1.665,.044)
    b.block('brass',aged,0,1.199,.53,.226,.226,.051,half/2)
    b.block('plaster',basalt,0,1.199,.558,.153,.153,.035,half/2)
  }
}

export function deceitHall(b,mounts,objects=[],lights=[]) {
  const at=(x,y)=>mounts.get(y*4096+x)
  for(const [x,y] of archways) {
    if(!at(x,y-4)?.solid||!at(x,y+5)?.solid||!at(x,y)||!at(x,y+4))continue
    if(!falseWall(at(x,y))||!falseWall(at(x,y+4)))continue
    b.origin(x,0,y+.5,-half)
    arch(b,x%6)
  }
  if(!at(2707,1093)&&!at(2715,1075)&&!at(2748,1079))return
  const walls=new Set()
  function include(x,y){
    const o=at(x,y)
    if(o&&o.z===0&&o.h===5&&[253,273,308,344,348,362,425].includes(o.shape)){
      walls.add(o)
      return o
    }
  }
  for(let y=1075;y<=1103;y++){
    include(2707,y)
    if(y>=1084)include(2716,y)
  }
  for(let x=2707;x<=2748;x++){
    if(x<=2739)include(x,1075)
    if(x>=2716)include(x,1084)
  }
  for(let y=1069;y<=1084;y++){
    include(2748,y)
    if(y<=1075)include(2739,y)
  }
  for(const o of walls)header(b,o)
  // The cavern pass consumes the mountain tiles before architecture is
  // built. Use the light record at the mouth or either gate leaf to
  // identify the active hall, including streamed views from the far end.
  const lit=objects.some(o=>o.z===0&&(o.shape===198&&o.x===2713&&o.y===1102||
    o.y===1068&&(o.shape===432&&o.x===2743||o.shape===270&&o.x===2747)))
  passage(b,(x,y)=>walls.has(at(x,y)),lit,lights)
  for(const [i,[x,y,east]] of lintels.entries()){
    const left=at(Math.round(x-(east?0:4.5)),Math.round(y-(east?4.5:0)))
    const right=at(Math.round(x+(east?0:4.5)),Math.round(y+(east?4.5:0)))
    if(!walls.has(left)||!walls.has(right))continue
    b.origin(x,0,y,east?-half:0)
    arch(b,i)
  }
  if(walls.has(at(2711,1075))&&walls.has(at(2712,1075))&&at(2711,1075).shape===253&&at(2712,1075).shape===253){
    corner(2711.5,1079.5,0)
  }
  if(walls.has(at(2748,1079))&&walls.has(at(2748,1080))&&at(2748,1079).shape===348&&at(2748,1080).shape===348){
    corner(2743.5,1079.5,-half)
  }
  function corner(x,y,yaw){
    b.origin(x,0,y,yaw)
    paving(b,8,0,true)
    b.origin(...b.point(0,0,-4.5),yaw)
    medallion(b)
    b.block('masonry',slate,0,.158,.504,4.341,.316,.37)
    b.block('plaster',ash,0,.278,.604,4.447,.074,.267)
    b.shade(0,0,.54,6.16,1.882)
    for(const s of sides){
      b.block('plaster',slate,s*2.085,1.306,.49,.315,2.118,.235)
      b.block('forged',patina,s*2.077,1.306,.63,.202,1.688,.102)
      b.block('brass',aged,s*2.077,1.306,.687,.046,1.647,.024)
      b.block('plaster',ash,s*2.084,2.186,.544,.474,.213,.368)
      b.block('plaster',ash,s*2.084,.434,.544,.437,.274,.362)
    }
    if(lit){
      b.foliage('flame',0x4673a7,0,1.35,.67,.11,.129,.068)
      for(const s of sides)b.block('flame',0x2e5775,s*.194,1.201,.664,.401,.018,.009,-s*.663)
      lights.push([...b.point(0,1.421,1.466),3.84])
    }
  }
}
