// The three dark stone effigies (906:0–2) stand on individual 906:3
// bases. The pale winged sentries (486:0) are larger freestanding carvings.
// Keep the reliefs and cornices within the original solid map footprints.
import * as T from './lib/three.module.min.js'

const half=Math.PI/2,sides=[-1,1]
const shale=0x675e59,umber=0x423839,limestone=0xcbb69c,bronze=0xa77239,gold=0xe2b562
const jade=0x788660,agate=0x95a67b,moss=0x596849,shadow=0x253328
const profile=points=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),24)

let column
export function hallColumn(b) {
  b.shade(0,0,0,3.243,3.243)
  if(!b.near) {
    b.cylinder('plaster',limestone,0,1.25,0,1.211,2.5,1.211)
    for(const s of sides){
      b.block('masonry',shale,0,1.25+s*1.088,0,1.941,.324,1.941)
      b.tower('plaster',limestone,0,1.25+s*.813,0,1.562,.227,1.562)
    }
    return
  }
  const shaft=column??=profile([[.667,.348],[.715,.38],[.706,.483],[.59,.531],[.566,.715],
    [.541,1.631],[.535,1.91],[.566,1.966],[.673,2.017],[.769,2.174]])
  b.primitive(shaft)('plaster',limestone,0,0,0,1,1,1)
  for(const s of sides){
    b.box('masonry',shale,0,1.25+s*1.138,0,1.941,.224,1.941)
    b.box('plaster',limestone,0,1.25+s*.98,0,1.853,.094,1.853)
    b.tower('plaster',shale,0,1.25+s*.893,0,1.674,.101,1.674)
    b.cylinder('brass',bronze,0,1.25+s*.834,0,1.482,.052,1.482)
    b.cylinder('brass',gold,0,1.25+s*.678,0,1.185,.028,1.185)
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=Math.sin(a),z=Math.cos(a)
    b.cylinder('plaster',0xd6c3a9,x*.545,1.24,z*.545,.118,1.293,.118,0,-.02,a)
    b.block('brass',bronze,x*.668,2.025,z*.668,.175,.175,.105,half/2,0,a)
  }
}

const roundel=new T.TorusGeometry(.48,.02,5,32)
export function plinth(b) {
  b.shade(0,.016,0,5.62,4.62)
  for(const [finish,color,y,h,w] of [
    ['masonry',shale,.113,.226,3.946],['plaster',limestone,.278,.104,3.851],
    ['plaster',shale,.394,.128,3.706],['brass',bronze,.475,.034,3.674],
    ['plaster',0x8e8072,.829,.674,3.547],['brass',bronze,1.183,.034,3.674],
    ['plaster',shale,1.237,.074,3.787],['plaster',limestone,1.387,.226,3.994]
  ])b.box(finish,color,0,y,0,w,h,w-1)
  if(!b.near)return
  for(const s of sides){
    b.box('plaster',umber,0,.829,s*1.273,2.99,.553,.109)
    b.primitive(roundel)('brass',gold,0,.829,s*1.349,.487,.487,.357)
    for(const t of sides){
      const z=s*1.346
      for(const h of [.635,1.023])b.block('brass',bronze,t*.815,h,z,1.199,.034,.028)
      for(let j=0;j<5;j++){
        const x=t*(.379+.216*j)
        b.block('brass',bronze,x,.829,z,.177,.177,.053,half/2)
        b.block('plaster',shale,x,.829,z+s*.031,.096,.096,.023,half/2)
      }
      b.block('brass',gold,t*.069,.781,z,.244,.042,.024,t*.974)
      b.box('plaster',shale,t*1.607,.825,s*1.215,.237,.725,.278)
    }
    b.block('brass',gold,0,.895,s*1.341,.234,.035,.03)
  }
}

// Sculpt tapered forms between measured cross sections. A local frame
// transported down the spine also handles horns, braids and folded cloth.
function carving(b,guardian) {
  const size=guardian?1.324:.911
  const sizeY=guardian?1.198:1
  const color=tint=>!guardian?tint:tint===jade?0xb6b4ad:tint===agate?0xded7c5:
    tint===moss?0x86837f:tint===shadow?0x3d4143:tint
  const primitive=draw=>(tint,x,y,z,w,h,d,r,p,a)=>draw('terfinStone',color(tint),
    x*size,y*sizeY,z*size,w*size,h*sizeY,d*size,r,p,a)
  function sculpt(tint,rows,vertical=false) {
    const n=b.near?12:7,p=[],uv=[],indices=[]
    const points=rows.map(([x,y,z])=>new T.Vector3(x,y,z))
    const east=new T.Vector3(1,0,0),up=new T.Vector3(0,1,0)
    for(let i=0;i<rows.length;i++){
      if(!vertical){
        up.subVectors(points[Math.min(i+1,rows.length-1)],points[Math.max(i-1,0)]).normalize()
        if(Math.abs(east.dot(up))>.995)east.set(0,0,1)
        east.addScaledVector(up,-east.dot(up)).normalize()
      }
      const south=new T.Vector3().crossVectors(east,up)
      const [x,y,z,rx,rz=rx]=rows[i]
      for(let j=0;j<=n;j++){
        const a=j/n*Math.PI*2,dx=Math.cos(a)*rx,dz=Math.sin(a)*rz
        p.push(x+east.x*dx+south.x*dz,Math.max(.006,y+east.y*dx+south.y*dz),z+east.z*dx+south.z*dz)
        uv.push(j/n*.77,i/(rows.length-1))
        if(j<n&&i<rows.length-1){
          const v=i*(n+1)+j,u=v+n+1
          indices.push(v,u,v+1,v+1,u,u+1)
        }
      }
    }
    // Seal exposed sections at the edges of the mantle and the wings.
    const last=(rows.length-1)*(n+1)
    for(let j=1;j<n-1;j++){
      indices.push(0,j,j+1,last,last+j+1,last+j)
    }
    const mesh=new T.BufferGeometry()
    mesh.setAttribute('position',new T.Float32BufferAttribute(p,3))
    mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    mesh.setIndex(indices)
    mesh.computeVertexNormals()
    primitive(b.primitive(mesh))(tint,0,0,0,1,1,1)
  }
  return {sculpt,ball:primitive(b.ball),stone:primitive(b.rock),mesh:g=>primitive(b.primitive(g)),near:b.near}
}

function head(c,h,z,horns=false) {
  const {sculpt,stone,ball}=c
  const jaw=horns?.126:.147
  sculpt(jade,[[0,h-.203,z+.076,.02,.02],[0,h-.176,z+.067,jaw*.57,.098],
    [0,h-.13,z+.024,jaw,.148],[0,h-.037,z,.179,.176],[0,h+.083,z-.016,.185,.188],
    [0,h+.177,z-.015,.142,.137],[0,h+.216,z,.019,.017]],true)
  stone(agate,0,h-.052,z+.172,.069,.148,.078,0,-.28)
  stone(moss,0,h-.127,z+.175,.117,.025,.028)
  for(const s of sides){
    if(horns)sculpt(agate,[[s*.131,h+.082,z-.032,.072],[s*.217,h+.114,z-.063,.059],
      [s*.28,h+.192,z-.114,.046],[s*.289,h+.275,z-.198,.032],[s*.213,h+.337,z-.218,.002]])
    else stone(moss,s*.165,h-.005,z-.039,.113,.161,.088,s*.165)
    stone(moss,s*.085,h-.015,z+.147,.135,.079,.056,s*.231)
    stone(agate,s*.093,h+.029,z+.138,.161,.046,.067,s*.201)
    stone(jade,s*.117,h-.064,z+.113,.082,.069,.092,s*.35)
    if(!c.near)continue
    ball(shadow,s*.073,h-.011,z+.168,.075,.031,.022,s*.175)
    ball(agate,s*.063,h-.011,z+.177,.032,.024,.01)
  }
}

function hand(c,x,y,z,s,up) {
  c.ball(jade,x,y,z,.169,.117,.18)
  for(let i=-1;i<=1;i++){
    const dx=x+s*i*.042
    c.sculpt(agate,[[dx,y,z+.04,.029],[dx+s*i*.013,y+up*.038,z+.133,.027],
      [dx+s*i*.031,y+up*(.123-.015*i*i),z+.159,.013]])
  }
}

// An advancing cloaked figure, one arm outstretched, the other bearing a sphere.
function cloaked(c){
  const {sculpt,ball}=c
  sculpt(jade,[[0,.016,-.074,.876,.584],[0,.374,-.131,.784,.586],
    [0,.684,-.053,.648,.478],[0,.932,.126,.572,.391],[0,1.082,.192,.3,.19],
    [0,1.219,.341,.084,.1]],true)
  for(const s of sides){
    sculpt(moss,[[s*1.086,.014,-.224,.25,.446],[s*.845,.435,-.246,.296,.447],
      [s*.564,.918,.009,.164,.326],[s*.121,1.076,.217,.102,.248]],true)
    const z=s<0?1.049:.744
    sculpt(jade,[[s*.311,.811,.16,.124],[s*.501,.829,.204,.206],[s*.708,.742,.291,.207],[s*.941,.506,.415,.177],
      [s*1.096,.531,.613,.153],[s*1.161,.548,z,.095]])
    hand(c,s*1.161,.538,z,s,s)
    if(c.near)for(let j=0;j<4;j++){
      const offset=.149*j
      sculpt(j%2?moss:jade,[[s*(.295+offset),.018,.461,.103],
        [s*(.132+offset),.396,.409,.076],[s*(.145+offset*.73),.841,.412,.035],
        [s*.163,.906,.313,.013]])
    }
  }
  ball(agate,1.163,.825,.872,.539,.539,.539)
  head(c,1.192,.489)
  // Strands of the beard fall onto the cloak.
  for(let j=-3;j<=3;j++){
    const x=j*.035
    sculpt(moss,[[x*.286,.752+Math.abs(x),.719,.006],[x*1.02,.985,.644,.039],[x,1.077,.614,.032]])
  }
}

// The second effigy is a horned figure in flight with swept-back drapery.
function flying(c) {
  const {sculpt}=c
  sculpt(jade,[[0,.013,-.501,1.335,.633],[0,.254,-.47,1.117,.659],
    [0,.453,-.156,.603,.505],[0,.749,.287,.461,.452],[0,.91,.418,.521,.325],
    [0,1.052,.537,.127,.192]],true)
  for(const s of sides){
    sculpt(jade,[[s*.232,.826,.46,.107],[s*.428,.865,.491,.172],[s*.596,.816,.396,.162],
      [s*.909,.769,.224,.109],[s*1.099,.845,.144,.118],[s*1.284,1.038,.047,.071]])
    hand(c,s*1.278,1.063,.062,s,1)
    sculpt(agate,[[s*1.585,.022,-.493,.272,.319],[s*1.051,.406,-.232,.244,.344],
      [s*.524,.679,.113,.194,.365],[s*.246,.927,.638,.096,.054]],true)
    for(let j=0;j<(c.near?6:3);j++){
      const x=.193*j
      sculpt(j%2?moss:jade,[[s*(.274+x),.017,.121,.142],[s*(.235+x*.744),.221,.278,.105],
        [s*(.23+x*.517),.406,.425,.086],[s*(.13+x*.211),.655,.69,.031],
        [s*.18,.784,.585,.013]])
    }
  }
  head(c,1.094,.753,true)
}

function winged(c) {
  const {sculpt,stone,ball}=c
  sculpt(jade,[[0,.031,-.356,.699,.391],[0,.264,-.421,.565,.393],
    [0,.401,-.243,.344,.394],[0,.62,.09,.486,.396],[0,.817,.17,.605,.354],
    [0,.964,.213,.204,.212]],true)
  for(const s of sides){
    // One knee projects, the other tucks under the body.
    const k=s<0?.273:.564
    sculpt(jade,[[s*.245,.319,-.357,.262],[s*.503,.343,.039,.271],
      [s*.72,k,.548,.209],[s*.819,k*.81,.493,.175],[s*1.283,.09,.02,.104]])
    stone(moss,s*1.299,.09,.084,.364,.149,.533,0,0,s*.4)
    ball(agate,s*.233,.724,.4,.573,.298,.237,s*.19)
    sculpt(jade,[[s*.224,.698,.158,.116],[s*.424,.791,.247,.181],[s*.613,.79,.251,.164],[s*.796,.681,.373,.131],
      [s*1.043,.586,.533,.138],[s*1.167,.419,.667,.124],[s*1.348,.189,.795,.082]])
    hand(c,s*1.369,.157,.839,s,-1)
    // A pleated web stretched between long, tapering spars.
    sculpt(agate,[[s*.319,.706,-.067,.159],[s*.513,1.113,-.172,.118],
      [s*.868,1.396,-.431,.083],[s*1.628,1.474,-.82,.011]])
    for(let i=0;i<5;i++){
      const u=i/4
      sculpt(i%2?moss:jade,[[s*(.43+u*.821),.052+u*.411,-.432-u*.602,.168,.127],
        [s*(.48+u*.861),.639,-.364-u*.677,.173,.141],
        [s*(.515+u*.94),1.058,-.282-u*.601,.187,.124],
        [s*(.789+u*.721),1.337+.107*u,-.452-u*.343,.109,.058]],true)
    }
  }
  head(c,.907,.599,true)
}

export function shrineFigure(b,frame,guardian=false) {
  const c=carving(b,guardian)
  if(guardian){
    b.shade(0,0,0,7.08,5.9)
    b.beam('stone',shale,0,.078,0,5.613,.156,4.262)
    b.beam('plaster',limestone,0,.152,0,5.364,.119,4.014)
    b.origin(...b.point(0,.21,0))
  } else b.shade(0,0,0,3.964,2.882)
  b.tower('plaster',guardian?0x89877d:moss,0,.037,0,guardian?4.975:3.832,.074,guardian?3.614:2.775)
  if(frame===0)cloaked(c)
  if(frame===1)flying(c)
  if(frame===2)winged(c)
}
