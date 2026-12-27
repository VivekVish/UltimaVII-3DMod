// Domestic tools follow their numeric frames. The engine often provides
// only a family name ("desk item", "glass item") for a loose object.
import {ExtrudeGeometry,LatheGeometry,Path,Shape,Vector2} from './lib/three.module.min.js'
import {writingTool} from './arch-lycaeum-library.js'

const {PI,sin,cos}=Math,half=PI/2,sides=[-1,1]
const walnut=0x704029,honey=0xc07c3e,brass=0xbf8033,gold=0xf3c570,
  steel=0xb1bec5,ink=0x262432,ivory=0xf8e3b3,wine=0x962534
const turn=points=>new LatheGeometry(points.map(p=>new Vector2(...p)),20)

// All dishes have an inner wall. When tilted, the thin rim and interior
// remain visible from above while the base and foot close the underside.
const bowl=turn([[0,0],[.16,0],[.26,.08],[.4,.31],[.5,.92],[.49,1],[.439,.97],
  [.356,.39],[.216,.176],[0,.155]])
const glass=turn([[0,0],[.27,0],[.39,.096],[.431,.52],[.49,.934],[.5,.98],
  [.469,1],[.441,.945],[.363,.18],[.254,.124],[0,.124]])
const pot=turn([[0,0],[.28,0],[.417,.066],[.5,.32],[.47,.733],[.381,.901],[.422,.936],
  [.416,1],[.361,1],[.327,.947],[.409,.731],[.433,.338],[.353,.185],[0,.133]])
const funnel=turn([[0,0],[.08,0],[.095,.44],[.435,.902],[.476,.97],[.442,1],
  [.391,.954],[.039,.482],[0,.464]])
const bell=turn([[.11,0],[.131,.014],[.124,.032],[.089,.057],[.068,.153],
  [.053,.195],[0,.217],[0,.193],[.04,.171],[.081,.026],[.11,0]])

let shoe
function horseshoe(b){
  if(!shoe){
    const rim=new Shape()
    rim.moveTo(-.112,-.143)
    rim.bezierCurveTo(-.277,.283,.277,.283,.112,-.143)
    rim.lineTo(.178,-.16)
    rim.bezierCurveTo(.39,.389,-.39,.389,-.178,-.16)
    rim.closePath()
    for(const s of sides)for(const [x,z] of [[.174,-.06],[.181,.014],[.169,.084],[.135,.15]]){
      const hole=new Path()
      hole.absarc(s*x,z,.013,0,PI*2,true)
      rim.holes.push(hole)
    }
    shoe=new ExtrudeGeometry(rim,{depth:.038,bevelSize:.004,bevelThickness:.004,
      bevelSegments:1,curveSegments:12}).rotateX(-half)
  }
  b.primitive(shoe)('forged',0x8d8c8b,0,.007,0,1,1,1)
  for(const s of sides)b.beam('polished',steel,.148*s,.042,.143,.071,.049,.041,0,0,-s*.28)
  b.shade(0,0,0,.643,.582)
}

function utensils(b,f,cook){
  const head=cook?f>>1:(f&7)>>1
  const wood=cook&&head===2
  const length=cook?.41:.257,tip=length*.43,tint=wood?honey:steel
  const yaw=(f&1?half:0)+(f&8&&!cook?PI:0)
  // Rotate the complete utensil about its tile, even when the handle and
  // head use different profiles and finishes.
  b.origin(...b.point(0,0,0),yaw)
  b.cylinder('wood',wood?honey:walnut,0,.037,-length*.32,.049,length,.049,0,half)
  b.cylinder('brass',brass,0,.037,length*.13,.054,.031,.054,0,half)
  b.block(wood?'wood':'polished',tint,0,.037,length*.273,.023,.022,length*.3)
  if(head===0||wood){
    b.primitive(bowl)(wood?'wood':'polished',tint,0,.006,tip+.058,.127,.066,cook?.188:.157)
  }else if(head===1&&!cook){
    b.beam('polished',steel,-.011,.039,tip+.065,.076,.021,.217)
    b.ball('polished',steel,-.011,.039,tip+.164,.076,.021,.072)
    b.block('polished',0xe1e9e6,.019,.047,tip+.049,.013,.006,.211)
  }else if(head===2||head===4){
    b.block('polished',steel,0,.04,tip,.108,.022,.064)
    for(const x of [-.046,0,.046])b.cone('polished',steel,x,.041,tip+.093,.03,.164,.03,0,half)
  }else if(head===3){
    b.primitive(bowl)('forged',steel,0,.006,tip+.063,.24,.106,.24)
    b.ring('polished',steel,0,.104,tip+.063,.259,.259,.051,0,half)
  }else{
    for(let i=-2;i<=2;i++)b.block('polished',steel,i*.038,.037,tip+.06,.027,.02,.166)
    for(const z of [tip-.022,tip+.14])b.block('polished',steel,0,.037,z,.18,.023,.034)
  }
  if(cook)b.ring('brass',gold,0,.029,-.356,.083,.082,.073,0,half)
  else for(const z of [-.16,-.05])b.ball('brass',gold,0,.06,z,.019,.009,.019)
  b.shade(0,0,0,.301,cook?.946:.621)
}

function glassware(b,f){
  const stem=f<4,height=stem?.265:.177+.045*(f%3)
  const y=stem?.253:.022,d=stem?.32:.258-.021*(f%3)
  const blue=[0x4541a8,0x4b70d5,0x39498c,0x477ccb][f%4]
  if(stem){
    b.cylinder('polished',blue,0,.017,0,.217,.034,.217)
    b.cylinder('caseGlass',0x858fe7,0,.139,0,.059,.259,.059)
    b.cylinder('polished',blue,0,.139,0,.027,.254,.027)
    b.ball('polished',blue,0,.19,0,.084,.084,.084)
  }else b.cylinder('polished',blue,0,.017,0,d*.666,.034,d*.666)
  b.primitive(stem?bowl:glass)('caseGlass',0x818ef1,0,y,0,d,height,d)
  b.ring('polished',blue,0,y+height*.976,0,d*1.108,d*1.108,.052,0,half)
  b.ring('brass',gold,0,y+height*.867,0,d*1.055,d*1.055,.031,0,half)
  if(f%2)b.ring('polished',blue,d*.48,y+height*.51,0,d*.701,height*.763,.124)
  if(b.near)for(let i=0;i<8;i++){
    const a=i*PI/4,r=d*(stem?.375:.391)
    b.foliage('polished',blue,r*cos(a),y+height*.39,-r*sin(a),.012,height*.53,.042,stem?-.44:-.13,0,a)
  }
  b.shade(0,0,0,.511,.49)
}

function crock(b,f,pitcher){
  const clay=[0x956744,0x704436,0xc47343,0x39717a,0x715345,0x8d5237][f]
  const y=pitcher?.424:.314,d=pitcher?.387:.532
  b.primitive(pitcher?bottle:pot)('polished',clay,0,0,0,d,y,d)
  if(pitcher){
    const s=f&1?-1:1
    b.ring('polished',clay,s*.188,.242,0,.196,.261,.23)
    b.cone('polished',clay,-s*.125,.382,0,.114,.167,.11,s*.983)
    b.cylinder('iron',ink,-s*.184,.423,0,.048,.012,.048,s*.983)
    for(const t of [.185,.215])b.ring('brass',gold,0,t,0,.443,.443,.043,0,half)
  }else{
    for(const s of sides)b.ring('forged',ink,s*.249,.198,0,.143,.164,.233,0,half)
    b.ring('forged',ink,0,.296,0,.495,.495,.071,0,half)
  }
  b.shade(0,0,0,d*1.6,d*1.6)
}
const bottle=turn([[0,0],[.32,0],[.46,.12],[.5,.4],[.46,.58],[.27,.79],
  [.253,.927],[.344,.966],[.334,1],[.228,1],[.203,.943],[.181,.806],[0,.728]])

function palette(b,f){
  if(f<2){
    b.ball('wood',honey,0,.036,0,.51,.067,.393)
    b.ring('wood',walnut,.13,.062,.031,.098,.12,.048,0,half)
    b.ball('iron',ink,.13,.066,.031,.07,.01,.085)
    const paint=[0xe8dfca,0xc43b27,0xe8aa1a,0x388955,0x194a8e,0x58305b,0x262124]
    for(const [i,tint] of paint.entries()){
      const a=i*.699-.094
      b.ball('polished',tint,-.183*cos(a),.061,.135*sin(a),.08,.038,.062,0,0,a)
      b.ball('polished',tint,-.138*cos(a+.11),.065,.105*sin(a+.11),.053,.028,.035,0,0,a)
    }
  }else{
    if(f===3)b.origin(...b.point(0,0,0),half)
    b.cylinder('wood',walnut,0,.032,-.091,.031,.443,.031,0,half)
    b.cylinder('brass',brass,0,.032,.164,.051,.109,.051,0,half)
    b.cone('linen',honey,0,.036,.256,.068,.124,.061,0,half)
    b.cone('polished',wine,0,.036,.298,.034,.063,.034,0,half)
  }
  b.shade(0,0,0,.674,.702)
}

function parrot(b){
  b.tower('wood',walnut,0,.032,0,.29,.064,.283)
  b.cylinder('brass',brass,0,.154,0,.028,.211,.028)
  b.cylinder('wood',honey,0,.233,0,.053,.362,.053,half)
  b.ball('linen',0xb73924,0,.418,0,.221,.35,.222,0,.346)
  b.ball('linen',0xd94425,0,.596,.075,.198,.202,.185)
  b.cone('iron',ink,0,.561,.19,.09,.129,.077,0,2.021)
  for(const s of sides){
    b.ball('polished',ink,s*.077,.613,.121,.035,.035,.035)
    b.ball('linen',0x256483,s*.083,.379,-.058,.103,.271,.161,0,.51)
    b.ball('linen',0xf5a731,s*.09,.428,-.014,.109,.153,.145,0,.446)
    b.ball('linen',0x284e7b,s*.043,.244,-.181,.061,.393,.054,0,.84)
    b.ball('brass',gold,s*.049,.266,0,.058,.065,.097)
  }
}

function desk(b,o,f){
  if(writingTool(b,{...o,frame:f}))return true
  switch(f){
    case 7: case 12:
      b.tower('polished',f===7?wine:0x752039,0,.034,0,.066,.318,.066,half)
      for(const s of sides)b.cylinder('brass',gold,.068*s,.034,0,.073,.021,.073,half)
      b.tower('brass',brass,.161,.034,0,.048,.009,.048,half)
      break
    case 8:
      b.cylinder('brass',gold,0,.024,0,.138,.048,.138)
      b.cylinder('brass',brass,0,.081,0,.054,.104,.054)
      b.ball('wood',walnut,0,.166,0,.113,.151,.113)
      b.ring('brass',gold,0,.117,0,.102,.102,.073,0,half)
      break
    case 9:
      b.beam('wood',walnut,0,.051,0,.291,.092,.165)
      b.beam('linen',ivory,0,.017,0,.294,.034,.171)
      b.cylinder('brass',brass,0,.131,0,.042,.074,.042)
      b.ball('wood',walnut,0,.159,0,.103,.087,.098)
      break
    case 10:parrot(b);break
    case 14:
      b.cylinder('brass',gold,0,.019,0,.012,.536,.012,0,half)
      for(let i=0;i<17;i++)for(const s of sides){
        const t=i/17
        b.ball('linen',i%4?ivory:0xd5ae75,s*.036*sin(t*PI),.024,t*.373-.183,
          .062*sin(t*PI)+.005,.014,.138,0,0,-s*.497)
      }
      b.cone('brass',brass,0,.019,.267,.023,.089,.024,0,half)
      break
    case 16:
      b.cylinder('brass',brass,0,.037,-.066,.287,.071,.36)
      b.cylinder('polished',0x9cc0d5,0,.073,-.066,.251,.009,.323)
      b.ring('brass',gold,0,.079,-.066,.302,.383,.071,0,half)
      b.cylinder('brass',gold,0,.042,.187,.059,.218,.059,0,half)
      b.rock('polished',wine,0,.047,.298,.08,.068,.076)
      break
    case 17: case 18: case 19:
      b.beam('wood',walnut,0,.036,0,.499,.071,.181)
      for(let i=-2;i<=2;i++){
        const x=i*.091
        b.block('wood',honey,x,.173,0,.036,.241,.063)
        b.cylinder('brass',gold,x,.265,0,.049,.077,.049,0,half)
        b.block('brass',brass,x,.17,.017,.006,.18,.006)
        b.ball('polished',ink,x+(i===0?(f-18)*.033:0),.094,.036,.071,.071,.071)
      }
      break
    case 20:
      b.primitive(bell)('brass',gold,0,.004,0,1,1,1)
      b.ball('brass',brass,0,.046,0,.079,.079,.079)
      b.cylinder('wood',walnut,0,.257,0,.055,.118,.055)
      b.ball('brass',gold,0,.319,0,.073,.069,.073)
      break
    default:return false
  }
  b.shade(0,0,0,.551,.512)
  return true
}

// Existing quills, the counting frame, documents, retorts and quest vial
// are resolved first by sageProp and portable.
export function householdProp(b,o){
  const f=o.frame&31
  switch(o.shape){
    case 998:horseshoe(b);break
    case 300: case 388:utensils(b,f,o.shape===300);break
    case 675:return desk(b,o,f)
    case 682:glassware(b,f);break
    case 749:
      if(f!==31)return false
      b.primitive(funnel)('caseGlass',0x87bad5,0,0,0,.351,.351,.351)
      b.ring('polished',steel,0,.34,0,.366,.366,.041,0,half)
      b.cylinder('brass',brass,0,.087,0,.071,.03,.071)
      b.shade(0,0,0,.51,.51)
      break
    case 823:palette(b,f);break
    case 824:case 944:crock(b,f,o.shape===824);break
    default:return false
  }
  return true
}
