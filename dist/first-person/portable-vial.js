import {Color,Float32BufferAttribute,LatheGeometry,Vector2} from './lib/three.module.min.js'

// The short, pale 749:30 has a stopper rather than the long curved
// outlet on the other alchemical vessels. Flute the glass and its inner
// surface together, fading the cuts out at the shoulder and thick foot.
function turned(rows,sides=32){
  const geometry=new LatheGeometry(rows.map(([r,y])=>new Vector2(r,y)),sides)
  const position=geometry.attributes.position,colors=[]
  const paint=rows.map(([,,hex])=>new Color(hex))
  for(let i=0;i<=sides;i++){
    const facet=i%4===0?1:i%4===2?0:.18
    for(let j=0;j<rows.length;j++){
      const cut=rows[j][3]||0
      const k=i*rows.length+j
      const radius=1-.054*facet*cut
      position.setX(k,position.getX(k)*radius)
      position.setZ(k,position.getZ(k)*radius)
      const c=paint[j],light=1+cut*(i%4===1?.22:i%4===3?-.21:0)
      colors.push(c.r*light,c.g*light,c.b*light)
    }
  }
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  geometry.userData.bakedPaint=true
  geometry.computeVertexNormals()
  return geometry
}

const clear=0xcbe5eb,white=0xfafffd,silver=0xb9c7ce,shade=0x52616a
function blownGlass(){
  const shell=turned([[0,0,clear],[.054,0,clear],[.064,.004,white],[.068,.011,clear],
    [.068,.018,clear],[.066,.024,white],[.067,.032,clear,.4],[.068,.051,clear,1],
    [.068,.177,clear,1],[.067,.198,clear,.67],[.064,.212,clear,.31],
    [.057,.223,white],[.039,.235,clear],[.032,.244,clear],[.031,.254,clear],
    [.031,.288,clear],[.036,.29,white],[.038,.294,clear],[.038,.303,white],
    [.034,.307,clear],[.022,.307,white],[.022,.29,clear]],48)
  // A rolled edge at the surface of the liquid catches the light.
  const contents=turned([[0,.008,shade],[.054,.008,silver],[.059,.013,white],
    [.06,.019,0x769099],[.059,.024,0x394c50],[.06,.028,0xe2dec0,.4],
    [.061,.045,0xc4c4b5,1],[.061,.128,0x677f88,1],[.061,.174,0x384d57,1],
    [.061,.184,0x213038,1],[.06,.187,0xebe8ce,1],[.054,.184,0x6e8085],
    [.047,.182,0x36515c],[0,.182,0x829597]],48)
  const collar=turned([[.031,.254,shade],[.034,.255,silver],[.035,.258,white],
    [.034,.26,shade],[.033,.261,0xa68351],[.033,.265,0xd9b778],[.034,.266,shade],
    [.035,.268,white],[.034,.271,silver],[.031,.272,shade]])
  const stopper=turned([[0,.276,shade],[.019,.276,shade],[.021,.302,silver],
    [.022,.308,shade],[.029,.31,white],[.03,.314,silver],[.028,.317,shade],
    [.023,.32,silver],[.033,.327,0xe6edef],[.035,.34,silver],[.029,.347,white],
    [.021,.349,silver],[0,.349,white]],12)
  return {shell,contents,collar,stopper}
}

let vial
export function glassVial(b){
  b.shade(0,0,0,.275,.275)
  if(!b.near){
    b.cylinder('polished',silver,0,.105,0,.132,.21,.132)
    b.cylinder('polished',clear,0,.219,0,.094,.034,.094)
    b.cylinder('polished',white,0,.287,0,.063,.121,.063)
    return
  }
  const {shell,contents,collar,stopper}=vial??=blownGlass()
  b.primitive(shell)('hourGlass',white,0,0,0,1,1)
  b.primitive(contents)('polished',white,0,0,0,1,1)
  b.primitive(collar)('hourCase',white,0,0,0,1,1)
  b.primitive(stopper)('hourCase',white,0,0,0,1,1)
}
