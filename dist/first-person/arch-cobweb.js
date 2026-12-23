import * as T from './lib/three.module.min.js'

// Shape 667. Tension lines join the corners of a torn web and the softer
// cross threads sag towards its centre. No alpha cards or solid backing.
const webs=new Map()
// Ground webs in the entrance to Deceit are tethered to the adjoining
// masonry. Offsets are measured from each original 2×2 footprint.
const gallery=[
  [[.60,.028,-.61],[-.92,.024,.88],[-2.13,1.68,.05],[.49,1.94,-2.13]],
  [[-.86,.02,-.68],[.74,.02,.18],[.93,1.29,2.13],[-.42,1.87,2.13]],
  [[.95,.02,.78],[-.73,.02,1.10],[-1.14,1.54,-.13],[.51,1.97,-.13]],
  [[-.9,.02,-.91],[.86,.02,-.33],[1.2,1.78,1.13],[-.34,1.3,1.13]]
]
function weave(frame,raised,support) {
  const points=[],uv=[],index=[]
  const u=new T.Vector3(),v=new T.Vector3(),axis=new T.Vector3()
  const {sin,cos,PI}=Math
  function strand(a,b,r,tip=r) {
    axis.subVectors(b,a).normalize()
    if(Math.abs(axis.y)<.9)v.set(0,1,0)
    else v.set(0,0,1)
    u.crossVectors(axis,v).normalize()
    v.crossVectors(axis,u)
    const start=points.length/3
    for(const end of [a,b])for(let i=0;i<3;i++){
      const t=i*PI*2/3,d=end===a?r:tip
      points.push(end.x+d*(u.x*cos(t)+v.x*sin(t)),
        end.y+d*(u.y*cos(t)+v.y*sin(t)),end.z+d*(u.z*cos(t)+v.z*sin(t)))
      uv.push(i/3,end===a?0:1)
      if(end===a){
        const k=start+i,l=start+(i+1)%3
        index.push(k,l,k+3,k+3,l,l+3)
      }
    }
  }
  function finish() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(index.slice())
    g.computeVertexNormals()
    points.length=uv.length=index.length=0
    return g
  }
  let corners=(frame?[[.94,.04,.72],[-.92,.038,.83],[-.63,.56,-.8],[.71,.98,-.69]]
    :[[.94,.04,.82],[-.66,.06,.91],[-.89,1.09,-.26],[.84,.53,-.81]])
    .map(([x,y,z],i)=>new T.Vector3(x,raised&&i>1?1.44:y,raised?z*.3:z))
  const hub=new T.Vector3(frame?.13:-.14,raised?.54:.205,frame?.015:-.045)
  // The web at the edge of Penumbra's table hangs diagonally from the
  // ceiling to the two nearest points on the rim. The southwest corner
  // web anchors to the two adjoining walls rather than hanging in space.
  if(support===1) {
    corners=[[ -.11,0,-1.096],[-.989,0,-1.084],[-.63,1.497,-.24],[.71,1.497,.29]]
      .map(p=>new T.Vector3(...p))
    hub.set(-.27,.578,-.408)
  } else if(support===2) {
    corners=[[.75,.12,1.033],[-1.033,.09,-.79],[-1.033,1.44,-.64],[.71,1.44,1.033]]
      .map(p=>new T.Vector3(...p))
    hub.set(-.138,.64,.143)
  } else if(support===3)corners.forEach((p,i)=>p.y=i>1?1.497:0)
  else if(support>=4){
    corners=gallery[support-4].map(p=>new T.Vector3(...p))
    hub.set(0,0,0)
    for(const c of corners)hub.add(c)
    hub.multiplyScalar(.25)
    hub.y-=.24
  }
  // At ground level the two high corners catch on forked dry stems.
  // Raised indoor webs stretch between walls, with no stems beneath them.
  if(!raised)for(const top of corners.slice(2)){
    const foot=new T.Vector3(top.x*.81,-.02,top.z*.82)
    const joint=foot.clone().lerp(top,.59)
    joint.x*=1.12
    strand(foot,joint,.042,.028)
    strand(joint,top,.032,.007)
    strand(joint,new T.Vector3(top.x*.71,top.y*.76,top.z*.64),.019,.004)
    for(let i=0;i<5;i++){
      const fork=foot.clone().lerp(joint,.19*i+.07)
      const twig=fork.clone().add(new T.Vector3(-top.x*(.15+.06*sin(i*4)),
        .12+.055*cos(i),.24*sin(i*2.4)))
      strand(fork,twig,.016,.004)
      const split=fork.clone().lerp(twig,.51)
      strand(split,split.clone().add(new T.Vector3(.051,.133,.043*cos(i))),.007,.001)
    }
  }
  const stems=raised?null:finish()
  const rim=[]
  for(let i=0;i<20;i++){
    const n=Math.floor(i/5),t=(i%5)*.2
    const edge=corners[n].clone().lerp(corners[(n+1)%4],t)
    edge.lerp(hub,sin(t*PI)*(.16+.06*cos(i)))
    rim.push(edge)
  }
  let previous=rim.map(()=>hub)
  for(let row=1;row<=8;row++){
    const loop=rim.map((edge,i)=>{
      const t=row===8?1:row/8+.034*sin(i*1.75+row*.67)
      const p=hub.clone().lerp(edge,t)
      p.y-=sin(t*PI)*(.061+.032*cos(i*.69))
      strand(previous[i],p,i%5?.006:.009)
      return p
    })
    for(let i=0;i<loop.length;i++){
      if(row!==8&&(i*7+row*3+frame)%13<2)continue
      const a=loop[i],b=loop[(i+1)%loop.length]
      const mid=a.clone().lerp(b,.48)
      mid.lerp(hub,.032)
      mid.y-=.007*row/8
      const r=row===8?.007:.0045
      strand(a,mid,r)
      strand(mid,b,r)
    }
    previous=loop
  }
  return {stems,threads:finish()}
}

export function cobweb(b,o) {
  const arch=o.z===0&&(o.x===2710&&o.y===1078?4:o.x===2735&&o.y===1082?5:
    o.x===2739&&o.y===1076?6:o.x===2743&&o.y===1083?7:0)
  const support=arch?arch:o.x===2735&&o.y===1381&&o.z===2&&o.frame===1?1:
    o.x===2721&&o.y===1390&&o.z===1&&o.frame===1?2:
    o.x===2723&&o.y===1379&&o.z===2&&o.frame===0?3:0
  const frame=o.frame&1,raised=o.z>0||!!arch,key=frame+2*raised+4*support
  if(!webs.has(key))webs.set(key,weave(frame,raised,support))
  const {threads,stems}=webs.get(key)
  const yaw=((o.frame&32?1:0)+(raised?0:(o.x+o.y*3)&3))*Math.PI/2
  if(stems)b.primitive(stems)('iron',0x73533a,0,0,0,1,1,1,0,0,yaw)
  b.primitive(threads)('polished',support?0xcfc8ba:0xe5d8ad,0,0,0,1,1,1,0,0,yaw)
}
