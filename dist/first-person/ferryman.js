import * as T from 'three';
import {construction} from './arch-geometry.js';
import {ferryman} from './arch-ferry.js';
import {acquireCast} from './cast-assets.js';
import {mouthCurve} from './people-mouth.js';

const {sin,cos,abs,exp,PI}=Math;
const ivory=0xb8a483,aged=0x89745d,brass=0xb38648;
const bump=(u,v)=>exp(-u*u-v*v);

// Rings run up from the upper teeth to the crown. Carve the orbital
// hollows from the same surface as the brow, temples and cheekbones.
function cranium(){
  const rings=[
    [1.78,.053,.438,.038],[1.797,.064,.43,.054],[1.815,.07,.409,.074],
    [1.836,.096,.395,.087],[1.85,.115,.376,.105],[1.878,.119,.363,.12],
    [1.913,.123,.362,.124],[1.953,.122,.36,.118],[1.988,.112,.356,.108],
    [2.015,.087,.356,.085],[2.035,.049,.357,.052],[2.042,.003,.358,.004]
  ];
  const xyz=[],rgb=[],uv=[],index=[],n=90;
  for(let row=0;row<=66;row++){
    const j=Math.min(rings.length-2,Math.floor(row/6)),t=row/6-j;
    const [y,w,mid,d]=rings[j].map((x,k)=>x+(rings[j+1][k]-x)*t);
    for(let i=0;i<=n;i++){
      const a=(i/n-.5)*2*PI,x=w*sin(a),u=abs(x),front=Math.max(0,cos(a));
      const socket=bump((u-.057)/.043,(y-1.877-.12*u)/.033);
      const nose=bump(x/(.014+.24*Math.max(0,1.844-y)),(y-1.83)/.029);
      const arch=bump((u-.053)/.052,(y-1.912-.15*u)/.013);
      const bridge=bump(x/.014,(y-1.864)/.042);
      const cheek=bump((u-.085)/.035,(y-1.839)/.017);
      const hollow=bump((u-.07)/.019,(y-1.814)/.021);
      const relief=.015*arch+.018*bridge+.023*cheek-.079*socket-.047*nose-.014*hollow;
      const grain=.5*sin(i*37+row*7)+.33*cos(row*3.1-i*9.8)+.17*sin(i*1.8+row*2.7);
      const light=(.58+.45*front)*Math.max(.027,1-.94*socket-.89*nose-.4*hollow+.09*grain);
      xyz.push(x,y,mid+d*cos(a)+relief*front+.00037*grain);
      rgb.push(.58*light,.467*light,.324*light);
      uv.push(i/n,y);
      const p=row*(n+1)+i;
      if(row&&i)index.push(p-n-2,p-n-1,p,p,p-1,p-n-2);
    }
  }
  const geo=new T.BufferGeometry();
  for(const [key,data,size] of [['position',xyz,3],['color',rgb,3],['uv',uv,2]])
    geo.setAttribute(key,new T.Float32BufferAttribute(data,size));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.userData.bakedPaint=true;
  return geo;
}

// Use continuous curves for fine raised trim and the bones of the hand.
function cord(b,points,radius,color,finish='iron',closed=false){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed);
  const tube=new T.TubeGeometry(path,Math.max(5,points.length*2),radius,6,closed);
  b.primitive(tube)(finish,color,0,0,0,1,1,1);
}

function carve(head,jaw){
  head.primitive(cranium())('iron',ivory,0,0,0,1,1,1);
  head.ball('iron',0x110d10,0,1.773,.422,.144,.061,.084);
  jaw.ball('iron',aged,0,1.734,.421,.139,.048,.085);
  jaw.ball('iron',ivory,0,1.73,.445,.089,.042,.053);
  for(const s of [-1,1]){
    head.ball('iron',0x07060b,.055*s,1.882,.421,.071,.053,.028,s*.17);
    head.ball('flame',0x75defc,.055*s,1.882,.437,.009,.014,.011);
    head.ball('iron',0x181417,.009*s,1.825,.455,.017,.038,.021,-s*.18);
    cord(jaw,[[.033*s,1.739,.449],[.074*s,1.75,.412],[.086*s,1.766,.353],[.086*s,1.82,.344]],.014,aged);
    for(let i=0;i<6;i++){
      const a=(i+.5)*.247,dx=s*.061*sin(a),z=.417+.062*cos(a);
      const h=i===2?.026:.023-.0015*i;
      head.ball('iron',i%3?ivory:0xc6ae83,dx,1.785,z,.015,h,.018,.06*s);
      jaw.ball('iron',i%2?ivory:0xa08b6a,dx*.94,1.763,z-.006,.013,h*.86,.017,-.085*s);
    }
  }
  // The binding follows the wavy opening of the actual hood.
  const edge=Array.from({length:52},(_,i)=>{
    const a=i*PI/26,r=1+.063*(sin(7*a-.247)+.5*sin(11*a+.353));
    return [.195*r*sin(a),1.891+.242*r*cos(a),.427];
  });
  cord(head,edge,.007,0x73553b,'brass',true);
  cord(head,edge.map(([x,y,z])=>[x*1.04,1.891+(y-1.891)*1.04,z-.003]),.003,brass,'brass',true);
}

function hands(body,arm){
  // Radius, metacarpals and knuckles fan out into the open toll hand.
  for(let i=0;i<4;i++){
    const u=i-1.5,x=-.361+u*.027,y=1.154+.002*i,z=.65-.005*u*u;
    cord(arm,[[-.381+u*.008,y-.009,.545],[x,y,.606],[x,y,z]],.008,aged);
    arm.ball('iron',ivory,x,y,z,.024,.021,.021);
    cord(arm,[[x,y,z],[x+.004*u,y+.007,z+.049],[x+.007*u,y+.026,z+.076],
      [x+.008*u,y+.049,z+.089]],.007,ivory);
    // The opposite hand curls around the real staff, from behind.
    const h=1.326+.023*i,p=.126+.219*h,q=.746-.224*h;
    cord(body,[[.385,h-.041,.394],[p+.035,h,q-.028],[p+.049,h,q+.019],
      [p+.019,h,q+.047],[p-.024,h,q+.04]],.009,i%2?ivory:aged);
  }
  cord(arm,[[-.38,1.15,.586],[-.31,1.15,.618],[-.282,1.185,.647],[-.294,1.209,.658]],.011,ivory);
  cord(body,[[.391,1.347,.404],[.378,1.39,.463],[.408,1.416,.481]],.013,ivory);
}

function regalia(body){
  for(const s of [-1,1]){
    for(const [dy,r,color] of [[0,.008,0x513d26],[.015,.003,brass]]){
      cord(body,[[0,1.447+dy,.31],[s*.136,1.483+dy,.309],[s*.308,1.575+dy,.237],
        [s*.349,1.583+dy,.064]],r,color,'brass');
    }
  }
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    body.ball('brass',brass,.047*sin(a),1.451+.047*cos(a),.312,.011,.011,.01);
  }
  body.ball('flame',0x479b9e,0,1.451,.32,.038,.038,.018);
  for(let i=0;i<12;i++){
    const h=1.056+i*.016;
    body.cylinder('wood',i%2?0x74533c:0x573d2c,.126+.219*h,h,.746-.224*h,.086,.017,.086,-.211,-.215);
  }
}

// The boat has its own hood, staff grip and toll gesture. Take just the
// rigid pieces of the walking Ferryman's skull, in the same bind pose.
// Copy only what the deck needs so the cast can release the entire outfit.
function fitSkull(parts,hood,chin){
  const pieces=[
    ['skull',hood.getObjectByName('Architecture iron')],
    ['mandible',chin.getObjectByName('Architecture iron')],
    ['sparks',hood.getObjectByName('Architecture flame')]
  ];
  const fitted=pieces.map(([slot,mesh])=>{
    const source=parts.find(p=>p.slot===slot)?.geometry;
    if(!source||!mesh)throw Error('Missing Ferryman '+slot);
    const g=new T.BufferGeometry();
    g.setIndex(source.index.clone());
    for(const key of ['position','normal','color'])g.setAttribute(key,source.attributes[key].clone());
    // Place the sockets at deck height 1.882 against the hood opening.
    g.translate(0,.134,.330);
    return {mesh,slot,g};
  });
  // Swap both dental arches together, retaining the deck's iron and flame
  // shaders. The jaw hinge animates the lower teeth without stretching them.
  for(const {mesh,slot,g} of fitted){
    mesh.geometry.dispose();
    mesh.geometry=g;
    mesh.name='Ferryman '+slot;
  }
}

// Pivots are expressed in deck coordinates, so casting shadows, gesture
// and the close-up camera see the same pose as the ferry moves.
export function buildFerryman(guide,addGeometry){
  const root=new T.Group();
  root.position.set(guide.x-.5,guide.z*.5,guide.y-.5);
  const body=construction(),head=construction(),jaw=construction(),arm=construction();
  ferryman(body,{head,arm});
  carve(head,jaw);
  hands(body,arm);
  regalia(body);
  function joint(parent,b,name,origin,base=[0,0,0]){
    const pivot=new T.Group(),geometry=new T.Group();
    pivot.name=name;
    pivot.position.fromArray(origin.map((x,i)=>x-base[i]));
    geometry.position.fromArray(origin).negate();
    addGeometry(geometry,b.finish());
    pivot.add(geometry);parent.add(pivot);
    return pivot;
  }
  addGeometry(root,body.finish());
  const neck=[0,1.68,.097],hood=joint(root,head,'Hood',neck);
  const chin=joint(hood,jaw,'Jaw',[0,1.822,.370],neck);
  const palm=joint(root,arm,'Toll hand',[-.462,1.092,.153]);
  const teeth=[];
  let lease;
  function release(){
    lease?.release();
    lease=null;
  }
  async function load(){
    try{
      if(typeof DecompressionStream==='function'){
        lease=acquireCast('monster-ferryman');
        const file=await lease.ready;
        if(!lease)return false;
        if(file){
          fitSkull(file.parts,hood,chin);
          return true;
        }
      }
    }catch(error){
      console.warn('Using the carved Ferryman skull',error);
    }finally{
      release();
    }
    hood.traverse(m=>{
      if(m.name==='Architecture iron')teeth.push(mouthCurve(m,1.774,.056,.418));
    });
    return false;
  }
  const ready=load();
  root.userData.dispose=()=>{
    release();
    root.traverse(m=>m.geometry?.dispose());
  };
  let page=-1,started=0,turn=0,offer=0;
  function update(t,dt,dialogue,dx,dz,reduced,delivery){
    const speaking=dialogue.active&&dialogue.face===285;
    if(speaking&&page!==dialogue.lineId){page=dialogue.lineId;started=t;}
    const line=speaking?dialogue.line||'':'',age=t-started;
    const amount=reduced?0:Math.min(1,Math.max(0,(6-Math.hypot(dx,dz))*.38));
    const pay=/coins|pay my price|hand to you/i.test(line);
    const dismiss=/shaking his head/i.test(line),point=/waves his skeletal|points across/i.test(line);
    const ease=1-exp(-Math.min(dt,.15)*6);
    turn+=((speaking?.073:Math.atan2(dx,Math.max(.2,dz))*.29)*amount-turn)*ease;
    offer+=(amount*(pay?1:point?.93:speaking?.62:.17)-offer)*ease;
    const shake=delivery?.shake,sigh=delivery?.sigh||0,smile=delivery?.smile||0;
    for(const curve of teeth)curve(smile*amount);
    hood.rotation.y=turn+(shake!=null?.24*shake:dismiss?.17*sin(age*8)*exp(-age):0)*amount;
    hood.rotation.x=amount*(.036+.022*sin(t*1.5)+.083*offer+.25*(delivery?.pitch||0)+.084*sigh);
    hood.rotation.z=amount*(.105*smile+.16*(delivery?.tilt||0));
    palm.rotation.x=.21-.64*offer;
    palm.rotation.y=point?-.43*offer:.065*offer;
    const voice=delivery?.speech??(age<Math.min(4,line.length*.054)&&/["“]/.test(line));
    const opening=delivery?.jaw??delivery?.mouth;
    const speech=opening==null?voice*(.049+.027*sin(age*22)+.021*sin(age*37)):.24*opening;
    chin.rotation.x=amount*(speech+.064*sigh+.042*Math.max(0,smile));
  }
  return {root,update,ready};
}
