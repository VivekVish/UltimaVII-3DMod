import {castleMage} from './fire-isle.js';
import {childClothes} from './people-child-clothes.js';
import {describedAppearance} from './people-descriptions.js';

// Select outfits by Black Gate shape, then tailor them to the NPC. This
// never keys an identity to a transient map handle, time or daily schedule.
const cut={
  154:'sage',227:'sage',228:'town',229:'woman',247:'warrior',259:'warrior',
  265:'town',304:'smith',318:'sage',319:'town',382:'woman',401:'sailor',
  403:'monk',445:'sage',446:'lady',447:'town',448:'lady',449:'penitent',450:'penitent',
  451:'noble',452:'woman',454:'woman',455:'trade',456:'lady',457:'town',458:'sailor',
  459:'woman',460:'ranger',461:'scout',462:'warrior',463:'scout',464:'warrior',
  465:'bard',466:'king',467:'jester',468:'town',469:'lady',471:'child',472:'child',
  482:'monk',485:'ranger',487:'ranger',488:'warrior',489:'child',490:'lady',
  506:'sailor',617:'sage',721:'town',864:'child',881:'lady',882:'sage',884:'monk',929:'lady',
  957:'publican',965:'child',989:'scout'
};
const cast={
  1:['bard','elder'],3:['ranger',null,0],4:['warrior',null,1],
  5:['lady','waves',4,0],7:['warrior','curls',7],8:['woman','waves',0,1],
  9:['woman','waves',3,2],10:['ranger',null,2],11:['peasant','villager'],12:['mayor','beard'],
  15:['woman','pinned',6],16:['sage','villager',1],17:['sage','young',2,1],18:['trade','beard',5],
  23:['king'],24:['sage','elder',5],25:['jester','villager',2,1],26:['monk',null,1],
  30:['lady','coils',1],34:['woman','waves',6,4],46:['noble','beard',0],48:['woman','pinned',3],
  57:['trade','beard',5],61:['farmer'],67:['woman','waves',7,4],69:['penitent','villager',5],
  75:['woman','waves',1,1],77:['noble','villager',2],83:['woman','pinned',6,3],87:['smith'],89:['ranger',null,5],
  92:['publican'],102:['sage','elder',1],126:['scout','coils',1],
  128:['scout','waves',3,4],153:['lady','waves',6,0],155:['farmer'],177:['woman','waves',1,1],
  222:['noble','curls',5],225:['guard',null,1],231:['woman','pinned',4],
  236:['woman','coils',3,4],240:['town','beard',2],246:['sage','elder',7],275:['lady','waves',6,2],300:['lady','waves',6,2]
};
const choices={
  town:['villager','beard','young','cropped','villager','curls'],
  sage:['elder','beard','villager','cropped'],sailor:['beard','cropped','villager'],
  lady:['pinned','waves','coils','waves'],woman:['waves','pinned','waves','coils'],
  scout:['pinned','waves','coils'],noble:['beard','villager','cropped','curls'],
  trade:['beard','villager','cropped','young','curls'],penitent:['elder','villager'],
  warrior:[null,'cropped','villager','beard',null],jester:['villager']
};
const dyes=[0x375b75,0x792c28,0x486139,0x765368,0x2a6260,0x564334,0x5b456b,0x9d713e];
const hair=[0xdeb678,0xa55230,0x583121,0x302520,0xbab1a0];
const skin=[0xfff5e8,0xf8e5d8,0xd6b29a,0xf1ceba,0xe3b898,0xffecde];
// The two Paws boys share a sprite. Choose the portrait, cut and
// complexion by permanent identity. Fitting the nursery portraits to the
// smaller bodies keeps their eyes at the original conversation height.
const children={
  2:  {face:'young',  cut:'sweep', hair:0xdeb678,skin:0xf4d5bb,iris:0x496178,freckles:.87,width:1.01,jaw:.98}, // Spark
  54: {face:'young',  cut:'locks', hair:0xc59a62,skin:0xf3cfb7,iris:0x68512a,freckles:.24,width:.94,jaw:.94},  // Coop
  171:{face:'young',  cut:'tousled',hair:0x994421,skin:0xffeee1,iris:0x536638,freckles:1.38,width:1.05,jaw:1.02}, // Garritt
  178:{face:'cropped',cut:'short', hair:0x38221c,skin:0xe8c2a2,iris:0x462813,freckles:.13,width:.985,jaw:.96}, // Tobias
  213:{face:'waves',  cut:'long',  hair:0xc18b4b,skin:0xffecdb,iris:0x375e66,freckles:.51,width:1,jaw:1.01} // Catherine
};
const nursery={
  31:{face:'pinned', cut:'bob',hair:0xe6bc84,skin:0xffede1,iris:0x4e6774,freckles:.08,width:1.06,jaw:1.01},
  32:{face:'young',  cut:'fringe',hair:0xeacf94,skin:0xffe3c9,iris:0x395770,freckles:.28,width:1.07,jaw:.95},
  33:{face:'cropped',cut:'crop',hair:0x805437,skin:0xffe5c8,iris:0x664329,freckles:0,width:1.09,jaw:1}
};
// The head baked into the archer tunic has empty sockets. Fit a speaking
// portrait to each named wearer, only in their original shape.
const archers={
  10: {face:'villager',hair:0x422c21,accent:0x465a32,hood:true},
  89: {face:'beard',hair:0x492819,accent:0x493b33,hood:true},
  103:{face:'cropped',hair:0x34211b,accent:0x71332a},
  104:{face:'villager',hair:0xc05028,accent:0x3c5133},
  127:{face:'young',hair:0x553b2d,accent:0x3d4941},
  244:{face:'beard',hair:0x2d211a,accent:0x4a3930}
};
export function outfitFor(o) {
  if([394,720,806,946].includes(o.shape))return 'guard';
  if(o.npc===12&&o.shape===451)return 'mayor';
  if(o.npc===11&&o.shape===319)return 'peasant';
  return cut[o.shape];
}
export function wardrobe(type,id,obj){
  const described=type===outfitFor({...obj,npc:id})?describedAppearance(id,obj.shape):undefined;
  if(type==='child'){
    const small=obj.shape===864;
    const key=id>0?id:obj.shape||471;
    const portraits=small?nursery:children;
    const identity=portraits[id]?id:small?(obj.female?31:32):obj.female?213:[54,171,178][key%3];
    const variant=(key*971+23)%137*17;
    return {type,...portraits[identity],...childClothes[identity],small,variant,
      stature:small?.35:id===2?.779:.713,...described};
  }
  // The Den has a single acting branch leader and a single gaming-room
  // guard. Other actors (and transformations) share both shapes.
  if(type==='sage'&&id===251&&obj.shape===318)return {
    type,face:'beard',danag:true,variant:251,dye:0x302721,accent:0x302930,
    skin:0xba8770,hair:0x201916,jaw:1.026,stature:1.006,width:1.038
  };
  if(type==='guard'&&id===225&&obj.shape===720)return {
    type,face:'cropped',sintag:true,variant:225,dye:0x732336,accent:0x3f4b37,
    skin:0xd9a27c,hair:0x1c1817,jaw:1.132,stature:.978,width:1.049
  };
  if(type==='jester'&&id===25&&obj.shape===467)return {
    type,face:'villager',chuckles:true,variant:25,dye:0x257031,accent:0x987423,
    skin:0xffead4,hair:0x8e4422,jaw:1.06,stature:.977,width:.89
  };
  // In his original shape Alagner wears the hood shown in face 246.
  if(type==='sage'&&id===246&&obj.shape===318)return {
    type,face:'villager',alagner:true,dye:0x35464a,accent:0x693127,
    skin:0xffecdc,hair:0xb3a99d,jaw:1.04,stature:1.024,width:1.027,...described
  };
  // 06a3 gives the castle mage a temporary actor number. He can leave
  // the study for the forge and the eastern chamber during the story.
  if(type==='sage'&&id===-1&&castleMage(obj))return {
    type,face:'elder',erethian:true,variant:34,dye:0x69442f,accent:0xa52128,
    skin:0xfff3ec,hair:0xe8e2dc,jaw:1.035,stature:.986,width:1.018
  };
  const named=cast[id],seed=Math.abs((id>0?id:obj.id||obj.shape||1)*971+23);
  // Use the sprite shape during transformations, even for a named actor.
  if(named&&(named[0]===type||type==='town'&&['noble','farmer','penitent'].includes(named[0])))type=named[0];
  const specific=named?.[0]===type?named:null;
  const variant=(seed%137)*17;
  const face=({peasant:'villager',bard:'elder',mayor:'beard'})[type]||
    (specific?specific[1]:choices[type]?.[variant%choices[type].length]);
  const shade=specific?.[2]??(variant%8);
  const fixed=['peasant','mayor','bard','king'].includes(type);
  const hat=type==='peasant'||type==='town'&&face!=='elder'&&seed%3===1;
  // These multipliers apply over the existing hand texture. The portrait
  // already carries its own skin tone in the face map.
  const color=face==='coils'?0xb08e80:face==='curls'?0x916a60:fixed?0xffffff:skin[(seed%53)%skin.length];
  const veil=id===236&&!!specific;
  // Match the original mage's violet collar and brown hair without
  // changing the portrait selected for her, or dressing a transformed NPC.
  const mage=type==='lady'&&id===150&&obj.shape===446;
  const sultan=type==='noble'&&id===191&&obj.shape===451;
  const archer=type==='ranger'&&obj.shape===(id===103?485:460)&&archers[id];
  // The guard's original steel brim and featureless brow are welded
  // together. Give the watch a separate, animated head under the helm.
  const bandaged=type==='guard'&&id===13&&obj.shape===720;
  return {type,face,hat,veil,seer:id===83&&!!specific,variant,dye:dyes[shade],accent:veil?0x812871:dyes[(shade+3)%8],skin:color,
    hair:hair[specific?.[3]??(seed%hair.length)],fixed,
    ...type==='king'&&id===23&&obj.shape===466&&{british:true,face:'beard',hat:true},
    ...type==='guard'&&{watch:true,bandaged,hair:0x39261d,
      face:bandaged?'beard':id===14?'villager':['villager','cropped','beard'][seed%3]},
    ...mage&&{penumbra:true,dye:0x4b215f,accent:0x712069,hair:0x402216},
    ...sultan&&{sultan:true,dye:0x26488b,accent:0x4f692d},
    ...archer,
    ...type==='ranger'&&id===3&&(obj.shape===487||obj.shape==null)&&{
      face:'villager',shamino:true,hood:true,accent:0x3b5138,skin:0xf4c7a3,hair:0xb77d40},
    stature:fixed?1:.989+.048*Math.sin(seed*1.7),
    width:fixed?1:1+.07*Math.sin(seed*.97),
    jaw:fixed?1:.99+.089*Math.cos(seed*3.37),
    ...type==='smith'&&id===87&&(obj.shape===304||obj.shape==null)&&{
      face:'villager',zorn:true,skin:0xe9be9f,hair:0x33221c,jaw:1.17},
    ...described};
}
