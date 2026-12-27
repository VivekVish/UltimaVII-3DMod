import {ExtrudeGeometry,LatheGeometry,Shape,Vector2} from './lib/three.module.min.js'

const {PI,sin,cos}=Math, half=PI/2, sides=[-1,1]
const walnut=0x56301e, oak=0x986037, honey=0xcd8a44, ebony=0x281c1b
const iron=0x43414a, steel=0x858998, silver=0xc9d4dc, black=0x1b1820
const brass=0xb17832, gold=0xf1c66b, red=0x993628, linen=0xe8d6b3

// Reuse the cut profiles in the world worker, pack and inspection studio.
function cut(path,depth,bevel=.01){
  const face=new Shape(path.map(([x,y])=>new Vector2(x,y)))
  return new ExtrudeGeometry(face,{depth,bevelEnabled:bevel>0,bevelSegments:2,
    bevelThickness:bevel,bevelSize:bevel}).translate(0,0,-depth/2)
}
const turn=path=>new LatheGeometry(path.map(([r,y])=>new Vector2(r,y)),24)
let barrel,rim,blade,door,runner,horse,plinth

// Knights' Bridge has opposing sets and one low, pushable treasure.
function bridge(b,f){
  if(f===2){
    b.shade(0,0,0,2.62,1.96)
    b.box('wood',walnut,0,.37,0,1.84,.74,1.23)
    b.cylinder('wood',honey,0,.699,0,1.219,1.828,1.219,half)
    b.block('brass',brass,0,.701,0,1.89,.099,1.281)
    for(const s of sides){
      b.cylinder('brass',gold,s*.65,.699,0,1.29,.11,1.29,half)
      for(const t of sides)b.block('brass',brass,s*.65,.365,t*.622,.112,.729,.052)
    }
    b.box('brass',gold,0,.677,.681,.31,.31,.075,PI/4)
    b.rock('polished',red,0,.677,.747,.209,.209,.114)
    return
  }
  const stone=f?0x373643:0xe7dac3, edge=f?0x868494:0xa48a6a
  b.shade(0,0,0,3.39,3.39)
  plinth??=turn([[0,0],[1.16,0],[1.16,.14],[1.07,.23],[.983,.24],[.983,.36],
    [1.01,.4],[.96,.47],[.75,.54],[.57,.84],[.55,.93],[.75,.97],[.75,1.14],[0,1.14]])
  b.primitive(plinth)('polished',stone,0,0,0,1,1)
  for(const y of [.28,1.029])b.cylinder('brass',brass,0,y,0,y<1?2.046:1.567,.068,y<1?2.046:1.567)
  // A heavy carved neck, swept mane, tapered nose and paired ears.
  b.primitive(horseHead())('polished',stone,-.21,1.163,0,2.22,2.22,2.22)
  for(let j=0;j<7;j++)
    b.ball('polished',edge,-.726+.013*j*j,1.404+.261*j,0,.428,.541,.81,-.29)
  for(const s of sides){
    b.spire('polished',stone,.314,3.245,s*.22,.32,.494,.263,.282)
    b.ball('brass',gold,.534,2.758,s*.386,.163,.156,.086)
    b.ball('iron',black,1.077,2.231,s*.384,.136,.103,.073)
  }
}

function podium(b,f){
  const wide=f<2, w=wide?1.826:.935, d=wide?.927:1.795
  b.shade(0,0,0,w+.61,d+.569)
  b.box('wood',walnut,0,.074,0,w,.148,d)
  b.block('brass',brass,0,.154,0,w-.083,.033,d-.083)
  b.box('wood',oak,0,.509,0,w-.337,.693,d-.309)
  b.block('linen',red,0,.49,d/2-.143,w-.466,.565,.037)
  for(const s of sides){
    const x=s*(w*.5-.193)
    for(const t of sides){
      b.tower('wood',walnut,x,.49,t*(d*.5-.151),.164,.714,.164)
      for(const y of [.226,.764])b.tower('brass',brass,x,y,t*(d*.5-.151),.194,.072,.194)
    }
    b.block('brass',gold,0,.49+s*.097,d/2-.113,.136,.136,.025,PI/4)
  }
  // A low retaining lip on the speaker's side, below the book lift.
  const slope=-.116/d
  b.box('wood',walnut,0,.834,0,w-.07,.102,d-.07,0,slope)
  b.block('brass',brass,0,.889,0,w,.034,d,0,slope)
  b.box('wood',honey,0,.942,0,w,.098,d,0,slope)
  b.block('linen',0x386454,0,.991,0,w-.162,.012,d-.163,0,slope)
  b.box('wood',walnut,0,.977,.091-d/2,w-.151,.114,.061,0,slope)
  for(const s of sides){
    b.block('brass',gold,s*(w*.5-.136),.998,0,.013,.007,d-.228,0,slope)
    b.block('brass',gold,0,.998-.043*s,s*(.136-d*.5),w-.272,.007,.013,0,slope)
  }
}

// The bore is turned back into the flared lip, leaving a real recess in
// the casting. Axis +Z is south, the direction of native cannon frame 2.
function cannon(b){
  barrel??=turn([[0,-1.436],[.13,-1.436],[.169,-1.349],[.137,-1.199],
    [.363,-1.104],[.411,-.984],[.411,-.849],[.384,-.81],[.36,-.237],[.334,-.147],
    [.26,1.195],[.278,1.291],[.349,1.457],[.35,1.541],[.331,1.581],
    [.202,1.581],[.188,1.537],[.188,.181],[0,.181]])
  b.shade(0,0,0,2.95,3.848)
  b.primitive(barrel)('forged',iron,0,.796,.202,1,1,1,0,half-.093)
  rim??=turn([[.392,-.5],[.5,-.5],[.5,.5],[.392,.5],[.392,-.5]])
  for(const [z,r] of [[-1.02,.852],[-.824,.82],[-.238,.756],[.648,.633],[1.278,.603],[1.495,.73]])
    b.primitive(rim)('brass',brass,0,.796+.093*z,.202+.996*z,r,.043,r,0,half-.093)
  b.cylinder('iron',black,0,.849,.769,.379,.024,.379,0,half-.093)
  b.cylinder('forged',iron,0,.76,.059,.227,1.348,.227,half)
  for(const s of sides){
    b.box('wood',walnut,s*.489,.352,-.492,.223,.211,2.54)
    b.box('wood',oak,s*.489,.567,-.122,.212,.389,1.64)
    b.box('wood',oak,0,.338,s*.648-.599,1.08,.175,.252)
    b.tower('brass',gold,s*.677,.76,.059,.154,.064,.154,half)
    for(const t of sides){
      // Spoked carriage wheels with iron tyres and capped hubs.
      const x=s*.726,z=t*.928-.373
      b.ring('forged',iron,x,.311,z,.622,.622,1.018,0,0,half)
      b.ring('wood',oak,x,.311,z,.552,.552,1.128,0,0,half)
      for(let i=0;i<4;i++)b.block('wood',honey,x,.311,z,.084,.497,.064,0,i*PI/4)
      b.cylinder('wood',walnut,x,.311,z,.204,.287,.204,half)
      b.tower('brass',brass,s*.88,.307,z,.14,.052,.14,half)
    }
  }
}

function keg(b){
  b.shade(0,0,0,1.31,1.28)
  b.cask('wood',honey,0,0,0,.831,.92,.831)
  for(const [y,d] of [[.059,.763],[.213,.834],[.716,.834],[.867,.76]])
    b.cylinder('forged',iron,0,y,0,d,.058,d)
  b.cylinder('wood',oak,0,.897,0,.67,.015,.67)
  for(let i=-2;i<=2;i++)b.block('wood',walnut,0,.906,.112*i,.64-i*i*.041,.008,.009)
  b.cylinder('wood',walnut,.111,.926,.051,.125,.079,.125)
  b.cylinder('linen',linen,.161,.999,.058,.052,.165,.052,-.77)
  b.ball('iron',black,.219,1.056,.058,.053,.061,.048)
  // Crossed powder warning stencilled on both sides.
  for(const s of sides){
    b.cylinder('iron',red,0,.464,s*.392,.338,.064,.338,0,half)
    for(const t of sides)b.block('linen',linen,0,.463,s*.426,.051,.266,.019,t*PI/4)
  }
}

function saw(b){
  if(!blade){
    const path=[[-1.15,.128],[1.15,.128],[1.15,-.02]]
    for(let i=20;i>=-20;i--){
      const x=i*.055,y=.083*x*x-.123
      path.push([x+.025,y],[x-.008,y-.071],[x-.025,y])
    }
    blade=cut(path,.025,0)
  }
  b.shade(0,0,0,2.979,1.41)
  b.primitive(blade)('polished',steel,0,.093,0,1,1,1,0,-half)
  b.block('polished',silver,0,.107,-.108,2.271,.006,.035)
  for(const s of sides){
    b.cylinder('wood',oak,1.196*s,.092,0,.127,.867,.127,0,half)
    b.cylinder('forged',iron,1.196*s,.092,0,.171,.192,.171,0,half)
    b.block('forged',iron,1.102*s,.09,-.045,.207,.074,.157)
    b.cylinder('brass',gold,1.077*s,.128,-.044,.062,.028,.062)
    for(const t of sides)b.ball('wood',honey,1.196*s,.092,t*.421,.167,.164,.139)
  }
}

function maiden(b,f){
  const open=!f
  b.origin(...b.point(0,0,open?-.357:0))
  const arch=[[-.552,0],[.552,0],[.629,1.596],[.557,1.818],[.303,2.116],[0,2.194],
    [-.303,2.116],[-.557,1.818],[-.629,1.596]]
  door??=cut(arch,.121,.023)
  b.shade(0,0,0,2.193,2.113)
  b.box('wood',walnut,0,.088,-.14,1.57,.176,1.211)
  b.primitive(door)('forged',iron,0,.171,-.646,1,1,1)
  for(const s of sides){
    b.box('wood',oak,s*.593,.978,-.167,.139,1.643,.963,-s*.041)
    b.box('wood',oak,s*.454,1.977,-.167,.158,.529,.963,s*.704)
    b.box('wood',oak,s*.157,2.268,-.167,.151,.368,.963,s*1.299)
    for(const y of [.377,1.647])b.block('forged',iron,s*.608,y,-.168,.213,.12,.991)
  }
  // The two poses share a hinge pin. The closed panel presents a cast
  // mask, the opened one reveals the reverse of the panel and its studs.
  b.cylinder('brass',brass,-.63,1.022,.398,.104,1.723,.104)
  if(open){
    for(let i=0;i<6;i++)for(const s of sides)
      b.spire('polished',steel,.251*s,.412+.284*i,-.425,.127,.328,.127,0,half)
    b.origin(...b.point(-.63,0,1.028),-half)
  }else b.origin(...b.point(0,0,.398))
  b.primitive(door)('wood',walnut,0,.171,0,1,1,1)
  for(const y of [.376,.911,1.643]){
    b.box('forged',iron,0,y,.095,1.215,.11,.056)
    for(const s of sides)for(const x of [.267,.513]){
      b.ball('brass',brass,s*x,y,.129,.062,.062,.043)
      if(open)b.spire('polished',silver,s*x,y,-.229,.139,.322,.139,0,-half)
    }
  }
  b.ball('brass',brass,0,1.93,.102,.575,.667,.351)
  for(const s of sides){
    b.ball('iron',black,s*.109,1.997,.265,.149,.049,.051,s*.294)
    b.block('brass',gold,s*.107,2.039,.275,.153,.038,.026,s*.341)
  }
  b.cone('brass',gold,0,1.931,.283,.109,.192,.096)
  b.ring('brass',gold,0,1.711,.282,.213,.248,.166)
}

function rack(b,f){
  b.shade(0,0,0,5.238,2.36)
  for(let j=-3;j<=3;j++)b.box('wood',j%2?oak:0xa36c3f,0,.609,j*.204,3.417,.157,.201)
  for(const s of sides){
    b.box('wood',walnut,0,.556,.749*s,4.384,.271,.175)
    for(const t of sides){
      b.box('wood',oak,1.644*s,.294,.749*t,.191,.588,.175)
      b.box('forged',iron,1.644*s,.103,.749*t,.219,.107,.21)
    }
    b.cylinder('wood',walnut,s*1.891,.681,0,.326,1.831,.326,0,half)
    b.cylinder('brass',brass,1.891*s,.681,s*.938,.208,.052,.208,0,half)
    for(const t of sides){
      const z=t*.376
      for(let j=0;j<4;j++)
        b.cylinder('linen',0xbb935e,s*1.891,.681,z+.036*j-.06,.392,.031,.392,0,half)
      // A slack rope approaches the posts while the taut one reaches inwards.
      const reach=f?.598:1.136
      b.cylinder('linen',linen,s*(1.891-reach/2),.787,z,.036,reach,.036,half-.087*s)
      b.ring('forged',steel,s*(1.794-reach),.737,z,.274,.216,.266,0,half)
    }
    for(let j=0;j<3;j++)b.block('wood',honey,s*1.891,.681,-s*.862,.057,1.084,.064,j*PI/3+f*.51)
    b.cylinder('forged',iron,s*1.891,.681,-s*.862,.263,.129,.263,0,half)
  }
}

// Frame 0/8 is a bare canvas. The other seven frames progressively add
// a seascape, from the first wash of the coast to sunlight on the water.
function easel(b,f){
  const stage=f%8
  b.shade(0,0,0,1.264,1.067)
  b.box('wood',walnut,0,.856,-.239,.081,1.739,.084,0,.231)
  for(const s of sides){
    b.box('wood',oak,s*.211,.953,.114,.078,1.927,.076,s*.181,-.12)
    b.tower('brass',brass,s*.363,.139,.211,.103,.083,.105,0,-.12)
  }
  b.box('wood',walnut,0,1.447,.094,.841,.943,.069)
  b.box('wood',honey,0,.945,.152,.956,.085,.219)
  b.box('wood',oak,0,1.925,.133,.24,.077,.119)
  b.tower('brass',gold,0,1.925,.201,.066,.021,.066,0,half)
  b.block('linen',linen,0,1.446,.139,.822,.898,.037)
  if(!stage)return
  const paint=(color,x,y,w,h,z)=>b.block('linen',color,x,y,.158+z,w,h,.003)
  if(stage>=5){
    paint(0x637aa1,0,1.674,.791,.392,.001)
    b.cylinder('linen',0xffcc78,.199,1.734,.165,.155,.005,.155,0,half)
  }
  paint(stage>=3?0x397b8c:0xa5acb1,0,1.251,.791,.437,.004)
  if(stage>=2)for(const x of [-.259,-.043,.241])
    b.triangle('linen',stage>=4?0x475d72:0x69656d,x,1.468,.169,.264,.151-x*.24)
  if(stage>=4){
    for(let j=0;j<5;j++)paint(0x87bec0,.241*sin(13*j),1.18+j*.064,.217,.013,.014)
    b.triangle('linen',0x253b4b,-.234,1.029,.176,.315,.398)
  }
  if(stage>=6){
    paint(walnut,.074,1.258,.213,.034,.021)
    paint(walnut,.074,1.389,.015,.253,.021)
    b.triangle('linen',0xffefd6,.124,1.291,.184,.109,.194,.219)
  }
  if(stage===7)for(let j=0;j<6;j++)
    paint(0xffcf88,.208+.017*cos(12*j),1.089+j*.026,.118-j*.01,.012,.031)
}

function thumbscrews(b){
  b.shade(0,0,0,1.629,.643)
  for(const y of [.078,.246]){
    b.box('wood',oak,0,y,0,1.183,.151,.309)
    for(const s of sides)b.block('forged',iron,.488*s,y,0,.137,.154,.326)
  }
  for(const s of sides){
    const x=s*.49
    b.cylinder('forged',steel,x,.226,0,.083,.438,.083)
    for(let j=0;j<4;j++)b.cylinder('polished',silver,x,.34+j*.021,0,.098,.012,.098,.092)
    b.tower('brass',brass,x,.436,0,.136,.085,.136)
    for(const t of sides)b.ring('brass',gold,x+.079*t,.473,0,.144,.093,.153,t*.411)
    for(const t of sides)b.ball('brass',gold,x,.246,.174*t,.061,.061,.036)
  }
}

function horseHead(){
  return horse??=cut([[-.231,0],[-.217,.303],[-.203,.562],[-.139,.711],[.042,.845],
    [.219,.879],[.385,.805],[.453,.652],[.654,.477],[.609,.388],[.503,.363],
    [.318,.485],[.223,.493],[.249,.218],[.303,0]],.289,.026)
}

function rocker(b,f){
  // The native usecode advances 0 1 2 1 0 3 4 3 0. Roll the entire toy
  // on circular runners about a common centre of curvature.
  const radius=3.21,a=[0,-.093,-.186,.093,.186][f]
  const at=(draw,color,x,y,z,w,h,d,roll=0,pitch=0)=>
    draw(color===gold?'brass':'polished',color,
      x*cos(a)+(radius-y)*sin(a)-radius*a,radius+(y-radius)*cos(a)+x*sin(a),z,w,h,d,roll+a,pitch)
  if(!runner){
    const arc=r=>Array.from({length:25},(_,i)=>[r*sin((i-12)*.033),radius-r*cos((i-12)*.033)])
    runner=cut([...arc(radius-.014),...arc(radius-.102).reverse()],.112,.012)
  }
  b.shade(0,0,0,3.175,1.245)
  at(b.ball,linen,0,.694,0,1.433,.539,.55)
  at(b.primitive(horseHead()),linen,.409,.431,0,.951,.965,.927)
  at(b.ball,red,-.049,.928,0,.742,.153,.572)
  at(b.ball,walnut,-.071,.979,0,.671,.124,.429)
  at(b.cylinder,honey,.563,1.073,0,.076,.756,.076,0,half)
  for(let j=0;j<6;j++){
    at(b.ball,ebony,.204+.013*j*j,.807+j*.091,0,.137,.217,.305,-.4)
    at(b.ball,walnut,-.672-.085*j,.758-.063*j,0,.25,.137,.212,.683)
  }
  for(const s of sides){
    at(b.primitive(runner),honey,0,0,s*.282,1,1,1)
    at(b.spire,linen,.627,1.306,s*.089,.108,.169,.089,.312)
    at(b.ball,black,.737,1.141,s*.162,.072,.071,.037)
    at(b.ball,black,.969,.863,s*.156,.042,.03,.039)
    at(b.ball,gold,.563,1.073,s*.379,.092,.092,.093)
    at(b.beam,red,-.051,.784,s*.253,.534,.288,.058)
    at(b.block,gold,-.051,.76,s*.292,.112,.112,.022,PI/4)
    for(const t of sides){
      at(b.beam,linen,t*.491,.472,s*.242,.151,.633,.139,t*.24)
      at(b.beam,walnut,t*.551,.207,s*.282,.199,.154,.149,t*.24)
    }
    at(b.cylinder,oak,s*.851,.167,0,.092,.592,.092,0,half)
  }
}

const models=new Map([
  [194,bridge],[697,podium],[702,cannon],[704,keg],[710,saw],
  [812,maiden],[813,rack],[837,easel],[866,thumbscrews],[1013,rocker]
])

export const furnitureModel=o=>!o.actor&&models.has(o.shape)

export function furnitureProp(b,o){
  if(!furnitureModel(o))return false
  const f=o.frame&31
  // Retain the placement centre (including lift). World facings turn
  // with each frame. Pack previews start with the decorated face visible.
  if(Number.isFinite(o.x)){
    if(o.shape===702)b.origin(...b.point(0,0,0),PI-f*half)
    if(o.shape===837)b.origin(...b.point(0,0,0),f<8?half:0)
    if(o.shape===697)b.origin(...b.point(0,0,0),[half,-half,0,PI][f]+(o.frame&32?half:0))
  }
  models.get(o.shape)(b,f)
  return true
}

export function furniturePose(group,o){
  const pitch=o.shape===710?1.19:o.shape===813?.797:o.shape===866?.578:.293
  const yaw=o.shape===702?-.896:o.shape===1013||o.shape===837?-.235:-.441
  group.rotation.set(pitch,yaw,o.shape===710?.43:0,'ZXY')
}
