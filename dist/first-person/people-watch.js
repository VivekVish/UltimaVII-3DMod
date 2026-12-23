import * as T from 'three';
import {cloth} from './people-cloth.js';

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

export function watchHeadwear(portrait,eye,injured,source,cut,linen){
  let item;
  if(injured)item=bandage(linen);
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
