// The eight native pillars stand in pairs along the outer step.
// Set the arches on those pairs, well above the gate and the party.
import * as T from './lib/three.module.min.js'

const {PI,sin,cos}=Math,half=PI/2
const gold=0xf9c678,bronze=0xba803d,ink=0x1e2941,blue=0x354768
const silver=0xc3c5bd,ivory=0xe8dac4,turquoise=0x328994
const sides=[-1,1]

// Smooth fluting in one draw, with thin burnished edges set into each flute.
let shaft
function fluted(){
  const pos=[],color=[],tri=[]
  const levels=[[0,.54],[.07,.54],[.11,.51],[.23,.488],[1.3,.459],[2.66,.415],[2.75,.45],[2.81,.45]]
  const dye=new T.Color()
  for(const [j,[y,r]] of levels.entries()){
    for(let i=0;i<=72;i++){
      const a=i*PI/36,groove=(1-cos(a*12))*.5
      const radius=r-.045*groove
      pos.push(radius*sin(a),y,radius*cos(a))
      dye.setHex(i%6===0?ivory:silver).multiplyScalar(1-.44*groove)
      color.push(dye.r,dye.g,dye.b)
      const n=pos.length/3-1
      if(i&&j)tri.push(n-74,n-73,n,n-74,n,n-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setIndex(tri)
  g.computeVertexNormals()
  g.userData.bakedPaint=true
  return g
}

export function shrineColumn(b){
  b.shade(0,0,0,3,3)
  b.beam('stone',ink,0,.097,0,1.97,.195,1.97)
  b.primitive(shaft??=fluted())('polished',0xffffff,0,.724,0,1,1,1)
  for(const [y,h,w,m,c] of [
    [.27,.151,1.76,'plaster',ivory],[.362,.048,1.66,'brass',bronze],
    [.47,.182,1.451,'polished',ink],[.574,.042,1.49,'brass',gold],
    [.674,.159,1.294,'plaster',silver],[.756,.058,1.16,'brass',bronze],
    [2.931,.066,.989,'brass',bronze],[3.037,.155,1.012,'polished',ink],
    [3.123,.024,1.034,'brass',gold],[3.518,.074,1.051,'brass',gold],[3.642,.194,1.139,'polished',blue],
    [3.77,.075,1.25,'brass',bronze],[3.885,.166,1.415,'plaster',ivory],
    [4.01,.088,1.594,'brass',gold],[4.097,.095,1.71,'polished',ink]
  ])b.cylinder(m,c,0,y,0,w,h,w)
  b.beam('plaster',silver,0,4.209,0,1.804,.164,1.804)
  if(!b.near)return
  for(let i=0;i<12;i++){
    const a=i*PI/6,x=sin(a),z=cos(a)
    b.block('brass',bronze,x*.468,2.118,z*.468,.025,2.654,.022,0,-.031,a)
    b.block('brass',gold,x*.568,3.637,z*.568,.121,.121,.035,PI/4,0,a)
    b.block('brass',bronze,x*.725,.468,z*.725,.105,.105,.031,PI/4,0,a)
    if(i%3)continue
    b.block('brass',gold,x*.468,2.277,z*.468,.213,.213,.047,PI/4,0,a)
    b.block('polished',turquoise,x*.499,2.277,z*.499,.151,.151,.031,PI/4,0,a)
  }
}

// Customise only the rails bordering the three-tile gaps in the inner
// landing. The original posts and their collision footprints stay put.
export function shrineRail(b,o){
  const x=o.x-2920,y=o.y-2408
  const edge=u=>u===-5||u===4
  if(o.z!==2)return false
  if(o.shape===420&&o.frame===10&&((edge(y)&&(edge(x)||x===-2||x===1))||
     (edge(x)&&(y===-2||y===1)))){
    b.shade(0,0,0,.79,.79)
    b.block('polished',blue,0,.544,0,.246,1.063,.246)
    for(const y of [.18,.903]){
      b.block('brass',bronze,0,y,0,.297,.072,.297)
      b.block('plaster',ivory,0,y+.073,0,.336,.086,.336)
    }
    b.tower('brass',gold,0,1.043,0,.291,.059,.291)
    b.foliage('polished',turquoise,0,1.105,0,.226,.144,.226)
    return true
  }
  if(o.frame!==6||!(o.shape===378&&edge(y)&&(x===-3||x===3)||
      o.shape===538&&edge(x)&&(y===-3||y===3)))return false
  for(const y of [.33,.82]){
    b.block('polished',ink,0,y,0,2.78,.134,.14)
    b.block('brass',bronze,0,y+.062,0,2.78,.029,.153)
  }
  for(let i=-2;i<=2;i++){
    const x=.528*i
    for(const sign of sides)for(const side of sides){
      b.block('brass',gold,x+side*.112,.575+sign*.102,0,.311,.036,.044,side*sign*.74)
    }
    b.block('polished',blue,x,.575,0,.119,.119,.067,PI/4)
  }
  return true
}

let arch
function arc(){
  const path=new T.Shape()
  path.moveTo(-.5,.03)
  path.lineTo(-.5,.29)
  path.bezierCurveTo(-.389,.89,-.27,1,0,1)
  path.bezierCurveTo(.27,1,.389,.89,.5,.29)
  path.lineTo(.5,.03)
  path.bezierCurveTo(.388,.688,.267,.864,0,.864)
  path.bezierCurveTo(-.267,.864,-.388,.688,-.5,.03)
  const g=new T.ExtrudeGeometry(path,{depth:1,bevelEnabled:false,curveSegments:16})
  return g.translate(0,0,-.5)
}

export function shrineVault(b){
  // Local origin is the centre of the floor, half a tile north-west
  // of the barrier. The existing soffit beams end at world y=4.8805.
  b.origin(2919.5,0,2407.5)
  b.block('polished',ink,0,4.917,0,16.14,.08,16.14)
  const curve=b.primitive(arch??=arc())
  for(let i=0;i<8;i++){
    const a=i*PI/4,span=i%2?4.243:8,r=i%2?7.778:7
    const x=r*sin(a),z=r*cos(a),h=i%2?1.22:1.73
    b.block('polished',blue,x,4.81,z,span,.14,.52,0,0,a)
    curve('brass',bronze,x,4.872-h,z,span,h,.364,0,0,a)
    curve('polished',ink,x,4.964-h,z,span,h*.931,.385,0,0,a)
    b.block('brass',gold,x,4.679,z,.257,.257,.438,PI/4,0,a)
    b.block('polished',turquoise,x,4.679,z,.149,.149,.461,PI/4,0,a)
    const u=sin(a),v=cos(a)
    // The dial centre sits over the prisoner, offset from the vault.
    for(const side of [-1,0,1]){
      const t=a+side*PI/8,dx=x-.5-3.97*sin(t),dz=z-.5-3.97*cos(t)
      b.block('brass',side?gold:bronze,x-dx*.5,side?4.86:4.853,z-dz*.5,side?.032:.054,.027,
        Math.hypot(dx,dz)+.024,0,0,Math.atan2(dx,dz))
    }
    if(b.near)for(let j=1;j<=8;j++){
      const t=a+j*2.399,k=4.42+.172*j,w=j===5?.097:.046
      b.foliage('brass',gold,u*k+.6*sin(t),4.852,v*k+.6*cos(t),w,.035,w)
    }
    // A dark edge and thin gold nosing distinguish each half-lift.
    if(i%2)continue
    b.block('brass',bronze,u*8,4.806,v*8,16.19,.152,.113,0,0,a)
    for(let j=0;j<3;j++){
      const size=8-j*2,y=.5+j*.5
      b.block('polished',blue,u*size,y-.167,v*size,size*2,.309,.029,0,0,a)
      b.block('brass',gold,u*size,y-.043,v*size,size*2,.046,.048,0,0,a)
      b.block('brass',bronze,u*size,y-.287,v*size,size*2,.027,.048,0,0,a)
    }
  }
}
