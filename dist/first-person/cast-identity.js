import {castleMage} from './fire-isle.js';
import {physique} from './people-physique.js';
import {isSpirit} from './people-spirit-portraits.js';

// Most named adults already have a shape-checked profile in people-physique.
// Children and these encounter actors use separate cuts. Shape changes are
// significant, even when Exult keeps the same permanent actor number.
const otherCuts=new Map([
  [2,489],[31,864],[32,864],[33,864],[54,472],[171,471],[178,471],[213,471],
  [259,247],[268,154],[278,259],[280,401],[288,247],[289,259],[290,401],[292,154]
]);
const shared=new Set([154,247,259,394,401,447,485,720,806,884,929,946,965]);

export function isCastSpirit({npc,shape,liberated,remains}){
  return !remains&&(isSpirit(npc,shape)||npc===141&&shape===519&&!!liberated);
}

// Neither the transient object handle nor the dialogue portrait identifies a
// model. In particular, face 259 belongs to a guard and NPC 259 is a paladin.
export function castId(obj){
  let {npc,shape}=obj;
  if(obj.remains||npc===0||npc===151||!Number.isInteger(shape))return;
  if(npc===-1){
    if(castleMage(obj))return 'erethian';
    if(shared.has(shape))return 'shape-'+shape;
    return;
  }
  // The Time Lord speaks through a statue, with a synthetic actor number.
  if(npc===284&&shape===617)return 'time-lord';
  if(!Number.isInteger(npc)||npc<1)return;

  // Both Alagner doubles borrow the sage's rig in display_area visions.
  if(npc===246&&shape===318&&(obj.castNpc===270||obj.castNpc===272))
    return 'npc-'+obj.castNpc;
  // Either Batlin can appear in the other habit during the transition.
  if((npc===26||npc===301)&&(shape===482||shape===403))npc=shape===482?26:301;
  if(isCastSpirit(obj)||otherCuts.get(npc)===shape||physique(npc,shape))
    return 'npc-'+String(npc).padStart(3,'0');
}
