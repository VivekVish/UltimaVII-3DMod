import * as T from 'three';
import {tailor} from './avatar-outfit.js';

const {PI,sin,cos,abs}=Math;
const gold=0xe5bd72,brass=0xd4a65e,silver=0xc2d2d8,pearl=0xfff3db,
  ruby=0xbc2033,lapis=0x214cbb,ice=0x88cfff,bronze=0x926b44;

// Shape, earring, neckwear, optional piercing side. Check actor and shape. In
// particular, other sailors wearing the same shirt do not inherit a hoop.
const ornaments={
  22:[452,null,'moonstone'],       // Caroline
  42:[456,null,'amber'],           // Cynthia
  49:[462,'hoop'],                 // Denby
  53:[454,'stud',null,1],          // Gaye
  58:[455,'hoop'],                 // Gordon
  64:[464,null,'ruby'],            // Geoffrey
  79:[454,'garnets','velvet'],     // Zinaida
  83:[459,'pair','fortune'],       // Margareta
  93:[455,null,'tooth'],           // William
  112:[265,'stud','steel'],        // D'Rel
  118:[454,null,'pearls'],         // Carlyn
  122:[452,'drop',null,1],         // Ophelia
  134:[451,'stud'],                // Robin
  135:[458,'blue stud',null,1],    // Battles
  138:[458,'small pair'],          // Gorn
  152:[448,null,'seed pearls'],    // Zelda
  162:[445,null,'crimson'],        // Elad
  194:[454,'pair'],                // Jehanne
  195:[451,null,'links'],          // John Paul
  206:[455,null,'cobalt'],         // Eldroth
  222:[451,null,'sapphire'],       // Glenno
  223:[459,'hoop','crystal'],      // Martine
  224:[457,'stud','crystal',1],    // Roberto
  226:[458,'hoop'],                // Blacktooth
  227:[458,'silver pair'],         // Mole
  228:[458,'hoop'],                // Lucky
  229:[455,'silver stud','silk',1], // Budo
  230:[458,'hoop'],                // Gordy
  231:[454,'pair','filigree'],     // Mandy
  232:[458,'silver drop','crystal',1], // Smithy
  234:[469,'drop'],                // Meryl
  242:[318,null,'leather'],        // Taylor
  273:[506,'small pair'],          // Hook's double
  291:[506,'small pair']           // Hook
};

// Piercing positions in the native scans. For hair that covers a lobe
// place the stud just under the lock and bring the hoop out in front.
const lobes={
  straight:[.403,.062,.012],bob:[.424,.018,.212],
  pinned:[.411,.023,.304],parted:[.41,.036,.208],
  silver:[.373,-.071,.095],stubble:[.429,-.087,-.012],
  boxed:[.429,-.012,-.019],villager:[.419,-.064,.003],
  swept:[.449,-.099,-.016],beard:[.478,-.045,-.043],
  cropped:[.443,-.099,.009],bristle:[.48,-.048,-.016]
};

function oval(g,c,x,y,z,w,h=w,d=w,tilt=0){
  g.add(c,new T.SphereGeometry(1,10,7).scale(w,h,d).rotateX(tilt).translate(x,y,z),true);
}

function earrings(style,portrait,kind,side=-1){
  const lobe=lobes[style.face];
  if(!lobe)return;
  const [x,y,z]=lobe,g=tailor();
  const paired=kind.endsWith('pair')||kind==='garnets';
  const metal=kind.startsWith('silver')?silver:gold;
  const drop=kind.endsWith('drop');
  for(const k of paired?[-1,1]:[side]){
    // Retain the individual jaw fit without lifting the weight of a
    // hanging ring when the mouth opens.
    const u=k*x*T.MathUtils.lerp(1,style.jaw??1,T.MathUtils.smoothstep(.1-y,0,.58));
    const stud=kind.endsWith('stud');
    oval(g,metal,u,y,z,stud?.031:.022);
    if(kind==='blue stud')oval(g,lapis,u+.011*k,y,z+.016,.025);
    if(stud)continue;
    if(kind==='garnets'||drop){
      const end=z+(style.face==='pinned'?.014:.056);
      g.cord(metal,.009,[[u,y,z],[u,y-.034,end-.012],[u,y-.068,end]]);
      oval(g,metal,u,y-.074,end,.023,.016,.022);
      oval(g,drop?metal:ruby,u,y-.1,end+.013,.028,.046,.028);
    }else{
      const r=kind==='small pair'?.049:paired?.073:.077;
      const loop=new T.TorusGeometry(r,.011,7,30);
      loop.scale(.81,1,1).rotateY(k*.42).rotateZ(k*.32);
      g.add(metal,loop.translate(u+k*r*.31,y-r*.95,z+.008),true);
      if(paired)oval(g,metal,u+k*r*.62,y-r*1.91,z+.01,.014);
    }
  }
  return g.attach(portrait,paired?'Paired earrings':kind==='hoop'?'Gold hoop':
    drop?(metal===gold?'Gold drop':'Silver drop'):'Ear stud');
}

// Sample the actual shoulder cloth along its UV rows, so a chain lies
// over the pleats even when the garment has a different collar or drop.
// The cloth vertices are in the trunk's bind coordinates.
function drape(cloth){
  const {position:p,uv}=cloth.geometry.attributes;
  let stride=1;
  while(stride<p.count&&uv.getY(stride)===0)stride++;
  const column=(a,row)=>{
    const u=(a/(2*PI)+.5)*(stride-1),i=Math.min(stride-2,Math.floor(u)),k=row+i;
    const v=new T.Vector3().fromBufferAttribute(p,k);
    return v.lerp(new T.Vector3().fromBufferAttribute(p,k+1),u-i);
  };
  return (a,t,lift=.006)=>{
    let j=stride;
    while(uv.getY(j)<t)j+=stride;
    const b=uv.getY(j-stride);
    const v=column(a,j-stride).lerp(column(a,j),(t-b)/(uv.getY(j)-b));
    return [v.x+lift*sin(a),v.y+lift*.46,v.z+lift*cos(a)];
  };
}

function setting(g,p,r,stone,metal=gold,tilt=0){
  const [x,y,z]=p;
  const layer=d=>[x,y-r*d*sin(tilt),z+r*d*cos(tilt)];
  oval(g,bronze,x,y,z,r,r*1.2,r*.38,tilt);
  g.add(metal,new T.TorusGeometry(r*.86,r*.15,6,18).scale(1,1.2,1).rotateX(tilt).translate(...layer(.23)));
  oval(g,stone,...layer(.35),r*.7,r*.86,r*.41,tilt);
}

// Budo's silk turns back over itself twice. The wider outer fold comes
// to a point at the breast, with both ends gathered under the blue pin.
function neckerchief(g,at){
  for(let j=0;j<3;j++){
    g.strip([0x991733,0xc51f3e,0xb11635][j],80,12,4,(u,v)=>{
      const a=2*PI*(u-.5),front=Math.max(0,cos(a));
      const cross=sin(2*a)*front*front;
      const hem=.342+.352*front**6+.042*sin(3*a);
      const low=[hem,.289+.226*front**2-.096*cross,.204+.112*front**2+.064*cross][j];
      const high=[.181,.126,.063][j];
      const fold=sin(PI*v)**.69;
      const t=low+(high-low)*v;
      const lift=(.006+.007*j+.009*fold)*(.74+.26*front)
        +.002*sin(8*a+v*3)-.008*(1-v)**8;
      const p=at(a,t,lift);
      p[1]+=.01*v;
      const glint=.33*Math.exp(-49*(v-.29)**2);
      return [...p,.59+.43*fold+glint+.06*cos(6*a-4*v)];
    },false);
  }
  setting(g,at(0,.398,.023),.017,0x9ccfff,silver,-.83);
}

// Margareta has a separate embroidered shawl instead of a fitted mantle.
function fortune(g){
  const path=[];
  for(let i=0;i<56;i++){
    const a=i*PI/28;
    // Thread the rear arc under the folds of the moving veil.
    const back=T.MathUtils.smoothstep(-cos(a),0,.7),tuck=1-.44*back;
    const p=[.184*sin(a)*tuck,.579-.04*cos(a+.34)-.085*back,.15*cos(a)*tuck];
    path.push(p);
    if(back<.5)oval(g,[0x159b79,lapis,ruby,gold][i%4],...p,.009);
  }
  g.cord(gold,.0028,path,true);
  setting(g,[0,.524,.158],.016,0x24c7a2);
}

function necklace(g,kind,at,laced){
  const band=kind==='crimson'||kind==='velvet'||kind==='steel'||kind==='leather'||kind==='cobalt';
  const court=kind==='sapphire'||kind==='links';
  const pearls=kind==='pearls'||kind==='seed pearls';
  const metal=kind==='steel'||kind==='crystal'||kind==='tooth'||pearls?silver:gold;
  const deep=kind==='seed pearls'||kind==='moonstone'||kind==='filigree';
  const center=band||laced?.205:kind==='tooth'?.253:deep?.457:court?.399:.361;
  const depth=a=>center-(center-.18)*Math.min(1,abs(a)/1.65)**1.35;
  const curve=(offset,lift=.006)=>Array.from({length:64},(_,i)=>{
    const a=(i-32)*PI/32;
    return at(a,depth(a)+offset,lift);
  });
  if(band){
    const color={velvet:0x241422,steel:0x657588,leather:0x321f17,crimson:0x991431,cobalt:0x162bb2}[kind];
    g.strip(color,80,3,3,(u,v)=>{
      const a=(u-.5)*2*PI;
      return at(a,depth(a)+(.5-v)*.11,.004);
    },false);
    const edge=kind==='velvet'?0x48323b:kind==='leather'?bronze:metal;
    for(const t of [-.055,.055])g.cord(edge,.0023,curve(t),true);
    if(kind==='crimson'||kind==='cobalt'){
      for(let i=-9;i<=9;i++)oval(g,kind==='crimson'?gold:ice,...at(i*.158,depth(i*.158),.007),.0048);
    }else setting(g,at(0,center,.008),.009,kind==='velvet'?ruby:metal,metal);
    return;
  }
  const gauge=court?.0048:kind==='amber'?.0055:.0026;
  g.cord(metal,gauge,curve(0),true);
  if(kind==='crystal')for(let i=-5;i<=5;i++){
    const a=i*.248;
    oval(g,silver,...at(a,depth(a),.008),.0046);
  }
  if(pearls||court||kind==='filigree'){
    const count=pearls?16:court?9:12;
    const size=kind==='pearls'?.009:pearls?.0055:court?.01:.005;
    for(let i=-count;i<=count;i++){
      const a=1.52*i/count;
      const p=at(a,depth(a),.009);
      if(kind==='links'){
        g.add(gold,new T.TorusGeometry(.011,.0036,6,14).scale(1.33,1,1)
          .rotateX(i%2?.75:-.38).rotateY(a).translate(...p));
      }else{
        const color=pearls?pearl:kind==='sapphire'&&i%2?lapis:gold;
        oval(g,color,...p,size);
      }
    }
  }
  if(kind==='sapphire'||kind==='filigree')g.cord(brass,.0032,curve(.077,.008),true);
  if(pearls||kind==='links')return;
  const stones={amber:0xff903c,tooth:pearl,sapphire:ice,filigree:gold,moonstone:pearl,crystal:0xaaaaff};
  const r=kind==='sapphire'?.026:kind==='tooth'?.012:.017;
  const p=at(0,center,.009),q=at(0,center+.117,.015);
  g.cord(metal,.0036,[p,[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2+.002],q]);
  setting(g,q,r,stones[kind],metal);
  if(kind==='sapphire'){
    for(let i=0;i<10;i++){
      const a=i*PI/5;
      oval(g,pearl,q[0]+r*sin(a),q[1]+r*1.22*cos(a),q[2]+.009,.0047);
    }
  }
}

export function portraitJewelry(style,portrait,trunk,id,obj,extra){
  const entry=ornaments[id];
  if(!entry||obj.shape!==entry[0])return;
  const [,ear,neck,side]=entry;
  if(ear){
    const item=earrings(style,portrait,ear,side);
    if(item)extra.push(item);
  }
  if(!neck)return;
  const g=tailor();
  if(neck==='fortune')fortune(g);
  else{
    const cloth=trunk.getObjectByName('Shoulder cloth');
    if(!cloth)return;
    const at=drape(cloth);
    if(neck==='ruby'){
      // The original bronze setting and its four studs stay in place.
      const [x,y,z]=at(0,.696,.012);
      oval(g,ruby,x,y+.0015,z+.011,.011,.011,.007);
      extra.push(g.attach(trunk,'Ruby brooch inset'));
      return;
    }
    if(neck==='silk')neckerchief(g,at);
    else necklace(g,neck,at,neck==='crystal'&&style.type==='town');
    // Replace the standard centre brooch, preserving shirt laces.
    if(neck==='silk'||!['trade','town','sage'].includes(style.type)){
      const clasp=trunk.getObjectByName('Fastening');
      if(clasp)clasp.visible=false;
    }
  }
  extra.push(g.attach(trunk,neck==='silk'?'Silk neckerchief':'Necklace – '+neck));
}
