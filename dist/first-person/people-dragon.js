// Black Gate's dragon, shape 504. The original is a four-legged, wingless
// serpent with a gold belly, silver horns, green eyes and a coiled tail.
import * as T from 'three'
import {stepFoot,legSolver} from './people-stance.js'
import {offeredGem} from './ether-gem.js'

const {PI,abs,sin,cos,max,min}=Math
const {clamp,lerp,damp}=T.MathUtils
const ruby=0x992921,blood=0x591622,red=0xbb4526,ember=0xc3642c,brass=0xb87829
const horn=0xd7d6cd,ivory=0xf3e7c4,talon=0x79695b,coal=0x130d11,throat=0x521123
const rust=0x752923,oxblood=0x431219
const sides=[-1,1]

// A small periodic volume cuts irregular, rounded scales through the
// curved snout and toes. Neighbouring pieces share the same relief even
// across a change of projection. Build it once for live and fallen skins.
let hide
function hideVolume(){
  if(hide)return hide
  const cells=6,stride=8,width=cells*stride
  const sites=new Float32Array(cells**3*4),data=new Uint8Array(width**3*4)
  let seed=504
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  for(let i=0;i<sites.length;i++)sites[i]=.14+.72*random()
  // Wrap the sampling sites but keep distance in the unwrapped lattice.
  let index=0
  for(let z=0;z<width;z++)for(let y=0;y<width;y++)for(let x=0;x<width;x++){
    const u=(x+.5)/stride,v=(y+.5)/stride,w=(z+.5)/stride
    const a=Math.floor(u),b=Math.floor(v),c=Math.floor(w)
    let nearest=8,second=8,site=0
    for(let k=c-1;k<=c+1;k++)for(let j=b-1;j<=b+1;j++){
      const row=((k+cells)%cells*cells+(j+cells)%cells)*cells
      for(let i=a-1;i<=a+1;i++){
        const p=4*(row+(i+cells)%cells)
        const d=(i+sites[p]-u)**2+(j+sites[p+1]-v)**2+(k+sites[p+2]-w)**2
        if(d<nearest){second=nearest;nearest=d;site=p}
        else if(d<second)second=d
      }
    }
    const distance=Math.sqrt(nearest)
    data[index++]=255*min(1,2.1*(Math.sqrt(second)-distance))
    data[index++]=255*sites[site+3]
    data[index++]=255*(1-min(1,distance))
    data[index++]=255*random()
  }
  hide=new T.Data3DTexture(data,width,width,width)
  hide.wrapS=hide.wrapT=hide.wrapR=T.RepeatWrapping
  hide.magFilter=T.LinearFilter
  hide.minFilter=T.LinearMipmapLinearFilter
  hide.generateMipmaps=true
  hide.needsUpdate=true
  return hide
}

// The overlapping scales run along the body, narrowing into the tail.
// Use the bind position for the smaller pebbled scales of muzzle and feet.
function scales(heat,gaze={value:new T.Vector2()},jewel={value:0}){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.5})
  m.onBeforeCompile=s=>{
    s.uniforms.dragonHeat=heat
    s.uniforms.dragonGaze=gaze
    s.uniforms.gemLight=jewel
    s.uniforms.dragonHide={value:hideVolume()}
    const varying='varying vec3 vellum,armor;\n'
    s.vertexShader=varying+`
      attribute vec3 scaleUV;
      #ifndef USE_SKINNING
        attribute vec3 scalePosition;
      #endif
    `+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      armor=scaleUV;
      #ifdef USE_SKINNING
        vellum=position;
      #else
        vellum=scalePosition;
      #endif
    `)
    s.fragmentShader=varying+`
      uniform vec4 dragonHeat;
      uniform vec2 dragonGaze;
      uniform float gemLight;
      uniform highp sampler3D dragonHide;
      float mottled(vec2 p){
        vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float eyes=step(vColor.r*1.6+.01,vColor.g);
      vec3 pt=vellum;
      float body=step(.5,armor.z);
      vec2 uv=mix(vec2(31.*pt.x+24.*pt.z,31.*pt.y-18.*pt.z),armor.xy*vec2(1.93,1.61),body);
      // Wrap the overlapping muscles and scutes as one surface,
      // without stretching a planar texture along the outer thigh.
      float coverage=1.;
      if(armor.z>0. && armor.z<.5){
        coverage=smoothstep(.008,.031,length(pt.xz)/armor.x);
        uv=vec2(atan(pt.x,pt.z)*armor.x,pt.y*19.);
      }
      float pixel=length(fwidth(uv));
      float fade=1.-smoothstep(.29,1.15,pixel);
      float ivory=smoothstep(.31,.55,vColor.b/max(.001,vColor.r));
      float oral=1.-step(.5,abs(armor.z+1.));
      float horn=step(armor.z,-1.5);
      float skin=(1.-ivory)*smoothstep(.02,.12,vColor.r)*(1.-eyes)*(1.-oral)*(1.-horn);
      // Keep the finer facial scales from aliasing at conversation distance.
      float facial=step(armor.z,.0)*smoothstep(1.34,1.68,pt.z);
      // Softer folds between the larger, overlapping dorsal plates.
      // Fine surface grain is filtered in all three axes while moving.
      vec4 pores=texture(dragonHide,pt*vec3(9.3,11.5,8.7));
      vec4 pebble=texture(dragonHide,pt*vec3(3.73,4.91,3.38)+.041*sin(pt.zxy*54.));
      vec4 mottles=texture(dragonHide,pt*vec3(.88,1.43,.93));
      float textureWeight=fade*skin*coverage;
      vec2 q=uv+.107*sin(uv.yx*1.32)+.228*sin(uv.yx*.77)+.038*sin(3.1*uv.yx+uv);
      q+=.084*(mottles.rb-.45)+.044*(pebble.rb-.45);
      float row=floor(q.y);
      vec2 cell=fract(q+vec2(.5*mod(row,2.),0.))-vec2(.5,0.);
      float arc=cell.y-.49*pow(2.*abs(cell.x),1.66);
      if(arc<0.){
        cell.x+=cell.x<0.? .5 : -.5;
        cell.y+=1.;
        row-=1.;
      }
      float mottling=mottled(vec2(floor(q.x+.5*mod(row,2.)),row));
      float rim=cell.y-.49*pow(2.*abs(cell.x),1.66);
      float seam=1.-smoothstep(.013,.17+.36*pixel,rim);
      float shine=1.-smoothstep(.005,.13+.22*pixel,abs(rim-.185));
      float bulge=1.-smoothstep(.03,.63,length(vec2(cell.x,.69*(cell.y-.48))));
      float keel=1.-smoothstep(.01,.17,abs(cell.x+.065*(cell.y-.5)));
      float relief=.34*bulge+.15*shine+.24*keel*bulge-.5*seam-.26;
      float ventral=smoothstep(1.14,1.79,armor.z);
      float sternum=abs(armor.x-14.);
      // Broad transverse plates on the dewlap. Each bevel runs into a
      // narrow shadow where the next plate overlaps it.
      float line=fract(armor.y*.93+.21*sternum+.021*cos(sternum*2.9)+.024*pebble.b);
      float band=smoothstep(.006,.18,line)*(1.-smoothstep(.68,1.,line));
      float bevel=1.-smoothstep(.01,.115,abs(line-.19));
      float belly=.48*band-.44+.23*bevel+.048*cos(sternum*16.2+line*2.4)+.085*mottling;
      relief=mix(relief,belly,ventral);
      float mosaic=step(armor.z,0.)*(.65+.35*facial);
      float dome=smoothstep(.035,.54,pebble.r);
      float rimLight=1.-smoothstep(.09,.4,abs(pebble.r-.46));
      float grainHeight=.54*dome+.21*pebble.b+.154*rimLight-.58;
      relief=mix(relief,grainHeight,mosaic);
      mottling=mix(mottling,pebble.g,mosaic);
      shine=mix(shine,.44*rimLight,mosaic);
      seam=mix(seam,1.-dome,mosaic);
      bulge=mix(bulge,dome*pebble.b,mosaic);
      float scar=.5+.29*sin(12.*pt.z+8.*pt.y)+.21*cos(19.*pt.y+5.*pt.x);
      // Darken the valleys between plates and retain broad markings
      // where the fine ridges drop below one pixel on distant actors.
      float brindle=.46+.27*sin(12.*pt.z+8.*pt.x+3.*scar)+.22*cos(26.*pt.y-11.*pt.x);
      float pitting=.68*(pores.a-.5)+.32*(pores.r-.39);
      float detail=1.-smoothstep(.002,.007,length(fwidth(pt)));
      float grain=cos(169.*pt.x+71.*pt.z+3.*sin(39.*pt.y+52.*pt.z));
      float weather=.51*scar+.19*brindle+.38*mottles.g;
      diffuseColor.rgb*=max(.11,1.+textureWeight*(relief+.41*(mottling-.52)*(1.-ventral))
        -skin*(.36*weather+.059*brindle)+detail*(.56*pitting+.042*grain));
      float scorch=.48*mottles.r+.28*pebble.b+.21*brindle;
      diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.91,.68,.74),vec3(1.34,1.42,.84),scorch),skin);
      diffuseColor.rgb*=1.-skin*(.24*(1.-smoothstep(.0,.41,pores.r))+.14*(1.-pebble.b));
      // A broken dark saddle on each flank. Follow the spine's arc
      // length even where the spine turns back on itself in the tail.
      float nape=exp(-.091*pow(abs(sternum-11.),2.));
      float bars=sin(.97*armor.y-.66*sternum+1.7*scar+.32*brindle);
      float saddle=body*nape*smoothstep(.06,.94,bars+.22*(mottling-.5)*fade);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.28,.31,.49),saddle);
      float flecks=textureWeight*(1.-ventral)*smoothstep(.75,1.,mottling);
      diffuseColor.rgb+=vec3(.17,.082,.026)*flecks*(.24+.61*shine+.25*brindle);
      diffuseColor.rgb+=vec3(.077,.038,.012)*textureWeight*shine*(.25+.74*pores.r);
      diffuseColor.rgb+=vec3(.086,.048,.017)*textureWeight*ventral*bevel;
      float streak=pt.x*315.+pt.z*184.+sin(pt.y*94.+pt.x*81.);
      float groove=cos(streak)*(1.-smoothstep(.42,3.3,fwidth(streak)));
      diffuseColor.rgb*=1.-ivory*(.071+.14*groove+.29*scar);
      // Growth rings fade to a worn point. Bind-space along the
      // horn keeps the banding perpendicular to its changing axis.
      float growth=armor.x*armor.y+.021*sin(71.*pt.z+34.*pt.x)+.065*scar+.034*pebble.r;
      float ridge=(1.-smoothstep(.019,.23,abs(fract(growth+.47)-.5)))*
        (1.-smoothstep(.12,.69,fwidth(growth)))*(1.-smoothstep(.63,.95,armor.x))*horn;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.46,.41),ridge);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.64,.75,.82),horn*(1.-smoothstep(.21,.8,armor.x)));
      float flute=cos(armor.z*93.+1.98*sin(armor.x*13.)+2.14*pores.a);
      float lamina=sin(41.*growth+3.14*pebble.b);
      float fibre=horn*(.062*flute+.055*lamina)*(1.-smoothstep(.07,.24,fwidth(growth)));
      diffuseColor.rgb*=1.+fibre-horn*(.14*groove+.21*weather);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.59,.52,.44),horn*(1.-smoothstep(.07,.36,armor.x)));
      // Lighter enamel at the cutting edge, dull amber at the roots.
      float enamel=ivory*(1.-horn)*(1.-oral);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.91,.72,.53),enamel*(1.-smoothstep(.015,.09,abs(pt.y-1.37))));
      // Old parallel gouges have healed across one brow. Follow the
      // bind-space ridges with a dark crease and a raised pale border.
      float scratch=pt.x-.23+.39*(pt.y-1.71)+.004*sin(pt.y*117.)+.002*sin(pt.z*93.);
      float cut=min(abs(scratch),abs(scratch-.041-.16*(pt.y-1.72))*1.5);
      float scarMask=skin*smoothstep(1.44,1.62,pt.z)*(1.-smoothstep(.086,.159,abs(pt.y-1.766)));
      float split=scarMask*(1.-smoothstep(.004,.009,cut));
      float callus=scarMask*(1.-smoothstep(.001,.008,abs(cut-.011)));
      diffuseColor.rgb*=1.-.77*split;
      diffuseColor.rgb+=vec3(.102,.057,.031)*callus;
      float light=dragonHeat.x;
      float core=exp(-13.*length((pt-vec3(0.,1.372,1.786))*vec3(1.,2.2,.74)));
      totalEmissiveRadiance+=light*core*vec3(1.,.184,.017)*5.3;
      float nares=length((vec3(abs(pt.x),pt.yz)-vec3(.126,1.49,2.074))*vec3(.82,1.6,1.));
      totalEmissiveRadiance+=light*vec3(1.,.095,.006)*exp(-28.*nares);
      totalEmissiveRadiance+=vec3(.11,.023,.007)*dragonHeat.y;
      // A blue reflection on the tongue and the inside of the fangs
      // keeps the loose stone distinct in the dark part of the hall.
      float gem=exp(-11.*length((pt-vec3(0.,1.345,1.962))*vec3(.73,1.42,1.)));
      totalEmissiveRadiance+=vec3(.044,.112,.53)*gem*gemLight;
      if(eyes>.5){
        vec2 socket=vec2(abs(pt.x)-.22,pt.y-1.631);
        vec2 e=socket-vec2(sign(pt.x)*dragonGaze.x,dragonGaze.y);
        float pupil=abs(e.x+.004)+.174*abs(e.y);
        float slit=smoothstep(.008,.011+.35*fwidth(e.x),pupil+.003*light);
        float radial=length(e*vec2(19.,23.));
        float angle=atan(e.x,e.y);
        float fibers=.71+.24*sin(37.*angle+radial*5.)*detail+.17*cos(65.*angle-radial*3.)*detail;
        float edge=1.-smoothstep(.54,1.11,radial);
        float gleam=1.-smoothstep(.002,.007,length(e-vec2(.012*sign(pt.x),.004)));
        gleam+=.38*(1.-smoothstep(.001,.004,length(e-vec2(.019*sign(pt.x),.001))));
        diffuseColor.rgb=vec3(.0015,.004,.001);
        vec3 iris=mix(vec3(.36,.67,.037),vec3(.012,.19,.087),smoothstep(.19,.76,radial));
        float glow=dragonHeat.w*smoothstep(.02,.46,dragonHeat.z);
        float cornea=exp(-60.*abs(radial-.54))*.16;
        totalEmissiveRadiance=glow*(slit*iris*edge*(fibers+cornea)*(1.21+.71*light)+gleam);
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=.56+.14*textureWeight*(seam-bulge)-.083*flecks+.07*ventral-.33*eyes-.1*ivory-.29*oral+.11*ridge+.15*pitting;
    `).replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      vec3 tx=dFdx(-vViewPosition),ty=dFdy(-vViewPosition);
      vec3 b=cross(ty,normal),t=cross(normal,tx);
      float det=dot(tx,b);
      float bump=(.0029+.004*ventral)*textureWeight*relief+.0005*detail*pitting*(1.-eyes)
        +.0023*(callus-split)-.0012*ridge+.00036*ivory*groove+.0015*fibre;
      vec3 slope=sign(det)*(dFdx(bump)*b+dFdy(bump)*t)/max(abs(det),1.e-10);
      normal=normalize(normal-slope*inversesqrt(1.+5.5*dot(slope,slope)));
    `).replace('#include <opaque_fragment>',`
      // A grazing reflection catches on the raised edges of worn
      // keratin. Keep the falloff soft against fog in the dungeon.
      float graze=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      float upLight=smoothstep(-.38,.67,inverseTransformDirection(normal,viewMatrix).y);
      outgoingLight+=vec3(.058,.083,.104)*graze*upLight*(.52+.45*skin+.38*flecks);
      #include <opaque_fragment>
    `)
  }
  return m
}

let fallen
export function fallenDragon(){
  return fallen??=scales({value:new T.Vector4(0,0,0,0)})
}

// Stations ordered from the curled tip to the throat. The spine bends at
// each station, with both ends of every ring weighted to the next joint.
const stations=[
  [433,387,-1545,4,4],[275,262,-1750,27,28],[461,238,-2023,45,49],
  [811,270,-1995,62,64],[977,351,-1716,77,79],[820,432,-1401,95,101],
  [431,537,-1328,135,152],[120,688,-1191,202,223],[0,851,-914,331,372],
  [0,920,-632,456,515],[0,927,-294,505,537],[0,931,55,534,551],
  [0,956,381,528,527],[0,1015,640,412,442],[0,1182,840,316,354],
  [0,1423,979,258,303],[0,1581,1162,218,226],[0,1568,1394,213,221]
]
function body(r,ground){
  const torso=r.bone(ground,0,906,0),chain=[]
  for(const i of [9,10,11,12])chain[i]=torso
  for(let i=8;i>=0;i--)chain[i]=r.bone(chain[i+1],...stations[i].slice(0,3))
  for(let i=13;i<stations.length;i++)chain[i]=r.bone(chain[i-1],...stations[i].slice(0,3))
  torso.name='Chest'
  chain[8].name='Tail base'
  chain[0].name='Tail tip'
  chain[14].name='Lower throat'
  chain[15].name='Upper throat'
  const curve=new T.CatmullRomCurve3(stations.map(p=>new T.Vector3(...p)))
  const sides=32,steps=4,n=(stations.length-1)*steps
  const ring=[],up=new T.Vector3(0,1,0)
  let distance=0
  for(let j=0;j<=n;j++){
    const p=curve.getPoint(j/n),axis=curve.getTangent(j/n)
    const side=up.clone().cross(axis).normalize(),normal=axis.cross(side)
    const i=min(Math.floor(j/steps),stations.length-2),f=j/steps-i
    const a=stations[i],b=stations[i+1]
    if(j)distance+=p.distanceTo(ring[j-1].p)
    ring.push({p,side,normal,i,f,distance,w:lerp(a[3],b[3],f),h:lerp(a[4],b[4],f)})
  }
  const start=r.count
  r.sheet(ruby,sides,n,(u,v)=>{
    const {p,side,normal,w,h,distance}=ring[Math.round(v*n)]
    const y=cos(u*2*PI),x=sin(u*2*PI)
    // A raised keel over the spine and a pair of heavy folds along
    // the sides of the neck, all carried by the existing joint weights.
    const nape=clamp((p.z-340)/580,0,1)
    const dewlap=nape*max(-y,0)**4
    const fold=1+nape*(.093*cos(6*u*2*PI)+.057*cos(10*u*2*PI))*x*x
    const rib=cos(2*PI*(distance/84*.93+.21*abs(u*28-14)))
    const keel=.089*max(y,0)**12-dewlap*(.12+.055*cos(u*16*PI)+.021*(1-rib))
    const point=p.clone().addScaledVector(side,x*w*fold).addScaledVector(normal,(y+keel)*h)
    // Muscle and spine occlusion on the skin directly beneath them.
    const pocket=max(0,1-((abs(p.z)-467)/488)**2)*x**6
    return [...point.toArray(),.83+.17*y+.045*sin(26*u)-.46*pocket-.35*max(0,y)**8]
  },true)
  // Sweep the crest back along the local tangent, including around
  // the tail. Anchor the larger quills to the shoulder and nape.
  const spines=[]
  for(let j=14;j<n-5;j+=3){
    const {p,normal,h,i,f}=ring[j],size=min(1,h/239)
    r.bind(chain[Math.round(i+f)])
    const back=ring[j-1].p.clone().sub(ring[j+1].p).normalize()
    const high=139+42*sin(PI*(j-15)/60)+21*sin(j*9)+max(0,j-47)*3
    function quill(rise,sweep,width,shade){
      const q=p.clone().addScaledVector(normal,h+rise*size).addScaledVector(back,sweep*size)
      return [q.x,q.y,q.z,width*size,shade]
    }
    spines.push({start:r.count,count:8,rows:5})
    r.path(j%2?ember:brass,[quill(-76,0,115,.21),quill(high*.33,2,93,.39),
      quill(high*.73,38,55,.79),quill(high*.91,108,22,1.09),
      quill(high,187,2,1.56)],8,.64)
    if(j>23&&j<58){
      spines.push({start:r.count,count:7,rows:3})
      r.path(rust,[quill(-10,17,65,.33),quill(79,91,48,.71),
        quill(96,173,4,1.35)],7,.57)
    }
  }
  // Ridges over the shoulder blades bridge the moving front legs and
  // the neck. Their bases stay buried in the torso through the stride.
  r.bind(torso)
  for(const s of [-1,1]){
    r.path(ruby,[[s*296,924,-160,176,.51],[s*346,1022,107,205,.76],[s*364,1035,388,228],
      [s*369,967,628,207,.84],[s*298,884,776,69,.55]],12)
    for(let i=0;i<3;i++){
      const x=361+46*i,z=495-i*148
      r.path(i===1?rust:ruby,[[s*(x-69),1021,z+236,117,.53],[s*x,1165,z+101,131,.7],
        [s*(x+78),1248,z,87],[s*(x+106),1369-i*29,z-196,3,1.37]],9,.73)
    }
  }
  function skin({attributes:{skinIndex,skinWeight,color,normal}}){
    const uv=new T.BufferAttribute(new Float32Array(color.count*3),3)
    for(const spine of spines)growthRings(uv,spine,4.5)
    const seam=new T.Vector3(),v=new T.Vector3()
    for(const [j,row] of ring.entries()){
      const {i,f,distance}=row
      const first=start+j*(sides+1)
      for(let k=0;k<=sides;k++){
        const a=first+k,t=k/sides,bottom=cos(t*PI*2)
        skinIndex.setXY(a,chain[i].userData.index,chain[i+1].userData.index)
        skinWeight.setXY(a,1-f,f)
        uv.setXYZ(a,t*28,distance/84,bottom<-.71?2:1)
        if(bottom<-.6){
          const light=.42-.32*bottom+.076*cos(distance/37)+.087*cos(11*PI*t)
          color.setXYZ(a,.82*light,.395*light,.088*light)
        }else if(bottom<-.5)color.setXYZ(a,.29,.048,.008)
      }
      seam.fromBufferAttribute(normal,first).add(v.fromBufferAttribute(normal,first+sides)).normalize()
      normal.setXYZ(first,seam.x,seam.y,seam.z)
      normal.setXYZ(first+sides,seam.x,seam.y,seam.z)
    }
    return uv
  }
  return {torso,chain,skin}
}

function growthRings(uv,{start,rows,count},rings){
  // The angular coordinate stays below -1.5, the horn material cutoff.
  for(let i=0;i<rows*count;i++)uv.setXYZ(start+i,Math.floor(i/count)/(rows-1),rings,-2+.41*cos(2*PI*i/count))
}

function crown(r,s,silverHorn){
  // The two long silver horns turn out, in and then back up. A darker
  // growth ring sits at the base of each successive section.
  r.oval(blood,s*245,1745,1368,146,133,164,11)
  const hornArc=[[s*231,1706,1390,126],[s*352,1814,1351,120],
    [s*471,1925,1271,98],[s*534,2053,1155,78],[s*508,2154,1012,57],
    [s*406,2230,904,39],[s*351,2324,835,23],[s*375,2415-(s<0?36:0),814,s<0?11:2]]
  const curve=new T.CatmullRomCurve3(hornArc.map(p=>new T.Vector3(...p)))
  const knots=curve.getPoints(42).map((p,i)=>{
    const j=min(6,Math.floor(i/6)),f=i/6-j,w=lerp(hornArc[j][3],hornArc[j+1][3],f)
    const fluting=i<31&&i%3===0
    return [...p.toArray(),w*(fluting ? .934 : 1),(.13+1.05*min(1,i/25))*(fluting ? .82 : 1)]
  })
  silverHorn(knots,11,.89)
  r.path(rust,[[s*141,1668,1474,83],[s*221,1774,1418,116],
    [s*314,1806,1343,106],[s*342,1826,1299,79]],12,.86)
  silverHorn([[s*124,1772,1378,72,.27],[s*149,1906,1321,67,.51],
    [s*191,2001,1246,47,.77],[s*196,2083,1171,29],[s*181,2194,1127,2]],10,.88)
  r.path(ruby,[[s*89,1740,1514,77],[s*141,1844,1413,99],[s*150,1937,1332,55]],12)
}

// A keeled bridge runs down to the hooked tip. A separate lower
// mandible follows the same transverse sections on the jaw bone.
// Sections are [depth, half breadth, lower plane, high point, shade].
function bill(r,material,rows){
  const contour=[[0,1,1.11],[.43,.889,1.03],[.82,.71,.83],[1,.352,.73],
    [.93,.117,.69],[.71,.019,.51],[0,0,.43]]
  r.sheet(material,12,rows.length-1,(u,v)=>{
    const i=Math.round(12*u),[a,b,tint]=contour[i>6?12-i:i]
    const [z,w,low,high,value=1]=rows[Math.round(v*(rows.length-1))]
    return [(i>6?-a:a)*w,lerp(low,high,b),z,tint*value]
  },true)
}

// The socket is elliptical. Wrap a thin scaled cap over each cornea so
// the upper lid travels across the iris and catches the key light in profile.
function eyelid(r,head,s){
  const lid=r.bone(head,s*220,1631,1720)
  lid.name=s<0?'Left eyelid':'Right eyelid'
  const edge=[]
  r.sheet(rust,12,6,(u,v)=>{
    const a=2*u-1,f=Math.sqrt(max(0,1-a*a))
    const angle=lerp(-1.13+.25*a,1.64,v)
    const x=s*(220+68*a),y=1631+46*sin(angle)*f,z=1720+44*cos(angle)*f
    if(!v)edge.push([x,y,z,2+3*f])
    return [x,y,z,.51+.48*v+.12*sin(PI*u)]
  },s<0)
  r.path(oxblood,edge,5)
  return lid
}

function muzzle(r,head){
  r.bind(head)
  const hornRows=[]
  function silverHorn(knots,count,flat){
    hornRows.push({start:r.count,rows:knots.length,count})
    r.path(horn,knots,count,flat)
  }
  r.profile(blood,[[1337,136,154,1494],[1438,271,315,1498],[1573,303,333,1461],
    [1688,292,287,1422],[1784,211,243,1388],[1819,97,149,1392]],18)
  bill(r,ruby,[[1440,236,1365,1748],[1600,248,1373,1721],[1733,206,1376,1654],
    [1847,163,1392,1596],[1944,171,1381,1566],[2010,172,1372,1559],
    [2082,117,1362,1521],[2117,46,1355,1458,.81],[2123,3,1381,1392,.42]])
  silverHorn([[0,1771,1377,78,.32],[0,1897,1368,73,.53],[0,1972,1346,66,.72],
    [0,2069,1288,43],[0,2151,1278,29],[0,2257,1301,3]],10,.94)
  // A run of bony shields widens below the brow.
  for(let i=0;i<6;i++){
    const y=[1511,1554,1589,1642,1706,1771][i],z=2092-i*109,w=39+i*10
    r.path(i%2?red:rust,[[0,y-25,z+17,w*.44,.46],[0,y+8,z-25,w,.88],
      [0,y+46,z-78,w*.74,1.19],[0,y+72,z-126,w*.11]],7,.58)
  }
  for(const s of sides){
    crown(r,s,silverHorn)
    r.oval(coal,s*222,1628,1661,104,63,85,12)
    r.oval(0x01ff11,s*220,1631,1720,63,40,35,16)
    // Dark eyelid tucked beneath a broad, backward swept orbital plate.
    r.path(oxblood,[[s*153,1616,1753,13],[s*206,1652,1758,17],
      [s*252,1667,1742,17],[s*304,1652,1697,19]],8)
    r.path(blood,[[s*135,1605,1760,11],[s*181,1592,1754,19],[s*256,1606,1731,20],
      [s*309,1630,1671,27],[s*382,1668,1481,9]],9)
    for(let j=0;j<3;j++){
      const shift=j*37
      r.path(j===0?red:j===1?ruby:rust,[[s*(61+shift),1604+shift,1825-shift,20,.58],
        [s*(157+shift),1667+shift,1755-shift,44,.77],
        [s*(272+shift),1710+shift,1648-shift,59],
        [s*(327+shift),1746+shift*.8,1518-shift*.32,43,1.09],
        [s*(358+shift),1781+shift*.83,1412+shift*.44,3]],8,.78)
    }
    // Scimitar-like cheek plates make the jaw's hinge wider than the
    // muzzle. Narrow keratin tips read separately from the thicker root.
    for(let i=0;i<4;i++){
      const x=217+19*i,y=1376+65*i,z=1702-i*62
      const flare=[39,86,42,9][i],tip=x+166+flare
      r.path(i%2?rust:ruby,[[s*(x-65),y+65,z+91,35],[s*x,y,z,68,.72],
        [s*(x+78),y-21,z-109,69],[s*(x+140),y-12,z-216,43],[s*tip,y-68+i*42,z-311-flare,3]],9,.63)
      r.path(i===1?brass:ember,[[s*(x+42),y+32,z+16,6,.38],
        [s*(x+121),y+8,z-113,16,.77],[s*(tip-5),y-61+i*39,z-317-flare,3]],6)
    }
    // Raised ridges enclose long, dark nares. Place the rim outside the
    // opening, leaving room for two visible jets of vapour on a strike.
    r.path(oxblood,[[s*87,1478,2086,13],[s*123,1492,2066,27],[s*141,1511,2037,22],
      [s*153,1519,1987,12]],9,.64)
    r.path(coal,[[s*95,1473,2091,4],[s*124,1490,2074,18],[s*143,1515,2047,17],[s*153,1522,2012,3]],9)
    r.path(red,[[s*94,1481,2087,7],[s*115,1511,2075,13],[s*141,1544,2018,24],[s*149,1533,1922,23],[s*129,1527,1852,3]],9)
    r.path(blood,[[s*17,1393,2101,20],[s*96,1398,2073,30],[s*154,1415,2017,36],
      [s*182,1419,1917,33],[s*185,1384,1796,35],[s*251,1363,1613,63],[s*268,1392,1534,37]],10)
    for(let i=0;i<4;i++){
      const x=156+i*15,z=2027-i*83
      r.path(i%2?rust:red,[[s*(x-26),1447+i*12,z+31,19,.61],[s*x,1463+i*12,z,37,.79],
        [s*(x+26),1501+i*15,z-86,12]],7,.74)
    }
  }
  const palate=r.count
  r.oval(coal,0,1383,1750,196,45,299,13)
  r.oval(0x1b0909,0,1354,1578,221,162,177,10)
  r.oval(throat,0,1361,1703,158,71,151,10)
  const palateEnd=r.count,jaw=r.bone(head,0,1369,1502)
  jaw.name='Mandible'
  bill(r,brass,[[1377,144,1232,1422],[1516,216,1188,1371],[1664,196,1207,1331],
    [1802,146,1216,1330],[1980,119,1218,1342],[2051,73,1241,1339],[2064,4,1293,1322]])
  const floor=r.count
  r.oval(throat,0,1317,1754,163,39,293,14)
  const tongue=r.bone(jaw,0,1326,1580)
  tongue.name='Tongue'
  r.path(0x8d2c39,[[0,1326,1558,87,.4],[0,1341,1775,104,.62],[0,1343,1912,71,.94],
    [0,1348,1957,49],[0,1344,1984,19]],11,.34)
  for(const s of sides)r.path(0xb44350,[[s*34,1361,1704,7,.41],[s*24,1374,1791,12,.67],
    [s*16,1364,1909,8,.84],[s*13,1356,1959,3]],7,.65)
  r.bind(jaw)
  r.path(blood,[[-139,1325,1921,37],[-91,1324,2008,31],[0,1322,2041,25],
    [91,1324,2008,31],[139,1325,1921,37]],10)
  const web=r.count,cols=5,rows=4,vertices=(cols+1)*(rows+1)
  for(const s of sides){
    // The folded corner of the mouth stretches between the upper and
    // lower jaw. Skin its rows to the two existing bones after assembly.
    r.sheet(throat,cols,rows,(u,v)=>[
      s*(211-50*u-24*sin(v*PI)),1316+95*v,1542+239*u-37*sin(v*PI),
      .42+.19*sin(16*u)+.24*cos(v*PI)
    ],s>0)
  }
  for(const s of sides){
    r.bind(jaw)
    r.path(ruby,[[s*42,1319,2037,24],[s*129,1310,1973,41],[s*151,1316,1804,46],
      [s*205,1310,1613,63],[s*231,1338,1480,98],[s*218,1384,1367,56]],11)
    for(let j=0;j<3;j++){
      const x=69+j*53,y=1250-j*4,z=2021-158*j
      r.path(j?rust:ember,[[s*x,y+51,z,22],[s*(x+38),y,z-74,41],
        [s*(x+91),y-58,z-227,3]],8)
    }
    for(const upper of [true,false]){
      r.bind(upper?head:jaw)
      for(let i=0;i<9;i++){
        const x=i===0?24:i===1?74:137+(i-2)*11
        const z=i===0?2075:i===1?2054:2025-67*(i-2)
        const a=upper?x:x*.78,b=upper?z:z-54,y=upper?1398:1311,d=upper?-1:1
        const fang=i===2||i===6
        const length=(fang?(upper?(i===2?197:139):99):upper?77:64)*(1+.18*cos(i*2.27+s*.55))
        const root=[s*a,y,b,fang?36:22,.29]
        if(fang){
          // Broad, ridged ivory roots taper to recurved points. The
          // upper pair pass outside the jaw on the closing stroke.
          const reach=upper?1:.71
          r.path(ivory,[root,[s*(a+8),y+19*d,b+4,34,.61],
            [s*(a+16),y+length*d*.36,b+7*reach,28,.88],
            [s*(a+21),y+length*d*.63,b,21,1.13],
            [s*(a+19),y+length*d*.84,b-17*reach,11,1.07],
            [s*(a+9),y+length*d,b-48*reach,1]],9)
        }else r.path(ivory,[root,[s*(a+9),y+24*d,b+3,19,.81],
          [s*(a+16),y+length*d*.62,b,12,1.13],[s*(a+6),y+length*d,b-19,1]],6)
      }
    }
  }
  function skin({attributes:{skinIndex,skinWeight,scaleUV}}){
    for(const horn of hornRows)growthRings(scaleUV,horn,horn.rows>6?14:5)
    // The tongue and lining are damp, unscaled tissue. Mark their
    // vertices in the same attribute as the body and belly plates.
    for(let i=palate;i<palateEnd;i++)scaleUV.setZ(i,-1)
    for(let i=floor;i<web+2*vertices;i++)scaleUV.setZ(i,-1)
    for(let i=0;i<2*vertices;i++){
      const f=Math.floor((i%vertices)/(cols+1))/rows
      skinIndex.setXY(web+i,jaw.userData.index,head.userData.index)
      skinWeight.setXY(web+i,1-f,f)
    }
  }
  const lids=sides.map(s=>eyelid(r,head,s))
  return {jaw,tongue,lids,skin}
}

// Curved, overlapping scutes above the feet. Anchor each to the local
// muscle so it follows the existing foot plant and never floats in a turn.
function scutes(r,s,front,shin){
  const rows=shin?2:3,cols=shin?3:4
  const span=shin?.426:.371
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=i*(shin?.69:.59)+(j%2?.21:0)-.14
    const top=(shin?-46:39)-j*(shin?117:128)-19*sin(2*i+5*j)
    const tint=[ruby,red,rust,ruby,rust][(i+3*j)%5]
    r.sheet(tint,4,3,(u,v)=>{
      const along=2*u-1
      const phi=s*(a+span*along*(.025+1.01*sin((.04+v*.91)*PI)**.63))
      const y=top-(1-v)*(shin?185:224)
      const muscle=shin?159+y*.135:(279-max(0,y+55)*.39+min(0,y+217)*.31)*(front?.911:1)
      const ridge=(1-abs(along))**2
      const rise=sin(v*PI)*(23+31*ridge)-15*v+(shin?7:2)
      const d=muscle+rise
      return [s*(shin?42:53)+d*sin(phi),y,d*cos(phi),.8-.43*v+.45*ridge+.09*sin(i+j)]
    },s<0)
  }
}

function limb(r,ground,s,front){
  const f=front?1:-1,size=front ? .94 : 1
  const upper=r.count
  const thigh=r.bone(ground,0,0,0)
  r.path(blood,[[0,67,0,161],[0,-72,0,289*size],[0,-241,0,269*size],
    [0,-471,0,181*size],[0,-613,0,126]],11)
  r.path(ruby,[[s*54,102,0,144,.66],[s*62,-54,0,269*size],
    [s*72,-218,-f*24,274*size],[s*33,-421,-f*24,183*size,.79],[0,-601,0,127,.48]],14)
  scutes(r,s,front,false)
  r.oval(rust,0,-584,0,165,184,162,12)
  // The foreleg folds back at the elbow, the hind leg forward at the
  // knee. Overlapping shields cover the outside of both moving hinges.
  for(let i=0;i<2;i++){
    const z=f*(i?59:-54)
    r.path(i?rust:ruby,[[s*118,-344,z,74,.47],[s*151,-446,z,87,.67],
      [s*155,-558,z-f*31,73,.99],[s*178,-637,z-f*81,39,1.14],
      [s*194,-671,z-f*124,3,1.37]],9,.77)
  }
  const lower=r.count,shin=r.bone(ground,0,0,0)
  r.path(ruby,[[0,-13,0,151],[0,-161,0,156],[0,-324,0,117],
    [0,-496,0,82],[0,-604,0,107]],14)
  r.path(red,[[s*57,-37,29,99,.53],[s*63,-131,45,113],
    [s*61,-252,44,89,.66],[s*42,-453,11,39,.39]],10)
  scutes(r,s,front,true)
  for(let i=0;i<2;i++){
    r.path(talon,[[s*87,-152-i*127,-21,39,.62],[s*145,-135-i*127,-76,34],
      [s*239,-59-i*127,-114,4,1.71]],9)
  }
  const toes=r.count,foot=r.bone(ground,0,0,0)
  r.profile(blood,[[12,151,134,39],[72,174,172,42],[139,142,137,21],
    [216,78,89,-3]],12)
  for(let i=-1;i<=1;i++){
    const x=i*115,z=262-abs(i)*49
    r.path(ruby,[[x*.56,113,33,67],[x,86,z*.71,76],[x*1.26,67,z,61],
      [x*1.36,58,z+72,44]],10)
    r.path(talon,[[x*1.33,72,z+27,52,.34],[x*1.47,85,z+87,43],[x*1.56,63,z+148,24,1.56],
      [x*1.56,10,z+189,3,2.08]],10)
  }
  const rest=new T.Vector3(s*(front ? .868 : .781),0,f*.779)
  return {s,f,thigh,shin,foot,rest,anchor:rest.clone(),swing:0,upper,lower,toes,
    hip:new T.Vector3(s*.351,.035,f*.472),sole:{x:0,y:0,z:0,ground:0}}
}

// The short, pale puffs in frames 9 and 25 come from the nostrils. They
// stay attached to the snout. Actual projectiles belong to the engine.
function exhalation(head){
  const geometry=new T.BufferGeometry()
  const jets=[]
  for(const s of sides)for(let i=0;i<18;i++)jets.push(s,i/18,sin(71*i+.3*s))
  geometry.setAttribute('position',new T.Float32BufferAttribute(jets,3))
  const pulse={value:new T.Vector2()}
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{pulse},
    vertexShader:`
      uniform vec2 pulse;
      varying float life,heat;
      void main(){
        float side=position.x,t=fract(position.y+pulse.x*2.7);
        vec3 p=vec3(side*(.124+.327*t),-.078+.079*t*t,.68+.397*t);
        p+=t*.067*vec3(sin(position.z*13.),cos(position.z*7.),sin(position.z*32.));
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((42.+91.*t)*pulse.y/max(.7,-v.z),1.,110.);
        life=(1.-t)*pulse.y;
        heat=1.-t*t;
      }`,
    fragmentShader:`
      varying float life,heat;
      void main(){
        float haze=max(0.,1.-length(2.*gl_PointCoord-1.));
        gl_FragColor=vec4(mix(vec3(.85,.91,1.),vec3(1.,.58,.28),heat),haze*haze*life*.57);
      }`
  })
  const jetsMesh=new T.Points(geometry,material)
  jetsMesh.frustumCulled=false
  head.add(jetsMesh)
  return {
    animate(time,power){
      jetsMesh.visible=power>.02
      pulse.value.set(time,power)
    },
    dispose(){geometry.dispose();material.dispose()}
  }
}

export function createDragon(r,obj){
  const group=new T.Group(),ground=r.bone(null,0,0,0)
  group.name='Dragon'
  const {torso,chain,skin}=body(r,ground),head=chain.at(-1)
  const {jaw,lids,tongue,skin:skinMouth}=muzzle(r,head),legs=[]
  for(const s of sides)for(const front of [true,false])legs.push(limb(r,ground,s,front))
  const mesh=r.finish({padding:1.27}),heat={value:new T.Vector4()},gaze={value:new T.Vector2()},jewel={value:0}
  const uv=skin(mesh.geometry)
  for(const {upper,lower,toes} of legs){
    for(let i=upper;i<toes;i++)uv.setXYZ(i,(i<lower?31:21)/(2*PI),0,.25)
  }
  mesh.geometry.setAttribute('scaleUV',uv)
  // The searchable 778 body bakes the flattened pose into its vertices.
  // Keep the same cylindrical limb mapping and scars on that static skin.
  if(obj.remains)mesh.geometry.setAttribute('scalePosition',mesh.geometry.attributes.position.clone())
  skinMouth(mesh.geometry)
  mesh.material=scales(heat,gaze,jewel)
  group.add(mesh)
  const breath=exhalation(head)
  group.userData.soles=legs.map(({sole})=>sole)
  group.userData.dispose=()=>{
    breath.dispose()
    mesh.geometry.dispose()
    mesh.material.dispose()
    mesh.skeleton.dispose()
  }
  const solve=legSolver(),hip=new T.Vector3(),ankle=new T.Vector3(),eye=new T.Vector3()
  group.userData.headPoint=eye
  const seed=(obj.id??0)%17
  let last,yaw,look=0,phase=.23,pace=0,recline=obj.hp<=0||obj.asleep?1:0
  let voice=0,phrase=0,attention=0,bow=0,offer=0,gem
  const swing=new Float32Array(9)
  let brace=0,draw=0,swallow=0
  group.userData.animate=(time,walking,speaking,frame,framed,context)=>{
    const dt=clamp(time-(last??time),0,.1)
    last=time
    const move=context?.move,angle=move?.yaw??0
    const turn=move?.warp?0:angle-(yaw??angle)
    yaw=angle
    const travel=move?.warp?0:move?.travel??(walking?dt*2.8:0)
    const stride=1.67,distance=travel+1.07*abs(Math.atan2(sin(turn),cos(turn)))
    phase=move?.warp ? .23 : (phase+distance/stride)%1
    pace=move?.warp?0:damp(pace,distance>.0001?1:0,15,dt)
    const actor=context?.actor??obj
    // Open the eyes first, uncoil the neck and then settle into the
    // standing pose. A dead body still uses its original static pose.
    // The original concession keeps the speaker unconscious in the
    // simulation. During those lines she braces on her forelegs and
    // lifts her head, without getting back into an attack stance.
    const yielding=!!context?.conceding
    const presenting=yielding&&!!context.offering
    const down=!yielding&&(actor.hp<=0||actor.asleep)
    recline=down?damp(recline,1,9,dt):max(0,recline-dt*1.25)
    const fall=T.MathUtils.smoothstep(recline,0,1)
    const alive=1-fall
    bow=damp(bow,yielding?1:0,6,dt)
    offer=damp(offer,presenting?1:0,9,dt)
    const lean=bow*alive
    const weariness=sin(time*2.07+seed+.31*sin(time*1.12))*lean
    const open=offer*alive
    const lift=sin(PI*alive)*alive
    const resting=actor.hp>0?fall*sin(time*1.38+seed):0
    const {wind=0,thrust=0,flinch=0}=yielding?{}:context?.battle??{}
    const load=wind*alive,hit=thrust*alive,pain=flinch*alive
    const gait=pace*alive*(1-lean)
    const roll=sin(phase*2*PI)*gait,plant=cos(phase*4*PI-.4)*gait
    // The bite follows the combat clock exactly. The heavy chest,
    // neck and tail take longer to brake after a feint or impact.
    const drive=hit-.48*load-.67*pain
    if(move?.warp||down){brace=draw=swallow=0;swing.fill(0)}
    brace=damp(brace,drive,8.4,dt)
    const recoil=(brace-drive)*alive
    attention=damp(attention,framed?1:0,6,dt)
    const cycle=time*2.13+seed+.23*sin(time*1.13)
    const inhale=sin(cycle)*alive*(1-.57*attention)
    const watch=(context?.distance??40)<12?clamp(context.watch??0,-.84,.84):0
    look=damp(look,watch*(1-.22*attention),8,dt)
    const glance=look*alive
    // The dialogue clock supplies an envelope for each spoken page.
    // Use unequal syllables with short holds and a separate tongue beat.
    voice=damp(voice,down?0:speaking||0,18,dt)
    phrase=voice>.008?phrase+dt:0
    const stress=1.83*phrase+.46*sin(phrase*4.2)
    const beat=17.3*phrase+.88*sin(stress)+.29*sin(phrase*8.6)
    const accent=.76+.24*cos(phrase*6.4)
    const speech=voice*alive*(1-min(1,load+hit+pain))
    const syllable=speech*accent*(.21+.79*(.5+.5*sin(beat))**1.28)
    const cue=context?.delivery,sigh=(cue?.sigh||0)*alive,wink=(cue?.wink||0)*alive
    const nod=speech*sin(stress)*.045+(.136*(cue?.nod||0)+.16*(cue?.pitch||0))*alive+.07*sigh
    // The heavy folds under the chin fill a fraction after the chest.
    // The lunge releases them from the base up to the jaw. Compensate
    // at the top joint to keep the skull and fangs rigid.
    draw=damp(draw,load-1.15*hit,hit?26:14,dt)
    swallow=damp(swallow,draw,9,dt)
    const low=1+.038*inhale+.22*draw+.029*syllable
    const high=1+.031*inhale+.174*swallow+.041*syllable
    chain[14].scale.x=low
    chain[15].scale.x=high/low
    chain[16].scale.x=1/high
    const blink=1-max(cue?.blink||0,(1-wink)*max(0,sin(time*1.64+seed+.35*sin(.81*time)))**138)
    const alert=T.MathUtils.smoothstep(1-recline,0,.32)
    const aperture=alert*blink*(1-.51*pain-.18*load-.114*lean+.048*weariness)
    const dart=.003*sin(time*2.3+seed)*cos(time*4.19)
    gaze.value.set(damp(gaze.value.x,.019*(watch-glance)+dart,21,dt),
      .003*sin(time*1.18+seed)+.002*attention-.003*syllable)
    for(let i=0;i<2;i++)
      lids[i].rotation.x=-aperture*(i?1:1-wink)*(1.65+.1*syllable+.071*cos(stress+i)*speech)
    heat.value.set(.79*load+hit,pain,aperture,alert)
    breath.animate(time,hit+.28*max(0,-weariness)**4+.33*sigh)
    // Shift mass towards the lead shoulder as the haunches load.
    // Keep the planted feet fixed and let the leg solver absorb it.
    const shift=(seed%2?1:-1)*(.048*load+.019*draw-.034*hit)
    torso.position.set(.054*roll-.052*pain+shift,
      .906+.018*inhale-.021*plant+.046*load-.049*hit+.043*pain-.369*fall-.174*lean+.017*weariness+.005*resting,
      -.121*load+.173*hit-.133*pain+.026*recoil)
    torso.scale.set(1+.025*inhale+.052*load+.011*resting,
      1+.018*inhale-.22*fall+.012*resting+.021*weariness,1)
    torso.rotation.set(-.026*load+.031*hit-.035*pain+.076*lean-.026*recoil+.016*plant,
      .076*roll+.076*glance,.042*roll+.054*pain+1.23*fall-.83*shift)
    // Pass yaw down the tail one joint at a time. The tip follows the
    // hindquarters through corners, then settles into the idle curl.
    const pull=clamp(Math.atan2(sin(turn),cos(turn))/max(.001,dt),-3,3)
    const follow=1-Math.exp(-19*dt)
    for(let i=0;i<9;i++){
      const wave=cycle+.64*i
      const target=i===8 ? .066*roll-.026*pull+.084*drive : swing[i+1]
      swing[i]+=follow*(target-swing[i])
      chain[i].rotation.set(.022*cos(wave)*alive+(i===8 ? .135 : 0)*fall,
        ((.06+.015*(8-i))*sin(wave)+swing[i])*alive-.021*glance+(i===8 ? .53 : 0)*fall,
        .022*sin(wave+.76)*alive-(i===8?1.23:0)*fall,'ZXY')
    }
    chain[13].rotation.set(-.024*inhale-.16*load+.255*hit-.104*pain+.09*fall+.122*lean+.051*recoil-.021*plant,
      .16*glance-.051*roll-.143*fall,.038*roll)
    chain[14].rotation.set(-.031*inhale-.153*load+.127*hit-.118*pain+.117*fall+.096*lean,
      .19*glance-.043*roll-.064*fall,.064*pain)
    chain[15].rotation.set(.012*inhale-.052*load-.042*hit-.058*pain+.23*fall-.21*lift+.35*nod,
      .18*glance,.022*inhale)
    chain[16].rotation.set(.029*inhale+.133*load-.132*hit+.084*fall-.047*recoil,.13*glance,0)
    head.rotation.set(.061+.037*inhale+.112*load-.187*hit-.11*pain-.468*fall+.65*nod-.042*syllable,
      .26*glance+.034*sin(time*1.57+seed)*alive-.177*pain+.053*fall,
      .029*inhale-.076*pain+.16*fall+.048*speech*sin(2.9*phrase))
    head.rotation.x-=.365*lean+.094*open+.019*weariness
    head.rotation.z+=.082*lean-.052*roll+.043*recoil+1.84*shift
    // Open for the draw of breath, then snap shut during extension.
    // A short, irregular lower-jaw tremor catches at the top of the draw.
    const snarl=sin(19*time+seed)*sin(11*time)
    jaw.rotation.x=.087+.039*inhale+.6*load+.207*hit+.15*pain+.046*fall+.037*snarl*load+.39*syllable+.009*resting+.1*sigh
    tongue.rotation.x=-.13*syllable-.047*speech*(1+sin(beat-1.3))-.083*load
    tongue.position.z=.078+.023*syllable+.011*speech*cos(beat-.9)
    jaw.rotation.x=lerp(jaw.rotation.x,.669+.017*weariness,open)
    tongue.rotation.x=lerp(tongue.rotation.x,-.318,open)
    tongue.position.z+=.072*open
    if(presenting&&!gem){
      gem=offeredGem()
      gem.scale.setScalar(.098)
      gem.rotation.set(.41,-.3,.06)
      tongue.add(gem)
    }
    if(gem){
      gem.visible=presenting&&open>.46
      gem.position.set(0,.102,.17+.198*open)
      jewel.value=gem.visible?open:0
    }
    eye.set(0,.063,.326)
    for(let i=17;i>=13;i--)eye.multiply(chain[i].scale).applyQuaternion(chain[i].quaternion).add(chain[i].position)
    eye.multiply(torso.scale).applyQuaternion(torso.quaternion).add(torso.position)
    group.userData.eyeHeight=eye.y
    for(const leg of legs){
      const {s,f,foot,sole}=leg
      const t=(phase+(s*f>0 ? .5 : 0)+(f<0 ? .028 : 0))%1
      const arc=stepFoot(leg,t,pace,dt,move,turn,travel,distance,stride)*alive
      foot.position.x=lerp(foot.position.x+s*.074*arc,s>0?1.05:.45,fall)
      foot.position.z=lerp(foot.position.z,f*(s>0?1.21:1.44),fall)
      foot.position.y=.179*arc
      foot.rotation.x*=1.36*alive
      foot.rotation.z=-s*.102*arc
      foot.rotation.y=lerp(s*.206,f>0?1.11:2.01,fall)
      sole.x=foot.position.x
      sole.y=foot.position.y
      sole.z=foot.position.z
      // Slide each shoulder blade forward as its foot reaches, and
      // compress the loaded forequarters while the other foot swings.
      hip.copy(leg.hip)
      hip.z+=.16*(foot.position.z-leg.rest.z)*gait
      hip.y+=.052*arc-.021*plant-f*.041*hit
      hip.x+=s*(.033*load+.014*inhale)
      hip.applyQuaternion(torso.quaternion).add(torso.position)
      hip.y=max(hip.y,.404)
      ankle.copy(foot.position)
      ankle.y+=.129
      solve(leg,hip,ankle,.612,.604,lerp(s*.56,.59,fall),-f,.283)
    }
  }
  group.userData.animate(0,false,0,obj.frame)
  return group
}
