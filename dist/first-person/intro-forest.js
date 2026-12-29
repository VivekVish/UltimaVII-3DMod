import * as T from 'three'

const {sin,cos,PI,max,min} = Math
const V = T.Vector3
const clamp = n=>max(0,min(1,n))

// Place the tree skeletons at different depths, preserving their silhouettes
// from the original fixed camera. d is the distance behind the lettering.
function point(x,y,d) {
  const k = 1+d/400
  return new V(160+(x-160)*k,100+(100-y)*k,-d)
}

function randomStream(){
  let n=107
  return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
}

// A periodic height field with long twisting fissures and smaller flakes.
// Bake the side light across the ridges into the bark just once.
function barkTexture(random) {
  const size=512, field=Float32Array.from({length:65536},random)
  const pixels=new Uint8Array(size*size*4)
  function noise(x,y,n,m){
    const i=Math.floor(x),j=Math.floor(y)
    const p=x-i,q=y-j
    const a=i&(n-1),b=(i+1)&(n-1),c=(j&(m-1))*256,d=((j+1)&(m-1))*256
    return (field[a+c]*(1-p)+field[b+c]*p)*(1-q)+(field[a+d]*(1-p)+field[b+d]*p)*q
  }
  for(let y=0;y<size;y++){
    let last=.5
    for(let x=0;x<size;x++){
      const v=y/size,u=x/size+.059*noise(x/64,v*8,8,8)+.011*noise(x/16,v*16,32,16)
      const grain=noise(128*u,v*64,128,64)
      const h=.54*noise(32*u,v*8,32,8)+.29*noise(64*u,v*32,64,32)+.17*grain
      const value=max(.12,h+.095+1.5*(h-last)+random()*.18)
      last=h
      const k=4*(y*size+x)
      pixels[k]=min(255,174*value)
      pixels[k+1]=min(255,118*value)
      pixels[k+2]=min(255,64*value)
      pixels[k+3]=255
    }
  }
  const map=new T.DataTexture(pixels,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.colorSpace=T.SRGBColorSpace
  map.needsUpdate=true
  return map
}

function dapple(x,y){
  return clamp(.12+.5*sin(.21*x+.17*y)+.28*cos(.59*x-.15*y)+.24*sin(.63*y+.2*x))
}

function grove(scene,random){
  const material=new T.MeshLambertMaterial({map:barkTexture(random),vertexColors:true})
  // Radius changes independently of the centerline, so each branch tapers
  // from a flared collar to the thin wood supporting the leaf sprays.
  function bough(d,knots){
    const curve=new T.CatmullRomCurve3(knots.map(([x,y,,z=0])=>point(x,y,d+z)))
    const n=12*(knots.length-1),sides=knots[0][2]>6?64:24
    const vertices=[],uv=[],indices=[],colors=[]
    const normal=new V(0,0,1)
    for(let j=0;j<=n;j++){
      const u=j/n,p=curve.getPoint(u),t=curve.getTangent(u)
      const i=min(knots.length-2,Math.floor(j/12)),a=j/12-i
      const r=(knots[i][2]*(1-a)+knots[i+1][2]*a)*(1-p.z/400)
      const axis=new V().crossVectors(t,normal).normalize()
      normal.crossVectors(axis,t).normalize()
      for(let k=0;k<=sides;k++){
        const v=k/sides*PI*2
        const radius=r*(1+.051*sin(v*5+3*u)+.029*sin(v*13+u*4)+.02*cos(v*17-7*u))
        const q=p.clone().addScaledVector(axis,radius*cos(v)).addScaledVector(normal,radius*sin(v))
        vertices.push(q.x,q.y,q.z)
        const light=.34+.80*dapple(q.x,q.y)+.6*max(0,cos(v))**3
        colors.push(light,light,light)
        uv.push(k/sides*2,u*3)
        const b=j*(sides+1)+k
        if(j*k)indices.push(b-sides-2,b,b-sides-1,b-sides-2,b-1,b)
      }
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    scene.add(new T.Mesh(geometry,material))
  }
  bough(64,[[6,212,18],[9,174,15],[15,139,16],[18,107,20],[37,84,12],[60,56,8],[104,15,3],[136,-15,1]])
  bough(64,[[17,117,10],[8,75,13,-5],[5,53,12,-8],[12,6,8],[9,-15,7]])
  bough(64,[[12,84,8],[29,47,6],[48,13,4],[69,-15,2]])
  bough(248,[[68,217,9],[62,161,6],[54,119,5],[38,66,4],[18,23,2]])
  bough(248,[[52,111,4],[87,76,2],[124,56,.5]])
  bough(248,[[55,124,1.5],[61,134,.82],[71,139,.26]])
  bough(248,[[87,76,1.4],[92,101,1],[103,117,.63],[109,124,.26]])
  bough(248,[[99,111,.72],[115,114,.42],[126,116,.14]])
  bough(109,[[255,220,13],[246,177,11],[240,139,9],[234,86,9],[221,32,6],[203,-14,4]])
  bough(109,[[237,114,5],[244,73,4],[247,35,2],[262,3,.8]])
  bough(109,[[242,158,4],[218,144,3,4],[191,121,2,10],[169,91,1,16],[159,62,.5]])
  bough(109,[[238,130,4],[266,103,2.4],[288,70,.8]])
  bough(188,[[265,104,1.2],[268,121,.6],[277,132,.24]])
  bough(109,[[227,64,5],[205,46,3],[176,34,2],[146,11,1]])
  bough(193,[[300,219,9],[298,179,7],[303,134,5.5],[313,92,4],[332,37,3]])
  bough(193,[[311,99,4],[295,72,2],[269,39,1]])
}

// Folded leaves and tapered blades share one draw call per layer. A second
// color along the midrib gives the upper and lower surfaces different light.
function foliage(scene,capacity){
  const positions=new Float32Array(capacity*15),colors=new Float32Array(capacity*15)
  const triangles=new Uint32Array(capacity*12)
  let count=0
  function add(x,y,z,lx,ly,lz,wx,wy,wz,r,g,b){
    const i=count*5
    function vertex(k,u,v,h,light){
      const j=(i+k)*3
      positions[j]=x+lx*u+wx*v
      positions[j+1]=y+ly*u+wy*v
      positions[j+2]=z+lz*u+wz*v+h
      colors[j]=r*light
      colors[j+1]=g*light
      colors[j+2]=b*light
    }
    vertex(0,0,0,0,.5)
    vertex(1,.46,-1,0,.72)
    vertex(2,.48,0,.34,1.23)
    vertex(3,.46,1,0,1)
    vertex(4,1,0,0,1.07)
    triangles.set([i,i+1,i+2,i,i+2,i+3,i+1,i+4,i+2,i+2,i+4,i+3],count*12)
    count++
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(positions.subarray(0,count*15),3))
    geo.setAttribute('color',new T.BufferAttribute(colors.subarray(0,count*15),3))
    geo.setIndex(new T.BufferAttribute(triangles.subarray(0,count*12),1))
    geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}))
    scene.add(mesh)
    return mesh
  }
  return {add,finish}
}

function canopy(scene,art,random){
  // Sample only the distribution and lighting of the installed foliage.
  // Grow overlapping sprays at several depths, leaving the original gaps
  // between the trees where the sky and backlit branches show through.
  const {pixels,width}=art.raw('forest')
  const layers=[foliage(scene,24000),foliage(scene,30000),foliage(scene,24000)]
  for(let i=0;i<15000;i++){
    const x=random()*320,y=random()*163-6,k=4*(Math.floor(x)+max(0,Math.floor(y))*width)
    const r=pixels[k],g=pixels[k+1],b=pixels[k+2]
    if(b>g||r>g||y>=153)continue
    // Skip the isolated palette flecks below the hanging sprays.
    const above=k-3*width*4
    if(y>94&&pixels[above+2]>pixels[above+1])continue
    const d=max(26,80+35*cos(x*.092)+23*sin(y*.18+x*.11)+random()*115)
    const leaves=layers[d<110?0:d<166?1:2]
    const p=point(x,y,d),scale=1+d/400
    const angle=(x<127||x>249?1:-1)*(.56+.31*sin(x*.17+y*.08))+.74*(random()-.5)
    const light=(g===0?.19:.43+.82*dapple(x,y))*(.57+random()*.53)
    for(let j=0;j<4;j++){
      const theta=angle+(random()-.5)*1.22
      const l=scale*(3.3+random()*4.2),w=l*(.14+.12*random())
      const sun=light*(.54+random()*.7)*(random()<.055?2.4:1)
      leaves.add(p.x+(random()-.5)*4,p.y+(random()-.5)*3,p.z+random()*4,
        l*sin(theta),-l*cos(theta),l*(random()-.5),w*cos(theta),w*sin(theta),w*(random()-.5),
        (.082+.105*random())*sun,.292*sun,.032*sun)
    }
  }
  return layers.map(layer=>layer.finish())
}

function meadow(scene,random){
  const sky=new T.SphereGeometry(2100,40,60,1.5*PI-.6,1.2,PI/2-.36,.72)
  const coords=sky.attributes.position, skyColors=[]
  const blue=new T.Color(0x3881cd),haze=new T.Color(0xf7f9ed)
  for(let i=0;i<coords.count;i++){
    const elevation=coords.getY(i)/coords.getZ(i)
    const c=blue.clone().lerp(haze,clamp((elevation+.12)*3.65)**2.2)
    skyColors.push(c.r,c.g,c.b)
  }
  sky.setAttribute('color',new T.Float32BufferAttribute(skyColors,3))
  const dome=new T.Mesh(sky,new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true}))
  dome.position.set(160,100,400)
  scene.add(dome)

  const rows=48,cols=112,positions=[],colors=[],indices=[]
  // The eye is above the hill, looking just below the crest towards
  // cool shadows that fall across the near edge of the field.
  function hill(x,t){
    const y=158+4*sin(x*.014-1.12)+t*53+2.4*sin(t*11+.026*x)+1.6*sin(t*13-.014*x)
    return point(x,y,1450/(1+1.45*t)-400)
  }
  function sunshine(x,t){
    const band=sin(.05*x+t*16)+.4*sin(.19*x-11*t)+.3*cos(.21*x+t*72)
    const shade=clamp(1.48*t-.39+band*.21+.24*cos(.031*x-2.8*t))
    const shadow=clamp(2.7*t-.44)*clamp(.28+.96*cos(x*.064+t*7)+.21*band)
    return (.94-.58*shade)*(.95+.084*band)*(1-.46*shadow)
  }
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const x=i*324/cols-2,t=j/rows,p=hill(x,t),light=sunshine(x,t)
    positions.push(p.x,p.y,p.z)
    colors.push(.16*light,.344*light,.048*light)
    const n=j*(cols+1)+i
    if(i*j)indices.push(n-cols-2,n,n-cols-1,n-cols-2,n-1,n)
  }
  const earth=new T.BufferGeometry()
  earth.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  earth.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  earth.setIndex(indices)
  earth.computeVertexNormals()
  scene.add(new T.Mesh(earth,new T.MeshLambertMaterial({vertexColors:true})))
  const grass=foliage(scene,29000)
  for(let i=0;i<29000;i++){
    const x=random()*324-2,t=.025+random()*.89,p=hill(x,t)
    const l=1.5+random()*3.3,sway=.29*sin(.08*x+t*17)+random()*.44
    const v=sunshine(x,t)*(.93+random()*.8)
    grass.add(p.x,p.y-.32,p.z,sway*l,l,(random()-.5)*l,.37,0,.2,
      (.31+random()*.31)*v,.79*v,.088*v)
  }
  grass.finish()
}

// Filter the amber scales independently from the dark veins, preserving
// the fine linework when the wings are seen edge-on or magnified in 4K.
function wingPattern({width,height,pixels}){
  const scale=6,w=width*scale,h=height*scale
  const data=new Uint8Array(4*w*h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=(x+.5)/scale-.5,v=(y+.5)/scale-.5
    let ink=0,paint=0,green=0
    for(let j=Math.round(v)-2;j<=v+2.5;j++){
      for(let i=Math.round(u)-2;i<=u+2.5;i++){
        const p=(i+j*width)*4
        if(i<0||i>=width||!pixels[p+3])continue
        const weight=Math.exp(-1.05*((u-i)**2+(v-j)**2))
        const color=weight*min(1,pixels[p]/196)
        paint+=color
        ink+=weight
        green+=color*pixels[p+1]
      }
    }
    const k=4*(x+y*w)
    const light=clamp((paint/max(.01,ink)-.51)*6.5)
    const shimmer=.94+.06*sin(x*2.4)*cos(y*3.08)
    data[k]=14+241*light*shimmer
    data[k+1]=9+(green/max(.001,paint)+12*sin(.08*u+.16*v)**2)*light*shimmer
    data[k+2]=6+light*13
    data[k+3]=255*clamp((ink-1.1)*1.65)
  }
  const map=new T.DataTexture(data,w,h)
  map.colorSpace=T.SRGBColorSpace
  map.flipY=true
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

// Build separate cambered forewings and hindwings from the outline and
// veins of the installed open pose. Each pair folds around the thorax.
function monarch(scene,art){
  const butterfly=new T.Group()
  scene.add(butterfly)
  const {width,height,pixels}=art.raw('wings')
  const wingMap=wingPattern({width,height,pixels})
  const wingMaterial=new T.MeshPhongMaterial({map:wingMap,emissiveMap:wingMap,
    emissive:0xe0e0e0,shininess:24,specular:0x3f2a16,side:T.DoubleSide,alphaTest:.34})
  const dark=new T.MeshPhongMaterial({color:0x23150e,specular:0x584430,shininess:26})
  const oval=new T.SphereGeometry(1,20,14)
  function body(x,y,z,w,h,d){
    const mesh=new T.Mesh(oval,dark)
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    butterfly.add(mesh)
  }
  function filament(path,radius){
    const curve=new T.CatmullRomCurve3(path.map(xyz=>new V(...xyz)))
    butterfly.add(new T.Mesh(new T.TubeGeometry(curve,14,radius,7,false),dark))
  }
  body(0,.25,1,1.88,4.4,1.65)
  body(0,4.2,1.1,1.42,1.53,1.47)
  for(let i=0;i<9;i++){
    const r=1.34-.10*i
    body(0,-3.5-i*1.43,.9-.028*i*i,r,1.35,r)
  }
  const hinges=[]
  for(const side of [-1,1]){
    body(side*1.08,4.36,1.87,.62,.85,.61)
    filament([[.7*side,5,1],[2.5*side,7.5,1.8],[4.5*side,9.6,2],[6.45*side,10.45,2.1]],.16)
    body(6.45*side,10.45,2.1,.45,.32,.35)
    for(let i=0;i<3;i++)filament([[side,2-i*2,0],[side*(3+i),4-i*5,-1.7],
      [side*(4+i),4.5-i*6,-4.3],[side*(5+i),5-i*6,-5]],.16)
    const hinge=new T.Group()
    hinges.push(hinge)
    butterfly.add(hinge)
    for(const fore of [false,true]){
      const positions=[],uv=[],faces=[],rows=15,span=fore?47:37
      for(let j=0;j<=span;j++){
        const x=49+side*j,column=4*x
        const seam=22+min(j*.11,4)
        let top=height,bottom=0
        for(let y=0;y<height;y++){
          // Exclude the two antennae and the tip of the abdomen.
          if(y<17-j*1.15||y>27+j*2.8||!pixels[column+4*width*y+3])continue
          top=min(y,top)
          bottom=max(y+1,bottom)
        }
        const y0=fore?top:max(top,seam-.6),y1=fore?min(bottom,seam+.6):bottom
        for(let i=0;i<=rows;i++){
          const v=i/rows,y=y0+(y1-y0)*v,u=j/span
          const z=sin(PI*u)*1.86+sin(PI*v)*u*1.34+(fore?.68:0)-.055*(y-22)
          positions.push(side*j,22-y,z)
          uv.push((x+.5)/width,1-y/height)
          const k=j*(rows+1)+i
          if(i*j)faces.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1)
        }
      }
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geo.setIndex(faces)
      geo.computeVertexNormals()
      hinge.add(new T.Mesh(geo,wingMaterial))
    }
  }

  // Recover the folding angles from the span of each successive pose.
  // The final one shows the folded wings leaning together to the right.
  const angles=Array.from({length:5},(_,frame)=>{
    const image=art.raw('wings',frame)
    let halfSpan=0
    for(let i=3;i<image.pixels.length;i+=4)
      if(image.pixels[i])halfSpan=max(halfSpan,(i>>2)%image.width-49)
    return Math.acos(clamp(halfSpan/47))
  })
  return pose=>{
    butterfly.visible=!!pose
    if(!pose)return
    const [x,y,frame]=pose
    const z=27,k=1-z/400
    butterfly.position.copy(point(x+1.5,y+4,-z))
    butterfly.scale.setScalar(k)
    butterfly.lookAt(160,100,400)
    butterfly.rotateZ(-(x-160)*(100-y)/155000)
    hinges[0].rotation.y=frame===4?PI-angles[4]-.075:angles[frame]
    hinges[1].rotation.y=-angles[frame]
  }
}

export function buildForest(scene,art,camera){
  const random=randomStream()
  const sun=new T.DirectionalLight(0xffe3ad,3.8)
  sun.position.set(.78,.85,-.28)
  scene.add(sun,new T.HemisphereLight(0xe4f0ff,0xa5ad83,1.45))
  meadow(scene,random)
  grove(scene,random)
  const leaves=canopy(scene,art,random)
  const fly=monarch(scene,art)
  return {camera,update(t,pose){
    leaves.forEach((layer,i)=>{
      layer.position.x=.46*sin(t*1.22-i*.8)+.19*sin(t*2.61+i)
      layer.position.y=.23*sin(t*1.94-i)
    })
    fly(pose.butterfly)
  }}
}
