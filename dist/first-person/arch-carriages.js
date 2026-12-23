// The passenger wagon is a little house on wheels. The farm carts, like
// ships, are made up of separate parts that rotate with the native barge.
import {TorusGeometry} from './lib/three.module.min.js'

const half=Math.PI/2,sides=[-1,1]
const oak=0x9b613c,walnut=0x653b24,iron=0x443833,brass=0xd69f51
const paint=0x603144,red=0x97394c,trim=0xc39345
const rim=new TorusGeometry(.456,.044,8,36),tyre=new TorusGeometry(.49,.013,6,36)

function wheel(b,size,painted){
  const color=painted?paint:walnut,y=size*.5
  b.primitive(rim)('boards',color,0,y,0,size,size,size*1.38)
  b.primitive(tyre)('forged',iron,0,y,0,size,size,size*4.07)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/8
    b.block('wood',color,0,y,0,size*.911,.061,.081,a)
    if(b.near)for(const s of sides)
      b.ball('brass',brass,Math.cos(a)*size*.453,y+Math.sin(a)*size*.453,s*size*.059,.039,.039,.027)
  }
  b.cylinder('wood',oak,0,y,0,.34,.56,.34,0,half)
  b.cylinder('forged',iron,0,y,0,.263,.626,.263,0,half)
  b.cylinder('brass',brass,0,y,0,.124,.661,.124,0,half)
  b.shade(0,0,0,1.71,.72)
}

function wagonSide(b,span,hatch){
  for(const s of sides){
    const x=s*span*.337
    b.block('boards',red,x,1.247,0,span*.326,2.48,.209)
    b.beam('wood',trim,s*(span/2-.05),1.24,0,.108,2.48,.284)
    for(const y of [.496,1.691])for(const t of sides){
      b.block('wood',paint,x,y,t*.113,span*.244,y<1?.595:1.355,.028)
      b.block('wood',red,x,y,t*.13,span*.205,y<1?.468:1.192,.026)
      if(b.near)b.foliage('brass',trim,x,y,t*.154,.312,.412,.058)
    }
    b.block('wood',trim,0,1.245+1.132*s,0,span,.16,.321)
  }
  b.block('boards',paint,0,.467,0,span*.38,.928,.21)
  b.block('boards',paint,0,2.19,0,span*.38,.637,.21)
  if(hatch)b.block('boards',red,0,1.397,0,span*.33,.951,.24)
  else b.block('clearGlass',0x9cbab9,0,1.397,0,span*.33,.951,.039)
  for(const s of sides){
    b.beam('wood',trim,s*span*.174,1.402,0,.099,1.05,.266)
    b.beam('wood',trim,0,1.402+s*.497,0,span*.369,.083,.3)
    if(!hatch)b.block('wood',walnut,s*span*.058,1.4,0,.038,.966,.069)
  }
  if(!hatch)b.block('wood',walnut,0,1.41,0,span*.34,.044,.069)
}

function canopy(b,frame){
  const end=frame&1?1:-1
  // Both half-roofs share the same shallow barrel vault. Their join is
  // over the wagon's central beam, with an overhang at each outer end.
  for(let i=-6;i<=6;i++){
    const a=i*.132,z=4.82*Math.sin(a),y=.157+4.82*(Math.cos(a)-.68)
    b.block('shake',i%2?0x756964:0x796d67,.136*end,y,z,6.28,.16,.657,0,a)
    b.beam('wood',trim,3.232*end,y,z,.143,.244,.673,0,a)
    if(b.near)for(const x of [0,1.77*end])b.block('forged',iron,x,y+.081,z,.085,.04,.661,0,a)
    if(Math.abs(i)<6){
      const height=y-.081-.317*Math.abs(Math.sin(a))
      b.block('boards',paint,2.51*end,height*.5-.056,z,.12,height+.122,.66)
    }
  }
  for(const s of sides)b.beam('wood',trim,0,.115,s*3.587,6.13,.175,.193)
}

// The first two low frame bits encode the end and the side. Reflection
// exchanges the axes after a quarter turn, including on a restored cart.
export function draftYaw(frame){
  const front=(frame&3)===0||(frame&3)===3
  return frame&32?(front?-half:half):(front?Math.PI:0)
}

export const draftOffset=frame=>((frame&1)!==((frame>>5)&1)?-.82:.82)

export function carriage(b,o,w,h,d,objects=[]){
  const {shape:s,frame:f}=o
  switch(s){
    case 436:
      b.block('boards',walnut,0,1.3,0,6,.247,6.07)
      for(let i=0;i<12;i++)b.block('wood',i%2?oak:0xa66943,0,1.461,i*.5-2.75,6,.078,.494)
      for(const t of sides)b.beam('wood',walnut,0,1.041,t*2.317,6,.36,.279)
      b.shade(0,0,0,9.1,8.3)
      break
    case 437:{
      wheel(b,2.016,true)
      const side=objects.some(p=>p.shape===437&&p.x===o.x&&p.y===o.y+7)?1:-1
      b.cylinder('forged',iron,0,1.008,side*1.75,.211,3.52,.211,0,half)
      b.beam('wood',walnut,0,1.115,side*1.38,.452,.273,.65)
      break
    }
    case 975: // Two door jambs leave the boarding stair open.
      b.block('boards',paint,0,1.228,0,w,2.456,.193)
      for(const t of sides)b.beam('wood',trim,t*(w/2-.07),1.229,0,.147,2.455,.229)
      b.block('wood',trim,0,2.408,0,w,.176,.231)
      break
    case 976:case 977:
      wagonSide(b,w,s===977)
      for(const t of sides)b.block('boards',paint,t*(w/2+.218),1.24,0,.46,2.48,.174)
      break
    case 978:
      b.tower('wood',paint,0,1.25,0,.412,2.5,.412)
      for(const y of [.138,.91,2.35])b.tower('brass',trim,0,y,0,.49,.128,.49)
      break
    case 979:
      b.origin(o.x-(o.w-1)/2,o.z*.5,o.y-(o.d-1)/2,f&32?-half:0)
      canopy(b,f)
      break
    case 774:{
      wheel(b,1.51,false)
      const side=((f&3)===0||(f&3)===3?1:-1)*(f&32?-1:1)
      b.cylinder('forged',iron,0,.755,side*1.75,.189,3.52,.189,0,half)
      break
    }
    case 652:case 660:{
      b.block('boards',walnut,0,h-.163,0,w,.17,d)
      const count=Math.round(d*3)
      for(let i=0;i<count;i++)b.block('wood',i%2?oak:0x955e37,0,h-.041,(i+.5-count/2)*d/count,w,.082,d/count-.005)
      for(const t of sides)b.block('wood',walnut,t*(w/2-.19),.171,0,.236,.328,d)
      b.shade(0,-o.z*.5,0,w*1.41,d*1.61)
      break
    }
    case 773:
      for(const y of [.18,.525,.864])b.beam('wood',oak,0,y,0,w,.287,.092)
      for(const t of sides){
        const x=t*(w/2-.21)
        b.beam('wood',walnut,x,.476,0,.115,1.049,.16)
        for(const y of [.18,.864]){
          b.block('forged',iron,x,y,0,.142,.101,.19)
          for(const u of sides)b.ball('brass',brass,x,y,u*.099,.057,.057,.037)
        }
      }
      break
    case 301:
      b.beam('wood',walnut,0,.823,0,w,.168,.215)
      for(const t of sides){
        b.block('forged',iron,t*w*.36,.823,0,.118,.202,.241)
        b.block('wood',oak,t*w*.36,.819,(f&1?-.45:.45),.15,.15,1.04)
      }
      break
    case 757:{
      // Drawbar and traces run from the bed to the collars of the pair.
      const yaw=draftYaw(f)
      b.origin(o.x-(o.w-1)/2,o.z*.5,o.y-(o.d-1)/2,yaw)
      b.beam('wood',walnut,0,1.022,0,4,.231,.221)
      b.beam('wood',walnut,draftOffset(f),.915,-1.04,.216,.179,2.16,0,-.104)
      for(const t of sides){
        const x=draftOffset(f)+t*.416
        b.cylinder('iron',0x513123,x,1.18,1.67,.054,3.226,.054,0,half-.089)
        b.ring('brass',brass,x,1.037,.119,.169,.169,.124)
      }
      break
    }
    case 796: // Rigged horses are installed on the main thread.
      b.origin(o.x-1.5,o.z*.5,o.y-1.5,draftYaw(f))
      b.shade(draftOffset(f),0,0,2.245,3.537)
      break
    default:return false
  }
  return true
}
