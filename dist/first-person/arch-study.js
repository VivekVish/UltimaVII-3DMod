// Penumbra's chambers. The small props use the ordinary object frame in
// every town. Only her four work surfaces and their trim are local.
import * as T from './lib/three.module.min.js'

const half=Math.PI/2,tau=2*Math.PI,sides=[-1,1]
const {sin,cos}=Math
const walnut=0x4c281b,mahogany=0x894730
const bronze=0x926035,brass=0xc78841,gilt=0xfad37c,linen=0xead8ae
const ink=0x2e2031,azurite=0x26468c,ceramic=0xf4dcc3,celadon=0x336773
const turn=(points,n=16,start=0,length=tau)=>new T.LatheGeometry(
  points.map(([r,y])=>new T.Vector2(r,y)),n,start,length)
const tube=(path,r,n=24)=>new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))),n,r,6,false)

// Five open glass tubes, with cloudy residue and a wooden rack. The rails
// pass either side of the tubes so the mouths are visible from above.
const tubeBody=turn([[0,0],[.046,.012],[.074,.043],[.08,.086],[.08,.351],
  [.094,.359],[.094,.373],[.071,.373],[.069,.356],[.069,.071],[.06,.05],[0,.013]])
const glint=turn([[.079,.081],[.081,.137],[.081,.317],[.079,.345]],2,.26,.081)
const residue=turn([[0,0],[.036,.009],[.063,.032],[.069,.069],[.069,.202],[0,.202]])
const lip=new T.TorusGeometry(.082,.009,6,20)
function rack(b) {
  b.shade(0,0,0,2.84,.89)
  b.box('wood',walnut,0,.043,0,2.053,.086,.46)
  b.block('wood',mahogany,0,.089,0,2.037,.025,.439)
  for(const s of sides) {
    b.box('wood',mahogany,s*.928,.235,0,.093,.321,.392)
    b.box('wood',mahogany,0,.294,s*.142,1.89,.092,.098)
    b.block('brass',brass,0,.302,s*.194,1.908,.013,.011)
    if(!b.near)continue
    b.block('brass',bronze,0,.062,s*.232,2.028,.009,.008)
    b.beam('brass',gilt,s*.928,.396,0,.119,.029,.417)
    b.ring('brass',brass,s*.996,.285,0,.17,.184,.145,0,0,half)
    for(const k of sides)b.ball('brass',brass,s*.928,.294,k*.196,.044,.044,.017)
  }
  for(let i=-2;i<=2;i++) {
    const x=i*.353
    b.cylinder('brass',bronze,x,.12,0,.207,.042,.207)
    b.primitive(tubeBody)('caseGlass',0xcfe2fb,x,.111,0,1,1,1)
    b.primitive(residue)('polished',[0x81adb1,0xcaccbd,0x6878a1,0x8da699,0xc8d9df][i+2],
      x,.13,0,.95,[.47,.82,.29,.67,.18][i+2],.95)
    b.primitive(lip)('polished',0xc0e2ea,x,.484,0,1,1,1,0,half)
    if(!b.near)continue
    for(const s of sides) {
      b.primitive(glint)('polished',0xf2fcff,x,.111,0,1,1,1,0,0,s*.83)
      b.cylinder('brass',brass,x,.293,s*.191,.039,.007,.039,0,half)
      b.block('wood',walnut,x+s*.163,.293,0,.031,.073,.25)
    }
    for(let k=0;k<4;k++)b.block('polished',0xb2d2d6,x,.2+.043*k,.081,
      k%2?.028:.051,.006,.003)
  }
}

// The pale china is fractured through the foot and the raised blue rim.
// Close the radial cuts so the exposed edges show the fired clay.
const plateProfile=[[0,.004],[.169,.004],[.176,0],[.191,0],[.197,.009],[.22,.022],
  [.286,.064],[.302,.07],[.306,.08],[.295,.086],[.266,.08],[.196,.037],[.168,.029],[0,.029]]
function brokenChina(n) {
  const span=tau/n-.068
  const face=s=>new T.ShapeGeometry(new T.Shape(plateProfile.map(([r,y])=>new T.Vector2(s*r,y)))).rotateY(-half*s)
  const radial=face(1),reverse=face(-1)
  return {plate:turn(plateProfile,36/n,0,span),stripe:turn([[.293,.086],[.275,.084]],30/n,0,span),
    radial,reverse,span}
}
const cracked=brokenChina(2),shards=brokenChina(6)
function dish(b,f) {
  const n=f?6:2,{plate,stripe,radial,reverse,span}=f?shards:cracked
  b.shade(0,0,0,.94,.94)
  for(let j=0;j<n;j++) {
    const a=j*tau/n+.63,r=f?.077+.029*sin(4*j):.023
    const x=r*sin(a+span/2),z=r*cos(a+span/2)
    b.primitive(plate)('polished',ceramic,x,0,z,1,1,1,0,0,a)
    b.primitive(stripe)('polished',azurite,x,0,z,1,1,1,0,0,a)
    if(!b.near)continue
    b.primitive(radial)('iron',0xc69777,x,0,z,1,1,1,0,0,a)
    b.primitive(reverse)('iron',0xc69777,x,0,z,1,1,1,0,0,a+span)
    for(let k=0;k<24/n;k++) {
      const t=a+span*(k+.5)*n/24
      b.block('polished',azurite,x+.121*sin(t),.03,z+.121*cos(t),.023,.002,.023,0,0,t+.785)
      b.ball('brass',gilt,x+.297*sin(t),.086,z+.297*cos(t),.014,.006,.014)
    }
  }
}

const jar=turn([[0,0],[.117,0],[.151,.012],[.174,.045],[.178,.221],
  [.171,.25],[.137,.275],[.114,.28],[.113,.345],[0,.345]],24)
const jarGlass=turn([[.13,.004],[.166,.016],[.187,.048],[.188,.216],
  [.178,.261],[.144,.286],[.122,.294],[.123,.32]],24)
function powder(b,f) {
  b.shade(0,0,0,.65,.603)
  if(f===1) {
    b.ball('polished',0x989be9,0,.035,0,.31,.07,.331)
    for(let i=0;i<(b.near?24:6);i++) {
      const t=i*2.399,r=.045*Math.sqrt(i)
      b.rock('polished',i%2?0xaaaef6:0xd7efff,sin(t)*r,.022,r*cos(t),.047,.043,.049)
    }
    return
  }
  b.primitive(jar)('polished',0x5347aa,0,0,0,1,1,1)
  b.primitive(jarGlass)('caseGlass',0xc9d7ff,0,0,0,1,1,1)
  b.cylinder('brass',bronze,0,.322,0,.279,.039,.279)
  b.cylinder('wood',0xe88322,0,.383,0,.317,.096,.317)
  b.cylinder('polished',0xdf5b0e,0,.435,0,.296,.022,.296)
  if(!b.near)return
  for(const y of [.027,.235,.367,.407]) {
    const r=y<.3?.387:.332
    b.ring('brass',gilt,0,y,0,r,r,.075,0,half)
  }
  b.cylinder('brass',gilt,0,.447,0,.112,.014,.112)
  // Gilded crescent and pinprick stars on a deep indigo enamel field.
  for(const s of sides) {
    b.cylinder('brass',brass,0,.133,s*.183,.177,.018,.177,0,half)
    b.cylinder('polished',0x181935,0,.133,s*.195,.16,.009,.16,0,half)
    b.cylinder('brass',gilt,-.009*s,.132,s*.201,.115,.006,.115,0,half)
    b.cylinder('polished',0x181935,.013*s,.146,s*.205,.106,.005,.106,0,half)
    b.block('brass',gilt,s*.033,.141,s*.21,.027,.027,.003,.785)
  }
  for(let i=0;i<16;i++) {
    const t=i*tau/16
    if(Math.abs(sin(t))>.5)b.block('brass',gilt,.18*sin(t),i%2?.157:.083,.18*cos(t),.019,.019,.006,.785,0,t)
  }
}

// Shape 658 starts as dry flour, then is moistened and rolled out.
// Only the original heap on Penumbra's metal table has a one-lift gap
// under its base. A footed mixing dish bridges that gap at this site.
const bowl=turn([[0,0],[.212,0],[.22,.012],[.22,.034],[.19,.049],[.107,.068],
  [.067,.117],[.063,.18],[.083,.215],[.177,.239],[.26,.292],[.317,.371],
  [.36,.477],[.365,.503],[.343,.519],[.313,.503],[.277,.412],[0,.394]],32)
const heap=turn([[0,0],[.29,0],[.307,.011],[.283,.03],[.221,.062],[.181,.099],
  [.133,.127],[.112,.149],[.076,.182],[.04,.197],[.017,.202],[0,.204]],32)
const grains=heap.attributes.position
for(let i=0;i<grains.count;i++) {
  const x=grains.getX(i),y=grains.getY(i),z=grains.getZ(i)
  const v=.034*sin(x*47+z*31)+.04*cos(z*62-y*14)
  grains.setXYZ(i,x*(1+v)+y*.144,y*(1+v*.36),z*(1-v))
}
heap.computeVertexNormals()
function dough(b,o,f) {
  const raised=o.x===2745&&o.y===1379&&o.z===3
  if(raised) {
    b.shade(0,-.5,0,.79,.79)
    b.primitive(bowl)('polished',celadon,0,-.5,0,1,1,1)
    for(const [r,y] of [[.468,.031],[.184,.145],[.472,.274],[.689,.412],[.771,.49]]) {
      b.ring('brass',brass,0,y-.5,0,r,r,.121,0,half)
    }
    b.cylinder('iron',0xeedbb3,0,-.034,0,.586,.068,.586)
    if(b.near)for(let i=0;i<20;i++) {
      const a=i*Math.PI/10
      b.block('brass',gilt,.297*sin(a),-.156,.297*cos(a),.055,.055,.018,half/2,.47,a)
    }
  } else b.shade(0,0,0,.849,.813)
  if(f===0) {
    b.primitive(heap)('iron',0xfff6e6,0,0,0,1,1,1)
    if(b.near)for(let i=0;i<29;i++) {
      const k=(i*13%32)*12+3+i%7
      b.rock('iron',i%2?0xf5e9d9:0xfff9ec,grains.getX(k),grains.getY(k),grains.getZ(k),.021,.013,.019)
    }
  } else {
    const h=f===1?.229:.065
    b.ball('iron',0xf4cb83,0,h/2,0,f===1?.417:.627,h,f===1?.374:.535)
    if(f===1)for(let i=-1;i<=1;i++)b.ball('iron',0xf9d597,i*.094,.163,0,.172,.114,.252,0,0,.39)
  }
}

// The loose orange dress at the foot of the laboratory bench shares
// shape 249 with the green top and blue dress. Folds widen below the belt.
function clothPanel(from,to,rows) {
  const g=new T.BoxGeometry(1,1,1,24,1,rows),p=g.attributes.position
  for(let i=0;i<p.count;i++) {
    const u=p.getX(i),t=from+(to-from)*(p.getZ(i)+.5)
    const k=Math.max(0,(t-.25)/.75),width=.64-.2*sin(t*5.74)+.36*k
    const hem=.038*k*sin(u*22.2+.18)
    const fold=.1+.044*sin(u*37+sin(t*4)+.56)+.024*sin(t*19+6*u)
    p.setXYZ(i,u*width+.036*sin(t*8),p.getY(i)<0?0:fold,t*1.19-.469+hem)
  }
  g.computeVertexNormals()
  return g
}
const skirt=clothPanel(0,1,28),hem=clothPanel(.912,.956,2),belt=clothPanel(.195,.259,2)
const straps=sides.map(s=>tube([[.133*s,.072,-.39],[.208*s,.068,-.58],[.29*s,.038,-.625],
  [.274*s,.051,-.53],[.254*s,.055,-.383]],.033,12))
function gown(b,f,dye) {
  const top=f===0,tint=dye??[0x45602d,0xab521b,0x183983][f]??0x974420,yaw=top?.14:-.382
  const d=top?.63:1
  b.shade(0,0,0,1.7,1.89)
  if(!b.near) {
    b.beam('linen',tint,0,.071,0,.851,.142,1.27*d,0,0,yaw)
    return
  }
  const panel=(g,color,lift)=>b.primitive(g)('linen',color,0,lift,0,1,1,d,0,0,yaw)
  panel(skirt,tint,0)
  panel(hem,0xe6ab66,.008)
  panel(belt,walnut,.011)
  for(const strap of straps)panel(strap,tint,0)
  for(const s of sides) {
    if(top)b.beam('linen',tint,s*.36,.044,-.146,.31,.088,.27,0,0,s*.49)
    const x=s*.031,z=-.3*d
    b.block('linen',linen,x*cos(yaw)+z*sin(yaw),.156,z*cos(yaw)-x*sin(yaw),
      .013,.013,.209*d,0,0,yaw-s*.37)
  }
}

// Tints follow the smaller glass and pottery fragments on the later frames.
const chips=[0x37559f,0xcab28d,0x547679,0xc88566,0x212889,0xb2883e,
  0xb0649b,0x18784f,0x795134,0xad6437,0x74412b,0x3459ab,0x27399d,0x855529,0x4363d1,0x213ca4]
function fragments(b,f) {
  const tint=chips[f%16]
  b.shade(0,0,0,.78,.68)
  for(let i=0;i<6;i++) {
    const t=i*2.38+f*.21,r=.103*Math.sqrt(i)
    const x=r*cos(t),z=r*sin(t),size=.23-.013*i
    b.rock('polished',i===1?0xe8d6bb:tint,x,.031,z,size,.066,size*.61,0,0,t*.46)
    if(b.near)b.rock('polished',i%2?tint:0xb7cdea,x,.046,z,size*.824,.04,size*.312,0,0,t*.46)
  }
}

// Torn edges, creases and one curled-up corner on the scraps. Bending
// both faces of a thin box keeps it visible when looking along a fold.
function curledScrap() {
  const g=new T.BoxGeometry(1,1,1,9,1,6),p=g.attributes.position
  for(let i=0;i<p.count;i++) {
    const u=p.getX(i),v=p.getZ(i),y=p.getY(i)
    const x=u*(.961+.061*sin(v*16)+.032*sin(v*7+1))
    const z=v*(.965+.042*sin(u*19)+.063*cos(u*13))
    const fold=.081*(1+sin(x*9+z*2))+.243*Math.max(0,x+z)**2
    p.setXYZ(i,x,fold+.028*(y+.5),z)
  }
  g.computeVertexNormals()
  return g
}
const scrap=curledScrap()

// The installed garbage frames include pale torn scraps, coloured glass,
// dark cinders and rubble. Keep all of these inert, with no glow or light.
function refuse(b,f) {
  if(f>=8&&f<=12)return fragments(b,[11,12,14,10,7][f-8])
  b.shade(0,0,0,.812,.664)
  if(f===0) {
    b.cylinder('iron',linen,0,.017,0,.029,.521,.029,half)
    for(let i=-2;i<3;i++)b.cylinder('iron',linen,.078*i,.017,0,.023,.282-.023*i*i,.023,0,half)
    b.rock('iron',linen,-.208,.038,0,.157,.081,.156)
    return
  }
  if(f===5||f>=13&&f<=15) {
    for(let i=0;i<4;i++) {
      const a=i*2.4+.993*f,r=.12*Math.sqrt(i)
      const x=r*cos(a),z=r*sin(a)
      if(b.near)b.primitive(scrap)('linen',i%2?0xe1c698:0xffe4b6,x,0,z,
        .25-.032*i,.182,.173-.014*i,0,0,a)
      else b.block('linen',linen,x,.005+i*.006,z,.199,.009,.127,0,0,a)
    }
    return
  }
  const pile=f===19?[0x591a1e,0x903222,0x361818,0xcd692e]:
    f===20?[0x72422a,0x925522,0x783919,0x513225]:
    f===28||f===29?[0x475128,0x5e6239,0x766635,0x61462e]:
    [0x524944,0x87715d,0x746455,0x564b43]
  for(let i=0;i<(b.near?12:4);i++) {
    const a=i*2.399+f,r=Math.sqrt(i)*.086,d=.174-r*.274
    if(f===19&&b.near&&i%3)b.primitive(scrap)('iron',pile[i%4],
      r*cos(a),0,r*sin(a),d*1.92,d*1.54,d,0,0,a)
    else b.rock('plaster',pile[i%4],r*cos(a),d*.281,r*sin(a),d*1.38,d*.601,d,0,0,a)
  }
}

// Brass marquetry on the study tables and floorboards. The pigments do
// not emit light or react to the shielding quest. These are part of the
// woodwork, independent of the four movable pieces of blackrock.
const broad=new T.RingGeometry(.864,1,80)
const thin=new T.RingGeometry(.993,1,80)
const line=new T.RingGeometry(.974,1,80)
const disc=new T.CircleGeometry(.5,20)
function dial(b,r,y,floor) {
  const mesh=(g,tint,w,lift,x=0,z=0)=>b.primitive(g)('brass',tint,x,y+lift,z,w,w,1,0,-half)
  const metal=floor?0xa47b48:0xe0a855,night=floor?0x362939:0x202235
  mesh(broad,night,r,.001)
  mesh(line,bronze,r,.002)
  mesh(thin,metal,r*.965,.003)
  mesh(thin,metal,r*.879,.003)
  mesh(thin,bronze,r*.835,.002)
  const axis=(a,t)=>[r*t*sin(a),r*t*cos(a)]
  for(let i=0;i<64;i++) {
    const a=i*tau/64,[x,z]=axis(a,.922)
    if(i%8) {
      b.block('brass',i%4?bronze:metal,x,y+.003,z,.007*r,.001,r*(i%4?.037:.067),0,0,a)
      continue
    }
    // Waxing and waning discs around an eight-point rose.
    mesh(disc,metal,r*.073,.003,x,z)
    if(i)mesh(disc,night,r*.068,.004,x+.031*r*cos(a)*sin(a/2),z-.031*r*sin(a)*sin(a/2))
    const [px,pz]=axis(a,.826)
    b.triangle('brass',metal,px,y+.003,pz,.077*r,.09*r,1,0,-half,-a)
    // A pair of intersecting squares leaves the grain of the boards
    // exposed through the middle of the compass.
    const [u,v]=axis(a+half,.816)
    b.block('brass',metal,(px+u)/2,y+.002,(pz+v)/2,Math.hypot(px-u,pz-v),.001,.008*r,0,0,Math.atan2(pz-v,u-px))
  }
}

const leg=turn([[.073,0],[.097,.012],[.097,.055],[.071,.084],[.062,.114],
  [.059,.289],[.079,.352],[.094,.365],[.102,.421],[.082,.471],[.069,.483],
  [.081,.594],[.127,.663],[.133,.699],[.128,.74],[.087,.778],[.096,.867]],12)
function worktable(b,o,lab) {
  const library=o.x===2725, brewing=o.y===1379
  const w=lab?3:5,d=lab?2:3,x=w*.5-.236,z=d*.5-.236
  const wood=lab?'forged':'wood'
  const trim=lab?0x8e8f96:walnut
  b.box(wood,trim,0,.91,0,w-.071,.151,d-.073)
  b.box(wood,lab?0xc1bab0:mahogany,0,lab?.976:.968,0,w-.09,.042,d-.09)
  if(!lab) {
    b.block('linen',library?0x4b2734:brewing?0x20504c:0x1b324a,0,.991,0,w-.579,.012,d-.579)
  }
  for(const s of sides) {
    b.box(wood,trim,0,.792,s*z,w-.382,.129,.105)
    b.box(wood,trim,s*x,.792,0,.107,.129,d-.462)
    for(const k of sides) {
      const X=s*x,Z=k*z
      if(b.near)b.primitive(leg)(wood,trim,X,0,Z,1,1,1)
      else b.cylinder(wood,trim,X,.416,Z,.18,.832,.18)
      b.shade(X,0,Z,.69,.69)
      if(!b.near)continue
      for(const y of [.066,.369,.689]) {
        const diameter=y<.4?.197:.28
        b.cylinder('brass',brass,X,y,Z,diameter,.027,diameter)
      }
      b.block('brass',brass,X,.956,Z,.254,.077,.254,0,0,.785)
      b.block('polished',lab?celadon:ink,X,.994,Z,.148,.01,.148,0,0,.785)
      b.cylinder('brass',gilt,X,.998,Z,.078,.004,.078)
    }
    if(!b.near)continue
    for(const width of [.012,.036]) {
      const inset=width===.012?.358:.289
      b.block('brass',brass,s*(w/2-inset),.995,0,width,.01,d-2*inset)
      b.block('brass',brass,0,.995,s*(d/2-inset),w-2*inset,.01,width)
    }
    b.block('brass',brass,0,.919,s*(d*.5-.036),w-.112,.017,.012)
    b.block('brass',brass,s*(w*.5-.035),.919,0,.012,.017,d-.112)
    if(!lab)for(let i=-3;i<=3;i++) {
      b.block('brass',bronze,i*.523,.794,s*(z+.057),.075,.075,.017,.785)
      b.ball('brass',gilt,i*.523,.794,s*(z+.069),.034,.034,.017)
    }
  }
  if(library) {
    // Book 642/1 is at lift one under this table.
    b.box('wood',mahogany,0,.456,0,4.601,.088,2.621)
    for(const s of sides)b.block('brass',bronze,0,.463,s*1.313,4.574,.014,.012)
  }
  if(!b.near||lab)return
  dial(b,1.037,.9965,false)
  for(const s of sides) {
    const X=1.642*s
    b.primitive(line)('brass',brass,X,.999,0,.345,.345,1,0,-half)
    for(let i=0;i<8;i++) {
      const a=i*tau/8
      b.triangle('brass',i%2?bronze:brass,X,.999,0,.094,i%2?.154:.279,1,0,-half,a)
    }
  }
}

// The three actual window jambs carry pleated cloth and a shallow swag.
// Gather it at the edges so the centre of each leaded pane stays clear.
function curtain(side,edging=false) {
  const cloth=new T.BoxGeometry(1,1,1,side?edging?2:18:56,side?14:4,1)
  const p=cloth.attributes.position
  for(let i=0;i<p.count;i++) {
    const u=p.getX(i)+.5,v=.5-p.getY(i),z=p.getZ(i)
    if(side) {
      const a=edging?.046+.059*(side*p.getX(i)+.5):side*p.getX(i)+.5
      const t=sin(Math.PI*v),pinch=t**4,w=.634-.348*pinch
      const wave=sin(19*a+.45*t),low=.035*wave*v
      p.setXYZ(i,side*(1.538+.218*pinch+a*w),2.34-1.314*v+low,
        .702+(.079-.047*pinch)*wave+.027*z+(edging?.024:0))
    } else {
      const drop=.139*sin(u*tau)**2,hem=edging?.8+.169*v:v
      p.setXYZ(i,(u-.5)*3.651,2.377-drop*hem-.119*hem,
        .763+.043*sin(u*52+hem*1.4)+.04*hem+.023*z+(edging?.027:0))
    }
  }
  cloth.computeVertexNormals()
  return cloth
}
const drapes=[-1,0,1].map(s=>[curtain(s),curtain(s,true)])
function valance(b,tint) {
  b.cylinder('brass',bronze,0,2.367,.702,.062,4.451,.062,half)
  for(const [sheet,hem] of drapes) {
    b.primitive(sheet)('linen',tint,0,0,0,1,1,1)
    b.primitive(hem)('linen',0xca9a58,0,0,0,1,1,1)
  }
  for(const k of sides) {
    const x=1.898*k
    b.ball('brass',brass,k*2.227,2.367,.702,.131,.131,.131)
    b.cylinder('brass',bronze,k*2.162,2.367,.547,.064,.324,.064,0,half)
    for(let i=-1;i<=1;i++)b.ring('brass',i?brass:gilt,x,1.683+.024*i,.412,.196,.177,0,half)
    b.cylinder('linen',gilt,x-.104*k,1.566,.813,.017,.213,.017,.21*k)
    b.ball('brass',gilt,x-.087*k,1.47,.813,.072,.072,.072)
    b.cone('linen',brass,x-.087*k,1.405,.813,.089,.122,.089)
  }
  b.block('brass',bronze,0,2.299,.893,.158,.158,.024,half/2)
  b.block('brass',gilt,0,2.299,.908,.104,.104,.014,half/2)
  b.rock('polished',azurite,0,2.299,.918,.088,.088,.038)
}

export function studyInterior(b,objects) {
  // Use the actual north and south supports to locate the inlaid boards.
  if(!objects.some(o=>o.shape===718&&o.x===2738&&o.y===1378&&o.z===0)||
     !objects.some(o=>o.shape===718&&o.x===2738&&o.y===1389&&o.z===0))return
  b.origin(2737.5,0,1383)
  if(!b.near)return
  dial(b,4.187,.003,true)
  for(const o of objects) {
    if(o.z!==2)continue
    if(o.shape===438&&o.y===1376&&(o.x===2729||o.x===2745))
      b.origin(o.x-1.5,0,o.y)
    else if(o.shape===732&&o.x===2751&&o.y===1385)
      b.origin(o.x,0,o.y-1.5,-half)
    else continue
    valance(b,o.shape===732?0x432953:0x253964)
  }
}

export function studyProp(b,o) {
  const f=o.frame&31
  switch(o.shape) {
    case 887:rack(b);break
    case 546:if(f<2)dish(b,f);else fragments(b,f);break
    case 648:powder(b,f);break
    case 658:dough(b,o,f);break
    case 249:gown(b,f,o.dye);break
    case 415:refuse(b,f);break
    case 890:
      if(o.frame!==1||o.z!==0||!(o.x===2725&&o.y===1379||
         o.x===2734&&(o.y===1379||o.y===1389)))return false
      worktable(b,o,false);break
    case 1000:
      if(o.frame!==2||o.z!==0||o.x!==2745||o.y!==1379)return false
      worktable(b,o,true);break
    default:return false
  }
  return true
}
