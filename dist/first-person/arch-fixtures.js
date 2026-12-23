import {TorusGeometry} from './lib/three.module.min.js'

const half=Math.PI/2,sides=[-1,1]
const oak=0x93613d,walnut=0x634129,iron=0x4b4540,brass=0xc49a54
const bow=new TorusGeometry(.762,.065,8,26,2.268).rotateZ(.437)

// Dock anchors lie on the deck. The two flukes turn up from the crown.
function anchor(b){
  b.shade(0,0,0,2.47,1.89)
  b.cylinder('forged',iron,0,.103,.061,.137,1.677,.137,0,half)
  b.primitive(bow)('forged',iron,0,.096,.109,1,1,1,0,half)
  b.ring('forged',iron,0,.082,-.816,.305,.305,.46,0,half)
  b.cylinder('wood',walnut,0,.216,-.363,.154,1.083,.154,half)
  for(const s of sides){
    b.cylinder('forged',iron,s*.443,.216,-.363,.189,.089,.189,half)
    b.cone('forged',iron,s*.738,.105,.359,.342,.322,.146,-s*.437,-half)
    b.cylinder('forged',iron,0,.113,s*.497,.174,.066,.174,0,half)
  }
}

function coop(b,f){
  b.shade(0,0,0,2.783,2.526)
  b.block('straw',0xd2a762,0,.066,0,1.863,.129,1.862)
  for(const s of sides){
    b.beam('wood',oak,0,.212,s*.914,1.94,.399,.091)
    b.beam('wood',walnut,s*.922,.212,0,.089,.399,1.852)
    b.block('wood',oak,0,.45,s*.919,1.965,.086,.114)
    b.block('wood',oak,s*.922,.45,0,.095,.086,1.798)
  }
  // Crossed slats over straw and eggs. The hen is a separate actor.
  for(let i=-3;i<=3;i++){
    b.block('wood',oak,i*.239,.412,0,.066,.048,1.798)
    b.block('wood',walnut,0,.451,i*.239,1.791,.042,.053)
  }
  for(let i=0;i<3+(f&3);i++){
    const x=.49*Math.cos(i*3.7),z=.54*Math.sin(i*3.7)
    b.ball('plaster',0xece2c8,x,.195,z,.132,.147,.19,.16,.32,i)
  }
}

function greenhousePost(b){
  b.block('wood',walnut,0,1.26,0,.17,2.48,.17)
  for(const y of [.217,2.321]){
    b.beam('stone',0xc6b9a0,0,y,0,.455,.36,.455)
    b.beam('stone',0x8d867e,0,y<1?.069:2.44,0,.558,.121,.558)
    b.beam('brass',brass,0,y<1?.408:2.13,0,.339,.074,.339)
  }
}

function mantel(b,w,h){
  b.block('stone',0x948375,0,h*.48,-.136,w-.187,h*.923,.62)
  b.beam('terfinStone',0xd2c6ab,0,h-.068,0,w,.136,.951)
  b.block('stone',0x69574f,0,h-.174,.174,w-.078,.062,.386)
  for(const s of sides){
    b.beam('terfinStone',0xc3b59f,s*(w*.5-.388),h*.333,.215,.32,h*.65,.416)
    b.cylinder('brass',brass,s*(w*.5-.388),h*.35,.431,.102,.02,.102,0,half)
  }
}

export function fixture(b,o,w,h){
  switch(o.shape){
    case 210:coop(b,o.frame);break
    case 846:mantel(b,w,h);break
    case 853:greenhousePost(b);break
    case 886:anchor(b);break
    default:return false
  }
  return true
}
