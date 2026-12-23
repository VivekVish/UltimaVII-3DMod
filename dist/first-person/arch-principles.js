import * as T from './lib/three.module.min.js'
import {pedestal} from './relics.js'
import {shrineFigure,shrineSpeaker} from './fire-isle.js'

// The three IFIX figures face into the hall. Each occupies the south-east
// tile of its plinth. Shape 1014 overhead leaves three lifts of clearance.
const half=Math.PI/2,turn=4*half
const figures=[
  {...shrineSpeaker(287,1),yaw:half,gem:0xf5b62c,head:'waves',size:.169},
  {...shrineSpeaker(287,2),yaw:-half,gem:0xb91c2e,head:'villager',size:.178},
  {...shrineSpeaker(287,0),yaw:0,gem:0x3864c3,head:'beard',size:.174}
]
export function principleStatue(o){
  if(shrineFigure(o))return figures[o.frame-14]
}

const {sin,cos,hypot,atan2}=Math
const marble='terfinStone',ivory=0xe7dcc9,linen=0xcec4b5,slate=0x494959,basalt=0x293343
const bronze=0x986939,gold=0xd9a861,grey=0x9d9a98,light=0xc6c3bb
const sides=[-1,1]

// Carve the garment as a succession of rings. The folds gather at the
// waist and fan out into the hem, rather than following straight flutes.
function drape(b,tint,rows) {
  const n=b.near?72:28,pos=[],uv=[],idx=[]
  for(const [j,[y,w,d,fold=0,cx=0,cz=0,fall=0]] of rows.entries()){
    for(let i=0;i<=n;i++){
      const a=turn*(i/n-.5),x=sin(a),z=cos(a),t=a-.26*y+.12*sin(3*a-4*y)
      const pleat=fold*(.6*sin(t*12)+.37*cos(t*18)+.18*sin(t*23))
      const h=y-fall*Math.max(z,0)**4+.32*fold*sin(5*t)
      pos.push(cx+(w+pleat)*x,h,cz+(d+pleat)*z)
      uv.push(a*.184,h)
      const k=j*(n+1)+i
      if(j&&i)idx.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k)
    }
  }
  // Duplicate the seam for the texture but keep its normals continuous.
  const cloth=new T.BufferGeometry()
  cloth.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  cloth.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  cloth.setIndex(idx)
  cloth.computeVertexNormals()
  const normals=cloth.attributes.normal,v=new T.Vector3(),u=v.clone()
  for(let j=0;j<rows.length;j++){
    const k=j*(n+1)
    v.fromBufferAttribute(normals,k).add(u.fromBufferAttribute(normals,k+n)).normalize()
    normals.setXYZ(k,v.x,v.y,v.z)
    normals.setXYZ(k+n,v.x,v.y,v.z)
  }
  b.primitive(cloth)(marble,tint,0,0,0,1,1,1)
}

function along(draw,finish,tint,start,end,w,d=w){
  const [x,y,z]=start,dx=end[0]-x,dy=end[1]-y,dz=end[2]-z
  draw(finish,tint,x+dx/2,y+dy/2,z+dz/2,w,hypot(dx,dy,dz),d,
    atan2(-dx,hypot(dy,dz)),atan2(dz,dy))
}

// Taper the cuffs and greaves gradually, even when the limb is bent.
const lathe=rows=>new T.LatheGeometry(rows.map(([r,t])=>new T.Vector2(r,t-.5)),24)
const band=new T.CylinderGeometry(.5,.5,1,32)
const sleeve=lathe([[.08,0],[.39,.07],[.5,.2],[.46,.36],[.47,.41],
  [.43,.48],[.4,.73],[.42,.83],[.36,.91],[.36,.97],[.04,1]])
const greave=lathe([[.19,0],[.29,.17],[.43,.45],[.47,.5],[.43,.67],[.4,.73],
  [.43,.84],[.42,.93],[.35,.99],[.19,1]])

function cord(b,finish,color,r,points) {
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  const tube=new T.TubeGeometry(curve,points.length*3,r,6)
  b.primitive(tube)(finish,color,0,0,0,1,1,1)
}

function jewel(b,x,y,z,size,gem) {
  b.cylinder('brass',gold,x,y,z,size,.014,size,0,half)
  b.rock('polished',gem,x,y,z+.01,size*.76,size*.76,.037)
}

function hand(b,s,x,y,z) {
  b.ball(marble,ivory,x,y,z,.088,.048,.119,s*.29,-.14)
  if(!b.near)return
  for(let i=0;i<4;i++){
    const length=[.064,.071,.072,.058][i],u=x+s*(i-1.5)*.018
    b.ball(marble,ivory,u,y+.012+s*(u-x)*.28,z+.063,.019,.023,length,-.03,-.31-i*.047,-s*.114)
  }
  b.ball(marble,ivory,x-s*.04,y+.016,z+.017,.029,.034,.068,0,-.6,-s*.46)
}

function keeper(b,figure) {
  const love=figure.name==='Love',cloth=love?ivory:0x8c8787
  const curve=love?.025:0
  // A carved gown and a heavier mantle. The two layers meet below the
  // brooch, with a deep cowl and open bell sleeves on the older figure.
  drape(b,cloth,[
    [.07,.242,.172,.02,-curve],[.097,.247,.173,.024,-curve],[.199,.216,.157,.027,-curve],
    [.319,.192,.137,.026,0,.013],[.405,.18,.126,.021,0,.019],[.532,.158,.123,.019,curve*.7,.013],
    [.631,.164,.122,.015,curve],
    [.737,.15,.107,.008,curve],[.843,.119,.092,.004,curve*.45],
    [.879,.137,.11,.006],[.946,.154,.122,.009,0,.011],[1.041,.171,.105,.01],
    [1.092,.144,.088,.004],[1.12,.047,.052,0]
  ])
  drape(b,love?linen:light,[
    [1.012,.208,.137,.008,0,0,.134],[1.032,.217,.143,.009,0,0,.12],
    [1.071,.205,.136,.009,0,0,.106],[1.095,.187,.121,.007,0,0,.063],
    [1.115,.131,.107,.004,0,0,.04],[1.135,.073,.07]
  ])
  drape(b,love?light:grey,[
    [1.023,.211,.135,.005,0,.01,.13],[1.036,.219,.144,.007,0,.01,.129],
    [1.047,.218,.144,.008,0,.01,.125],[1.059,.206,.128,.006,0,.01,.118]
  ])
  b.cylinder('brass',bronze,curve*.45,.837,0,.274,.046,.219)
  jewel(b,curve*.45,.836,.112,.055,figure.gem)
  if(b.near)for(let i=0;i<16;i++){
    const a=i*turn/16
    b.block('brass',gold,.136*sin(a)+curve*.45,.838,.109*cos(a),.014,.014,.006,half/2,0,a)
  }
  for(const s of sides){
    b.cylinder('brass',gold,curve*.45,.837+.022*s,0,.277,.009,.222)
    const elbow=[s*.235,.83,.028]
    const wrist=love?[s*.296,.788,.218]:[s*.09,.828,.207]
    along(b.primitive(sleeve),marble,cloth,[s*.15,1.099,0],[s*.242,.77,.035],.156,.17)
    const seam=f=>wrist.map((n,i)=>n+(elbow[i]-n)*f)
    along(b.primitive(sleeve),marble,cloth,seam(1.24),seam(.1),.15,.156)
    along(b.primitive(band),'brass',bronze,seam(.263),seam(.1),.123)
    if(b.near)for(const f of [.15,.79]){
      const a=.1+f*.16
      along(b.primitive(band),'brass',gold,seam(a),seam(a+.018),.128)
    }
    const handX=wrist[0]+s*(love?.026:0)
    along(b.ball,marble,ivory,seam(.205),[handX,wrist[1],wrist[2]+.052],.069)
    hand(b,s,handX,wrist[1],wrist[2]+.05)
    if(!b.near)continue
    cord(b,'brass',gold,.005,[[s*.086,1.107,.069],[s*.131,1.062,.11],
      [s*.104,1.016,.14],[s*.051,.986,.155],[0,.973,.161]])
  }
  jewel(b,0,.972,.16,.053,figure.gem)
  if(love){
    // Carved waves over both shoulders continue the swept hair from
    // the face. The pair of open hands stays clear of the stone gown.
    b.ball(marble,linen,0,1.142,-.055,.213,.44,.14)
    if(b.near)for(const s of sides)for(let i=0;i<6;i++){
      const a=.015*i
      cord(b,marble,i%2?linen:light,.012,[[s*.052,1.308,.024-a],[s*(.09+.08*a),1.236,.023-a],
        [s*(.096-.2*a),1.167,.049-a],[s*(.105+.14*a),1.112,.087-a],[s*.14,1.069,.121-a],[s*.118,1.013,.063-a]])
    }
    // A slender circlet curves around the forehead.
    if(b.near)for(const s of sides)cord(b,'brass',gold,.0045,
      [[s*.083,1.319,.064],[s*.076,1.329,.101],[s*.042,1.329,.124],[0,1.321,.137]])
    jewel(b,0,1.32,.136,.024,figure.gem)
  }else{
    // A double leaf of cut stone resting in the palms.
    for(const s of sides) {
      b.beam(marble,basalt,s*.075,.9,.234,.156,.033,.174,s*.19,.36)
      b.beam(marble,ivory,s*.072,.915,.239,.146,.032,.161,s*.19,.36)
      if(b.near)for(let i=0;i<6;i++){
        const v=-.055+i*.022,words=i===5?2:4
        for(let j=0;j<words;j++){
          const u=-.039+.026*j,dz=u*sin(s*.19)
          b.block(marble,grey,s*.069+u*cos(.19),.931-v*sin(.36)+dz*cos(.36),.245+v*cos(.36)+dz*sin(.36),
            .018+.005*sin(8*j+17*i+s),.002,.003,s*.19,.36)
        }
      }
    }
  }
}

const cap=new T.SphereGeometry(.5,28,12,0,turn,0,half)
const fillet=new T.TorusGeometry(.469,.031,8,40)
function courage(b,gem) {
  for(const s of sides) {
    const calf=s>0?.104:-.077
    b.beam(marble,basalt,.138*s,.086,calf+.037,.123,.031,.235,0,0,.23*s)
    b.ball(marble,slate,.138*s,.122,calf+.037,.139,.114,.256,0,-.12,.23*s)
    along(b.primitive(greave),marble,grey,[.138*s,.099,calf],[s*.137,.451,calf+.04],.167,.174)
    along(b.ball,marble,light,[s*.132,.386,calf+.03],[s*.07,.817,0],.178,.182)
    b.ball(marble,slate,.132*s,.46,calf+.044,.153,.147,.142)
    b.ball(marble,grey,.132*s,.46,calf+.096,.133,.143,.102)
    b.primitive(band)('brass',bronze,.138*s,.19,calf+.01,.132,.021,.143,0,.113)
    b.primitive(band)('brass',bronze,.138*s,.332,calf+.027,.163,.032,.171,0,.113)
    for(let i=0;i<3;i++){
      b.primitive(cap)(marble,i===2?light:grey,.209*s,.935+i*.043,0,.203,.174,.24,-s*.39)
      b.primitive(band)('brass',bronze,.209*s,.935+i*.043,0,.212,.012,.249,-s*.39)
    }
    b.ball(marble,slate,s*.194,1.003,0,.149,.153,.162)
    if(b.near)for(let i=0;i<3;i++){
      const a=s*(i*.42+.19)
      b.beam(marble,grey,.166*sin(a),.69,.151*cos(a),.067,.153,.019,0,-.217,a)
      b.ball('brass',gold,.167*sin(a),.655,.172*cos(a),.012,.012,.012)
    }
  }
  drape(b,slate,[[.592,.193,.16,.012],[.623,.195,.161,.012],[.788,.143,.119,.004],
    [.902,.166,.126],[1.01,.206,.133],[1.101,.17,.098],[1.122,.055,.068]])
  for(let i=0;i<4;i++){
    const y=.804+.035*i,w=.163+.006*i
    drape(b,grey,[[y,w,.14,0,0,0,.026],[y+.016,w,.14,0,0,0,.021],[y+.053,w-.009,.126]])
  }
  b.primitive(band)('brass',bronze,0,.787,0,.344,.064,.31)
  jewel(b,0,.786,.157,.066,gem)
  drape(b,light,[[.993,.179,.143,0,0,.012,.101],[1.007,.189,.154,0,0,.014,.081],
    [1.043,.188,.16,0,0,.013,.032],[1.092,.177,.141],[1.129,.105,.108],[1.142,.083,.076]])
  if(b.near)for(const s of sides){
    cord(b,'brass',gold,.007,[[s*.176,1.049,.049],[s*.132,1.011,.127],[s*.085,.973,.152],[0,.929,.167]])
    cord(b,'brass',bronze,.005,[[s*.085,1.119,.066],[s*.121,1.094,.112],[s*.071,1.063,.148],[0,1.038,.177]])
    for(let i=0;i<4;i++)b.ball('brass',gold,s*(.016+i*.029),.985+i*.01,.168-.003*i*i,.015,.015,.015)
  }
  jewel(b,0,1.047,.172,.068,gem)
  // Match the raised arm and forward guard of frame 15.
  along(b.ball,marble,slate,[-.193,1.054,.01],[-.265,.759,.179],.151)
  along(b.primitive(greave),marble,light,[-.292,1.015,.26],[-.261,.808,.131],.15)
  along(b.cylinder,'brass',bronze,[-.288,.992,.247],[-.286,.97,.232],.101)
  b.ball(marble,grey,-.292,1.035,.257,.1,.115,.107)
  for(let i=0;i<4;i++)
    b.ball(marble,light,-.285,.999+i*.023,.294,.081,.029,.049)
  b.ball(marble,light,-.254,1.052,.266,.043,.076,.051,-.41)
  b.cylinder('brass',bronze,-.292,1.076,.258,.033,.083,.033)
  b.beam('brass',gold,-.292,1.104,.257,.222,.022,.037)
  b.spire(marble,light,-.292,1.268,.257,.066,.315,.037)
  along(b.ball,marble,grey,[.19,1.035,0],[.25,.762,.083],.149)
  along(b.ball,marble,light,[.245,.765,.071],[.212,.876,.231],.158)
  b.cylinder(marble,basalt,.246,.791,.236,.423,.057,.423,0,half)
  b.primitive(fillet)('brass',gold,.246,.791,.259,.44,.44,.44)
  b.primitive(fillet)('brass',bronze,.246,.791,.268,.392,.392,.163)
  b.ball(marble,grey,.246,.791,.266,.349,.349,.105)
  b.tower('brass',bronze,.246,.791,.315,.152,.031,.152,0,half)
  jewel(b,.246,.791,.341,.094,gem)
  if(b.near)for(let i=0;i<12;i++){
    const a=turn*i/12
    b.ball('brass',gold,.246+.148*sin(a),.791+.148*cos(a),.296,.018,.018,.018)
  }
  // Keep the stone face visible through the T-shaped opening of
  // the helmet from face 287/2.
  b.primitive(cap)(marble,grey,0,1.321,.019,.224,.229,.281)
  b.primitive(band)('brass',bronze,0,1.321,.02,.233,.032,.289)
  b.primitive(band)('brass',gold,0,1.309,.02,.237,.006,.293)
  for(const s of sides){
    b.beam(marble,grey,s*.086,1.244,.061,.045,.16,.149,s*.082,0,-s*.17)
    b.beam('brass',bronze,s*.083,1.219,.136,.039,.097,.01,s*.082)
    b.ball('brass',gold,s*.084,1.25,.143,.014,.014,.014)
  }
  b.beam(marble,grey,0,1.282,.157,.021,.084,.023)
  if(b.near){
    for(let i=0;i<19;i++){
      const a=turn*i/19
      b.ball('brass',gold,.116*sin(a),1.322,.02+.145*cos(a),.012,.012,.012)
    }
    cord(b,'brass',bronze,.011,[[0,1.33,-.122],[0,1.411,-.088],[0,1.435,.008],[0,1.407,.113],[0,1.333,.166]])
  }
}

function statue(b,o,figure){
  b.origin(o.x,o.z*.5,o.y,figure.yaw)
  b.shade(0,0,0,1.13,1.15)
  b.tower(marble,basalt,0,.022,0,.811,.046,.663)
  b.tower('brass',gold,0,.044,0,.776,.015,.624)
  b.tower(marble,slate,0,.063,0,.744,.03,.602)
  drape(b,ivory,[[1.087,.111,.087],[1.132,.066,.059],[1.183,.047,.048],[1.226,.052,.047]])
  if(figure.name==='Courage')courage(b,figure.gem)
  else keeper(b,figure)
}

function column(b) {
  b.shade(0,0,0,2.8,2.8)
  b.cylinder(marble,basalt,0,1.25,0,.949,2.43,.949)
  if(b.near)for(let i=0;i<16;i++){
    const a=i*turn/16
    b.cylinder(marble,slate,sin(a)*.445,1.25,cos(a)*.445,.161,1.94,.161)
  }
  for(const s of sides){
    b.box(marble,slate,0,1.25+s*1.171,0,1.72,.158,1.72)
    b.tower(marble,grey,0,1.25+s*1.047,0,1.55,.117,1.55)
    b.cylinder('brass',bronze,0,1.25+s*.963,0,1.31,.077,1.31)
    b.cylinder(marble,basalt,0,1.25+s*.892,0,1.17,.103,1.17)
    b.cylinder('brass',gold,0,1.25+s*.83,0,1.089,.032,1.089)
  }
}

export function principleProp(b,o){
  const figure=principleStatue(o)
  if(figure)statue(b,o,figure)
  else if(o.shape===718&&o.frame===0&&o.z===0){
    const f=figures.find(p=>p.x===o.x&&p.y===o.y)
    if(!f)return false
    b.origin(o.x-.5,0,o.y-.5,f.yaw)
    pedestal(b,false)
    b.beam(marble,basalt,0,.474,.899,.743,.354,.063)
    b.beam('brass',gold,0,.474,.925,.679,.297,.026)
    b.block(marble,slate,0,.474,.94,.633,.258,.023)
    jewel(b,0,.474,.954,.155,f.gem)
    for(const s of sides)b.block('brass',gold,s*.198,.474,.958,.078,.078,.012,half/2)
  }else if(o.shape===687&&o.frame===4&&o.z===0&&o.x>=2179&&o.x<=2205&&o.y>=1477&&o.y<=1498)column(b)
  else return false
  return true
}
