import * as T from 'three';
import {cloth} from './people-cloth.js';
import {tailor} from './avatar-outfit.js';

// Gilberto has the dressing seen in his portrait and described when
// the player first speaks to him. Follow the slope of the temples so
// the lower wrap clears his brows and the upper one sits over the hair.
function bandage(linen){
  const {sin,cos,hypot}=Math;
  const rows=[
    [.386,.39,.48,.35],[.388,.515,.632,.59],[.395,.531,.648,1.11],
    [.431,.54,.645,.92],[.467,.54,.639,.84],[.476,.538,.627,.47],
    [.48,.549,.649,1.09],[.518,.55,.642,.94],[.548,.55,.637,.85],
    [.557,.54,.631,.6],[.56,.551,.64,1.08],[.594,.548,.635,.96],
    [.623,.543,.63,.81],[.633,.54,.627,1.08],[.639,.513,.59,.68],
    [.637,.418,.494,.37]
  ];
  const wrap=cloth(rows.map(row=>[...row,0,0xf5ead3]),(a,[h,w,d,light])=>{
    const u=sin(a),v=cos(a);
    const ripple=.003*cos(a*13+h*48)+.003*sin(21*a-h*8);
    const drop=.058*(1-v)+(.049-.41*(h-.4))*u+.007*sin(5*a+h*17);
    return [u*(w+ripple),h-drop,v*(d+ripple)-.05,light];
  });
  const {position:p,color:c}=wrap.attributes,stain=new T.Color(0x751e13);
  const tint=new T.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    if(x<0||p.getZ(i)<.14)continue;
    const d=hypot((x-.368)*.61,y-.53+.117*(x-.368));
    const edge=d+.012*sin(81*x+57*y)+.009*cos(76*y-49*x);
    const weight=1-T.MathUtils.smoothstep(edge,.032,.097);
    tint.fromBufferAttribute(c,i).lerp(stain,weight*.96);
    c.setXYZ(i,tint.r,tint.g,tint.b);
  }
  const item=new T.Mesh(wrap,linen);
  item.name='Gilberto · linen dressing';
  return item;
}

// Discard the unused body vertices as well as their triangles so the
// bounds of the cap stay local to the head. Only cut the donor once.
let helmet;
function steelCap(source,cut){
  if(!helmet){
    helmet=cut(source.geometry,(x,y,z)=>Math.abs(x)<.18&&
      (y>.678||y>.655&&Math.hypot(x,z)>.104)).toNonIndexed();
    const p=helmet.attributes.position;
    for(let i=0;i<p.count;i++)if(p.getY(i)<.659)p.setY(i,.659);
  }
  return new T.Mesh(helmet.clone(),source.material);
}

// Portraits 259 and 258 share the rounded crown and nasal. The gate
// guards wear darker steel than the palace watch. Work in eye coordinates
// so the brow band sits at the same height on all three head shapes.
function nasalHelm(portrait,eye,gate){
  const g=tailor(),steel=0x8597a1,rim=0xc2d2d8,iron=0x4c5b69;
  const plate=gate?iron:steel,edge=gate?steel:rim;
  const {sin,cos,PI}=Math;
  g.rings(plate,0,-.052,[
    [.176,.604,.742],[.322,.593,.727],[.442,.555,.688],[.55,.499,.623],
    [.65,.422,.529],[.73,.33,.416],[.793,.213,.278],[.824,.101,.138],[.833,.001,.001]
  ],1,56);
  g.rings(iron,0,-.052,[
    [.138,.5,.628,.36],[.125,.603,.754,.56],[.132,.623,.766,1.32],
    [.149,.628,.77,1.16],[.23,.619,.755],[.243,.61,.746,1.47],[.244,.577,.72]
  ],1,56);
  for(let i=1;i<16;i++){
    const a=i*PI/8;
    g.stud(edge,.623*sin(a),.185,.765*cos(a)-.052,.014);
  }
  // Fold the strip forward over the nose, tapering to a rolled end.
  g.rings(edge,0,.702,[
    [-.216,.038,.016,.62,0,.027],[-.205,.053,.023,.9,0,.027],
    [-.088,.049,.026,1,0,.002],[.09,.059,.034,1,0,-.013],
    [.146,.093,.031],[.221,.097,.033],[.241,.07,.016]
  ],.54,16);
  g.stud(iron,0,.19,.733,.019);
  // The cheek plates turn back past the ears, over the mail curtain.
  for(const side of [-1,1]){
    const start=side>0?.662:2*PI-1.99;
    g.rings(plate,0,-.05,[
      [-.468,.487,.621,.48],[-.471,.529,.659,1.37],[-.442,.542,.674],
      [-.3,.589,.712],[-.08,.611,.749],[.166,.603,.746]
    ],1,18,false,true,start,start+1.328);
    g.cord(edge,.013,[[side*.37,.153,.54],[side*.374,-.08,.544],
      [side*.36,-.3,.514],[side*.332,-.444,.482],[side*.325,-.465,.468]]);
    g.stud(edge,side*.612,.037,-.01,.031);
    g.stud(edge,side*.48,-.405,.29,.018);
  }
  g.rings(steel,0,-.062,[
    [-1.023,.794,.47],[-1.002,.838,.78],[-.976,.824,1.09],[-.932,.776,.8],
    [-.901,.768,1.08],[-.84,.684,.92],[-.782,.641,.74],[-.763,.648,1.07],
    [-.7,.611,.92],[-.615,.606,.72],[-.534,.593,1],[-.465,.596,1],[.163,.632,.72]
  ].map(([y,r,l])=>[y,r,r,l]),1,64,false,2,.74,2*PI-.74);
  const item=g.attach(portrait,'Watch helmet');
  item.position.y=eye;
  // Gather the links below the chin and keep their size consistent with
  // the rest of the armour as they flare out over the collar.
  const {position:p,uv,polish,normal}=item.geometry.attributes;
  for(let i=0;i<p.count;i++)if(polish.getX(i)===2){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)+.062;
    const close=T.MathUtils.smoothstep(-y,.418,.699);
    const a=Math.atan2(x,z),angle=a-Math.sign(a)*.74*close*(PI-Math.abs(a))/(PI-.74);
    const front=Math.max(0,cos(angle))*close;
    const r=Math.hypot(x,z)+.012*close*cos(10*angle+4*y)-.071*front;
    // Tuck the mail under the plates, leaving room for hair at the nape.
    const back=T.MathUtils.smoothstep(-cos(angle),.24,.72);
    const tuck=T.MathUtils.smoothstep(y,-.535,-.465);
    p.setXYZ(i,r*sin(angle)*(1-(.14-.12*back)*tuck),y-.118*front*front,r*cos(angle)-.062-.066*tuck*back);
    uv.setXY(i,.292*uv.getX(i),.38*uv.getY(i));
  }
  item.geometry.computeVertexNormals();
  for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i))<1e-6)normal.setX(i,0);
  item.geometry.normalizeNormals();
  return item;
}

export function watchHeadwear(portrait,eye,injured,source,cut,linen,id,shape){
  let item;
  if(injured)item=bandage(linen);
  else if(shape===806&&(id===257||id===258))return nasalHelm(portrait,eye,true);
  else if(shape===394&&(id>=262&&id<=266||id===269))return nasalHelm(portrait,eye,false);
  else{
    // Keep the guard's steel cap, including its rolled edge, without
    // the donor's face or spear. Seat the brim relative to each eye line.
    item=steelCap(source,cut);
    item.name='Watch helmet';
    const size=portrait.scale.y;
    item.scale.set(1.108,.97,1.28).divideScalar(size);
    item.position.set(0,eye+(.034-.657*.97)/size,-.042/size);
  }
  item.castShadow=item.receiveShadow=true;
  portrait.add(item);
  return item;
}
