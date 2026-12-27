// Instruments and small valuables. All poses are relative to the item's
// own contact point so they can move between tables, the ground and the pack.
import {CatmullRomCurve3,LatheGeometry,TorusGeometry,TubeGeometry,Vector2,Vector3} from './lib/three.module.min.js'
import {looseRune,vortexCube} from './arch-museum.js'

const {PI,cos,sin}=Math,half=PI/2,sides=[-1,1]
const gold=0xf2c469,brass=0xb47839,ebony=0x30202a,walnut=0x723b25,honey=0xd58b45,
  ivory=0xffe5ae,silver=0xcde2e7,ink=0x192534
const turn=(points,n=20)=>new LatheGeometry(points.map(p=>new Vector2(...p)),n)
const bent=(points,r)=>new TubeGeometry(new CatmullRomCurve3(points.map(p=>new Vector3(...p))),20,r,7,false)

function watch(b){
  // Recess the face in the casing and mount both hands on the central pin.
  for(const [d,y,h,c] of [[.302,.03,.055,brass],[.299,.056,.025,gold],[.27,.071,.011,ink],[.253,.078,.006,ivory]])
    b.cylinder(c===ivory?'polished':'brass',c,0,y,0,d,h,d)
  b.ring('brass',gold,0,.073,0,.314,.314,.092,0,half)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    b.block('iron',i===0?0x9b3021:ink,.11*sin(a),.083,-.11*cos(a),i%3?.008:.014,.005,.024,0,0,-a)
  }
  for(const [a,r] of [[-1.07,.071],[1.04,.101]]){
    b.block('iron',ink,r*sin(a)/2,.089,-r*cos(a)/2,.012,.006,r,0,0,-a)
  }
  b.ball('brass',brass,0,.096,0,.03,.017,.03)
  b.cylinder('brass',brass,0,.042,-.17,.058,.043,.058,0,half)
  b.ring('brass',gold,0,.041,-.23,.112,.119,.084,0,half)
  if(b.near)for(let i=0;i<13;i++){
    const a=i*.19
    b.ring('brass',gold,.174*(1-cos(a)),.031,-.278-.17*sin(a),.061,.04,.04,0,i%2?.55:half,half-a)
  }
  b.shade(0,0,0,.51,.49)
}

// Step-cut octagons in native frame order, including black and white.
const stones=[0xffcf2f,0xca2236,0x304ed5,0xed751d,0x28a354,0x98288f,0x343446,0xcfe8ff]
const facet=turn([[0,0],[.056,0],[.137,.059],[.137,.077],[.089,.127],[0,.127]],8).toNonIndexed()
facet.computeVertexNormals()
function crystal(b,f,lens){
  const tint=lens?0x495cc7:stones[f]
  b.primitive(facet)('polished',tint,0,.003,0,1,1,lens?1:1.3,0,0,PI/8)
  if(lens){
    b.cylinder('brass',brass,0,.069,0,.28,.019,.28)
    b.ball('caseGlass',0xb0dbff,0,.117,0,.162,.091,.162)
    b.rock('flame',0xb2f3ff,-.021,.147,.024,.044,.032,.043)
  }else{
    for(const s of sides)b.block('brass',gold,0,.134,.024*s,.011,.007,.073,0,0,-s*.75)
    b.ring('brass',gold,0,.133,0,.144,.144,.031,0,half)
    b.ball('polished',ivory,0,.14,0,.021,.012,.021)
  }
  b.shade(0,0,0,.461,.49)
}

const orbit=new TorusGeometry(1,.016,6,36)
function planetarium(b,f){
  b.cylinder('wood',walnut,0,.043,0,.709,.086,.709)
  b.cylinder('brass',brass,0,.086,0,.681,.027,.681)
  b.cylinder('polished',0x172843,0,.103,0,.641,.014,.641)
  b.cylinder('brass',gold,0,.219,0,.032,.224,.032)
  b.ball('brass',0xffbe42,0,.357,0,.129,.129,.129)
  const planets=[0xbf7c65,0x70a9c8,0xd55036,0xe5b361,0x74a083,0xad80c0,0x94a8ba,0xf2ebd6]
  for(let i=0;i<8;i++){
    const a=(f*PI/16)/(1+i*.38)+i*2.4,r=.103+.029*i,y=.137+i*.017
    const x=r*cos(a),z=-r*sin(a)
    b.block('brass',brass,x/2,y,z/2,r,.011,.012,0,0,a)
    b.cylinder('brass',gold,x,(y+.332)/2,z,.009,.332-y,.009)
    b.ball('polished',planets[i],x,.34,z,.057,.057,.057)
    if(b.near)b.primitive(orbit)('brass',brass,0,.112,0,r,r,.13,0,half)
  }
  if(b.near)for(let i=0;i<32;i++){
    const a=i*PI/16
    b.block('brass',gold,.326*cos(a),.104,-.326*sin(a),i%4?.012:.026,.009,.009,0,0,a)
  }
  b.shade(0,0,0,.94,.94)
}

const necks=sides.map(s=>bent([[s*.142,.072,.233],[s*.246,.082,.136],
  [s*.239,.091,-.054],[s*.201,.103,-.23],[s*.282,.111,-.341]],.034))
function lyre(b){
  b.ball('wood',walnut,0,.077,.212,.47,.154,.267)
  b.ball('wood',honey,0,.124,.213,.433,.094,.233)
  b.cylinder('wood',walnut,0,.117,-.269,.053,.502,.053,half)
  b.block('wood',ebony,0,.171,.22,.301,.022,.032)
  for(const [i,s] of sides.entries()){
    b.primitive(necks[i])('wood',walnut,0,0,0,1,1,1)
    b.ball('brass',gold,s*.282,.111,-.341,.091,.084,.091)
    b.ring('brass',gold,s*.235,.157,-.253,.084,.089,.032,0,half)
    b.cylinder('iron',ebony,s*.117,.161,.178,.056,.011,.056)
  }
  for(let i=-3;i<=3;i++){
    b.cylinder('brass',gold,i*.054,.15,-.269,.026,.086,.026)
    b.block('brass',ivory,i*.047,.174,-.026,.005,.005,.5,0,0,-i*.03)
  }
  b.shade(0,0,.035,.78,1)
}

// The back is a ribbed bowl, narrowing into the neck. A flattened
// soundboard closes the bowl, with the strings just above its bridge.
const bowl=turn([[0,-.31],[.152,-.282],[.221,-.198],[.232,-.087],[.209,.033],
  [.149,.142],[.077,.247],[.057,.299],[0,.299]],24)
const top=bowl.clone()
for(const g of [bowl,top]){
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i)
    p.setZ(i,g===bowl?Math.min(0,z)*.77:Math.max(0,z)*.086)
  }
  g.computeVertexNormals()
}
function lute(b){
  b.primitive(bowl)('wood',walnut,0,.186,.256,1,1,1,0,-half)
  b.primitive(top)('wood',0xe4a75b,0,.187,.256,1,1,1,0,-half)
  b.block('wood',walnut,0,.169,-.214,.09,.057,.522)
  b.block('wood',ebony,0,.199,-.2,.094,.012,.512)
  b.block('wood',walnut,0,.144,-.508,.091,.057,.169,0,-.57)
  for(let i=0;i<4;i++)for(const s of sides)
    b.cylinder('brass',brass,.055*s,.177-.02*i,-.459-.029*i,.022,.053,.022,half)
  b.cylinder('iron',ebony,0,.207,.245,.136,.01,.136)
  b.ring('brass',brass,0,.209,.245,.183,.183,.036,0,half)
  if(b.near)for(let i=0;i<6;i++)
    b.ring('wood',honey,.034*sin(i*PI/3),.214,.245+.034*cos(i*PI/3),.05,.079,.022,0,half,i*PI/3)
  b.block('wood',ebony,0,.218,.439,.21,.037,.052)
  for(let i=0;i<8;i++)b.block('brass',brass,0,.208,-.385+.053*i,.098,.006,.008)
  for(let i=-2;i<=2;i++)b.block('brass',ivory,i*.022,.228,0,.004,.005,.89,0,0,i*.012)
  b.shade(0,0,.107,.751,1.38)
}

const line=bent([[-.39,.083,-.013],[.01,.083,.022],[.654,.077,-.02],
  [.69,.016,.167],[.411,.013,.256],[.283,.026,.183]],.0038)
function rod(b){
  b.cylinder('wood',walnut,-.508,.053,0,.068,.398,.068,half)
  for(let i=0;i<4;i++){
    const d=.044-.008*i
    b.cylinder('wood',honey,-.18+i*.24,.054,0,d,.26,d,half)
    b.cylinder('brass',brass,-.067+i*.24,.054,0,d+.011,.025,d+.011,half)
    b.ring('brass',gold,-.067+i*.24,.086,0,.047,.043,.042,0,0,half)
  }
  b.cylinder('brass',brass,-.381,.07,.056,.137,.092,.137,0,half)
  b.ring('brass',gold,-.381,.07,.103,.122,.122,.035)
  b.cylinder('wood',ebony,-.345,.072,.127,.023,.061,.023,0,half)
  b.primitive(line)('iron',silver,0,0,0,1,1,1)
  b.ball('polished',0xbb3721,.36,.039,.242,.1,.076,.074,0,0,-.42)
  b.ball('polished',ivory,.324,.04,.22,.071,.061,.061)
  b.ring('forged',silver,.262,.021,.166,.078,.08,.045,0,half)
  b.shade(0,0,.012,1.65,.42)
}

function pipe(b,f){
  const wood=f===0?0x9b5325:0xc28635
  b.cylinder('wood',wood,0,.069,0,.124,.39,.124,half)
  b.cylinder('wood',walnut,-.224,.069,0,.072,.086,.072,half)
  b.cylinder('iron',ink,.198,.069,0,.087,.008,.087,half)
  for(const x of [-.176,-.106,.168])b.cylinder('brass',gold,x,.069,0,.136,.019,.136,half)
  b.block('iron',ebony,-.143,.131,0,.036,.006,.048)
  for(let i=0;i<(f?3:1);i++)b.cylinder('iron',ebony,.097-i*.065,.131,0,.033,.009,.033)
  b.ring('brass',brass,-.182,.043,.098,.101,.121,.055,0,half)
  b.shade(0,0,0,.68,.275)
}

function oil(b,lit){
  b.jar('polished',0x5e3522,0,0,0,.319,.336,.319)
  for(const [y,r] of [[.096,.318],[.118,.324],[.311,.186]])
    b.cylinder('brass',brass,0,y,0,r,.014,r)
  b.cylinder('wood',walnut,0,.345,0,.102,.061,.102)
  b.cylinder('linen',ivory,-.016,.393,0,.04,.085,.04,.45)
  b.rock('polished',0xb62f16,0,.171,.155,.114,.132,.042)
  b.foliage('brass',gold,0,.171,.178,.047,.086,.017)
  if(lit)b.fire('flame',0xff9f37,-.034,.414,0,.82,.75,.82)
  b.shade(0,0,0,.523,.523)
}

function dust(b){
  b.cask('brass',brass,0,0,0,.298,.195,.298)
  b.cylinder('polished',0x243652,0,.103,0,.301,.091,.301)
  for(const y of [.05,.153,.19])b.ring('brass',gold,0,y,0,.322,.322,.087,0,half)
  b.ball('brass',gold,0,.194,0,.28,.076,.28)
  b.rock('polished',0x9ce9ef,0,.243,0,.108,.08,.108)
  if(b.near)for(let i=0;i<12;i++){
    const a=i*PI/6
    b.foliage('brass',gold,.151*sin(a),.103,.151*cos(a),.04,.074,.014,0,0,a)
  }
  b.shade(0,0,0,.488,.488)
}

const art=new Map([
  [159,watch],[330,crystal],[662,rod],[691,lyre],[692,lute],[693,pipe],
  [746,b=>crystal(b,0,true)],[767,planetarium],[782,(b,f)=>oil(b,f>=8)],
  [786,b=>vortexCube(b)],[790,dust],[877,looseRune]
])
export const curioModel=o=>art.has(o.shape)
export function curio(b,o){
  const draw=art.get(o.shape)
  if(!draw)return false
  draw(b,o.frame&31)
  return true
}
