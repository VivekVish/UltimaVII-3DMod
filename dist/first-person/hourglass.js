import * as T from './lib/three.module.min.js'

// The merchant's timepiece and Nicodemus's enchantment share the same
// dimensions and amber sand. Frame 1 replaces the gilt case with blue.
const half=Math.PI/2,mid=.45,sides=[-1,1],turn=1.23
const {sin,cos}=Math
const gilded={body:0xb9712a,light:0xffdf89,dark:0x4c2516,ink:0x291f24,
  enamel:0x8c3316,jewel:0xff7a28,edge:0xe7aa4a}
const lapis={body:0x163da5,light:0xffe7ac,dark:0x090e36,ink:0x070e25,
  enamel:0x164fcb,jewel:0x62deff,edge:0x74aafa}

function lathe(profile,n=48){
  const shell=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n)
  if(profile[0][2]!=null){
    const tones=profile.map(([,,c])=>new T.Color(c)),colors=[]
    for(let i=0;i<=n;i++)for(const c of tones)colors.push(c.r,c.g,c.b)
    shell.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    shell.userData.bakedPaint=true
  }
  return shell
}
const mirror=rows=>rows.slice(1).reverse().map(([r,y,c])=>[r,-y,c]).concat(rows)
const bulb=[[.023,0],[.026,.023],[.051,.053],[.11,.106],[.154,.164],
  [.178,.217],[.18,.253],[.17,.287],[.153,.309],[.118,.329],[.069,.341],[0,.341]]

// In a remote room only the squat feet, silhouette and sand are visible.
let distant
function reduced(b,p){
  distant??={
    glass:lathe(mirror([bulb[0],bulb[3],bulb[5],bulb[7],bulb[9],bulb[10]]),10),
    sand:lathe([[.07,-.33],[.159,-.29],[.166,-.22],[.008,-.119],[.008,.01],[.148,.18],[0,.18]],10),
    cap:lathe([[0,.336],[.28,.336],[.29,.45],[0,.45]],10)
  }
  b.primitive(distant.glass)('caseGlass',0xceefff,0,mid,0,1,1)
  b.primitive(distant.sand)('iron',0xe59731,0,mid,0,1,1)
  for(const s of sides)b.primitive(distant.cap)('brass',p.body,0,mid,0,1,1,1,0,s<0?Math.PI:0)
  for(let i=0;i<4;i++){
    const angle=turn+i*half
    b.cylinder('brass',p.body,.243*sin(angle),mid,.243*cos(angle),.046,.684,.046)
  }
}

function casework({body,light,dark,ink,enamel,edge}){
  // Turn the bead mouldings and their recessed channels in one piece.
  // The lower cap is flipped about the throat, including its underside.
  const cap=lathe([
    [0,.33,ink],[.113,.33,dark],[.119,.328,light],[.128,.329,edge],
    [.135,.339,dark],[.191,.339,body],[.204,.336,light],[.21,.338,edge],
    [.217,.34,dark],[.272,.34,body],[.283,.344,light],[.286,.35,edge],
    [.288,.356,body],[.281,.363,dark],[.27,.365,light],[.268,.368,body],
    [.268,.371,dark],[.268,.391,enamel],[.268,.397,dark],[.281,.4,edge],
    [.29,.403,edge],[.294,.407,light],
    [.296,.412,body],[.293,.417,dark],[.291,.419,ink],[.291,.427,enamel],
    [.292,.429,dark],[.296,.433,edge],[.295,.437,light],[.287,.441,body],
    [.273,.446,dark],[.268,.449,edge],[.264,.45,light],[.258,.45,dark],
    [.21,.45,ink],[.205,.45,edge],[.201,.45,light],[.197,.447,body],
    [.193,.445,dark],[.189,.445,enamel],[.184,.445,ink],[0,.445,ink]
  ],56)
  const post=lathe(mirror([
    [.014,0,body],[.015,.135,enamel],[.019,.183,body],[.023,.203,dark],
    [.03,.206,light],[.031,.213,edge],[.023,.218,dark],[.026,.226,body],
    [.036,.243,light],[.036,.254,edge],[.029,.263,body],[.021,.272,ink],
    [.021,.288,dark],[.028,.292,edge],[.034,.3,light],[.034,.308,body],
    [.028,.31,dark],[.029,.32,edge],[.044,.33,light],[.044,.341,dark]
  ]),16)
  return {cap,post}
}

function bulbs(){
  // The upper surface dips toward the throat. A hairline jet emerges
  // from it and runs into the peak of the loose sand in the lower bulb.
  const sand=lathe([[0,-.334],[.064,-.333],[.114,-.323],[.148,-.303],[.162,-.284],
    [.17,-.252],[.17,-.218],[.159,-.196],[.154,-.19],[.021,-.112],[.008,-.105],
    [.004,-.1],[.004,-.018],[.008,.002],[.017,.008],[.02,.023],[.047,.054],
    [.106,.11],[.148,.167],[.154,.184],[.152,.187],[.066,.187],[.024,.179],[0,.153]])
  // Local height and azimuth survive batching with the world geometry.
  const {position,uv}=sand.attributes
  for(let i=0;i<position.count;i++)uv.setY(i,position.getY(i))
  const collar=lathe(mirror([[.033,0],[.034,.01],[.039,.014],[.037,.019],[.025,.019]]),24)
  const braces=sides.map(s=>new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(0,.244,.24),new T.Vector3(s*.032,.28,.24),
    new T.Vector3(s*.11,.304,.217),new T.Vector3(s*.16,.347,.174)]),10,.006,6))
  const curve=new T.SplineCurve(bulb.map(([r,y])=>new T.Vector2(r,y)))
  const glass=lathe(mirror(curve.getPoints(22).map(v=>v.toArray())))
  return {glass,sand,collar,braces}
}

// The little hourglass sits in a 24-division dial, repeated at a much
// larger scale in the Time Lord's projection. Four jewelled rivet heads
// mark the actual fixing points for the uprights.
function dial(b,p,trim){
  const {light,edge,jewel,body}=p
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,x=sin(a),z=cos(a)
    const major=i%6===0
    b.block(major?trim:'hourCase',major?jewel:light,.163*x,.897,.163*z,
      major?.012:.006,.005,major?.044:.023,0,0,a)
    if(!major&&i%2===0)b.foliage('hourCase',edge,.137*x,.898,.137*z,.013,.006,.019,0,0,a)
    if(i%6===0)continue
    const t=turn+a
    b.foliage('hourCase',i%3?edge:light,.232*sin(t),.901,.232*cos(t),.045,.006,i%3?.013:.033,0,0,t)
  }
  for(const s of sides){
    b.block('hourCase',light,0,.898,s*.095,.137,.006,.012)
    b.block('hourCase',light,0,.898,0,.009,.006,.224,0,0,.59*s)
    b.foliage(trim,jewel,0,.901,s*.067,.07,.008,.04)
    b.foliage('hourCase',edge,s*.103,.899,0,.048,.004,.012)
    b.foliage('hourCase',light,s*.103,.9,0,.013,.006,.069)
  }
  for(let i=0;i<4;i++){
    const a=turn+i*half,x=.24*sin(a),z=.24*cos(a)
    b.cylinder('hourCase',body,x,.902,z,.063,.006,.063)
    b.cylinder('hourCase',light,x,.905,z,.051,.005,.051)
    b.rock(trim,jewel,x,.909,z,.041,.022,.041)
  }
}

let crystal
const cases=[]
export function hourglass(b,enchanted){
  const p=enchanted?lapis:gilded,trim=enchanted?'flame':'hourCase'
  b.shade(0,0,0,.87,.87)
  if(!b.near)return reduced(b,p)
  const {glass,sand,collar,braces}=crystal??=bulbs()
  const {cap,post}=cases[+enchanted]??=casework(p)
  b.primitive(glass)('hourGlass',enchanted?0x5faaff:0xc0f3ff,0,mid,0,1,1)
  b.primitive(sand)('hourSand',enchanted?0xffbe48:0xec932f,0,mid,0,1,1)
  b.primitive(collar)('hourCase',p.edge,0,mid,0,1,1)
  b.cylinder(trim,p.jewel,0,mid,0,.069,.01,.069)
  for(const s of sides){
    b.primitive(cap)('hourCase',0xffffff,0,mid,0,1,1,1,0,s<0?Math.PI:0)
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16+turn
      b.foliage('hourCase',i%4?p.edge:p.light,.269*sin(a),mid+s*.382,.269*cos(a),
        i%4?.035:.043,i%4?.013:.024,.007,0,0,a)
    }
  }
  for(let i=0;i<4;i++){
    const angle=turn+i*half,x=.243*sin(angle),z=.243*cos(angle)
    b.primitive(post)('hourCase',0xffffff,x,mid,z,1,1)
    for(const s of sides){
      b.cylinder(trim,p.jewel,x,mid+s*.249,z,.074,.009,.074)
      b.cylinder('hourCase',p.enamel,x,mid+s*.279,z,.045,.014,.045)
      for(const brace of braces)b.primitive(brace)('hourCase',p.edge,0,mid,0,1,1,1,
        s<0?Math.PI:0,0,angle)
    }
  }
  dial(b,p,trim)
}
