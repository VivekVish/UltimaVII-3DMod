import * as T from 'three';

// Both expressions in portrait 286 share opaque, pearl-coloured eyes.
// Work in the elder bust's coordinates before the speech and eyelid
// morphs, so the lids close over the colour as the actor blinks.
export function erethianFace(geometry,material){
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.abs(x);
    const bulge=(u,v,w,h)=>Math.exp(-(((a-u)/w)**2+((y-v)/h)**2))*T.MathUtils.smoothstep(z,.15,.36);
    const socket=bulge(.13,.505,.098,.052),nose=bulge(0,.37,.096,.091);
    const beard=T.MathUtils.smoothstep(z,.17,.34)*(1-T.MathUtils.smoothstep(y,.04,.22));
    const temple=T.MathUtils.smoothstep(a,.308,.395);
    // Flatten the hair beneath the slanted band, especially at the nape.
    const crown=T.MathUtils.smoothstep(y-.225*z,.633,.726);
    p.setX(i,x*(1-.072*nose-.10*temple+.037*bulge(.2,.421,.085,.076)-.058*beard-.12*crown));
    p.setY(i,y+.19*(y-.506)*socket-.012*nose-.022*beard-.034*crown);
    p.setZ(i,z*(1-.13*crown)+.023*bulge(.04,.567,.125,.039)-.012*socket+.014*bulge(.187,.425,.122,.066));
  }
  material.customProgramCacheKey=()=> 'erethian-face';
  material.onBeforeCompile=shader=>{
    const varying='varying vec3 magePos;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nmagePos=position;');
    shader.fragmentShader=varying+`
      float grainAt(vec2 p){
        vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float furrow(float d,float width,float aa){
        return (1.-smoothstep(0.,width+aa,abs(d))
          -.42*(1.-smoothstep(0.,width+aa,abs(d+width))))*width/(width+aa);
      }
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 p=magePos;
      float x=abs(p.x),y=p.y,aa=length(fwidth(p.xy));
      float nearDetail=1.-smoothstep(.004,.017,aa);
      float front=smoothstep(.18,.32,p.z);
      float grain=grainAt(floor(p.xy*349.))-.5;
      vec2 uv=vec2(x-.126,y-.506);
      float socket=1.-smoothstep(.031,.106,length(uv*vec2(.82,1.4)));
      vec3 dye=diffuseColor.rgb;
      float stone=dot(dye,vec3(.24,.61,.15));
      float hair=1.-smoothstep(.018,.155,dye.r-dye.g);
      // Preserve the painted ridges and mix a few cooler fibres through
      // the sideburns, eyebrows and fork of the beard.
      float wave=atan(p.x,p.z)+.027*sin(22.*y+12.*p.x)+.016*cos(37.*y+13.*p.z);
      float fibre=grainAt(floor(vec2(wave*119.,y*18.)))-.5;
      dye=mix(dye,stone*vec3(1.06,1.075,1.094)*(1.+.185*fibre*nearDetail),hair);
      dye*=mix(vec3(1.),vec3(.9,1.05,1.14),1.-hair);
      float brow=y-.625+.006*cos(14.*x)+.002*sin(43.*p.x+.7);
      float lines=(furrow(brow,.005,aa)+.68*furrow(brow-.036,.004,aa)+
        .51*furrow(brow-.061+.004*cos(19.*x),.003,aa))*(1.-smoothstep(.13,.24,x));
      float bag=y-.458-2.2*(x-.134)*(x-.134);
      lines+=(furrow(bag,.005,aa)+.48*furrow(bag+.019,.004,aa))*
        smoothstep(.059,.103,x)*(1.-smoothstep(.184,.236,x));
      float corner=x-.174;
      lines+=(furrow(uv.y+.23*corner,.0035,aa)+.74*furrow(uv.y+.58*corner,.003,aa)+
        .65*furrow(uv.y-.18*corner,.003,aa))*smoothstep(.004,.023,corner)*(1.-smoothstep(.032,.096,corner));
      dye*=1.+front*(nearDetail*grain*.13-.44*lines-.21*socket);
      // A narrow wet rim, blue-grey limbus and shaded upper lid keep
      // the unseeing eyes embedded in the sockets under changing light.
      float opening=length(vec2(uv.x*.395,uv.y+.001));
      float eye=front*(1.-smoothstep(.012,.021+aa*.28,opening));
      float radius=length(uv);
      vec3 pearl=mix(vec3(.84,.89,.92),vec3(.48,.565,.66),smoothstep(.003,.018,radius));
      pearl=mix(pearl,vec3(.69,.71,.72),smoothstep(.018,.03,radius));
      pearl*=1.-.45*smoothstep(.001,.019,uv.y)-.23*smoothstep(.008,.019,opening);
      pearl+=.24*(1.-smoothstep(0.,.006+aa,length(uv-vec2(-.006*sign(p.x),.004))));
      diffuseColor.rgb=mix(dye,pearl,eye);
    `);
  };
}

// A fitted cobalt cap with a folded band. Each ring gives the crown
// height, width, depth, forward offset, slope and cloth colour.
export function erethianCap(portrait,material){
  const rows=[
    [.662,.331,.358,.021,.088,0x131742],[.658,.35,.38,.021,.089,0x171d5a],
    [.666,.354,.385,.021,.09,0x343f9b],[.674,.355,.384,.023,.09,0x1b2471],
    [.702,.351,.38,.027,.086,0x25338d],[.708,.352,.381,.027,.085,0x505cbe],
    [.715,.349,.38,.029,.084,0x293697],[.721,.345,.376,.03,.082,0x161f6b],
    [.738,.348,.373,.034,.08,0x273592],[.778,.338,.353,.042,.07,0x3546b0],
    [.84,.306,.315,.051,.055,0x3445aa],[.9,.263,.26,.062,.04,0x3345a9],
    [.949,.198,.19,.073,.025,0x3d50b7],[.982,.118,.11,.077,.01,0x394bb3],
    [.998,.051,.05,.08,.004,0x30419d],[1,.001,.001,.08,0,0x28398e]
  ];
  const positions=[],colors=[],uv=[],indices=[],c=new T.Color(),n=112;
  for(const [j,[y,w,d,z,tilt,tint]] of rows.entries()){
    for(let i=0;i<=n;i++){
      const a=2*Math.PI*(i/n-.5),s=Math.sin(a),f=Math.cos(a);
      const seam=Math.pow(Math.abs(Math.sin(4*a)),24);
      const fold=j<8?0:.015*Math.cos(17*a+y*11)*(1-y)*3-.017*seam;
      const k=positions.length/3;
      positions.push(w*s*(1+fold),y+tilt*f+.007*s,z+d*f*(1+fold));
      c.setHex(tint).multiplyScalar(1+fold*6-.13*seam);
      colors.push(c.r,c.g,c.b);
      uv.push(i/n*3,(y-.65)*2);
      if(i&&j)indices.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k);
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  for(const [name,data,size] of [['position',positions,3],['color',colors,3],['uv',uv,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,size));
  g.computeVertexNormals();
  const cap=new T.Mesh(g,material);
  cap.name='Erethian’s cap';
  cap.castShadow=cap.receiveShadow=true;
  portrait.add(cap);
  return cap;
}
