import * as T from 'three'
import {tileKey as key} from './roadbed.js'
import {texture} from './wild-textures.js'
import {maginciaHeath,heathMesh} from './magincia-heath.js'

const {sin,cos,hypot,PI}=Math,tau=2*PI
// New Magincia's north road is mainly packed earth (149) with occasional
// 23/25 paint. Trace its turns from the stone circle up to the sage's yard
// without turning all the other patches of soil in the world into roads.
const bends=[
  [2175.8,2331],[2175.5,2324],[2174.9,2318],[2176.5,2310],
  [2177.6,2301],[2177.3,2291],[2177.9,2284],[2175.5,2279],
  [2169,2276],[2166,2272],[2165.3,2267],[2167.2,2261],[2168.9,2255],
  [2167.2,2243],[2167.3,2234],[2168.4,2224],[2167.1,2215],
  [2168.6,2200],[2167.5,2188],[2168.7,2177],[2167.4,2166],
  [2168.3,2150],[2167.2,2138],[2168.7,2124],[2167.5,2110],
  [2168.4,2096],[2167.7,2078],[2166.9,2067],[2167.5,2054],
  [2168.4,2046],[2171,2041],[2180,2038],[2183.6,2033],[2185,2027],
  [2195,2023],[2199,2018],[2201,2010],[2212,2006],[2215,2002],
  [2217,1995],[2227,1991],[2231,1986],[2232,1974],[2230.8,1955],
  [2232,1940],[2231.3,1929],[2230.8,1919]
]
const curve=new T.CatmullRomCurve3(bends.map(([x,z])=>new T.Vector3(x,0,z)))
const knots=curve.getPoints((bends.length-1)*4)
const natural=k=>k==='grass'||k==='dirt'||k==='scrub'
const chalk=[0xe7dbbc,0xc1b69c,0xa79d8a,0xcdae93,0xaca695]
const white=0xfff3dc, violet=0xb495f5, rose=0xfa97be
const field=(x,z)=>.5+.25*sin(.69*x+.27*z)+.15*cos(.59*z-.42*x)+.10*cos(.61*x-1.45*z)

function trail(tiles,roads,worn,exclusion,x0,z0){
  // Rasterize the thin band beside each segment. Only the visual road
  // texture and verge field are extended. Footpath routing uses the map.
  const nearest=new Map()
  for(let i=1;i<knots.length;i++){
    const a=knots[i-1],b=knots[i]
    if(Math.abs(a.x-x0)>64||Math.abs(a.z-z0)>64)continue
    const u=b.x-a.x,v=b.z-a.z,d=u*u+v*v
    for(let z=Math.ceil(b.z-5);z<=a.z+5;z++)
      for(let x=Math.ceil(Math.min(a.x,b.x)-5);x<=Math.max(a.x,b.x)+5;x++){
        const k=key(x,z)
        if(!natural(tiles.get(k))||exclusion.has(k)||roads.has(k))continue
        const t=Math.min(1,Math.max(0,((x-a.x)*u+(z-a.z)*v)/d))
        const dx=x-a.x-u*t,dz=z-a.z-v*t,r2=dx*dx+dz*dz
        if(r2>25||r2>=(nearest.get(k)?.r2??Infinity))continue
        const width=(z>2281?1.28:1.82)+.17*sin(z*.33)
        const quality=Math.min(.96,(2334-z)*.22,(z-1916)*.22,(25-r2)*.1)
        if(quality>0)nearest.set(k,{dx,dz,width,quality,road:r2<width*width,r2})
      }
  }
  for(const [k,lane] of nearest){
    roads.set(k,lane)
    if(lane.quality>.4&&lane.r2<(lane.width+.28)**2)worn.set(k,0)
  }
}

function clearance(objects,worn){
  const occupied=new Set(worn.keys())
  for(const o of objects){
    if(o.z>2||o.actor||!(o.solid||o.movable||o.door||o.shape===777||o.shape===840))continue
    const margin=o.door||o.shape===777?2:o.movable?1:0
    for(let x=o.x-o.w+1-margin;x<=o.x+margin;x++)
      for(let z=o.y-o.d+1-margin;z<=o.y+margin;z++)occupied.add(key(x,z))
  }
  return occupied
}

// All positions use stable world seeds, even when the next ground build
// streams in a different group of objects, or the party walks through.
export function maginciaGround(state,tiles,roads,worn,compact,seed){
  const {x:cx,y:cz,objects=[]}=state
  if(state.map||state.dungeon||cx<2100||cx>2304||cz<1860||cz>2400)return
  const occupied=clearance(objects,worn)
  trail(tiles,roads,worn,occupied,cx,cz)
  const groups={stone:[],thrift:[],grass:[],drift:[]}
  const r=compact?24:37
  function free(x,z){
    const k=key(Math.round(x),Math.round(z))
    const kind=tiles.get(k)
    if(occupied.has(k)||worn.has(k))return
    if(natural(kind)||kind==='sand')return kind
  }
  function pebble(x,z,s,yaw,rnd,h=.24){
    if(!free(x,z))return
    groups.stone.push([x,z,yaw,s,h*s,s*(.51+.41*rnd()),chalk[Math.floor(rnd()*chalk.length)]])
  }
  function flower(x,z,s,tint,rnd){
    if(natural(free(x,z)))groups.thrift.push([x,z,tau*rnd(),s,s*(.81+.26*rnd()),s,tint])
  }
  function grass(x,z,s,rnd){
    if(!free(x,z))return
    groups.grass.push([x,z,(rnd()-.5)*1.4,s,s*(.57+.35*rnd()),s,rnd()<.5?0xffde97:0xe5ecbb])
  }
  // Wind-scoured hollows and drifts of sea pinks around the eight
  // original standing stones. Leave the moongate and its exits bare.
  for(const o of objects){
    if(o.shape!==634||o.z||Math.abs(o.x-2176)>10||Math.abs(o.y-2335)>9)continue
    const x=o.x-.5,z=o.y-.5
    if(hypot(x-cx,z-cz)>r+3)continue
    const rnd=seed(o.x+87,o.y),a=Math.atan2(x-2176,z-2335)
    for(let i=0;i<22;i++){
      const q=a+tau*(i+rnd())/22,dx=sin(q),dz=cos(q)
      const s=1.02/Math.max(Math.abs(dx),Math.abs(dz))+.23*rnd()
      pebble(x+s*dx,z+s*dz,.29+rnd()*.65,q+rnd()*.4,rnd,.33)
      if(compact&&i%2)continue
      const d=s+.58+rnd()*.45
      flower(x+d*dx,z+d*dz,.79+rnd()*.58,i%4?rose:white,rnd)
      if(cos(q-a)>.1)grass(x+(d+.39)*dx,z+(d+.39)*dz,.87+.42*rnd(),rnd)
    }
  }
  for(let z=Math.max(1892,cz-r);z<=Math.min(2376,cz+r);z++){
    for(let x=Math.max(2126,cx-r);x<=Math.min(2271,cx+r);x++){
      if((x-cx)**2+(z-cz)**2>r*r)continue
      const k=key(x,z),kind=tiles.get(k)
      if(!(natural(kind)||kind==='sand')||occupied.has(k)||worn.has(k))continue
      const lane=roads.get(k)
      const p=field(x,z)
      if(!lane&&kind!=='sand'&&p<.59)continue
      const rnd=seed(x-224,z+73)
      if(compact&&rnd()<.57)continue
      const a=x+.71*(rnd()-.5),b=z+.71*(rnd()-.5)
      if(lane){
        const d=hypot(lane.dx,lane.dz)-lane.width
        if(d<.3)continue
        const angle=Math.atan2(-lane.dz,lane.dx)
        const slab=d<1.3&&rnd()<.36+.97*p
        if(slab){
          // Broken chalk shoulders, with a few chips at their feet.
          pebble(a,b,.27+.72*rnd(),angle+.58*rnd(),rnd)
          pebble(x-.31,z-.29,.18+.18*rnd(),rnd()*tau,rnd)
        }
        if(d<2.85&&p>.37&&rnd()<p){
          const tint=sin(x*.38-z*.21)>.03?violet:white
          if(!slab)flower(a,b,.76+.51*rnd(),tint,rnd)
          if(!compact)flower(x+.31,z+.3,.55+.53*rnd(),rnd()<.4?white:tint,rnd)
        }else if(p>.74&&d>1.44)grass(a,b,.68+.44*rnd(),rnd)
      }else if(kind==='sand'){
        // Only settle on the dry back of a beach, never on the surf.
        const inland=[-1,1,-8192,8192].some(i=>natural(tiles.get(k+i)))
        if(inland||p>.72&&rnd()<.37)grass(a,b,(inland?.88:.52)+rnd()*.49,rnd)
        else if(p>.53&&rnd()<.39)pebble(a,b,.12+.51*rnd(),tau*rnd(),rnd)
        else if(!compact&&p>.32&&rnd()<.044&&
          [-8193,-8192,-8191,-1,1,8191,8192,8193].every(i=>tiles.get(k+i)==='sand'&&!occupied.has(k+i))){
          const s=.48+.78*rnd()
          groups.drift.push([x,z,1.58+(rnd()-.5)*1.37,s,s,s,rnd()>.5?0xd6ba90:0xb49a73])
          for(let i=0;i<5;i++)pebble(x+rnd()-.5,z+rnd()-.5,.11+.2*rnd(),tau*rnd(),rnd)
        }
      }else if(z>1920&&p>.65){
        if(p>.76&&rnd()<.5)grass(a,b,.68+.54*rnd(),rnd)
        else if(rnd()<.19)flower(a,b,.64+.51*rnd(),z>2278?rose:violet,rnd)
      }
    }
  }
  // Independent scatter on adjacent tiles can put stems through a slab.
  // Mask the crowns after scattering so tile iteration order has no effect.
  const bare=new Set()
  for(const [x,z,,w] of groups.stone){
    if(w<.33)continue
    // Trim the ordinary meadow, too, or its oats poke out of the chalk.
    if(w>.56)worn.set(key(Math.round(x),Math.round(z)),.18)
    const radius=Math.ceil((w*.5+.2)*4)
    for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
      if(i*i+j*j<=radius*radius)bare.add(key(Math.round(x*4)+i,Math.round(z*4)+j))
    }
  }
  const rooted=([x,z])=>!bare.has(key(Math.round(x*4),Math.round(z*4)))
  groups.thrift=groups.thrift.filter(rooted)
  groups.grass=groups.grass.filter(rooted)
  Object.assign(groups,maginciaHeath(state,tiles,roads,occupied,worn,compact,seed))
  return groups
}

// Three small shared meshes. The base of a blade stays rooted; the taller
// stems and flower heads bend together in the prevailing wind.
function model(kind){
  if(kind==='ledge'||kind==='gorse'||kind==='bells'||kind==='tamarisk')return heathMesh(kind)
  const vertices=[],colors=[],faces=[]
  function point(x,y,z,tint,shade=1){
    const c=new T.Color(tint)
    vertices.push(x,y,z)
    colors.push(c.r*shade,c.g*shade,c.b*shade)
    return vertices.length/3-1
  }
  const quad=(i,j,k,l)=>faces.push(i,j,k,j,l,k)
  if(kind==='stone'){
    // Fracture lines end in a narrow, pale rim above the buried edge.
    const n=8
    for(const [row,[h,w,t]] of [[-.15,1,.22],[.38,1,.53],[.78,.87,1.16],[.82,.68,.91]].entries()){
      for(let j=0;j<n;j++){
        const a=j*tau/n+.11*sin(j*3.7),r=w*(.46+.06*sin(8*j))
        point(r*sin(a)+h*.062,h*(1+.15*cos(2*a))+.044*cos(7*j),r*cos(a),0xffffff,t*(1+.12*cos(3*j)))
        if(row){
          const i=row*n+j,next=row*n+(j+1)%n
          quad(i-n,next-n,i,next)
        }
      }
    }
    const top=point(0,1,0,0xffffff)
    for(let i=0;i<n;i++)faces.push(3*n+i,3*n+(i+1)%n,top)
  }else if(kind==='drift'){
    // Sun-bleached timber stranded above the tide. The knots and splinters
    // lie low on the dry sand, never across a walkable threshold.
    function branch(x,z,y,dx,dz,h,w,t){
      for(let i=0;i<=4;i++){
        const f=i*.25,r=w*(1-.78*f),len=hypot(dx,dz)
        for(let j=0;j<7;j++){
          const a=tau*j/7,q=r*cos(a),u=f+.028*sin(j*4+f)
          const k=point(x+dx*u-q*dz/len,y+h*f+r*sin(a)+.018*sin(5*u),
            z+dz*u+q*dx/len+.04*sin(f*4),0xffead0,(.6+.3*sin(a)+.13*cos(11*j))*t)
          if(i){
            const next=j===6?k-6:k+1
            quad(k-7,k,next-7,next)
          }
        }
      }
    }
    branch(-.83,0,.039,1.58,.086,.027,.095,1)
    branch(-.38,.068,.043,.56,.33,.058,.058,.87)
    branch(-.05,.066,.053,.29,-.39,.074,.047,1)
    branch(.31,.061,.048,.18,.19,.036,.026,.86)
    branch(-.6,0,.074,.25,-.13,.132,.031,1.13)
  }else{
    const tall=kind==='grass'
    // Long folded blades, warm light on the windward edge, darker at soil level.
    for(let i=0;i<(tall?13:9);i++){
      const a=i*2.399,u=sin(a),v=cos(a)
      const height=(.77+.22*cos(i*3.46))*(tall?.74:.27)
      for(let j=0;j<=3;j++){
        const t=j/3,spread=.06+(.36+.12*sin(i*6.8))*t**1.3
        const h=height*(t+.21*sin(t*4.31+.12))-.035
        const x=u*spread+h*h*.49,z=v*spread
        const w=(tall?.019:.052)*[.41,1,.67,.014][j]
        for(const s of [-1,1])point(x+s*v*w,h,z-s*u*w,tall?0x91a34c:0x618043,(.33+.79*t)*(1+.21*s))
        const k=vertices.length/3
        if(j)quad(k-4,k-3,k-2,k-1)
      }
    }
    for(let i=0;i<(tall?3:5);i++){
      const a=i*2.399,u=cos(a),v=sin(a),h=(.82+.18*sin(i*4+1.5))*(tall?.96:.59)
      const x=u*.23+.26*h*h,z=v*.22
      const base=point(u*.042,0,v*.04,0x405421)
      point(u*.042+.016,0,v*.05,0x405421)
      point(x-.006,h,z,0xa2b354)
      point(x+.006,h,z+.006,0xc0cc72)
      quad(base,base+1,base+2,base+3)
      if(tall){
        // Leaning seed panicles with the tasseled ends trailing landward.
        for(let j=0;j<6;j++){
          const y=h-.019+j*.035,px=x+.82*(y-h),side=j%2?1:-1
          const k=point(px,y,z,0xab8946)
          point(px+.056,y+.033,z+.028*side,0xf1cc83)
          point(px+.057,y+.067,z,0xffe4b3)
          point(px+.106,y+.089,z+.028*side,0xffedbe)
          quad(k,k+1,k+2,k+3)
        }
      }else{
        // Clusters of sea thrift, from dark cups to pale scalloped petals.
        const core=point(x,h-.014,z,0x82487d)
        for(let j=0;j<8;j++){
          const q=a+tau*j/8,r=j%2?.061:.045
          const y=h+.032+.017*sin(q+.5*i)+(j%2?.021:0)
          point(x+sin(q)*r,y,z+cos(q)*r,0xffeffd,j%2?1.42:.79)
          faces.push(core,core+1+(j+1)%8,core+1+j)
        }
        const center=point(x,h+.043,z,0xffde8c)
        for(let j=0;j<8;j++)faces.push(center,core+1+j,core+1+(j+1)%8)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  if(kind==='stone'){
    const uv=[]
    for(let i=0;i<vertices.length;i+=3){
      const [x,y,z]=vertices.slice(i,i+3)
      uv.push(x*.46+.08*y,z*.41+.22*y)
    }
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  }
  return geometry
}

const cache=new Map()
function shared(kind,clock,windStrength,compact){
  const id=kind+(compact?' low':'')
  if(!cache.has(id)){
    const rock=kind==='stone'||kind==='ledge',fixed=rock||kind==='drift'
    const material=new T.MeshLambertMaterial({vertexColors:true,side:rock?T.FrontSide:T.DoubleSide})
    if(rock){
      material.map=texture('rock-color',true)
      material.normalMap=texture('rock-normal')
      material.normalScale.set(.47,.47)
    }
    material.customProgramCacheKey=()=>id
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{clock,windStrength})
      if(rock){
        shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
          #include <uv_vertex>
          vMapUv+=fract(instanceMatrix[3].xz*vec2(.41,.33));
          vNormalMapUv=vMapUv;`)
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          diffuseColor.rgb*=3.1;`)
      }
      shader.vertexShader='uniform float clock,windStrength;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 anchor=instanceMatrix[3].xz;
        ${fixed?'':`
          float gust=sin(clock*1.86-dot(anchor,vec2(.73,.29)));
          float ripple=sin(clock*3.7+anchor.y+position.x*2.6);
          float bend=windStrength*(.095*gust+.026*ripple)*position.y*position.y${kind==='tamarisk'?'*.24':''};
          transformed+=transpose(mat3(instanceMatrix))*vec3(1.,0.,.32)*bend;`}
        transformed*=1.-smoothstep(${compact?'8.,12.':'18.,25.'},distance(anchor,cameraPosition.xz));`)
    }
    cache.set(id,{geometry:model(kind),material})
  }
  return cache.get(id)
}

export function scatterMagincia(out,beds,clock,windStrength,compact){
  if(!beds)return
  const m=new T.Object3D(),c=new T.Color()
  const names={stone:'Shore chalk',thrift:'Sea thrift',grass:'Marram grass',drift:'Driftwood',
    ledge:'Chalk shelf',gorse:'Coastal gorse',bells:'Foxgloves',tamarisk:'Tamarisk'}
  for(const [kind,plants] of Object.entries(beds)){
    if(!plants.length)continue
    const {geometry,material}=shared(kind,clock,windStrength,compact)
    const mesh=new T.InstancedMesh(geometry,material,plants.length)
    mesh.name=names[kind]
    mesh.receiveShadow=true
    mesh.castShadow=kind==='stone'||!compact&&['gorse','ledge','bells','tamarisk'].includes(kind)
    plants.forEach(([x,z,yaw,w,h,d,tint],i)=>{
      m.position.set(x,0,z)
      m.rotation.y=yaw
      m.scale.set(w,h,d)
      m.updateMatrix()
      mesh.setMatrixAt(i,m.matrix)
      mesh.setColorAt(i,c.set(tint))
    })
    out.add(mesh)
  }
}
