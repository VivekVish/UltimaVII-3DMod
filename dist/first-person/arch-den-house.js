// Buccaneer's Den, House of Games. The moving pieces are native records.
// Their frame, rather than an independent animation clock, selects the pose.
import {CylinderGeometry,LatheGeometry,PlaneGeometry,RingGeometry,Shape,ShapeGeometry,SphereGeometry,Vector2} from './lib/three.module.min.js'
import {gamePiece,gameTable,triplesCenter,reelPitch,reelX} from './den-games.js'

const {PI,sin,cos,atan2}=Math,half=PI/2,quarter=PI/4,turn=PI*2,sides=[-1,1]
const gold=0xf4c667,brass=0xc08a41,bronze=0x85502b,ebony=0x231820,iron=0x343139
const cherry=0x904126,mahogany=0x632f24,walnut=0x48281f,oak=0xba7440,ivory=0xffedc9
const green=0x1f7249,wine=0x801832,blue=0x263568,thread=0xd6a758
const wheelColors=[0x315eee,0xffdc29,0xdb1736,0x219244,0xf67918,0x842492,0xfff7e3,0x171422]
const laneColors=[wheelColors[0],wheelColors[2],wheelColors[4],wheelColors[3]]
const engraved=[
  '',[[0,0,.295,.22],[.295,.22,.295,-.75],[0,-.75,.6,-.75]],
  [[0,.06,.18,.23],[.18,.23,.48,.23],[.48,.23,.64,.06],[.64,.06,.64,-.13],[.64,-.13,0,-.75],[0,-.75,.65,-.75]],
  [[0,.23,.46,.23],[.46,.23,.63,.08],[.63,.08,.63,-.08],[.63,-.08,.45,-.25],[.17,-.25,.45,-.25],[.45,-.25,.63,-.43],[.63,-.43,.63,-.59],[.63,-.59,.45,-.75],[0,-.75,.45,-.75]],
  [[.05,.23,0,-.36],[0,-.36,.68,-.36],[.51,.23,.51,-.75]],
  [[0,.23,.62,.23],[0,.23,0,-.25],[0,-.25,.47,-.25],[.47,-.25,.61,-.4],[.61,-.4,.61,-.6],[.61,-.6,.46,-.75],[0,-.75,.46,-.75]],
  [],[[0,.23,.65,.23],[.65,.23,.1,-.75]],
  [[0,.22,.62,.22],[0,-.25,.62,-.25],[0,-.75,.62,-.75],[0,.22,0,-.75],[.62,.22,.62,-.75]],
  [[0,.22,.62,.22],[0,-.25,.62,-.25],[0,.22,0,-.25],[.62,.22,.62,-.75]],
]
engraved.A=[[0,-.75,.32,.24],[.32,.24,.64,-.75],[.12,-.35,.52,-.35]]
engraved.N=[[0,-.75,0,.22],[0,.22,.64,-.75],[.64,-.75,.64,.22]]
engraved.Y=[[0,.22,.32,-.28],[.32,-.28,.64,.22],[.32,-.28,.32,-.75]]

// Round the ends of the strokes so corners meet cleanly at any angle.
// The same foil numerals turn with the reels and lie flat on the boards.
const glyphs={}
function stroke([x1,y1,x2,y2]){
  const a=atan2(y2-y1,x2-x1)
  return new Shape()
    .absarc(x1-.32,y1+.26,.048,a+half,a+half+PI)
    .absarc(x2-.32,y2+.26,.048,a-half,a+half)
}
function mark(b,n,x,y,z,size,tint,pitch=-half){
  const glyph=glyphs[n]??=new ShapeGeometry(engraved[n].map(stroke),3)
  b.primitive(glyph)('polished',tint,x,y,z,size,size,1,0,pitch)
}

const bowl=profile=>new LatheGeometry(profile.map(v=>new Vector2(...v)),48)
let drum,bead,skirt,pocket,dish,cap,rim
export function wheelBase(b){
  skirt??=bowl([[.63,0],[.77,.04],[.77,.1],[.59,.18],[.39,.21],[.27,.45],
    [.32,.59],[.63,.68],[1.31,.734],[1.4,.79],[1.45,.87],[1.45,.93],[1.37,.97],[1.31,.9]])
  dish??=bowl([[1.37,.911],[1.345,.944],[1.299,.944],[1.286,.902],[.6,.902],[.48,.963],
    [.155,.984],[.122,1.044],[.064,1.044],[.036,1.08],[.001,1.08]])
  cap??=new CylinderGeometry(.5,.5,1,48)
  rim??=new CylinderGeometry(.5,.5,1,48,1,true)
  b.shade(0,0,0,4.7,4.7)
  b.primitive(skirt)('wood',cherry,0,0,0,1,1,1)
  b.primitive(dish)('brass',brass,0,0,0,1,1,1)
  b.primitive(cap)('brass',gold,0,.823,0,2.876,.036,2.876)
  b.primitive(rim)('brass',gold,0,.936,0,2.917,.024,2.917)
  b.primitive(cap)('wood',ebony,0,.954,0,1.14,.039,1.14)
  b.cylinder('brass',brass,0,1.05,0,.12,.23,.12)
  b.ball('brass',gold,0,1.146,0,.24,.168,.24)
  // Leave the ivory pointer fixed. Each sector occupies exactly four
  // frame positions under its point, starting with blue for frames 0–3.
  b.block('wood',ebony,1.395,.949,0,.17,.112,.247)
  b.triangle('polished',ivory,1.402,1.008,0,.235,.322,1,half,-half)
  b.tower('brass',brass,1.37,1.014,0,.073,.023,.073)
}

export function wheelRotor(b,f=0){
  pocket??=new RingGeometry(.625,1.352,8,1,-quarter/2+.008,quarter-.016)
  // 32 positions. Blue begins just north of east, then the sequence
  // advances clockwise one eighth of a turn every four frames.
  for(let i=0;i<8;i++){
    const a=quarter*(i-.375+f*.25),x=cos(a),z=sin(a)
    b.primitive(pocket)('polished',wheelColors[i],0,.905,0,1,1,1,0,-half,-a)
    b.block('brass',gold,.98*cos(a+quarter*.5),.915,.98*sin(a+quarter*.5),.68,.029,.022,0,0,-a-quarter*.5)
    if(b.near){
      b.panel('brass',gold,.97*x,.909,.97*z,.175,.175,1,quarter,-half,-a)
      b.panel('polished',wheelColors[i],.97*x,.911,.97*z,.117,.117,1,quarter,-half,-a)
      b.block('brass',brass,.37*x,.982,.37*z,.34,.034,.045,0,0,-a)
      b.tower('brass',gold,.52*x,1,.52*z,.074,.044,.074)
    }
  }
  for(const s of sides){
    b.block('brass',gold,0,1.085,0,.714,.044,.06,0,0,quarter*s-f*PI/16)
    for(const t of sides)b.ball('brass',brass,.344*t*cos(quarter*s-f*PI/16),1.085,
      -.344*t*sin(quarter*s-f*PI/16),.093,.09,.093)
  }
}

function reel(b,f){
  drum??=new CylinderGeometry(.5,.5,1,32)
  b.primitive(drum)('polished',ivory,0,.273,0,.465,.472,.465,half)
  for(const s of sides){
    b.primitive(drum)('brass',gold,s*.236,.273,0,.483,.032,.483,half)
    b.primitive(drum)('wood',walnut,s*.264,.273,0,.431,.029,.431,half)
    b.block('wood',cherry,s*.296,.192,0,.072,.31,.734)
    b.cylinder('brass',brass,s*.296,.346,0,.071,.113,.071)
  }
  for(let j=0;j<3;j++){
    // A player standing above the lever reads the upper quadrant.
    const a=.91+f*PI/12-j*turn/3
    if(sin(a)<-.72)continue
    mark(b,j+1,0,.273+.235*sin(a),.235*cos(a),.228,[0xaf0020,0x193dad,0xdf5807][j],-a)
  }
}

function rat(b,frame){
  // A blank lane is frame zero. The racing rat emerges at the western
  // hatch, runs across six tiles in alternating poses, then ducks below.
  if(!frame)return
  bead??=new SphereGeometry(.5,8,6)
  const x=Math.max(-2.633,Math.min(2.659,(frame-14)*.25)),lift=Math.min(1,frame/4,(29-frame)/4)
  const step=frame%2?1:-1,y=.042+(.112+.022*step)*lift
  const fur=0x976f53,skin=0xce8570
  const round=b.primitive(bead)
  b.shade(x,.01,0,.93,.56)
  round('linen',fur,x,y,0,.47,.264*lift,.264,-step*.13)
  round('linen',0xb78d67,x+.184,y+.022*lift,0,.246,.194*lift,.223,-.15)
  round('polished',skin,x+.308,y,0,.06,.055*lift,.057)
  for(const t of sides){
    round('linen',skin,x+.13,y+.101*lift,t*.086,.086,.113*lift,.08)
    round('polished',ebony,x+.245,y+.057*lift,t*.074,.046,.046*lift,.046)
    for(const i of sides)round('linen',skin,x+(.118+.063*step)*i,.05,t*.088,.118,.056,.062)
  }
  if(frame>5){
    for(let j=0;j<6;j++){
      const u=(j+.5)*.092
      b.block('polished',skin,x-.197-u,y*(1-u*1.42),step*.129*sin(u*6),.136,.028-.003*j,
        .035-.004*j,.235,0,-step*.67*cos(u*6))
    }
  }
}

export function denMoving(b,o){
  const type=gamePiece(o)
  const {x,y,frame}=o
  if(type==='wheel'){
    b.origin(1543,0,1969)
    wheelBase(b)
    wheelRotor(b,frame)
  }else if(type==='reel'){
    b.origin(reelX(x),0,y)
    reel(b,frame)
  }else if(type==='runner'){
    b.origin(1542.5,1,y)
    rat(b,frame)
  }else return false
  return true
}

// Low gaming tables with turned feet, veneered aprons and a brass lip.
// The decorative frame stops inside the original solid footprint. A bet
// rests at one world unit on all three tables.
let foot
function cabinet(b,w,d){
  b.shade(0,0,0,w+2.9,d+1.56)
  b.block('wood',walnut,0,.765,0,w-.19,.273,d-.19)
  b.box('wood',cherry,0,.891,0,w-.012,.174,d-.012)
  b.block('brass',brass,0,.847,0,w-.009,.024,d-.009)
  b.block('brass',gold,0,.972,0,w-.06,.033,d-.06)
  b.block('wood',ebony,0,.979,0,w-.014,.033,d-.014)
  if(b.near)foot??=new LatheGeometry([[.125,0],[.167,.071],[.15,.097],[.114,.136],[.08,.26],
    [.115,.38],[.15,.418],[.159,.47],[.145,.526],[.116,.556],[.168,.606],[.158,.652]]
    .map(p=>new Vector2(...p)),12)
  for(const s of sides){
    b.block('wood',mahogany,0,.267,s*(d/2-.32),w-.63,.106,.116)
    for(const t of sides){
      const x=t*(w/2-.32),z=s*(d/2-.32)
      if(!b.near){
        b.cylinder('wood',mahogany,x,.32,z,.28,.64,.28)
        continue
      }
      b.primitive(foot)('wood',cherry,x,0,z,1,1,1)
      for(const [y,l] of [[.096,.318],[.381,.272],[.591,.345]]){
        b.cylinder('brass',brass,x,y,z,l,.044,l)
      }
      b.block('brass',bronze,x,.855,z,.623,.093,.622)
      b.block('brass',gold,x,.902,z,.63,.033,.629)
      b.cylinder('brass',gold,x,.755,s*(d/2-.069),.115,.13,.115,0,half)
    }
    if(b.near)for(let i=1;i<w;i++){
      const x=i-w/2,z=s*(d/2-.093)
      b.panel('brass',brass,x,.704,z,.106,.106,1,quarter,0,s===1?0:PI)
      b.panel('polished',ebony,x,.704,z+.002*s,.057,.057,1,quarter,0,s===1?0:PI)
    }
  }
}

function border(b,x,z,w,d,tint,h=.998){
  for(const dir of sides){
    b.panel('brass',tint,x+w*.5*dir,h,z,.017,d+.014,1,0,-half)
    b.panel('brass',tint,x,h,z+d*.5*dir,w+.014,.017,1,0,-half)
  }
}

function rouletteBoard(b){
  b.origin(1543,0,1965)
  cabinet(b,5,3)
  // The original pad spans five by three tiles. Only the southeast
  // four by two are betting squares. The other tiles form the rail.
  b.panel('linen',green,0,.997,0,4.81,2.81,1,0,-half)
  border(b,0,0,4.767,2.767,gold)
  for(let j=0;j<8;j++){
    const x=j%4-1,z=Math.floor(j/4)
    b.panel('linen',wheelColors[j],x,1,z,.893,.893,1,0,-half)
    border(b,x,z,.828,.828,j===6?bronze:gold,1.002)
    b.panel('brass',j===6?bronze:gold,x,1.003,z,.22,.22,1,quarter,-half)
    b.panel('polished',wheelColors[j],x,1.004,z,.161,.161,1,quarter,-half)
  }
  for(let i=0;i<7;i++){
    const x=i<4?i-1:-2,z=i<4?-1:i-5
    for(const t of sides){
      b.panel('brass',brass,x,1.001,z,.382,.382,1,t*quarter*.5,-half)
      b.panel('linen',green,x,1.003,z,.295,.295,1,t*quarter*.5,-half)
    }
    b.panel('brass',thread,x,1.004,z,.129,.129,1,quarter,-half)
  }
}

function triplesBoard(b){
  b.origin(1527,0,1959)
  cabinet(b,7,3)
  b.panel('linen',green,0,.997,0,6.837,2.856,1,0,-half)
  for(let j=0;j<7;j++){
    const x=j-3,heading=['9','78','222','ANY','123','45','3'][j]
    const split=j===1||j===5
    const w=split||j===0||j===6?.82:.92
    if(split){
      b.panel('linen',0x16412f,x,.998,0,.92,.91,1,0,-half)
      for(const a of sides)b.panel('brass',brass,x,1.002,0,.43,.43,1,a*quarter*.5,-half)
      b.panel('linen',green,x,1.003,0,.358,.358,1,quarter,-half)
      b.panel('brass',gold,x,1.004,0,.117,.117,1,quarter,-half)
    }
    for(let k=0;k<(split?2:1);k++){
      const z=split?k*2-1:0,d=split?w:2.82
      border(b,x,z,w,d,gold,1)
      for(const s of sides)for(const t of sides){
        b.panel('brass',thread,x+(w/2-.064)*s,1.001,z+(d/2-.064)*t,.066,.066,1,quarter,-half)
      }
      if(split)mark(b,heading[k],x,1.004,z,.487,ivory)
    }
    if(!split)for(let i=0;i<heading.length;i++){
      mark(b,heading[i],x,1.004,i-(heading.length-1)*.5,heading.length===1?.702:.497,
        j===3?ivory:gold)
    }
  }
}

function raceTable(b,east){
  b.origin(east?1544.5:1540.5,0,1955.5)
  cabinet(b,4,4)
  for(let i=0;i<4;i++){
    const z=i-1.5
    b.panel('wood',i%2?oak:0xc58d56,0,.997,z,3.978,.935,1,0,-half)
    for(const dir of sides){
      b.block('wood',mahogany,0,1,z+dir*.469,3.996,.066,.056)
      b.panel('brass',gold,0,1.034,z+dir*.469,3.989,.026,1,0,-half)
    }
    if(east){
      b.panel('linen',green,1.48,.999,z,.775,.846,1,0,-half)
      border(b,1.48,z,.741,.797,gold,1.001)
      for(let j=0;j<12;j++)for(let k=0;k<2;k++)b.panel('polished',(j+k)%2?ivory:ebony,
        1.004+k*.07,1,z+(j-5.5)*.07,.07,.07,1,0,-half)
    }else{
      // A covered start box at the head of each lane. Only the flat
      // numbered square beyond the gate accepts a gold piece.
      b.block('wood',ebony,-1.84,1.21,z,.109,.43,.843)
      for(const s of sides){
        b.block('wood',cherry,-1.462,1.212,z+s*.377,.849,.434,.094)
        b.block('brass',brass,-1.04,1.212,z+s*.377,.047,.434,.099)
      }
      b.box('wood',mahogany,-1.462,1.441,z,.932,.101,.866)
      b.panel('linen',laneColors[i],-1.462,1.493,z,.847,.788,1,0,-half)
      border(b,-1.462,z,.801,.739,gold,1.495)
      mark(b,i+1,-1.462,1.497,z,.433,ivory)
      b.block('brass',gold,-.995,1.43,z,.039,.069,.874)
      b.panel('linen',laneColors[i],.5,.999,z,.91,.82,1,0,-half)
      border(b,.5,z,.842,.756,gold,1.002)
      mark(b,i+1,.5,1.004,z,.452,ivory)
    }
  }
}

// Round end mounts follow the staggered footprint of the two rows.
function endMount(b,s){
  b.origin(triplesCenter+1.46*s,0,1958.5+.46*s)
  b.shade(0,0,0,1.6,1.6)
  b.box('wood',walnut,-s*.34,.146,0,.292,.278,.586)
  b.cylinder('wood',cherry,0,.159,0,.86,.318,.86)
  b.cylinder('brass',brass,0,.053,0,.878,.046,.878)
  b.cylinder('wood',walnut,0,.33,0,.908,.088,.908)
  b.cylinder('brass',brass,0,.377,0,.918,.027,.918)
  b.cylinder('wood',ebony,0,.401,0,.858,.049,.858)
}

function lever(b){
  b.origin(triplesCenter,0,1958)
  b.shade(0,0,.5,3.3,3)
  b.block('wood',mahogany,0,.05,.5,1.992,.1,1.98)
  for(const s of sides)b.block('brass',brass,0,.117,s*.418,1.995,.042,.066)
  b.box('wood',cherry,0,.194,.964,1.971,.268,1.019)
  b.block('wood',walnut,0,.345,.964,1.983,.103,1.041)
  b.block('brass',brass,0,.382,.964,1.986,.022,1.051)
  b.block('wood',ebony,0,.41,1,1.92,.041,.857)
  for(const x of [-reelPitch,0,reelPitch]){
    border(b,x,1,.482,.56,brass,.433)
    b.panel('brass',gold,x,.434,1,.202,.202,1,quarter,-half)
  }
  endMount(b,-1)
  b.cylinder('brass',brass,0,.432,0,.71,.048,.71)
  b.cylinder('wood',walnut,0,.461,0,.608,.024,.608)
  for(let i=0;i<3;i++)b.block('brass',gold,0,.479,0,.627,.026,.049,0,0,i*PI/3)
  b.tower('brass',gold,0,.482,0,.178,.047,.178)
  endMount(b,1)
  for(const s of sides){
    b.cylinder('brass',gold,-.16,.428,.13*s,.18,.073,.18,half)
    b.cylinder('forged',iron,.26,.427,.123*s,.137,.053,.137,half)
  }
  b.cylinder('brass',brass,.025,.443,0,.086,.599,.086,half)
  b.cylinder('wood',cherry,-.293,.462,0,.107,.439,.107,0,half)
}

// Small ship's lanterns hang just under the joists. The bowls and
// pierced guards clear eye level even on the low edge of a sloping roof.
function pendant(b,lights,x,z){
  b.origin(x,0,z)
  lights.push([x,1.882,z])
  b.cylinder('wood',ebony,0,2.425,0,.919,.125,.919)
  b.cylinder('brass',bronze,0,2.378,0,.817,.106,.817)
  b.cylinder('flame',0xffc27e,0,2.252,0,.483,.199,.483)
  b.cone('brass',brass,0,2.337,0,.739,.179,.739)
  b.cone('brass',bronze,0,2.161,0,.602,.136,.602,PI)
  b.tower('brass',gold,0,2.068,0,.102,.126,.102)
  b.panel('aura',0xffffff,0,2.105,0,2,2,1,0,half)
  b.panel('mineralWash',0xff8a33,0,2.313,0,3.2,3.2,1,0,-half)
  for(const dir of sides){
    b.panel('aura',0xffffff,0,2.212,dir*.25,1.96,1.17,1,0,0,dir===1?0:PI)
    b.panel('aura',0xffffff,dir*.25,2.212,0,1.96,1.17,1,0,0,dir*half)
    b.cylinder('brass',brass,0,2.252+dir*.089,0,.545,.022,.545)
  }
  if(!b.near)return
  for(let j=0;j<8;j++){
    const a=quarter*j
    b.block('brass',brass,.244*sin(a),2.24,.244*cos(a),.022,.178,.022,0,0,a)
    b.block('brass',brass,.302*sin(a),2.234,.302*cos(a),.025,.164,.025,0,.37,a)
    b.panel('brass',bronze,.361*sin(a),2.39,.361*cos(a),.09,.09,1,quarter,0,a)
  }
}

function flutedColumn(b,o){
  b.origin(o.x-(o.w-1)*.5,0,o.y-(o.d-1)*.5)
  b.shade(0,0,0,2.66,2.66)
  b.cylinder('forged',0x48505a,0,1.25,0,.489,2.44,.489)
  for(const s of sides){
    b.block('stone',0xa68965,0,1.25+s*1.155,0,.849,.19,.849)
    b.tower('forged',iron,0,1.25+s*.979,0,.899,.224,.899)
    b.tower('brass',brass,0,1.25+s*1.081,0,.948,.038,.948)
    b.cylinder('brass',brass,0,1.25+s*.837,0,.609,.102,.609)
    b.cylinder('brass',gold,0,1.25+s*.766,0,.543,.029,.543)
  }
  if(!b.near)return
  for(let j=0;j<12;j++){
    const a=j*PI/6
    b.block('forged',0x656971,.236*sin(a),1.25,.236*cos(a),.066,1.492,.062,0,0,a)
  }
  for(let j=0;j<8;j++){
    const a=(j+.5)*quarter
    for(const s of sides){
      b.panel('brass',gold,.42*sin(a),1.25+s*.982,.42*cos(a),.106,.106,1,quarter,0,a)
      b.panel('polished',wine,.421*sin(a),1.25+s*.982,.421*cos(a),.072,.072,1,quarter,0,a)
    }
  }
}

// Blue cloth for the western gallery and claret for the eastern one.
// Fold the highlights and the hem with the same linen, then hang a
// goldworked compass rose on a roundel at the middle of each panel.
let curtain,hem,band,rose
function drape(low,high){
  // Each fold runs straight from its anchor down to the hem.
  const sheet=new PlaneGeometry(1,1,48,1),p=sheet.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),v=low+(high-low)*(p.getY(i)+.5)
    p.setXYZ(i,x,(v-.5)*1.772-.06*(1-4*x*x)-.024*(1-v)*cos(x*37),
      .041*sin(x*55)+.015*sin(x*24)+.018*(1-v)*sin(x*41))
  }
  sheet.computeVertexNormals()
  return sheet
}
function tapestry(b,o){
  const s=o.y===1952?1:-1
  const base=o.frame?wine:blue,accent=o.frame?0xad2834:0x2f4e92
  b.origin(o.x-1.5,0,o.y+s*.64,s===1?0:PI)
  const w=3.74
  curtain??=drape(.074,.927)
  hem??=drape(0,.074)
  band??=drape(.927,1)
  rose??=new RingGeometry(.475,.489,40)
  b.cylinder('brass',bronze,0,2.113,0,.077,3.879,.077,half)
  b.primitive(curtain)('linen',accent,0,1.15,0,w,1,1)
  for(const fold of [hem,band])b.primitive(fold)('linen',thread,0,1.15,0,w,1,1)
  for(const dir of sides){
    b.tower('brass',gold,dir*1.91,2.113,0,.138,.136,.138,half)
    b.panel('linen',thread,dir*1.77,1.12,.071,.051,1.76)
    b.panel('linen',base,dir*1.056,1.106,.074,.66,.66,1,quarter)
    b.panel('linen',thread,dir*1.056,1.106,.079,.443,.443,1,quarter)
    b.panel('linen',base,dir*1.056,1.106,.081,.352,.352,1,quarter)
    if(!b.near)continue
    for(let i=0;i<6;i++){
      b.block('linen',base,dir*(i+.5)*.302,2.011,.009,.084,.231,.084)
      b.panel('linen',thread,dir*(i+.5)*.302,.266,.071,.068,.068,1,quarter)
      b.triangle('linen',thread,dir*(i+.5)*.302,.244,.071,.068,.104,1,PI)
    }
  }
  b.cylinder('linen',base,0,1.104,.071,1.233,.032,1.233,0,half)
  b.primitive(rose)('linen',thread,0,1.104,.089,1,1,1)
  b.primitive(rose)('linen',thread,0,1.104,.089,1.19,1.19,1)
  for(let j=0;j<8;j++){
    const a=j*quarter,h=j%2?.328:.584
    b.triangle('linen',thread,0,1.104,.093,.251,h,1,a)
    b.triangle('linen',0xffe69a,-sin(a)*.071,1.104+cos(a)*.071,.095,.122,h*.72,1,a+.084)
  }
  b.cylinder('brass',bronze,0,1.104,.099,.293,.023,.293,0,half)
  b.tower('brass',gold,0,1.104,.117,.232,.03,.232,0,half)
  b.tower('polished',base,0,1.104,.138,.132,.022,.132,0,half)
}

// U-shaped bar. Keep individual surface heights unchanged so the
// original bottles, including any moved by the player, sit on the oak.
function bar(b,o){
  b.origin(o.x-.5,0,o.y-.5)
  b.shade(0,0,0,3.153,3.04)
  b.box('wood',walnut,0,.422,0,1.935,.834,1.935)
  b.block('wood',cherry,0,.159,0,1.96,.211,1.96)
  b.block('brass',brass,0,.258,0,1.962,.033,1.962)
  b.block('wood',cherry,0,.875,0,1.988,.229,1.988)
  b.block('brass',bronze,0,.878,0,1.995,.048,1.995)
  b.block('wood',oak,0,.967,0,1.936,.066,1.936)
  for(const s of sides){
    for(const t of sides){
      b.block('wood',mahogany,.464*s,.521,t*.974,.827,.416,.017)
      b.block('wood',mahogany,.974*t,.521,s*.464,.017,.416,.827)
      if(!b.near)continue
      b.panel('brass',bronze,.464*s,.521,t*.984,.217,.217,1,quarter,0,t===1?0:PI)
      b.panel('brass',bronze,t*.984,.521,s*.464,.217,.217,1,quarter,0,t*half)
      b.panel('polished',ebony,.464*s,.521,t*.985,.12,.12,1,quarter,0,t===1?0:PI)
      b.panel('polished',ebony,t*.985,.521,s*.464,.12,.12,1,quarter,0,t*half)
    }
  }
  b.cylinder('brass',brass,.971,.186,0,.052,1.995,.052,0,half)
}

const lamps=new Map([
  [1955,[[1543,1955.6]]],
  [1959,[[1510,1956],[triplesCenter,1958.6],[1525,1959],[1529,1959],[1538,1959.5]]],
  [1963,[[1510,1962],[1514,1963],[1533,1963]]],
  [1967,[[1527.5,1965.6],[1543,1965]]],
  [1971,[[1543,1969]]],
  [1975,[[1538,1975],[1549,1975]]],
  [1979,[[1543,1979],[1526,1976]]],
])

// Inlaid wind rose at the eastern entrance. The theme repeats on the
// smaller western carpet and the hangings facing the betting tables.
let floorRing
function windRose(b,x,z,size){
  b.origin(x,0,z)
  floorRing??=new RingGeometry(.482,.5,64)
  const inlay=b.primitive(floorRing)
  for(const [diameter,color,h] of [[1,thread,.011],[.937,blue,.012],[.769,thread,.011],[.712,blue,.012]]){
    const d=diameter*size
    inlay('linen',color,0,h,0,d,d,1,0,-half)
  }
  for(let j=0;j<16;j++){
    const a=j*PI/8,r=.425*size
    b.panel('linen',thread,r*cos(a),.013,r*sin(a),.038*size,.038*size,1,quarter,-half,-a)
    if(j%2)continue
    const len=(j%4?.248:.347)*size
    b.triangle('linen',blue,0,.014,0,.177*size,len,1,a,-half)
    b.triangle('linen',thread,-sin(a)*.035*size,.016,-cos(a)*.035*size,.129*size,
      len-.055*size,1,a,-half)
  }
  b.panel('linen',wine,0,.018,0,size*.12,size*.12,1,quarter,-half)
  b.panel('brass',thread,0,.019,0,size*.077,size*.077,1,quarter,-half)
}

function trim(b,o,lights){
  const {x,y}=o
  for(const [lx,lz] of lamps.get(y)||[]){
    if(lx>x-4&&lx<=x)pendant(b,lights,lx,lz)
  }
  if(x===1547&&y===1975)windRose(b,1543,1975,6.777)
  if(x===1523&&y===1963)windRose(b,1520.97,1960,4.487)
  // Narrow woven runners follow the existing red floor. Blue for the
  // outer rail and brass inlay along the carpet edge.
  if(x>=1551||x<=1507||y>=1983||y<1955)return
  if(y===1955||y===1967&&x<=1535||y===1979&&x>=1539){
    const rail=y===1955?1954.168:y===1967?1964.84:1980.81
    b.origin(x-1.5,0,rail)
    b.panel('linen',blue,0,.014,0,4,.345,1,0,-half)
    for(const s of sides)b.panel('linen',thread,0,.016,s*.152,4,.028,1,0,-half)
    if(b.near)for(let j=0;j<4;j++)b.panel('linen',thread,j-1.5,.018,0,.148,.148,1,quarter,-half)
  }
}

export function denHouse(b,o,lights){
  if(o.actor)return false
  const {shape,x,y}=o
  if(x<1504||x>1551||y<1952||y>1983)return false
  if(denMoving(b,o))return true
  if(o.z===5&&[165,166,962,963].includes(shape))trim(b,o,lights)
  if(o.z)return false
  const table=gameTable(o)
  if(table==='roulette')rouletteBoard(b)
  else if(table==='triples')triplesBoard(b)
  else if(table==='race')raceTable(b,x===1546)
  else if(table==='lever')lever(b)
  else if(shape===847&&x<=1510&&y>=1956&&y<=1964)bar(b,o)
  else if(shape===849&&(y===1952||y===1967))tapestry(b,o)
  else if((shape===920||shape===913)&&y<=1966)flutedColumn(b,o)
  else return false
  return true
}
