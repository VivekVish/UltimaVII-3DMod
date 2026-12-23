import * as T from './lib/three.module.min.js'

const sides=[-1,1],half=Math.PI/2
const slate=0x53545a,ash=0xaaa18a,basalt=0x2b2d32,flint=0x837869
const bronze=0x946339,gold=0xdeb462,patina=0x426459
const stones=[0x817567,0x736e67,0x988d7c,0x807570,0x746661]

// Both faces use the same seventeen pieces. Splay the outer edges
// outwards, and cut a low segmental arch under the broken mountain lip.
let voussoirs
function archStones(){
  const curve=t=>2.757-.404*t*t-.137*t**6
  return Array.from({length:17},(_,i)=>{
    const l=(i-8.5)/8.5+.009,r=(i-7.5)/8.5-.009
    const h=i===8?.678:.482+.038*Math.sin(i*34)
    const y=i===8?-.084:0
    const shape=new T.Shape([[l*2,curve(l)+y],[r*2,curve(r)+y],
      [r*2.63,curve(r)+h],[l*2.63,curve(l)+h]].map(([x,y])=>new T.Vector2(x,y)))
    return new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:true,bevelSegments:1,
      bevelThickness:.033,bevelSize:.014}).translate(0,0,-.5)
  })
}

function arch(b){
  voussoirs??=archStones()
  for(const [i,stone] of voussoirs.entries()){
    const crown=i===8
    b.primitive(stone)('plaster',crown?ash:stones[i%5],0,0,0,1,1,crown?1.06:.85+.043*Math.sin(i*13))
    const t=(i-8)/8.5,angle=-Math.atan(.404*t+.411*t**5)
    const x=t*2.325,y=2.997-.404*t*t-.137*t**6
    const depth=.461+.023*Math.sin(i*13)
    if(crown){
      b.block('forged',bronze,0,y,.568,.22,.22,.063,half*.5)
      b.foliage('brass',gold,0,y,.595,.241,.241,.128)
    }else{
      b.block('plaster',slate,x,y,depth,.172,.172,.032,angle+half*.5)
      b.block('forged',bronze,x,y,depth+.015,.103,.103,.042,angle+half*.5)
    }
  }
}

function pier(b){
  b.shade(0,0,0,1.764,1.786)
  b.box('stone',slate,0,1.389,-.32,.877,2.778,.95)
  for(let i=0;i<5;i++){
    b.block('plaster',stones[i],0,.589+i*.326,.093,.711,.321,.581)
    b.block('forged',patina,0,.588+i*.326,.385,.348,.322,.036)
    for(const s of sides)b.block('brass',bronze,s*.179,.588+i*.326,.396,.027,.32,.036)
  }
  for(const s of sides){
    b.block('plaster',flint,s*.269,1.212,.358,.131,1.627,.133)
    b.block('plaster',ash,s*.269,1.212,.426,.061,1.629,.033)
  }
  for(const [y,h,w,d,tint] of [[.117,.234,.994,.957,slate],[.281,.103,.935,.921,ash],
    [.351,.047,.954,.967,bronze],[.4,.069,.81,.874,flint],[2.073,.08,.803,.889,ash],
    [2.156,.088,.899,.926,slate],[2.233,.062,.966,.957,slate],[2.359,.189,1.017,.998,ash],
    [2.579,.266,.893,.858,flint]]){
    b.block(tint===bronze?'brass':'plaster',tint,0,y,0,w,h,d)
  }
}

// The light sits just in front of its cage. A split hood and rim bars
// break up the glare without a separate transparent glass material.
function lantern(b,lights){
  b.block('forged',basalt,0,1.341,-.194,.314,.83,.174)
  b.tower('forged',bronze,0,1.028,0,.357,.114,.37)
  b.tower('brass',gold,0,1.069,0,.367,.027,.389)
  b.fire('flame',0xfda448,0,1.043,0,1.907,2.858,1.91)
  b.tower('brass',bronze,0,1.664,0,.367,.086,.372)
  b.spire('forged',patina,0,1.781,0,.396,.17,.387)
  b.spire('brass',bronze,0,1.868,0,.138,.144,.142)
  b.spire('forged',patina,0,.914,0,.313,.137,.309,Math.PI)
  for(let i=0;i<8;i++){
    const a=i*half/2
    b.block('forged',slate,.143*Math.cos(a),1.351,.143*Math.sin(a),.024,.549,.026)
    b.block('brass',bronze,.147*Math.cos(a),1.367,.147*Math.sin(a),.042,.052,.048)
  }
  b.panel('aura',0xffd08e,0,1.347,.196,1.19,1.34)
  lights.push(b.point(0,1.348,.551))
}

// A continuous, low-relief scale pattern cut into each half of the
// frieze. Taper the ridge towards its tail and weave the middle coils
// in front of the long return stroke.
let snakes
function carving(s){
  const path=[[3.759,-.6,-.102],[3.291,.376,-.035],[2.736,.489,-.041],
    [2.069,-.25,-.044],[1.637,-.349,.035],[1.427,-.095,.052],[1.607,.268,.123],
    [2.028,.356,.179],[2.511,-.183,.258],[2.975,-.442,.187],[3.236,-.157,.151],
    [2.69,.511,.199],[1.933,.611,.134],[1.173,.398,.235]]
  const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x*s,y,z)))
  const tube=new T.TubeGeometry(curve,112,.157,10,false)
  const {position,normal,uv}=tube.attributes
  const v=new T.Vector3()
  for(let j=0;j<=112;j++){
    const center=curve.getPointAt(j/112)
    for(let i=j*11;i<j*11+11;i++){
      const inset=j%2===(i%11)%2
      const r=.194*Math.min(1,.079+j/58)*(inset?.82:1)
      v.fromBufferAttribute(normal,i).multiplyScalar(r).add(center)
      position.setXYZ(i,v.x,v.y,v.z)
      uv.setXY(i,j*.072,(i%11)*.134)
    }
  }
  tube.computeVertexNormals()
  return tube
}
function frieze(b){
  snakes??=sides.map(carving)
  b.box('stone',slate,0,.024,-.824,7.71,1.862,1.68)
  b.box('plaster',basalt,0,.027,-.129,7.35,1.546,.341)
  for(const s of sides){
    for(let i=0;i<6;i++){
      b.box('plaster',stones[(i+2)%5],s*(i+.5)*.624,.878,-.189,.614,.257,.69)
      b.block('forged',bronze,s*(i+.5)*.624,.756,.137,.611,.054,.097)
      b.box('plaster',flint,s*(i+.5)*.614,-.683,-.196,.603,.235,.627)
      b.block('forged',patina,s*(i+.5)*.614,-.827,-.091,.605,.047,.356)
    }
    b.box('plaster',flint,s*3.709,.03,-.102,.327,1.583,.541)
    for(let i=-1;i<=1;i++){
      b.block('plaster',slate,s*3.709,.037+i*.449,.173,.188,.188,.069,half*.5)
      b.foliage('forged',bronze,s*3.709,.037+i*.449,.214,.186,.186,.086)
    }
    b.primitive(snakes[s>0?1:0])('plaster',ash,0,0,0,1,1,1)
    b.rock('plaster',ash,1.219*s,.299,.242,.736,.512,.417,s*.432)
    b.rock('plaster',ash,.977*s,.182,.248,.563,.289,.423,s*.407)
    b.rock('plaster',flint,1.083*s,-.102,.225,.611,.131,.295,s*.34)
    b.rock('brass',bronze,1.232*s,.292,.439,.215,.194,.095)
    b.ball('brass',gold,1.228*s,.291,.478,.114,.109,.035)
    b.foliage('polished',basalt,1.227*s,.291,.495,.035,.095,.015)
    b.foliage('plaster',basalt,.849*s,.179,.429,.084,.044,.015,-s*.29)
    b.box('plaster',flint,1.271*s,.423,.424,.416,.078,.107,s*.365)
    b.cone('plaster',ash,.894*s,-.055,.3,.075,.233,.075,Math.PI+s*.269)
  }
  b.cylinder('plaster',slate,0,.08,.145,1.493,.224,1.493,0,half)
  b.ring('forged',bronze,0,.08,.251,1.503,1.503,.712)
  for(let i=0;i<16;i++){
    const a=i*half/4
    b.foliage('brass',gold,-Math.sin(a)*.636,.08+Math.cos(a)*.636,.307,.057,.091,.044,a)
    b.triangle('brass',i%2?bronze:gold,-Math.sin(a)*.17,.08+Math.cos(a)*.17,.298,
      .179,i%2?.294:.404,1,a)
  }
  b.ring('brass',gold,0,.08,.336,.662,.662,.835)
  b.rock('polished',0x335052,0,.08,.338,.533,.533,.268)
}

// A staggered bed of heavy corbels ties the carving to the overhang.
// Capstones and trailing growth are sparse where the slate has split.
function cornice(b){
  for(const s of sides){
    for(let i=0;i<3;i++){
      const x=s*(2.846+.074*i),z=-.372-.193*i
      b.box('plaster',stones[2*i],x,-1.052-.181*i,z,.951-.114*i,.204,.943-.028*i)
      b.block('forged',bronze,x,-.966-.181*i,z+.469-.014*i,.947-.114*i,.031,.039)
    }
    b.block('masonry',flint,s*2.943,-1.55,-.753,.462,.373,.61)
    b.block('plaster',slate,s*2.943,-1.475,-.456,.245,.245,.087,half*.5)
    b.foliage('forged',bronze,s*2.943,-1.475,-.4,.249,.249,.113)
    b.rock('masonry',slate,s*3.828,.087,-.439,.778,2.702,1.083,-s*.114)
  }
  for(let j=-5;j<=5;j++){
    const crack=Math.sin(j*5.77),rise=Math.cos(j*45.91)
    if(j!==2)b.box('masonry',stones[(j+6)%5],j*.695,1.091+.043*rise,-.31,
      .676,.278+.061*crack,1.097+.07*rise,.031*crack)
    if(!b.near||rise>.3)continue
    for(let i=0;i<5;i++){
      const x=j*.695+i*.119-.188
      const n=4+Math.floor(2.58*Math.sin(i+crack*8.317))
      for(let k=0;k<n;k++){
        const a=1.44*k+i*4+rise
        b.foliage('plaster',k%2?0x495739:0x5e6537,x+.032*Math.sin(a),1.185-.079*k,.233+.051*Math.cos(a),
          .125,.197,.059,a)
      }
    }
  }
}

// The old path is inlaid flush with the floor. The last slabs, worn
// down to chips at the fork, leave the side passages as bare rock.
function paving(b){
  b.origin(631.5,0,1043)
  for(let i=0;i<13;i++){
    const z=-i*.763
    for(let j=-2;j<=2;j++){
      const n=(i*3+j+2)%5
      if(i>8&&i+n>12)continue
      b.block('masonry',stones[n],j*.772,-.033,z,.761,.081+.002*n,.749,0,0,.012*Math.cos(i+j))
      if(Math.abs(j)===2&&i<9){
        b.block('plaster',basalt,j*.78,.014,z,.302,.004,.762)
        b.block('forged',bronze,j*.78,.017,z,.135,.004,.138,0,0,half*.5)
        for(const s of sides)b.block('plaster',ash,j*.78+s*.164,.017,z,.048,.004,.761)
      }
    }
  }
}

// The four returns at the first crossing are solid cavern tiles.
// Fit each lantern between two tile centres, just off its corner.
function watchlights(b,lights){
  for(const s of sides)for(const k of sides){
    const x=631.5+k*5,z=1031.5+s*4.5,a=s===1?Math.PI:0
    b.origin(x,0,z+s*.211,a)
    b.block('stone',slate,0,1.392,.288,.84,2.787,.925)
    for(const [y,h,w,tint] of [[.166,.332,1.16,flint],[.417,.156,1.094,ash],
      [.535,.073,1.018,bronze],[1.47,1.794,.784,basalt],[2.42,.11,.997,bronze],
      [2.58,.223,1.06,ash],[2.744,.118,.813,flint],[2.862,.131,.589,slate]]){
      b.block(tint===bronze?'forged':'plaster',tint,0,y,.457,w,h,.833)
    }
    for(const side of sides){
      b.block('plaster',flint,side*.391,1.468,.809,.148,1.794,.239)
      b.block('brass',bronze,side*.392,1.468,.935,.048,1.794,.017)
      for(let i=0;i<6;i++){
        const h=.894+.217*i
        b.block('forged',bronze,side*.391,h,.951,.098,.098,.03,half*.5)
      }
    }
    b.ring('forged',bronze,0,2.152,.89,.352,.352,.386)
    b.foliage('brass',bronze,0,2.152,.932,.199,.199,.118)
    b.shade(0,0,.948,1.79,1.88)
    b.origin(x,0,z-s*.791,a)
    lantern(b,lights)
  }
}

// Shape 198 marks the entry light, loaded on both sides of the
// threshold. The western and eastern mountain blocks end at y=1043.
export function spinePass(b,o,lights){
  if(o.x!==633||o.y!==1038||o.z!==0||o.shape!==198||o.actor)return
  b.origin(631.5,4.166,1044.888)
  frieze(b)
  cornice(b)
  paving(b)
  watchlights(b,lights)
  for(const s of sides){
    b.origin(631.5,0,1041.5+s*1.904,s===1?0:Math.PI)
    arch(b)
    for(const k of sides){
      b.origin(631.5+k*2.538,0,1041.5+s*1.467,s===1?0:Math.PI)
      pier(b)
    }
    b.origin(631.5+s*2.327,0,1043.509,-s*.347)
    lantern(b,lights)
  }
}
