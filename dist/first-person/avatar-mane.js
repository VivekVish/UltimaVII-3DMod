import * as T from 'three'

const {abs,sin,cos,PI,max,min,floor}=Math
const {clamp,lerp,smoothstep}=T.MathUtils
const V=T.Vector3
function randomStream(seed){
  return ()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
}

// Eight different swatches across the same texture. Individual fibres
// have their own bend, length and pigment. The high-density swatches
// line the scalp; the most open ones break up the silhouette.
const swatch=128,height=512,width=8*swatch
let pixels
function paintFibres(){
  const data=new Uint8Array(width*height*4)
  const random=randomStream(1783)
  // Give the empty texels a neutral pigment, too. Bilinear filtering
  // at the edges of a strand should never mix in black.
  for(let p=0;p<data.length;p+=4){
    data[p]=133;data[p+1]=128;data[p+2]=113
  }
  for(let card=0;card<8;card++){
    const dense=card===0,loose=card>=6
    const count=dense?280:loose?31:89
    for(let i=0;i<count;i++){
      const origin=2*random()-1
      const drift=random()-.5,phase=random()*6.28
      const tone=.27+.43*random()+.107*cos(origin*14+card)+.053*cos(origin*38-card)
      const length=1-(dense?.09:loose?.29:.22)*random()
      const start=(dense?.012:.044)*random()
      const bias=2+random()*4
      const radius=(dense?1.84:loose?1.05:1.24)+.5*random()
      for(let y=floor(start*height);y<length*height;y++){
        const t=y/height
        const v=(t-start)/(length-start)
        const taper=smoothstep(v,0,.038)*(1-smoothstep(v,.78,1))
        const f=origin*(dense?.93:.68)+.07*sin(8*t+3*origin+card)
          +drift*(loose?.52:.28)*v+.055*sin(v*bias+phase)
        const x=(1+f)*swatch*.5
        const r=radius*(.06+.94*taper)
        const h=tone*(.91+.09*sin(t*15+phase))
        for(let j=max(1,floor(x-r));j<=min(swatch-2,x+r);j++){
          const a=clamp(r-abs(j-x)+.5,0,1)
          const p=4*(y*width+swatch*card+j)
          data[p]=lerp(data[p],255*h,a)
          data[p+1]=lerp(data[p+1],255*h*(.88+.12*h),a)
          data[p+2]=lerp(data[p+2],255*h*(.7+.3*h),a)
          data[p+3]=lerp(data[p+3],255,a)
        }
      }
    }
  }
  return data
}

// The inventory and world share the immutable atlas pixels, with a
// separate GPU texture lifetime for each figure.
function strandMap(){
  pixels??=paintFibres()
  const map=new T.DataTexture(pixels,width,height)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

export function maneSurface(){
  const surface=new T.MeshStandardMaterial({
    map:strandMap(),vertexColors:true,alphaTest:.036,
    transparent:true,forceSinglePass:true,
    roughness:.61,side:T.DoubleSide
  })
  // Two shifted Kajiya-Kay lobes. The narrow reflection follows the
  // strand direction and the wider one picks up the hair pigment. Use
  // the light passed by Three so occlusion and falloff reach both.
  surface.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 fibre; varying vec3 directionAlong;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ndirectionAlong=mat3(modelViewMatrix)*fibre;')
    shader.fragmentShader='varying vec3 directionAlong;\n'+shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>',`
        #include <lights_physical_pars_fragment>
        void lightFibre(const in IncidentLight light,const in vec3 p,const in vec3 N,
            const in vec3 V,const in vec3 coat,const in PhysicalMaterial m,inout ReflectedLight sum) {
          RE_Direct(light,p,N,V,coat,m,sum);
          vec3 H=normalize(V+light.direction);
          float t=dot(H,normalize(directionAlong));
          float facing=saturate(dot(N,light.direction));
          float grain=smoothstep(.012,.5,m.diffuseColor.r);
          float glow=pow(saturate(1.-pow2(t-.13)),12.);
          float glint=pow(saturate(1.-pow2(t+.057)),46.);
          vec3 lobes=.22*m.diffuseColor*glow+vec3(.09,.083,.068)*glint;
          sum.directSpecular+=light.color*(.18+.82*facing)*grain*lobes;
        }
        #undef RE_Direct
        #define RE_Direct lightFibre
      `)
  }
  return surface
}

// Measurements in millimetres in the male portrait's bind pose. The
// contour passes above the brows, dips in front of the ear and follows
// the occipital bone down to the nape.
export function cropLine(angle){
  const a=abs(angle)*180/PI
  return 842+5*smoothstep(a,6,29)-34*smoothstep(a,30,53)
    -40*smoothstep(a,58,70)+25*smoothstep(a,70,84)
    -85*smoothstep(a,97,137)-13*smoothstep(a,142,174)
}

// Scalp radii sampled from front to back at 30 degree intervals.
// The ear itself is excluded so short strands grow behind it.
const profile=[
  [680,81,75,66,65,69,77,81],
  [710,85,81,73,68,71,76,79],
  [729,92,86,83,74,77,83,87],
  [744,98,94,85,78,82,93,98],
  [760,105,100,86,80,88,101,106],
  [785,112,107,87,82,94,107,113],
  [815,111,104,86,84,95,109,113],
  [834,107,101,85,84,94,106,110],
  [850,102,96,82,81,89,100,103],
  [866,91,84,74,73,79,89,92],
  [879,76,70,62,61,66,75,78],
  [888,62,56,50,49,54,61,64],
  [895,44,41,37,37,40,45,48],
  [900,26,25,23,24,27,29,31],
  [904,0,0,0,0,0,0,0]
]
function scalp(angle,y,lift){
  const col=clamp(abs(angle)*6/PI,0,5.9999),i=floor(col)+1
  let j=1
  while(j<profile.length-1&&profile[j][0]<y)j++
  const a=profile[j-1],b=profile[j],u=col-i+1
  const r=lerp(lerp(a[i],a[i+1],u),lerp(b[i],b[i+1],u),(y-a[0])/(b[0]-a[0]))
  return new V(sin(angle)*(r+lift),y,cos(angle)*(r+lift))
}

const tones=[
  [0xad824c,0xb38852,0xbb925e],
  [0xe2b46a,0xc9a36b,0xe1bf85,0xeac889],
  [0xffe9b4,0xf9d996,0xf8d99d]
]

export function cropGeometry({head,portrait}){
  const random=randomStream(3271)
  const position=[],uv=[],color=[],index=[],normal=[],fibre=[]
  const pigment=new T.Color(),radial=new V(),side=new V(),out=new V()
  const centerY=portrait.position.y-.752
  // A curved, tapered strip for a cluster of hairs. Overlay the dark
  // foundation with smaller, more widely spaced sunlit strands.
  function lock(points,layer,width,strength=1,opacity=1,top=false){
    const core=layer===0,fine=layer===3,light=layer===2
    const path=new T.CatmullRomCurve3(points),phase=random()*2*PI
    const card=core||fine?0:light?6+floor(2*random()):1+floor(5*random())
    const flip=random()>.5,roll=(random()-.5)*(core?.15:.88)
    const palette=tones[min(layer,2)]
    pigment.setHex(palette[floor(random()*palette.length)])
    const tint=strength*(.85+.32*random()),cols=fine?1:2
    const rows=(points.length-1)*((top?3:2)-(fine?1:0))
    const first=position.length/3
    for(let j=0;j<=rows;j++){
      const v=j/rows,p=path.getPoint(v),along=path.getTangent(v)
      radial.set(p.x*1.18,p.y-800,p.z).normalize()
      side.crossVectors(along,radial).normalize()
      side.applyAxisAngle(along,roll+.24*sin(v*6+phase))
      out.crossVectors(side,along).normalize()
      const taper=1-smoothstep(v,core?.67:.49,1)
      const scale=width*(.14+.86*smoothstep(v,0,.31))*taper
      const fade=top?smoothstep(p.y-cropLine(Math.atan2(p.x,p.z)),-2,23):1
      const shade=(.55+.45*fade)*tint*(.43+.59*smoothstep(v,0,.56))*(1-.09*v)
      for(let i=0;i<=cols;i++){
        const s=2*i/cols-1,flat=s*scale,lift=(1-s*s)*.14*scale
        position.push(
          .001*(p.x+side.x*flat+out.x*lift)-head.pivot.x,
          .001*(p.y+side.y*flat+out.y*lift)+centerY,
          .001*(p.z+side.z*flat+out.z*lift)+portrait.position.z)
        fibre.push(along.x,along.y,along.z)
        for(const d of ['x','y','z'])normal.push(lerp(out[d],radial[d],.52)+s*.24*side[d])
        const c=shade*(1-(fine?0:.23)*s*s)
        const alpha=fade*opacity*(core?1-.5*s*s:light?.67:fine?.6:.96-.73*s*s)
          *smoothstep(v,0,top?.34:.15)*(1-smoothstep(v,.76,1))
        color.push(c*pigment.r,c*pigment.g,c*pigment.b,alpha)
        const tx=.5+(fine?.026:.492)*s
        uv.push((card+(flip?1-tx:tx))/8,v)
        if(i&&j){
          const d=first+j*(cols+1)+i,b=d-cols-2
          index.push(b,b+1,d-1,b+1,d,d-1)
        }
      }
    }
  }

  // Comb the short sides diagonally back. Along the lower edge the
  // locks lie progressively flatter and closer to the tapered neckline.
  for(const k of [-1,1])for(let layer=0;layer<4;layer++){
    const count=[88,280,134,69][layer]
    for(let i=0;i<count;i++){
      const angle=lerp(.48,PI,(i+random())/count)
      const edge=cropLine(angle),range=887-edge
      const end=edge+(random()**1.15)*range*.84+1
      const fullness=smoothstep(end-edge,5,64)
      const root=min(897,end+17+random()*20+fullness*28)
      const sweep=(.03+.185*random())*smoothstep(angle,.48,1.11)*(1-smoothstep(angle,2.2,PI))
      const reach=(layer===0?3:4+random()*3.5)*(.45+.74*fullness)
      const points=[]
      for(let m=0;m<5;m++){
        const t=m/4,a=angle-sweep*(1-t)
        const y=lerp(root,end,t)
        points.push(scalp(k*a,y,reach*sin(t*2.3)-1.5*(1-t)))
      }
      lock(points,layer,[6,1.6+random()*2,.8+random()*1.6,.21][layer],.44+.3*fullness,.17+.83*fullness)
    }
  }

  // Sweep the top diagonally back in overlapping sections. Give the
  // forelock a little more lift, with a broken edge along the brow.
  for(let layer=0;layer<4;layer++){
    const count=[58,179,114,126][layer]
    for(let i=0;i<count;i++){
      const x=lerp(-72,72,(i+random())/count)
      const edge=(x/72)**2
      const row=random()
      const front=smoothstep(row,.58,.89)
      const z=lerp(-32,101,min(1,row*1.34))*(1-.47*edge)+front*(2*sin(x*.2)+random()*5-2.5)
      const sweep=-22+random()*24-10*x/72-21*front+7*sin(.08*x+3*row)
      const length=49+random()*27-11*front
      const lift=(layer===0?9:10+7*random())*(1-.4*edge)+front*(7+random()*10)*(1-.72*edge)+2*cos(x*.158)
      const points=[]
      for(let j=0;j<=5;j++){
        const t=j/5
        const px=x+(sweep*t-6*front*sin(t*t*PI))*smoothstep(x,-78,-18)
        const pz=z-length*t+front*(18+4*sin(x*.11))*sin(t*PI)
        const y=903-.0066*px*px-.0056*pz*pz-7*(1-front)*sin(t*PI)*smoothstep(-pz,25,82)
        const h=(lift-4*(1-front))*sin(t*2.89)+front*9*(1-edge)*sin(t*PI)
        points.push(new V(px,y+h-6*(1-t)-2*front,pz))
      }
      lock(points,layer,[10,3+random()*4,1.4+random()*3,.21+.15*random()][layer],.86,1,true)
    }
  }
  // A handful of loose groups over the forehead.
  for(let i=0;i<14;i++){
    const x=-55+111*i/13
    const edge=(x/58)**2
    const dir=x<-35?-1:1
    const arc=random()*17+5+4*sin(i*1.34)
    const span=9+random()*22
    for(let j=0;j<11;j++){
      const offset=random()*8-4
      const points=[]
      for(let m=0;m<5;m++){
        const t=m/4
        const px=x+dir*span*(t-.62)+offset
        const y=878+arc*.5-edge*16-(31+arc+random()*4)*t*t
        const z=78+33*sin(t*1.78)-.0051*px*px+random()*5
        points.push(new V(px,y,z))
      }
      lock(points,j<2?1:j<5?2:3,j<2?1.65:j<5?.93:.21,.7)
    }
  }
  for(let i=0;i<89;i++){
    const x=random()*121-60
    const edge=(x/61)**2
    const z=106-.0065*x*x
    const y=841+random()*6-5*edge
    const span=lerp(12,33,random())*smoothstep(x,-71,-10)
    const lead=4+random()*10
    const height=11+random()*16-7*edge
    const points=[new V(x,y,z-4),new V(x-.27*span,y+10,z+lead*.47),
      new V(x-.63*span,y+28,z+lead*.7-4),new V(x-span,y+height+21,z-17),
      new V(x-span*1.3,y+height+32-13*edge,z-36)]
    lock(points,i%3?3:2,i%3?.22:1.26,.77)
  }
  // Blend the crown into the grain at the back.
  for(let i=0;i<134;i++){
    const x=lerp(-64,64,random()),z=lerp(-19,21,random())
    const points=[]
    const reach=72+random()*24
    for(let j=0;j<=4;j++){
      const u=j/4,px=x-8*u,pz=z-reach*u
      const y=900-.0059*px*px-.00465*pz*pz+(18-abs(x)*.09)*sin(u*2.67)
      points.push(new V(px,y,pz))
    }
    lock(points,i%3?1:2,1.7+random()*3,.78)
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(color,4))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('fibre',new T.Float32BufferAttribute(fibre,3))
  g.normalizeNormals()
  return g
}

