// Erethian's study. The original lifts are coarse: a plate and a book
// both occupy an entire half-unit. Keep the engine's positions intact and
// share the visible support heights between the scenery and the reticle.
import {Box3,Vector3,TorusGeometry} from './lib/three.module.min.js'
import {sageProp} from './arch-sage.js'
import {studyProp} from './arch-study.js'
import {provision} from './provisions.js'
import {infinityScroll} from './infinity.js'

const {PI,sin,cos}=Math,half=PI/2,sides=[-1,1]
const oak=0x976038,walnut=0x643523,dark=0x361d18,bronze=0x81502e,gold=0xd9a454
const blue=0x173352,iron=0x252331,cream=0xf3deb2,ink=0x321c1c
const hides=[0x644523,0x2c2935,0x385036,0x7f522f,0x502126,0x223769,0x76301b,0x594026]
const volume=.128,rug=.029

function prop(o,objects){
  const {x,y,z,shape:s,frame:f}=o
  if(o.actor||x<2164||x>2172||y<1508||y>1520||z>3)return
  const below=id=>objects.some(p=>p.shape===id&&p.x===x&&p.y===y&&p.z===z-1&&!p.actor)
  if(x===2171&&y===1517){
    if(s===717&&f===4&&z===2)return [1.004,.68,.078,.68]
    if(s===377&&f===2&&z===3&&below(717))return [1.051,.392,.19,.37]
  }
  if(s===388&&y===1517&&z===2&&(x===2170||x===2172))return [1,.24,.093,.56]
  if(s===642){
    if((x===2169&&y===1510||x===2170&&y===1511)&&f%3===1){
      const count=objects.filter(p=>p.x===x&&p.y===y&&p.shape===642&&p.frame%3===1&&p.z<z&&!p.actor).length
      return [rug+count*volume,.56,volume,.66]
    }
    if(x===2164&&y===1508&&f===18&&z===0)return [rug,.88,.148,.72]
    if((x===2167&&y===1510&&f===5||x===2169&&y===1512&&f===20)&&z===0)return [rug,.47,.44,.42]
  }
  if(s===675&&x===2164&&y===1508&&z===1&&f===1&&below(642))return [rug+.132,.49,.91,.35,.217]
  if(s===546&&x===2169&&y===1520&&z===1&&f===8&&below(546))return [.037,.71,.112,.69]
  if(s===797&&z===0&&(x===2166&&y===1510||x===2167&&y===1513))return [rug,1.05,.152,1.12,-.5,-.5]
}

export function westernStudyBox(o,objects){
  const p=prop(o,objects)
  if(!p)return
  const [base,w,h,d,dx=0,dz=0]=p
  const nib=o.shape===675?-.095:0
  return new Box3().setFromCenterAndSize(new Vector3(o.x+dx+nib,base+h*.5,o.y+dz),new Vector3(w,h,d))
}

function book(b,f){
  const hide=hides[Math.floor(f/3)%hides.length]
  b.shade(0,0,0,.72,.73)
  b.block('linen',cream,.007,.063,0,.413,.095,.526)
  b.cylinder('iron',hide,-.213,.064,0,.107,.554,.123,0,half)
  for(const s of sides){
    b.beam('iron',hide,0,.064+.054*s,0,.471,.02,.557)
    if(!b.near)continue
    b.block('brass',gold,s*.199,.126,0,.006,.003,.467)
    b.block('brass',gold,0,.126,s*.23,.401,.003,.006)
    for(const t of sides)b.block('brass',gold,s*.179,.126,t*.208,.024,.003,.024,0,0,PI/4)
    for(const z of [.092,.182])b.cylinder('brass',gold,-.214,.064,s*z,.111,.018,.126,0,half)
    b.block('iron',0xaa7847,.215,.064+.019*s,0,.006,.005,.518)
  }
  b.block('brass',gold,0,.125,0,.121,.004,.121,0,0,PI/4)
  b.block('iron',hide,0,.127,0,.085,.002,.085,0,0,PI/4)
}

function scroll(b,o){
  const f=o.frame,illuminated=infinityScroll(o)
  b.shade(0,0,0,1.38,1.22)
  b.block('linen',cream,0,.013,0,.791,.015,.837)
  for(const s of sides){
    b.cylinder('linen',cream,0,.066,.41*s,.132,.807,.132,half)
    for(const t of sides){
      b.cylinder('brass',bronze,t*.434,.066,.41*s,.093,.068,.093,half)
      b.cylinder('brass',gold,t*.468,.066,.41*s,.111,.025,.111,half)
      b.block('iron',0x8a401e,t*.353,.022,0,.006,.002,.665)
    }
    if(!b.near)continue
    if(illuminated){
      // Twin cobalt loops on a gilt field above the two columns.
      b.ring('brass',gold,s*.078,.025,-.219,.205,.144,.158,0,half,s*.29)
      b.ring('polished',blue,s*.078,.028,-.219,.201,.14,.11,0,half,s*.29)
      b.block('iron',blue,.328*s,.023,0,.019,.003,.621)
      for(const t of sides)b.block('brass',gold,.328*s,.026,.299*t,.05,.004,.05,0,0,PI/4)
    }
    for(let j=0;j<12;j++)for(let i=0;i<4;i++){
      if(illuminated&&j<4)continue
      if(s>0&&j>8&&i>=1)continue
      const width=.052+.014*cos(i*17+j*5+f)
      b.block('iron',j===(illuminated?4:0)?0x8c2b1e:ink,s*.161+(i-1.5)*.073,.022,-.275+j*.048,width,.002,.011)
    }
  }
  b.cylinder('polished',illuminated?blue:0x9a2019,.213,.037,.195,.137,.032,.137)
  b.ring('brass',gold,.213,.054,.195,.105,.105,.054,0,half)
}

function placeSetting(b,o){
  if(o.shape===717){
    b.shade(0,0,0,.88,.88)
    b.cylinder('polished',blue,0,.01,0,.447,.02,.447)
    b.cylinder('polished',cream,0,.032,0,.581,.03,.581)
    b.ring('polished',cream,0,.049,0,.667,.667,.303,0,half)
    b.ring('brass',gold,0,.072,0,.654,.654,.059,0,half)
    if(b.near)for(let i=0;i<21;i++){
      const a=i*PI*2/21
      b.block('polished',blue,.276*sin(a),.073,.276*cos(a),.015,.003,.021,0,0,a+.7)
    }
  }else if(o.shape===377)provision(b,2)
  else {
    const silver=0xb6babd
    b.shade(0,0,0,.359,.695)
    b.beam('wood',dark,0,.022,.133,.061,.044,.26)
    for(const z of [.012,.212,.254])b.tower('brass',gold,0,.03,z,.074,.025,.058,0,half)
    b.block('polished',silver,0,.026,-.05,.03,.027,.126)
    if(o.frame===2){
      b.block('polished',silver,0,.03,-.121,.103,.021,.067)
      for(const x of [-.04,0,.04])b.beam('polished',silver,x,.047,-.192,.014,.016,.127,0,.311)
    }else b.ball('polished',silver,0,.036,-.157,.147,.035,.205,0,.162)
  }
}

// Beeswax lights on the furniture and in the two iron gallery brackets.
function lamp(b,lights,x,y,z){
  b.tower('brass',bronze,x,y+.024,z,.332,.048,.332)
  b.tower('brass',gold,x,y+.052,z,.281,.021,.281)
  b.cylinder('brass',bronze,x,y+.157,z,.088,.203,.088)
  for(const h of [.084,.207,.254])b.ball('brass',gold,x,y+h,z,.143,.068,.143)
  b.tower('brass',bronze,x,y+.287,z,.273,.065,.273)
  b.tower('brass',gold,x,y+.32,z,.295,.016,.295)
  b.cylinder('linen',cream,x,y+.45,z,.142,.261,.142)
  if(b.near)for(let i=0;i<9;i++){
    const a=i*2.17,h=.057+.046*sin(13*i)
    b.ball('linen',cream,x+.069*sin(a),y+.572-h*.5,z+.069*cos(a),.022,h,.022)
  }
  b.cylinder('iron',ink,x,y+.59,z,.015,.051,.015)
  b.ball('flame',0xff8915,x,y+.653,z,.069,.117,.069)
  b.cone('flame',0xff6715,x,y+.724,z,.058,.114,.058,-.144)
  b.ball('flame',0xffed84,x,y+.639,z,.074,.071,.074)
  for(const a of [0,half])b.panel('aura',0xff812c,x,y+.667,z,.811,.931,1,0,0,a)
  lights.push(b.point(x,y+.77,z))
}

function table(b,lights){
  b.origin(2171,0,1516)
  b.shade(0,0,0,4.94,4.81)
  for(const s of sides){
    b.beam('wood',walnut,s*1.282,.796,0,.112,.212,2.62)
    b.beam('wood',walnut,0,.796,s*1.282,2.62,.212,.112)
    for(const t of sides){
      const x=s*1.278,z=t*1.278
      b.tower('wood',walnut,x,.452,z,.16,.897,.16)
      b.shade(x,0,z,.617,.617)
      for(const h of [.092,.711]){
        b.beam('wood',oak,x,h,z,.197,.182,.197)
        b.tower('brass',bronze,x,h+.067,z,.228,.031,.228,0,0,PI/8)
      }
      b.ball('wood',oak,x,.534,z,.254,.167,.254)
      for(const h of [.46,.603])b.tower('brass',gold,x,h,z,.207,.026,.207)
      if(b.near&&t===1)for(let i=-3;i<=3;i++){
        const u=i*.31
        b.block('brass',bronze,u,.798,s*1.341,.097,.097,.021,PI/4)
        b.block('brass',bronze,s*1.341,.798,u,.021,.097,.097,0,PI/4)
        b.rock('brass',gold,u,.798,s*1.358,.062,.062,.031)
        b.rock('brass',gold,s*1.358,.798,u,.031,.062,.062)
      }
    }
  }
  b.beam('wood',dark,0,.913,0,2.969,.109,2.969)
  for(let i=-4;i<=4;i++)b.block('wood',i%2?oak:0x875632,0,.98,i*.325,2.922,.04,.322)
  for(const s of sides)for(const d of [1.326,1.353]){
    b.block('brass',gold,s*d,.999,0,.012,.006,d*2)
    b.block('brass',gold,0,.999,s*d,d*2,.006,.012)
  }
  b.block('linen',blue,0,1,0,.875,.008,2.936)
  for(const s of sides){
    b.block('linen',blue,0,.748,s*1.499,.875,.484,.016)
    for(const t of sides){
      if(t===1)b.block('brass',gold,s*.381,1.005,0,.013,.003,2.936)
      b.block('brass',gold,s*.381,.748,t*1.509,.013,.481,.005)
    }
    b.block('brass',gold,0,.715,s*1.514,.218,.218,.005,PI/4)
    b.block('linen',blue,0,.715,s*1.518,.181,.181,.005,PI/4)
    if(b.near)for(let i=-10;i<=10;i++)b.cylinder('linen',gold,i*.041,.471,s*1.498,.017,.069,.017)
  }
  lamp(b,lights,-1.028,1,0)
}

// The recessed cases stay within the wall tile. The few loose volumes
// under the rug's northern edge are separate objects and can be read.
function library(b,o,lights){
  const width=o.d-.09,at=o.y-(o.d-1)*.5
  b.origin(o.x-.397,0,at,-half)
  b.block('wood',dark,0,1.235,.011,width,2.47,.032)
  for(const s of sides){
    const x=s*(width*.5-.055)
    b.beam('wood',walnut,x,1.24,.118,.147,2.47,.276)
    b.block('wood',oak,x,1.24,.258,.078,2.2,.032)
    for(const h of [.18,2.25]){
      b.block('brass',bronze,x,h,.134,.17,.058,.304)
      b.block('brass',gold,x,h,.292,.067,.067,.014,PI/4)
    }
  }
  for(let j=0;j<=4;j++){
    const y=.443+.464*j
    b.beam('wood',walnut,0,y,.134,width-.14,.065,.274)
    b.block('brass',bronze,0,y,.275,width-.16,.009,.012)
    if(j===4||!b.near)continue
    for(let k=0,x=-width*.5+.155;x<width*.5-.22;k++){
      const n=k*43+j*91+o.y,r=.046+.011*sin(n*8.33),h=.316+.061*cos(n*29.74)
      const z=.143+.025*cos(n*9),tint=hides[n%hides.length]
      b.block('iron',tint,x+r,y+.032+h*.5,z,r*2,h,.187)
      if(n%5!==0)for(const ratio of [.135,.793,.871]){
        b.block('brass',n%3?bronze:gold,x+r,y+.033+h*ratio,z+.095,r*1.97,.009,.005)
      }
      if(n%4===1)b.block('linen',0xb7945d,x+r,y+.033+h*.567,z+.095,r*1.36,.056,.005)
      x+=r*2+.006+(n%13===0?.097:0)
    }
  }
  for(const s of sides){
    b.block('wood',walnut,s*width*.23,.214,.118,width*.451,.393,.251)
    b.block('wood',oak,s*width*.23,.214,.251,width*.381,.257,.022)
    b.block('wood',dark,s*width*.23,.214,.267,width*.352,.185,.019)
    b.block('brass',bronze,s*width*.23,.214,.281,.094,.094,.013,PI/4)
  }
  b.beam('wood',walnut,0,2.367,.12,width,.112,.33)
  b.block('brass',gold,0,2.316,.279,width,.014,.02)
  if(o.y===1519||o.y===1511){
    const x=o.y===1519?-width*.5+.163:width*.5-.163
    b.block('forged',iron,x,1.308,.306,.183,.708,.102)
    b.beam('forged',iron,x,1.132,.584,.139,.102,.599)
    b.beam('forged',iron,x,.989,.498,.081,.545,.072,0,.861)
    b.ring('brass',bronze,x,1.446,.355,.283,.283,.092)
    lamp(b,lights,x,1.179,.811)
  }
}

// Brass meridian and latitude lines above the scattered writing supplies.
function panel(b,lights){
  b.origin(2167.5,0,1504.441)
  b.block('wood',walnut,0,1.38,0,3.818,2.077,.093)
  b.block('linen',blue,0,1.38,.055,3.62,1.928,.028)
  for(const s of sides){
    b.block('brass',bronze,s*1.767,1.38,.073,.014,1.841,.016)
    b.block('brass',bronze,0,1.38+s*.921,.073,3.548,.012,.016)
    b.beam('forged',iron,1.643*s,1.132,.307,.116,.057,.536)
    b.beam('forged',iron,1.643*s,.981,.244,.063,.492,.063,0,.84)
    lamp(b,lights,1.643*s,1.159,.479)
  }
  if(!b.near)return
  const wire=b.primitive(orbitWire)
  for(const radius of [.427,.723,.832])wire('brass',gold,0,1.386,.093,radius,radius,.6)
  for(const a of [-.48,.48]){
    wire('brass',bronze,0,1.386,.089,.818,.268,.6,a)
    wire('brass',gold,0,1.386,.089,.268,.818,.6,a)
  }
  b.ball('brass',gold,0,1.386,.118,.311,.311,.071)
  for(let i=0;i<46;i++){
    const a=i*PI/23,r=i%2?.778:.761
    b.block('brass',gold,r*sin(a),1.386+r*cos(a),.113,.013,.045,.011,-a)
    const x=1.69*sin(i*38),y=.824*cos(i*19.318)
    b.rock('brass',gold,x,1.386+y,.088,.031,.031,.021)
  }
}

const orbitWire=new TorusGeometry(1,.015,5,54)

function ceilingLamp(b,lights){
  // The lift-5 ceiling centres the reading light over the manuscript rug.
  b.origin(2167.86,2.02,1511.59)
  b.tower('forged',iron,0,.393,0,.77,.15,.77)
  b.tower('brass',bronze,0,.309,0,.73,.047,.73)
  b.tower('flame',0xff9046,0,.188,0,.512,.202,.512)
  b.tower('brass',gold,0,.074,0,.594,.04,.594)
  b.tower('forged',iron,0,.034,0,.489,.052,.489)
  b.ball('brass',gold,0,.033,0,.157,.127,.157)
  for(let i=0;i<8;i++){
    const a=PI*i/4
    b.block('brass',bronze,.27*sin(a),.188,.27*cos(a),.031,.218,.039,0,0,a)
  }
  lights.push(b.point(0,-.146,0))
}

export function westernStudyProp(b,o,objects,lights){
  if(o.x<2164||o.x>2175||o.y<1504||o.y>1522||o.actor)return false
  if(o.shape===1014&&o.x===2167&&o.y===1511&&o.z===5&&o.frame===0){
    ceilingLamp(b,lights)
    b.origin(2165.5,2.5,1509.5)
    return false
  }
  if(o.shape===253&&o.x===2169&&o.y===1504&&o.z===0&&o.frame===0){
    panel(b,lights)
    b.origin(2167.5,0,1504)
    return false
  }
  if(o.shape===633&&o.frame===1&&o.x===2172&&o.y===1517&&o.z===0){
    table(b,lights)
    return true
  }
  if(o.x===2175&&o.z===0&&o.frame===0&&
    (o.shape===366&&(o.y===1511||o.y===1522)||o.shape===871&&(o.y===1515||o.y===1519))){
    library(b,o,lights)
    b.origin(o.x,0,o.y-(o.d-1)*.5,-half)
    return false
  }
  const p=prop(o,objects)
  if(!p)return false
  const [base,,,,dx=0,dz=0]=p
  b.origin(o.x+dx,base,o.y+dz)
  if(o.shape===797)scroll(b,o)
  else if(o.shape===642&&o.frame%3===1)book(b,o.frame)
  else if(o.shape===642&&o.frame%3===2)sageProp(b,{...o,z:base*2})
  else if(o.shape===675||o.shape===642)sageProp(b,o)
  else if(o.shape===546)studyProp(b,o)
  else placeSetting(b,o)
  return true
}
