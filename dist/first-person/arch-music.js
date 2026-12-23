import {CatmullRomCurve3,CylinderGeometry,ExtrudeGeometry,Shape,TubeGeometry,Vector3} from './lib/three.module.min.js'

const {PI,cos,sin}=Math,half=PI/2,sides=[-1,1]
const walnut=0x643924,ebony=0x281d1c,oak=0xb5743b,maple=0xdaac6c,ivory=0xffedc7
const gilt=0xffda70,brass=0xdaa23c,bronze=0x96602a,steel=0xcad2d8,red=0xa61d26
const pipe=(points,r,n=28)=>new TubeGeometry(new CatmullRomCurve3(points.map(p=>new Vector3(...p))),n,r,8)
const neck=x=>1.292+.072*sin(5.6*x+.95)-.075*x
const bow=[[-.27,.13,0],[-.404,.327,0],[-.632,.65,0],[-.77,1.011,0],[-.806,1.394,0]]
const arch=Array.from({length:29},(_,i)=>{const x=-.818+.056*i;return [x,neck(x),0]})
const pillar=pipe(bow,.083),crown=pipe(arch,.075),bead=pipe(arch,.011)
const soundbox=new CylinderGeometry(.078,.186,1,16)

function harp(b){
  b.shade(-.11,0,0,1.58,.96)
  b.box('wood',walnut,-.103,.042,0,.786,.084,.49)
  b.box('brass',brass,-.103,.102,0,.744,.052,.457)
  b.box('wood',oak,-.103,.152,0,.682,.075,.407)
  b.primitive(pillar)('brass',brass,0,0,0,1,1,1.14)
  b.primitive(crown)('brass',brass,0,0,0,1,1,1.12)
  // The soundboard widens toward the foot. All strings meet it at
  // the same angle, even through the rise and fall of the neck.
  const tilt=-Math.atan2(.79,.99)
  b.primitive(soundbox)('wood',oak,.365,.685,0,.78,Math.hypot(.79,.99),1.13,tilt)
  b.ball('brass',bronze,-.021,.181,0,.349,.253,.429)
  for(const x of [-.806,.758]){
    b.ball('brass',brass,x,neck(x),0,.243,.218,.238)
    if(b.near)for(const s of sides){
      b.cylinder('brass',bronze,x,neck(x),s*.111,.138,.031,.138,0,half)
      b.ball('brass',gilt,x,neck(x),s*.126,.091,.091,.041)
    }
  }
  for(const s of sides){
    b.primitive(bead)('brass',gilt,0,.042,s*.068,1,1,1)
    b.primitive(pillar)('wood',walnut,0,0,s*.086,.998,1,.215)
    b.block('brass',brass,.365,.685,s*.146,.047,1.251,.022,tilt,-s*.123)
  }
  const n=b.near?22:10
  for(let i=0;i<n;i++){
    const x=-.564+i*1.108/(n-1),y=neck(x)
    const t=(x+.03+.55*(y-.19))/(.79+.55*.99),drop=y-(.19+.99*t)
    const color=i%7===0?red:i%7===4?0x58688c:ivory
    b.block('polished',color,x+.275*drop,y-.5*drop,0,.007,drop*Math.hypot(1,.55),.008,Math.atan(.55))
    if(b.near)b.cylinder('brass',bronze,x,y,0,.027,.204,.027,0,half)
  }
  if(!b.near)return
  for(const s of sides)for(const t of [.23,.29,.72,.78]){
    const r=t<.5?.058:.046
    b.ball('brass',gilt,-.03+.79*t,.19+.99*t,s*(.216-.122*t),r,r,.026)
  }
  for(const t of [.03,.08,.91,.952]){
    const d=(.186-.108*t)*2.17
    b.cylinder('brass',t<.05||t>.93?brass:bronze,-.03+.79*t,.19+.99*t,0,d*.73,.032,d*1.1,tilt)
  }
  for(const [x,y,a] of [[-.799,1.247,.07],[-.791,1.19,.089],[-.438,.38,.62],[-.403,.33,.62]])
    b.cylinder('brass',gilt,x,y,0,.206,.036,.242,a)
}

// In plan the right cheek sweeps into the tail. The open case leaves
// the bridge and brass choir visible behind the score.
const wing=new Shape()
wing.moveTo(-1.211,-.765)
wing.lineTo(-1.211,1.038)
wing.bezierCurveTo(-1.21,1.545,-.22,1.408,.14,1.156)
wing.bezierCurveTo(.641,.806,.694,.393,1.068,.205)
wing.quadraticCurveTo(1.211,.134,1.211,-.064)
wing.lineTo(1.211,-.765)
wing.closePath()
const casework=new ExtrudeGeometry(wing,{depth:1,bevelEnabled:false,curveSegments:12}).rotateX(-half)
const keyGap=.063,firstKey=-16.5*keyGap
const bridge=t=>-1.062+1.41*t**2.4

function score(b){
  const tilt=-1.242
  b.block('wood',walnut,0,.904,.524,.998,.365,.042,0,tilt)
  b.block('wood',oak,0,.873,.702,1.068,.079,.05)
  for(const s of sides){
    b.block('linen',ivory,s*.222,.924,.531,.438,.335,.018,0,tilt)
    if(!b.near)continue
    for(const offset of [-.088,.032]){
      for(let i=0;i<5;i++){
        const y=offset+i*.013
        b.block('iron',walnut,s*.222,.936+y*cos(tilt),.535+y*sin(tilt),.372,.003,.003,0,tilt)
      }
      for(let i=0;i<9;i++){
        const y=offset+((i*3+(s<0?1:2))%7)*.009,x=s*.222+(i-4)*.041
        b.block('iron',ebony,x,.938+y*cos(tilt),.535+y*sin(tilt),.021,.014,.005,0,tilt)
        b.block('iron',ebony,x+.009,.938+(y+.016)*cos(tilt),.535+(y+.016)*sin(tilt),.004,.039,.005,0,tilt)
      }
    }
  }
}

function harpsichord(b){
  b.shade(0,0,0,4.24,4.01)
  for(const [x,z] of [[-1.066,1.085],[1.066,1.085],[-.815,-1.061],[.638,-.415]]){
    b.cylinder('wood',walnut,x,.318,z,.12,.57,.12)
    b.cylinder('brass',brass,x,.052,z,.157,.104,.157)
    if(!b.near)continue
    b.ball('wood',oak,x,.457,z,.182,.194,.182)
    for(const y of [.135,.357,.548])b.cylinder('brass',brass,x,y,z,.155,.033,.155)
    b.shade(x,0,z,.66,.66)
  }
  const shell=b.primitive(casework)
  shell('polished',ebony,0,.582,0,1,.28,1)
  shell('brass',brass,0,.617,0,1.006,.021,1.006)
  shell('brass',brass,0,.862,0,1.005,.017,1.005)
  shell('wood',maple,0,.879,0,.949,.006,.945)
  if(b.near){
    shell('wood',walnut,0,.66,0,1.003,.134,1.003)
    for(const y of [.66,.794])shell('brass',bronze,0,y,0,1.007,.012,1.007)
  }
  b.box('wood',walnut,0,.638,1.018,2.425,.122,.566)
  b.block('brass',bronze,0,.677,1.306,2.388,.02,.022)
  for(const s of sides){
    b.box('polished',ebony,s*1.143,.768,1.018,.143,.225,.566)
    b.block('brass',brass,s*1.143,.87,1.021,.149,.016,.569)
  }
  b.block('linen',red,0,.774,.78,2.214,.042,.037)
  for(let i=0;i<34;i++){
    const x=firstKey+i*keyGap
    b.block('polished',i%3===0?0xf3dcbb:ivory,x,.737,1.026,.059,.086,.465)
    if(i<33&&i%7!==2&&i%7!==6)b.block('polished',0x20191a,x+keyGap*.5,.802,.931,.037,.067,.291)
  }
  score(b)
  const n=b.near?46:18
  for(let i=0;i<n;i++){
    const t=i/(n-1),z=bridge(t),x=(t-.5)*2.058
    b.block('brass',i%3?brass:bronze,x,.91,(z+.716)/2,.007,.009,.716-z)
    if(b.near)b.cylinder('brass',bronze,x,.912,z,.019,.036,.019)
  }
  if(!b.near)return
  for(let i=0;i<22;i++){
    const t=(i+.5)/22,dz=bridge(t+.5/22)-bridge(t-.5/22)
    b.block('wood',walnut,(t-.5)*2.058,.897,bridge(t),Math.hypot(2.058/22,dz)+.006,.026,.042,0,0,-Math.atan2(dz,2.058/22))
  }
  b.block('wood',walnut,0,.899,.718,2.132,.048,.04)
  b.cylinder('iron',ebony,-.619,.887,-.387,.444,.006,.444)
  b.ring('brass',brass,-.619,.894,-.387,.458,.458,.079,0,half)
  for(let i=0;i<8;i++){
    const a=i*PI/4
    b.ring('brass',brass,-.619+.09*sin(a),.894,-.387+.09*cos(a),.091,.219,.047,0,half,a)
  }
}

function xylophone(b){
  b.shade(0,0,0,2.54,1.32)
  for(const s of sides){
    b.box('wood',walnut,.757*s,.41,0,.092,.789,.106)
    b.box('wood',oak,.757*s,.049,0,.144,.098,.675)
    b.box('wood',walnut,0,.78,.185*s,1.824,.135,.073,0,0,.109*s)
    b.block('wood',oak,.757*s,.747,0,.074,.116,.394-.166*s)
    b.block('linen',red,0,.847,.185*s,1.807,.017,.047,0,0,.109*s)
    if(!b.near)continue
    b.block('wood',oak,.62*s,.504,0,.061,.562,.063,-s*.507)
    b.block('brass',bronze,.757*s,.115,0,.112,.055,.123)
    b.block('brass',brass,.757*s,.267,0,.117,.044,.123)
  }
  b.block('wood',oak,0,.255,0,1.509,.086,.064)
  for(let i=0;i<7;i++){
    const x=(i-3)*.238,d=.888-.084*i
    const bar=b.near?b.beam:b.block
    bar('polished',steel,x,.891,0,.213,.085,d)
    if(b.near)for(const s of sides){
      const z=s*(.185-.109*x)
      b.cylinder('iron',ebony,x,.935,z,.062,.008,.062)
      b.ball('brass',brass,x,.941,z,.044,.031,.044)
    }
  }
}

export function musicHall(b,o){
  const f=o.frame&31
  if(f>1 || o.shape===690&&f)return false
  if(o.shape===690)xylophone(b)
  else{
    if(f)b.origin(o.x-(o.w-1)/2,o.z*.5,o.y-(o.d-1)/2,o.shape===745?-half:half)
    if(o.shape===745)harp(b)
    else harpsichord(b)
  }
  return true
}
