// The other parchment in the study is a diary. Match what Erethian
// checks in 009A, including when the player moves the document.
export const infinityScroll=o=>o?.shape===797&&o.frame===1&&o.quality===50;
// Script 087D uses a temporary view of the Avatar on the actual tile
// of the last placement. Do not turn that figure into a second statue.
export const ritualStandIn=o=>o.shape===854&&!o.actor&&o.frame>=18&&o.frame<=21&&
  o.z>=0&&o.z<=5&&o.x>=2202&&o.x<=2229&&o.y>=1503&&o.y<=1524;
export const optics=[
  {name:'Britannian Lens',x:887,y:1313,frame:0},
  {name:'Gargoyle Lens',x:903,y:1313,frame:1}
];
export function museumLens(o){
  const lens=o?.shape===726&&optics[o.frame];
  if(lens&&o.z===0&&o.x===lens.x&&o.y===lens.y)return lens;
}
export const scrollStop={name:'Scroll of Infinity',x:2165,y:1512,z:0};
export function exhibitFocus(dest,objects){
  if(!dest)return;
  if(dest.name==='Dark Core'&&dest.x===2216&&dest.y===1518&&objects.some(darkCore))
    return {x:2215.5,y:1513.5,height:1.44};
  if(dest.name===scrollStop.name&&dest.x===scrollStop.x&&dest.y===scrollStop.y&&
    objects.some(o=>infinityScroll(o)&&o.x===2166&&o.y===1510&&o.z===0))
    return {x:2165.5,y:1509.5,height:.085};
  const lens=optics.find(l=>dest.name===l.name&&dest.x===l.x&&dest.y===l.y);
  if(lens&&objects.some(o=>museumLens(o)===lens))return {...lens,height:1.115};
}

// 06F8 accepts either lens in either beam. The northwest socket must
// remain open for the fourth piece created by the original script.
export const wedges=[
  {name:'Talisman of Truth',frame:8,x:2215,y:1514,z:4},
  {name:'Talisman of Courage',frame:9,x:2216,y:1513,z:4},
  {name:'Talisman of Love',frame:10,x:2216,y:1514,z:4}
];
const beams=[
  {side:'west',x:2212,y:1514,z:0,torch:2208},
  {side:'east',x:2219,y:1514,z:0,torch:2221}
];
const on=(o,p)=>o.x===p.x&&o.y===p.y&&o.z===p.z;
export const darkCore=o=>o?.shape===990&&o.x===2216&&o.y===1514&&o.z===2;
export const installedWedges=objects=>wedges.filter(p=>objects.some(o=>o.shape===955&&o.frame===p.frame&&on(o,p)));
export function chamber(objects){
  const sides=beams.map(p=>({...p,
    lens:objects.find(o=>o.shape===726&&o.frame<2&&o.z===0&&Math.max(Math.abs(o.x-p.x),Math.abs(o.y-p.y))<=1),
    lit:objects.some(o=>o.shape===435&&o.x===p.torch&&o.y===1514&&o.z===1)
  }));
  return {sides,fitted:installedWedges(objects)};
}

// A direct use still goes to Exult when there is nothing to fit.
// Never spawn or convert an item, move a bystander or fire a trigger.
export function coreOffering(target,objects,has){
  if(!target||target.actor||!(darkCore(target)||
      target.shape===718&&target.x===2216&&target.y===1514&&target.z===0||
      target.shape===955&&wedges.some(p=>on(target,p))))return;
  const core=objects.find(darkCore);
  if(!core||core.frame!==0)return;
  const {sides,fitted}=chamber(objects);
  const empty=sides.find(p=>!p.lens);
  if(empty){
    const lens=optics.find(l=>has(726,l.frame,-1));
    if(!lens)return;
    return {shape:726,frame:lens.frame,name:lens.name,x:empty.x,y:empty.y,z:0,
      hint:'Place '+lens.name+' · '+empty.side+' side'};
  }
  const wedge=wedges.find(p=>!fitted.includes(p)&&has(955,p.frame,-1));
  if(!wedge)return;
  const occupied=objects.find(o=>o.shape===955&&on(o,wedge));
  return {...wedge,shape:955,occupied,hint:'Place '+wedge.name+' · '+(fitted.length+1)+' of 3'};
}
