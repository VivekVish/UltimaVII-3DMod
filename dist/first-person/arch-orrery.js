// Brion's floor instrument. The nine tiles of 755 share one centre.
// set_orrery has already positioned each 988. In particular, never
// infer angles from story flags or redistribute them around the dial.
import * as T from './lib/three.module.min.js'
import {batchGeometry,construction} from './arch-geometry.js'
import {terrainReader} from './atlas.js'
import {meridianPaving} from './arch-orrery-floor.js'

const X=2892,Z=1420,turn=2*Math.PI,half=Math.PI/2
const gold=0xf4c676,brass=0xb98347,patina=0x77502f,iron=0x303440,blue=0x153452
const orbits=[3.38,4.26,5.22,6.18,7.13,8.09,9.04,9.98]
// The nine sprite frames are lapis, ochre, red, jade, ringed amber,
// violet, pearl, black and the sun. The last is never moved by 0x63.
const stones=[0x365ecb,0xe69935,0xd62930,0x29945a,0xc96323,0x8f399e,0xc9d4e1,0x413c51,0xffdd85]
const sizes=[.56,.344,.294,.397,.468,.531,.409,.274,.835]

function ringMesh(radius,thickness,segments=80){
  return new T.TorusGeometry(radius,thickness,6,segments)
}
let race,thin,halo
const hoop=()=>thin??=ringMesh(1,.013,120)
function floorPlate(b) {
  race??=ringMesh(1,.004,144)
  const ring=b.primitive(race)
  for(const r of orbits)ring('brass',gold,0,.046,0,r,r,r,0,half)
  for(const r of [.94,1.27,1.89,2.63,3.051,10.444])
    b.primitive(hoop())('brass',r<3?gold:brass,0,.059,0,r,r,r,0,half)
  for(let i=0;i<48;i++){
    const a=i*turn/48,dx=Math.sin(a),dz=Math.cos(a)
    b.block('brass',i%4?brass:gold,dx*10.23,.085,dz*10.23,.084,.063,.169,0,0,a)
    if(i%4===0)b.tower('polished',0x3e9691,dx*10.23,.108,dz*10.23,.11,.068,.11)
  }
}

// Use the source anchor as the pivot. The last alignment places two
// distinct globes at the same coordinate. Offset just their stems on
// the common bearing so both remain readable at full conjunction.
function planet(o,objects) {
  const f=o.frame
  const shared=(f===2||f===3)&&objects.some(p=>p.shape===988&&p.frame===5-f&&p.x===o.x&&p.y===o.y&&p.z===o.z)
  return {x:o.x+(shared?(f===2?.354:-.354):0),z:o.y,
    y:f===8?1.439:f===3?.846:f===2?1.296:1.081,r:sizes[f]}
}
function carrier(b,o,lights,objects) {
  const {x,y,z,r}=planet(o,objects),f=o.frame
  const sun=f===8
  const a=Math.atan2(x-X,z-Z),rad=Math.hypot(x-X,z-Z)
  b.origin(x,o.z*.5,z,a)
  if(!sun){
    const h=.096+f*.006
    b.block('brass',brass,0,h,-rad*.5,.094,.052,rad)
    b.block('brass',gold,0,h+.029,-rad*.5,.028,.014,rad-.3)
    b.block('brass',patina,0,h,-rad*.38,.132,.092,.362)
  }
  const foot=sun?1.08:.698
  b.shade(0,.049,0,foot*2,foot*2)
  for(const [c,h,d,t] of [[iron,.119,foot,.149],[gold,.196,.95*foot,.063],[brass,.269,.718*foot,.118],
    [iron,.329,.558*foot,.077],[gold,.376,.531*foot,.045]])
    b.cylinder(c===iron?'iron':'brass',c,0,h,0,d,t,d)
  const height=y-r+.118
  b.cylinder('brass',brass,0,height/2,0,.151,height,.151)
  b.cylinder('brass',gold,0,height-.121,0,.262,.069,.262)
  if(sun){
    lights.push([x,y,z])
    for(let i=0;i<16;i++){
      const a=i*turn/16
      b.foliage('brass',gold,.974*Math.sin(a),y,.974*Math.cos(a),.174,.1,i%2?.339:.541,0,0,a)
    }
    b.primitive(hoop())('brass',gold,0,y,0,1.054,1.054,1.054,0,half)
    for(const [pitch,yaw] of [[0,0],[half,0],[0,half]])
      b.panel('aura',0xffffff,0,y,0,4.38,4.38,1,0,pitch,yaw)
    return
  }
  if(f===4){
    // Its tilted halo has a fixed pole. Keep the wide axis across the
    // alignment so the hoops never graze the next planet at conjunction.
    b.origin(x,o.z*.5,z)
    const band=b.primitive(halo??=ringMesh(1,.067,48))
    band('brass',0xf4a128,0,y,0,.843,.843,.631,0,-.1,.134)
    band('brass',gold,0,y,0,.735,.735,.397,0,-.1,.134)
  }
}

function hub(b) {
  b.shade(0,.056,0,3.695,3.695)
  for(const [h,c,d,t] of [[.153,iron,2.072,.223],[.263,gold,2.143,.079],
    [.362,blue,1.853,.188],[.49,gold,1.917,.083],[.565,patina,1.472,.088],
    [.657,brass,.786,.262],[.714,gold,.839,.132]]){
    b.cylinder(c===blue?'polished':'brass',c,0,h,0,d,t,d)
  }
  for(let i=0;i<32;i++){
    const a=i*turn/32
    b.block('brass',brass,.982*Math.sin(a),.361,.982*Math.cos(a),.107,.151,.152,0,0,a)
  }
  const band=b.primitive(hoop())
  for(const a of [-.37,.52])band('brass',gold,0,1.664,0,1.248,1.248,1.248,a,0,a)
  band('brass',gold,0,1.664,0,1.292,1.292,1.292,0,half)
  b.cylinder('brass',gold,0,2.877,0,.09,.53,.09)
  b.ball('brass',gold,0,3.149,0,.175,.189,.175)
}

function drive(b) {
  b.shade(0,0,0,8,6)
  for(const [y,d,h,c] of [[.182,4.754,.364,iron],[.413,4.61,.104,brass],[.678,4.324,.451,blue]])
    b.box('forged',c,0,y,0,5.718,h,d)
  // Horizontal flywheel over the stone and iron base. Keep the red
  // crank and brass piston on the south face of the original mechanism.
  for(const s of [-1,1]){
    b.box('forged',iron,s*2.338,1.421,.943,.281,1.182,1.282)
    b.cylinder('brass',brass,s*2.338,1.878,1.25,.538,.561,.538,half)
    b.cylinder('iron',iron,s*2.338,1.878,1.25,.408,.641,.408,half)
  }
  b.cylinder('brass',brass,0,1.848,1.25,.426,4.844,.426,half)
  b.cylinder('brass',gold,-.382,1.848,1.25,.875,2.541,.875,half)
  for(const x of [-1.64,-1.457,.7,.89])b.cylinder('brass',patina,x,1.848,1.25,.992,.094,.992,half)
  for(const s of [-1,1]){
    b.block('brass',brass,2.654*s,.889,0,.092,.103,4.267)
    b.block('brass',brass,0,.889,2.074*s,5.395,.103,.092)
    b.block('brass',patina,0,.581,2.154*s,5.395,.103,.041)
    for(let i=-4;i<=4;i++){
      b.cylinder('brass',gold,i*.616,.932,2.074*s,.091,.074,.091)
      b.cylinder('brass',gold,2.654*s,.932,i*.478,.091,.074,.091)
    }
  }
  b.cylinder('forged',iron,0,1.682,-.654,.506,1.861,.506)
  for(const [h,c] of [[1,brass],[1.182,patina],[1.356,gold],[2.394,brass]])
    b.cylinder('brass',c,0,h,-.654,.89,.174,.89)
  for(const s of [-1,1]){
    b.block('brass',patina,s*2.321,1.345,-.256,.15,.15,2.532,0,-.248)
    b.cylinder('brass',brass,s*2.321,1.316,-1.498,.283,.84,.283)
    b.ball('brass',gold,s*2.321,1.729,-1.498,.37,.415,.37)
  }
  b.cylinder('brass',brass,1.645,1.741,1.615,.282,1.348,.282,0,half)
}

// The four native drive frames are 45 degrees apart. Batch the moving
// components separately so a turn of the crank never rebuilds the hall.
function driveMotion(group,o) {
  const assemble=(b,name,x,y,z)=>{
    const mesh=new T.Mesh(batchGeometry(b.finish()[0]),movingMetal)
    mesh.name=name
    mesh.position.set(o.x-2.5+x,y,o.y-2+z)
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
    return mesh
  }
  const b=construction()
  const rim=b.primitive(ringMesh(1,.109,64))
  for(const [r,h,t,c] of [[1.672,-.12,1.77,iron],[1.739,.021,.643,gold],
    [1.605,.012,.669,brass],[1.333,.01,.718,patina]])
    rim('brass',c,0,h,0,r,r,t,0,half)
  for(let i=0;i<48;i++){
    const a=i*turn/48,dx=Math.sin(a),dz=Math.cos(a)
    b.block('brass',patina,dx*1.891,-.13,dz*1.891,.134,.207,.17,0,0,a)
    if(i%6)continue
    b.block('brass',brass,dx*.832,-.074,dz*.832,.16,.157,1.563,0,0,a)
    b.block('brass',gold,dx*.832,.008,dz*.832,.057,.049,1.563,0,0,a)
    b.cylinder('brass',iron,dx*1.726,.098,dz*1.726,.122,.137,.122)
  }
  for(const [c,h,d,t] of [[0x895136,0,.999,.267],[gold,.164,.852,.121],[iron,.259,.653,.08],[brass,.31,.31,.111]])
    b.cylinder('brass',c,0,h,0,d,t,d)
  const wheel=assemble(b,'Orrery flywheel',0,2.787,-.654)
  const c=construction()
  c.block('brass',0xb3b4bc,0,0,0,1.788,.156,.124)
  c.cylinder('brass',gold,0,0,0,.348,.31,.348,0,half)
  for(const k of [-.89,.89])c.ball('brass',0xbc2531,k,0,0,.38,.38,.38)
  const crank=assemble(c,'Orrery crank',1.645,1.741,2.256)
  return t=>{
    const a=(o.frame+t)*Math.PI/4
    wheel.rotation.y=a
    crank.rotation.z=half-a
  }
}

function part(o) {
  if(o.z!==0||o.actor)return false
  const {shape:s,frame:f,x,y}=o
  if(s===765)return x===X&&y===Z
  if(s===766||s===958)return x===X+2&&y===Z+2
  if(s===755)return f<9&&x===2888+7*(f%3)&&y===1416+7*Math.floor(f/3)
  if(s===988)return f<=8&&Math.abs(x-X)<=14&&Math.abs(y-Z)<=14
  return s===685&&x===2908&&y===1422
}

export function orreryProp(b,o,lights,objects) {
  if(!part(o))return false
  if(o.shape===755&&o.frame===4)floorPlate(b)
  if(o.shape===988)carrier(b,o,lights,objects)
  if(o.shape===765)hub(b)
  if(o.shape===685)drive(b)
  return true
}

// A shared engraved dial, independent of which planetary arrangement
// happened to be in the first vision. No titles or puzzle text on it.
function enamel(g) {
  g.translate(1024,1024)
  g.scale(1024/10.51,1024/10.51)
  let seed=6389
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const circle=(r,color,w=0,x=0,y=0)=>{
    g.beginPath();g.arc(x,y,r,0,turn)
    if(w){g.strokeStyle=color;g.lineWidth=w;g.stroke()}
    else {g.fillStyle=color;g.fill()}
  }
  const line=(x,y,r,h,w,color)=>{
    g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(r,h);g.stroke()
  }
  const star=(x,y,r,c)=>{
    g.fillStyle=c;g.beginPath()
    for(let i=0;i<8;i++){
      const a=i*turn/8,rad=i%2?r*.256:r
      g.lineTo(x+Math.sin(a)*rad,y+Math.cos(a)*rad)
    }
    g.fill()
  }
  const gradient=g.createRadialGradient(0,0,.4,0,0,10.51)
  gradient.addColorStop(0,'#335467')
  gradient.addColorStop(.38,'#102b46')
  gradient.addColorStop(.83,'#172942')
  gradient.addColorStop(1,'#163846')
  circle(10.54,gradient)
  for(let i=0;i<38000;i++){
    const a=rand()*turn,r=10.52*Math.sqrt(rand())
    g.fillStyle=i%2?'#b0dfde0f':'#05071b2a'
    const d=rand()*.052
    g.fillRect(r*Math.sin(a),r*Math.cos(a),d,d)
  }
  for(let i=0;i<1370;i++){
    const a=rand()*turn,r=9.94*Math.sqrt(rand())
    const x=Math.sin(a)*r,y=Math.cos(a)*r
    if(i%12)circle(.004+.019*rand(),i%3?'#69a3ae':'#d6c38c',0,x,y)
    else star(x,y,.05+.061*rand(),'#d6bc89')
  }
  for(let i=0;i<24;i++){
    g.rotate(turn/24)
    line(0,1.09,0,10.24,.011,'#aa8d5e')
    if(i%3)continue
    line(.062,2.84,.026,10.24,.013,'#917048')
    line(-.062,2.84,-.026,10.24,.013,'#917048')
  }
  for(const r of orbits){
    circle(r,'#050d18',.194)
    circle(r,'#805329',.116)
    circle(r-.093,'#c9975f',.021)
    circle(r+.093,'#f4cb86',.018)
    circle(r+.064,'#42332b',.024)
  }
  for(const [r,w,c] of [[1.71,.096,'#c69252'],[2.321,.048,'#bc8d53'],[2.812,.312,'#0a141e'],
    [2.955,.041,'#bd914c'],[10.255,.32,'#7c482e'],[10.23,.243,'#eabd6d'],[10.314,.024,'#764428']])circle(r,c,w)
  for(let i=0;i<240;i++){
    g.rotate(turn/240)
    line(0,10.11,0,i%5?10.22:10.33,i%5?.018:.041,'#583425')
    if(!(i%2))line(0,2.72,0,i%10?2.79:2.91,.023,'#ffd17f')
    if(i%10)continue
    const radius=i%30?1.979:2.655
    for(const s of [-1,1]){
      g.fillStyle=s<0?'#8c5f32':'#eabb71'
      g.beginPath();g.moveTo(0,1.018);g.lineTo(.136*s,1.342);g.lineTo(0,radius);g.fill()
    }
    const r=orbits[i/10%8]-.423
    star(0,r,.19,'#d6af73')
    circle(.142,'#d2a465',.016,0,r)
  }
}

function canvasMap(w,h,paint) {
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  paint(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

let dial
function plate() {
  if(!dial){
    const map=canvasMap(2048,2048,enamel)
    dial=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.051,roughness:.45,metalness:.24,
      emissive:0x535e76,emissiveMap:map})
  }
  const disk=new T.Mesh(new T.CircleGeometry(10.507,144),dial)
  disk.name='Orrery • engraved dial'
  disk.position.set(X,.042,Z)
  disk.rotation.x=-half
  disk.receiveShadow=true
  return disk
}

// A blue enamel globe inlaid with the actual continents and islands
// from the installed Britannia map. Keep the sky and globe textures
// shared across scene rebuilds and repeat visits through the crystal.
function globeMap(g,f){
  const read=f===9&&globalThis.Module?.FS?terrainReader(globalThis.Module.FS):null
  const ocean=new Set([2,8,12,19,20,26,30,48,64,65])
  const base=stones[f]??0x164bb7
  const img=g.createImageData(512,256)
  for(let y=0,k=0;y<256;y++)for(let x=0;x<512;x++,k+=4){
    const u=x*turn/512,v=y/256
    const latitude=58*v+1.2*Math.sin(u*2+v*6)+.62*Math.cos(u*6-v*9)
    const band=Math.cos(latitude)+.64*Math.cos(latitude*3+.66*Math.sin(6*u))
    const grain=Math.sin(x*7483+y*427+u*v)
    let c=base,tone=1+.086*band+.035*grain+.17*Math.abs(Math.cos(Math.PI*v))**6
    if(read){
      const tile=read(x*6,y*12)
      if(!ocean.has(tile)){
        c=tile>=49&&tile<64?0xc8b375:tile>=118&&tile<134?0xd8ad5d:0x83a15a
        tone=.96+.055*grain+.06*band
      }
    }
    img.data[k]=(c>>16)*tone;img.data[k+1]=(c>>8&255)*tone;img.data[k+2]=(c&255)*tone;img.data[k+3]=255
  }
  g.putImageData(img,0,0)
  if(f===9){
    g.fillStyle='#efcc796b'
    for(let i=0;i<512;i+=32){
      g.fillRect(i,0,1,256)
      if(i<256)g.fillRect(0,i,512,1)
    }
  }
}

const finishes=new Map()
function globe(f,r) {
  if(!finishes.has(f)){
    const map=canvasMap(512,256,g=>globeMap(g,f))
    const m=new T.MeshStandardMaterial({map,color:map?0xffffff:stones[f]??0x15498c,
      bumpMap:map,bumpScale:.015,metalness:.135,roughness:.258,
      emissive:f===8?0xffc85e:0x555e76,emissiveMap:map,emissiveIntensity:f===8?2.167:1})
    finishes.set(f,m)
  }
  const ball=new T.Mesh(new T.SphereGeometry(r,36,22),finishes.get(f))
  ball.castShadow=ball.receiveShadow=f!==8
  return ball
}

const brasswork=new T.MeshStandardMaterial({color:gold,metalness:.48,roughness:.34})
const movingMetal=new T.MeshStandardMaterial({vertexColors:true,metalness:.45,roughness:.32})
const pearl=new T.MeshStandardMaterial({color:0xe8e6dd,emissive:0x474043,roughness:.51})
function moon(o) {
  const outer=o.shape===766,r=outer?2.64:1.922,h=outer?.576:.681
  const pivot=new T.Group()
  pivot.position.set(X,h,Z)
  pivot.name=outer?'Trammel':'Felucca'
  const bar=new T.Mesh(new T.CylinderGeometry(.035,.041,r,10),brasswork)
  bar.rotation.x=half;bar.position.z=-r/2
  const axle=new T.Mesh(new T.CylinderGeometry(.04,.055,1.533,10),brasswork)
  axle.position.set(0,.762,-r)
  const mount=new T.Mesh(new T.CylinderGeometry(.143,.106,.164,12),brasswork)
  mount.position.set(0,1.311,-r)
  const orb=new T.Mesh(new T.SphereGeometry(outer?.204:.161,24,12),pearl)
  orb.position.set(0,1.549,-r)
  for(const p of [bar,axle,mount,orb]){p.castShadow=true;pivot.add(p)}
  return pivot
}

// Exult's 0x63 moves the planets between readings. Only the animated
// frame sequences advance during a reading. Their first phase comes
// from the current native snapshot, including after an F9 restore.
export function addOrrery(group,objects) {
  const motion=[]
  for(const o of objects){
    if(!part(o))continue
    if(o.shape===685)motion.push(driveMotion(group,o))
    if(o.shape===755&&o.frame===4)group.add(meridianPaving(X,Z,canvasMap),plate())
    if(o.shape===988){
      const {x,y,z,r}=planet(o,objects)
      const stone=globe(o.frame,r)
      stone.name=o.frame===8?'Orrery sun':'Planet '+o.frame
      stone.position.set(x,y,z)
      group.add(stone)
    }
    if(o.shape===765){
      const stone=globe(9,1.006)
      stone.name='Britannia'
      stone.position.set(X,1.661,Z)
      stone.rotation.z=.263
      group.add(stone)
      motion.push(t=>{stone.rotation.y=turn*(o.frame+t)/12})
    }
    if(o.shape===766||o.shape===958){
      const arm=moon(o),outer=o.shape===766
      group.add(arm)
      motion.push(t=>{arm.rotation.y=-(outer?0:1.702)-turn*(o.frame+t)/(outer?30:20)})
    }
  }
  if(!motion.length)return
  const start=performance.now(),tick=group.userData.tickClocks
  group.userData.tickClocks=(hour,minute)=>{
    tick?.(hour,minute)
    const t=(performance.now()-start)/100
    for(const rotate of motion)rotate(t)
  }
  for(const rotate of motion)rotate(0)
}
