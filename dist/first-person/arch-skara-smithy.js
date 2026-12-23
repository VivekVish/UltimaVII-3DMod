// Trent's workshop has no surviving roof modules. Dress the two open
// yards from the surviving masonry, the metal table and the debris. The
// forge, trough and Soul Cage are independent working game objects.
import {CatmullRomCurve3,ExtrudeGeometry,LatheGeometry,Path,RingGeometry,Shape,
  TubeGeometry,Vector2,Vector3} from './lib/three.module.min.js'

const {PI,sin,cos}=Math,half=PI/2,sides=[-1,1]
const coal=0x292321,iron=0x40383a,blue=0x42444b,steel=0x7e8083,edge=0x9c9280
const gold=0xd2a561,bronze=0xb2793d,copper=0x884927,rust=0x60382a
const oak=0x815439,burnt=0x442f26,walnut=0x5e3828,ash=0x6e6156,slate=0x786b61
const turn=points=>new LatheGeometry(points.map(p=>new Vector2(...p)),24)
const tube=(points,r)=>new TubeGeometry(new CatmullRomCurve3(points.map(p=>new Vector3(...p))),20,r,7)

// A small winding vise is part of the bench, riveted through the apron.
function vise(b){
  const x=-1.534,z=-1.193
  b.cylinder('forged',iron,x,1.022,z,.497,.071,.497)
  b.cylinder('forged',blue,x,1.094,z,.283,.12,.283)
  b.block('forged',steel,x,1.146,z,.236,.092,.53)
  for(const s of sides){
    b.box('forged',blue,x,1.192,z+.156*s,.32,.184,.135)
    b.block('forged',edge,x,1.285,z+.147*s,.356,.053,.119)
    b.block('iron',coal,x,1.269,z+.081*s,.349,.067,.019)
    b.tower('brass',bronze,x+s*.173,1.068,z,.047,.026,.047)
  }
  b.cylinder('forged',iron,x,1.124,-1.407,.097,.151,.097,0,half)
  b.cylinder('brass',edge,x,1.122,-1.461,.032,.449,.033,.78)
  for(const s of sides)b.ball('brass',bronze,x-.15*s,1.122+.152*s,-1.461,.054,.054,.054)
}

let crook,bonnet
function benchLamp(b,lights){
  crook??=tube([[-.428,1.475,0],[-.431,1.874,0],[-.321,2.032,0],
    [-.064,2.038,0],[.062,1.94,0],[.062,1.881,0]],.032)
  bonnet??=turn([[.036,.224],[.084,.182],[.103,.124],[.216,.051],[.263,.041],
    [.267,.069],[.205,.084],[.126,.145],[.113,.201],[.066,.242]])
  b.tower('forged',iron,-.428,1.026,0,.362,.064,.362)
  b.tower('brass',bronze,-.428,1.065,0,.198,.056,.198)
  b.cylinder('forged',iron,-.428,1.341,0,.086,.547,.086)
  b.primitive(crook)('forged',blue,0,0,0,1,1,1)
  for(const h of [1.232,1.427,1.592])
    b.tower('brass',bronze,-.428,h,0,.114,.041,.114)
  b.primitive(bonnet)('brass',copper,.062,1.659,0,1,1,1)
  b.cylinder('brass',gold,.062,1.712,0,.521,.013,.521)
  b.ball('flame',0xffb249,.062,1.603,0,.221,.257,.221)
  b.tower('brass',bronze,.062,1.507,0,.277,.061,.277)
  for(const s of sides){
    b.panel('aura',0,.062,1.603,s*.113,1.104,1.02,1,0,0,s<0?PI:0)
    for(const t of sides)b.block('forged',iron,.062+.098*s,1.611,.098*t,.021,.193,.021)
  }
  lights.push(b.point(.17,1.696,-.256))
}

// A padded inlay sits flush with the metal, under the actual loose music
// box at 233,1584. Its two interlocking rings echo the lid and wedding ring.
let thread
function needlework(b){
  const wine=0x87253a,velvet=0x582239
  b.block('linen',velvet,1,.994,-.684,1.364,.012,1.529)
  b.panel('linen',wine,1,1.001,-.684,1.281,1.435,1,0,-half)
  b.block('linen',wine,1,.808,-1.458,1.361,.385,.021)
  b.block('linen',gold,1,.663,-1.471,1.322,.016,.008)
  for(const s of sides){
    b.block('linen',gold,1+s*.614,1.002,-.681,.014,.002,1.376)
    b.block('linen',gold,1+s*.614,.844,-1.471,.014,.364,.009)
    b.block('linen',gold,1,1.002,-.681+s*.682,1.236,.002,.014)
    b.block('linen',bronze,1+s*.423,.812,-1.474,.073,.073,.009,PI*.25)
    b.ring('linen',gold,1+s*.073,.819,-1.478,.182,.182,.16)
  }
  thread??=new RingGeometry(.078,.088,28)
  for(const s of sides)b.primitive(thread)('linen',gold,1+s*.053,1.004,-.241,1,1,1,0,-half)
  if(!b.near)return
  for(let i=-9;i<=9;i++){
    b.block('linen',i%2?bronze:velvet,1+i*.068,.595+.004*sin(i),-1.459,.019,.057,.017)
    if(i%2)continue
    b.block('linen',gold,1+i*.064,1.003,-.417,.034,.002,.034,0,0,PI/4)
  }
}

function ironTable(b,lights){
  b.shade(0,0,0,6.944,4.42)
  b.shade(0,0,0,5.212,3.15)
  // The heavy three-plate top of 890/3 is one unit above the paving.
  b.beam('wood',walnut,0,.851,0,4.815,.172,2.805)
  for(let i=-1;i<=1;i++)b.beam('forged',i?0x696365:steel,0,.959,i*.964,4.878,.068,.957)
  for(const s of sides){
    const u=2.164*s
    b.block('forged',iron,0,.912,1.415*s,4.917,.161,.071)
    b.block('forged',blue,2.426*s,.888,0,.075,.217,2.857)
    b.box('wood',burnt,u,.138,0,.321,.237,2.753)
    b.box('wood',oak,u,.423,0,.275,.315,2.082)
    b.block('forged',iron,0,.548,1.142*s,4.396,.073,.127)
    for(const t of sides){
      const v=t*1.213
      b.box('wood',walnut,u,.462,v,.304,.741,.29)
      b.box('forged',iron,u,.141,v,.353,.241,.389)
      b.box('forged',iron,u,.726,v,.346,.198,.349)
      b.block('forged',steel,1.884*s,.52,v,.837,.102,.108,-s*.792)
      b.tower('brass',bronze,u,.724,t*1.392,.079,.022,.079,0,half)
      b.shade(u,0,v,.887,.761)
    }
    b.block('wood',coal,0,.664,1.228*s,3.954,.231,.193)
    for(let i=-2;i<=2;i++){
      b.block('wood',i%2?oak:walnut,i*.761,.665,1.334*s,.733,.194,.066)
      b.block('forged',blue,i*.761,.657,1.379*s,.227,.097,.026)
      b.tower('brass',bronze,i*.761,.662,1.409*s,.061,.065,.061,0,half)
    }
    for(let i=-5;i<=5;i++){
      const u=i*.432
      b.tower('brass',bronze,u,.904,1.455*s,.061,.019,.061,0,half)
      if(b.near)b.tower('forged',iron,u,.994,1.321*s,.064,.012,.064)
    }
  }
  b.box('wood',burnt,0,.281,0,4.23,.132,.216)
  // Embedded brass rule, square dog holes, scoring in the working face.
  b.block('brass',bronze,-.092,.994,1.014,4.192,.006,.143)
  if(b.near)for(let i=-25;i<=25;i++){
    const x=i*.08-.092
    b.block('iron',iron,x,.998,1.049,.012,.003,i%5?.047:.089)
    if(i%5===0)b.block('iron',coal,x,.994,.758,.091,.007,.091)
  }
  for(let i=0;i<21;i++){
    const x=-1.511+.355*cos(i*4.73),z=-.198+.421*sin(i*2.413)
    b.block('iron',i%3?blue:edge,x,.994,z,.29+.22*cos(i),.004,.012,0,0,i*.361)
  }
  vise(b)
  needlework(b)
  benchLamp(b,lights)
}

function liftingChain(b){
  const x=-1.133,z=1.062
  b.tower('forged',iron,x,2.636,z,.186,.114,.186)
  for(let i=0;i<8;i++)
    b.ring('forged',i%3?steel:iron,x,2.546-.1*i,z,.123,.186,.174,0,0,(i%2)*half+.316)
  b.ring('forged',iron,x,1.717,z,.279,.296,.252)
  b.block('brass',rust,x,1.59,z,.47,.059,.052)
  for(const t of sides){
    b.block('forged',blue,x+t*.159,1.484,z,.042,.231,.044,.323*t)
    b.tower('brass',edge,x+t*.159,1.446,z,.057,.079,.057,0,half)
  }
}

// A wrought smoke gatherer cantilevered over the existing 739 firepit.
// Its supports rest on the north rim, clear of the live coal and of the
// four approaches. Heat, light and sparks still come from the firepit.
function gatherer(b){
  for(const s of sides){
    const x=s*1.138
    b.box('forged',iron,x,1.883,-.991,.142,1.832,.143)
    b.box('forged',blue,x,2.699,0,.148,.152,2.489)
    b.block('forged',blue,x,2.233,-.535,.113,.103,1.274,0,-.805)
    b.block('forged',coal,x,1.047,-.991,.379,.133,.321)
    for(const h of [1.146,2.027,2.641])
      b.block('brass',rust,x,h,-.991,.18,.076,.208)
    for(const t of sides)b.tower('forged',steel,x+t*.119,1.123,-.987,.046,.036,.046)
  }
  for(let i=0;i<4;i++){
    const a=i*half
    // Bent sheet iron over a riveted angle frame. Each narrower strip
    // runs up the sloping cheek, leaving a hollow throat in the middle.
    for(let j=0;j<8;j++){
      const t=(j+.5)/8,r=1.424-t*.984
      b.block('forged',j%2?iron:blue,r*sin(a),2.792+t*1.119,r*cos(a),
        2*r+.105,.205,.082,0,-.721,a)
    }
    b.block('forged',rust,1.433*sin(a),2.731,1.433*cos(a),2.945,.212,.129,0,0,a)
    b.block('forged',coal,1.481*sin(a),2.622,1.481*cos(a),3.008,.061,.106,0,0,a)
    for(let j=-4;j<=4;j++)b.tower('brass',bronze,1.508*sin(a)+j*.31*cos(a),2.724,
      1.508*cos(a)-j*.31*sin(a),.059,.041,.059,0,half,a)
    const corner=a+PI/4
    b.block('forged',blue,1.351*sin(corner),3.339,1.351*cos(corner),.185,1.837,.194,0,-.893,corner)
    b.block('masonry',ash,.432*sin(a),4.409,.432*cos(a),.907,1.137,.155,0,0,a)
    b.block('stone',slate,.481*sin(a),4.892,.481*cos(a),1.123,.21,.193,0,0,a)
    b.block('forged',iron,.491*sin(a),3.891,.491*cos(a),1.108,.157,.142,0,0,a)
    b.block('forged',iron,.521*sin(a),4.548,.521*cos(a),1.111,.073,.062,0,0,a)
  }
  for(let i=-3;i<=3;i++)b.block('forged',coal,i*.106,3.869,0,.033,.061,.915)
  liftingChain(b)
  // Hammer scale in the outer mortar joints. Keep clear of the cooling
  // iron on the rim and leave the entire ironworking surface exposed.
  if(b.near)for(let i=0;i<42;i++){
    const a=i*2.399,r=2.053+.531*sin(6.17*i)**2
    const size=.032+.081*cos(i*.689)**2
    b.rock('forged',i%3?coal:rust,r*sin(a),.016,r*cos(a),size,.036,size*.624,0,0,a)
  }
  b.shade(0,0,0,6.612,6.612)
  b.shade(0,0,0,7.124,7.124)
}

// The two horseshoes are real, separately liftable objects, with the
// heels turned in opposite directions. Punch six holes through each shoe.
let shoe
function horseshoe(b){
  if(!shoe){
    const u=new Shape()
    u.moveTo(-.21,-.189)
    u.lineTo(-.222,.009)
    u.bezierCurveTo(-.222,.294,.222,.294,.222,.009)
    u.lineTo(.21,-.189)
    u.lineTo(.141,-.189)
    u.lineTo(.147,.006)
    u.bezierCurveTo(.147,.185,-.147,.185,-.147,.006)
    u.lineTo(-.141,-.189)
    u.closePath()
    for(const s of sides)for(const [x,y] of [[.175,-.083],[.183,.011],[.151,.106]]){
      const hole=new Path()
      hole.absarc(x*s,y,.016,0,2*PI)
      u.holes.push(hole)
    }
    shoe=new ExtrudeGeometry(u,{depth:.029,curveSegments:9,bevelSize:.005,
      bevelThickness:.005,bevelSegments:1}).rotateX(-half)
  }
  b.primitive(shoe)('forged',0x9c8c75,0,.006,0,1,1,1)
  for(const s of sides)b.box('forged',blue,.175*s,.046,.159,.079,.041,.079)
  b.shade(0,0,0,.77,.776)
}

function filings(b,frame){
  const a=frame===17?.784:-.921
  b.block('forged',steel,0,.027,0,.399,.049,.047,0,0,a)
  b.block('forged',iron,.22,.033,-.16*sin(a),.198,.053,.06,0,0,-a*.75)
  for(let i=0;i<13;i++){
    const x=sin(14*i+frame)*.329,z=cos(2.27*i)*.268
    b.rock('brass',i%3?iron:steel,x,.016,z,.064,.032,.047,0,0,i)
  }
  b.shade(0,0,0,.894,.83)
}

// The charred shards (201/9–12) used to read as the same heap of rocks
// as the collapsed stonework. Keep each entirely within its own 2x2 tile.
function splinters(b,onRim){
  const len=onRim?.784:1.333
  b.box('wood',burnt,0,.094,0,len,.183,.229)
  b.block('wood',coal,0,.186,.036,len-.03,.024,.108)
  for(const s of sides){
    for(let i=-2;i<=2;i++){
      const w=.087+.049*cos(i*32+s)
    b.block('wood',i%2?oak:ash,s*(len/2+w*.404),.079+.03*sin(s*i),i*.043,w,.097,.042,0,0,.12*s)
    }
  }
  if(!onRim){
    b.block('wood',coal,.297,.203,.158,.98,.114,.146,-.029,.12,1.418)
    for(let i=0;i<9;i++)b.rock('plaster',i%2?ash:coal,.54*cos(i*4),.047,sin(2.7*i)*.481,.15,.097,.131,0,0,i)
  }
  b.shade(0,0,0,len+.816,.937)
}

// Broken ends of the rafters on the wall plate. Only the ends remain:
// there is clear sky over the bench and no false roof across either room.
function lintel(b,seed){
  b.box('wood',burnt,0,2.584,0,4.032,.192,.444)
  b.panel('shadow',0,0,2.15,.412,4.43,1.62)
  for(let i=-2;i<=2;i++){
    const x=i*.786
    const length=.584+.826*sin(i*7+seed)**2
    b.box('wood',i%2?coal:burnt,x,2.788,length/2-.314,.174,.247,length,.031*i,-.144)
    for(const s of sides)b.block('wood',i%2?walnut:burnt,x+.043*s,2.735+length*.064,
      length-.248,.077,.131,.224+.117*s*cos(i),.141*i,-.241)
    if(b.near&&i%2)b.block('forged',iron,x,2.74,-.104,.222,.321,.108)
  }
  for(const s of sides){
    b.box('wood',burnt,s*1.753,2.205,.423,.219,.837,.191)
    b.block('wood',walnut,s*1.539,2.271,.488,.769,.107,.137,.766*-s)
    b.block('forged',iron,s*1.753,1.931,.449,.237,.073,.194)
  }
}

// The pair of heavy peg rails survive on the south and rear walls.
// Dies remain pinned through their centres, with a loop of forge chain.
function rack(b,chains){
  b.box('boards',burnt,0,1.372,.428,3.188,1.296,.136)
  for(const s of sides){
    b.box('wood',walnut,0,1.346+.627*s,.535,3.344,.155,.228)
    b.block('forged',iron,1.439*s,1.331,.563,.159,1.416,.119)
    for(const y of [.783,1.974])b.tower('brass',bronze,1.439*s,y,.643,.068,.084,.068,0,half)
  }
  for(let i=-3;i<=3;i++){
    const u=i*.383
    b.tower('forged',steel,u,1.817,.627,.057,.248,.057,0,half)
    b.tower('brass',bronze,u,1.819,.763,.094,.033,.094,0,half)
    if(chains){
      if(i===-1||i===2)continue
      const n=4+(i+3)*5%7
      for(let j=0;j<n;j++)b.ring('forged',i%2?steel:rust,u,1.74-j*.092,.644,
        .109,.188,.214,0,0,j%2?half:0)
    }else{
      if(i===-2||i===1)continue
      const tall=.21+.021*(i+3)
      b.ring('forged',i%2?0x968775:steel,u,1.737,.614,.279,.31,.47)
      b.block('forged',iron,u,1.587-tall/2,.611,.11,tall,.08)
      b.beam('forged',i%2?0x554846:ash,u,1.491-tall,.615,.284,.252,.103)
      b.tower('iron',coal,u,1.491-tall,.673,.119,.017,.118,0,half,i*.515)
    }
  }
  b.shade(0,0,.59,4.881,1.942)
}

// Wall plates below the surviving corner blocks are heavily smoke-stained.
// Leave the collapsed eastern side, the entrance to the smithy, open.
function rebuildCorner(b,x,y){
  b.block('wood',burnt,0,2.606,0,.911,.222,.914)
  const h=.244+.548*sin(x+y)**2
  b.box('wood',coal,0,2.638+h*.5,0,.369,h,.368)
  b.block('forged',rust,0,2.763,0,.425,.109,.423)
  for(let i=0;i<4;i++){
    b.block('wood',i%2?burnt:coal,.114*sin(i*4),2.648+h,.122*cos(i*5),.132,
      .156+.136*sin(4*i+x)**2,.178,.246*sin(i))
    const a=i*half
    b.panel('shadow',0,.519*sin(a),1.81,.519*cos(a),1.431,2.488,1,0,0,a)
  }
}

function remnant(b,seed){
  b.beam('stone',slate,0,1.003,0,4.022,.136,.941)
  for(const s of sides){
    const h=1.57+.311*sin(seed+5*s)
    b.box('wood',burnt,1.864*s,1+h/2,0,.167,h,.318)
    b.block('wood',coal,1.857*s,1+h,0,.187,.087,.313,.153*s)
    b.block('wood',burnt,1.607*s,.973+h,0,.739,.149,.216,-.203*s)
    b.block('forged',iron,1.868*s,1.183,0,.194,.147,.391)
    b.block('forged',steel,1.673*s,1.147,.163,.577,.071,.036)
    b.shade(1.91*s,0,0,.927,1.569)
    if(!b.near)continue
    for(let j=0;j<4;j++)
      b.block('wood',j%2?coal:walnut,(1.212+.058*cos(j))*s,.988+h+j*.037,j*.032,
        .385+.124*cos(17*j),.042,.064,-.144*s)
  }
}

let pipe
function spout(b){
  // The empty trough still takes buckets at three levels. Its lining,
  // drain and water surface all belong to the animated trough itself.
  b.beam('stone',slate,.272,1.091,0,.797,.503,.842)
  b.tower('forged',iron,.272,1.203,.427,.448,.147,.448,0,half)
  b.tower('brass',bronze,.272,1.203,.504,.317,.058,.317,0,half)
  pipe??=tube([[0,0,.514],[0,.156,.785],[0,.286,1.077],[0,.246,1.357],[0,.116,1.43]],.067)
  b.primitive(pipe)('forged',0x6e6353,.272,1.203,0,1,1,1)
  b.tower('brass',bronze,.272,1.304,1.43,.181,.124,.181)
  b.cylinder('iron',coal,.272,1.239,1.43,.129,.012,.129)
  for(let j=0;j<6;j++){
    const a=j*PI/3
    b.tower('brass',bronze,.272+.185*cos(a),1.203+.185*sin(a),.511,.041,.04,.041,0,half)
  }
}

function smithWall(b,o){
  const {x,y,w,d,shape:s}=o
  const across=s===253||s===346
  const angle=across?(y===1599?PI:0):(x===239?-half:half)
  const u=x-(w-1)/2,v=y-(d-1)/2
  b.origin(u,0,v,angle)
  if(s===253||s===348){
    lintel(b,x+y)
    if(s===253&&y===1599||s===348&&y===1573)rack(b,x===229||x===239)
  }else{
    remnant(b,x+y)
    if(s===359&&x===224&&y===1593)spout(b)
  }
  b.origin(u,0,v,across?0:-half)
}

export function trentSmithy(b,o,lights){
  const {shape:s,x,y,z,frame:f}=o
  if(x<223||x>240||y<1568||y>1599)return false
  if(s===201&&f>=9&&f<=12&&o.w===2&&o.d===2){
    const rim=z===2&&x===230&&y===1572
    b.origin(x-(rim?.111:.5),z*.5,y-(rim?.863:.5),rim?-.224:f*half+.649)
    splinters(b,rim)
    return true
  }
  if(z!==0)return false
  // Shape 739 is drawn by the animated workshop. Its eastern scorch
  // mark is fixed in the building survey, unlike the loose debris on top.
  if(s===204&&x===233&&y===1573&&f===2){
    b.origin(230.5,0,1572.5)
    gatherer(b)
    b.origin(233,0,1572.5,-half)
    return false
  }
  if(s===253||s===348||s===346||s===359){
    smithWall(b,o)
    return false
  }
  if(s===425)rebuildCorner(b,x,y)
  if(s===890&&x===234&&y===1586&&f===3)ironTable(b,lights)
  else if(s===998&&(f===0||f===1)){
    b.origin(x,0,y,f?PI+.546:-.361)
    horseshoe(b)
  }else if(s===415&&(f===17||f===18))filings(b,f)
  else return false
  return true
}
