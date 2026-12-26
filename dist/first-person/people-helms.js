import {CylinderGeometry,MathUtils} from 'three';
import {tailor} from './avatar-outfit.js';

const {sin,cos,PI}=Math;
const {smoothstep}=MathUtils;
const iron=0x4c5b69,steel=0x8597a1,edge=0xc2d2d8,leather=0x41271b;
const helms={7:'Kettle helm',20:'Hooded helm',76:'Steel skullcap',95:'Mail coif',
  161:'Conical helm',193:'Mail coif',199:'Great helm'};

// The mail flows behind the ears, coming forward again beneath the jaw.
// Keep the linked rows continuous over the nape, open in front for speech.
function coif(g,start,full){
  g.rings(steel,0,-.057,[
    [-.981,.259,.31,.36],[-.918,.367,.393,.73],[-.882,.406,.436,.64],
    [-.86,.427,.473,.98],[-.839,.428,.485,.79],
    [-.782,.448,.539,.8],[-.728,.427,.566,.97],[-.692,.411,.577,.65],
    [-.632,.42,.592,.81],[-.55,.449,.601,1],[-.46,.489,.612,.85],
    [-.3,.53,.647,.98],[-.11,.561,.688,1.07],[.08,.563,.69,.82],[.218,.546,.664,.52]
  ],1,64,false,2,start,2*PI-start);
  if(full){
    g.rings(steel,0,-.057,[
      [.152,.48,.562,.35],[.15,.557,.691,.66],[.18,.566,.692,.9],[.22,.565,.69,1.1],
      [.33,.548,.669],[.45,.52,.625],[.56,.473,.574],[.65,.399,.493],
      [.722,.298,.37],[.767,.195,.25],[.791,.09,.122],[.798,.001,.001]
    ],1,56,false,2);
  }
}

// Denton's closed visor. Bend the plates and the bevels of the breathing
// holes around the same central fold, leaving the sight slit open.
function greatHelm(g){
  g.rings(steel,0,-.045,[[.072,.514,.612,.42],[.077,.599,.751,.78],
    [.089,.604,.763,1.35],[.119,.605,.755],[.25,.597,.742,1.16],
    [.45,.567,.698],[.59,.501,.628],[.715,.384,.485,1.2],
    [.786,.198,.265],[.806,.001,.001]],.83,64);
  g.rings(steel,0,-.045,[[-.791,.391,.49,.48],[-.756,.472,.58,.95],
    [-.68,.522,.635],[-.51,.559,.672],[-.34,.584,.726],
    [-.12,.594,.746],[.177,.58,.722,.84]],.83,48,false,true,.649,2*PI-.649);
  g.rings(iron,0,-.045,[[.098,.605,.754,.65],[.107,.609,.761,1.24],
    [.148,.609,.761],[.161,.603,.751,1.35]],.83,64);
  for(let j=0;j<16;j++){
    const a=(j+.5)*PI/8,pow=v=>Math.sign(v)*Math.abs(v)**.83;
    g.stud(edge,.608*pow(sin(a)),.133,.762*pow(cos(a))-.045,.015);
  }
  function plate(x,y,z=0,light=1){
    const bend=.19*Math.abs(x)+.84*x*x+.111*smoothstep(-y,.48,.783);
    return [x*(1-.186*smoothstep(-y,.51,.782)),y,.787-bend+z,light];
  }
  for(const sign of [-1,1]){
    g.strip(steel,8,14,1,(u,v)=>plate(sign*.377+(u-.5)*.234,-.784+v*.721),false);
    // Turn the sides of the plate inwards, overlapping the cheek pieces.
    g.strip(steel,6,14,.5,(t,v)=>{
      const u=sign>0?t:1-t;
      const [x,y,z]=plate(sign*.494,-.784+v*.721);
      return [x+sign*.043*sin(PI*u),y,z-.164*u,.92];
    },false);
    g.add(iron,new CylinderGeometry(.081,.081,.073,20).rotateZ(PI/2).translate(sign*.588,.026,.115));
    g.add(edge,new CylinderGeometry(.059,.059,.014,20).rotateZ(PI/2).translate(sign*.627,.026,.115));
    g.stud(iron,sign*.636,.026,.115,.026);
    for(const y of [-.142,-.562,-.679])g.stud(edge,...plate(.439*sign,y).slice(0,3),.019);
  }
  for(const [lo,hi] of [[-.784,-.513],[-.253,-.063]])
    g.strip(steel,16,5,1,(u,v)=>plate(.52*u-.26,lo+(hi-lo)*v),false);
  for(const y of [-.063,-.777])
    g.cord(edge,.012,Array.from({length:17},(_,i)=>plate((i-8)*.061,y).slice(0,3)));
  // Recess a dark lining behind the eight bevelled apertures.
  g.strip(0x181716,12,6,1,(u,v)=>plate(.58*u-.29,-.54+.32*v,-.046),false);
  for(const x of [-.195,-.065,.065,.195])for(const y of [-.448,-.318]){
    g.strip(steel,16,4,.5,(u,v)=>{
      const t=u*2*PI,a=sin(t),b=cos(t),outer=.065/Math.max(Math.abs(a),Math.abs(b));
      const [r,z,shade]=[[.028,-.05,.15],[.028,0,.38],[.034,.005,1.56],
        [.04,0,1],[outer,0,1]][Math.round(v*4)];
      return plate(x+r*a,y+r*b,z,shade);
    },false);
  }
}

// Markus wears the steel cap under a brown hood. The red facing follows
// the cut of the hood around each cheek and closes above the forehead.
function hood(g){
  const folds=[
    [-1.04,.694,.71,0],[-.951,.642,.695,0],[-.823,.568,.675,0],
    [-.754,.534,.665,.326],[-.612,.508,.671,.693],
    [-.47,.523,.681,.8],[-.28,.544,.7,.848],[-.08,.59,.754,.84],
    [.14,.616,.79,.81],[.293,.623,.787,.748],[.425,.605,.742,.681],
    [.575,.554,.686,.524],[.696,.457,.595,.254],[.742,.402,.529,0],
    [.794,.294,.358,0],[.837,.169,.207,0],[.854,.001,.001,0]
  ];
  function point(u,[y,w,d,a]){
    const t=a+u*(2*PI-2*a);
    const r=.019*sin(13*t+3*y)+.01*sin(19*t-7*y);
    return [(w+r)*sin(t),y,(d+r)*cos(t)-.079,.86+6*r];
  }
  g.strip(0x634638,64,folds.length-1,5,(u,v)=>point(u,folds[Math.round(v*(folds.length-1))]),false);
  for(const u of [0,1]){
    const border=folds.slice(2,14).map(row=>point(u,row).slice(0,3));
    g.cord(0x2b1916,.05,border);
    g.cord(0xb03928,.034,border.map(([x,y,z])=>[x,y,z+.032]));
    g.cord(0xda9060,.008,border.map(([x,y,z])=>[x+(u?-.022:.022),y,z+.058]));
  }
}

function cap(g,id){
  const wide=id===7,pointed=id===161;
  const w=.568,d=.705;
  const dome=pointed?
    [[.244,.553,.685],[.34,.53,.658],[.485,.48,.602],[.642,.39,.514],
      [.765,.284,.404],[.864,.17,.27],[.959,.034,.056],[.97,.001,.001]]:
    [[.244,.558,.695],[.334,.545,.675],[.435,.512,.635],[.523,.474,.587],
      [.602,.421,.523],[.67,.348,.439],[.726,.267,.339],[.765,.179,.235],
      [.788,.094,.129],[.797,.001,.001]];
  g.rings(edge,0,-.055,dome.map(([y,x,z])=>[y,x,z*(id===20?1-.1*smoothstep(y,.26,.64):1),.79]),1,64);
  // Rolled edge, inner leather lining and the riveted brow band.
  g.rings(leather,0,-.055,[[.117,w-.103,d-.127,.33],[.114,w-.012,d-.014],[.195,w,d]],1,56);
  g.rings(iron,0,-.055,[[.129,w-.051,d-.06,.53],[.13,w+.007,d+.008],
    [.147,w+.009,d+.009,1.38],[.222,w+.002,d+.003],[.253,w-.009,d-.009,1.24],
    [.261,w-.024,d-.028,.48]],1,64);
  g.rings(edge,0,-.055,[[.145,w+.008,d+.008,.45],[.153,w+.012,d+.013,1.1],
    [.162,w+.009,d+.009,.75]],1,64);
  for(let i=0;!wide&&i<16;i++){
    const a=(i+.5)*PI/8;
    g.stud(edge,(w+.006)*sin(a),.199,(d+.006)*cos(a)-.055,.014);
  }
  if(pointed){
    for(const s of [-1,1])g.cord(steel,.016,dome.map(([y,,z])=>[0,y,s*z-.055]));
  }
  if(wide){
    // Sentri's broad brim projects past the padded lining and cheek guards.
    g.rings(steel,0,-.055,[[.228,.523,.634,.35],[.116,.69,.814,.64],
      [.121,.708,.828,1.14],[.135,.71,.83,1.72],[.145,.698,.82,1.1],
      [.237,.586,.712,1.44],[.286,.554,.684,1.29],[.31,.548,.674,.92]],1,64);
    for(const s of [-1,1]){
      const a=s>0?.825:2*PI-1.92;
      g.rings(steel,0,-.033,[[-.567,.397,.526,.49],[-.552,.442,.553,1.42],
        [-.49,.467,.568,1.12],[-.32,.53,.62],[-.18,.57,.666,1.45],
        [.074,.58,.675,.72],[.2,.56,.664,.54]],1,18,false,true,a,a+1.095);
      g.cord(edge,.012,[[s*.426,.154,.417],[s*.419,-.185,.419],
        [s*.389,-.32,.388],[s*.343,-.49,.352],[s*.324,-.552,.342]]);
      g.stud(edge,s*.565,-.08,.081,.038);
      g.stud(edge,s*.464,-.18,.342,.019);
    }
  }
}

export function portraitHelm(style,portrait,eye,id,obj,extra){
  if(style.type!=='warrior'||!helms[id]||obj.shape!==(id===193||id===199?464:462))return;
  const g=tailor(),start=id===161||id===193?.784:.89,mail=id===95||id===193;
  if(id===20)hood(g);
  else coif(g,start,mail);
  if(id===199)greatHelm(g);
  else if(!mail)cap(g,id);
  // Press the high locks beneath the crown, leaving the brow and face
  // unmoved. Each fitted portrait owns its copy of the scan.
  const scalp=portrait.geometry.attributes.position;
  for(let i=0;i<scalp.count;i++){
    const x=scalp.getX(i),y=scalp.getY(i),z=scalp.getZ(i);
    const tuck=Math.max(smoothstep(y-eye,.146,.57),.72*smoothstep(-z,0,.36)*smoothstep(y-eye,-.19,.2));
    if(tuck)scalp.setXYZ(i,x*(1-.18*tuck),y-.126*tuck,z*(1-.23*tuck));
  }
  const helm=g.attach(portrait,helms[id]);
  const {position:p,polish,uv,normal}=helm.geometry.attributes;
  // Keep clearance over the eyes while the edge dips behind the ears.
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),z=p.getZ(i),x=p.getX(i);
    const slope=smoothstep(y,-.61,.12)*(1-smoothstep(y,.2,.7));
    p.setY(i,eye+y-slope*(id===7?.34:.219)*smoothstep(.64-z,0,1.1));
    if(polish.getX(i)!==2)continue;
    // Close the two open edges of the coif below the chin. The links
    // gather into shallow folds as the hem comes to rest on the collar.
    const close=smoothstep(-y,.518,.729);
    if(close){
      const a=Math.atan2(x,z+.057);
      const angle=a-Math.sign(a)*close*start*(PI-Math.abs(a))/(PI-start);
      const r=Math.hypot(x,z+.057)+.014*close*sin(6*angle+y*14);
      const drop=close*(.066*cos(angle)+.016*cos(5*angle));
      p.setXYZ(i,r*sin(angle),eye+y-drop,r*cos(angle)-.057);
    }
    uv.setXY(i,.53*uv.getX(i),.64*uv.getY(i));
  }
  helm.geometry.computeVertexNormals();
  // The rings carry two UVs at their centre seam.
  for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i))<1e-6)normal.setX(i,0);
  helm.geometry.normalizeNormals();
  extra.push(helm);
}
