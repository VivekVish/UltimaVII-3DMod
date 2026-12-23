// Study furnishings and instruments. All the small pieces belong to their
// original object, so reading, moving and switching keep the same anchors.
import {BufferGeometry,CatmullRomCurve3,Float32BufferAttribute,LatheGeometry,Sphere,TubeGeometry,Vector2,Vector3} from './lib/three.module.min.js'
import {alagnerNotebook,smallVial} from './relics.js'
import {glassVial} from './portable-vial.js'
import {truthLever} from './fire-isle.js'
import {mountainSwitch} from './arch-shutters.js'

const sides=[-1,1],half=Math.PI/2
const walnut=0x72432e,oak=0xa86f41,ebony=0x402522,iron=0x353741,steel=0x898681
const bronze=0x81502d,brass=0xcf9846,gilt=0xf5ce7a,paper=0xe7cb96,ink=0x332021
const leather=[0x797332,0x343340,0x355133,0x4a542b,0x364575,0x172963,0x841e1b,0x5b362b,0x1e2845,0x914d37]
const silver=0xb2c6c9

// The books are stored as triplets of open, flat and standing frames.
// The notebook keeps its unique binding even if the cover frame changes.
function upright(b,o,f) {
  const n=Math.floor(f/3),h=.405+.014*(n%5),color=leather[n]
  const angle=.18*Math.cos(o.x*4.5+o.z)+.41*(o.x%2?1:-1)
  b.origin(o.x,o.z*.5,o.y,angle)
  b.shade(0,0,0,.65,.33)
  b.block('linen',paper,.006,h/2,0,.314,h-.025,.098)
  b.cylinder('iron',color,-.154,h/2,0,.134,h,.148)
  for(const s of sides)b.block('iron',color,0,h/2,s*.058,.344,h,.021)
  if(!b.near)return
  for(const i of [1,2,8,9])b.cylinder('brass',i<5?bronze:brass,-.154,h*i/10,0,.139,.014,.155)
  for(const s of sides) {
    b.block('brass',brass,.013+s*.129,h/2,.07,.005,h-.056,.004)
    b.block('brass',brass,.013,h/2+s*(h/2-.029),.07,.263,.005,.004)
    b.block('iron',0xb08554,.163,h/2,s*.022,.003,h-.025,.003)
    for(const t of sides)b.block('brass',gilt,.013+s*.104,h/2+t*(h/2-.051),.071,.022,.022,.004,half/2)
  }
  const tagY=h*(n%2?.7:.62)
  b.block('brass',bronze,.013,tagY,.072,.152,.057,.005)
  b.block('linen',paper,.013,tagY,.075,.143,.046,.004)
  for(let j=0;j<5;j++)b.block('iron',ink,-.037+.023*j,tagY,.078,.017,.011+.006*Math.sin(j*n),.003)
  b.block('brass',brass,.013,h*.349,.072,.056,.056,.006,half/2)
  b.rock('polished',color,.013,h*.349,.077,.046,.043,.018)
  for(const s of sides)b.block('brass',bronze,.013+s*.05,h*.349,.073,.036,.006,.004)
  if(n%2)b.ring('brass',brass,.013,h*.349,.075,.114,.114,.063)
}

// Short broken strokes stand in for the script at world scale. The
// actual readable text is always fetched by activating the book.
function script(b,x,y,z,width,seed,roll=0) {
  let at=-width/2
  for(let j=0;j<6&&at<width/2-.01;j++) {
    const length=Math.min(width/2-at,width*(.189+.092*Math.sin(seed*17+j*4)))
    const dx=at+length/2
    b.block('iron',seed===0?0x97351d:ink,x+dx,y+dx*roll,z,length,.0018,.007+.003*Math.sin(seed+j),roll)
    at+=length+.009
  }
}

function manuscript(b,f) {
  const color=leather[Math.floor(f/3)]
  b.shade(0,0,0,1.12,.82)
  b.cylinder('iron',color,0,.051,0,.134,.585,.102,0,half)
  for(const s of sides) {
    b.beam('iron',color,s*.217,.016,0,.43,.032,.586)
    // Slightly lifted, fanned edges on each side of the central fold.
    b.block('linen',0xbe955e,s*.212,.066,0,.39,.077,.543)
    b.block('linen',paper,s*.212,.106,0,.39,.048,.545,s*.065)
    if(!b.near)continue
    for(let i=0;i<3;i++)b.block('iron',paper,s*.211,.047+.016*i,.273,.386,.009,.003)
    for(let i=0;i<12;i++) {
      const left=s<0&&i<3?.081:0
      const length=(i%6===5?.141:.281)+.011*Math.cos(i*3.41)-left
      const x=s*.212+left/2-.06*(i%6===5)
      const y=.132+(s*x-.212)*.065,z=.036*i-.197
      script(b,x,y,z,length,i*(s+2),s*.065)
    }
    for(const t of sides)b.block('iron',bronze,s*.212,.132,t*.236,.311,.002,.004,s*.065)
  }
  b.block('iron',0x921f19,-.321,.14,-.164,.064,.004,.082,-.065)
  b.block('brass',gilt,-.321,.144,-.163,.044,.003,.044,0,0,half/2)
  b.block('iron',0x15403c,-.321,.146,-.163,.022,.003,.022)
  b.block('iron',0x833927,.004,.031,.28,.027,.009,.155)
}

export function shelf(b,w,h,frame) {
  const timber=[0x526337,0x897869,0x89532f,oak][frame&3]
  // Keep the support plane at the original lift, even for stacked shelves.
  b.beam('wood',walnut,0,h-.039,0,w,.076,.934)
  b.block('wood',timber,0,h-.009,0,w-.036,.018,.913)
  if(!b.near)return
  b.beam('wood',ebony,0,h-.072,.421,w-.082,.053,.091)
  b.block('brass',brass,0,h-.043,.468,w-.08,.009,.009)
  b.block('wood',ebony,0,h-.203,-.428,w-.19,.335,.082)
  for(let i=0;i<Math.round(w);i++) {
    const x=i-(Math.round(w)-1)/2
    b.block('wood',walnut,x,h-.21,-.373,.904,.221,.045)
    b.block('wood',timber,x,h-.207,-.342,.817,.171,.028)
    b.block('brass',bronze,x,h-.205,-.324,.113,.113,.014,half/2)
    b.block('brass',brass,x,h-.203,-.312,.059,.059,.012,half/2)
  }
  for(const s of sides) {
    const x=s*(w*.5-.106)
    b.beam('forged',iron,x,h-.105,0,.081,.05,.95)
    b.beam('forged',iron,x,h-.243,-.362,.094,.381,.077)
    b.block('forged',iron,x,h-.254,-.034,.061,.695,.043,0,1.146)
    b.ring('brass',bronze,x,h-.206,-.191,.168,.168,.128,0,0,half)
    b.beam('brass',brass,x,h-.064,.461,.094,.12,.035)
    b.ball('brass',gilt,x,h-.059,.476,.042,.042,.019)
  }
}

// Inlaid surfaces replace the top boards. The writing desk is backed in
// green and the square scrying table in polished, dark stone.
export function tableInlay(b,w,h,d,desk) {
  b.beam('wood',walnut,0,h-.08,0,w-.13,.147,d-.13)
  b.block(desk?'linen':'polished',desk?0x294737:0x393740,0,h-.014,0,w-.61,.028,d-.61)
  for(const s of sides) {
    b.beam('wood',oak,0,h-.017,s*(d/2-.195),w-.141,.034,.232)
    b.beam('wood',oak,s*(w/2-.195),h-.017,0,.232,.034,d-.62)
    b.block('brass',brass,0,h-.005,s*(d/2-.311),w-.61,.01,.018)
    b.block('brass',brass,s*(w/2-.311),h-.005,0,.018,.01,d-.61)
    if(b.near)for(const t of sides) {
      const x=s*(w/2-.46),z=t*(d/2-.46)
      b.block('brass',brass,x,h-.003,z,.192,.006,.192,0,0,half/2)
      b.block('brass',gilt,x,h-.002,z,.137,.004,.137)
    }
  }
}

// At arm's length the short runs of ink in the world mesh suffice.
// In the viewer taper each pen stroke and join the rising loops. This
// is an ornament on the inert prop. Books get their text from usecode.
let written
function penStrokes(){
  const position=[],uv=[],index=[]
  let seed=1924
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function stroke(x,z,dx,dz,thickness){
    const offset=position.length/3
    for(let i=0;i<=8;i++){
      const t=i/8,s=Math.sin(t*Math.PI)
      const width=thickness*(.25+s*.75)
      const u=x+t*dx+dz*s*.28,v=z-dz*s+.002*Math.sin(t*2*Math.PI)
      position.push(u-width,0,v-width*.38,u+width,0,v+width*.38)
      uv.push(0,t,1,t)
      if(i){
        const j=offset+i*2
        if(position[3*j+2]<position[3*j-4])index.push(j-2,j-1,j,j-1,j+1,j)
        else index.push(j-2,j,j-1,j-1,j,j+1)
      }
    }
  }
  for(let row=0;row<11;row++){
    let x=row<2?-.131:-.224
    const z=-.129+row*.029,end=row<8?.23:row===10?-.04:.128
    while(x<end-.013){
      const count=2+Math.floor(random()*7)
      for(let j=0;j<count&&x<end-.013;j++){
        const w=.008+.007*random(),h=.006+.005*random()+(random()<.22?.009:0)
        stroke(x,z+.0015*Math.sin(x*51+row),w,h,.0013)
        x+=w-.0018
      }
      x+=.009+.011*random()
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(position,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(index)
  const normals=new Float32Array(position.length)
  for(let i=1;i<normals.length;i+=3)normals[i]=1
  g.setAttribute('normal',new Float32BufferAttribute(normals,3))
  return g
}

export function sealedPaper(b,detail=false){
  b.shade(0,0,0,.92,.82)
  b.block('linen',0xb89d77,0,.009,0,.641,.018,.493,0,0,-.056)
  b.block('linen',paper,.014,.024,.017,.623,.012,.491)
  if(detail){
    b.primitive(written??=penStrokes())('iron',ink,0,.031,0,1,1,1)
    for(const x of [-.254,.279])b.block('iron',0x913f27,x,.031,0,.0016,.001,.396)
    for(const z of [-.184,.197]){
      b.block('iron',0x8a472e,.012,.031,z,.544,.001,.002)
      for(const x of [-.254,.279])b.block('iron',0x963124,x,.032,z,.015,.001,.015,0,0,.785)
    }
    for(const [r,color,h] of [[.069,bronze,.031],[.061,0x962e24,.032],[.048,0x203953,.033]]){
      b.block('linen',color,-.188,h,-.123,r,.001,r)
    }
    for(let i=0;i<4;i++)
      b.foliage('brass',gilt,-.188,.034,-.123,.01,.002,.058,0,0,i*.7854)
  }else{
    b.block('iron',0x942e24,-.197,.031,-.141,.063,.003,.074)
    if(b.near)for(let i=0;i<8;i++){
      const x=i<2?.064:.019
      script(b,x,.032,.041*i-.159,(i===7?.283:.484)-x*2,i)
    }
  }
  b.cylinder('polished',0x8c1c18,.209,.041,.179,.084,.018,.084)
  b.ring('iron',0x601316,.209,.05,.179,.067,.067,.041,0,half)
  if(detail){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      b.ball('polished',0x8a201b,.209+.034*Math.cos(a),.036,.179+.034*Math.sin(a),.028,.014,.024)
      b.foliage('polished',0xb83724,.209,.051,.179,.008,.004,.042,0,0,a*.5)
    }
    b.cylinder('polished',0x9a241f,.209,.054,.179,.011,.005,.011)
  }
}

function stationery(b,f) {
  if(f===13||f===6) {
    return sealedPaper(b)
  }
  const s=f===15?1:-1
  b.shade(0,0,0,.59,.51)
  b.tower('brass',bronze,0,.021,0,.263,.042,.263)
  b.jar('polished',0x153445,0,.031,0,.235,.179,.235)
  b.ring('brass',brass,0,.207,0,.129,.129,.158,0,half)
  b.cylinder('iron',0x151725,0,.207,0,.091,.006,.091)
  b.cylinder('iron',paper,.143*s,.536,0,.017,.744,.017,-s*.411)
  if(!b.near) {
    b.ball('linen',0xc4a276,s*.192,.661,0,.163,.511,.044,-s*.411)
    return
  }
  // Offset barbs taper into the shaft and break up the outer silhouette.
  for(let i=0;i<23;i++)for(const t of sides) {
    const k=i/22,h=.428+k*.412,x=.096*s+k*.18*s
    const len=.039+Math.sin(k*Math.PI)**.69*(t===s?.112:.081)
    const a=t===s?.457:1.153
    b.block('iron',i%5?0xdab67e:0xb98450,x+t*len*.5*Math.cos(a),h+len*.5*Math.sin(a),0,
      len,.021,.013,t*a)
  }
}

const glassBody=new LatheGeometry([[0,0],[.064,0],[.112,.023],[.15,.077],[.164,.145],
  [.149,.224],[.107,.282],[.046,.322],[.036,.353],[0,.353]].map(p=>new Vector2(...p)),18)
const liquid=new LatheGeometry([[0,.011],[.061,.011],[.104,.031],[.139,.078],[.153,.145],
  [.145,.194],[.144,.207],[.131,.198],[0,.198]].map(p=>new Vector2(...p)),18)
const glassNeck=new TubeGeometry(new CatmullRomCurve3([
  [.132,.314,0],[.132,.398,0],[.076,.439,0],[-.064,.43,0],[-.372,.313,0]
].map(p=>new Vector3(...p))),13,.028,9,false)

function retort(b,o,f) {
  if(f>=30)return false
  const colour=[0x535eac,0x951a27,0x327d43,0x904784,0xb1591d][Math.floor(f/6)]
  const yaw=[Math.PI,half,-.731,0,-half,.694][f%6]
  if(Number.isFinite(o.x))b.origin(o.x,o.z*.5,o.y,yaw)
  b.shade(.132,0,0,.579,.552)
  b.primitive(glassBody)('caseGlass',0xb0daf1,.132,.022,0,1,1,1)
  b.primitive(liquid)('polished',colour,.132,.022,0,1,1,1)
  b.primitive(glassNeck)('polished',silver,0,0,0,1,1,1)
  b.cylinder('brass',bronze,.132,.016,0,.228,.032,.228)
  b.cylinder('brass',brass,.132,.37,0,.087,.031,.087)
  b.cylinder('brass',bronze,.132,.343,0,.11,.019,.11)
  b.cylinder('brass',brass,-.372,.313,0,.082,.044,.082,half+.355)
  b.cylinder('iron',ink,-.396,.304,0,.042,.012,.042,half+.355)
  if(b.near) {
    b.ring('brass',gilt,.132,.051,0,.257,.257,.089,0,half)
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3,x=.144*Math.sin(a),z=.144*Math.cos(a)
      b.foliage('brass',brass,.132+x,.088,z,.054,.127,.018,0,.323,a)
    }
    b.ball('polished',0xe9fbff,.073,.256,.117,.011,.081,.014,.16,-.56)
    b.cylinder('brass',bronze,-.311,.339,0,.061,.024,.061,half+.355)
  }
  return true
}

function longcaseClock(b,f) {
  b.shade(0,0,0,1.31,1.12)
  b.beam('wood',walnut,0,.961,-.072,.544,1.844,.413)
  for(const [y,w,h] of [[.073,.774,.146],[.164,.671,.045],[1.281,.656,.081],
    [1.819,.768,.086],[1.889,.709,.063]])b.beam('wood',oak,0,y,-.043,w,h,.548)
  b.beam('wood',walnut,0,1.541,-.016,.707,.509,.472)
  b.cylinder('wood',walnut,0,1.841,-.016,.434,.469,.304,0,half)
  b.block('iron',0x111e32,0,.72,.137,.411,1.046,.017)
  const swing=[-.134,0,.134][f]||0
  b.cylinder('brass',brass,swing*.436,.813,.176,.02,.87,.02,swing)
  b.cylinder('brass',brass,swing*.864,.385,.187,.189,.046,.189,0,half)
  b.ball('brass',gilt,swing*.864,.385,.215,.152,.152,.046)
  b.block('caseGlass',0x87bbca,0,.714,.254,.467,1.014,.018)
  b.cylinder('brass',brass,0,1.549,.238,.504,.062,.504,0,half)
  b.cylinder('iron',paper,0,1.549,.274,.449,.013,.449,0,half)
  if(!b.near)return
  for(const s of sides) {
    b.beam('wood',oak,s*.231,.715,.208,.056,1.092,.113)
    b.cylinder('wood',oak,s*.294,1.533,.242,.077,.486,.077)
    b.cylinder('brass',brass,s*.091,1.021,.17,.009,.453,.009)
    b.cylinder('brass',bronze,s*.091,.823,.17,.061,.274,.061)
    b.ball('brass',brass,s*.249,1.947,-.056,.099,.105,.099)
    for(const y of [.249,1.187])b.beam('wood',walnut,0,y,.226,.438,.094,.076)
    for(const y of [1.351,1.749])b.tower('brass',brass,s*.294,y,.242,.098,.054,.098)
  }
  b.ring('brass',gilt,0,1.549,.275,.475,.475,.037)
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6
    const x=.154*Math.sin(a),y=1.549+.154*Math.cos(a)
    if(i%3)b.block('iron',ink,x,y,.283,.009,.033,.007,-a)
    else {
      const numeral=['XII','III','VI','IX'][i/3]
      for(let j=0;j<numeral.length;j++) {
        const u=x+.022*(j-(numeral.length-1)/2)
        if(numeral[j]==='I')b.block('iron',ink,u,y,.283,.006,.039,.006)
        else for(const s of sides)b.block('iron',ink,u+(numeral[j]==='V'?s*.006:0),y,.283,.005,.042,.006,-s*.401)
      }
    }
  }
  b.ball('brass',brass,0,1.549,.31,.043,.043,.034)
}

// Two hands share one tiny mesh across all clocks in the current scene.
// Updating them once per game minute leaves the scenery batches intact.
export function clockHands() {
  const geometry=new BufferGeometry()
  const position=new Float32BufferAttribute(new Float32Array(24),3)
  geometry.setAttribute('position',position)
  geometry.setAttribute('normal',new Float32BufferAttribute(Array(8).fill([0,0,1]).flat(),3))
  geometry.setAttribute('color',new Float32BufferAttribute(Array(8).fill([.028,.012,.009]).flat(),3))
  geometry.setIndex([0,1,2,0,2,3,4,5,6,4,6,7])
  geometry.boundingSphere=new Sphere(new Vector3(),.2)
  function hand(offset,a,len,width,z) {
    const x=Math.sin(a),y=Math.cos(a)
    position.setXYZ(offset,-y*width-.022*x,x*width-.022*y,z)
    position.setXYZ(offset+1,y*width-.022*x,-x*width-.022*y,z)
    position.setXYZ(offset+2,x*len+y*width*.28,y*len-x*width*.28,z)
    position.setXYZ(offset+3,x*len-y*width*.28,y*len+x*width*.28,z)
  }
  let displayed
  function tick(hour,minute) {
    const time=hour*60+minute
    if(!Number.isFinite(time)||time===displayed)return
    displayed=time
    hand(0,time*Math.PI/360,.131,.015,0)
    hand(4,minute*Math.PI/30,.182,.009,.004)
    position.needsUpdate=true
  }
  return {geometry,tick}
}

function platform(b,f) {
  const light=f&1?0x882561:0x24763f
  b.shade(0,0,0,5.22,5.22)
  for(const [m,c,y,d,h] of [['masonry',0x514b4a,.085,4.211,.17],['forged',iron,.233,4.068,.127],
    ['stone',0x958778,.367,4.226,.209],['forged',0x625e62,.469,3.823,.028]]) {
    b.tower(m,c,0,y,0,d,h,d,0,0,half/4)
  }
  b.tower('brass',brass,0,.487,0,.868,.014,.868)
  b.tower('iron',iron,0,.489,0,.751,.014,.751,0,0,half/4)
  b.tower('flame',light,0,.493,0,.519,.014,.519,0,0,half/4)
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4, x=Math.sin(a),z=Math.cos(a)
    b.block('brass',bronze,1.704*x,.487,1.704*z,1.377,.018,.049,0,0,a)
    if(i%2===0) {
      b.block('brass',steel,x,.485,z,.104,.018,1.101,0,0,a)
      for(const s of sides) {
        b.block('brass',brass,x*.788+s*.146*z,.492,z*.788-s*.146*x,.082,.016,.431,0,0,a+s*.716)
      }
    } else {
      for(const r of [.716,1.043,1.37]) {
        b.tower('brass',bronze,x*r,.485,z*r,.187,.018,.187)
        b.tower('flame',light,x*r,.49,z*r,.094,.02,.094)
      }
    }
    if(b.near) {
      b.block('brass',brass,1.84*x,.405,1.84*z,1.503,.015,.151,0,0,a)
      b.block('forged',iron,1.877*x,.302,1.877*z,.179,.167,.153,0,0,a)
      b.ball('brass',brass,1.953*x,.302,1.953*z,.078,.078,.078)
      b.block('brass',brass,1.602*x,.486,1.602*z,1.311,.011,.018,0,0,a)
      for(const s of sides) {
        const r=s*.461
        b.block('brass',brass,1.704*x+r*z,.491,1.704*z-r*x,.082,.015,.082,0,0,a+half/2)
      }
    }
  }
}

// 0x313 and 0x314 flip the low bit on activation. The high bit selects
// the axis, so a switch on the west wall faces east into the room.
function wallSwitch(b,o,f) {
  const turn=(f&1)?1:-1,mount=mountainSwitch(o)
  // These switches share their host tiles. Keep the moving arm
  // on the approach side of the masonry.
  if(mount)b.origin(mount.x,mount.y-.25,mount.z,mount.east?half:0)
  else if(o.x===2707&&o.y===921&&o.z===1)b.origin(o.x-.47,.5,o.y,-half)
  else if(o.x===2726&&o.y===931&&o.z===1)b.origin(o.x,.5,o.y+.877)
  else if(truthLever(o))b.origin(o.x+.946,.5,o.y,half)
  else b.origin(o.x,o.z*.5,o.y,(f&2)?half:0)
  // A thin mounting block spans the gap to the rendered stone wall.
  b.beam('forged',iron,0,.25,-.54,.658,.456,.151)
  b.beam('brass',bronze,0,.25,-.462,.632,.431,.038)
  b.block('forged',steel,0,.25,-.438,.588,.394,.019)
  b.tower('brass',brass,0,.25,-.411,.336,.052,.336,0,half)
  b.cylinder('forged',iron,0,.25,-.371,.239,.041,.239,0,half)
  b.cylinder('brass',brass,0,.25,-.345,.151,.164,.151,half)
  b.cylinder('forged',iron,0,.25+.067*turn,-.21,.057,.314,.057,0,half-turn*.462)
  b.cylinder('wood',oak,0,.25+.145*turn,-.056,.095,.146,.095,0,half-turn*.462)
  b.ball('brass',gilt,0,.25+.177*turn,.006,.096,.096,.096)
  if(!b.near)return
  for(const s of sides) {
    for(const t of sides)b.tower('brass',brass,s*.251,.25+t*.157,-.416,.043,.029,.043,0,half)
    b.block('brass',bronze,s*.211,.25,-.419,.071,.071,.023,half/2)
    b.rock('polished',turn>0?0xbadea7:0x79351e,s*.211,.25,-.397,.052,.054,.029)
  }
}

function lever(b,o,f) {
  const turn=(f&1)?-1:1
  b.origin(o.x,o.z*.5,o.y,(f&2)?half:0)
  b.shade(0,0,0,.901,1.158)
  b.beam('wood',walnut,0,.047,0,.526,.094,.837)
  b.beam('forged',steel,0,.098,0,.488,.036,.789)
  b.beam('iron',0x1b1b23,0,.12,0,.146,.023,.626)
  b.cylinder('forged',iron,0,.19,0,.142,.427,.142,half)
  b.cylinder('forged',steel,0,.397,.129*turn,.073,.526,.073,0,turn*.557)
  b.cylinder('wood',oak,0,.613,.264*turn,.114,.206,.114,0,turn*.557)
  b.ball('brass',brass,0,.705,.321*turn,.144,.14,.144)
  if(!b.near)return
  for(const s of sides) {
    b.tower('forged',iron,s*.131,.174,0,.241,.091,.241,half)
    b.tower('brass',brass,s*.203,.19,0,.106,.062,.106,half)
    b.cylinder('brass',gilt,0,.613+.069*s,(.264+.043*s)*turn,.119,.018,.119,0,turn*.557)
    for(const t of sides)b.tower('brass',brass,s*.174,.127,t*.328,.047,.033,.047)
  }
}

export function sageProp(b,o) {
  const f=o.frame&31
  switch(o.shape) {
    case 233: platform(b,f); break
    case 642:
      if(f>=30||alagnerNotebook(o))return false
      if(f%3===0)manuscript(b,f)
      else if(f%3===2&&Number.isFinite(o.x))upright(b,o,f)
      else return false
      break
    case 675:
      if(![1,6,13,15].includes(f))return false
      stationery(b,f)
      break
    case 252: b.origin(o.x,o.z*.5,o.y,half); longcaseClock(b,f); break
    case 695: longcaseClock(b,f); break
    case 749:
      if(!smallVial(o))return retort(b,o,f)
      glassVial(b)
      break
    case 787: lever(b,o,f); break
    case 788: wallSwitch(b,o,f); break
    default: return false
  }
  return true
}
