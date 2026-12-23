import { BufferGeometry, Float32BufferAttribute, Vector3, CatmullRomCurve3, Color } from './lib/three.module.min.js'
import { lifeTree, lifeBase } from './castambre.js'

// Shape 342 is a fixed map tile. Shape 932 is a separate, script-controlled
// object one tile west, four lifts up. Model both in the stone's local space
// so the roots follow the same ridges in both states of the tree.
const tau = Math.PI*2
const satellites = [[2418,1558,10],[2420,1565,11],[2424,1553,10],[2429,1565,10],[2431,1558,11]]
const cache = new Map()
function randomStream(seed) {
  return () => ((seed = Math.imul(seed,1664525)+1013904223 | 0) >>> 0)/4294967296
}

// Build connected strips. Each finished surface goes through the usual
// architecture batch, including in the map worker.
class Surface {
  xyz = []
  paint = []
  index = []
  point(p,c,k=1) {
    this.xyz.push(p.x,p.y,p.z)
    this.paint.push(c.r*k,c.g*k,c.b*k)
  }
  join(width) {
    const start = this.xyz.length/3-width*2
    for(let i=0;i<width-1;i++){
      const a=start+i,b=a+1
      this.index.push(a,b,a+width, b,b+width,a+width)
    }
  }
  finish(uv) {
    const g = new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
    if(uv){
      g.userData.paintedUV=true
      g.setAttribute('uv',new Float32BufferAttribute(uv,2))
    }
    g.userData.bakedPaint=true
    g.setAttribute('color',new Float32BufferAttribute(this.paint,3))
    g.setIndex(this.index)
    g.computeVertexNormals()
    return g
  }
}

// Profile from the crown to below the soil. The five satellite stones
// have the same pale mineral bands, but different fractures and silhouettes.
const profile = [0,.24,.51,.66,.76,.81,.88,.89,.94,.95,.93,.98,.94,.96,.9,.79]
function stone(near,seed) {
  const n = near ? seed?28:56 : 16
  const shell=new Surface(),uv=[],rows=[]
  const phase=seed*1.87,lanes=profile.length-1
  const marble=new Color(seed?0xe0daca:0xf2ebe1),patina=new Color(0x7d7651),pigment=new Color()
  for(let i=0;i<=lanes;i++){
    const row=[]
    for(let j=0;j<=n;j++){
      const a=(j%n)*tau/n,u=a+phase
      const rib=.029*Math.sin(5*u)+.024*Math.cos(u*9-i*.52)+.018*Math.sin(u*15+i*2.4)
      const c=Math.cos(a),s=Math.sin(a)
      const r=profile[i]*(1+rib)/(Math.abs(c)**3+Math.abs(s)**3)**(1/3)
      const y=1.997-Math.max(0,i-2)*.163-.027*r+
        r*(.058*Math.sin(4*u)+.046*Math.cos(u*7+i*1.1)+.088*Math.sin(u-i*.23))
      const p=new Vector3(1.48*r*c-.065*Math.sin(i*.58),y,.99*r*s)
      if(seed){
        // The low boulders lean in different directions, with the near
        // shoulder of the white outcrop sheared back into the ground.
        const tilt=Math.cos(u*2)+.65*Math.sin(3*u)
        p.y*=.5-r*(.092-.072*tilt)
        p.x+=.24*p.y*Math.sin(phase)-.13*r*Math.cos(a)*Math.abs(tilt)
        p.z+=.11*p.y*Math.cos(phase)-.09*r*Math.sin(a)*Math.abs(tilt)
      }
      row.push(p)
      const moss=Math.min(1,Math.max(0,(i-10)*.18+rib*5))
      shell.point(p,pigment.copy(marble).lerp(patina,moss),.94+.09*Math.cos(6*u+i*.7))
      uv.push(3*j/n+.12*Math.sin(i*.43),1.25-i*.087+.19*Math.sin(a+phase)+.051*Math.cos(a*3))
    }
    rows.push(row)
    if(i)shell.join(n+1)
  }
  const rock=shell.finish(uv)
  if(seed)return {rock}
  // Sample the actual triangular faces, including their diagonal. Both
  // the capillaries and the tips of the roots must stay on the stone.
  function skin(a,t,raise=0) {
    const s=((a/tau%1)+1)%1*n,j=Math.floor(s),x=s-j,i=Math.floor(t),y=t-i
    const lo=rows[i],hi=rows[i+1],back=x+y>1
    const p=back?hi[j+1]:lo[j],u=lo[j+1],v=hi[j]
    const normal=u.clone().sub(p).cross(v.clone().sub(p)).normalize()
    if(back)normal.negate()
    return p.clone().multiplyScalar(Math.abs(1-x-y)).addScaledVector(u,back?1-y:x)
      .addScaledVector(v,back?1-x:y).addScaledVector(normal,raise)
  }
  return {rock,skin,veins:fissures(near,skin)}
}

function fissures(near,skin) {
  const surface=new Surface(),rng=randomStream(342)
  const pigments=[0x45212b,0x681327,0xd0192d,0x901124,0x4b252c].map(c=>new Color(c))
  function split(angle,level,end,width,drift,branch) {
    const steps=Math.ceil((end-level)*5)
    const forks=[]
    let lean=0,started=false
    for(let i=0;i<=steps;i++){
      const f=i/steps,t=level+(end-level)*f
      if(i%3===0)lean=(rng()-.5)*.18
      if(i)angle+=(drift+lean+(rng()-.5)*.12)*(end-level)/steps
      const w=width*(.77+rng()*.53)*Math.min(1,(1-f)*3)
      if(branch&&(i===Math.floor(steps*.31)||i===Math.floor(steps*.58))){
        forks.push([angle,t,Math.min(t+3.8+rng()*2,14.4),width*.54,i<steps*.5?.14:-.15])
      }
      const shade=.72+.48*rng()
      if(!near&&i%2&&i<steps)continue
      for(let j=0;j<5;j++){
        const p=skin(angle+w*(j-2)*.5,t,(near?.008:.014)+(.002*(2-Math.abs(j-2))))
        surface.point(p,pigments[j],shade)
      }
      if(started)surface.join(5)
      started=true
    }
    for(const fork of forks)split(...fork,false)
  }
  for(let i=0;i<8;i++)split(.48+i*tau/8,1.06,13.6+rng()*.7,.036+rng()*.018,.043*Math.sin(i*4),true)
  return surface.finish()
}

// Twisted leaders, in [x,height,z,radius]. The smaller sprays grow off
// these same joints after the change of frame, even where leaves are lost.
const leaders=[
  [[-.29,1.79,.08,.54],[-.35,2.09,.06,.41],[-.19,2.43,.09,.332],[-.26,2.79,.09,.303],
    [-.51,3.11,.08,.279],[-.44,3.43,.01,.249],[-.17,3.72,-.04,.19],[-.22,4.04,.05,.139],
    [-.58,4.35,.11,.099],[-.63,4.63,.15,.064],[-1.02,4.87,.16,.033],[-1.04,5.13,.08,.009]],
  [[-.48,3.15,.09,.204],[-.85,3.39,.11,.176],[-1.24,3.36,.19,.137],[-1.64,3.52,.27,.103],
    [-1.84,3.79,.39,.084],[-2.18,3.91,.42,.056],[-2.41,3.92,.36,.034],[-2.69,4.13,.25,.008]],
  [[-.34,3.57,-.03,.182],[.03,3.66,-.14,.157],[.56,3.57,-.19,.138],[.91,3.85,-.11,.108],
    [1.22,4.03,-.13,.081],[1.54,4.03,-.18,.059],[1.91,4.23,-.29,.038],[2.26,4.24,-.22,.009]],
  [[-.27,2.82,.13,.175],[.03,3.09,.32,.14],[.27,3.17,.64,.102],[.53,3.39,.76,.082],
    [.91,3.46,.91,.065],[1.19,3.7,1.08,.038],[1.47,3.69,1.23,.009]],
  [[-.4,3.28,-.12,.16],[-.7,3.5,-.45,.104],[-.92,3.68,-.86,.082],[-1.26,3.73,-1.22,.055],
    [-1.42,3.99,-1.49,.034],[-1.71,4.1,-1.55,.01]],
  [[-.21,3.96,.05,.128],[-.01,4.25,.09,.106],[.34,4.36,.17,.083],[.57,4.64,.17,.061],
    [.59,4.88,.27,.033],[.86,5.11,.38,.009]],
  [[-.51,3.07,.13,.121],[-.79,3.13,.44,.094],[-1,3.39,.72,.061],[-1.45,3.43,.84,.041],
    [-1.66,3.25,1.11,.025],[-1.99,3.23,1.32,.01]],
  [[.53,3.57,-.2,.121],[.72,3.79,-.59,.085],[.68,4.05,-.98,.057],[.89,4.26,-1.29,.032],[1.25,4.31,-1.48,.009]],
  [[-.23,3.78,-.05,.113],[-.45,4.04,-.41,.088],[-.68,4.43,-.55,.062],[-.61,4.58,-.94,.041],
    [-.39,4.81,-1.22,.03],[-.52,5.01,-1.42,.007]],
  [[-1.63,3.53,.27,.09],[-1.77,3.68,-.09,.062],[-1.72,3.96,-.36,.043],[-2.01,4.24,-.54,.028],[-2.16,4.48,-.51,.008]],
  [[-.52,4.33,.15,.082],[-.71,4.5,.52,.059],[-.64,4.71,.84,.037],[-.87,4.79,1.23,.026],[-1.15,4.96,1.36,.009]],
  [[1.24,4.03,-.14,.073],[1.4,4.28,-.08,.064],[1.35,4.59,.12,.042],[1.55,4.73,.26,.027],[1.92,4.86,.39,.008]],
  [[.49,3.36,.74,.074],[.55,3.6,1.01,.052],[.39,3.74,1.31,.034],[.55,3.94,1.6,.009]]
]

// Base, tip and width of individual blades in the woodland leaf atlas.
const leaves=[[548,177,443,129,77],[556,230,655,137,76],[555,282,457,238,70],[564,334,676,288,72]]
function tree(near,spent,skin) {
  const wood=new Surface(),foliage=new Surface(),woodUV=[],leafUV=[]
  const rng=randomStream(932),buds=randomStream(1504),shoots=randomStream(342)
  const bark=spent?new Color(.54,.52,.51):new Color(.91,.61,.38)
  const palette=spent?[new Color(4,1.24,.23),new Color(4.4,1.68,.43)]:
    [new Color(.76,.7,.49),new Color(.98,.94,.74),new Color(1.55,1.24,.76),new Color(1.31,1.14,.66)]
  function limb(path,sides) {
    const line=new CatmullRomCurve3(path.map(([x,y,z])=>new Vector3(x,y,z)))
    const steps=(path.length-1)*(near&&sides>=8?3:1)
    const {normals,binormals}=line.computeFrenetFrames(steps)
    const ridges=Array.from({length:sides},(_,j)=> (j%2?.62:-.47)+(rng()-.5)*.79)
    const wrap=Math.max(.12,Math.round(path[0][3]*4)),phase=rng()
    let last,distance=phase
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=line.getPoint(t),u=t*(path.length-1),j=Math.min(path.length-2,Math.floor(u))
      const radius=path[j][3]+(path[j+1][3]-path[j][3])*(u-j)
      if(last)distance+=last.distanceTo(p)
      last=p
      for(let k=0;k<=sides;k++){
        const a=tau*k/sides+t*.85+.11*Math.sin(9*t)
        const grain=ridges[k%sides]+.35*Math.sin(5*a-i*.35)
        const r=radius*(1+.13*grain+.037*Math.sin(4*a+i))
        const v=p.clone().addScaledVector(normals[i],r*Math.cos(a)).addScaledVector(binormals[i],r*Math.sin(a))
        wood.point(v,bark,(1+.4*grain)*(.89+.25*rng()))
        woodUV.push(phase+k/sides*wrap,distance*.77)
      }
      if(i)wood.join(sides+1)
    }
  }

  // Flared roots run out from under the trunk, following the changing
  // angle of the shoulder before disappearing into the marble.
  for(let j=0;j<9;j++){
    const a=tau*j/9+.12,reach=[6,8,5,8,5,6,7,4,8][j]
    const track=t=>skin(a+.14*Math.sin(t*.73+j),t,t===reach?-.023:.009)
    const path=[[-.28,2.63,.08,.201],[-.34+.27*Math.cos(a),2.23,.07+.26*Math.sin(a),.174]]
    for(let t=1;t<=reach;t++)path.push([...track(t).toArray(),.155*((reach-t)/reach)+.009])
    limb(path,near?12:6)
    if(near)limb([[...track(2).toArray(),.077],[...skin(a+.22,3,.021).toArray(),.051],
      [...skin(a+.36,4,.011).toArray(),.027],[...skin(a+.39,5.5,-.016).toArray(),.005]],7)
  }

  function leaf(p,a,size,tint) {
    const [x,y,tx,ty,w]=leaves[Math.floor(buds()*leaves.length)],dx=tx-x,dy=ty-y
    const width=w*.5/Math.hypot(dx,dy)
    const f=new Vector3(Math.cos(a),buds()-.5,Math.sin(a)).normalize().multiplyScalar(size)
    const s=new Vector3(-Math.sin(a),buds()*.92-.46,Math.cos(a)).multiplyScalar(size*.303)
    const profile=near?[.08,.89,1,.09]:[.18,1,.18]
    for(let i=0;i<profile.length;i++){
      const t=i/(profile.length-1),mid=p.clone().addScaledVector(f,t)
      mid.y+=size*(.13*Math.sin(t*Math.PI)-.27*t*t)
      for(const edge of [-profile[i],profile[i]]){
        foliage.point(mid.clone().addScaledVector(s,edge),tint,.76+.49*t)
        leafUV.push((x+t*dx-dy*width*edge)/800,1-(y+t*dy+dx*width*edge)/800)
      }
      if(i)foliage.join(2)
    }
  }
  for(const [j,path] of leaders.entries()){
    const sides=j===0?40:j<7?16:10
    limb(path,near?sides:j===0?12:7)
    for(let k=0;k<6;k++){
      const joint=path[path.length-1-k%3],p=new Vector3(...joint)
      const a=tau*(k*.382+j*.17),len=.26+.39*shoots()
      const mid=p.clone().add(new Vector3(Math.cos(a)*len*.43,.07+shoots()*.17,Math.sin(a)*len*.43))
      const tip=p.clone().add(new Vector3(Math.cos(a)*len,shoots()*.52,Math.sin(a)*len))
      // Keep the shoot positions identical across the distance threshold.
      if(!near&&k>=4)continue
      limb([[...p.toArray(),.024],[...mid.toArray(),.016],[...tip.toArray(),.004]],near?5:3)
      const number=spent?(j%3===0&&k%3===0?6:0):near?27:8
      for(let i=0;i<number;i++){
        const along=i/number
        const start=along<.5?p.clone().lerp(mid,along*2):mid.clone().lerp(tip,along*2-1)
        const tint=palette[Math.floor(buds()*palette.length)]
        leaf(start,a+i*2.4,(near?.17:.26)+buds()*.18,tint)
      }
    }
  }
  return {wood:wood.finish(woodUV),foliage:foliage.finish(leafUV)}
}

export function castambreProp(b,o) {
  if(o.shape!==341&&o.shape!==342&&o.shape!==932)return false
  const {shape,frame,x,y,z}=o
  const trunk=lifeTree(o)
  const seed=shape===341&&z===0?1+satellites.findIndex(([a,c,f])=>x===a&&y===c&&frame===f):0
  if(o.actor||(!seed&&!lifeBase(o)&&!trunk))return false
  b.origin(seed?x-1:2425,0,y-.5)
  const key=seed+(b.near?0:10)
  if(!cache.has(key))cache.set(key,stone(b.near,seed))
  const prop=cache.get(key)
  if(trunk){
    prop[frame]??=tree(b.near,frame===3,prop.skin)
    b.primitive(prop[frame].wood)('treeBark',0xffffff,0,0,0,1,1)
    b.primitive(prop[frame].foliage)('treeLeaf',0xffffff,0,0,0,1,1)
  }else{
    b.shade(0,0,0,4.4,3.22)
    b.primitive(prop.rock)('terfinStone',0xffffff,0,0,0,1,1)
    if(!seed)b.primitive(prop.veins)('polished',0xffffff,0,0,0,1,1)
  }
  return true
}
