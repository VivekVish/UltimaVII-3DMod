import * as T from 'three'
import {hydraHead} from './hydra-head.js'
import {stepFoot,legSolver,isProne} from './people-stance.js'

const {sin,cos,abs,max,min,PI}=Math
const {damp,clamp,lerp}=T.MathUtils
const sides=[-1,1]
const green=0x295f38,moss=0x3a783f,leaf=0x619844,gold=0xb9af68,claw=0x29325c

// Three distinct portraits, one actor. Usecode 0495 keeps each portrait
// on screen while the next one speaks. The native face number indicates
// the active head, even on pages containing only a stage direction.
export function hydraPortrait(face){
  return face===280||face===281||face===282
}

function expressions(){
  return {value:Array.from({length:3},()=>new T.Vector4(0,0,0,0))}
}
function hide(heat,mood=expressions()){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.51})
  m.onBeforeCompile=s=>{
    s.uniforms.hydraHeat=heat
    s.uniforms.hydraMood=mood
    const varying=`varying vec3 rest,projection,orb;
      uniform vec4 hydraMood[3];
      vec4 expressionAt(float x){
        return x<-.4?hydraMood[0]:x>.4?hydraMood[2]:hydraMood[1];
      }
      `
    s.vertexShader=varying+'attribute vec3 irisCoord;\n'+s.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      rest=position; orb=irisCoord; projection=normal;
      if(orb.z<-.5)transformed.y+=dot(orb.xy,expressionAt(position.x).zw);
      `)
    s.fragmentShader=varying+`
      uniform vec2 hydraHeat;
      // Warp a staggered lattice in the bind pose. Slip the lower rim
      // of each shield over the next row and taper the tip into a keel.
      vec3 pebble(vec2 uv){
        uv+=.155*sin(uv.yx*.641)+.115*cos(uv*.431)+.077*sin((uv-uv.yx)*.84);
        uv.y+=.128*abs(fract(uv.x)-.5);
        vec2 offset=vec2(.5*mod(floor(uv.y),2.),0.);
        vec2 cell=fract(uv+offset)-.5;
        vec2 index=floor(uv+offset);
        vec3 seed=fract(index.xyx*vec3(.1031,.1030,.0973));
        seed+=dot(seed,seed.yzx+33.33);
        float fleck=fract((seed.x+seed.y)*seed.z);
        float fade=1.-smoothstep(.18,1.,length(fwidth(uv)));
        cell.x+=.074*(fleck-.5);
        float plate=length(cell*vec2(1.-.29*cell.y,.85))+.08*abs(cell.x);
        float ridge=1.-smoothstep(.021,.537,plate);
        float lip=smoothstep(.32,.545,plate);
        float keel=(1.-smoothstep(.0,.126,abs(cell.x)))*ridge;
        return fade*vec3(fleck-.5,ridge,.3*ridge+.149*keel-.245*lip+.13*cell.y);
      }
      `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float scales=smoothstep(.82,1.26,vColor.g/(.001+vColor.r))*(1.-step(vColor.g,vColor.b));
      // Interpolate the normal before computing projection weights.
      // MSAA can evaluate a thin crest outside its triangle's centre.
      vec3 blend=pow(abs(projection),vec3(4.));
      vec3 weight=blend/max(1.e-6,dot(blend,vec3(1.)));
      vec3 coord=rest*vec3(64.,56.,61.);
      vec3 cell=pebble(coord.yz)*weight.x+pebble(coord.xz)*weight.y+pebble(coord.xy)*weight.z;
      float ridges=cell.g,relief=cell.b;
      float mottling=sin(12.*rest.x+5.*rest.z)*cos(6.*rest.x-11.*rest.y)+.47*cos(34.*rest.y-12.*rest.z)
        +.31*sin(72.*rest.x-63.*rest.z+26.*rest.y);
      float bands=smoothstep(-.42,.52,mottling+.38*cell.r);
      diffuseColor.rgb*=1.+scales*(relief+.39*cell.r+.54*bands-.275);
      diffuseColor.rgb+=vec3(.071,.078,.024)*scales*bands*smoothstep(.247,.48,cell.r);
      diffuseColor.rgb+=vec3(.002,.011,.016)*scales*(1.-bands);
      float belly=smoothstep(.17,.38,vColor.r)*smoothstep(.08,.21,vColor.g)*(1.-smoothstep(.16,.37,vColor.b));
      float line=rest.y*16.7+sin(rest.x*12.)*.18+sin(rest.x*4.)*.49+rest.z*2.71;
      float closeUp=1.-smoothstep(.1,.52,fwidth(line));
      float lip=fract(line+relief*.038);
      float glaze=(smoothstep(.0,.26,lip)-smoothstep(.83,1.,lip))*.61-.525;
      float quill=sin(rest.x*253.+rest.z*140.+cos(36.*rest.y)*1.2);
      diffuseColor.rgb*=1.+belly*(closeUp*(glaze+.043*quill)+.122*mottling+.171*cell.r+.227*relief-.054);
      float iris=max(0.,orb.z);
      if(iris>.5){
        vec4 pose=expressionAt(rest.x);
        vec2 q=orb.xy-pose.xy;
        float ring=length(q),angle=atan(q.y,q.x+.0001);
        float veins=sin(angle*43.+ring*4.)*.5+sin(angle*82.-ring*8.)*.22;
        float radial=.68+.315*veins+.124*cos(ring*42.);
        float pupil=smoothstep(.105,.146+fwidth(q.x),abs(q.x)+.184*q.y*q.y);
        float light=1.-smoothstep(.034,.142,length(q-vec2(-.275,.275)));
        light+=.59*(1.-smoothstep(.014,.064,length(q-vec2(-.105,.332))));
        float limbal=1.-smoothstep(.61,.84,ring);
        float shadow=1.-.65*smoothstep(.18,.58,q.y);
        float visible=1.-smoothstep(.68,.98,pose.z);
        diffuseColor.rgb=vec3(.002,.004,.006)+vColor.rgb*limbal*pupil*radial*shadow*visible;
        totalEmissiveRadiance+=(diffuseColor.rgb*.52+vec3(.89,.92,1.)*light)*hydraHeat.y*visible;
      }
      float middle=1.-smoothstep(.05,.24,abs(rest.x));
      totalEmissiveRadiance+=vec3(1.,.114,.002)*hydraHeat.x*middle*exp(-7.*abs(rest.y-1.67))*smoothstep(.58,1.19,rest.z);
      `)
      .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.412,.54-.213*ridges,scales)-.19*iris;
      `)
      .replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 b=cross(dy,normal),t=cross(normal,dx);
      float det=dot(dx,b);
      float bump=.0031*relief*scales+(.0048*glaze+.00039*quill)*belly*closeUp;
      normal=normalize(max(1.e-10,abs(det))*normal-sign(det)*(dFdx(bump)*b+dFdy(bump)*t));
      `)
  }
  return m
}

function body(r,root){
  const torso=r.bone(root,0,682,0)
  const shell=[[184,120,235,-122],[220,366,613,-155],[337,513,894,-142],
    [523,629,1042,-126],[708,641,1120,-144],[847,587,1073,-135],
    [995,475,907,-84],[1083,328,682,-40],[1124,97,271,-10]]
  r.profile(green,shell,32,.017)
  // Stagger the dorsal plates and curl their edges down into the hide.
  // Following the torso's flutes keeps them flush even in a deep breath.
  for(const side of sides)for(let band=0;band<4;band++){
    const count=14-band*2
    for(let i=0;i<count;i++){
      const shade=(i+2*band)%5===3?moss:band===3?0x407343:0x326943
      r.sheet(shade,5,5,(u,v)=>{
        const at=3.74+.94*band+1.28*v
        const n=Math.floor(at)
        const [y,w,d,z]=shell[n].map((x,k)=>lerp(x,shell[n+1][k],at-n))
        const a=side*(.5+2.58*(i+.35+(u-.5)*(1.26-.76*v)+.34*(band%2)+.24*(1-v))/count)
        const rise=sin(u*PI)*sin(v*PI),lift=(51-3*band)*rise-13
        const fold=1+.017*cos(8*a)
        return [(w*fold+lift)*sin(a),y+lift*(.18+.27*band),z+(d*fold+lift)*cos(a),.59+.51*rise+.15*v]
      },side<0)
    }
  }
  r.profile(gold,[[172,114,364,73],[213,307,671,64],[331,427,823,95],
    [461,472,847,142],[587,438,792,214],[735,406,611,330],[815,311,416,477],
    [908,241,309,498],[981,135,187,366]],28)
  for(const s of sides)for(let i=0;i<9;i++){
    const z=413-i*151,h=1164-.00024*z*z
    r.path(i%2?moss:leaf,[[s*123,h-147,z,99],[s*106,h-34,z-18,71],[s*86,h+59,z-97,4]],9)
  }
  const tails=[]
  for(const s of [-1,0,1]){
    const k=s||.35,x=s*287
    const base=r.bone(torso,x,618,-741)
    r.path(green,[[x*.82,679,-643,258],[x,588,-965,224],[x+k*134,452,-1196,161],
      [x+k*272,324,-1407,131],[x+k*387,251,-1541,108]],16)
    for(let i=0;i<4;i++){
      const u=x+k*(69+i*77),y=685-98*i,z=-1130-i*115,w=51-i*7
      r.path(moss,[[u,y-81,z+47,w],[u,y,z,w],[u+k*8,y+w,z-36,w*.59],
        [u+k*34,y+w*1.41,z-86,2]],8)
    }
    const tail=r.bone(base,x+k*358,257,-1504)
    const span=s===0?1.121:1
    r.path(green,[[x+k*309,283,-1451,111],[x+k*414,234,-1578,109],
      [x+k*586,197,-1690*span,92],[x+k*694,187,-1834*span,71],
      [x+k*667,225,-1976*span,55],[x+k*549,301,-2065*span,34],[x+k*424,371,-2007*span,3]],13)
    tails.push({s,base,tail})
  }
  return {torso,tails}
}

function leg(r,root,s,f){
  const thigh=r.bone(root,0,0,0),w=f===1?.83:1
  r.path(green,[[0,72,0,118],[0,-44,0,246*w],[s*57,-205,0,244*w],
    [s*49,-333,0,178*w],[0,-441,0,142*w]],16)
  r.oval(moss,s*131*w,-174,18,137*w,201,154,12)
  r.oval(green,0,-443,0,134,132,127,10)
  const shin=r.bone(root,0,0,0)
  r.path(green,[[0,19,0,112],[0,-101,0,146],[0,-192,0,125],
    [0,-303,0,78],[0,-407,0,98]],13)
  r.path(leaf,[[s*92,-29,0,62],[s*99,-125,5,61],[s*48,-342,19,23]],9)
  const foot=r.bone(root,0,0,0)
  r.profile(green,[[13,103,160,46],[43,166,161,53],[107,141,122,23],[165,75,78,-21]],12)
  for(let i=-1;i<=1;i++){
    const z=266-abs(i)*54,x=i*134
    r.path(moss,[[x*.34,84,55,67],[x*.71,65,z*.62,55],[x,49,z,43],[x*1.16,42,z+55,38]],9)
    r.path(claw,[[x*1.1,52,z+21,41],[x*1.19,61,z+74,35],[x*1.32,44,z+123,24],[x*1.37,8,z+143,2]],10)
  }
  const rest=new T.Vector3(s*.849,0,f*.71-.092)
  return {s,f,rest,anchor:rest.clone(),swing:0,thigh,shin,foot,hip:new T.Vector3(s*.441,-.021,f*.55-.146),sole:{x:0,y:0,z:0,ground:0}}
}

// Use the same neck stations for the armour and its moving skin.
// Each small shield bed overlaps the previous row. Its edge is buried
// in the larger section, keeping the outline clean at the joint.
function scutes(r,rows,s){
  for(const side of sides){
    const layers=s?9:12
    for(let i=0;i<layers;i++){
      const t=i/layers
      const angle=1.106+.12*t+.023*cos(26*t+s*side)
      const width=.34+.07*sin(11*t+side)
      for(const j of [0,1]){
        r.sheet(j?green:i%3?moss:leaf,5,5,(u,v)=>{
          const at=(s?2.08:1.13)+(s?4.25:5.45)*(i+v*1.26+j*.45)/layers
          const start=Math.floor(at)
          const [y,w,d,z,x]=rows[start].map((a,k)=>lerp(a,rows[start+1][k],at-start))
          const a=side*(angle+j*.482+(u-.5)*width*(.5+1.3*v)+.17*(1-v))
          const rise=sin(u*PI)*sin(v*PI)
          const h=rise*(31-9*t)-9
          return [x+(w+h)*sin(a),y+14*(2*u-1),z+(d+h)*cos(a),.61+.39*rise+.16*(1-u)]
        },side===-1)
      }
      if(i%2===0){
        const at=(s?2.4:1.74)+(s?4:5.3)*t,n=Math.floor(at)
        const [y,w,d,z,x]=rows[n].map((v,k)=>lerp(v,rows[n+1][k],at-n))
        const h=94-33*t
        r.path(moss,[[x+side*w*.52,y-48,z-d*.63,36],[x+side*w*.65,y,z-d*.76,43],
          [x+side*w*.71,y+h*.47,z-d*.83-h*.38,26],[x+side*w*.69,y+h*.74,z-d*.82-h,2]],9)
      }
    }
  }
}

function crest(r,torso,s){
  const x=s*794,y=s?1537:1851,z=s?809:739
  const rows=[[432,227,234,385,s*228],[612,242,263,534,s*299],
    [802,224,212,614,s*448],[958,189,174,583,s*583],
    [1104,169,158,542,s*691],[lerp(1104,y,.42),156,149,548,s*759],
    [lerp(1104,y,.72),154,155,602,s*803],[y-54,175,188,z-69,x],[y+36,161,156,z,x]]
  if(!s){
    rows[0]=[456,317,278,674,0]
    rows[1]=[612,293,291,735,0]
    rows[2]=[802,252,260,744,0]
    rows[3]=[958,209,214,692,0]
  }
  const first=r.count,count=24
  r.profile(green,rows,count)
  const armored=r.count
  scutes(r,rows,s)
  const end=r.count
  const base=r.bone(torso,rows[1][4],612,534)
  const neck=r.bone(base,rows[4][4],1104,542)
  const parts=hydraHead(r,neck,s,x,y,z)
  // Blend adjoining vertebrae over full rings, including the transition
  // into the jaw. The pale belly follows the same moving surface.
  function skin({attributes:{color,skinWeight,skinIndex,position,irisCoord}}){
    for(let i=0;i<2*13*5;i++){
      const t=Math.floor(i/13)%5/4
      skinIndex.setXY(parts.lining+i,parts.jaw.userData.index,parts.skull.userData.index)
      skinWeight.setXY(parts.lining+i,1-t,t)
    }
    for(const eye of parts.irises)for(let p=eye.start;p<eye.end;p++){
      irisCoord.setXYZ(p,(1000*position.getX(p)-eye.x)/55,(1000*position.getY(p)-eye.y)/46,1)
    }
    for(const {start,end,blink,snarl} of parts.tissue)for(let p=start;p<end;p++){
      const dx=abs(position.getX(p)-x*.001)
      const taper=clamp(1.27-abs(dx-.139)*10,0,1)
      irisCoord.setXYZ(p,taper*blink,taper*snarl,-1)
    }
    const joints=[torso,base,neck,parts.skull]
    const blend=[0,.38,.92,1.17,1.47,1.85,2.07,2.62,3]
    function weight(p,station){
      const n=min(2,Math.floor(station)),t=station-n
      skinIndex.setXY(p,joints[n].userData.index,joints[n+1].userData.index)
      skinWeight.setXY(p,1-t,t)
    }
    for(let p=armored;p<end;p++){
      const h=position.getY(p)*1000
      let i=0
      while(i<rows.length-2&&rows[i+1][0]<h)i++
      weight(p,lerp(blend[i],blend[i+1],clamp((h-rows[i][0])/(rows[i+1][0]-rows[i][0]),0,1)))
    }
    for(let i=0;i<rows.length;i++)for(let j=0;j<count;j++){
      const p=first+i*count+j
      weight(p,blend[i])
      const c=cos(j*2*PI/count)
      if(c>.42){
        const k=.37+.67*c+.053*(i%2),fade=s?clamp((i-1)*.57+c*.21,0,1):1
        color.setXYZ(p,lerp(.023,.46*k,fade),lerp(.091,.407*k,fade),lerp(.029,.147*k,fade))
      }else if(c>.21)color.setXYZ(p,.09,.16,.019)
    }
  }
  return {s,base,neck,skin,...parts}
}

// The 778/3 body sprite ends in three short, torn necks. Bake those
// directly for the searchable remains. Unconscious actors keep all three
// live heads and can stand back up without replacing their meshes.
function severed(r,torso,s){
  r.bind(torso)
  const x=s*644,y=s?407+43*s:493,z=s?1092-67*s:1324
  r.path(green,[[s*206,655,247,268],[s*356,628,603,261],
    [s*527,(y+522)*.5,z-213,203],[x,y,z,174]],20)
  const ring=[[x,y,z-43,181],[x,y-11,z+31,162],[x,y-12,z+47,121]]
  r.path(0x541827,ring,16)
  r.oval(0x802332,x,y-9,z+43,128,103,31,13)
  r.oval(0x431927,x-29,y-35,z+61,63,48,23,11)
  r.oval(0xb18c6f,x+38,y+38,z+68,34,31,21,10)
  r.path(0x641825,[[x+73,y+128,z+18,31],[x+47,y+169,z-42,28],
    [x+22,y+183,z-95,22],[x-s*76,y+215,z-149,3]],9,.7)
  for(let j=-1;j<=1;j++){
    const u=x+j*69
    r.path(0x521828,[[u,y-109,z+31,25],[u+6,y-158,z+9,21],
      [u-7,y-184,z-48+j*29,10],[u+12,y-197,z-98+j*41,2]],7)
  }
}

let fallen
export function fallenHydra(){
  return fallen??=hide({value:new T.Vector2(0,0)})
}

// Only Shanda's original stage directions produce these short breaths.
// They stay attached to his snout and have no effect on combat damage.
function breath(skull){
  const geometry=new T.BufferGeometry(),seeds=[]
  for(let i=0;i<64;i++)seeds.push(i%2?1:-1,i/64,sin(i*199))
  geometry.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
  const pulse={value:new T.Vector3()}
  const material=new T.ShaderMaterial({
    uniforms:{pulse},transparent:true,depthWrite:false,
    vertexShader:`
      uniform vec3 pulse;
      varying float light,opacity,life,spark,salt;
      void main(){
        salt=position.z;
        spark=step(.81,abs(salt))*pulse.y;
        float t=fract(position.y+pulse.x*(1.19+1.06*pulse.y+.57*spark));
        float side=position.x,whorl=sin(9.*t-pulse.x*12.);
        // Two narrow streams leave the nostrils. The central fire jet
        // follows the open jaw and spreads before its hot tip curls up.
        vec3 steam=vec3(side*(.075+t*.165),.014+.259*t*t,.528+.317*t);
        vec3 core=vec3(.039*t*whorl,-.193-.185*t+.21*t*t*t,.466+.791*t);
        vec3 p=mix(steam,core,pulse.y);
        p+=t*(.056+.102*spark)*vec3(sin(14.*salt),cos(19.*salt),sin(5.*salt));
        p.y+=spark*(.167+.062*salt)*t*t;
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        float size=mix(69.+96.*t,147.+171.*t,pulse.y)*(1.+.2*salt);
        gl_PointSize=clamp(mix(size,12.,spark)*(.57+.43*pulse.z)/max(.56,-v.z),1.,164.);
        life=t;
        opacity=pulse.z;
        light=pulse.y;
      }`,
    fragmentShader:`
      varying float light,opacity,life,spark,salt;
      float noise2(vec2 p){
        vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float billow(vec2 p){
        vec2 q=floor(p),a=fract(p);
        a=a*a*(3.-2.*a);
        return mix(mix(noise2(q),noise2(q+vec2(1.,0.)),a.x),
          mix(noise2(q+vec2(0.,1.)),noise2(q+vec2(1.)),a.x),a.y);
      }
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float cloud=max(0.,1.-dot(p,p));
        if(cloud<=0.)discard;
        vec2 drift=vec2(salt*23.+1.2*life,4.*life+salt);
        float curl=billow(p*2.21+drift);
        p.x+=light*(curl-.5)*.76;
        float edge=.72*curl+.28*billow(p*6.7+drift.yx);
        float core=max(0.,1.-length(p*vec2(1.18,.83)));
        float heat=clamp((1.-.89*life)*(.71*core+.78*edge),0.,1.);
        vec3 flame=mix(vec3(1.,.133,.018),vec3(1.,.705,.085),smoothstep(.22,.67,heat));
        flame+=vec3(.12,.32,.76)*smoothstep(.59,1.,heat);
        float alpha=mix(.22*edge,.052+.295*smoothstep(.12,.73,heat)*edge,light)*cloud;
        vec3 tint=mix(vec3(.58,.66,.71)+edge*.27,flame,light);
        gl_FragColor=vec4(mix(tint,vec3(1.,.81,.35),spark),
          mix(alpha,cloud,spark)*(1.-life*life)*opacity);
      }`
  })
  const mist=new T.Points(geometry,material)
  mist.frustumCulled=false
  skull.add(mist)
  return {
    pulse(time,fire,smoke){
      mist.visible=fire+smoke>.01
      pulse.value.set(time,fire>0?1:0,max(fire,smoke))
    },
    dispose(){geometry.dispose();material.dispose()}
  }
}

// Match staged actions independently of quoted lines, so a name
// mentioned by a brother never moves Shanda's mouth.
function direction({face,line}){
  const text=(line||'').replace(/["“][^"”]*(?:["”]|$)/g,' ')
  const middle=face===281
  return {
    opening:face===280&&/see a three-headed hydra/i.test(text),
    smoke:middle&&/puff of smoke|snorts?|snorting/i.test(text),
    flame:middle&&/burst of flame|breathes a bit of fire/i.test(text),
    growl:middle&&/growl|roars/i.test(text),
    shake:middle&&/shakes his head/i.test(text),
    nod:middle&&/nods his head/i.test(text),
    roll:middle&&/rolls his eyes/i.test(text),
    shift:/shifts its weight/i.test(text),
    angry:/enraged|glares|growls|roars|grins wickedly/i.test(text),
    address:/addresses his brothers/i.test(text),
    lick:/lick(?:s|ing) his lips/i.test(text),
    wake:/wakes with a start|looks up/i.test(text)
  }
}

export function createHydra(r,obj){
  const group=new T.Group(),root=r.bone(null,0,0,0)
  group.name='Hydra'
  const {torso,tails}=body(r,root),legs=[]
  const heads=[]
  for(const s of [-1,0,1]){
    if(obj.remains)severed(r,torso,s)
    else heads.push(crest(r,torso,s))
  }
  for(const s of sides)for(const f of sides)legs.push(leg(r,root,s,f))
  const mesh=r.finish({padding:1.1})
  mesh.geometry.setAttribute('irisCoord',new T.BufferAttribute(new Float32Array(r.count*3),3))
  for(const h of heads)h.skin(mesh.geometry)
  const heat={value:new T.Vector2()},mist=heads.length?breath(heads[1].skull):null
  const mood=expressions()
  mesh.material=hide(heat,mood)
  group.add(mesh)
  group.userData.soles=legs.map(l=>l.sole)
  group.userData.dispose=()=>{
    mist?.dispose()
    mesh.geometry.dispose()
    mesh.material.dispose()
    mesh.skeleton.dispose()
  }
  const solve=legSolver(),hip=new T.Vector3(),ankle=new T.Vector3()
  let last,yaw,phase=.19,pace=0,look=0,fall=isProne(obj)?1:0
  let active,start=0,cue={},lean=0,dozing=false
  group.userData.animate=(t,walking,speech,frame,framed,context)=>{
    const dt=clamp(t-(last??t),0,.1)
    last=t
    const move=context?.move,angle=move?.yaw??0
    const turn=move?.warp?0:angle-(yaw??angle)
    yaw=angle
    const travel=move?.warp?0:move?.travel??(walking?dt*2.6:0)
    const stride=1.38,distance=travel+.95*abs(Math.atan2(sin(turn),cos(turn)))
    phase=move?.warp?.19:(phase+distance/stride)%1
    pace=move?.warp?0:damp(pace,distance>.0001?1:0,15,dt)
    const actor=context?.actor??obj
    fall=damp(fall,isProne(actor)?1:0,8,dt)
    const alive=1-fall
    const {wind=0,thrust=0,flinch=0}=context?.battle??{}
    const load=wind*alive,hit=thrust*alive,pain=flinch*alive
    const inhale=sin(t*1.83+.24*sin(t*.73))*alive
    const watch=(context?.distance??30)<13?clamp(context.watch??0,-1,1):0
    look=damp(look,watch,7,dt)
    const gaze=look*alive
    const speechPage=context?.hydra
    if(speechPage?.id!==active){
      active=speechPage?.id
      cue=speechPage?direction(speechPage):{}
      // In the opening exchange Shanda sleeps through his brothers'
      // first lines. His first portrait, or leaving dialogue, wakes him.
      if(!speechPage||speechPage.face===281)dozing=false
      else if(cue.opening)dozing=true
      start=t
    }
    const age=t-start,action=alive*clamp(min(age*4,1.92-age*1.2),0,1)
    const fire=cue.flame?action:0,smoke=cue.smoke?action:0
    lean=damp(lean,cue.shift?action*sin(age*3.84):0,9,dt)
    const roll=sin(phase*2*PI)*pace*alive+.88*lean
    heat.value.set(fire,alive)
    mist?.pulse(t,fire,smoke)
    torso.position.set(.069*roll-.068*pain,.682+.017*inhale+.031*roll*roll-(obj.remains?.322:.229)*fall+.03*load,
      -.145*load+.119*hit-.107*pain)
    torso.scale.set(1+.009*inhale,1+.017*inhale-.31*fall,1+.007*inhale)
    torso.rotation.set(.036*hit-.045*load,.046*roll+.035*gaze,.047*roll+.052*pain)
    for(const {s,base,tail} of tails){
      const wave=t*1.64+s*2.29
      base.rotation.set(.021*sin(wave)*alive-.051*fall+.029,.083*cos(wave)*alive-.077*roll+.09*fall,0)
      tail.rotation.set(.041*sin(wave-1.27)*alive-.043*fall,.271*cos(wave-1.22)*alive,0)
    }
    for(const h of heads){
      const {s,base,neck,skull,jaw,fork,gaze:eyes}=h
      const selected=speechPage?.face===281+s,word=selected&&s?speech:0
      h.nap=damp(h.nap??0,!s&&dozing?alive:0,dozing?11:24,dt)
      h.lift=damp(h.lift??0,selected?alive:0,9,dt)
      const wave=t*(1.65+s*.19)+s*2.39+.27*sin(t*.94+s),sway=sin(wave)*alive,peer=cos(wave*.69)*alive
      const wake=selected&&cue.wake?action:0
      const delivery=selected?context?.delivery:null
      const nod=selected&&cue.nod?(delivery?(delivery.nod||0)*alive:action*sin(age*16)):0
      const shake=selected&&cue.shake?(delivery?(delivery.shake||0)*alive:action*sin(age*13)):0
      const roar=selected&&cue.growl?action:0
      const grin=max(0,delivery?.smile||0)*alive
      h.sound=damp(h.sound??0,word,20,dt)
      const speak=h.sound*(.54+.24*sin(t*17)+.17*cos(t*23))
      const lick=selected&&cue.lick?action:0
      const flick=lick||max(0,sin(.95*t+2.51*s))**48*alive*(s?.85:.14)
      // Lead a turn with the eyes. The head follows a moment later,
      // including when a speaker changes mid-sentence or a page closes.
      const listen=framed&&!selected&&speechPage?.face?(speechPage.face-281-s)*.19*(1-h.nap):0
      const target=selected&&cue.address?.35*action:listen
      h.attention=damp(h.attention??0,target,7.5,dt)
      const rollEyes=cue.roll&&selected?(delivery?(delivery.roll||0)*alive:action):0
      const blink=max(0,sin(t*(1.285+s*.11)+s*1.56+.43*peer))**216
      const lid=clamp(blink+h.nap+.43*pain+fall,0,1)
      const pose=mood.value[s+1]
      const fidget=.043*Math.tanh(11*sin(.87*wave))+.017*peer
      pose.x=damp(pose.x,alive*(fidget+.061*gaze+.24*target+.13*rollEyes*cos(age*6)),17,dt)
      pose.y=damp(pose.y,alive*(.021*sway+.279*rollEyes),16,dt)
      pose.z=lid
      pose.w=damp(pose.w,max(grin,selected&&cue.angry?action:0,load,hit*.7,.46*speak),13,dt)
      const recoil=hit*(s?.62:1)
      base.rotation.set(.043*sway-.14*load+.29*recoil-.081*pain+(s?.72:1.03)*fall,
        .18*gaze+.046*peer+.023*roll,-.029*sway+.039*roll-s*.23*fall)
      neck.rotation.set(-.03*sway-.144*load+.153*recoil+.103*h.lift+.106*h.nap-.08*wake+.396*fall,
        .19*gaze-.056*sway-.052*s*alive+s*.062*pain,-s*.029*peer-s*.21*fall)
      skull.rotation.set(.061+.042*peer+.043*speak-.15*recoil+.126*nod+.211*h.nap-.112*wake-.072*roar-.91*fall,
        .45*gaze+.041*peer-.16*s*alive+h.attention+.221*shake,
        .035*sway+.052*s*h.lift+.067*shake+(.18+s*.32)*fall)
      eyes.scale.y=max(.015,1-lid)
      jaw.rotation.x=.037+.021*sway+.36*speak+.38*load+.083*recoil+.13*flick+.1*fall+.11*grin+
        (s?0:fire*.63+smoke*.074+roar*(.41+.079*cos(t*23)))
      fork.scale.z=.39+.66*flick+.39*roar-(s?0:.27*fire)
      fork.rotation.set(.12*lick*sin(t*8),flick*.28*sin(t*11),0)
    }
    group.userData.eyeHeight=lerp(1.79+.017*inhale+.08*load-.156*hit,.57,fall)
    for(const leg of legs){
      const {s,f,foot,sole}=leg
      const step=(phase+(s*f>0?.5:0)+(f<0?.026:0))%1
      const arc=stepFoot(leg,step,pace,dt,move,turn,travel,distance,stride)*alive
      foot.position.x+=s*(.067*arc+(.2+.085*s*f)*fall)
      foot.position.z+=f*(.13+.141*s)*fall
      foot.position.y=.158*arc
      foot.rotation.y=s*(.249+.66*fall)
      sole.x=foot.position.x
      sole.y=foot.position.y
      sole.z=foot.position.z
      hip.copy(leg.hip).applyQuaternion(torso.quaternion).add(torso.position)
      ankle.copy(foot.position)
      ankle.y+=.114
      solve(leg,hip,ankle,.443,.407,s*.88,-f,.223)
    }
  }
  group.userData.animate(0,false,0,obj.frame)
  return group
}
