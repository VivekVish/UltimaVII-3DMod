import {Vector3} from 'three';
import {construction} from './arch-geometry.js';

const iron=0x534442,oak=0x985e37,tar=0x543428,bronze=0xab7538,cord=0xb08150;
const half=Math.PI/2;
// Each row joins two surveyed rock faces. The long cross beams are old
// ships' timbers, with doubled knees and pegs holding the curved ribs.
const bays=[
  [1506,1971,1506,1980,-1],[1502,1971,1502,1980,1],
  [1491,1985,1499,1985,-1],[1488,1987,1488,1996,1]
];

function lamp(b,lights,s,x){
  // A shuttered ship's lantern hung off an iron wall hook.
  b.box('forged',iron,x,2.01,0,.095,.58,.12);
  b.block('forged',iron,x-s*.24,2.25,0,.53,.071,.068);
  const u=x-s*.465;
  b.ring('brass',bronze,u,2.171,0,.142,.195,.125);
  b.spire('forged',iron,u,2.018,0,.392,.194,.392);
  for(const y of [1.531,1.935]){
    b.tower('forged',iron,u,y,0,.391,.081,.391);
    b.tower('brass',0xdfa255,u,y,0,.402,.023,.402);
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    b.block('forged',iron,u+Math.cos(a)*.15,1.744,Math.sin(a)*.15,.024,.396,.024);
  }
  b.spire('brass',bronze,u,1.433,0,.261,.149,.261,Math.PI);
  b.fire('flame',0xffba52,u,1.515,0,1.84,2.31,1.84);
  for(const d of [-1,1])b.panel('aura',0xffbc6c,u,1.77,d*.151,1.48,1.48,1,0,0,d===1?0:Math.PI);
  const p=new Vector3(...b.point(u-.26*s,1.824,0));
  p.firePower=5.8;
  lights.push(p);
}

function segment(b,material,color,x,y,x2,y2,z,w,d){
  const dx=x2-x,dy=y2-y;
  b.block(material,color,(x+x2)/2,(y+y2)/2,z,Math.hypot(dx,dy)+.013,w,d,Math.atan2(dy,dx));
}

function rib(b,lights,width,sign,near){
  const edge=width/2-.61;
  b.box('wood',tar,0,3.296,0,width,.406,.468);
  b.box('wood',oak,0,3.066,0,width-.73,.124,.398);
  for(const t of [-.73,0,.73]){
    b.box('wood',tar,t*edge,4.19,0,.361,1.414,.325,0,0,t*.12);
    b.box('wood',oak,t*edge,3.58,0,.694,.175,.391);
  }
  for(const s of [-1,1]){
    const x=s*edge;
    b.shade(x,.01,0,1.41,1.18);
    b.box('stone',0x736553,x,.203,0,.589,.452,.702);
    b.box('wood',oak,x,1.81,0,.41,2.91,.514);
    b.box('wood',tar,x-s*.16,2.927,0,.795,.246,.574);
    for(const y of [.467,.819,2.687]){
      b.box('forged',iron,x,y,0,.447,.134,.554);
      for(const z of [-.287,.287])b.ball('brass',bronze,x,y,z,.083,.082,.058);
    }
    for(const z of [-.18,.18]){
      segment(b,'wood',oak,x,1.938,x-s*.631,2.74,z,.255,.211);
      segment(b,'wood',oak,x-s*.618,2.728,x-s*1.533,3.192,z,.258,.211);
      for(const [u,h] of [[.238,2.26],[.62,2.721],[1.142,3.006]])
        b.ball('forged',iron,x-s*u,h,z*1.64,.1,.1,.051);
    }
    if(sign===s)lamp(b,lights,s,x-s*.221);
    else if(near){
      for(let i=0;i<6;i++)b.ring('wood',i%2?cord:0x815d42,x,1.021+i*.056,0,.708,.785,.354,0,half);
      b.ring('forged',iron,x-s*.253,1.383,0,.238,.253,.232,0,0,half);
    }
  }
  const reach=edge-1.075;
  // A slack hawser stays above the tallest party member.
  const n=near?24:12;
  const sag=t=>2.603+.468*t*t;
  for(let i=0;i<n;i++){
    const a=i*2/n-1,bx=(i+1)*2/n-1;
    segment(b,'wood',i%2?cord:0x9b7044,reach*a,sag(a),reach*bx,sag(bx),.221,.052,.053);
  }
}

export function denShores(mesh,{state,compact,walls,covered,key,addGeometry}){
  if(!state?.dungeon||state.map!==0||!addGeometry||
    state.x<1450||state.x>1540||state.y<1940||state.y>2030)return;
  const b=construction(state),lights=[];
  for(const [x,y,x2,y2,sign] of bays){
    const u=(x+x2)/2,v=(y+y2)/2;
    const range=Math.max(Math.abs(state.x-u),Math.abs(state.y-v));
    if(range>30||!walls.has(key(x,y))||!walls.has(key(x2,y2))||
      !covered.has(key(Math.round(u),Math.round(v))))continue;
    b.origin(u,0,v,x===x2?-half:0);
    rib(b,lights,x2-x+y2-y,sign,!compact&&range<16);
  }
  if(!lights.length)return;
  addGeometry(mesh,b.finish());
  return lights;
}
