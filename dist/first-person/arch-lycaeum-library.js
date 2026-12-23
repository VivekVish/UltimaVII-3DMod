// Built-in presses and writing furniture in the two scholars' rooms.
// Keep the books, documents and loose tools separate so their original
// usecode, lift, facing and ownership still follow the individual object.
import {CatmullRomCurve3,ExtrudeGeometry,Shape,TubeGeometry,Vector2,Vector3} from './lib/three.module.min.js'
import {sageProp} from './arch-sage.js'

const half=Math.PI/2,sides=[-1,1]
const walnut=0x743f2b,oak=0xa46137,ebony=0x45231d,brass=0xba7b39,gold=0xf2c16c
const midnight=0x132e41,teal=0x21494d,wine=0x8b1a29,iron=0x433531

function lamp(b,lights,x,y,z){
  b.tower('flame',0xffcc78,x,y,z,.175,.221,.175)
  for(const s of sides){
    b.tower('forged',iron,x,y+.131*s,z,.199,.059,.199)
    b.tower('brass',gold,x,y+.107*s,z,.205,.021,.205)
    b.block('brass',brass,x+.056*s,y,z+.068,.019,.226,.022)
    b.block('brass',brass,x+.056*s,y,z-.068,.019,.226,.022)
  }
  b.cone('brass',brass,x,y+.194,z,.219,.097,.219)
  b.ball('brass',gold,x,y+.245,z,.059,.075,.059)
  for(const t of sides)b.panel('aura',0xffffff,x,y,z+t*.087,.936,.941,1,0,0,t===1?0:Math.PI)
  lights.push(b.point(x,y,z))
}

function libraryBay({x,y,z,shape,frame}){
  if(frame!==1)return false
  if(shape===919){
    if(z===1||z===3)return y===1561&&(x===2679||x===2685)
    if(z===7||z===9)return y===1561&&(x===2678||x===2687)||y===1564&&(x===2708||x===2717)
  }
  return shape===858&&(z===7||z===9)&&(x===2673&&y===1572||x===2693&&(y===1575||y===1581))
}

function bookcase(b,o,lights){
  const vertical=o.shape===858
  const upper=o.z===3||o.z===9,open=o.x===2693
  // The island bookcases in the upper gallery are accessible from
  // either side. The west wall case opens towards the east.
  b.origin(vertical?o.x:o.x-2,o.z/2,vertical?o.y-2:o.y,vertical?half:0)
  b.block('wood',walnut,0,.429,0,4.986,.142,.936)
  for(const s of sides){
    b.block('wood',ebony,0,.398,s*.466,4.995,.076,.055)
    b.block('brass',gold,0,.459,s*.472,4.851,.016,.031)
  }
  if(upper)return
  // Five fitted bays with a recessed dado and turned end pilasters.
  // The bindings are the actual shape 642 volumes in front of the lining.
  b.block('wood',ebony,0,-.074,0,4.895,.852,.853)
  if(!open)b.block('boards',walnut,0,1.152,-.458,4.974,1.671,.075)
  for(const s of sides){
    b.block('wood',walnut,s*2.429,.744,0,.134,2.486,.826)
    for(const h of [-.418,.272,1.277,1.901])
      b.block('wood',oak,s*2.397,h,0,.188,.123,.941)
    b.block('wood',ebony,s*2.425,.736,.434,.104,2.455,.102)
    b.block('brass',brass,s*2.425,.743,.486,.028,2.425,.019)
    if(!open)for(const x of [.5,1.5]){
      b.block('wood',walnut,s*x,1.241,0,.048,1.481,.85)
      b.block('wood',oak,s*x,1.247,.435,.062,1.464,.064)
    }
  }
  for(let i=-2;i<=2;i++){
    const x=i*.935
    b.block('wood',walnut,x,-.067,.431,.912,.724,.073)
    b.block('wood',oak,x,-.067,.46,.809,.609,.054)
    b.block('boards',walnut,x,-.067,.484,.753,.558,.019)
    if(!b.near)continue
    b.panel('brass',brass,x,-.067,.496,.27,.27,1,half/2)
    b.panel('wood',ebony,x,-.067,.498,.214,.214,1,half/2)
    b.panel('brass',gold,x,-.067,.499,.089,.089,1,half/2)
    if(!open){
      b.block('wood',ebony,i,.931,-.405,.868,.734,.028)
      b.block('boards',0xa4673e,i,.925,-.387,.776,.654,.021)
      for(const s of sides)b.block('wood',walnut,i+s*.222,1.17,-.363,.499,.052,.048,-s*.437)
    }
  }
  const side=[2679,2678,2708].includes(o.x)?1:-1
  b.block('wood',oak,side*2.31,.808,.268,.219,.109,.365)
  lamp(b,lights,side*2.304,1.013,.366)
}

// A wind rose in marquetry. All facets are flush with the writing pad.
function windRose(b,r,y){
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    const l=r*(i%2?.536:i%4?.785:1)
    b.triangle('linen',i%2?brass:gold,0,y,0,r*.239,l,1,0,-half,a)
    b.triangle('linen',midnight,0,y+.001,0,r*.134,l*.717,1,0,-half,a)
  }
  b.cylinder('brass',brass,0,y+.001,0,r*.328,.004,r*.328)
  b.cylinder('linen',teal,0,y+.002,0,r*.241,.004,r*.241)
}

function writingTable(b,o,lights){
  const desk=o.shape===407,w=o.w,d=o.d
  const color=o.x>=2700?midnight:teal
  b.shade(0,0,0,w*1.231,d*1.283)
  b.block('wood',ebony,0,.792,0,w-.204,.177,d-.229)
  b.box('wood',oak,0,.914,0,w-.038,.134,d-.066)
  b.block('wood',walnut,0,.976,0,w-.089,.044,d-.119)
  b.block('linen',color,0,.994,0,w-.568,.012,d-.514)
  for(const s of sides){
    b.block('brass',brass,s*(w*.5-.293),.996,0,.021,.008,d-.503)
    b.block('brass',brass,0,.996,s*(d*.5-.265),w-.557,.008,.023)
    b.block('brass',brass,0,.89,s*(d*.5-.032),w-.189,.028,.016)
    for(const t of sides){
      const x=(w/2-.217)*s,z=(d/2-.231)*t
      b.tower('wood',walnut,x,.404,z,.235,.768,.235)
      b.block('wood',ebony,x,.127,z,.284,.254,.282)
      b.block('wood',oak,x,.682,z,.282,.188,.274)
      if(!b.near)continue
      for(const h of [.232,.576])b.tower('brass',brass,x,h,z,.267,.043,.267)
      b.panel('brass',gold,x-s*.244,1.002,z-t*.197,.164,.164,1,0,-half,half/2)
      b.panel('linen',color,x-s*.244,1.003,z-t*.197,.116,.116,1,0,-half)
    }
    if(!desk)continue
    const x=s*1.489
    b.block('boards',walnut,x,.428,0,1.429,.816,2.687)
    for(const t of sides)for(let i=0;i<3;i++){
      const h=.173+.232*i
      b.block('wood',ebony,x,h,1.354*t,1.281,.206,.09)
      b.block('wood',oak,x,h,1.404*t,1.199,.155,.033)
      b.block('brass',gold,x,h,1.436*t,.247,.051,.095)
    }
  }
  if(!desk)return
  windRose(b,.777,1.002)
  // Built into the left rear corner. The central and right-hand pads
  // are clear for the two desks' different arrangements of documents.
  b.tower('brass',brass,-1.817,1.036,-.89,.369,.072,.369)
  b.tower('forged',iron,-1.817,1.212,-.89,.073,.312,.073)
  b.tower('brass',gold,-1.817,1.355,-.89,.263,.047,.263)
  lamp(b,lights,-1.817,1.529,-.89)
}

// Nelson's open volume is placed one tile into a two-tile podium. A
// broad horizontal rest meets the book's real lower face at lift two.
function readingStand(b,lights){
  b.origin(2714,0,1564)
  b.shade(0,0,0,1.15,1.038)
  b.tower('brass',0x774924,0,.069,0,.954,.138,.911)
  b.tower('brass',brass,0,.157,0,.803,.077,.766)
  b.tower('brass',0x976136,0,.489,0,.561,.631,.561)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    b.tower('brass',brass,.261*Math.cos(a),.484,.261*Math.sin(a),.064,.512,.064)
  }
  for(const h of [.211,.745]){
    b.tower('brass',brass,0,h,0,.681,.098,.681)
    b.tower('brass',gold,0,h,0,.69,.025,.69)
  }
  b.block('brass',0x774924,0,.839,0,.881,.113,.81)
  b.block('brass',brass,0,.919,0,.982,.142,.906)
  b.block('linen',wine,0,.99,0,.893,.02,.82)
  for(const s of sides)b.block('brass',gold,0,.916,s*.451,.943,.017,.022)
  b.tower('brass',brass,0,.482,.271,.284,.067,.284,0,half)
  b.tower('polished',teal,0,.482,.314,.24,.047,.24,0,half)
  for(let i=0;i<8;i++)b.triangle('brass',gold,0,.482,.342,.038,i%2?.061:.108,1,i*half*.5)
  // Nelson describes inventing the overhanging candle arm himself.
  b.cylinder('brass',gold,-.411,1.304,-.364,.057,.728,.057)
  b.cylinder('brass',brass,-.411,1.638,-.158,.049,.452,.049,0,half)
  b.ring('brass',brass,-.411,1.484,-.229,.331,.331,.276,0,0,half)
  b.ball('brass',gold,-.411,1.638,-.364,.107,.107,.107)
  b.cylinder('brass',brass,-.371,1.681,.053,.237,.056,.237)
  b.tower('brass',gold,-.371,1.729,.053,.141,.074,.141)
  b.tower('linen',0xffe5af,-.371,1.853,.053,.107,.225,.107)
  b.fire('flame',0xffac3b,-.371,1.956,.053,.838,.828,.838)
  b.panel('aura',0xffffff,-.371,2.024,.074,.992,1.126)
  lights.push(b.point(-.371,2.024,.068))
}

// The sheet-gold maple leaf, cut as a single thin plate. Mirror one
// serrated edge around the midrib and darken the stamped veins.
const edge=[[.015,-.132],[.129,-.151],[.11,-.103],[.211,-.02],[.175,-.011],[.193,.091],
  [.125,.069],[.114,.101],[.072,.051],[.092,.199],[.049,.172]]
const cut=[...edge,[0,.263],...edge.slice().reverse().map(([x,y])=>[-x,y])]
const leaf=new ExtrudeGeometry(new Shape(cut.map(([x,y])=>new Vector2(x,y))),{depth:.009,bevelEnabled:false})

function marker(b){
  // The stem descends from the native bookmark lift into the fold.
  b.primitive(leaf)('brass',0xffd468,0,.026,-.218,1,1,1)
  b.block('brass',brass,0,-.125,-.205,.017,.551,.013)
  for(const s of sides)for(const [x,y,l,a] of [[.066,-.021,.149,.502],[.057,-.07,.123,-.197],[.031,.056,.141,1.11]])
    b.block('brass',brass,x*s,y,-.207,l,.008,.006,a*s)
}

function firstEdition(b,o){
  sageProp(b,o)
  for(const s of sides){
    b.block('brass',0xad8545,s*.407,.076,0,.009,.087,.536)
    for(let i=0;i<5;i++){
      const x=s*(.053+i*.075)
      b.block('brass',i%3?0xc7a673:0xb59361,x,.072,.275,.075,.034+.012*Math.cos(i*3),.007)
    }
  }
}

function letterOpener(b){
  b.block('iron',0xcbd5d7,-.094,.029,0,.447,.024,.068,0,0,.362)
  b.triangle('iron',0xcbd5d7,-.299,.042,.079,.067,.111,1,0,-half,half+.362)
  b.block('wood',walnut,.214,.053,-.117,.187,.069,.063,0,0,.362)
  b.block('brass',gold,.12,.054,-.08,.032,.087,.163,0,0,.362)
  b.ball('brass',gold,.312,.055,-.155,.116,.108,.107)
}

// The scribes change the contents of their desks during the day.
// Use the current frame of each movable tool, never a fixed still life.
const serpent=new TubeGeometry(new CatmullRomCurve3([
  [-.136,.054,.054],[.026,.051,.163],[.145,.116,.051],[.074,.178,-.105],
  [-.104,.215,-.083],[-.143,.238,.059],[-.067,.314,.131],[.035,.341,.119]
].map(p=>new Vector3(...p))),24,.038,7,false)

export function writingTool(b,o){
  switch(o.frame){
    case 0:
      b.cylinder('wood',walnut,0,.065,.038,.083,.559,.083,0,half)
      b.tower('wood',oak,0,.071,.26,.111,.139,.111,0,half)
      b.cylinder('wood',walnut,0,.113,-.172,.218,.332,.218,half)
      for(const s of sides)b.cylinder('brass',brass,s*.113,.113,-.172,.224,.038,.224,half)
      break
    case 2:
      b.jar('polished',0x122637,0,0,0,.271,.239,.271)
      b.cylinder('brass',brass,0,.229,0,.198,.035,.198)
      b.cylinder('iron',0x100d15,0,.249,0,.136,.009,.136)
      break
    case 3:
      b.tower('wood',walnut,0,.146,0,.236,.292,.236)
      b.tower('wood',ebony,0,.294,0,.164,.011,.164)
      b.primitive(serpent)('wood',oak,0,0,0,1,1,1)
      b.ball('wood',oak,.05,.343,.12,.158,.109,.127)
      for(const s of sides)b.ball('brass',gold,.072,.361,.12+s*.055,.022,.022,.022)
      break
    case 4:
      if(o.x===2714&&o.y===1564&&o.z===3)marker(b)
      else{
        b.block('linen',o.x%2?wine:midnight,0,.017,0,.146,.027,.619)
        for(const s of sides)b.block('brass',gold,s*.059,.033,0,.008,.009,.605)
        b.panel('brass',gold,0,.035,.179,.083,.083,1,0,-half,half*.5)
        b.block('brass',brass,0,.021,-.281,.158,.043,.052)
        for(let i=-2;i<=2;i++)b.block('linen',gold,i*.024,.016,-.358,.015,.019,.137)
      }
      break
    case 5:letterOpener(b);break
    default:return false
  }
  return true
}

export function lycaeumLibrary(b,o,lights){
  const {shape:s,frame:f,x,y,z}=o
  if(x<2673||x>2717||y<1561||y>1581)return false
  if(libraryBay(o))bookcase(b,o,lights)
  else if(z===0&&(
    s===407&&f===0&&(x===2682&&y===1572||x===2709&&y===1566)||
    s===633&&(x===2675&&y===1566||x===2715&&y===1569)||
    s===1000&&(x===2685||x===2703)&&y===1565))writingTable(b,o,lights)
  else if(s===697&&f===3&&x===2714&&y===1564&&z===0)readingStand(b,lights)
  else if(s===642&&f===0&&o.quality===4&&x===2714&&y===1564&&z===2)firstEdition(b,o)
  else if(s===675)return writingTool(b,o)
  else return false
  return true
}
