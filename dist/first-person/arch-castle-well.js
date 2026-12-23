import {Color,Float32BufferAttribute,RingGeometry} from './lib/three.module.min.js';

// The floor and windlass are separate original objects. The well in the
// castle stands beneath a low masonry ceiling, unlike the roofed village
// wells. Its winding gear is centred half a tile east of the stone base.
const half=Math.PI/2,sides=[-1,1];
const bronze=0xaa7438,brass=0xdfb86d,oak=0x78513c,iron=0x3a3433;
const {sin,cos}=Math;

let surface;
function pool(){
  if(surface)return surface;
  surface=new RingGeometry(0,1.04,64,32).rotateX(-half);
  const p=surface.attributes.position,rgb=[];
  const tint=new Color(0x31545c);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),d=Math.hypot(x,z-.113);
    const swell=.003*sin(19*x+15*z)+.002*cos(31*z-6*x);
    const h=swell+.006*cos(35*d+89*swell)*Math.exp(-d*2.1);
    p.setY(i,h);
    const edge=Math.min(1,(1.04-Math.hypot(x,z))*2.57);
    const depth=.15+edge*(.8+17*h+.117*sin(7*x-3*z));
    rgb.push(tint.r*depth,tint.g*depth,tint.b*depth);
  }
  surface.computeVertexNormals();
  surface.userData.bakedPaint=true;
  surface.setAttribute('color',new Float32BufferAttribute(rgb,3));
  return surface;
}

function basin(b){
  b.shade(0,0,0,5.42,5.42);
  const stone=[0x97918b,0xb9aa91,0xb2a189,0xa19686,0x94897c];
  for(let j=0;j<16;j++){
    const a=j*half/4,s=sin(a),c=cos(a);
    // The backing closes the mortar joints around a hollow drum.
    b.block('forged',0x433c39,1.15*s,.485,1.15*c,.509,.948,.323,0,0,a);
    for(let i=0;i<4;i++){
      const t=a+(i%2)*half/8;
      b.box('plaster',i===3?0xd7c6ac:stone[(j*7+i*4)%5],1.15*sin(t),.126+i*.249,1.15*cos(t),
        .489,.243,i===3?.498:.43,0,0,t);
    }
    for(const y of [.254,.742]){
      b.block('brass',bronze,1.36*s,y,1.36*c,.553,.042,.042,0,0,a);
      if(b.near)b.tower('brass',brass,1.395*s,y,1.395*c,.047,.035,.047,0,half,a);
    }
    if(j%2===0){
      b.block('brass',bronze,1.366*s,.5,1.366*c,.23,.23,.036,half*.5,0,a);
      b.rock('polished',0x307692,1.397*s,.5,1.397*c,.189,.189,.082,half*.5,0,a);
    }
  }
  if(b.near)b.primitive(pool())('polished',0xffffff,0,.635,0,1,1,1);
  else b.cylinder('polished',0x31545c,0,.625,0,2.03,.02,2.03);
  for(const s of sides){
    b.beam('wood',oak,s*1.433,.495,0,.221,.986,.252);
    for(const y of [.096,.915])b.beam('forged',iron,s*1.433,y,0,.265,.16,.302);
  }
  // The script places the bucket on the south-east tile at lift two.
  // The projecting stone corbel carries its weight even when the native
  // bucket has been picked up and set down on the edge again.
  b.beam('plaster',0x877869,1.265,.403,.81,.733,.788,.827,0,0,.21);
  b.beam('plaster',0xc6b397,1.479,.91,.965,1.024,.18,1.054);
  b.beam('brass',bronze,1.479,.806,.965,1.011,.033,1.044);
}

function windlass(b,frame){
  const cx=-.5;
  for(const s of sides){
    const u=cx+s*1.433;
    b.beam('wood',oak,u,.43,0,.218,.868,.25);
    b.beam('forged',iron,u,.724,0,.252,.301,.31);
    b.beam('brass',bronze,u,.476,0,.241,.069,.262);
    b.tower('brass',brass,u,.691,0,.254,.317,.254,half);
    b.tower('brass',brass,u,.916,0,.21,.085,.21);
    b.cylinder('forged',iron,cx+s*.393,.691,0,.349,.062,.349,half);
    b.cylinder('brass',bronze,cx+s*.428,.691,0,.323,.028,.323,half);
  }
  b.cylinder('wood',oak,cx,.691,0,.148,3.264,.148,half);
  b.cylinder('plaster',0xaf945f,cx,.691,0,.218,.763,.218,half);
  if(b.near)for(let j=-8;j<=8;j++)
    b.ring('plaster',j%2?0xceae74:0xb99c68,cx+.042*j,.691,0,.274,.274,.24,0,0,half);
  b.cylinder('plaster',0xb69a69,cx,.033,.113,.035,1.357,.035);
  const a=(frame%4)*half,h=.691-.256*cos(a),v=-.256*sin(a);
  b.beam('forged',iron,1.182,(h+.691)*.5,v*.5,.083,.347,.082,0,a);
  b.tower('brass',brass,1.185,h,v,.125,.132,.125,half);
  b.cylinder('wood',oak,1.397,h,v,.092,.348,.092,half);
  b.tower('brass',bronze,1.567,h,v,.12,.066,.12,half);
}

export function castleWell(b,o){
  if(o.shape===470&&o.x===2199&&o.y===1528&&o.z===0)basin(b);
  else if(o.shape===740&&o.x===2200&&o.y===1527&&o.z===2)windlass(b,o.frame);
  else return false;
  return true;
}
