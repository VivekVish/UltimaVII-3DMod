import * as T from './lib/three.module.min.js'

const {sin,cos,pow,PI}=Math, tau=2*PI
const signs=[-1,1]

// Bake creases and woven patterns into the existing linen batch.
export function fabric(){
  const points=[],uv=[],colour=[],indices=[],paint=new T.Color()
  function point(x,y,z,u,v,dye,shade=1){
    points.push(x,y,z)
    uv.push(u,v)
    paint.setHex(dye).multiplyScalar(shade)
    colour.push(paint.r,paint.g,paint.b)
    return points.length/3-1
  }
  function quad(a,b,c,d){indices.push(a,b,c,b,d,c)}
  function ready(){
    const g=new T.BufferGeometry()
    for(const [name,data,d] of [['position',points,3],['uv',uv,2],['color',colour,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,d))
    g.setIndex(indices)
    g.computeVertexNormals()
    g.userData.bakedPaint=g.userData.paintedUV=true
    return g
  }
  return {point,quad,ready}
}

// Rounded clumps of roving with curling locks laid against the surface.
// Smaller locks cross the roots of the next one rather than standing
// straight up like spikes. Reused by the bundles and the wheel's distaff.
function fleece(){
  const {point,quad,ready}=fabric()
  const up=new T.Vector3(0,1,0),u=new T.Vector3(),v=new T.Vector3()
  const p=new T.Vector3(),axis=new T.Vector3()
  for(let i=-1;i<30;i++){
    const core=i===-1,n=core?16:5,m=core?9:3
    const phi=i*2.39996,c=core?0:(i+.5)/15-1,r=Math.sqrt(1-c*c)
    axis.set(c,r*cos(phi),r*sin(phi))
    u.crossVectors(axis,up).normalize()
    v.crossVectors(axis,u)
    for(let j=0;j<=m;j++){
      const t=j/m,span=sin(PI*t)
      const a=core?0:phi+1.31*t
      const h=core?-.443*cos(PI*t):.34+.169*t
      for(let k=0;k<n;k++){
        const angle=tau*k/n
        const ray=angle+a
        const irregular=1+.114*sin(3*ray+i*2.13)+.069*cos(4*ray+3*t)
        const w=core?.441*span:t===1?0:(.106+.138*span)*(1-.33*t)
        const along=w*irregular*cos(ray)+(core?0:t*.075)
        const across=w*irregular*sin(ray)
        p.copy(axis).multiplyScalar(h).addScaledVector(u,along).addScaledVector(v,across)
        const shade=(core?.67:.5+.59*t+.07*cos(i*4.9))*(.92+p.y*.24+.062*sin(ray*2))
        const q=point(p.x,p.y,p.z,p.x+.35*p.z,p.y+.26*p.z,0xfff6dd,shade)
        if(j){
          const next=k===n-1?q-n+1:q+1
          quad(q-n,next-n,q,next)
        }
      }
    }
  }
  return ready()
}
export const locks=fleece()

// A canvas sleeve with a longitudinal folded seam, two woven stripes
// beside each tie and a little puckering where the cords bite into it.
function profile(t,a,cord=0){
  const power=n=>Math.sign(n)*pow(Math.abs(n),.52)
  const pinch=Math.exp(-470*(Math.abs(t)-.338)**2)
  const wave=sin(a*7+17*t)*.028+.018*sin(29*t+3*a)+.009*sin(a*17)
  const r=1+wave-.094*pinch-.052*Math.abs(t*2)**9+cord
  return [t,Math.max(.002,.224+.212*power(cos(a))*r),.381*power(sin(a))*r]
}
function wrapping(){
  const {point,quad,ready}=fabric()
  const rows=[0,.065,.135,.21,.245,.248,.26,.264,.276,.28,.286,.29,.305,.33,
    .344,.381,.414,.418,.445,.45,.476,.49,.5]
  const band=[...rows.slice(1).reverse().map(t=>-t),...rows]
  const n=22
  for(const [j,t] of band.entries()){
    const a=Math.abs(t),edge=a>.49||a>=.381&&a<=.414
    const colour=a>=.264&&a<=.276||a>=.418&&a<=.445?0x864131:
      a>=.248&&a<=.26||a>=.28&&a<=.286?0xe5c79a:edge?0xb48348:0xc9985f
    for(let i=0;i<=n;i++){
      const angle=tau*i/n
      const [x,y,z]=profile(t,angle)
      const fray=.009*sin(angle*7+.5)+.008*sin(angle*13.4)
      const seam=i===0||i===n
      const shade=(.65+.79*y+.061*sin(21*t+4*angle))*
        (seam?.36:1)*(a>=.33&&a<=.344?.39:1)
      const k=point(x+fray*(a>.45?1:.38),y,z,1.62*x,1.74*i/n,colour,shade)
      if(i&&j)quad(k-n-2,k-n-1,k-1,k)
    }
  }
  return ready()
}
const wrap=wrapping()
const tube=(points,r,n)=>new T.TubeGeometry(new T.CatmullRomCurve3(
  points.map(p=>new T.Vector3(...p))),n,r,4,false)
const tie=tube(Array.from({length:45},(_,i)=>{
  const a=tau*i/44
  return profile(.338+.005*sin(3*a),a,.036)
}),.0165,44)
const end=tube([[0,.426,.001],[-.069,.459,.035],[-.077,.441,.096],
  [-.034,.448,.086],[.005,.444,.018],[.049,.463,.056],[.126,.428,.156]],.011,15)

export function boundFleece(b,length,yaw){
  const tuft=b.primitive(locks)
  b.primitive(wrap)('linen',0xffffff,0,0,0,length,1,1,0,0,yaw)
  for(const s of signs){
    const x=length*.338*s
    const cap=(length*.5-.016)*s
    tuft('linen',0xffffff,yaw?0:cap,.226,yaw?-cap:0,yaw?.288:.487,.418,.68,0,0,yaw)
    const turn=yaw+(s<0?PI:0)
    b.primitive(tie)('linen',0x6c4528,0,0,0,length,1,1,0,0,turn)
    b.ball('linen',0x764525,yaw?0:x,.433,yaw?-x:0,.069,.058,.092,0,0,yaw)
    for(const dir of signs)
      b.primitive(end)('linen',dir<0?0xa87440:0xb3804e,yaw?0:x,0,yaw?-x:0,
        length,1,1,0,0,turn+(dir<0?PI:0))
  }
  // Running stitches draw the two folded edges together along the seam.
  for(let i=-6;i<=6;i++){
    const t=i*.068
    if(Math.abs(i)===5)continue
    const y=profile(t,0)[1]
    b.block('linen',0xf1d8a3,yaw?0:t*length,y,yaw?-t*length:0,.008,.009,.046,0,0,yaw+.32)
  }
}
