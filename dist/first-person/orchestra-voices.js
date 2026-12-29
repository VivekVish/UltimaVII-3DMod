// MT-32 programs are not GM numbers. Keep the score's keys and gates, and
// choose an articulation for each part, including layered ensemble sounds.
// A layer is [sample set, level, stereo position, release seconds, kit key].
// Only the drum kit uses a different key to select a non-melodic sound.
function drums(key, alternate) {
  switch(key) {
    case 28: case 80: return [['bell',.7,.24,.65,81]]
    case 33: case 78: return [['big',.96,0,.93,40.8],['crash',.69,.32,1.82,49]]
    case 34: case 36: return [['big',1,0,.48,40.8]]
    case 37: case 39: return [['snare',.82,.12,.18,38]]
    case 42: case 44: case 46: case 51:
      return [['cymbal',.56,.3,key===46||key===51?.42:.058,51]]
    case 49: return [['crash',1,.31,1.12,49]]
    case 54: return [['tambourine',.72,.27,.22,54]]
    case 56: case 58: return [['triangle',.48,.31,.33,81]]
    case 69: case 73: return [[alternate?'shakeup':'shaker',.48,-.39,.126,69]]
    case 75: return [['woodblock',.58,.25,.12,76]]
    case 74: case 76: case 77: case 79: case 81:
      // Five positions of the Black Gate's custom percussion timbre.
      return [['xylo',.47,(key-77)*.14,.16,77],['woodblock',.31,(key-77)*.14,.09,76]]
    case 82: return [['crash',.42,.25,.82,49]]
    case 83: case 84: case 85: case 86: case 87:
      return [['big',.57,0,.6,39],['cymbal',.41,(key-85)*.17,.74,51]]
    default:
      return key<52 ? [['frame',.85,.14,.27,key-5]] : [['conga',.83,-.16,.16,key]]
  }
}

function brass(n,short) {
  const voice=(name,gain,pan)=>[name+(short?'-stac':'-sus'),gain,pan,short?.113:.18]
  if(n<41)return [voice('tuba',.94,.22)]
  if(n<54)return [voice('tbn',.83,.24),voice('horn',.56,-.30)]
  if(n<=69)return [voice('tpt',.65,-.09),voice('horn',.62,-.39),voice('tbn',.52,.35)]
  return [voice('tpt',.9,-.05),voice('horn',.42,.31)]
}

function strings(n,short) {
  if(short) {
    if(n<39)return [['cb',.85,.22,.135],['vc',.62,-.12,.135]]
    if(n<=44)return [['vc',1,-.17,.145],['cb',.39,.25,.135]]
    return [[n<58?'vc':'vn',1,-.17,.145]]
  }
  return [[n<51?'cello':n<68?'strings':'arco',.94,n<51?.2:-.2,.36]]
}

// The ending uses a second bank for the gate and its effects. Do not
// interpret the gate's sustained rumble as a steel guitar or a sitar.
function endingEffect(prog,n) {
  switch(prog) {
    case 39: return strings(n,false)
    case 46: return [['organ',.7,0,.52]]
    case 53: case 54: case 58: return [['crash',.4,.12,.9,49],['big',.55,0,.74,40]]
    case 59: case 60: case 63: return [['cello',.32,.05,.7],['organ',.21,0,.8]]
    case 61: case 62: return [['strings',.31,-.1,.55]]
  }
}

export function layersFor({prog,n,v,t,end,c,bank},cue,alternate) {
  const short=end-t<13680 // 285 ms at the score's 48 kHz timebase
  if(bank===1) {
    const effect=endingEffect(prog,n)
    if(effect)return effect
  }
  switch(prog) {
    case -1:return drums(n,alternate)
    case 0:return cue==='21bg.ogg' ? [['woodblock',.18,0,.06,76]] : [['piano',1,0,.22]]
    case 8: case 12: case 14:return [['organ',.78,0,.29]]
    case 15:return [['clarinet',.68,.14,.12],['organ',.48,-.08,.1]]
    case 16:return [['harpsichord',1,0,.13]]
    case 25: case 27:return brass(n,short)
    case 32:return cue==='55bg.ogg' ? [['susvib',1,0,.28]] :
      [['harp',.78,-.19,.37],[n<68?'strings':'arco',.43,.15,.39]]
    case 33: case 36: case 37: case 55:return strings(n,false)
    case 34:return [['arco',.8,.17,.24],['air',.42,-.11,.17]]
    case 38: case 102:return [['bell',.86,.28,.43]]
    case 39:return [['oboe',1,.2,.17]]
    case 47:return [['clarinet',.7,.09,.11]]
    case 48: case 49:return strings(n,short)
    case 50:return [[n<51?'cello':n<68?'strings':'susVib',1,0,.48]]
    case 51:return [[n<42?'Pizz':n<55?'pizzT':'pizz',1,0,.24]]
    case 57: case 105:return [['harp',1,0,.34]]
    case 59:return [[n>=79||v>=98?'pick':'finger',1,0,.17]]
    case 60:return [['pick',1,0,.19]]
    case 64: case 65:return [['Pizz',1,0,.21]]
    case 71:return [['Pizz',.75,0,.17],['cello',.39,0,.12]]
    case 72: case 73: case 74:
      if(short&&n>=63)return [['fl',1,-.24,.136]]
      return [[n<59?'Sustain':c===7?'susvib':'susNV',n<55?1.25:1,0,.19]]
    case 77: case 110: case 121:return [['recorder',.94,0,.18]]
    case 83:return [['clarinet',1,0,.16]]
    case 86:return [['sus',1,0,.13]]
    case 90:return [[short?'tbn-stac':'tbn-sus',1,.21,.16]]
    case 92: case 93:return [[short?'horn-stac':'horn-sus',1,-.35,.17],
      [short?'tbn-stac':'tbn-sus',.22,.12,.16]]
    case 97:return [['vibes',.86,.14,.52]]
    case 103:return [['xylo',1,0,.19]]
    case 107:return [['susvib',1,0,.17]]
    case 112:return [['timp',1,.09,cue==='09bg.ogg'?.30:.41]]
    case 117:
      // Keep the tuned bass drum part in combat. The high keys in the
      // credits trigger unpitched hits beyond the drum's natural range.
      return [['big',.86,-.05,.66,n>52?40.8:n],['frame',.65,.2,.43,n>52?40.3:n]]
    case 120: case 125:return [['woodblock',.44,0,.16]]
    case 122:return [['vn',.88,-.46,.119],['vc',.64,.31,.115],
      ['tbn-stac',.55,.11,.095],['horn-stac',.61,-.26,.102]]
    case 124:return [['fl',.36,.24,.08]]
    default:throw Error('Unsupported instrument '+prog)
  }
}

// Balances from the listening comparisons, applied after the game's
// per-channel volume and velocity. No notes or sequence data live here.
const balances={
  '11bg.ogg':{27:1.31,48:.74,112:1.15,117:1.09,122:1.32,93:1.22},
  '12bg.ogg':{27:1.45,48:.81,112:1.10,117:1.17,122:1.43,38:.43,34:.83,73:1.02,'-1':.85},
  '15bg.ogg':{27:1.13,112:1.36,38:1.15},
  '09bg.ogg':{27:1.03,112:1.42,92:1.3,73:1.03,39:.51,'-1':1.26}
}
const parts={
  '22bg.ogg':[1,.84,1.32,.65,1.63,.67,.87,.55],
  '37bg.ogg':[1,.77,1.1,.71,.59,1,1,.96]
}
export function levelFor(cue,{c,prog}) {
  return parts[cue]?.[c]??balances[cue]?.[prog]??1
}
