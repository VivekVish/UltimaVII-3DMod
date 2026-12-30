import * as T from 'three'
import {mappedTree,isSilverleaf,silverleafGlow} from './trees-horizon.js'
import {waterUniforms} from './water.js'
import {distantProjection} from './distant-projection.js'

// Beyond the live scene, use the original terrain to extend the ground
// to the foot of the skyline. The chase camera can trail by 33 tiles.
// Leave room for that offset and 16 tiles of travel between surveys.
const span=320,step=2,n=span/step,row=n+1
const colours=new Uint8Array(1024)
for(const id of [2,7,8,13,14,15,19,20,26,30,64,65,84,112,384,985,1008,1009])colours[id]=1
for(const id of [5,12,48,180,182,183,195,196,197,279,390,395,396,531,
  905,924,925,928,931,969,983])colours[id]=2
colours.fill(2,49,64)
for(const id of [181,306,310,327,328,332,453,631,670,674,683,922,932])colours[id]=3
colours.fill(3,134,146)
for(const id of [10,28,111])colours[id]=4
colours.fill(4,118,134)
for(const id of [1,16,17,18,21,23,24,25,29,67,150])colours[id]=5
for(const id of [22,113,114,115,116,117,149,321,323])colours[id]=6
colours.fill(7,85,110)
const palette=[[.146,.194,.069],[.008,.033,.064],[.176,.151,.135],
  [.038,.091,.044],[.474,.302,.135],[.262,.204,.141],[.074,.097,.036],[.16,.11,.065]]

// Three ridged noise bands, one period per world map. Mixing folds of
// different widths avoids regular sine waves along the mountain chain.
function noise(x,z,mask){
  let h=Math.imul(x&mask,1597334677)^Math.imul(z&mask,3812015801)
  h=Math.imul(h^(h>>>16),0x45d9f3b)
  return (h^(h>>>16))/2147483648
}
function fold(x,z,scale){
  const u=x*scale/3072,v=z*scale/3072,i=Math.floor(u),j=Math.floor(v),mask=scale-1
  const a=u-i,b=v-j
  const low=noise(i,j,mask)*(1-a)+noise(i+1,j,mask)*a
  const high=noise(i,j+1,mask)*(1-a)+noise(i+1,j+1,mask)*a
  return Math.abs(low*(1-b)+high*b)
}

function survey(mesh,x,z,read,relief){
  const packed=read.packed??read
  const g=mesh.geometry,forest=mesh.getObjectByName('Aerial tree line').geometry
  const roots=forest.attributes.root
  let count=0
  const {position,tint}=g.attributes
  const chart=mesh.material.uniforms.topography.value,data=chart.image.data
  for(let j=0,k=0;j<=n;j++)for(let i=0;i<=n;i++,k++){
    const u=x-span/2+i*step,v=z-span/2+j*step
    let red=0,green=0,blue=0,rock=0,wood=0,wet=0,tree=false
    for(let dz=0;dz<step;dz++)for(let dx=0;dx<step;dx++){
      const tile=packed((u+dx+3072)%3072,(v+dz+3072)%3072),id=tile&1023
      const kind=colours[id]||0
      const c=palette[kind]
      red+=c[0];green+=c[1];blue+=c[2]
      if(kind===2)rock++
      else if(kind===3){
        wood++
        if(!tree&&mappedTree(id)){
          const pine=id===306||id===327||id===310
          const scale=1+.235*noise(u,v,1023)
          const offset=id===453?0:id===306?1:id===631?1.5:.5
          const height=(id===306?9.2:pine?7.2:5.8)*scale
          roots.setXYZW(count++,u+dx-offset,v+dz-offset,(pine?2.18:-2.53)*scale,
            isSilverleaf(id,tile>>10)?-height:height)
          tree=true
        }
      }
      else if(kind===1)wet++
    }
    const ridge=rock?17.8-10*fold(u,v,128)-5*fold(u,v,512)-3*fold(u,v,1024):0
    const brush=wood?1.1+.6*noise(u,v,1023):0
    relief[k]=Math.max(0,(ridge*rock+brush*wood+.24*(4-wet-rock-wood))*.25)
    // R stores the smoothed elevation, G water, B exposed rock,
    // A vegetation cover with the strongest shade under a tree.
    data[k*4+1]=wet*255/4
    data[k*4+2]=rock*255/4
    data[k*4+3]=tree?255:wood*27
    position.setXYZ(k,u,relief[k],v)
    tint.setXYZ(k,red*.25,green*.25,blue*.25)
  }
  // Preserve sharp granite rims but soften the steps into a valley.
  // Also store height for the sun visibility test in the vertex shader.
  for(let j=1;j<n;j++)for(let i=1;i<n;i++){
    const k=j*row+i
    const sides=relief[k-1]+relief[k+1]+relief[k-row]+relief[k+row]
    const corners=relief[k-row-1]+relief[k-row+1]+relief[k+row-1]+relief[k+row+1]
    // Attenuate near the waterline so waves never climb the cliff.
    const shore=1-data[k*4+1]/255
    const height=(12*relief[k]+2*sides+corners)/24*shore*shore*shore
    position.setY(k,height)
    data[k*4]=Math.round(height*14)
  }
  forest.instanceCount=count
  if(count){
    roots.clearUpdateRanges()
    roots.addUpdateRange(0,count*4)
    roots.needsUpdate=true
  }
  chart.needsUpdate=position.needsUpdate=tint.needsUpdate=true
  g.computeVertexNormals()
}

// The on-foot tree line is hidden on ships. One low-detail crown per
// occupied sample keeps forests in their actual places at altitude. The
// pointed and rounded crowns share a single draw call and depth range.
function canopy(params) {
  const geometry=new T.InstancedBufferGeometry().copy(
    new T.CylinderGeometry(0,1,1,10,8,true).translate(0,.5,0))
  // x and z anchor the root, then signed radius (positive for pines)
  // and signed height (negative for Silverleaf).
  const root=new T.InstancedBufferAttribute(new Float32Array(row*row*4),4)
  geometry.setAttribute('root',root)
  const material=new T.ShaderMaterial({
    uniforms:params,transparent:true,
    vertexShader:`
      attribute vec4 root;
      varying vec3 p;
      varying float height,pine,fade,silver;
      uniform float flight;
      uniform sampler2D noiseTex;
      ${distantProjection}
      void main(){
        pine=step(0.,root.z);
        silver=step(root.w,0.);
        height=position.y;
        // Fold alternating tiers outwards, leaving notches between boughs.
        float width=1.-height;
        float rim=sqrt(max(0.,1.-(2.*height-1.)*(2.*height-1.)));
        float flare=1.-.22*cos(height*25.13);
        vec2 offset=position.xz/max(.01,width)*mix(rim,width*flare,pine);
        vec2 sampleAt=root.xy*.019+offset*.026+height*.14;
        float radius=texture2D(noiseTex,sampleAt).r;
        float lift=texture2D(noiseTex,sampleAt.yx+.5).r;
        p=vec3(root.x,abs(root.w)*(.067+height*.933),root.y);
        p.xz+=abs(root.z)*offset*(.55+.94*radius);
        p.y+=(lift-.5)*mix(1.2,.64,pine)*length(offset);
        float range=length(root.xy-cameraPosition.xz);
        fade=flight*(1.-smoothstep(84.,109.,range));
        gl_Position=projectDistant(p);
      }`,
    fragmentShader:`
      varying vec3 p;
      varying float height,pine,fade,silver;
      uniform sampler2D noiseTex;
      uniform vec3 sun,haze;
      uniform float day,overcast;
      void main(){
        vec3 face=normalize(cross(dFdx(p),dFdy(p)));
        float d=length(p-cameraPosition);
        float detail=texture2D(noiseTex,(p.xz+p.y*vec2(.5,.52))*.029).r;
        float holes=texture2D(noiseTex,(p.zx+p.y*vec2(.74,-1.63))*.011).r;
        if(fade<.01||detail+.7*holes<.52)discard;
        vec3 needles=mix(vec3(.081,.132,.038),vec3(.037,.097,.054),pine);
        float light=.32+max(.0,dot(sun,face))*(1.-overcast);
        vec3 tint=needles*light*(.46+height)*(.16+1.66*detail);
        float mist=smoothstep(33.,123.,d-.64*p.y);
        float ambient=.065+.935*day;
        vec3 air=mix(haze,vec3(.19,.317,.432)*ambient,.36);
        float clear=(1.-mist*.62)*(.88-.39*overcast);
        vec3 color=tint*ambient;
        if(silver>.5)color=${silverleafGlow}*(.32+.96*detail)*(.6+.72*height);
        gl_FragColor=vec4(mix(air,color,clear),fade);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Aerial tree line'
  mesh.frustumCulled=false
  mesh.renderOrder=1
  return mesh
}

// Continue the sea under the edge of the survey without stretching a
// coastline. This annulus only shows through in open-water directions
// and shares the azimuth samples of the main skyline.
function oceanHorizon(params){
  const material=new T.ShaderMaterial({
    uniforms:params,transparent:true,depthWrite:false,side:T.BackSide,
    vertexShader:`
      varying vec2 bearing;
      void main(){
        bearing=position.xy;
        vec3 ray=vec3(bearing.x,-cameraPosition.y,bearing.y);
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray*.09,1.);
      }`,
    fragmentShader:`
      varying vec2 bearing;
      uniform sampler2D skyline;
      uniform vec3 haze;
      uniform float day,flight,overcast;
      void main(){
        float angle=atan(bearing.y,bearing.x)*.15915494+.00390625;
        vec2 coast=texture2D(skyline,vec2(angle,.5)).gb;
        float open=1.-smoothstep(.04,.57,coast.x+.47*coast.y);
        float farSea=1.-smoothstep(84.,312.,length(bearing));
        vec3 colour=mix(haze,vec3(.113,.215,.287)*(.065+.935*day),.53);
        gl_FragColor=vec4(colour,open*farSea*flight*(1.-overcast*.61));
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(new T.RingGeometry(72,314,96),material)
  mesh.name='Ocean horizon'
  mesh.frustumCulled=false
  mesh.renderOrder=-1
  return mesh
}

function landscape(params) {
  const geometry=new T.PlaneGeometry(span,span,n,n)
  geometry.setAttribute('tint',new T.BufferAttribute(new Float32Array(row*row*3),3))
  const topography=new T.DataTexture(new Uint8Array(row*row*4),row,row)
  topography.magFilter=topography.minFilter=T.LinearFilter
  const material=new T.ShaderMaterial({
    uniforms:{...params,...waterUniforms,topography:{value:topography}},
    transparent:true,
    vertexShader:`
      attribute vec3 tint;
      varying vec3 p,n,c;
      varying vec2 grid;
      varying float sunlit;
      uniform sampler2D topography,noiseTex;
      uniform vec3 sun;
      const float cell=1./${row}.;
      ${distantProjection}
      float height(vec2 at){return texture2D(topography,at).r*(255./14.);}
      void main(){
        p=position;
        n=normal;
        c=tint;
        grid=(vec2(uv.x,1.-uv.y)*${n}.+.5)*cell;
        // Cast the surrounding ridgeline onto the slopes, valleys and inlets.
        float cliff=texture2D(topography,grid).b;
        vec2 jitter=vec2(texture2D(noiseTex,p.xz*.029).r,texture2D(noiseTex,p.zx*.038).r);
        p.xz+=1.2*(jitter-.5)*cliff;
        vec2 ray=sun.xz*cell*.5;
        float cover=height(grid+ray*4.)-p.y-4.*sun.y;
        cover=max(cover,height(grid+ray*9.)-p.y-9.*sun.y);
        cover=max(cover,height(grid+ray*16.)-p.y-16.*sun.y);
        cover=max(cover,height(grid+ray*25.)-p.y-25.*sun.y);
        float shade=texture2D(topography,grid).a;
        shade=max(shade,.88*texture2D(topography,grid+ray*3.).a);
        shade=max(shade,.63*texture2D(topography,grid+ray*6.).a);
        sunlit=(1.-smoothstep(-.35,2.2,cover))*(1.-.93*shade);
        gl_Position=projectDistant(p);
      }`,
    fragmentShader:`
      varying vec3 p,n,c;
      varying vec2 grid;
      varying float sunlit;
      uniform sampler2D noiseTex,topography,spectrum;
      uniform vec3 haze,sun;
      uniform float day,overcast,flight,clock;
      float field(vec2 p){return texture2D(noiseTex,p/256.).r;}
      vec3 terrain(vec3 mask,float grain,float direct,float mottling){
        vec3 face=normalize(cross(dFdx(p),dFdy(p)));
        vec2 ledge=p.xz+vec2(.58,-.81)*p.y;
        float fold=field(ledge*.42);
        vec3 grit=texture2D(spectrum,ledge*.152).rgb-.5;
        float rock=smoothstep(.05,.6,mask.g+.048*p.y);
        float canopy=smoothstep(.013,.43,mask.b+.16*(fold-.45));
        float fragments=field(ledge*6.+grit.rg*.96);
        float cut=smoothstep(.26,.78,.38*grain+.32*fold+.18*(grit.b+.5)+.29*fragments);
        vec3 norm=normalize(mix(normalize(n),face,.32*rock)+
          grit*(.17+.29*rock+.42*canopy)+vec3(grain-.5,fold-.5,fragments-.5)*rock*.46);
        float bright=max(0.,dot(sun,norm));
        float frost=smoothstep(15.,19.5,p.y+2.7*grain)*smoothstep(.42,.81,norm.y);
        vec3 granite=mix(vec3(.085,.071,.064),vec3(.238,.218,.188),cut);
        granite=mix(granite,vec3(.92,.94,1.),frost);
        vec3 base=mix(c,granite,rock);
        base=mix(base,vec3(.043,.092,.048),.87*canopy);
        base*=.44+.58*mottling+.28*grain+.28*cut;
        base*=max(.15,1.+canopy*(1.3*grit.b+grain-.81));
        vec3 light=vec3(.27,.35,.51)*(.65+.49*norm.y)+vec3(1.,.84,.63)*bright*direct;
        return base*light;
      }
      vec3 sea(vec3 ray,float wet,float direct){
        vec2 texel=vec2(2./${row}.,0.);
        float adjacent=texture2D(topography,grid+texel).g+texture2D(topography,grid-texel).g+
          texture2D(topography,grid+texel.yx).g+texture2D(topography,grid-texel.yx).g;
        float shelf=1.-smoothstep(.42,1.,adjacent*.25*wet);
        // Use the same wave phases, axes and clock as the near water.
        vec2 uv=p.xz*vec2(1.,-1.);
        mat2 turn=mat2(.76,.65,-.65,.76);
        vec3 a=texture2D(spectrum,uv*.042+clock*vec2(.013,-.065)).rgb;
        vec3 b=texture2D(spectrum,turn*uv*.076+clock*vec2(-.018,.081)).rgb;
        vec2 slope=(a.rg-.5)*vec2(.18,.385)+transpose(turn)*(b.rg-.5)*.21;
        vec3 norm=normalize(vec3(slope.x,1.,-slope.y));
        float crest=a.b*.61+b.b*.39;
        float sparkle=max(dot(reflect(ray,norm),sun),0.);
        float shine=(pow(sparkle,220.)*3.1+pow(sparkle,30.)*.19)*direct*
          (1.-smoothstep(86.,113.,length(p.xz-cameraPosition.xz)));
        float foam=(1.-smoothstep(.52,.85,wet))*smoothstep(.27,.75,crest);
        float fresnel=pow(1.-clamp(dot(-ray,norm),0.,1.),4.);
        vec3 deep=vec3(.006,.027,.059);
        vec3 shoal=vec3(.025,.15,.131);
        vec3 water=mix(deep,shoal,shelf)*(.55+crest)*(.51+.49*sunlit);
        water+=vec3(.18,.33,.46)*(.074+fresnel*.59);
        return water+vec3(1.,.8,.54)*shine+vec3(.4,.51,.65)*foam;
      }
      void main(){
        vec3 ray=normalize(p-cameraPosition);
        float d=length(p-cameraPosition);
        float distanceXZ=length(p.xz-cameraPosition.xz);
        float mottling=field(p.xz*.082);
        float grain=field(p.xz*4.5+vec2(.67,-.58)*p.y*4.);
        vec2 drift=(vec2(grain,mottling)-.5)*.0026;
        vec3 mask=texture2D(topography,grid+drift).gba;
        float wet=(mask.r+.14*(grain-.5))*(1.-smoothstep(.18,1.4,p.y+.51*(grain-.5)));
        float direct=sunlit*(1.-overcast*.78);
        float ambient=.065+.935*day;
        // Keep derivatives for the rock grain and wave mip levels
        // continuous across pixels that straddle the waterline.
        vec3 colour=mix(terrain(mask,grain,direct,mottling),
          sea(ray,wet,direct),smoothstep(.35,.54,wet));
        float mist=smoothstep(33.,123.,d+9.*(mottling-.5)-.64*p.y);
        float marine=.195*smoothstep(30.,70.,d)*(1.-smoothstep(75.,109.,d))*smoothstep(.37,.9,wet);
        float clear=(1.-mist*.62-marine)*(.88-.39*overcast);
        float alpha=flight*(1.-smoothstep(89.,111.,distanceXZ+4.*(mottling-.5)));
        vec3 air=mix(haze,vec3(.19,.317,.432)*ambient,.36);
        gl_FragColor=vec4(mix(air,colour*ambient,clear),alpha);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Aerial landscape'
  mesh.add(canopy(params),oceanHorizon(params))
  mesh.frustumCulled=false
  return mesh
}

export function airscape(background,params,read) {
  let mesh,x,z,relief
  return (state,active)=>{
    if(!active||!read||state.map||!background.isScene){
      if(mesh)mesh.visible=false
      return
    }
    if(!mesh){
      background.add(mesh=landscape(params))
      relief=new Float32Array(row*row)
    }
    mesh.visible=true
    if(x!=null&&Math.abs(x-state.x)<16&&Math.abs(z-state.y)<16)return
    x=state.x&~1;z=state.y&~1
    survey(mesh,x,z,read,relief)
  }
}
