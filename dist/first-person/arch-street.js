// Use roof coverage on either side to distinguish the street from rooms,
// long halls and dungeon interiors. Model only raised or wall-mounted detail.
import {ivy} from './arch-details.js';

const colours=[0x803d33,0x324c57,0x4d5336,0x916733,0x594564];
const oak=0x694332,iron=0x433932,cream=0xd8b787;
function canopy(b,width,side,colour) {
  const depth=1.38,reach=.87,delta=width/13;
  for(let i=-6;i<=6;i++){
    const x=i*delta,pigment=i%2?cream:colour;
    b.block('plaster',pigment,x,2.49,side*reach,delta+.001,.036,depth,0,side*.261);
    const hem=2.25-.012*Math.cos(x*5);
    b.block('plaster',pigment,x,hem,1.525*side,delta,.158,.027);
    if(b.near)b.block('plaster',0xcda258,x,hem-.05,1.542*side,delta,.016,.012);
  }
  for(const end of [-1,1]){
    const x=end*(width/2-.063);
    b.block('wood',oak,x,2.446,side*reach,.093,.092,depth+.055,0,side*.261);
    b.block('forged',iron,x,2.15,side*.765,.048,.052,1.012,0,-side*.32);
    b.block('wood',oak,x,2.202,side*.234,.123,.72,.252);
    if(b.near)b.ring('forged',iron,x,2.185,side*.583,.32,.32,.245,0,0,Math.PI/2);
  }
  b.block('wood',oak,0,2.334,side*1.47,width+.133,.071,.085);
}
function herbs(b,side,seed){
  const x=.57*Math.sin(seed),z=.68*side;
  b.box('boards',0x996142,x,-.14,z,2.22,.333,.438);
  b.block('iron',0x30271c,x,.033,z,2.149,.035,.392);
  for(const end of [-1,1]){
    b.block('forged',iron,x+end*.849,-.151,z,.076,.359,.47);
    b.block('wood',oak,x+end*.849,-.41,side*.572,.115,.135,.451,0,-side*.664);
  }
  if(!b.near)return;
  const pigment=[0x9b3938,0xe7ac4f,0xbfa2d6,0xe7ddbd][seed%4];
  for(let i=0;i<24;i++){
    const px=x+.93*Math.cos(i*1.67),pz=z+.123*Math.sin(i*2.79);
    const y=.147+.087*Math.sin(seed+i*6.76);
    b.foliage('iron',i%2?0x495b24:0x74782d,px,y*.62,pz,.178,y*2,.192,Math.sin(i),-.37);
    if(i%3===0)continue;
    b.foliage('polished',pigment,px,y*1.66,pz,.104,.088,.122,i*.67,.48);
  }
}

export function street(b,o,cover,entry,lantern,lights){
  const vertical=o.d>o.w,w=vertical?o.d:o.w;
  if(w<3||o.z>2||o.z+o.h<5||entry&&o.z!==0)return;
  const key=(o.y-Math.floor((o.d-1)/2))*4096+o.x-Math.floor((o.w-1)/2);
  const across=vertical?-2:8192;
  if(cover.has(key+across)===cover.has(key-across))return;
  const side=cover.has(key+across)?-1:1;
  const seed=(Math.imul(o.x,34703)^Math.imul(o.y,48311))>>>0;
  const dry=o.x>1930&&o.x<2410&&o.y<1350;
  const trading=(o.x>705&&o.x<1125&&o.y>1225&&o.y<1570)||dry;
  const colour=colours[seed%colours.length];
  if(!entry){
    if(o.z===2&&!dry&&seed%4!==0)herbs(b,side,seed);
    if(dry||trading&&seed%3===0)canopy(b,w+.13,side,colour);
    return;
  }
  const x=(w*.5+.24)*(o.hingeSide||(seed%2?1:-1));
  if(trading||seed%3===0)canopy(b,w+.013,side,colour);
  if(b.near&&!dry&&seed%3!==0)ivy(b,o.hingeSide?x+.44*o.hingeSide:-x,2.46,.524*side,2.05,seed);
  b.box('wood',oak,x,1.92,side*.456,.18,.75,.236);
  b.block('forged',iron,x,2.24,side*.764,.075,.086,.696);
  b.block('forged',iron,x,2.129,side*.723,.048,.048,.478,0,-side*.57);
  lantern(b,x,1.826,side*1.033);
  lights.push(b.point(x,1.826,side*1.088));
}
