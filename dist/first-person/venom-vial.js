import {CatmullRomCurve3,Color,Float32BufferAttribute,LatheGeometry,TubeGeometry,Vector2,Vector3} from './lib/three.module.min.js'

// The original 3 by 8 vials have the same yellow-green contents and a
// pale collar. The red stopper distinguishes the stolen one in Paws.
const silver=0xdce4e7,shadow=0x495665,bright=0xffedd0,bronze=0x976037
const half=Math.PI/2

function turned(rows,n=28){
  const mesh=new LatheGeometry(rows.map(([r,y])=>new Vector2(r,y)),n)
  if(rows[0][2]!=null){
    const colors=[],paint=rows.map(([,,hex])=>new Color(hex))
    for(let j=0;j<=n;j++)for(const c of paint)colors.push(c.r,c.g,c.b)
    mesh.setAttribute('color',new Float32BufferAttribute(colors,3))
    mesh.userData.bakedPaint=true
  }
  return mesh
}

function vial(){
  const glass=turned([[0,.006],[.052,.006],[.062,.009],[.067,.017],[.069,.028],
    [.069,.226],[.067,.245],[.059,.258],[.044,.269],[.038,.279],[.038,.316],
    [.045,.322],[.047,.329],[.042,.336],[.032,.337],[.031,.321]])
  // Concave meniscus and a line of light through the thick glass foot.
  const liquid=turned([[0,.018,0x717003],[.052,.018,0x8aaa03],[.061,.024,0xdafe32],
    [.064,.036,0x92d00a],[.064,.068,0x79ae01],[.064,.144,0x589201],
    [.064,.209,0x626707],[.064,.228,0x344702],[.064,.232,0xd0e83c],
    [.059,.228,0xa3bb01],[0,.226,0x829108]])
  const foot=turned([[0,0,shadow],[.065,0,shadow],[.071,.004,silver],[.072,.009,bright],
    [.071,.013,shadow],[.072,.015,bronze],[.072,.021,bronze],[.074,.023,bright],
    [.074,.026,silver],[.068,.028,shadow]])
  const collar=turned([[.044,.268,shadow],[.048,.27,bronze],[.049,.274,bright],
    [.045,.278,bronze],[.044,.281,0x784326],[.045,.286,0xeac593],
    [.045,.303,0xf5d8b8],[.044,.306,bronze],[.047,.31,bright],[.047,.315,shadow],
    [.049,.317,silver],[.049,.321,bright],[.042,.324,bronze]])
  // A silver serpent coils around the glass, narrowing toward its tail.
  const points=[]
  for(let i=0;i<=20;i++){
    const t=i/20,a=6.88*(t-1)-.26
    points.push(new Vector3(.071*Math.sin(a),.041+.144*t,.071*Math.cos(a)))
  }
  points.push(new Vector3(.004,.204,.071),new Vector3(.027,.204,.065),
    new Vector3(.033,.185,.063),new Vector3(.022,.17,.068))
  const path=new CatmullRomCurve3(points)
  const steps=84,coil=new TubeGeometry(path,steps,.008,8),colors=[]
  const p=coil.attributes.position,center=new Vector3(),v=new Vector3()
  const scales=[0xe2e8eb,0x9da4aa,0xfff9eb,0x6a757b].map(hex=>new Color(hex))
  for(let j=0;j<=steps;j++){
    path.getPointAt(j/steps,center)
    for(let i=0;i<=8;i++){
      const k=j*9+i
      const c=scales[(j+2*(i%2))%4]
      colors.push(c.r,c.g,c.b)
      v.fromBufferAttribute(p,k).lerp(center,.91*Math.max(0,1-j/24))
      p.setXYZ(k,v.x,v.y,v.z)
    }
  }
  coil.setAttribute('color',new Float32BufferAttribute(colors,3))
  coil.userData.bakedPaint=true
  const stopper=turned([[0,.31],[.03,.31],[.035,.337],[.04,.34],[.044,.344],
    [.044,.358],[.041,.363],[.035,.366],[0,.366]])
  return {glass,liquid,foot,collar,coil,stopper}
}

let detailed
export function venomVial(b,frame){
  const sealed=(frame&31)===1,cap=sealed?0xe1192b:0xae633b
  b.shade(0,0,0,.29,.29)
  if(!b.near){
    b.cylinder('polished',0x83ae08,0,.127,0,.136,.25,.136)
    b.cylinder('brass',bright,0,.286,0,.085,.073,.085)
    b.cylinder('polished',cap,0,.343,0,.09,.046,.09)
    return
  }
  const {glass,liquid,foot,collar,coil,stopper}=detailed??=vial()
  b.primitive(glass)('hourGlass',0xc8efd1,0,0,0,1,1)
  b.primitive(liquid)('polished',0xffffff,0,0,0,1,1)
  b.primitive(foot)('hourCase',silver,0,0,0,1,1)
  b.primitive(collar)('hourCase',silver,0,0,0,1,1)
  b.primitive(coil)('hourCase',silver,0,0,0,1,1)
  b.ball('hourCase',silver,.01,.164,.074,.041,.023,.022,-.34)
  b.ball('hourCase',bronze,.006,.167,.084,.008,.008,.003)
  b.ball('polished',0x241925,.006,.167,.085,.003,.006,.002)
  b.block('hourCase',bronze,-.008,.157,.076,.021,.002,.002,.08)
  for(const side of [-1,1])b.block('hourCase',bronze,-.02,.156+side*.0016,.076,.008,.0014,.002,-side*.46)
  b.primitive(stopper)(sealed?'polished':'iron',cap,0,0,0,1,1)
  b.ring('hourCase',bronze,0,.365,0,.054,.054,.024,0,half)
  b.foliage('hourCase',bright,0,.366,0,.014,.034,.003,0,half)
}
