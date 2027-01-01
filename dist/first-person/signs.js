import {correctSpelling} from './spelling.js';

// The Black Gate stores the lettering in usecode, not in the sign sprites.
// Resolve it once, without running scripts or changing the world while
// drawing a tile. Unrecognised records keep their native interaction.
const runes={'(':'th',')':'ee','*':'ng','+':'ea',',':'st','|':' '};
function translate(raw) {
  const text=raw.replace(/[()*+,|]/g,c=>runes[c]).replace(/[@~]/g,'')
    .replace(/\s+/g,' ').trim().toLowerCase().replace(/\b[a-z]+/g,(word,index,s)=>
      index&&(/^(the|of|at|in|and|to|a)$/.test(word)||s[index-1]==="'")?word:
        word[0].toUpperCase()+word.slice(1));
  return correctSpelling(text);
}

// Runtime inscriptions come from display_runes. Retain its line breaks,
// including empty lines on memorials. Other art keeps its own reader.
export function inscription(shape,raw) {
  const material={49:'oak',50:'stone',51:'brass'}[shape];
  if(!material||!raw?.trim())return null;
  // The Skara Brae dedication has a heading and two phrases, each
  // split across two lines in the original narrow reader.
  if(shape===51) {
    const rows=raw.split('\n');
    if(rows.length===5&&translate(rows[0])==='J R R T')
      return {material,lines:[rows[0],rows[1]+' '+rows[2],rows[3]+' '+rows[4]].map(translate)};
  }
  // Short brass clues were wrapped for a very narrow pixel font.
  // Reflow each stanza to the actual viewport, preserving its words.
  const lines=(shape===51?raw.replace(/([^\n])\n(?=[^\n])/g,'$1 '):raw).split('\n').map(translate);
  return lines.some(Boolean)?{material,lines}:null;
}

export function inscriptionReader(finish) {
  const dialog=document.createElement('dialog');
  dialog.id='inscription';
  dialog.setAttribute('aria-label','Inscription');
  dialog.innerHTML='<article></article><button type="button"><kbd>Space</kbd> Continue</button>';
  document.body.append(dialog);
  const panel=dialog.querySelector('article');
  let sent=false;
  const done=()=>{
    if(!dialog.open||sent)return;
    sent=true;
    finish();
  };
  dialog.onclick=done;
  dialog.oncancel=e=>{e.preventDefault();done();};
  window.addEventListener('keydown',e=>{
    if(!dialog.open||e.altKey||e.metaKey||e.ctrlKey)return;
    e.stopImmediatePropagation();
    if(e.code==='Tab')return;
    e.preventDefault();
    if(!e.repeat&&['Escape','Space','KeyE','Enter'].includes(e.code))done();
  },true);
  return {
    get open(){return dialog.open;},
    show({material,lines}){
      sent=false;
      panel.className=material;
      panel.replaceChildren(...lines.map(text=>{
        const line=document.createElement('p');
        line.textContent=text;
        return line;
      }));
      dialog.showModal();
    },
    dismiss(){dialog.close();}
  };
}

// Read only literal string arrays under "if quality == n". Shape 379
// and headstones pass them to display_runes. Plaques store them in local 10 and can
// have other effects. Only the verified reading stages below use the
// sign viewer. All item-placement events still run in the simulation.
export function readInscriptions(bytes) {
  const words=new Map();
  const u16=i=>bytes[i]|bytes[i+1]<<8;
  const decoder=new TextDecoder('windows-1252');
  for(let p=0;p+6<=bytes.length;) {
    const shape=u16(p),end=p+4+u16(p+2),data=p+6;
    if(shape>=0xfffe||end>bytes.length)break;
    p=end;
    if(shape!==379&&shape!==715&&shape!==820)continue;
    const frame=data+u16(data-2);
    const code=frame+6+2*u16(frame+4);
    for(let i=code;i+16<end;i++) {
      // push local 1, push integer, compare equal, jump if false
      if(bytes[i]!==0x21||u16(i+1)!==1||bytes[i+3]!==0x1f||bytes[i+6]!==0x22||bytes[i+7]!==5)continue;
      const quality=u16(i+4),lines=[];
      let j=i+10;
      for(;j+3<=end&&bytes[j]===0x1d;j+=3) {
        const from=data+u16(j+1);
        if(from>=frame)break;
        const terminator=bytes.indexOf(0,from);
        if(terminator<0||terminator>=frame)break;
        lines.unshift(decoder.decode(bytes.subarray(from,terminator)));
      }
      if(!lines.length)continue;
      if(bytes[j]===0x1e&&u16(j+1)===lines.length)j+=3;
      if(shape===379||shape===715) {
        if(j+7>end||bytes[j]!==0x1f||u16(j+1)!==(shape===715?50:49)||bytes[j+3]!==0x39||
          u16(j+4)!==0x32||bytes[j+6]!==2)continue;
      } else if(j+3>end||bytes[j]!==0x12||u16(j+1)!==10)continue;
      words.set(shape+':'+quality,shape===715?lines.map(translate).join('\n'):translate(lines.join(' ')));
    }
  }
  return words;
}

// The original plaque and door key occupy exactly the same tile.
// The placement trigger (0334, event 3) changes the inscription and
// removes the plaque after the last offering. Exult retains both
// objects until then. Do not expose the key to a 3D ray from behind.
const threshold=o=>o.x===2728&&o.y===1393&&o.z===0&&!o.actor;
export const penumbraPlaque=o=>o.shape===820&&o.frame===0&&threshold(o)&&o.quality>=7&&o.quality<=11;
export const coveredKey=(o,objects)=>o.shape===641&&o.frame===0&&threshold(o)&&objects.some(penumbraPlaque);

// Hanging trade emblems have no script or text. Name the pictured trade,
// e.g. the horse and anchor at Trinsic's stables and shipwright.
const trades=['Apothecary','Alehouse','Smithy','Bakery','Inn','Clothier','Armoury','Stables','Locksmith','Shipwright'];
const isSign=o=>o.shape===379||o.shape===360||o.shape===361||o.shape===820;
const at=(o,x,y)=>o.x>=x&&o.x-o.w<x&&o.y>=y&&o.y-o.d<y;

// Use the same measured board for the model, lettering and the reticle.
// Exult's small boards share a tile with either a solid post or a wall.
export function prepareSigns(objects,words) {
  // A headstone keeps its own geometry and hit box, even in a cemetery
  // without any of the boards that need measuring below.
  for(const o of objects)if(o.shape===715&&o.x>=195&&o.x<=253&&o.y>=210&&o.y<=282)
    o.epitaph=words?.get('715:'+o.quality);
  const signs=objects.filter(isSign);
  if(!signs.length)return;
  const supports=objects.filter(o=>o.solid&&!o.actor&&o.h>1);
  for(const o of signs) {
    const {x,y,z,shape,frame}=o;
    const hanging=shape===360||shape===361;
    const stable=shape===361&&frame===7&&x===1067&&y===2211;
    const plaque=shape===820;
    const text=hanging?trades[frame]:words?.get(shape+':'+o.quality);
    // The throne rooms put their plaques two tiles into the aisle.
    // The valance stays in place even when the curtains are drawn.
    if(plaque&&frame===0&&z===0&&(o.quality===34||o.quality===35)) {
      const curtain=objects.find(c=>c.shape===657&&c.x===x+2&&c.y===y-2&&c.z===z&&c.w===4);
      if(curtain) {
        o.sign={text,kind:'Plaque',plaque,vertical:false,back:false,
          cx:curtain.x-(curtain.w-1)/2,cy:2.22,cz:curtain.y+.16,width:3.4,height:.42};
        continue;
      }
    }
    // The Lycaeum's east sign shares the one-lift gateway slab. Mount
    // it on the keystone between the helmets below and the walk above.
    if(shape===379&&frame===0&&o.quality===52&&x===2735&&y===1559&&z===4) {
      o.sign={text,kind:'Sign',vertical:true,back:false,
        cx:x+.97,cy:2.33,cz:y+.5,width:1.8,height:.3};
      continue;
    }
    // The rune plaques occupy the openings in the Royal Museum railings.
    // Mount them on the stone just north of each gallery window, facing in.
    if(plaque&&frame===3&&o.quality===44&&y===1334&&z===0&&(x===885||x===905)) {
      const west=x===885;
      o.sign={text,kind:'Plaque',plaque,vertical:true,back:false,face:west?1:-1,
        cx:west?880.5:910.5,cy:1.77,cz:1331.5,width:3.48,height:.5};
      continue;
    }
    // The Royal Museum splits the harpsichord caption across two sprites.
    // The title sits one tile out in the aisle. Stack both on the same
    // four-tile wall, keeping each plaque's own script and reading target.
    if(plaque&&frame===1&&z===2&&(
      o.quality===25&&x===912&&y===1324||o.quality===26&&x===913&&y===1325)) {
      const title=o.quality===26;
      o.sign={text,kind:'Plaque',plaque,vertical:true,back:false,
        cx:912.5,cy:title?.94:1.63,cz:1324.5,width:2.7,height:title?.48:.7};
      continue;
    }
    // Skara Brae's memorial sprite sits one tile south of the two-tile
    // pedestal. Fit the initials between its outer diamonds and let the
    // original plaque script show the full dedication when read.
    if(plaque&&frame===2&&o.quality===53&&x===279&&y===1670&&z===2) {
      // Extend the target just past the pedestal's full-tile collision
      // box, even though the brass sits in the recessed stone band.
      o.sign={text:text?.split(' ',4).join(' '),kind:'Plaque',plaque,vertical:false,back:false,
        cx:x-.5,cy:.48,cz:y-.705,width:.9,height:.34,pickDepth:.46};
      continue;
    }
    const vertical=hanging?o.d>o.w:plaque?frame===1:frame<=3;
    const mount=!hanging&&supports.find(m=>at(m,x,y)&&m.z<=z&&z<m.z+m.h);
    const wall=mount&&mount.shape!==713;
    const street=shape===379&&!wall&&[1,2,3,8,9,10].includes(frame);
    const stacked=signs.some(other=>other!==o&&other.x===x&&other.y===y&&Math.abs(other.z-z)===1);
    // Original wall sprites are on the east or south face, inset in
    // the 2D projection. Clear the masonry and the hit box in 3D.
    // The Retreat's gateway has dressed corner stones projecting another
    // .27 tile. The plaque and its pick box both sit outside that course.
    const gatePier=shape===379&&frame===7&&x===1772&&y===2935&&z===2;
    const offset=wall?(vertical?mount.x-x:mount.y-y)+(gatePier?.86:.55):0;
    const width=stable?1.64:hanging?1.93:wall?1.89:
      Math.min(2.78,Math.max(1.8,.55+.145*(text?.length||0)));
    const height=stable?.36:hanging?.78:stacked||street?.46:.72;
    // Some shop sprites start on the wall tile, others up to two tiles
    // beyond it. Keep the whole name outside, and extend the bracket back
    // into the wall instead of leaving a gap.
    let arm=3,extension=0;
    if(hanging&&!stable) {
      for(let d=1;d<=5;d++) {
        const attached=supports.some(m=>m.z<=z&&m.z+m.h>z&&/wall/.test(m.name)&&
          at(m,vertical?x:x-d,vertical?y-d:y));
        if(!attached)continue;
        extension=Math.max(0,2.8-d);
        arm=d-1+extension;
        break;
      }
    }
    const cx=x-(o.w-1)/2+(vertical?offset:extension);
    const cz=y-(o.d-1)/2+(vertical?extension:offset);
    const cy=hanging&&!stable?Math.max(1.65,z*.5+.59):z*.5+(stable?.078:stacked||street?.25:.37);
    const kind=street?'Street sign':plaque?'Plaque':hanging?'Trade sign':'Sign';
    o.sign={text,kind,vertical,stable,hanging,street,plaque,cx,cy,cz,width,height,arm,
      arrows:street?(frame>=8?frame-7:frame):0,
      back:!wall};
  }
  // At a crossroads let a single glance read both boards. Preserve each
  // name's axis even when the two objects have identical tile coordinates.
  for(const o of signs) {
    const board=o.sign;
    if(!board.street)continue;
    board.crossing=signs.filter(n=>n.sign.street&&n.sign.text&&n.x===o.x&&n.y===o.y&&Math.abs(n.z-o.z)<=1)
      .sort((a,b)=>b.z-a.z).map(({sign})=>({axis:sign.vertical?'N–S':'E–W',text:sign.text}));
  }
}
