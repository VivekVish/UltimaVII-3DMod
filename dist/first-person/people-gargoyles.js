import * as T from 'three';
import {gait} from './people-gait.js';
import {motion} from './people-motion.js';
import {fallenCreature} from './people-fallen-creatures.js';
import {fallenBounds} from './people-stance.js';
import {mouthOpening} from './people-speech.js';
import {mouthCurve} from './people-mouth.js';
import {fitMonster} from './people-monsters.js';

const {sin,cos,abs,sqrt,PI,exp,min,max}=Math;
const {lerp,clamp}=T.MathUtils;
const sides=[-1,1], gold=0xeeb453, copper=0x975028, silver=0xc4c9d0;
const ink=0x200e14, fang=0xe6d5ad, claw=0x321a1c;
const eyeBlue=0x3967ea, azure=0x4279b7;
const tint=(a,b,f)=>new T.Color(a).lerp(new T.Color(b),f).getHex();

// Black Gate NPC records and faces. The nobles (473) and warriors (274)
// have wings. The workers (475) and Forskis (805) are wingless.
//           shape, hide,     iris,     horn,     length, stature
const residents={
  65: [473,0x9c302a,0xe8bb44,0xd9a151, .93,1.015], // Wislem
  71: [473,0x86302a,0x94b44e,0xcc9359,1.11,.985], // Inwisloklem
  99: [475,0x904335,0xbda87e,0xad7951, .72,.839], // Fodus
  180:[473,0x962d2d,eyeBlue, 0xb99773,  .91,1.02], // Draxinusom
  181:[274,0xb42c29,0xc1d654,0xd3883c,1.05,1.01],
  182:[473,0xb42a2b,0x97a748,0xe89740,1.05,1],
  183:[473,0x942525,0x708c4c,0xa56b38,1.22,.98],
  184:[473,0xad242e,0x80b645,0xc88243, .83,1.02],
  185:[473,0xa22b2c,0xb0b64b,0xce8743, .76,.96],
  186:[475,0xbd3831,0xb5b552,0xc9873f,1.28,.88],
  187:[475,0xbb362d,0xc6bf61,0xdb9745,1.22,.83],
  188:[475,0xb72c2b,0xabc753,0xe1b067, .89,.89],
  189:[274,0x9f2b27,0x769449,0xde8243, .94,1],
  190:[475,0xa02e2a,0xa9b34a,0xe39551,1.25,.85],
  197:[274,0x972c26,0xaaac68,0xd29a51, .91,1.031], // Horffe
  211:[475,0x9e4033,0x64b562,0xc68b45, .65,.854], // Laplem
  214:[475,0xac3932,0x5ea7f3,0xcf9251,1.13,.924], // Forlem
  215:[473,0x96372c,0xe89d3b,0xb68143,1.12,.973], // Ansikart
  216:[473,0xab3041,0x8fd3be,0xe7b475, .96,.948], // Wis-Sur
  217:[475,0xad502b,0xde5f2b,0xb3743b, .77,.908], // Anmanivas
  218:[475,0x933328,0xc48973,0xc69155, .83,.889], // Foranamo
  219:[473,0x973037,0xe0bb45,0xbe8948,1.11,1.0], // Aurvidlem
  252:[473,0xa23135,0xe3ba4c,0x933d32, .82,.982], // Kallibrus
  274:[805,0x922929,0xd4ad52,0xd19345,1.05,1.017] // Forskis
};
// The Gate chamber uses a second actor record for Forskis. Keep the
// live NPC number in the engine and share the same likeness and rig.
const identity=npc=>npc===298?274:npc;
export function isGargoyle(o){
  return !o.remains&&!o.body&&o.shape!==undefined&&residents[identity(o.npc)]?.[0]===o.shape;
}
export function isTerfinResident(o){
  return o.npc>=180&&o.npc<=190&&isGargoyle(o);
}

// Individual proportions, drawn from the faces and the descriptions
// that introduce each resident. Distances are in millimetres. The
// mouth corner and the brow angle define the resting expression.
//          skull x,y, jaw, cheek, brow, mouth, tusks, horn sweep, tilt
const likeness={
  65: [1.02,1.034,1.07,1.03, .008,-2,  .81, .94,.89],
  71: [ .95,1.01, .94, .96,-.075, 4,  .68,1.08,.74],
  99: [ .97,1.05, .91, .91, .03,-11,  .93, .77,1.28],
  180:[1.00,1.00,1.00,1.025,-.136,13,1.0,1.00,1.0],
  181:[1.06, .95,1.09,1.00,-.091,12, .70,1.03,.97],
  182:[ .99, .98, .97,1.03,-.104,11, .92,1.14,.82],
  183:[1.03,1.03,1.01, .98, .02,  2,1.16, .85,1.07],
  184:[1.09,1.02,1.06,1.04, .089,-9,1.22, .89,.91],
  185:[ .94,1.02, .92, .95,-.048, 8, .77,1.05,.90],
  186:[1.01,1.01,1.04,1.02,-.08, 12, .94, .94,.91],
  187:[ .94,1.04, .92, .94, .068,-9,1.02,1.03,.71],
  188:[ .99,1.02, .93, .96,-.066,-6, .76,1.14,1.06],
  189:[1.04, .97,1.05,1.02,-.08, 11, .84,1.02,.77],
  190:[1.06, .95,1.07,1.01,-.081, 7, .67,1.26,.52],
  197:[1.05,1.01,1.08,1.01, .06, -8,1.14, .88,1.04],
  211:[ .98, .96, .95,1.03,-.116,14,1.05,1.12,.91],
  214:[1.05,1.0, 1.07,1.02,-.065,11, .84, .93,.95],
  215:[1.07, .96,1.03,1.01,-.122,13, .69, .77,1.01],
  216:[ .96,1.04, .89, .96,-.08, -3, .80, .85,1.16],
  217:[1.02,1.02,1.06, .95, .133,-12,1.2,1.1,1.18],
  218:[1.09, .96,1.06,1.01, .083,-8,1.11,.99,.87],
  219:[ .98,1.01, .95, .98, .013,-6, .79, .83,1.03],
  252:[1.05, .98,1.13,1.01,-.046,12, .72, .95,1.02],
  274:[1.11,1.0, 1.14,1.03, .098,-7,1.24,1.15,.82]
};

const hide=0, metal=1, cloth=2, enamel=3, eye=4, web=5, diseased=6;
const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:.69,side:T.DoubleSide});
// Sample the rest pose, never the world position. Hammered highlights
// stay on the gold, and pores and marbling follow every change of pose.
surface.onBeforeCompile=s=>{
  const vary='varying vec3 rest; varying float kind;\n';
  s.vertexShader=vary+'attribute float layer;\n'+s.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nrest=position; kind=layer;');
  s.fragmentShader=vary+`
    float speck(vec3 p){
      p=fract(p*vec3(.1031,.11369,.13787));
      p+=dot(p,p.yzx+19.19);
      return fract((p.x+p.y)*p.z);
    }
    float grain(vec3 p){
      vec3 u=fract(p),v=floor(p);u=u*u*(3.-2.*u);
      vec3 c=vec3(0.,1.,0.);
      return mix(mix(mix(speck(v),speck(v+c.yxx),u.x),
                     mix(speck(v+c.xyx),speck(v+c.yyx),u.x),u.y),
                 mix(mix(speck(v+c.xxy),speck(v+c.yxy),u.x),
                     mix(speck(v+c.xyy),speck(v+1.),u.x),u.y),u.z)-.5;
    }
  `+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
    #include <metalnessmap_fragment>
    float pixel=length(fwidth(rest));
    float fine=1.-smoothstep(.001,.006,pixel);
    float pore=grain(rest*352.)*fine;
    float dapple=grain(rest*59.)*(1.-smoothstep(.005,.023,pixel));
    float relief=0.;
    if(kind<.5 || kind>4.5){
      float blotch=grain(rest*18.);
      // Staggered plates run from the brow down the temples and along
      // the neck. Warp the rows to follow the cheekbones and break up
      // their edges. Reduce the relief on eyelids and wing membranes.
      float temple=smoothstep(.045,.132,abs(rest.x));
      float brow=smoothstep(1.935,2.04,rest.y);
      float neck=1.-smoothstep(1.66,1.85,rest.y);
      vec2 uv=vec2(rest.x-.67*sign(rest.x)*rest.z,rest.y-.29*abs(rest.x));
      vec2 grid=uv*vec2(81.,117.)+.35*blotch+.23*dapple;
      vec2 dot1=fract(grid)-.5,dot2=fract(grid+.5)-.5;
      float radius=2.78*sqrt(min(dot(dot1,dot1),dot(dot2,dot2)));
      float rim=smoothstep(.62,.97,radius+.17*dapple);
      float plates=fine*(.12+.61*max(temple,max(brow,neck)))*(abs(kind-5.)<.5?.09:1.);
      relief=(.36-rim)*plates;
      diffuseColor.rgb*=vec3(1.)+vec3(.29,.58,.44)*blotch+.24*dapple+.32*pore+.21*relief;
      roughnessFactor+=.16*dapple+.31*pore-.12*relief;
      if(kind>5.5){
        // Fodus alone has the scabbed, peeling skin in his introduction.
        float crust=blotch+.53*dapple+.26*pore;
        float wound=smoothstep(.14,.26,crust);
        float edge=wound*(1.-smoothstep(.28,.36,crust));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.119,.015,.018),wound*.8);
        diffuseColor.rgb+=vec3(.26,.13,.075)*edge;
        relief+=edge-wound;
      }else if(kind>4.5) totalEmissiveRadiance+=.052*diffuseColor.rgb;
    }else if(kind<1.5){
      diffuseColor.rgb*=1.+.27*pore+.22*dapple;
      roughnessFactor=.32+.21*pore+.08*dapple;
      metalnessFactor=.54;
    }else if(kind<2.5){
      float warp=sin(1230.*rest.y)*cos(1370.*rest.x+1200.*rest.z);
      diffuseColor.rgb*=1.+.29*dapple+.49*pore+.18*warp*fine;
      roughnessFactor=.88;
    }else if(kind<3.5){
      // Long keratin fibres under the growth rings of a horn.
      float stria=grain(rest*vec3(45.,317.,245.))*fine;
      diffuseColor.rgb*=1.+.29*dapple+.51*stria+.11*pore;
      roughnessFactor=.52+.19*stria;
      relief=.49*stria;
    }else{
      roughnessFactor=.16;
      totalEmissiveRadiance+=diffuseColor.rgb*.21;
    }
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    // Fine relief under raking light. Use the rest coordinates for
    // texture, but differentiate the displaced normal in view space.
    vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
    vec3 s=cross(dy,normal), t=cross(normal,dx);
    float bump=.00051*pore+.00089*dapple+.00097*relief;
    float det=dot(dx,s);
    vec3 grad=sign(det)*(dFdx(bump)*s+dFdy(bump)*t);
    if((kind<1.5||kind>4.5||abs(kind-3.)<.5)&&abs(det)>1e-11)
      normal=normalize(abs(det)*normal-grad);
  `);
};

// The lids draw over the globe. Only the inner edge follows the blink
// joint all the way. Taper the influence back to the unmoving sockets.
function eyeSocket(r,c,head,k){
  const {bone,bind,layer,path,sheet,oval}=r;
  const {skin,shadow,iris,npc,king}=c;
  const cx=66,cy=1914;
  const slope=.23;
  const point=(x,y,z)=>[k*(cx+x),cy+y+slope*x,184-.35*x+z-25*T.MathUtils.smoothstep(-x,25,50)];
  path(tint(shadow,ink,.66),[[-50,2,-7,1],[-35,-22,0,6],[-8,-30,2,9],[22,-28,0,10],
    [45,-14,-7,9],[56,12,-18,2]].map(([x,y,z,r])=>[...point(x,y,z),r]),10);
  path(skin,[[-48,-14,-7,1],[-30,-32,0,8],[0,-43,2,11],[25,-41,-1,12],
    [52,-16,-11,9],[62,11,-25,1]].map(([x,y,z,r])=>[...point(x,y,z),r]),11);
  for(let j=0;j<2;j++)path(shadow,[[k*95,1881-8*j,174-3*j,1],[k*112,1890-7*j,159,2],[k*129,1901,127,1]]);
  layer(eye);
  const globe=(x,y)=>17-.006*x*x-.008*y*y;
  sheet(0x200f15,24,8,(u,v)=>{
    const x=(2*u-1)*40,y=(2*v-1)*23*sqrt(1-(2*u-1)**2);
    return [...point(x,y,globe(x,y)),.86-.47*v-.35*(2*u-1)**2];
  },k<0);
  const gaze=bone(head,k*cx,cy,145);
  const rad=king?18:npc===186||npc===185||npc===217||npc===197?14:npc===181?13:16;
  // Dark limbal ring, radial fibres and a round, deep pupil.
  const pupil=npc===99?0x97887a:0x100910;
  for(const [color,outer,inner,rows] of [[ink,rad+2,rad,1],[iris,rad,rad*.49,5],[pupil,rad*.49,.01,2]]){
    sheet(color,36,rows,(u,v)=>{
      const f=2*PI*u,r=lerp(outer,inner,v),x=r*cos(f)-2,y=r*sin(f)-slope*x;
      const shade=.64+.89*v+.18*sin(f*17)+.13*cos(f*14)-.31*sin(f);
      return [...point(x,y,globe(x,y)+1+(rad+2-r)*.15),max(.08,shade)];
    },k<0);
  }
  bind(head);
  oval(0xfff8d9,k*cx-6,cy+6,205+k*2,3.1,2.6,1.6,9);
  oval(0xb0cce9,k*cx+7,cy-6,204-k*2,1.6,1.5,1.3,7);
  layer(hide);
  const lid=bone(head,k*cx,cy,185);
  // A thin wet edge, fleshy fold and narrow crease under the brow.
  const shape=[[0,6,.04],[.08,7,.09],[.16,8,.16],[.38,7,.28],[.68,5,.15],[.78,1,.08],[1,-12,.31]];
  for(const d of sides){
    r.fold(skin,head,24,shape.length-1,(u,v)=>{
      const [t,z,shade]=shape[Math.round(v*(shape.length-1))];
      const f=2*u-1,arc=sin(PI*u)**.81,x=f*(40+10*t);
      const open=(king?13:12)-(d>0?2*f:0);
      const y=d*lerp(open*arc,14+19*arc,t);
      return [...point(x,y,globe(x,0)+z-10*(1-arc)**3),shade*(.35+.65*arc),t];
    },d*k<0);
  }
  return {gaze,lid,slope};
}

// Flat table and two angled rows of facets. Reflected colour pools near
// the bottom of the stone, away from the glint on its upper edge.
function sapphire(r,x,y,z,w,h){
  const {sheet,oval,layer}=r;
  layer(eye);
  const facets=10;
  const cut=[[1,0,.13],[.81,4,1],[.55,8,.31],[0,9,.42]];
  for(let i=0;i<facets;i++)sheet(0x3065b6,1,3,(u,v)=>{
    const [radius,d,shade]=cut[Math.round(v*3)],a=PI*2*(i+u)/facets;
    const brightness=shade*(1.1+.5*cos(i*2.3)-.63*cos(a));
    return [x+w*radius*sin(a),y+h*radius*cos(a),z+d,brightness];
  });
  oval(0xfbf0c9,x-.33*w,y+.38*h,z+8,w*.13,h*.15,1.6,7);
  layer(metal);
}

// The same actor wears these in the world, in conversation and in the
// cast gallery. All fittings follow the skull rather than the animated
// brow or eye joints.
function headwear(r,c){
  const {path,layer,profile,oval}=r;
  const {npc}=c;
  if(npc===65||npc===71){
    const envoy=npc===71;
    layer(metal);
    profile(copper,[[1977,158,180,22],[1984,157,185,22],[2008,152,179,21],[2013,151,175,21]],40);
    profile(gold,[[1982,161,185,22],[1989,160,186,22],[2005,158,181,21],[2010,154,180,21]],40);
    for(const k of sides){
      for(let j=0;j<9;j++){
        const a=.18+j*.14;
        oval(j%2?gold:0xb97735,k*161*sin(a),1998,21+187*cos(a),4,j%2?4:8,4,6);
      }
      path(gold,[[0,1964,216,4],[k*20,1992,218,5],[k*17,2011,207,5],
        [k*(envoy?16:49),envoy?2055:2024,envoy?171:183,2]],8);
    }
    oval(gold,0,1998,212,19,29,10,10);
    if(envoy)sapphire(r,0,1998,220,12,21);
    else oval(0xf7ce82,0,1998,220,12,18,6,9);
  }else if(npc===211){
    // Laplem's miner's cap and circular headlamp.
    layer(cloth);
    profile(0x663d29,[[1977,163,182,25],[2008,166,187,19],[2040,154,164,17],
      [2076,124,137,16],[2102,80,93,12],[2116,12,17,8]],30,.018);
    layer(metal);
    profile(0xbf7c31,[[1976,165,187,24],[1988,177,216,25],[2000,176,219,24],
      [2006,169,204,22],[2024,168,188,22],[2028,164,181,22]],42);
    for(const k of sides){
      path(gold,[[k*68,2021,197,6],[k*59,2073,154,7],[k*31,2106,85,6],[0,2119,8,3]],8);
      for(let j=0;j<6;j++){
        const a=.4+j*.19;
        oval(copper,k*166*sin(a),2013,22+196*cos(a),5,5,5,7);
      }
    }
    oval(copper,0,2015,211,55,53,46,16);
    oval(gold,0,2015,250,46,46,15,16);
    layer(eye);
    oval(0x524731,0,2015,255,39,39,13,16);
    oval(0xd2c4a6,0,2015,262,33,33,11,16);
    oval(0xfff4ce,-9,2026,272,13,10,4,8);
  }else if(npc===216){
    // Wis-Sur's lenses. Only model the metal rims and reflection arcs
    // so the animated eyelids and iris remain visible through the glass.
    layer(metal);
    path(gold,[[-27,1918,236,4],[-13,1927,237,4],[0,1930,237,4],[13,1927,237,4],[27,1918,236,4]],8);
    for(const k of sides){
      const ring=[];
      for(let j=0;j<=32;j++){
        const a=2*PI*j/32;
        ring.push([k*(70+45*cos(a)),1911+45*sin(a),225-10*cos(a),4.5]);
      }
      path(gold,ring,8);
      path(gold,[[k*115,1913,215,4],[k*145,1914,174,4],[k*160,1923,68,4],[k*164,1908,12,3]],8);
      oval(copper,k*117,1914,215,7,8,6,8);
      layer(eye);
      path(0xb5d1e1,[[k*34,1912,234,1],[k*40,1931,234,2.5],[k*52,1942,231,2],[k*64,1947,227,1]],6);
      layer(metal);
    }
  }
  if([71,99,188,215,219,252].includes(npc)){
    layer(metal);
    const k=npc===99||npc===215?-1:1;
    const pin=npc===215?0xc78345:gold;
    const loop=[];
    for(let j=0;j<=20;j++){
      const a=j*PI*.1;
      loop.push([k*(173+15*cos(a)),1872+23*sin(a),11+9*cos(a),4.6]);
    }
    path(pin,loop,7);
    oval(pin,k*166,1892,31,7,7,6,8);
    if(npc===71||npc===188)sapphire(r,k*173,1845,12,8,15);
  }
  layer(hide);
}

// Build a continuous head, sculpting the orbital sockets, temples, flat
// midface and ridged cheekbones into one skin. Millimetres in bind space.
function visage(r,c,spine){
  const {bone,bind,path,profile,oval,sheet,layer}=r;
  const {skin,horn,length,shadow,light,king,npc}=c;
  const head=bone(spine,0,1705,39);
  const eyes=[],brows=[];
  // Short, round faces on Betra and Inforlem, and much leaner
  // profiles on Silamo and Quan, as in their individual portraits.
  const {cheek,corner,tusk,sweep,tilt}=c;
  const hollow=tint(shadow,ink,.53);
  const mound=(x,y,w,h)=>exp(-x*x/(w*w)-y*y/(h*h));
  const contours=[
    [1741,78,84,72],[1780,106,123,55],[1832,126,147,37],
    [1884,159,159,31],[1930,148,160,28],[1989,151,165,23],
    [2037,134,150,14],[2074,97,112,10],[2095,50,67,8],[2102,3,4,8]
  ];
  const sideBrow=c.brow*50;
  const plane=(x,y)=>210-.185*(y-1810)-.0038*x*x;
  const slit=y=>8+.19*(1868-y);
  // Bring more vertices around to the front for sculpting creases.
  sheet(skin,76,52,(u,v)=>{
    const angle=(2*u-1)*PI,a=angle-.32*sin(angle);
    const f=v*(contours.length-1),i=min(contours.length-2,Math.floor(f));
    const interp=j=>lerp(contours[i][j],contours[i+1][j],f-i);
    const y=interp(0),x=interp(1)*sin(a)*cheek,ax=abs(x);
    const front=cos(a);
    let z=interp(3)+interp(2)*front,shade=.94+.07*front;
    if(front>0){
      const socket=mound(ax-64,y-1914,48,34);
      const ridge=mound(ax-86,y-1855-.64*(ax-68),53,15);
      const crag=mound(ax-31,y-1985-.61*ax,25,72);
      const furrow=mound(ax,y-2020,10,44);
      const jaw=mound(ax-92,y-1813,26,46);
      const frown=mound(ax-17-(y-1962)*.26,y-1980,6,46);
      const arch=mound(ax-66,y-1992-.41*ax,51,27);
      const lines=mound(ax-49,y-2028-.19*ax,63,28)*cos(.33*y-.034*ax+.00081*ax*ax);
      const crest=mound(ax-101,y-1986,19,48);
      z+=front*(ridge*49-socket*18+crag*14-furrow*7-jaw*(24+sideBrow)+
        (12+sideBrow)*arch-(6+sideBrow*.25)*frown+(king?2.99:1.9)*lines+crest*7+
        21*mound(ax-110,y-1928,38,64)+29*mound(ax,y-1816,58,35));
      shade+=.30*ridge-.91*socket+.08*crag-.18*furrow-.47*jaw+
        .1*arch-.37*frown+.097*lines+.08*crest;
      shade-=.42*mound(ax-65,y-1928,84,33)+.34*mound(ax-10,y-1808,38,12);
      const center=(1-T.MathUtils.smoothstep(ax,24,58))*T.MathUtils.smoothstep(y,1786,1812)
        *(1-T.MathUtils.smoothstep(y,1877,1932));
      const vent=mound(ax-slit(y),y-1843,9,24);
      z=lerp(z,plane(ax,y)-8*vent,center);
      shade-=.67*vent;
      if(king){
        // The introductory description calls out his age. Hollow the
        // cheeks under the ridge and fan fine creases from either eye.
        const outer=mound(ax-117,y-1907,27,23);
        const wrinkle=cos(.47*y-.12*ax);
        shade-=.24*jaw+.21*outer*(1+wrinkle);
        z+=3*wrinkle*outer-9*jaw;
      }
    }
    return [x,y,z,shade];
  });
  profile(skin,[[1774,54,34,164,0,.54],[1782,76,46,164,0,.79],[1801,70,50,160],
    [1822,58,43,159],[1840,38,33,158]],28);
  // The lower jaw hinges behind the mouth. Its upper surface stays tucked
  // under the cheek at full extension, with the fangs fixed to the skull.
  oval(ink,0,1768,156,70,35,43,24);
  path(hollow,[[-68,1780+corner,180,2],[-44,1781+corner*.41,201,6],
    [-16,1783,210,8],[0,1782,210,8],[16,1783,210,8],
    [44,1781+corner*.41,201,6],[68,1780+corner,180,2]],10);
  const jaw=bone(head,0,1800,77);
  // Fill the masseter behind the moving cheek so the background never
  // shows through the jaw hinge mid-syllable.
  profile(shadow,[[1723,63,53,103],[1759,96,83,92],[1782,96,91,82],
    [1820,101,80,73],[1848,85,61,61]],20);
  profile(skin,[[1666,11,27,139,0,.53],[1684,40,52,141],[1706,67,67,132],
    [1741,92,89,106],[1763,98,81,109],[1789,87,59,117,0,.5],[1821,49,45,96,0,.5]],26);
  profile(skin,[[1698,23,15,181],[1737,58,34,169,0,.74],[1764,67,31,171,0,.47],[1773,49,21,173,0,.32]],18);
  path(shadow,[[-66,1761+corner,183,2],[-43,1760+corner*.42,198,8],
    [-20,1761,203,10],[0,1761,204,10],[20,1761,203,10],
    [43,1760+corner*.42,198,8],[66,1761+corner,183,2]],12);
  for(const k of sides){
    bind(jaw);
    path(skin,[[k*82,1814,52,19,.47],[k*86,1779,98,17,.69],[k*69,1744,135,18],
      [k*43,1717,158,16],[k*16,1696,159,5]],12);
    // Stretch the cheek between the lips as the mandible opens.
    r.fold(skin,head,10,8,(u,v)=>{
      const edge=sin(v*PI);
      const x=60+31*u;
      const y=lerp(1746,1799+14*u,v);
      const z=189-51*u-42*u*u-(38-19*u)*(2*v-1)**2;
      return [k*x,y,z,.78-.21*u-.42*edge*(1-u)**3,v];
    },k<0);
    bind(head);
    // Two tapered recesses in the plane between the orbits and upper lip.
    sheet(ink,6,14,(u,v)=>{
      const a=sin(PI*v)**.69,w=2*u-1,y=1818+50*v,x=slit(y)+w*6*a;
      return [k*x,y,plane(x,y)+.2-2*a*(1-w*w),.24+.36*w*w];
    },k<0);
    path(skin,[[k*28,1852,195,3],[k*49,1820,184,11],[k*63,1795,178,13],[k*69,1776,155,4]],10);
    path(shadow,[[k*34,1844,199,1],[k*55,1811,192,2.5],[k*73,1783,176,1]],7);
    if(king){
      path(shadow,[[k*19,1887,193,1],[k*31,1873,195,3],[k*46,1864,196,3],
        [k*71,1859,185,2],[k*99,1878,161,1]],8);
      path(light,[[k*27,1870,194,1],[k*43,1858,193,4],[k*68,1853,184,3],
        [k*85,1860,173,1]],9);
      path(shadow,[[k*38,1836,191,1],[k*61,1812,189,3],[k*76,1787,166,3],[k*77,1774,146,1]],8);
    }
    layer(enamel);
    // Smaller worn incisors are visible between the tusks in the king's
    // smile. Recess the lower row, which moves with the jaw as he speaks.
    for(let j=0;j<4;j++){
      const x=6+11*j,z=203-.0048*x*x,y=1772+corner*(x/69)**2;
      const tip=y+(corner>5?-4:2)+1.1*cos(j*4+k);
      profile(fang,[[tip,4,3,z,k*x,.36],[tip+3,5.4,5,z,k*x,.52],
        [y+8,5.7,5,z-1,k*x,.26],[y+15,4,4,z-3,k*x,.09]],8);
      bind(jaw);
      profile(fang,[[y-19,4,4,z-7,k*x,.14],[y-8,5.7,5,z-6,k*x,.24],
        [y-5,4,3,z-6,k*x,.35]],8);
      bind(head);
    }
    const drop=tusk*(k===1&&[99,217,274].includes(npc)?.68:1);
    path(fang,[[k*53,1804,187,7,.28],[k*55,1789,202,11,.44],[k*56,1771,209,9,.77],
      [k*55,1771-17*drop,212,6],[k*52,1771-27*drop,211,3],[k*48,1771-33*drop,207,1]],13);
    layer(hide);
    // Short swept ears sit behind temple horns, under the circlet.
    const earStart=r.count;
    path(skin,[[k*125,1886,29,45],[k*158,1898,12,39],[k*199,1922,-14,26],
      [k*231,1953,-58,10],[k*241,1966,-84,1]],12,.57);
    path(shadow,[[k*138,1883,49,9],[k*159,1895,37,21],[k*194,1922,2,9],[k*227,1951,-47,1]],9,.49);
    path(light,[[k*145,1915,43,8],[k*184,1936,2,7],[k*212,1946,-24,4],[k*236,1962,-71,1]],7);
    path(skin,[[k*136,1900,42,3],[k*155,1890,44,5],[k*179,1903,23,5],
      [k*201,1927,-1,3],[k*219,1943,-30,1]],7);
    path(shadow,[[k*138,1892,47,5],[k*157,1895,46,6],[k*173,1906,29,1]],8);
    path(shadow,[[k*111,1986,-1,50],[k*139,2004,-14,51],[k*155,2013,-23,38]],15);
    layer(enamel);
    const knots=[];
    for(let i=0;i<=26;i++){
      const f=i/26,h=f*length,ring=cos(i*2.3+.13*k);
      const chip=(npc===217&&k<0||npc===99&&k>0||npc===197&&k>0)&&i>20;
      if(chip)break;
      knots.push([k*(143+sweep*(112*h-18*h*h)),2006+tilt*(41*h+67*h*h),
        -16-33*h-48*h*h,(49*(1-f)**.77+1)*(1+.052*ring),.46+.73*f+.13*ring]);
    }
    path(horn,knots,16);
    // Keratin darkens at the root where it emerges through scales.
    const base=knots.slice(0,6).map(([x,y,z,r],i)=>[x,y,z,r+6-i*.9,[.6,.7,.57,.91,.8,.68][i]]);
    path(tint(horn,0x371b21,.48),base,16);
    c.ornaments.push([earStart,r.count]);
    layer(hide);
    eyes.push(eyeSocket(r,c,head,k));
    const brow=bone(head,66*k,1947,184);
    // A swept bony shelf with a dark underside and a sharp illuminated
    // break. The root and tip sink into the skin as the brow articulates.
    const shelf=[[-16,-31,.09],[-12,-7,.32],[-4,0,.71],[0,1,1.22],[5,-2,1],[22,-18,.81],[42,-43,.59]];
    sheet(skin,24,shelf.length-1,(u,v)=>{
      const [dy,dz,shade]=shelf[Math.round(v*(shelf.length-1))];
      const t=sin(PI*u)**.64,x=4+139*u;
      const y=1932+49*u-24*u**4;
      const z=196+24*t-98*u*u-23*(1-t)**2;
      return [k*x,y+t*dy*.83,z+dz,shade*(.58+.42*t)];
    },k<0);
    brows.push(brow);
  }
  bind(head);
  if(king){
    layer(metal);
    profile(copper,[[1972,158,172,21],[1986,158,175,21],[2020,144,166,17]],42);
    profile(gold,[[1978,161,174,22],[1986,161,176,22],[2013,149,170,18],[2019,146,169,18]],42);
    for(const k of sides){
      path(gold,[[0,1963,205,7],[k*25,1986,205,8],[k*32,2016,195,6],
        [k*25,2048,174,5],[0,2059,171,4]],10);
      path(gold,[[k*23,1979,202,6],[k*58,1997,186,5],[k*79,2039,151,6],[k*99,2000,153,6],[k*133,1994,121,2]],10);
      for(let j=0;j<6;j++){
        const a=.28+.18*j;
        oval(j%2?gold:copper,k*157*sin(a),1997,22+175*cos(a),6,8,6,7);
      }
    }
    oval(gold,0,2007,190,31,45,15,12);
    sapphire(r,0,2007,205,22,34);
  }else if(npc===186){
    layer(metal);
    oval(silver,0,1980,194,21,24,6,8);
    sapphire(r,0,1980,199,13,18);
  }else headwear(r,c);
  layer(hide);
  return {head,jaw,eyes,brows};
}

// Each bat-like hand has five struts. The panels share their curved
// borders with the actual fingers, billow between them, and pull up into
// a scallop between the fingertips. The hooked leading knuckle stays
// high while the little finger trails down alongside the lower back.
function wing(r,c,spine,k){
  const {bone,bind,path,oval,layer,sheet}=r;
  const {skin,light,shadow,king}=c;
  const shoulder=[k*171,1510,-113];
  const arm=bone(spine,...shoulder);
  const leading=[[k*143,1482,-86,91,.64],[k*219,1520,-175,77],[k*299,1549,-278,56],
    [k*377,1610,-344,49],[k*418,1673,-355,44],[k*492,1843,-329,45],
    [k*563,2027,-258,36],[k*627,2155,-217,33],[k*655,2178,-206,38]];
  path(skin,leading,14);
  path(light,[[k*206,1556,-160,13],[k*378,1646,-325,15],[k*407,1694,-343,12],
    [k*500,1921,-314,9],[k*604,2143,-219,3]],9);
  const wrist=bone(arm,k*647,2172,-203);
  oval(skin,k*656,2165,-215,59,51,50,13);
  layer(enamel);
  path(fang,[[k*639,2169,-222,27,.56],[k*640,2211,-205,20,.79],
    [k*654,2236,-183,13],[k*677,2258,-157,5],[k*695,2264,-124,1]],12);
  if(king){
    layer(metal);
    path(gold,[[k*639,2199,-212,27],[k*639,2213,-207,23]],14);
    oval(gold,k*659,2165,-168,23,24,7,10);
    layer(eye);
    oval(azure,k*659,2165,-162,14,15,5,10);
  }
  const tips=[
    [313,1015,-378, 521,1693,-419],
    [484,677,-522, 634,1640,-441],
    [737,546,-747, 842,1681,-439],
    [1009,721,-718, 1129,1772,-397],
    [1251,1097,-614, 1209,2005,-277]
  ];
  const rib=(i,t)=>{
    const [x,y,z,h,l,d]=tips[i],a=(1-t)**2,b=2*t*(1-t),f=t*t;
    return [k*(a*654+b*h+f*x),a*2162+b*l+f*y,a*-216+b*d+f*z];
  };
  // The inner web runs from the first finger to the curved leading
  // edge, then down the back. Its outer seam shares the finger samples
  // and its inner edge follows the arm and spine as the hand unfolds.
  const root=[...leading.slice(1).reverse(),shoulder,
    [k*141,1378,-126],[k*115,1196,-107],[k*96,1060,-102]];
  layer(web);
  r.fold(shadow,arm,14,17,(u,v)=>{
    const t=.018+.982*v,ray=rib(0,t);
    const step=v*(root.length-1),i=min(root.length-2,Math.floor(step));
    const at=j=>lerp(lerp(root[i][j],root[i+1][j],step-i),ray[j],u);
    const arc=sin(PI*t),stretch=sin(PI*u);
    const back=T.MathUtils.smoothstep(step,leading.length-2,leading.length);
    return [at(0),at(1)+t**5*56*stretch,at(2)-arc*stretch*(42+6*sin(8*PI*u)),
      (.59+.42*stretch+.07*sin(PI*u*8))*(.58+.43*arc),(1-u)*(1-back),(1-u)*back];
  },k>0,spine);
  for(let i=0;i<tips.length-1;i++){
    const sample=(u,v)=>{
      const t=.018+.982*v,a=rib(i,t),b=rib(i+1,t);
      const stretch=sin(PI*u),scallop=stretch**.81;
      const arc=sin(PI*t);
      return [lerp(a[0],b[0],u),lerp(a[1],b[1],u)+scallop*t**5*126,
        lerp(a[2],b[2],u)-38*arc*stretch-5*arc*sin(8*PI*u),
        (.59+.42*stretch+.07*sin(PI*u*8))*(.58+.43*arc)];
    };
    layer(web);
    sheet(shadow,14,17,sample,k>0);
    layer(hide);
    const edge=[];
    for(let j=0;j<=14;j++)edge.push([...sample(j/14,1).slice(0,3),6.5]);
    path(shadow,edge,6);
    // Two lighter secondary veins branch off either side of each bone.
    for(const side of [0,1]){
      const vein=[];
      for(let j=0;j<=8;j++){
        const f=j/8;
        const [x,y,z]=sample(side+(side?-.37:.37)*f*f,.2+.66*f+.05*side);
        vein.push([x,y,z+1,4*(1-f)+.5,.74]);
      }
      path(skin,vein,5);
    }
  }
  for(let i=0;i<tips.length;i++){
    const strut=[],ridge=[];
    for(let j=0;j<=17;j++){
      const t=.018+.982*j/17;
      const [x,y,z]=rib(i,t),d=(i===4?38:22)*(1-.76*t)*(1+.18*cos(t*PI*6));
      strut.push([x,y,z,d]);
      ridge.push([x+k*d*.3,y,z+d*.89,d*.17]);
    }
    path(i===4?skin:shadow,strut,10);
    path(i===4?light:skin,ridge,5);
    if(i>0){
      const [x,y,z]=rib(i,1);
      layer(enamel);
      path(claw,[[x,y+5,z,10],[x,y-23,z-10,6],[x-12*k,y-41,z-18,1]],8);
      layer(hide);
    }
  }
  bind(spine);
  return {arm,wrist,k};
}

const robes={
  // Cloth, inset embroidery, clasp. Keep each council and Vesper
  // character recognisable even with the back of the head in view.
  65: [0x1d4144,0x79958a,gold],
  71: [0x403051,0xb48a81,gold],
  180:[0x521e31,0xab5552,gold],
  183:[0x792d35,0xb76644,gold],
  185:[0x83644c,0xb0916b,gold],
  189:[0x553124,0x86604a,silver],
  190:[0x572937,0x9b584c,copper],
  197:[0x26384f,0x7d91ac,silver],
  215:[0x245253,0x9b8863,0xe1ac60],
  216:[0x513356,0x98749e,silver],
  219:[0x403c28,0x877b46,0xd99a4f]
};

function mantleTrim(r,c){
  const {path,layer,profile,oval}=r;
  const {npc}=c;
  const [velvet,seam,trim]=c.mantle;
  const formal=[65,71,216,219].includes(npc);
  const high=formal?1730:1692;
  // A rolled neck with a turned-down front. The fold has to stay
  // under the moving chin, even when the head looks down.
  layer(cloth);
  profile(velvet,[[1598,224,148,23],[1624,191,157,35],[1654,159,133,32],
    [high-14,138,110,20],[high,133,99,13]],40,.014);
  for(const k of sides){
    const edge=[[123,high-11,67],[135,1672,101],[144,1654,131],[137,1631,153],
      [115,1610,173],[79,1590,194],[34,1578,211],[0,1575,214]];
    const colour=tint(velvet,0x160e16,.34);
    path(colour,edge.map(([x,y,z])=>[k*x,y-5,z-12,21]),14,.72);
    path(velvet,edge.map(([x,y,z],i)=>[k*x,y+3,z-3,i<2?10:16]),13,.63);
    path(seam,edge.map(([x,y,z])=>[k*x,y+5,z+10,3.6]),7);
    path(seam,edge.map(([x,y,z])=>[k*x,y-7,z+9,1.8]),6);
    if(formal){
      layer(metal);
      for(let j=2;j<7;j++){
        const [x,y,z]=edge[j];
        oval(trim,k*x,y,z+8,4,4,4,6);
      }
      layer(cloth);
    }
    // Edge binding follows the sloping fronts of the flight harness.
    const edge2=[[146,1654,131],[183,1609,155],[207,1572,175],[228,1526,191],[212,1478,209],[162,1424,233],[60,1365,241]];
    path(tint(velvet,ink,.4),edge2.map(([x,y,z])=>[k*x,y,z-7,16]),11,.67);
    for(let j=0;j<2;j++)path(seam,edge2.map(([x,y,z])=>[k*(x+j*8),y,z+4,j?2:4]),7);
    if(npc===215||npc===219||npc===216){
      for(let j=0;j<4;j++){
        const x=200+24*j,y=1640-13*j,z=139-11*j;
        path(colour,[[k*x,y,z-25,2],[k*(x+12),y-24,z-1,9],
          [k*(x+34),y-45,z+2,12],[k*(x+55),y-67,z-9,2]],8,.56);
      }
    }
  }
  layer(metal);
  oval(copper,0,1569,214,38,38,18,16);
  oval(trim,0,1569,226,34,34,11,16);
  if(formal)sapphire(r,0,1569,236,25,25);
  else{
    oval(0x57352c,0,1569,231,27,27,10,16);
    if(npc===215||npc===189){
      // Tavernkeeper, embossed cup and stem.
      profile(trim,[[1550,13,5,243],[1554,12,4,243],[1557,3,4,243],[1566,3,4,243],
        [1569,9,4,243],[1577,14,5,243],[1584,15,5,243]],10);
    }else for(let i=0;i<6;i++){
      const a=i*PI/3;
      oval(trim,15*cos(a),1569+15*sin(a),241,6,6,3,7);
    }
  }
}

function workGear(r,c){
  const {path,layer,oval}=r;
  const {npc}=c;
  if(![99,211,214,217,218,274].includes(npc))return;
  const leather=npc===274?0x2e2021:npc===217?0x3e2c28:npc===211?0x72432a:0x574031;
  const iron=npc===274||npc===218?silver:0xce924d;
  const belt=npc===99?[-1]:npc===211||npc===274?sides:[npc===214?1:-1];
  for(const k of belt){
    // From the upper back, over the clavicle and around the ribcage.
    const strap=[[95,1190,-128],[161,1370,-147],[188,1537,-123],[177,1601,-57],
      [163,1613,7],[154,1605,62],[147,1585,125],[130,1551,178],[110,1503,217],
      [90,1450,228],[54,1375,198],[0,1295,171],[-87,1188,141],[-145,1072,109],[-168,1024,86]];
    const strapPath=(dx,dz,w)=>strap.map(([x,y,z],j)=>[k*(x+dx),y,z+(j<4?-dz:dz),w]);
    layer(cloth);
    path(0x241b1a,strapPath(0,0,32),16,.34);
    path(leather,strapPath(0,5,30),16,.33);
    for(const h of sides)path(tint(leather,0xbe8050,.19),strapPath(h*22,12,1.8).slice(5),6);
    layer(metal);
    for(const j of [5,6,8,9,10]){
      const [x,y,z]=strap[j];
      oval(iron,k*x,y,z+14,6,6,5,7);
    }
    const frame=[[88,1506,231],[144,1484,234],[166,1543,199],[109,1563,194],[88,1506,231]];
    path(iron,frame.map(([x,y,z])=>[k*x,y,z+6,5]),8);
    path(iron,[[k*116,1495,241,4],[k*127,1525,229,4],[k*141,1555,209,3]],7);
  }
}

function finery(r,c,spine){
  const {profile,path,oval,layer,bind}=r;
  const {king,npc,warrior}=c;
  const trim=warrior?silver:gold;
  const jewel=king?0x2255a3:npc===183?0x4a7e64:0x335b7c;
  const fellowship=npc===184||npc===185||npc===186||npc===188||npc===274;
  bind(spine);
  layer(cloth);
  // The king's garnet mantle opens down the front, clear of the
  // wing roots. Other winged residents wear a much narrower torque.
  if(c.mantle){
    const [velvet]=c.mantle;
    profile(velvet,[[1441,267,148,-6,0,.57],[1473,306,180,-4],[1522,339,185,-4],
      [1572,331,169],[1620,292,147],[1661,214,134,16],[1701,128,123,22]],40,.023);
    profile(velvet,[[1346,53,26,173,0,.6],[1409,161,61,150],
      [1482,217,79,115],[1578,198,78,88],[1620,129,42,87]],34);
    for(const k of sides){
      path(velvet,[[k*100,1669,32,44],[k*171,1611,105,63],[k*211,1552,121,79],
        [k*200,1497,153,82],[k*125,1421,191,67],[k*44,1355,217,34]],16,.53);
      path(tint(velvet,ink,.38),[[k*77,1681,94,23],[k*152,1629,123,36],
        [k*213,1581,151,40],[k*266,1536,126,33],[k*319,1492,66,6]],13,.63);
    }
    if(!king)mantleTrim(r,c);
  }
  workGear(r,c);
  if(c.wingless&&!fellowship)return;
  layer(metal);
  for(const k of sides){
    if(!c.wingless){
      path(trim,[[k*117,1648,47,22],[k*152,1606,125,27],[k*164,1550,152,28],
        [k*153,1480,194,31],[k*98,1427,221,32],[k*25,1398,232,35]],13,.35);
      path(king?copper:0x664132,[[k*148,1606,134,5],[k*161,1550,162,6],
        [k*151,1480,206,6],[k*97,1427,232,6],[k*25,1399,246,5]],8);
    }
    if(king){
      path(trim,[[k*287,1493,106,7],[k*251,1438,151,9],[k*174,1386,199,9],
        [k*74,1336,231,9],[0,1307,234,10]],9);
      path(trim,[[k*151,1571,162,6],[k*127,1520,195,6],[k*85,1485,215,6],
        [0,1467,220,8]],9);
      // The gold thread follows the padded yoke down to its clasp.
      const seam=[[85,1688,128],[116,1661,139],[148,1635,150],[176,1606,161],
        [190,1582,175],[214,1550,183]];
      path(trim,seam.map(([x,y,z])=>[k*x,y,z,3]),7);
      for(let j=1;j<seam.length;j++){
        const [x,y,z]=seam[j];
        oval(trim,k*x,y,z+1,5,5,4,6);
      }
      for(let i=0;i<6;i++){
        const a=i/5;
        oval(trim,k*(61+142*a),1337+71*a,232-48*a*a,9,19,6,8);
        oval(trim,k*(49+105*a),1406+66*a,244-32*a*a,8,9,6,7);
      }
      oval(copper,k*228,1535,188,54,57,22,16);
      oval(gold,k*228,1537,201,46,48,14,16);
      sapphire(r,k*228,1537,215,29,31);
      for(let i=0;i<12;i++){
        const a=PI*i/6;
        oval(trim,k*228+37*sin(a),1537+39*cos(a),212,4,4,4,6);
      }
    }
    if(fellowship){
      path(silver,[[k*124,1634,88,6],[k*119,1532,186,5],[k*77,1462,222,5],[0,1424,249,6]],8);
    }
  }
  const base=fellowship?1399:1383,z=c.wingless?235:250;
  if(fellowship){
    path(silver,[[-44,base+24,z,7],[44,base+24,z,7],[0,base-39,z,7],[-44,base+24,z,7]],8);
    oval(0xbecee5,0,base+3,z,16,15,9,8);
  }else{
    const d=king?1:.66;
    oval(copper,0,base,z,61*d,85*d,16,10);
    oval(trim,0,base,z+9,52*d,78*d,14,10);
    layer(eye);
    oval(jewel,0,base,z+18,34*d,50*d,12,10);
    oval(azure,-5,base+12*d,z+29,17*d,24*d,4,8);
    oval(0xeadeb8,-10,base+20*d,z+33,4,5,4,7);
  }
  layer(hide);
}

function torso(r,c,hip){
  const {profile,bone,bind,path,layer,sheet,oval}=r;
  const {skin,shadow,light,king,dye}=c;
  const spine=bone(hip,0,1012,0);
  // Broad collarbones and long obliques taper into the narrow waist.
  // Shape the pectorals, ribs and belly on the same smooth surface.
  const contour=[
    [944,191,146,-4],[1017,202,143,-8],[1120,184,132,-4],[1243,209,146,-1],
    [1368,257,179,-1],[1452,288,184,-3],[1535,284,161,0],[1581,242,136,3],
    [1641,130,109,13],[1718,106,92,30],[1781,104,93,37]
  ];
  sheet(skin,56,32,(u,v)=>{
    const a=(2*u-1)*PI,h=10*v,i=min(9,Math.floor(h));
    const at=j=>lerp(contour[i][j],contour[i+1][j],h-i);
    const x=at(1)*sin(a),y=at(0),w=abs(x);
    let z=at(3)+at(2)*cos(a),shade=1;
    if(cos(a)>0){
      const pec=exp(-(((w-116)/115)**4+((y-1450-.17*w)/89)**4));
      const mid=exp(-(((w-65)/69)**2))*max(0,1-((y-1180)/220)**4);
      const ridges=mid*(1+cos(.066*(y-1286)-.009*w));
      const line=exp(-((w/12)**2))*max(0,1-((y-1298)/259)**4);
      const edge=exp(-(((y-1365-.11*w)/14)**2));
      z+=cos(a)*((c.mantle?-12:45)*pec+14*mid+8*ridges-8*line);
      shade+=.1*pec+.068*ridges-.17*line-.23*edge;
    }
    return [x,y,z,shade];
  });
  for(const k of sides){
    path(skin,[[k*82,1752,72,32],[k*78,1675,84,31],[k*60,1610,108,25],[k*18,1547,139,8]],12);
    path(light,[[k*10,1548,142,4],[k*99,1579,124,13],[k*181,1581,86,14],[k*258,1550,72,5]],11);
    path(skin,[[k*147,1047,76,30],[k*184,1175,39,37],[k*217,1296,11,43],[k*253,1401,-12,25]],11);
    for(let j=0;j<3;j++)path(skin,[[k*(152+15*j),1170+64*j,69,11],[k*(192+13*j),1244+59*j,49,22],
      [k*(212+17*j),1281+54*j,16,27]],10);
  }
  finery(r,c,spine);
  bind(hip);
  layer(cloth);
  const trim=c.warrior?silver:king?gold:0xb27842;
  profile(dye,[[827,229,168,-9,0,.57],[896,249,187,-17],[969,238,178,-8],[1044,200,145]],26,.017);
  const robe=bone(hip,0,958,173);
  const bottom=king?436:c.wingless?709:627;
  // Gathered cloth pulled up at the sides, leaving room for the knees.
  const drape=(u,v,offset=0)=>{
    const a=(2*u-1)*PI,fold=cos(14*a+.38*v),l=sin(a)**2;
    const w=1-v,r=offset+fold*(5+5*w)+.6*w*cos(30*a);
    const hem=bottom+(king?205:95)*l+21*w*abs(sin(3*a));
    // Flatten the front over both quadriceps, tapering back into the belt.
    const flare=1-v**5;
    return [(226+77*flare+r)*sin(a),lerp(hem,976,v),
      (166+53*flare+r)*(1+.52*l*flare)*cos(a)-4, .9+.16*fold-.08*cos(7*a)];
  };
  sheet(dye,84,7,drape);
  layer(metal);
  for(const t of [0,.069])sheet(trim,84,1,(u,v)=>drape(u,t+.025*v,3));
  if(king){
    for(const k of sides){
      const edge=[];
      for(let j=0;j<=12;j++){
        const [x,y,z]=drape(.5+k*.048,j/12,5);
        edge.push([x,y,z,6]);
      }
      path(gold,edge,7);
      for(let j=0;j<6;j++){
        const [x,y,z]=drape(.5,j*.116+.16,7);
        path(gold,[[0,y+32,z-4,4],[k*42,y+6,z-6,5],[0,y-26,z+4,4]],6);
      }
    }
  }
  bind(hip);
  layer(cloth);
  profile(0x472927,[[958,241,186,-8],[1025,228,175,-7],[1057,208,163,-5]],32);
  layer(metal);
  for(const y of [963,1032])profile(trim,[[y,y===963?244:230,y===963?189:177,-7],[y+11,y===963?244:229,y===963?189:178,-7]],32);
  oval(trim,0,1003,181,63,58,21,10);
  oval(king?0x284878:copper,0,1003,197,38,33,14,10);
  for(const k of sides)for(let j=0;j<5;j++){
    const a=.41+j*.238;
    oval(trim,k*240*sin(a),1004,184*cos(a)-4,8,11,8,7);
  }
  layer(hide);
  const train=bone(hip,0,958,-173);
  return {spine,robe,train};
}

function shoulder(r,c,k){
  const {path,profile,oval,layer}=r;
  const armor=c.npc===197||c.npc===274;
  if((!c.mantle&&!armor)||c.king)return;
  const [fabric,stitch]=c.mantle||[0x362421,0x765443];
  const trim=armor?0xc79955:stitch;
  const center=k*287;
  // Each cap sits on the moving upper arm and overlaps the padded
  // mantle. The raised rim hides the transition at the shoulder joint.
  layer(armor?metal:cloth);
  profile(armor?0x546477:fabric,[[1430,110,116,2,k*311,.61],
    [1465,119,121,1,k*304],[1516,129,130,4,center],[1562,124,127,6,k*279],
    [1604,97,104,2,k*266],[1630,58,64,-1,k*256],[1639,23,21,-3,k*251]],24);
  for(const y of [1442,1459])profile(trim,[[y,118,122,3,k*308],[y+6,120,124,4,k*305]],22);
  for(const a of [-.71,.24,1.02]){
    const x=k*sin(a),z=cos(a);
    path(trim,[[k*304+x*118,1464,121*z+2,4],[center+x*128,1516,130*z+5,3],
      [k*279+x*124,1562,127*z+7,3],[k*266+x*97,1604,104*z+3,2],
      [k*256+x*58,1630,64*z,2]],6);
  }
  if(armor){
    for(let j=0;j<10;j++){
      const a=j*PI*.2;
      oval(gold,k*(304+118*sin(a)),1474,3+122*cos(a),6,7,6,6);
    }
    oval(copper,k*317,1543,130,34,40,12,11);
    oval(trim,k*317,1543,138,29,35,12,11);
    path(0x443433,[[k*298,1551,149,4],[k*317,1531,150,4],[k*336,1551,149,4]],7);
  }
  layer(hide);
}

function limbs(r,c,hip,spine,k){
  const {bone,profile,path,oval,layer}=r;
  const {skin,shadow,king,warrior,dye}=c;
  const x=156*k,u=281*k,v=334*k;
  const thigh=bone(hip,x,967,0);
  profile(skin,[[489,68,65,15,x,.57],[545,87,89,12,x],[611,96,100,13,x],
    [694,97,112,12,x],[768,95,100,12,x,.6]],18);
  // Fitted breeches stay under the split hem when a knee rises.
  const hem=c.wingless?745:681;
  layer(cloth);
  profile(dye,[[hem,103,118,12,x,.68],[hem+38,107,120,12,x],
    [822,103,119,5,x*.95,.83],[924,92,98,-8,x*.77,.67],
    [979,71,76,-10,x*.72,.51]],20,.017);
  layer(hide);
  const shin=bone(thigh,x,526,0);
  profile(skin,[[73,59,69,0,x],[122,53,64,-6,x],[225,56,71,-28,x],
    [341,79,105,-33,x],[399,87,104,-27,x],[473,76,85,-7,x],
    [535,79,83,19,x],[571,64,69,15,x]],16);
  oval(skin,x,524,83,63,73,42,15);
  const foot=bone(shin,x,103,0);
  profile(shadow,[[.8,73,126,36,x,.5],[11,89,144,37,x],[47,90,143,34,x],
    [86,70,102,6,x],[114,57,68,-3,x],[145,37,41,-5,x]],17);
  for(let j=-1;j<=1;j++){
    const base=x+59*j,z=196-23*j*j;
    path(skin,[[x+38*j,70,52,30,.58],[base,46,z-63,37],[base+j*8,39,z-25,34],
      [base+j*9,28,z+9,27,.8]],10);
    layer(enamel);
    path(claw,[[base+j*9,37,z,23],[base+j*11,38,z+28,17],
      [base+j*14,25,z+51,10],[base+j*16,6,z+61,1]],10);
    layer(hide);
  }
  const arm=bone(spine,u,1501,0);
  shoulder(r,c,k);
  profile(skin,[[1118,69,68,-11,v,.71],[1174,76,82,-8,v],[1261,81,102,-3,v],
    [1346,95,112,4,v*.96],[1416,99,107,2,v*.92],[1513,109,114,1,u],
    [1574,96,93,3,u],[1603,58,61,4,u*.96],[1614,22,31,4,u*.94]],18);
  // Overlap the muscle groups at their insertion points, clear of the
  // hinges. Leave the elbow free to lift either palm in conversation.
  path(skin,[[k*294,1448,36,53],[k*309,1381,70,67],[k*316,1279,69,62],
    [k*329,1186,45,28]],13,.71);
  path(skin,[[k*326,1467,-37,51],[k*350,1376,-61,61],[k*355,1262,-56,56],[v,1166,-29,30]],12);
  const fore=bone(arm,v,1157,0);
  profile(skin,[[788,47,53,-1,v],[848,53,54,0,v],[951,69,74,0,k*349],
    [1040,82,95,0,k*350],[1111,82,82,-6,k*342],[1172,69,73,-13,v],[1200,43,46,-13,v]],16);
  path(shadow,[[k*365,939,19,14],[k*403,1044,7,31],[k*411,1120,-17,29],
    [k*408,1187,-59,14],[k*398,1224,-96,1]],10);
  if(!c.wingless||c.npc===186){
    const trim=king?gold:warrior?silver:0xb47947;
    layer(cloth);
    profile(0x442524,[[846,64,66,0,v],[934,77,79,0,k*346],[989,84,91,0,k*350]],17);
    layer(metal);
    for(const [y,d,b] of [[844,68,334],[870,69,336],[976,88,350]]){
      profile(trim,[[y,d,d+4,0,k*b],[y+14,d+2,d+5,0,k*b]],17);
    }
    if(king){
      oval(gold,k*346,929,80,31,42,12,10);
      layer(eye);
      oval(azure,k*346,929,90,17,26,7,8);
    }
    layer(hide);
  }
  const hand=bone(fore,v,811,0);
  profile(skin,[[662,34,52,5,v],[702,48,69,3,v],[746,47,72,0,v],[792,42,60,1,v],[825,39,45,1,v]],13);
  const digits=bone(hand,v,694,0);
  for(let j=-1;j<=1;j++){
    const z=41*j+8,y=574+17*j*j;
    path(skin,[[v+k*11,714,z,23],[v+k*17,667,z*1.08,21],
      [v+k*9,y+37,z*1.13,17],[v-k*12,y+13,z*1.14,14]],10);
    layer(enamel);
    path(claw,[[v-k*9,y+15,z*1.14,14],[v-k*29,y,z*1.11,11],
      [v-k*43,y-3,z*1.09,6],[v-k*61,y+4,z,1]],8);
    layer(hide);
  }
  const thumb=bone(hand,v-k*17,773,34);
  path(skin,[[v-k*9,769,34,27],[v-k*31,739,71,25],[v-k*50,704,79,21],[v-k*62,680,68,15]],11);
  layer(enamel);
  path(claw,[[v-k*61,680,68,15],[v-k*72,667,59,11],[v-k*83,664,38,1]],9);
  layer(hide);
  return {k,thigh,shin,foot,arm,fore,hand,digits,thumb};
}

export function createGargoyle(rig,obj){
  // Unnumbered encounters borrow a cut, never the resident's dialogue ID.
  const resident=isGargoyle(obj);
  const npc=resident?identity(obj.npc):
    [475,883].includes(obj.shape)?187:obj.shape===805?274:obj.shape===473?182:181;
  const [shape,skin,iris,horn,length,size]=residents[npc];
  const [width,height,mandible,cheek,brow,corner,tusk,sweep,tilt]=likeness[npc];
  const c={npc,skin,iris,horn,length,cheek,brow,corner,tusk,sweep,tilt,ornaments:[],
    king:npc===180,warrior:shape===274,wingless:shape===475||shape===805,
    mantle:robes[npc],
    dye:npc===180?0x28344b:robes[npc]?.[0]??(shape===475?0x613b27:shape===274?0x303339:0x55272d),
    shadow:tint(skin,ink,.51),light:tint(skin,0xdd6141,.26)};
  // One skinned draw per resident. Attribute ranges allow different
  // materials on a single moving joint, e.g. a ring around a horn.
  const ranges=[],folds=[];
  const r={...rig,
    get count(){return rig.count;},
    layer(kind){ranges.push([rig.count,npc===99&&kind===hide?diseased:kind]);},
    // A fold can span two joints, or three where a wing meets the torso.
    fold(color,anchor,columns,rows,sample,reverse,base){
      const weights=[],baseWeights=[];
      folds.push({start:rig.count,anchor,weights,base,baseWeights});
      rig.sheet(color,columns,rows,(u,v)=>{
        const point=sample(u,v);
        if(base)baseWeights.push(point.pop());
        weights.push(point.pop());
        return point;
      },reverse);
    }
  };
  const hip=r.bone(null,0,967,0);
  const {spine,robe,train}=torso(r,c,hip);
  const {head,jaw,eyes,brows}=visage(r,c,spine);
  const eyeLine=1.705+.209*height;
  const wings=c.wingless?[]:sides.map(k=>wing(r,c,spine,k));
  const arms=sides.map(k=>limbs(r,c,hip,spine,k));
  const mesh=rig.finish({padding:.92});
  const expression=obj.remains?null:mouthCurve(mesh,1.772,.068,.143,head,jaw);
  // Apply individual proportions after binding, so the inverse bind
  // matrices don't cancel out the skull and mandible scales.
  head.scale.set(width,height,1);
  jaw.scale.x=mandible;
  // The old king is leaner than his courtiers and stands with a stoop,
  // yet keeps his head upright. Scale only after calculating bind poses.
  if(c.king){
    spine.scale.x=.943;
    head.scale.x=1.074;
    for(const {arm} of arms)arm.scale.set(.87,1,.88);
  }
  const {skinIndex,skinWeight,position}=mesh.geometry.attributes;
  for(const {start,anchor,weights,base,baseWeights} of folds)for(let i=0;i<weights.length;i++){
    skinIndex.setY(start+i,anchor.userData.index);
    if(base)skinIndex.setZ(start+i,base.userData.index);
    const w=baseWeights[i]??0;
    skinWeight.setXYZ(start+i,1-weights[i]-w,weights[i],w);
  }
  // Both halves of the skirt pivot at the belt and follow the leading
  // and trailing thighs. Weight the side folds to both pivots, so that
  // the embroidered edge remains continuous when crossing a step.
  for(let i=0;i<skinIndex.count;i++){
    if(skinIndex.getX(i)!==robe.userData.index)continue;
    const v=T.MathUtils.smoothstep(position.getZ(i),-.094,.094);
    skinIndex.setY(i,train.userData.index);
    skinWeight.setXY(i,v,1-v);
  }
  const kinds=new Uint8Array(rig.count);
  for(let i=0;i<ranges.length;i++)kinds.fill(ranges[i][1],ranges[i][0],ranges[i+1]?.[0]);
  mesh.geometry.setAttribute('layer',new T.BufferAttribute(kinds,1));
  mesh.material=surface;
  mesh.scale.setScalar(size);
  const group=new T.Group();
  group.add(mesh);
  if(obj.finisher)group.userData.rig={trunk:spine,root:hip,head,
    sides:arms.map(({arm,fore,hand,...leg})=>({...leg,upper:arm,fore,
      palm:hand.position.clone().add(new T.Vector3(0,-.082,0))}))};
  const soles=group.userData.soles=sides.map(()=>new T.Vector3());
  const boot={center:.074,length:.184,narrow:.046,width:size};
  const steps=gait(npc,size,.441,.423,boot),drive=motion(npc);
  const phase=npc*2.56;
  let previous,emphasis=0,attentive=0;
  group.userData.animate=(time,walking,speech=0,frame=obj.frame,framed=false,context)=>{
    const variant=(context?.actor??obj).fallVariant;
    if(variant!=null){
      fallenCreature(variant,hip,spine,head,arms,.224,{winged:!c.wingless});
      // Roll past the horns, leaving the cheek against the stone.
      head.rotation.x=c.wingless?[.17,.16,-.14][variant>>1]:variant<4?.18:.02;
      spine.scale.y=1;
      robe.rotation.x=train.rotation.x=0;
      robe.position.set(0,-.009,.173);
      robe.scale.y=train.scale.y=1;
      jaw.rotation.x=.065;
      expression?.(0);
      for(const {lid} of eyes)lid.scale.y=.001;
      for(const {digits,thumb,k} of arms){
        digits.rotation.z=-k*.18;
        thumb.rotation.x=0;
      }
      for(const {arm,wrist,k} of wings){
        const folded=k===(variant%2?1:-1);
        arm.rotation.set(.12,-.02*k,(folded?-.16:-.32)*k);
        wrist.rotation.set(-.39,-.44*k,(folded?-.14:.11)*k);
      }
      group.userData.eyeHeight=.24*size;
      return;
    }
    const m=drive(time,walking,speech,frame,framed,context);
    const g=steps(time,walking,context?.move);
    const dt=previous==null?1:clamp(time-previous,0,.15);previous=time;
    const {wind=0,thrust=0,flinch=0}=context?.battle||{};
    const {crouch,seated,sleep,breath}=m;
    const turn=framed?seated*(context?.seatTurn??clamp(context?.watch||0,-1.2,1.2)):0;
    const t=time+phase;
    const talk=speech*(1-sleep);
    const shrug=m.shrug*(1-sleep),sigh=m.sigh*(1-sleep);
    expression?.(m.smile*(1-sleep));
    emphasis+=(talk-emphasis)*(1-exp(-dt*7));
    attentive+=((framed?1:0)-attentive)*(1-exp(-dt*6));
    const dip=.441*seated+.402*crouch+.72*sleep;
    hip.position.set(g.shift,.967-g.dip-dip,0);
    // Winged sleepers lie face down, head turned, wings folded along the
    // shoulder blades. Rolling onto the back would bury the wing joints.
    hip.rotation.x=(c.wingless?-1:1)*PI*.5*sleep;
    const stoop=c.king?.103*(1-sleep):0;
    const lean=stoop+.077*g.weight+.093*g.run+.013*breath+.16*crouch+m.lean+.17*thrust-.12*wind-.18*flinch;
    spine.rotation.set(lean,.112*g.swing+.17*m.turn+m.working+.36*turn+.29*thrust-.26*wind,
      -.92*g.shift+.017*m.rest+.08*flinch);
    spine.scale.y=1-.21*stoop+.004*breath-.019*sigh;
    const left=g.legs[0].thigh,right=g.legs[1].thigh;
    robe.rotation.x=min(left,right,0)-1.4*seated-1.19*crouch;
    robe.position.y=-.009+.157*seated+.159*crouch;
    robe.position.z=.173-.089*seated-.087*crouch;
    train.rotation.x=max(left,right,0)+.22*seated+.41*crouch;
    train.scale.y=1-.78*seated-.41*crouch;
    robe.scale.y=1-.12*seated-.18*crouch;
    const lookAt=(framed||m.focus) && context?.distance
      ?clamp(Math.atan2((eyeLine-dip)*size-1.62,max(.7,context.distance)), -.24,.26):0;
    head.rotation.set(m.pitch-.84*lean+lookAt*(framed?1:m.focus)+.021*talk*sin(6*t),
      m.gaze-.092*g.swing+.6*turn+.97*sleep,m.tilt+.6*g.shift+.025*talk*cos(2.7*t));
    jaw.rotation.x=.226*max(mouthOpening(t,talk),.35*sigh,.24*m.smile*(1-sleep));
    // Hold the listener's gaze through a nod. Tiny changes of fixation
    // move both irises together without moving the catchlights or lids.
    const glance=(.0024*(T.MathUtils.smoothstep(sin(1.9*t),.5,.68)
      -T.MathUtils.smoothstep(cos(1.1*t),.55,.68))+.009*m.glance)*(1-sleep);
    const vertical=(.0036*m.nod+.0008*sin(2.7*t)+.012*m.roll)*(1-sleep);
    for(let i=0;i<2;i++){
      const {lid,gaze,slope}=eyes[i],k=i*2-1;
      gaze.position.set(k*.066+glance,.209+vertical,.106-.35*k*glance);
      const blink=max(m.blink,i===0?m.wink:0);
      lid.scale.y=1-.999*blink+(.16*m.brow-.17*max(0,m.smile))*(1-blink);
      lid.rotation.z=k*slope*(1-lid.scale.y);
      brows[i].position.y=.242+.005*m.smile+.004*emphasis*sin(t*5+i)+.007*emphasis-.007*blink+.012*m.brow;
      brows[i].rotation.z=(i*2-1)*(.034*sin(1.7*t)+.049*emphasis*sin(4.53*t+i)
        +brow-.069*m.smile-.11*m.brow);
    }
    for(const {arm,wrist,k} of wings){
      const pulse=sin(1.53*t+.19*k),flex=sin(t*.77+k*.35);
      // Unfurl on the inhale and on a stressed phrase. Wing bases pull
      // closer for the walk, with a small lag in the outer fingers.
      // Let the crests settle near eye level in close conversation so
      // the horns clear the low beams above the raised Terfin dais.
      arm.rotation.set(.037*breath-.05*g.weight-.15*sleep,
        k*(.056+.047*pulse+.21*g.weight-.07*emphasis+.23*sleep+.32*attentive),
        k*(.019+.038*flex-.042*emphasis+.034*k*g.swing-.13*sleep-.365*attentive));
      wrist.rotation.set(.031*flex+.04*g.weight,
        k*(.097+.074*flex+.28*g.weight-.11*emphasis+.34*sleep),
        k*(-.069+.043*pulse+.058*emphasis-.075*g.weight+.255*attentive));
    }
    for(const {k,thigh,shin,foot,arm,fore,hand,digits,thumb} of arms){
      const i=k>0?1:0,leg=g.legs[i],swing=g.swing*k;
      const offset=-g.shift-k*boot.narrow*leg.narrow;
      shin.position.x=offset*.6;
      foot.position.x=offset*.4;
      thigh.rotation.x=leg.thigh-PI*.5*seated-(k<0?1.47:.07)*crouch;
      shin.rotation.x=leg.shin+PI*.5*(seated+crouch)+.11*sleep;
      foot.rotation.x=leg.foot-(k<0?.1:.21)*crouch;
      soles[i].set(k*(.156-boot.narrow*leg.narrow)*size,
        (leg.y+sleep+crouch)*size,(leg.z+boot.center+.441*seated)*size);
      soles[i].ground=leg.ground*size;
      const gesture=k<0 ? .42*m.handGesture : 0;
      const work=m.reach*(k>0?1:m.offhand);
      const stretch=(frame&15)===14?2.59:(frame&15)===15?1.22:0;
      const dominant=k<0?1:.44;
      arm.rotation.set(.097+(.39+.099*g.run)*swing-.36*gesture-.38*work-.24*seated-
        .16*crouch-dominant*(.73*wind+1.04*thrust)-.22*sleep-stretch,
        .076*k,k*(.083+.014*breath+.21*gesture+.092*work+.24*wind+.27*sleep+.33*shrug));
      fore.rotation.set(-.31-.24*g.run-.92*gesture-.74*work-.55*seated-.41*crouch-
        dominant*(.92*wind+.22*thrust)+.59*sleep-.63*shrug,0,-k*(.05+.17*work));
      hand.rotation.set(.17-.16*gesture,k*(.14+.86*gesture+.17*work),k*(.07*sin(t*1.92+k)+.08*gesture));
      digits.rotation.z=-k*(.19+.064*breath+.25*g.weight-.31*gesture+.28*wind);
      thumb.rotation.x=.12*breath+.33*gesture;
    }
    group.userData.eyeHeight=((eyeLine-dip-g.dip-.31*stoop)*(1-sleep)+.24*sleep)*size;
  };
  group.userData.animate(0,false);
  // Only a live actor handed to its own container takes the fall. Scenery,
  // inventory previews and finishers already have a fully posed skeleton.
  if(obj.fallVariant==null&&!obj.finisher)group.userData.collapse=(variant,floor)=>{
    const data=group.userData,bones=mesh.skeleton.bones;
    const sample=()=>bones.map(b=>[b.position.clone(),b.quaternion.clone(),b.scale.clone()]);
    const live=sample(),strength=clamp((hip.position.y-.27)/.67,0,1);
    data.animate(0,false,0,13,false,{actor:{...obj,hp:0,fallVariant:variant}});
    const rest=sample(),box=new T.Box3();
    const faceDown=hip.rotation.x>0,leading=variant%2?1:-1;
    const ground=(moving=false)=>{
      group.updateMatrixWorld(true);
      // While moving, sample across triangle corners with a little extra
      // clearance. Use all visible vertices at rest and for the loot box.
      const bounds=fallenBounds(mesh,null,moving?29:1);
      const dy=floor+(moving?.018:.012)-bounds.min.y;
      mesh.position.y+=dy;
      bounds.min.y+=dy;
      bounds.max.y+=dy;
      return bounds;
    };
    // Search uses the settled footprint throughout. A fitted head can load
    // after touchdown, in which case the horns need one last floor check.
    box.copy(ground());
    data.monsterReady?.then(ok=>{if(ok&&!data.falling)box.copy(ground());});
    let age=0;
    data.falling=dt=>{
      age+=dt;
      const ease=(a,b)=>T.MathUtils.smoothstep(age,a,b);
      const buckle=sin(PI*ease(0,.46))*strength;
      const drop=ease(.04,.53),reach=ease(.02,.48),turn=ease(.12,.65);
      for(let i=0;i<bones.length;i++){
        const b=bones[i],[p,q,s]=live[i],[end,r,scale]=rest[i];
        const t=b===hip?drop:b===head?turn:b===spine?ease(.07,.57):reach;
        b.position.lerpVectors(p,end,t);
        b.quaternion.slerpQuaternions(q,r,t);
        b.scale.lerpVectors(s,scale,t);
      }
      spine.rotation.x+=(faceDown?.32:-.12)*buckle;
      spine.rotation.y+=leading*.18*buckle;
      for(const {thigh,shin,arm,fore,k} of arms){
        const bend=(k===leading?.63:.41)*buckle;
        thigh.rotation.x-=bend;
        shin.rotation.x+=2*bend;
        arm.rotation.x-=(faceDown?.66:.2)*buckle;
        fore.rotation.x-=.29*buckle;
      }
      const bounds=ground(age>0&&age<.65);
      if(age>=.65){
        box.copy(bounds);
        data.falling=undefined;
      }
    };
    data.falling(0);
    return box;
  };
  group.userData.dispose=()=>{mesh.skeleton.dispose();mesh.geometry.dispose();};
  if(!resident||shape===805||shape===274){
    const look=shape===805?'forskis':c.wingless?'gargoyle-wingless':
      c.warrior?'gargoyle-warrior':'gargoyle';
    return fitMonster(group,obj,look,c.ornaments);
  }
  return group;
}
