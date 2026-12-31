import {portable} from './portable.js'
import {moveableLight} from './portable-light.js'
import {householdProp} from './portable-household.js'
import {clothProp} from './portable-cloth.js'
import {curio} from './portable-curios.js'
import {furnitureProp} from './portable-furniture.js'
import {townProp} from './arch-town.js'
import {storeCask} from './arch-royal-store.js'
import {windlass} from './arch-abyss.js'
import {floorScatter} from './arch-deceit.js'
import {portableGear} from './portable-gear.js'
import {portableArmour} from './portable-armour.js'
import {provision,tableSetting} from './provisions.js'
import {chest} from './arch-chest.js'
import {containerProp} from './arch-containers.js'
import {dungeonProp} from './arch-dungeon-props.js'
import {wildProp} from './arch-wild-props.js'
import {machinery} from './arch-machinery.js'
import {carriage} from './arch-carriages.js'
import {instrument} from './arch-instruments.js'
import {fixture} from './arch-fixtures.js'
import {statuary} from './arch-statuary.js'
import {wallDisplay} from './arch-trophies.js'
import {icon} from './arch-retreat.js'
import {ferryPart} from './arch-ferry.js'
import {hearth} from './arch-hearth.js'
import {smithy} from './arch-smithy.js'
import {castleWell} from './arch-castle-well.js'
import {bed,isBedroll} from './arch-bed.js'
import {nurseryProp} from './arch-cradle.js'
import {altar,brassCandelabra,darkCore,lens,pedestal,talisman} from './relics.js'
import {candelabrum} from './arch-fellowship.js'
import {prismLine,prismwork} from './arch-prisms.js'
import {hoardOffset,treasure} from './arch-treasure.js'
import {dragonLoot,restLoot} from './dragon-loot.js'
import {etherGem} from './ether-gem.js'
import {caddellite} from './arch-caddellite.js'
import {cobweb} from './arch-cobweb.js'
import {honeycomb} from './arch-honeycomb.js'
import {textileGoods} from './arch-textiles.js'
import {studyProp} from './arch-study.js'
import {skaraProp} from './arch-skara.js'
import {sageProp,shelf,tableInlay} from './arch-sage.js'
import {pennant} from './arch-pennant.js'
import {venomVial} from './venom-vial.js'
import {mintDesk} from './arch-mint.js'
import {kitchenItem} from './arch-bakery.js'
import {stageCostume} from './stage-costume.js'
import {musicHall} from './arch-music.js'
import {abbeyBouquet} from './abbey-bouquet.js'
import {bandage} from './arch-clinic.js'

const wood = 0x895c3d, dark = 0x583627, gold = 0xdcaa55, iron = 0x353132, ceramic = 0xceb78e
const sides = [-1,1]
const half = Math.PI/2
const covers = [0x984332,0x426577,0x355b50,0xb27e35,0x673636]

// A cloudy sphere held by three brass claws. The outer shell catches
// reflections separately from the coloured mineral inclusions inside.
function crystalBall(b) {
  const pitch=0x372431
  b.shade(0,0,0,1.08,1.08)
  b.cylinder('wood',pitch,0,.044,0,.54,.088,.54)
  b.cylinder('brass',gold,0,.082,0,.5,.027,.5)
  b.cylinder('wood',pitch,0,.127,0,.392,.085,.392)
  b.ring('brass',gold,0,.161,0,.532,.532,.43,0,half)
  b.ball('polished',0x356178,0,.392,0,.516,.516,.516)
  b.ball('caseGlass',0xc1e6ff,0,.392,0,.567,.567,.567)
  for(let j=0;j<3;j++){
    const a=j*Math.PI*2/3,x=Math.sin(a),z=Math.cos(a)
    b.ball('brass',gold,x*.255,.179,z*.255,.065,.249,.065)
    b.ball('brass',gold,x*.255,.303,z*.255,.081,.084,.081)
    if(!b.near)continue
    for(let i=0;i<4;i++){
      const k=a+i*.52,r=.248-i*.003
      b.ball('caseGlass',i%2?0x77e6cc:0xb692db,Math.sin(k)*r,.317+i*.055,Math.cos(k)*r,.121,.079,.126)
    }
    b.ball('polished',0x329999,x*.283,.303,z*.283,.044,.048,.044)
  }
}

function waterWell(b) {
  const {cylinder,box} = b
  b.shade(0,0,0,5.8,5.8)
  for (let row=0;row<4;row++) for (let j=0;j<16;j++) {
    const a = (j+row*.5)*Math.PI/8
    box('plaster',row===3 ? 0xd4b991 : j%2 ? 0x988675 : 0xaaa08d,
      1.18*Math.sin(a),.125+row*.25,1.18*Math.cos(a),.532,.242,row===3?.49:.38,0,0,a)
  }
  cylinder('iron',0x1d3a39,0,.52,0,2.15,.064,2.15)
  for (const s of sides) {
    box('wood',dark,s*1.47,1.21,0,.18,2.42,.18)
    box('shake',0x825541,0,2.75,s*.67,3.6,.18,1.65,0,.54,s>0?0:Math.PI)
  }
  cylinder('wood',wood,0,1.9,0,.15,3.48,.15,half)
  cylinder('plaster',0xb58c54,0,1.9,0,.24,.68,.24,half)
  cylinder('plaster',0xb58c54,0,1.2,.09,.032,1.34,.032)
  box('wood',dark,0,3.14,0,3.75,.14,.21)
}

function vessel(b, shape, frame) {
  const {cylinder, ball, ring} = b
  if (shape===628) {
    cylinder('polished',0x9b542f,0,.12,0,.26,.214,.26)
    for (const y of [.028,.184,.226]) ring('brass',gold,0,y,0,.296,.296,.079,0,half)
    cylinder('iron',0x39241e,0,.228,0,.217,.009,.217)
    ring('brass',0xe9b760,.143,.126,0,.15,.17,.193)
    for (let n=0;n<12;n++) ball('brass',gold,.129*Math.sin(n*.524),.147,.129*Math.cos(n*.524),.017,.021,.017)
    b.shade(0,0,0,.47,.43)
    return
  }
  const weight=.63, y=weight*.43
  cylinder('wood',wood,0,y,0,weight,y*2,weight)
  cylinder('iron',iron,0,y*1.91,0,weight*1.03,.036,weight*1.03)
  cylinder('iron',frame?0x4e7977:0x31221d,0,y*1.94+.012,0,weight*.86,.03,weight*.86)
  cylinder('iron',iron,0,.062,0,weight*1.03,.045,weight*1.03)
  ring('iron',iron,0,y*1.6,0,weight*1.17,weight*1.5,.21)
  b.shade(0,0,0,weight*1.7,weight*1.7)
}

function drawers(b,w,height) {
  b.box('wood',dark,0,height/2,0,w,height,.58)
  for (let i=0;i<4;i++) {
    const y = i*height*.25
    b.box('wood',wood,0,y,0,w+.04,.063,.96)
    b.box('wood',wood,0,y+height*.125,0,w-.08,height*.216,.9)
    for (const s of sides) b.box('iron',gold,0,y+height*.125,s*.49,w*.18,.05,.072)
  }
  b.box('wood',wood,0,height,0,w+.04,.071,.96)
}

// The west fixture shares a tile with walls on both floors. The east
// one hangs two tiles short of the wall, directly under the stone deck.
// Fit the cup to the incident ray in core-beams, even before a lens arrives.
export function coreSconce(b,o,lights){
  const west=o.x===2208,dir=west?1:-1,back=west?-.235:-.69
  const bronze=0xa16a32,black=0x302533
  b.origin(o.x+dir*.69,o.z*.5,o.y,dir*half)
  if(!west){
    b.cylinder('forged',black,0,1.961,back,.371,.087,.371)
    b.cylinder('brass',bronze,0,1.911,back,.295,.035,.295)
    b.tower('forged',iron,0,1.413,back,.085,1,.085)
    for(const h of [1.089,1.262,1.835])b.cylinder('brass',gold,0,h,back,.133,.063,.133)
  }
  b.beam('forged',black,0,.583,back,.349,.981,.099)
  b.block('brass',bronze,0,.577,back+.055,.297,.854,.031)
  b.block('forged',iron,0,.579,back+.08,.243,.767,.034)
  b.beam('forged',iron,0,.446,back*.5,.097,.087,-back+.077)
  prismLine(b,'brass',bronze,[0,.17,back+.084],[0,.448,0],.07)
  b.tower('brass',bronze,0,.528,0,.149,.158,.149)
  b.cylinder('forged',black,0,.622,0,.233,.082,.233)
  b.cylinder('brass',bronze,0,.689,0,.339,.077,.339)
  b.cylinder('brass',gold,0,.734,0,.374,.029,.374)
  b.cylinder('forged',black,0,.752,0,.319,.029,.319)
  if(b.near){
    for(const h of [.218,.934])for(const s of sides)
      b.rock('brass',gold,s*.105,h,back+.096,.036,.037,.043)
    b.ring('brass',gold,0,.861,back+.103,.168,.168,.143)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      b.rock('brass',gold,.17*Math.sin(a),.686,.17*Math.cos(a),.041,.052,.042)
    }
  }
  if(o.shape!==435)return
  // Keep the optical axis through the bright centre of the flame.
  b.fire('flame',0xff9f29,0,.743,0,1.85,1.21,1.85)
  b.ball('flame',0xffe99a,0,.87,0,.145,.148,.145)
  for(const s of sides){
    b.fire('flame',0xf66d14,s*.077,.748,0,1.19,.829+s*.113,1.31,.217*s)
    b.panel('aura',0xffffff,0,.87,0,1.58,1.58,1,0,0,s*half)
  }
  b.panel('aura',0xffffff,0,.87,0,1.58,1.58,1)
  lights.push([...b.point(0,.87,0),1.9])
}

function candle(b, o, lit, close) {
  const variant = Math.sin((o.x??0)+.593*(o.y??0))
  if (!b.near) {
    b.cylinder('brass',0xa76b31,0,.273,0,.082,.52,.082)
    b.cylinder('iron',ceramic,0,.651,0,.11,.25,.11)
    if (lit) b.cone('flame',0xff9c21,0,.87,0,.112,.209,.11)
    return
  }
  b.candlestick('brass',0xa76b31,0,0,0,1,1,1)
  b.wax('iron',0xf1dec3,0,0,0,1,1,1)
  b.cylinder('iron',0x25130e,0,.784,0,.013,.057,.013)
  if (close) {
    for (const [level,width] of [[.051,.32],[.185,.139],[.409,.138],[.541,.319],[.587,.142]]) {
      b.ring('brass',0xc09857,0,level,0,width,width,.104,0,half)
    }
    for (let i=0;i<7;i++) {
      const a = i*.897+variant, h=.032+.06*Math.cos(i*4)**2
      const x=.052*Math.cos(a), z=.052*Math.sin(a)
      b.ball('iron',0xe8c590,x,.77-h/2,z,.021,h,.021)
    }
  }
  b.shade(0,0,0,.88,.88)
  if (!lit) return
  b.fire('flame',0xff9c21,0,.79,0,1,.97+variant*.12,1,0,0,variant*3)
  b.ball('flame',0xffed9f,0,.844,0,.092,.089,.092)
  b.panel('aura',0xffffff,0,.03,0,1.54,1.54,1,0,-half)
  for (let i=0;i<4;i++) b.panel('aura',0xffffff,0,.862,0,1.04,1.04,1,0,0,i*half)
}

function stain(b, o) {
  const hash = Math.cos(o.x*161+o.y*193)
  const size = o.frame>=24 ? .326 : .73+hash*.15
  const color = hash<0 ? 0x65160d : 0x49120d
  b.puddle('polished',color,0,.009,0,size,size*.78,1,0,-half,hash*6)
  if (!b.near) return
  for(let i=0;i<6;i++) {
    const x = Math.cos(hash+i*23)*size*.41, z=Math.sin(i*3+hash)*size*.43
    const s = size*(.19-.028*i)
    b.puddle('polished',color,x,.01+i*.001,z,s,s*1.3,1,0,-half,i)
  }
}

// Turning a ship can set bit 5 even on loose cargo. These builders use
// exact frame numbers. Resolve the art on a copy so the usecode and quest
// checks keep the original ID, frame and quality. The footprint already
// carries the rotated width and depth.
const reflected=new Set([286,726,730,771,815,827,921,981,987,992,999])
export function modelItem(o) {
  return o.frame>=32&&o.frame<64&&reflected.has(o.shape)?{...o,frame:o.frame-32}:o
}

// A placed paralyze bolt has its own stationary frame. The sixteen
// directional frames start at eight, clockwise from north.
function paralyze(b,frame) {
  const f=frame&31
  if (f && (f<8 || f>23)) return
  const yaw=(f ? 8-f : 0)*Math.PI/8
  b.origin(...b.point(0,0,0),frame&32 ? -half-yaw : yaw)
  const lilac=0x7c43f7,ice=0xc59aff,violet=0x4517b8
  b.foliage('flame',ice,0,.264,-.176,.154,.159,.501)
  b.spire('flame',lilac,0,.264,.156,.106,.559,.106,0,half)
  for (let i=0;i<3;i++) {
    const z=.028+.088*i,size=.309-i*.067
    b.ring('flame',i?lilac:violet,0,.264,z,size,size,.086,0,.132*i)
  }
  if (!b.near) return
  for (let i=0;i<12;i++) {
    const a=i*2.4,r=.074+.094*Math.cos(i*2.71)**2
    b.foliage('flame',i%3?lilac:ice,r*Math.cos(a),.264+r*Math.sin(a),i*.051-.192,.024,.025,.074)
  }
}

export function furnish(b, o, name, w, h, d, state, objects) {
  o=modelItem(o)
  const stone=objects&&!state?.map&&dragonLoot(o)
  if(stone)b=restLoot(b,stone)
  const {box, cylinder, shade, ball, rock, ring} = b
  const {shape:s,frame:f} = o
  if (s===688) return // All 32 frames of the kitchen marker are empty.
  if (s===408) return paralyze(b,f)
  if (s===258 || s===434) return storeCask(b,o)
  if (s===949) return windlass(b,f&31)
  if (s===293 || s===849 || s===483) return townProp(b,o,s===483?'rug':'tapestry',w,h,d,objects)
  if (moveableLight(b,o)) return
  if (isBedroll(o)) return bed(b,o,name,w,h,d)
  if (containerProp(b,o)||wildProp(b,o)||dungeonProp(b,o)||wallDisplay(b,o,objects)) return
  if (instrument(b,o)||fixture(b,o,w,h)||statuary(b,o)||machinery(b,o,w,h,d)||carriage(b,o,w,h,d,objects)) return
  if (s===724) return icon(b)
  if (s===888) return ferryPart(b,o)
  if (s===283 && !state?.map && mintDesk(b,o)) return
  if ((s===689 || s===690 || s===745) && musicHall(b,o)) return
  if (hearth(b,o,w,h,d)||smithy(b,o,w,h,d)||!state?.map&&castleWell(b,o)) return
  const shift=objects&&hoardOffset(o)
  if (shift) b.origin(o.x+shift[0],o.z*.5,o.y+shift[1])
  if (etherGem(b,o)||treasure(b,o,objects)) return
  if (caddellite(b,o)) return
  if (textileGoods(b,o)) return
  if (studyProp(b,o)) return
  if (s===404) return honeycomb(b,o,h)
  if (s===667) return cobweb(b,o)
  if (s===278||s===377||s===616||s===642) {
    const rest=tableSetting(o,objects)
    if(rest)b.origin(o.x+(rest.dx||0),rest.base,o.y,rest.yaw)
  }
  if (s===377) return provision(b,f)
  if (s===863) return kitchenItem(b,f)
  if (s===838 && !(f&31)) return stageCostume(b)
  if (s===999 && f===4) return abbeyBouquet(b)
  if (s===827 && f>=0 && f<4) return bandage(b,f)
  if (s===649) return venomVial(b,f)
  if (s===718) return pedestal(b,f===1)
  if (s===729) return crystalBall(b)
  if (nurseryProp(b,o,objects)) return
  if (s===898) return altar(b,f&1)
  if (s===990) return darkCore(b)
  if (s===955 && f>=7 && f<=10) return talisman(b,f)
  if (s===726 && f<2) return lens(b,f===1,o)
  if (skaraProp(b,o)) return
  if (sageProp(b,o)) return
  if (prismwork(b,o)) return
  if (portableArmour(b,o)) return
  if (portable(b,o,!!objects)) return
  if (portableGear(b,o)||furnitureProp(b,o)||curio(b,o)||clothProp(b,o)||householdProp(b,o)) return
  if (s===756) return floorScatter(b,o)
  if (s===681||s===715||s===819||s===923||s===984) return townProp(b,o,name,w,h,d)
  const close = !state || Math.abs(o.x-state.x)+Math.abs(o.y-state.y)<26
  if (/^surf$|^waves$|^water$|^bubbles$|^delta$|^egg$|^path$/.test(name)) return
  if (name==='mountain' && o.z>=5) {
    // Surface peaks are drawn by buildCrags. In a dungeon their underside
    // is a ceiling, often directly above a raised floor or puzzle.
    box('masonry',0x847569,0,h/2,0,w,h,d)
    if (close) for(let i=0;i<4;i++) {
      rock('plaster',0x635c56,Math.sin(f*11+i*3.4)*w*.28,.077,Math.cos(f*16+i*2)*d*.29,
        w*.43,.28,d*.39,0,0,i*.45)
    }
  } else if (s===341 || s===342 || s===343 || s===389) {
    // Fixed rocks and boulders also form reefs. Keep both stones inside
    // the long and short axes of the footprint, including mirrored frames.
    const turn=.08*Math.sin(f*2.4)
    rock('plaster',f%2?0x776e62:0x95897c,0,h*.32,0,w,h*1.42,d,0,0,turn)
    rock('plaster',0x726d62,-w*.24,h*.18,d*.07,w*.49,h,d*.81,0,0,-turn)
    shade(0,0,0,w,d)
  } else if (s===203 || /rock|mountain|boulder|cavern/.test(name)) {
    const mountain = name==='mountain', height = mountain ? Math.max(h,3.6) : Math.max(.23,h)
    const size = o.movable || s===203 ? .45 : 1.1
    rock('plaster',f%2?0x776e62:0x95897c,0,height*.28,0,w*size,height*1.42,d*size,0,0,f*.03)
    if (mountain || w>=2) rock('plaster',0x726d62,-w*.29,height*.18,.16,w*.58,height,d,0,0,.15)
    shade(0,0,0,w*1.6,d*1.6)
  } else if (s===912) {
    stain(b,o)
  } else if (s===201) {
    for (let i=0;i<5;i++) rock('plaster',i%2?0x91724b:0x64503b,Math.sin(i*14)*.23,.086,Math.cos(i*28)*.25,.33,.22,.32,0,0,i*3)
    shade(0,0,0,1.2,1.2)
  } else if (s===641) {
    b.ring('brass',gold,-.15,.032,0,.24,.21,.24,0,half)
    b.ring('brass',gold,-.15,.032,0,.12,.159,.18,0,half)
    cylinder('brass',gold,.079,.029,0,.05,.389,.05,half)
    for (const x of [.13,.163,.225]) box('brass',gold,x,.028,.055,.028,.038,.113)
    for (const x of [.017,.076]) cylinder('brass',gold,x,.033,0,.069,.019,.069,half)
    b.ball('flame',0xe59d30,-.16,.048,0,.052,.032,.032)
    b.panel('aura',0xffffff,0,.016,0,.83,.83,1,0,-half)
  } else if (s===873 || name.includes('table') || name==='desk' || name==='seat' || name==='chair') {
    const seat = w===1, top = seat ? .5 : h
    if (seat) b.origin(...b.point(0,0,0),(s===292||s===873 ? 2-f%4 : f%4)*half)
    if (s===407 || s===964&&f===1) tableInlay(b,w,top,d,s===407)
    else if (!b.near || seat) box('wood',wood,0,top-.08,0,w-.16,.16,d-.16)
    else {
      // Keep the surface at its authored lift so a dropped cup sits on it.
      const count=Math.max(2,Math.round(d/.46)), pitch=(d-.16)/count
      b.beam('wood',dark,0,top-.122,0,w-.222,.074,d-.22)
      for (let i=0;i<count;i++)
        b.beam('wood',[0xac7950,0xa5744d,0x936143,0xa26a45][(i+f)%4],
          0,top-.059,(i+.5-count/2)*pitch,w-.16,.118,pitch-.005)
    }
    for (const x of sides) for (const z of sides) {
      const px=x*(w*.5-.22),pz=z*(d*.5-.22)
      box('wood',dark,px,top*.5-.04,pz,.12,top-.12,.12)
      if (b.near) {
        shade(px,0,pz,.62,.62)
        if(!seat && top>.62) {
          b.ball('wood',wood,px,top*.52,pz,.213,.225,.213)
          for(const y of [.255,top-.353]) cylinder('wood',0xac7548,px,y,pz,.21,.043,.21)
        }
      }
    }
    if (seat) {
      for (const x of sides) box('wood',dark,x*.32,.8,-.33,.082,.72,.092)
      box('wood',wood,0,1,-.35,.8,.22,.12)
      if (b.near) {
        const upholstered = f>=4 && s===873
        if (upholstered) {
          box('plaster',covers[(f>>2)%5],0,.519,0,.743,.101,.694)
          box('plaster',covers[(f>>2)%5],0,.783,-.326,.565,.418,.075)
        } else {
          for (const t of [-1,0,1]) b.block('wood',wood,t*.162,.72,-.33,.063,.459,.059)
        }
        for (const t of sides) {
          b.block('wood',wood,t*.279,.183,0,.071,.071,.613)
          b.ball('brass',gold,t*.32,1.15,-.33,.083,.104,.083)
        }
      }
    } else {
      for (const x of sides) box('wood',dark,0,top-.18,x*(d*.5-.16),w-.31,.12,.11)
      if (b.near && top>.62) {
        for(const t of sides) {
          b.block('wood',wood,t*(w*.5-.219),.226,0,.088,.117,d-.36)
          for(const u of sides) {
            b.block('wood',wood,t*(w*.5-.22),.135,u*(d*.5-.22),.184,.237,.184)
            b.block('wood',dark,t*(w*.5-.22),top-.243,u*(d*.5-.22),.255,.233,.256)
          }
        }
        b.block('wood',dark,0,.239,0,w-.41,.111,.146)
        if(name==='desk') for (const t of sides) {
          b.block('boards',wood,t*w*.29,top*.44,0,w*.289,top*.844,d-.271)
          for(let i=0;i<3;i++) {
            b.block('wood',dark,t*w*.29,top*(.21+i*.226),0,w*.242,top*.201,d-.22)
            b.block('brass',gold,t*w*.29,top*(.21+i*.226),0,.19,.036,d-.14)
          }
        }
      }
    }
    shade(0,0,0,w*1.7,d*1.7)
  } else if (brassCandelabra(o)) {
    candelabrum(b,s===338)
  } else if (s===336 || s===338 || s===997 || s===435 || s===481 || s===535) {
    candle(b,o,s===338 || s===435,close)
  } else if (s===1023) {
    for (let i=0;i<3;i++) {
      const y=i===2 ? .84 : .281
      const x=i===2 ? .043 : i===0 ? -.61 : .61
      b.beam('straw',0xd2aa66,x,y,0,1.17,.57,1.8,0,0,.01*i)
      for (const t of sides) box('wood',dark,x,y,t*.46,1.185,.594,.027)
    }
    shade(0,0,0,w+1,d+1)
  } else if (s===470) waterWell(b)
  else if (name==='pillar') {
    b.tower('plaster',0xcfc6b4,0,h/2,0,d*.78,h,d*.78)
    for(const y of [.11,h-.11]) {
      b.tower('stone',0xb2aba0,0,y,0,d,.22,d)
      b.tower('plaster',ceramic,0,y<h/2 ? y+.17 : y-.17,0,d*.91,.121,d*.91)
    }
  } else if (s===740) {
    box('wood',dark,1.79,.73,0,.08,.48,.08)
    cylinder('iron',iron,1.91,.53,0,.072,.31,.072,half)
  } else if (s===232 || s===222 || s===248) pennant(b,o,objects)
  else if ([628,810,803].includes(s)) vessel(b,s,f)
  else if (s===616 || name.includes('bottle')) {
    const glass = [0x3e7958,0xaa5021,0x347562,0x8f3439,0x305778][f%5]
    cylinder('polished',glass,0,.13,0,.185,.236,.185)
    ball('polished',glass,0,.24,0,.185,.137,.185)
    cylinder('polished',glass,0,.32,0,.074,.184,.074)
    cylinder('polished',glass,0,.399,0,.094,.03,.094)
    cylinder('wood',0xb47c51,0,.43,0,.061,.046,.061)
    cylinder('plaster',0xf8dda2,0,.138,0,.19,.119,.19)
    for(const y of [.082,.19,.37])cylinder('brass',gold,0,y,0,y<.25?.193:.078,.012,y<.25?.193:.078)
    cylinder('polished',0x9d1c18,0,.144,.094,.05,.012,.05,0,half)
  } else if (s===717) {
    const diameter=tableSetting(o,objects)?.width||.51
    cylinder('plaster',ceramic,0,.04,0,diameter,.051,diameter)
    ring('iron',gold,0,.071,0,diameter-.02,diameter-.02,.05,0,half)
  } else if (/apple|pear|peach|orange/.test(name)) {
    const color = name.includes('apple')?0xc6271a:name.includes('pear')?0x9ab038:0xf38129
    ball('polished',color,0,.134,0,.284,.262,.283)
    for(let i=0;i<5;i++)ball('polished',color,.046*Math.sin(i*1.257),.174,.046*Math.cos(i*1.257),.201,.201,.201)
    cylinder('wood',dark,.011,.291,0,.017,.104,.017,-.29)
    ball('iron',0x64912d,-.043,.307,0,.137,.026,.076,-.23,.27)
    shade(0,0,0,.53,.46)
  } else if (name.includes('bread') || name.includes('rolls')) {
    ball('plaster',0xb86625,0,.096,0,.46,.21,.32)
    for (const x of [-.126,0,.126]) {
      ball('plaster',0xd68b39,x,.121,0,.198,.183,x===0?.32:.264,0,0,.32)
      ball('plaster',0xf9c666,x,.196-Math.abs(x)*.07,0,.037,.039,.16,0,0,.32)
    }
    shade(0,0,0,.73,.52)
  } else if (s===677 || s===802 || s===801 || /sack|bag|pack/.test(name)) {
    const scale = s===677 ? 1 : .52
    ball('wood',s===677?0xd0a76c:wood,0,.34*scale,0,.91*scale,.74*scale,.69*scale)
    cylinder('wood',dark,0,.65*scale,0,.33*scale,.13*scale,.25*scale)
    rock('wood',0xc1945f,0,.78*scale,0,.42*scale,.24*scale,.31*scale)
    shade(0,0,0,scale*1.5,scale*1.5)
  } else if (s===937 || name.includes('ring') || name.includes('jewel')) {
    ring('iron',gold,0,.035,0,.28,.27,.26,0,half)
    rock('flame',0x71cdba,.12,.055,0,.09,.08,.09)
  } else if (s===644 || name.includes('coin')) {
    cylinder('iron',gold,0,.06,0,.23,.12,.23)
  } else if (name.includes('book') && s!==858 && s!==919) {
    box('plaster',ceramic,0,.071,0,.39,.09,.53)
    for (const t of sides) box('plaster',covers[f%5],0,.071+t*.054,0,.45,.021,.56)
  } else if (s===797 || name.includes('scroll') || name.includes('map')) {
    box('plaster',0xe1c297,0,.026,0,.46,.023,.56)
    for (const t of sides) cylinder('plaster',ceramic,0,.071,t*.25,.104,.5,.104,half)
    for (let i=0;i<6;i++)box('iron',0x69482f,-.035,.039,-.132+i*.038,i===5?.16:.294,.003,.009)
    cylinder('polished',0xb32219,.131,.046,.112,.102,.025,.102)
    ring('brass',gold,.131,.062,.112,.063,.063,.025,0,half)
  } else if (name==='bed' || name.includes('futon')) {
    bed(b,o,name,w,h,d)
  } else if (s===858 || s===919) shelf(b,w,h,f)
  else if (s===416 || s===679 || s===406) drawers(b,w,h)
  else if (/rug|carpet/.test(name)) {
    box('plaster',covers[f%5],0,.016,0,w,.027,d)
    for (const t of sides) {
      box('plaster',gold,t*(w*.5-.11),.037,0,.072,.013,d-.14)
      box('plaster',gold,0,.037,t*(d*.5-.11),w-.14,.013,.072)
    }
  } else if (/painting|mirror|tapestry|banner|curtain/.test(name)) {
    box('wood',dark,0,h*.5,0,w*.77,h,.12)
    box('plaster',covers[f%5],0,h*.5,0,w*.73,h*.88,.14)
    box('plaster',gold,0,h*.5,0,h*.41,h*.41,.16,Math.PI*.25)
  } else if (/stove|fireplace|firepit/.test(name)) {
    box('stone',0x948476,0,h/2,0,w,h,d)
    box('iron',iron,0,h*.5,0,w*.69,h*.69,d+.04)
    box('iron',0x6f6359,0,h-.05,0,w+.05,.1,d+.09)
    if (s!==986) box('flame',0xe97b38,0,h*.29,0,w*.5,.105,d+.071)
  } else if (s===950) {
    for (const t of sides) box('wood',wood,t*w*.32,.44,0,.21,.88,.72)
    cylinder('iron',iron,0,.7,0,.16,w,.16,half)
    cylinder('wood',wood,0,.7,0,.62,w*.54,.62,half)
    ring('iron',iron,w*.47,.7,0,1.17,1.17,.52,0,0,half)
    for (const angle of [0,.78,1.57,2.36]) box('wood',wood,w*.47,.7,0,.07,1.18,.07,0,angle)
  } else if (/barrel|cask|keg/.test(name)) {
    const width = d*.84
    cylinder('wood',wood,0,h/2,0,width,h,width)
    for (const y of [.12,.82]) cylinder('iron',iron,0,y*h,0,width+.054,.09,width+.054)
  } else if (/gate|field|portal/.test(name) && !o.solid) {
    ring('flame',0x72b6e8,0,1.28,0,w*.69,2.65,.53)
    b.panel('aura',0xffffff,0,1.26,0,w,2.6)
  } else if (s===522 || s===800 || s===804) {
    // A container flag controls looting. Only these sprites depict wooden storage.
    chest(b,w,d,h,s!==804,o)
  } else if (o.movable || o.container || !o.solid) {
    // Keep unknown scenery and custom mod objects visible.
    const scale = Math.min(w,2)*.34
    rock('plaster',covers[s%5],0,scale*.4,0,scale,scale*.79,scale*.68)
    box('iron',gold,0,scale*.45,0,scale*.14,scale*.74,scale*.66)
    shade(0,0,0,scale*1.7,scale*1.5)
    return false
  } else {
    // Preserve the footprint of an unknown solid without suggesting loot.
    rock('plaster',0x827a6f,0,h*.45,0,w*.92,h,d*.92)
    return false
  }
}
