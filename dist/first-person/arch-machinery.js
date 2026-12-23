import {CylinderGeometry,LatheGeometry,Vector2} from './lib/three.module.min.js'

const sides=[-1,1],half=Math.PI/2,tau=Math.PI*2
const oak=0xb47a40,dark=0x5b3828,iron=0x484247,steel=0xa39b89,brass=0xc38a39
const gold=0xe7b951,scarlet=0xb12427,linen=0xf1dbb8,blue=0x235089
const disc=new CylinderGeometry(.5,.5,1,36)
const turned=points=>new LatheGeometry(points.map(([r,y])=>new Vector2(r,y)),24)
const bell=turned([[.225,0],[.22,.028],[.15,.102],[.126,.237],[.086,.268],[0,.283]])
const sack=turned([[0,.69],[.132,.724],[.21,.966],[.296,1.264],[.267,1.428],
  [.153,1.526],[.102,1.591],[.078,1.764],[0,1.799]])

// The toothed drum faces west. The eastern chute meets a separate,
// seven-tile conveyor whose carrying surface is at lift one.
function crusher(b,f){
  const {box,block,cylinder}=b
  b.shade(0,0,0,6.45,5.93)
  cylinder('forged',iron,-1.21,1.247,0,1.36,3.47,1.36,0,half)
  for(let j=-2;j<=2;j++){
    const z=j*.64
    cylinder('forged',steel,-1.21,1.247,z,1.71,.431,1.71,0,half)
    for(let i=0;i<9;i++){
      const a=tau*(i+.3*j+f/4)/9
      b.cone('brass',steel,-1.21-.991*Math.sin(a),1.247+.991*Math.cos(a),z,.41,.493,.392,a+.22)
    }
  }
  box('boards',dark,.988,.212,0,2.95,.424,2.83)
  block('forged',steel,1.219,.647,0,2.52,.076,1.332,-.145)
  cylinder('wood',oak,1.716,.71,0,.287,3.846,.287,0,half)
  for(const s of sides){
    box('wood',oak,1.236,.835,s*.672,2.5,.372,.143,-.145)
    const z=s*1.837
    box('wood',dark,0,.195,z,4.82,.39,.382)
    box('wood',oak,-1.203,.779,z,.439,.979,.391)
    box('wood',oak,.25,.975,z,3.647,.354,.392,-.187)
    for(const [x,y,r] of [[-1.21,1.247,1.043],[1.716,.71,.497]]){
      cylinder('wood',dark,x,y,z,r*2,.406,r*2,0,half)
      cylinder('wood',oak,x,y,2.079*s,r*2,.211,r*2,0,half)
      cylinder('forged',iron,x,y,2.212*s,r*1.945,.098,r*1.945,0,half)
      cylinder('wood',dark,x,y,2.276*s,r*1.54,.068,r*1.54,0,half)
      b.tower('brass',brass,x,y,2.346*s,.348,.191,.348,0,half)
      if(b.near)for(let i=0;i<8;i++){
        const a=tau*(i+(x<0?f/4:-f/2))/8
        b.tower('brass',steel,x+.864*r*Math.sin(a),y+.864*r*Math.cos(a),s*2.271,.103,.046,.103,0,half)
      }
    }
    // Straight runs share the bottom tangent, with a steeper upper run.
    block('wood',brass,.253,.201,s*2.081,2.975,.064,.147)
    block('wood',brass,.531,1.696,s*2.081,2.955,.064,.147,-.366)
    if(b.near)for(let j=0;j<8;j++){
      const t=j*2.357
      b.rock('terfinStone',j%2?0x57443a:0x655851,.69+.094*j,.849-.013*j,
        s*(.29+.12*Math.sin(t)),.29,.221,.244,t,.46)
    }
  }
}

function conveyor(b,f,w){
  const {cylinder,block}=b
  b.shade(0,0,0,w+1,1.46)
  for(const x of [.5-w/2,0,w/2-.5]){
    cylinder('forged',iron,x,.272,0,.358,.981,.358,0,half)
    for(const s of sides){
      b.tower('brass',brass,x,.272,.478*s,.172,.038,.172,0,half)
      b.box('wood',dark,x,.144,.329*s,.348,.288,.2)
    }
  }
  for(const s of sides)block('wood',oak,0,.295,s*.403,w-.154,.182,.094)
  block('wood',dark,0,.431,0,w,.074,.799)
  // Offset the leather joints by a quarter pitch on each native frame.
  for(let j=-1;j<14;j++){
    const left=(j+f/4)*w/14,right=left+w/14,a=Math.max(0,left),c=Math.min(w,right)
    if(c<=a)continue
    block('plaster',j%2?0xaa8260:0x987155,(a+c-w)/2,.482,0,c-a-.009,.036,.803)
    if(b.near&&j%4===1)for(const s of sides)b.tower('brass',brass,left-w/2+.044,.493,s*.312,.055,.014,.055)
  }
}

function stand(b,f){
  b.shade(0,0,0,1.24,1.12)
  if(f===2){
    // This third variant sits beside the blade in the prison.
    b.tower('wood',oak,0,.242,0,.603,.484,.603)
    for(const y of [.095,.39])b.tower('forged',iron,0,y,0,.621,.067,.621)
    b.puddle('polished',0x63171a,.02,.486,-.013,.437,.405,1,0,-half)
    return
  }
  const a=f?0:half
  b.box('wood',dark,0,.073,0,.839,.146,.47,0,0,a)
  for(const s of sides){
    const tilt=(f?-s:s)*.343
    b.box('wood',oak,f?s*.23:0,.279,f?0:s*.23,.176,.405,.312,tilt,0,a)
    b.block('forged',iron,f?s*.286:0,.425,f?0:s*.286,.193,.078,.326,tilt,0,a)
  }
}

function gear(b,o,f){
  if(!o.z)b.shade(0,0,0,3.62,3.62)
  b.cylinder('wood',dark,0,.25,0,.83,.5,.83)
  b.cylinder('forged',iron,0,.25,0,.901,.264,.901)
  b.ring('wood',oak,0,.25,0,2.67,2.67,2.75,0,half)
  for(let j=0;j<20;j++){
    const a=tau*(j+f/2)/20,x=Math.sin(a),z=Math.cos(a)
    b.block('wood',j%2?oak:0x9d602d,1.301*x,.25,1.301*z,.215,.389,.345,0,0,a)
    if(j%4===0)b.box('wood',oak,.737*x,.25,.737*z,.268,.309,.973,0,0,a)
    if(b.near)b.tower('brass',brass,1.191*x,.45,1.191*z,.087,.037,.087)
  }
}

function millstone(b,f){
  const mill=b.primitive(disc)
  b.shade(0,0,0,5.08,6.28)
  for(const s of sides){
    b.box('wood',dark,s*1.513,.213,0,.342,.426,4.819)
    b.box('wood',oak,s*1.824,.534,0,.228,.542,4.875)
    b.box('wood',oak,0,.58,2.157*s,3.915,.621,.242)
    if(b.near)for(const t of sides)b.tower('iron',iron,t*1.531,.605,2.285*s,.138,.049,.138,0,half)
  }
  mill('terfinStone',0x79716a,0,.301,-.193,3.402,.458,3.402)
  mill('terfinStone',0xaba594,0,.763,-.193,3.338,.455,3.338,0,0,tau*f/8)
  b.cylinder('wood',oak,0,.909,-.193,.539,.182,.539)
  b.cylinder('forged',iron,0,.85,-.193,.677,.294,.677)
  b.cylinder('forged',iron,.5,.708,2.341,.361,.318,.361,0,half)
  for(let i=0;i<12;i++){
    const a=tau*(i/12+f/8)
    b.block('iron',0x696056,Math.sin(a),.985,Math.cos(a)-.193,.029,.022,1.244,0,0,a+.181)
    if(b.near){
      for(const r of [.81,1.041,1.267]){
        b.block('iron',0x8b8170,Math.sin(a+.148)*r,.985,Math.cos(a+.148)*r-.193,.013,.019,.303,0,0,a+1.01)
      }
    }
  }
}

// The practice figure hangs by a rope from the crossbar. Keep the gaps
// on both sides open so the silhouette reads from either direction.
function dummy(b){
  b.shade(0,0,0,4.37,1.22)
  for(const s of sides){
    b.box('wood',oak,s*1.714,1.207,0,.192,2.414,.192)
    b.box('wood',dark,s*1.714,.094,0,.386,.188,.89)
    b.box('wood',oak,s*1.438,2.024,0,.123,.836,.13,s*.731)
    b.box('forged',iron,s*1.714,.296,0,.228,.145,.237)
    b.cylinder('brass',brass,s*1.714,2.29,0,.087,.335,.087,0,half)
  }
  b.box('wood',dark,0,2.305,0,3.9,.188,.243)
  b.cylinder('straw',0xcba16b,0,2.048,0,.066,.728,.065)
  b.primitive(sack)('straw',linen,0,0,0,1,1,.79)
  b.ball('straw',linen,0,1.754,0,.468,.513,.417)
  for(const s of sides){
    b.ball('straw',linen,s*.176,.529,0,.222,.921,.221,s*.186)
    b.ball('straw',linen,s*.418,1.232,0,.181,.712,.181,s*.927)
    b.ball('straw',linen,s*.666,1.059,0,.172,.211,.165,s*.624)
    b.cylinder('plaster',scarlet,0,1.278,s*.221,.224,.028,.224,0,half)
    b.cylinder('plaster',linen,0,1.278,s*.239,.119,.016,.119,0,half)
    if(!b.near)continue
    b.ball('iron',dark,s*.084,1.79,.191,.05,.043,.021)
    for(let i=0;i<3;i++){
      b.cylinder('straw',oak,s*(.226-.006*i),.263+i*.031,0,.217,.03,.217,s*.186)
      b.cylinder('straw',oak,s*(.566-.021*i),1.117+i*.016,0,.168,.025,.168,s*.927)
    }
    for(let i=-3;i<=3;i++)b.block('straw',dark,.037*i,.976,.148*s,.016,.067,.02,i%2?.331:-.331)
  }
  for(const [y,r] of [[.86,.382],[1.531,.294],[1.992,.113]])b.cylinder('wood',dark,0,y,0,r,.058,r*.85)
  for(let i=-2;i<=2;i++)b.ring('straw',0xce9659,i*.049,2.309,0,.362,.369,.29,0,0,half)
}

// Each group of three frames records hits on one part of the target.
// The final group is a bullseye followed by the split arrow.
const hits=[
  [[-.19,-.292],[.017,.441],[.19,-.493]],
  [[-.09,.289],[.21,-.142],[-.17,-.072]],
  [[-.13,.092],[.096,.026],[.017,.094]],
  [[-.013,.193],[-.241,-.067],[.22,-.195]],
  [[0,0],[0,.035],[0,-.026]],
  [[.494,-.053],[-.198,-.492],[.112,-.516]],
  [[-.17,.131],[.102,-.146],[.151,.053]],
  [[0,0],[0,.022],[0,-.022]]
]
function target(b,f){
  const face=b.primitive(disc),y=1.102
  b.shade(0,0,0,3.24,1.36)
  for(const s of sides){
    b.box('wood',dark,s*.549,.608,-.285,.131,1.201,.159,s*.311)
    b.box('wood',oak,s*.723,.074,-.087,.191,.148,.76)
  }
  b.block('wood',dark,0,.68,-.364,1.385,.158,.113)
  face('straw',0xe6b659,0,y,-.104,1.737,.44,1.737,0,half)
  for(let i=0;i<5;i++){
    const size=1.615-i*.343
    face('plaster',i%2?linen:scarlet,0,y,.121+i*.009,size,.013,size,0,half)
  }
  if(b.near)for(let i=0;i<14;i++){
    const a=i*tau/14
    b.tower('brass',brass,.826*Math.sin(a),y+.826*Math.cos(a),.124,.048,.029,.048,0,half)
  }
  const group=Math.floor((f-1)/3),arrows=hits[group]
  if(!arrows)return
  for(let i=0;i<=(f-1)%3;i++){
    const [x,offset]=arrows[i],split=group===7||group===4
    const angle=split?[0,-.42,.42][i]:.065*Math.sin(f+i*2.36)
    const Y=t=>y+offset-Math.sin(angle)*t,Z=t=>.142+Math.cos(angle)*t
    b.cylinder('wood',oak,x,Y(.143),Z(.143),.026,.345,.026,0,half+angle)
    b.block('iron',blue,x,Y(.266),Z(.266),.014,.067,.096,0,angle)
    b.block('iron',blue,x,Y(.266),Z(.266),.067,.014,.096,0,angle)
  }
}

function highStriker(b,f){
  b.shade(0,0,0,1.341,2.451)
  b.box('wood',dark,0,.139,0,.846,.278,1.821)
  b.box('wood',oak,0,1.648,-.526,.494,2.961,.313)
  b.box('iron',scarlet,0,1.719,-.356,.231,2.747,.043)
  for(const s of sides){
    b.block('brass',gold,.133*s,1.721,-.29,.029,2.731,.046)
    b.box('wood',oak,.295*s,.547,-.206,.099,.898,.156,0,-.771)
    for(let i=0;i<9;i++){
      const y=.542+i*.298
      b.block('brass',gold,s*.196,y,-.359,i%2?.068:.09,.019,.032)
    }
  }
  b.cylinder('forged',steel,0,1.72,-.277,.065,2.681,.065)
  b.tower('brass',gold,0,.535+f*.298,-.276,.202,.149,.202)
  b.tower('iron',iron,0,3.096,-.283,.199,.213,.199)
  b.primitive(bell)('brass',steel,0,3.11,-.284,1,1,1)
  b.ball('brass',brass,0,3.392,-.284,.094,.1,.094)
  b.box('forged',iron,0,.345,.251,.243,.125,1.091,0,f?-.022:.051)
  b.cylinder('brass',brass,0,.343,.216,.121,.699,.121,half)
  b.cylinder('wood',oak,0,.446,.659,.364,.162,.364)
  b.cylinder('polished',scarlet,0,.526,.659,.345,.045,.345)
}

function swordStone(b){
  const finish='terfinStone'
  b.shade(0,0,0,3.293,3.066)
  for(let i=0;i<8;i++){
    const a=i*tau/8
    b.rock(finish,i%2?0x8d7a67:0xab9685,.659*Math.cos(a),.085,.641*Math.sin(a),
      1.018,.399+.114*Math.sin(i*5.921),.788,.211,.119,a)
  }
  b.rock(finish,0x9e8d80,0,.149,0,1.722,.612,1.501,.081,-.167,.534)
  b.block('brass',0xd3dee4,0,.532,0,.104,.389,.041,-.123)
  b.block('brass',steel,0,.544,.021,.018,.311,.013,-.123)
  b.box('brass',gold,.019,.72,0,.493,.048,.093,-.123)
  for(const s of sides)b.ball('brass',gold,.019+s*.23,.701-s*.028,0,.064,.078,.084)
  b.cylinder('wood',dark,.033,.824,0,.066,.181,.066,-.123)
  b.ball('brass',gold,.047,.928,0,.094,.113,.091)
  b.ball('polished',blue,.021,.719,.038,.069,.071,.041)
  if(b.near)for(const i of [-2,-1,0,1,2])b.cylinder('brass',brass,.033+.004*i,.824+.03*i,0,.074,.008,.074,-.123)
}

// Follow the live puppet-show frames so that a paused show, a saved
// performance and a later replay all have the correct stage.
const blocking=[
  [-1.55,1.55],[-1.33,1.33],[-.49,.49],[-.49,.49],[-1.48,.63],[-1.53,1.27],
  [.33,1.37],[1.03,1.57],[1.34,1.75],[1.31,.49],[.75,-.39],[.75,-.39],
  [1.33,-.74],[1.29,.053],[.22,-.424],[-.42,-1.06],[-.94,-1.63]
]
function puppet(b,x,y,red){
  const costume=red?scarlet:blue,hat=red?brass:iron
  b.cone('iron',costume,x,y+.17,0,.409,.461,.293)
  b.ball('plaster',0xf0b582,x,y+.449,0,.293,.298,.277)
  b.cylinder('polished',hat,x,y+.539,0,.347,.079,.322)
  b.cone('polished',costume,x,y+.648,0,.245,.161,.258,red?.294:-.233)
  for(const s of sides){
    b.ball('iron',costume,x+s*.169,y+.254,0,.091,.306,.096,-s*.837)
    b.ball('plaster',linen,x+s*.269,y+.353,0,.124,.125,.114)
    if(b.near)b.ball('iron',dark,x+s*.06,y+.465,.128,.031,.039,.032)
  }
  b.ball('brass',gold,x,y+.207,.101,.044,.052,.051)
  b.ball('wood',oak,x,y+.418,.134,.07,.062,.097)
}

function theatre(b,f){
  const {box,block}=b
  b.shade(0,0,0,5.88,1.64)
  block('boards',dark,0,1.195,-.374,4.791,2.39,.133)
  block('iron',0x7d1d22,0,.465,0,4.69,.889,.721)
  box('wood',oak,0,.888,0,4.94,.118,.938)
  box('wood',oak,0,2.321,0,4.93,.343,.91)
  for(const y of [.096,.785,2.16,2.45])block('brass',gold,0,y,.456,4.88,.059,.053)
  // Two matching painted scenery panels are shared with the full stage.
  b.panel('stageTree',0xffffff,-1.113,1.54,-.299,2.226,1.34)
  b.panel('stageHouse',0xffffff,1.113,1.54,-.299,2.226,1.34)
  const open=Math.max(0,Math.min(1,(Math.min(f,31-f)-1)/5))
  for(const s of sides){
    box('wood',oak,s*2.306,1.187,0,.256,2.356,.804)
    b.cylinder('brass',brass,s*2.299,1.497,.381,.114,1.174,.114)
    for(const y of [1.056,1.965])b.tower('brass',gold,s*2.299,y,.386,.174,.096,.174)
    const width=2.24-1.916*open
    const folds=b.near?17:8
    for(let i=0;i<folds;i++){
      const x=s*(2.197-width*(i+.5)/folds)
      const color=[0x7b0c1a,0xad2032,0x8f1128,0xaa1c2a][i%4]
      b.cylinder('plaster',color,x,1.544,.243+i%2*.047,width*1.26/folds,1.272,.152)
    }
    if(b.near)for(let i=0;i<6;i++){
      const x=s*(i+.5)*.358
      block('brass',brass,x,.436,.39,.174,.174,.052,half/2)
      b.ball('iron',scarlet,x,.436,.421,.104,.104,.038)
      block('brass',gold,x,2.305,.46,.107,.107,.064,half/2)
    }
  }
  if(blocking[f-8]){
    const [a,c]=blocking[f-8]
    puppet(b,a,.926+.066*Math.sin(f*2),true)
    puppet(b,c,.922+.068*Math.cos(f*2),false)
    if(f===11||f===15||f===19||f===22){
      const x=(a+c)/2
      for(let i=0;i<8;i++){
        const t=tau*i/8
        b.cone('flame',i%2?0xe76b14:gold,x-.127*Math.sin(t),1.314+.127*Math.cos(t),.14,.099,.227,.043,t)
      }
    }
  }
}

export function machinery(b,o,w,h,d){
  const f=o.frame&31
  switch(o.shape){
    case 158: stand(b,f); break
    case 410: crusher(b,f); break
    case 411: conveyor(b,f,w); break
    case 503: theatre(b,f); break
    case 711:
    case 735:
    case 743: {
      // The mill's drive comes in from the south. The fairground tester
      // faces south too, but the straw targets face the eastern range.
      const across=o.shape===735
      b.origin(o.x-(o.w-1)*.5,o.z*.5,o.y-(o.d-1)*.5,across===(o.d>o.w)?half:0)
      if(across)target(b,f)
      else if(o.shape===711)millstone(b,f)
      else highStriker(b,f)
      break
    }
    case 789: swordStone(b); break
    case 830: gear(b,o,f); break
    case 860: dummy(b); break
    default: return false
  }
  return true
}
