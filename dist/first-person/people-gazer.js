import * as T from 'three'

const {sin,cos,PI}=Math
const {damp,clamp,smoothstep}=T.MathUtils
const deep=0x19382e,skin=0x3b683c,leaf=0x637d3a,ink=0x180f19

// Lens coordinates stay in bind space as each stalk turns. The attack
// values belong to this actor, while all gazers share one GPU program.
function membranes({wind,thrust,live}){
  const glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.48})
  glass.customProgramCacheKey=()=>'gazer-membranes'
  glass.onBeforeCompile=s=>{
    s.uniforms.gazerAction=wind
    s.uniforms.gazerLunge=thrust
    s.uniforms.gazerLive=live
    const varying='varying vec3 gazerPoint, gazerLens;\n'
    s.vertexShader=varying+'attribute vec3 lens;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngazerPoint=position;gazerLens=lens;')
    s.fragmentShader=varying+`
      uniform float gazerAction, gazerLunge, gazerLive;
      float pits(vec3 p){
        p=fract(p*vec3(.1031,.103,.0973));
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float tissue(vec3 p){
        vec3 q=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        vec2 e=vec2(0.,1.);
        return mix(mix(mix(pits(q),pits(q+e.yxx),f.x),
          mix(pits(q+e.xyx),pits(q+e.yyx),f.x),f.y),
          mix(mix(pits(q+e.xxy),pits(q+e.yxy),f.x),
          mix(pits(q+e.xyy),pits(q+1.),f.x),f.y),f.z)-.5;
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=gazerPoint;
      float relief=0., gloss=.47;
      if(gazerLens.z>.1){
        vec2 xy=gazerLens.xy;
        float r=length(xy), a=atan(xy.y,xy.x+.00001);
        float small=step(.6,gazerLens.z);
        float width=min(.15,length(fwidth(xy))*.52);
        float pupilRadius=length(xy*vec2(1.86-.76*small+.92*gazerAction,.71));
        float split=.312+.067*small+.066*gazerLunge;
        float pupil=1.-smoothstep(split-.018,split+.007+width,pupilRadius);
        float iris=1.-smoothstep(.744+.09*small,.769+.09*small+width,r);
        float fold=.11*sin(a*17.+r*12.)+.06*cos(a*41.-r*8.);
        // Stroma darkens at the limbus. Attenuate the finest strands
        // on the satellite eyes before they shrink below a pixel.
        vec2 direction=xy/max(.02,r);
        float bend=tissue(vec3(xy*7.,r*4.));
        float grain=tissue(vec3(direction*41.+bend*1.9,r*5.));
        float detail=tissue(vec3(direction*103.+grain+fold,r*14.));
        float fibres=grain+fold+.41*detail*(1.-smoothstep(.004,.038,width));
        float striae=mix(smoothstep(-.3,.28,fibres),.5,smoothstep(.012,.076,width));
        float border=.437+.037*sin(a*6.)+fold*.38+grain*.086;
        float halo=1.-smoothstep(.0,.068,abs(r-border));
        float edge=1.-smoothstep(.596,.742+.08*small,r);
        vec3 blue=mix(vec3(.004,.02,.076),vec3(.114,.521,.86),.065+.76*striae+.09*halo);
        blue+=vec3(.14,.12,.046)*halo*(.72+grain);
        blue+=vec3(.029,.105,.116)*(1.-smoothstep(split,.58,pupilRadius));
        blue*=.07+.93*edge;
        float vessel=abs(tissue(vec3(xy*vec2(8.,14.),r*5.)+fold*.4));
        vec3 pearl=mix(vec3(.42,.54,.64),vec3(.267,.086,.067),.47*(1.-smoothstep(.0,.054,vessel)));
        pearl*=1.-.94*smoothstep(.74,1.,r);
        float glow=gazerAction+gazerLunge*.34;
        float ring=1.-smoothstep(.0,.072,abs(.628-r));
        vec3 signal=mix(blue,vec3(.039,.379,.94),glow*.39);
        signal+=vec3(.167,.555,.921)*glow*(ring+halo)*(.15+.83*striae);
        vec3 colour=mix(mix(pearl,blue,iris),vec3(.002,.004,.009),pupil);
        float glitter=1.-smoothstep(.021,.074+width,length(xy-vec2(-.151,.29)));
        glitter+=.34*(1.-smoothstep(.005,.04+width,length(xy-vec2(-.26,.224))));
        diffuseColor.rgb=colour*(.43+.57*gazerLive);
        totalEmissiveRadiance+=gazerLive*(signal*iris*(1.-pupil)*(.40+1.11*glow)+
          vec3(.7,.87,1.)*glitter*(1.-smoothstep(.04,.13,width)));
        gloss=.258;
      }else{
        float ridge=tissue(p*18.),pore=tissue(p*69.+ridge),grit=tissue(p*188.);
        float thread=abs(tissue(p*8.+.32*ridge+.021*pore));
        float vein=1.-smoothstep(.003,.026,thread);
        float pit=smoothstep(.199,.382,pore+.085*grit);
        diffuseColor.rgb*=1.+ridge*.83+pore*.61+grit*.92;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.097,.032,.026),vein*.52);
        diffuseColor.rgb*=1.-.46*pit;
        float line=smoothstep(.23,.48,abs(ridge));
        diffuseColor.rgb+=vec3(.058,.052,.011)*line;
        relief=(pore*.0011+grit*.00072-pit*.001+vein*.00038);
        gloss=.39+pore*.19+ridge*.13;
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=gloss;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Differentiate the skin in view space so grazing light picks up
      // raised veins and pits without a second surface or a UV seam.
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 rx=cross(dy,normal),ry=cross(normal,dx);
      float det=dot(dx,rx);
      vec3 slope=sign(det)*(dFdx(relief)*rx+dFdy(relief)*ry);
      normal=normalize(normal*max(abs(det),.00000001)-slope);
    `)
  }
  return glass
}

// The south-facing frames of 511 show a green sac, a blue-white eye
// beneath it and smaller eyes on the ends of five trailing stems.
export function createGazer(r,o){
  const {bone,bind,profile,path,oval,sheet}=r,seed=(o.id||1)*2.381
  const root=bone(null,0,0,0)
  profile(skin,[[-311,41,49,11,0,.36],[-274,173,165,17,0,.49],
    [-211,267,236,18,0,.61],[-111,347,310,3,0,.77],[1,377,339,-13],
    [121,363,329,-22],[219,326,302,-30],[302,250,239,-31],
    [354,157,155,-28],[373,82,74,-21],[379,11,9,-16]],36,.024)

  // Each dorsal nodule grows out of a rib. Their positions share the
  // same varying arc so there are no detached specks above the skin.
  for(let i=0;i<19;i++){
    const a=2*PI*i/19,offset=sin(i*4)*.072
    const line=(h,w,d,k,c)=>{
      const u=a+offset+h*.00063
      return [sin(u)*w,h,cos(u)*d-(h>0?27:12),k,c]
    }
    const knots=[line(376,37,31,4,1),line(352,141,147,17,1),
      line(307,236,228,25,1),line(225,306,291,31+6*sin(i*3),.91),
      line(137,351,322,19,.86),line(55,366,326,12,.64),
      line(-26,353,321,7,.46),line(-130,310,261,4,.41)]
    path(i%3?skin:leaf,knots,9)
    for(let j=1;j<=3;j++){
      const [x,y,z,width]=knots[j],u=a+offset+y*.00063
      const size=6+8*sin(i*31+j)**2
      oval(j===3?0x819448:leaf,x+sin(u)*(width-4),y+size*.36,z+cos(u)*(width-4),
        size,size*1.28,size,6)
    }
  }
  // Both lids pivot about the globe, keeping its curvature through
  // the full blink. The raised lip and the inner fold move with them.
  oval(ink,0,-83,248,252,201,125,24)
  const lids=[]
  for(const k of [-1,1]){
    const brow=[],rim=[],fold=[]
    for(let i=0;i<=24;i++){
      const a=i*PI/24,c=cos(a),s=sin(a)
      brow.push([276*c,-82+k*(199*s+9)-12*c*c,207+78*s,10+(k>0?32:24)*s,.61+s*.39])
      rim.push([233*c,-83+k*4*s,266+183*s,5+8*s])
      fold.push([232*c,-83+k*38*s,266+179*s,3+6*s])
    }
    bind(root)
    path(k>0?skin:deep,brow,9)
    const lid=bone(root,0,-83,266)
    lids.push(lid)
    sheet(k>0?skin:deep,26,10,(u,v)=>{
      const a=PI*(u-.5),b=v*1.98,rad=184*cos(a)
      return [233*sin(a),-83+k*rad*sin(b),266+rad*cos(b),.61+.32*cos(v*PI)]
    },k<0)
    path(0x814432,rim,8)
    path(leaf,fold,7)
  }
  const irises=[]
  function globe(x,y,z,w,h,d,small=false){
    const start=r.count,rows=[],n=small?7:13
    for(let i=0;i<=n;i++){
      const a=(i/n-.5)*3.11
      rows.push([y+h*sin(a),w*cos(a),d*cos(a),z,x])
    }
    profile(0x829cf7,rows,small?14:36)
    irises.push({start,end:r.count,x,y,w,h,small})
  }
  const eye=bone(root,0,-83,266)
  globe(0,-83,266,222,162,156)
  const stems=[],blends=[]
  // Sample through each bend, then blend the two neighboring bones
  // along that continuous tube. Rigid ends stay attached to the lens.
  function tendon(hue,points,n,from,to){
    const knots=[]
    // Two rounds of corner cutting preserve the rooted and tapered
    // ends while removing kinks, including at the narrow lower elbows.
    let arc=points
    for(let pass=0;pass<2;pass++){
      const next=[arc[0]]
      for(let i=1;i<arc.length;i++){
        const p=arc[i-1],q=arc[i]
        for(const f of [.25,.75])next.push(p.map((v,k)=>T.MathUtils.lerp(v,q[k],f)))
      }
      next.push(arc.at(-1))
      arc=next
    }
    for(let i=0;i<arc.length;i++){
      if(i===1||i===arc.length-2)continue
      knots.push([...arc[i],.69+.29*sin(i*.15)])
    }
    blends.push({start:r.count,n,rows:knots.length,from:from.userData.index,to:to.userData.index})
    path(hue,knots,n)
  }
  for(let j=0;j<5;j++){
    const a=j*2*PI/5+PI,low=j===2||j===3
    const x=sin(a)*(low?1.29:1),z=cos(a)
    const height=[143,197,-146,-152,201][j]
    const X=737*x,Z=low?525:727*z
    const stem=bone(root,low?363*x:264*x,-19,low?127:251*z)
    const tip=bone(stem,540*x,low?-33:-78,low?225:477*z)
    const lower=low?-62:-8
    tendon(skin,[
      [low?371*x:261*x,-53,low?131:255*z,98],
      [low?514*x:394*x,low?-28:-97,low?156:366*z,74],
      [545*x,low?-53:-57,low?245:456*z,48],
      [629*x,height+lower,low?353:556*z,39],
      [X,height,Z,57]
    ],11,stem,tip)
    oval(skin,X,height,Z,105,103,96,16)
    oval(deep,X,height,Z+54,87,82,63,15)
    const lens=bone(tip,X,height,Z+66)
    globe(X,height,Z+84,63,58,56,true)
    const tail=bone(tip,X,height-42,Z)
    const arc=56*cos(j*3+seed),end=-511+49*cos(j+seed)
    const curl=bone(tail,X+arc,(height+end)*.52,Z+89*z)
    tendon(deep,[[X,height-31,Z,52],[X+25*x,height-119,Z+34*z,37],
      [X+arc,(height+end)*.5,Z+89*z,24],[X+arc*.62,end+118,Z+141*z,14],
      [X-arc*.66,end,Z+123*z,2]],8,tail,curl)
    stems.push({a,stem,tip,lens,tail,curl})
  }
  const group=new T.Group(),mesh=r.finish({hover:.91,padding:.72})
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes
  const lens=new T.BufferAttribute(new Float32Array(position.count*3),3)
  for(const {start,end,x,y,w,h,small} of irises){
    for(let i=start;i<end;i++)lens.setXYZ(i,(position.getX(i)*1000-x)/w,(position.getY(i)*1000-y)/h,small?1:.5)
  }
  mesh.geometry.setAttribute('lens',lens)
  for(const {start,n,rows,from,to} of blends){
    for(let i=0;i<rows;i++){
      const f=smoothstep(i/(rows-1),.16,.84)
      for(let k=start+n*i;k<start+n*(i+1);k++){
        skinIndex.setXY(k,from,to)
        skinWeight.setXY(k,1-f,f)
      }
    }
  }
  const signal={wind:{value:0},thrust:{value:0},live:{value:1}}
  mesh.material=membranes(signal)
  group.add(mesh)
  group.name='Gazer'
  let fall=o.remains?1:0,last
  group.userData.animate=(time,walking,speech,frame,framed,ctx)=>{
    const t=time+seed,dt=clamp(time-(last??time),0,.1)
    last=time
    fall=damp(fall,(ctx?.actor??o).hp<=0?1:0,9,dt)
    const {wind=0,thrust=0,flinch=0}=ctx?.battle??{}
    const live=1-fall,h=.948+.059*sin(2.2*t)+.118*wind-.063*thrust
    signal.wind.value=wind*live
    signal.thrust.value=thrust*live
    signal.live.value=live
    root.position.set(.027*sin(1.53*t)*live,h*live+.314*fall,(.178*thrust-.104*wind)*live)
    root.scale.y=1-.43*fall
    root.rotation.set((.055*sin(1.5*t)+.083*thrust-.143*flinch-.077)*live,
      .056*cos(t*1.46)*live,.052*cos(t*2.19)*live+.048*fall)
    const intent=clamp(wind+thrust,0,1)
    const blink=Math.pow(Math.max(0,sin(t*1.76)),87)*(1-intent)
    const open=live*(1-blink)*(1-.64*flinch)
    lids[0].rotation.x=(.899+.158*wind-.087*thrust)*open
    lids[1].rotation.x=-(.827+.353*wind-.103*thrust)*open
    eye.rotation.set((-.112+.041*sin(5.34*t)*(1-intent))*live,
      (clamp(ctx?.watch??0,-.237,.237)+.066*cos(3.7*t)*(1-intent))*live,0)
    for(const {a,stem,tip,lens,tail,curl} of stems){
      const f=t*2.57+a
      stem.rotation.y=(.133*sin(f)+.066*wind)*live
      stem.rotation.x=.15*cos(f)*cos(a)*live
      stem.rotation.z=-.15*cos(f)*sin(a)*live
      const wave=(.25*sin(f-.86)+.47*wind-.258*thrust)*live
      tip.rotation.set(-wave*cos(a),.098*cos(f)*live,wave*sin(a))
      lens.rotation.set(-.155+.23*cos(f*1.7)*(1-intent)*live+.84*fall,-.37*sin(a)+.24*sin(f)*(1-intent)*live,0)
      tail.rotation.set((.15*sin(f-1.2)+(walking?.4:.12))*live,0,.226*cos(f-1.7)*live)
      curl.rotation.set(.32*cos(f-2.1)*live,.14*sin(f)*live,.36*sin(f-2.3)*live)
    }
    group.userData.eyeHeight=root.position.y-.083*root.scale.y
  }
  group.userData.dispose=()=>{mesh.skeleton.dispose();mesh.geometry.dispose();mesh.material.dispose()}
  group.userData.animate(0,false)
  return group
}
