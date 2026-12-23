import {hanging,pendant} from './arch-retreat.js'

// Buccaneer's Den. A shipwright's joinery and the same silver triangle
// as the island Retreat, with green copper, waxed oak and red damask.
const {PI,sin,cos}=Math,half=PI/2,quarter=PI/4,sides=[-1,1]
const walnut=0x593128,oak=0xa16436,ebony=0x301d1c,teak=0x854529
const bronze=0xa46b32,gold=0xf7ce87,sea=0x286262,blue=0x183f48
const ivory=0xe6d4ad,wine=0x681732,red=0xa42e32,pale=0xffe3a0

// The source carpet is a four-tile aisle with two stepped transepts.
// Leave the original nap visible between the embroidered borders.
function braid(b,x,z,w,yaw){
  b.origin(x,0,z,yaw)
  const band=(c,h,d,v=0)=>b.panel('linen',c,0,h,v,w,d,1,0,-half)
  band(wine,.009,.362)
  band(blue,.011,.238)
  for(const s of sides){
    band(gold,.013,.023,s*.143)
    band(bronze,.014,.022,s*.099)
  }
  if(b.near)for(let n=.25;n<w;n+=.5){
    b.panel('linen',gold,n-w*.5,.015,0,.117,.117,1,0,-half,quarter)
    for(const s of sides)b.panel('linen',bronze,n-w*.5+s*.119,.016,0,.152,.031,1,0,-half,s*.491)
  }
}

function compass(b,x,z,r){
  b.origin(x,0,z)
  const disc=(c,h,k)=>b.cylinder('linen',c,0,h-.001,0,r*k,.002,r*k,0,0,PI/12)
  disc(bronze,.009,2)
  disc(wine,.011,1.91)
  disc(gold,.013,1.652)
  disc(blue,.015,1.61)
  for(let i=0;i<16;i++){
    const a=i*PI/8,l=r*(i%2?.32:i%4?.55:.718)
    b.triangle('linen',i%2?bronze:gold,0,.017,0,r*.127,l,1,0,-half,a)
    b.triangle('linen',i%2?teak:ivory,0,.019,0,r*.067,l*.77,1,0,-half,a)
    b.panel('linen',gold,r*.866*sin(a),.014,r*.866*cos(a),r*.051,r*.051,1,0,-half,a+quarter)
  }
  disc(wine,.021,.493)
  disc(gold,.023,.341)
  // The triangular seal is readable from the east entrance.
  b.triangle('linen',blue,r*.062,.025,0,r*.22,r*.191,1,0,-half,half)
}

function aisle(b){
  for(const s of sides){
    braid(b,1459.798,1943.5+s*1.79,21,0)
    braid(b,1442.19,1943.5+s*1.79,3,0)
    braid(b,1446.5,1943.5+s*5.79,3.94,0)
    for(const t of sides){
      braid(b,1446.5+t*2.797,1943.5+s*2.775,1.94,half)
      braid(b,1446.5+t*2.294,1943.5+s*3.787,1,0)
      braid(b,1446.5+t*1.794,1943.5+s*4.78,2,half)
    }
  }
  for(const x of [1453,1459,1465])compass(b,x,1943.5,1.196)
}

function lantern(b,lights,x,y,z){
  b.tower('brass',bronze,x,y+.248,z,.346,.084,.346)
  b.spire('brass',sea,x,y+.176,z,.497,.183,.497)
  b.tower('flame',0xffcd75,x,y,z,.316,.254,.316)
  for(const s of sides){
    b.tower('brass',bronze,x,y+s*.142,z,.416,.061,.416)
    b.tower('brass',gold,x,y+s*.114,z,.38,.018,.38)
    b.panel('aura',0xffffff,x,y,z+s*.143,.934,.826,1,0,0,s<0?PI:0)
    b.panel('aura',0xffffff,x+s*.143,y,z,.934,.826,1,0,0,s*half)
  }
  b.spire('brass',sea,x,y-.183,z,.369,.154,.369,PI)
  b.tower('brass',gold,x,y-.242,z,.114,.088,.114)
  if(b.near)for(let i=0;i<8;i++){
    const a=quarter*i
    b.block('brass',bronze,x+.154*sin(a),y,z+.154*cos(a),.023,.269,.027,0,0,a)
  }
  lights.push(b.point(x,y-.041,z))
}

// Each doubled pier supports a short arch knee and an oak tie between
// opposite capitals. Only the north member emits the full-width tie.
function pier(b,o,lights){
  const s=o.y===1937?1:-1
  b.shade(0,0,0,3.411,1.873)
  for(const i of sides){
    b.block('terfinStone',ivory,0,1.25+i*1.155,0,1.924,.184,.941)
    b.block('brass',bronze,0,1.25+i*1.096,0,1.941,.041,.957)
    const x=i*.471
    b.tower('terfinStone',sea,x,1.25,0,.669,2.034,.669,0,0,PI/8)
    for(const t of sides){
      b.tower('terfinStone',ivory,x,1.25+t*1.022,0,.84,.223,.84,0,0,PI/8)
      b.tower('brass',bronze,x,1.25+t*.903,0,.712,.091,.712)
      b.tower('brass',gold,x,1.25+t*.816,0,.678,.025,.678)
    }
    if(b.near)for(let j=0;j<8;j++){
      const a=quarter*j
      b.block('brass',bronze,x+.307*sin(a),1.25,.307*cos(a),.049,1.622,.024,0,0,a)
      for(const t of sides)b.block('brass',gold,x+.322*sin(a),1.25+t*.693,.322*cos(a),.085,.085,.015,quarter,0,a)
    }
  }
  b.block('wood',walnut,0,2.535,0,1.896,.226,.939)
  b.block('wood',oak,0,2.239,s*.74,.159,.142,1.523,0,-s*.503)
  b.block('wood',walnut,0,1.945,s*.127,.452,.197,.409)
  b.block('brass',bronze,0,1.973,s*.334,.324,.089,.138)
  if(s<0)return
  b.block('wood',walnut,0,2.657,6.5,.231,.276,13.327)
  b.block('wood',teak,0,2.885,6.5,.136,.212,13.053)
  b.block('brass',bronze,0,2.516,6.5,.113,.023,12.167)
  for(const z of [1.31,3.54,6.5,9.46,11.69]){
    b.block('wood',oak,0,2.596,z,.332,.192,.23)
    b.tower('brass',gold,0,2.489,z,.126,.043,.126)
  }
  if(o.x===1455||o.x===1466||o.x===1445)for(const z of [1.808,11.192]){
    lantern(b,lights,0,2.334,z)
  }
}

function pew(b,o){
  b.origin(o.x,0,o.y,-half*(o.frame-4))
  b.shade(0,0,0,1.481,1.398)
  b.block('wood',walnut,0,.365,0,.81,.131,.802)
  const cushion=b.near?b.beam:b.block
  cushion('linen',sea,0,.463,-.041,.746,.108,.668)
  b.block('wood',teak,0,.817,.335,.672,.592,.093)
  cushion('linen',sea,0,.821,.282,.529,.432,.068)
  b.block('wood',oak,0,1.102,.341,.817,.107,.128)
  b.block('linen',blue,0,.814,.389,.548,.437,.019)
  if(b.near){
    b.cylinder('brass',bronze,0,.812,.403,.294,.016,.294,0,half)
    b.cylinder('polished',wine,0,.812,.414,.248,.014,.248,0,half)
    pendant(b,.867,.424,.194)
    for(const s of sides)b.block('brass',gold,0,.814+s*.214,.405,.533,.019,.021)
    b.block('brass',gold,0,1.106,.41,.646,.017,.017)
  }
  for(const s of sides){
    b.block('wood',walnut,.326*s,.569,.334,.092,1.138,.097)
    b.block('wood',walnut,.326*s,.172,-.323,.09,.344,.096)
    b.tower('brass',bronze,.326*s,1.14,.334,.123,.074,.123)
    if(b.near){
      b.block('wood',oak,.326*s,.16,0,.066,.076,.708)
      b.tower('brass',gold,.326*s,1.196,.334,.072,.06,.072)
      for(const t of sides){
        b.block('brass',gold,.228*s,.814+t*.16,.404,.036,.036,.018,quarter)
        b.block('brass',bronze,.157*s,.825+t*.108,.247,.029,.029,.012,quarter)
      }
    }
  }
}

function pulpit(b,x,y){
  // Align the broad face with the two-tile span. A speaker stands to
  // the west and reads the inclined, brass-edged writing surface.
  b.origin(x,0,y-.5,half)
  b.shade(0,0,0,2.617,1.747)
  b.box('wood',walnut,0,.09,0,1.861,.178,.931)
  b.block('brass',bronze,0,.177,0,1.75,.037,.859)
  b.box('wood',teak,0,.529,0,1.448,.714,.649)
  b.block('linen',blue,0,.532,.333,1.278,.594,.028)
  b.cylinder('brass',bronze,0,.533,.36,.574,.036,.574,0,half)
  b.cylinder('linen',wine,0,.533,.38,.49,.021,.49,0,half)
  pendant(b,.644,.394,.397)
  for(const s of sides){
    b.box('wood',walnut,s*.712,.507,.314,.171,.736,.178)
    b.block('brass',gold,s*.71,.531,.411,.03,.523,.02)
    for(const t of sides){
      b.tower('brass',bronze,s*.711,.526+t*.301,.313,.251,.071,.24)
      b.block('brass',gold,s*.416,.527+t*.155,.351,.123,.123,.018,quarter)
    }
  }
  b.box('wood',walnut,0,.902,0,1.858,.138,.936,0,-.164)
  b.block('brass',bronze,0,.952,0,1.88,.05,.944,0,-.164)
  b.box('wood',oak,0,.981,0,1.85,.078,.922,0,-.164)
  b.block('wood',ebony,0,.991,-.392,1.647,.095,.069,0,-.164)
  b.block('linen',blue,0,1.025,.028,1.537,.014,.689,0,-.164)
  for(const s of sides)b.block('brass',gold,s*.755,1.032,.028,.025,.012,.682,0,-.164)
}

function reliquary(b,o,lights){
  b.origin(o.x,0,o.y-.5,half)
  b.shade(0,0,0,2.532,1.756)
  b.box('wood',walnut,0,.141,0,1.831,.277,.835)
  b.block('brass',gold,0,.265,0,1.855,.041,.837)
  const disc=(finish,c,d,z,h)=>b.cylinder(finish,c,0,1.157,z,d,h,d,0,half)
  disc('wood',oak,1.72,-.061,.223)
  disc('brass',bronze,1.623,.061,.084)
  disc('linen',blue,1.485,.113,.034)
  disc('brass',gold,1.239,.138,.027)
  disc('linen',wine,1.164,.157,.032)
  pendant(b,1.443,.181,1.024)
  for(const s of sides){
    b.tower('brass',bronze,s*.796,1,0,.146,1.536,.163)
    b.spire('brass',gold,s*.796,1.909,0,.196,.318,.193)
    b.box('wood',walnut,s*.343,.352,0,.144,.297,.411)
  }
  if(b.near)for(let i=0;i<32;i++){
    const a=i*PI/16
    b.block('brass',i%4?gold:pale,.68*sin(a),1.157+.68*cos(a),.16,.048,i%4?.087:.162,.032,quarter-a)
  }
  b.block('wood',walnut,0,2.159,-.033,2.95,.178,.889)
  b.block('brass',gold,0,2.098,-.033,3.008,.029,.905)
  b.block('brass',bronze,0,2.252,-.033,3.125,.052,.921)
  for(const s of sides){
    b.block('wood',oak,s*.691,2.344,0,1.51,.167,.673,s*-.177)
    b.block('wood',walnut,s*1.267,1.065,-.565,.204,2.13,.097)
    b.block('wood',oak,s*1.267,2.087,-.482,.251,.143,.203)
    b.block('brass',gold,s*1.267,1.02,-.51,.033,1.934,.018)
    for(const h of [.14,.355,1.769,1.979])b.block('brass',bronze,s*1.267,h,-.562,.254,.093,.115)
    b.block('brass',bronze,s*.744,1.992,.192,.063,.177,.098)
    lantern(b,lights,s*.744,1.653,.23)
  }
}

// The north writing table and the easternmost pier share a corner.
// Fit the three plank runs around its stone plinth. All the book, bag
// and box positions still sit flush with the original lift-two surface.
function desk(b,north){
  b.shade(0,0,0,3.946,3.765)
  for(let i=-1;i<=1;i++){
    const notch=north&&i===-1
    const w=notch?1.97:2.944,x=notch?.493:0
    b.block('wood',walnut,x,.836,i*.982,w,.152,.979)
    b.block('brass',bronze,x,.914,i*.982,w,.021,.979)
    b.block('wood',oak,x,.959,i*.982,w-.018,.062,.978)
    b.panel('linen',i?wine:blue,x,.994,i*.982,w-.183,.851,1,0,-half)
    for(const s of sides){
      b.panel('linen',bronze,x,.997,i*.982+s*.361,w-.339,.016,1,0,-half)
      b.panel('linen',gold,x+s*(w/2-.169),.997,i*.982,.016,.734,1,0,-half)
    }
    if(b.near)for(let j=-1;j<=1;j++){
      if(j===-1&&notch)continue
      b.panel('linen',bronze,j*.982,.997,i*.982,.28,.28,1,0,-half,quarter)
      b.panel('linen',red,j*.982,.999,i*.982,.205,.205,1,0,-half,quarter)
    }
  }
  for(const i of sides){
    const x=i*1.185
    const cut=north&&i===-1
    b.block('wood',walnut,x,.136,cut?.492:0,.151,.167,cut?1.707:2.696)
    b.block('wood',teak,0,.671,i*.29,2.425,.187,.128)
    for(const j of sides){
      const z=cut&&j<0?-.208:j*1.154
      b.tower('wood',teak,x,.419,z,.214,.694,.214)
      b.tower('wood',walnut,x,.069,z,.297,.135,.297)
      b.tower('wood',oak,x,.729,z,.34,.117,.34)
      for(const h of [.236,.624])b.tower('brass',bronze,x,h,z,.254,.056,.254)
    }
  }
}

export function denFellowship(b,o,lights){
  const {x,y,z,shape:s,frame:f}=o
  if(x<1440||x>1471||y<1936||y>1951||o.actor)return false
  if(z===5&&x===1455&&y===1943&&s===156&&!f){
    aisle(b)
    return false
  }
  if(z!==0)return false
  if(s===920&&(f===2&&y===1937||f===3&&y===1950)&&[1445,1450,1455,1461,1466].includes(x))pier(b,o,lights)
  else if(s===873&&f>=4&&f<=7)pew(b,o)
  else if(s===724&&!f&&x===1441&&y===1944)reliquary(b,o,lights)
  else if(s===697&&!f)pulpit(b,x,y)
  else if(s===633&&!f&&x===1468&&(y===1939||y===1948))desk(b,y===1939)
  else if(s===849&&f===1&&y===1936&&[1454,1459,1470].includes(x))hanging(b,0,1.269,.622,3.623,1.918)
  else if(s===293&&f===1&&x===1440&&(y===1940||y===1949))hanging(b,0,1.269,-.631,3.592,1.925,PI)
  else return false
  return true
}
