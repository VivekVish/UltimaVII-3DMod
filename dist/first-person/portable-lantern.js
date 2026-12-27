import {CatmullRomCurve3,Color,CylinderGeometry,Float32BufferAttribute,LatheGeometry,
  TorusGeometry,TubeGeometry,Vector2,Vector3} from './lib/three.module.min.js'

// The short lantern has blue glass on a dark foot, turning amber when
// lit. The same shape numbers also cover tapers, lamps and tall stands.
export function handLantern({shape,frame}){
  return (shape===336||shape===338||shape===997)&&(frame&31)===2
}

let profiles
function fittings(){
  const lathe=(points,n=24,arc=Math.PI*2)=>
    new LatheGeometry(points.map(([r,y])=>new Vector2(r,y)),n,0,arc)
  const glass=[[.105,.149],[.129,.175],[.144,.208],[.151,.247],[.149,.287],
    [.141,.326],[.121,.382],[.11,.443],[.11,.495],[.122,.512]]
  // Taper the narrow highlights over the shoulder of the blown glass.
  const sheen=lathe(glass,3,.134)
  const guard=new CatmullRomCurve3([[.143,.117],[.166,.17],[.177,.251],[.176,.286],
    [.162,.37],[.141,.447],[.141,.509]].map(([r,y])=>new Vector3(0,y,r)))
  const p=sheen.attributes.position
  for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)*Math.sin(Math.PI*(i%glass.length)/(glass.length-1)))
  sheen.computeVertexNormals()
  const flame=lathe([[0,.22],[.038,.234],[.058,.262],[.064,.296],[.056,.326],
    [.035,.358],[.019,.393],[.012,.426],[0,.457]],16)
  const tongue=flame.attributes.position,colors=[]
  const heat=[0x7c42ff,0xffaf21,0xfff096,0xfffddb,0xffe565,0xff9413,0xff780c,0xff5312,0xf5370b]
    .map(c=>new Color(c))
  for(let i=0;i<tongue.count;i++){
    tongue.setX(i,tongue.getX(i)+.046*((tongue.getY(i)-.22)/.237)**3)
    heat[i%heat.length].toArray(colors,i*3)
  }
  flame.computeVertexNormals()
  flame.setAttribute('color',new Float32BufferAttribute(colors,3))
  flame.userData.bakedPaint=true
  return {
    glass:lathe(glass),sheen,flame,
    foot:lathe([[0,0],[.161,0],[.176,.012],[.178,.026],[.166,.037],[.155,.039],
      [.141,.064],[.134,.077],[.14,.091],[.148,.098],[.171,.12],[.172,.141],
      [.15,.158],[.128,.163],[.107,.153],[0,.15]]),
    cap:lathe([[0,.489],[.121,.489],[.151,.5],[.151,.514],[.117,.527],
      [.086,.556],[.078,.572],[.078,.602],[.09,.607],[.089,.619],[.031,.636],[0,.636]]),
    band:new CylinderGeometry(.5,.5,1,24,1,true),
    bail:new TorusGeometry(.167,.012,7,24,Math.PI),
    brace:new TubeGeometry(guard,10,.01,6,false)
  }
}

export function lantern(b,o,raised=false){
  const lit=o.shape===338,spent=o.shape===997
  const blue=spent?0x605d7e:0x64a9ff,glass=lit?0xffbf51:blue
  const steel=0x525468,edge=0xc8ddf9,bronze=0xb2712d,gold=0xffce74
  const {primitive,cylinder,ball}=b
  if(!raised)b.shade(0,0,0,.68,.68)
  if(!b.near){
    cylinder('brass',steel,0,.077,0,.346,.154,.346)
    cylinder(lit?'flame':'polished',glass,0,.322,0,.274,.354,.274)
    b.cone('brass',steel,0,.545,0,.304,.145,.304)
    b.ring('brass',bronze,0,.602,0,.33,.363,.16)
    return
  }
  const shape=profiles??=fittings()
  const band=primitive(shape.band)
  primitive(shape.foot)('brass',steel,0,0,0,1,1,1)
  primitive(shape.cap)('brass',steel,0,0,0,1,1,1)
  for(const [y,width,h,metal] of [[.019,.359,.011,edge],[.074,.277,.009,bronze],
    [.092,.29,.008,gold],[.136,.347,.012,bronze],[.146,.336,.006,gold],
    [.504,.306,.009,gold],[.569,.166,.011,bronze],[.615,.183,.007,edge]]){
    band('brass',metal,0,y,0,width,h,width)
  }
  // The bail pivots through the two ears, clear of the vented hood.
  primitive(shape.bail)('brass',edge,0,.606,0,1,1,1)
  for(const s of [-1,1]){
    cylinder('brass',edge,s*.167,.555,0,.024,.104,.024)
    cylinder('brass',bronze,s*.157,.505,0,.057,.059,.057,Math.PI/2)
    ball('brass',gold,s*.184,.505,0,.021,.039,.039)
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=Math.sin(a),z=Math.cos(a)
    b.block('iron',0x140f19,.078*x,.59,.078*z,.019,.022,.002,0,0,a)
    b.block('brass',i%2?bronze:gold,.168*x,.12,.168*z,.017,.017,.008,.785,0,a)
  }
  cylinder('brass',bronze,0,.174,0,.125,.044,.125)
  cylinder('brass',gold,0,.195,0,.143,.013,.143)
  cylinder('iron',0x231a1a,0,.21,0,.028,spent?.022:.054,.028)
  primitive(shape.glass)('caseGlass',glass,0,0,0,1,1,1)
  for(let i=0;i<4;i++){
    const a=.765+i*Math.PI/2
    primitive(shape.brace)('brass',steel,0,0,0,1,1,1,0,0,a)
    primitive(shape.sheen)('polished',lit?0xfff3be:0xe2f8ff,0,0,0,1.01,1,1.01,0,0,a-.23)
    primitive(shape.sheen)('polished',glass,0,0,0,1.01,1,1.01,0,0,a+.18)
  }
  if(lit){
    primitive(shape.flame)('flame',0xffffff,0,0,0,1,1,1)
    for(const yaw of [0,Math.PI/2,Math.PI,3*Math.PI/2])
      b.panel('aura',0xffac42,0,.348,0,.84,.68,1,0,0,yaw)
  }
}
