// Ben's cabin on the eastern shore of the river. The log stores occupy
// the thickness of the solid plank walls. Both shutter bays, the door
// leaf, all the loose tools and both chairs remain engine objects.
import {BufferGeometry,Float32BufferAttribute,Color,Shape,ExtrudeGeometry,Vector2,LatheGeometry} from './lib/three.module.min.js'
import {ivy} from './arch-details.js'

const {PI,sin,cos,hypot,atan2}=Math,half=PI/2,sides=[-1,1]
const oak=0x9b663e,hazel=0xbf8b53,walnut=0x593825,dark=0x392218
const iron=0x453b39,gold=0xc19555,steel=0x939795,pine=0x34524d

function timber(b,x1,y1,x2,y2,z,width,depth,colour){
  const dx=x2-x1,dy=y2-y1
  b.box('wood',colour,(x1+x2)*.5,(y1+y2)*.5,z,hypot(dx,dy),width,depth,atan2(dy,dx))
}

const heads=[]
function axe(s){
  const profile=new Shape()
  profile.moveTo(-s*.122,-.079)
  profile.lineTo(-s*.122,.084)
  profile.quadraticCurveTo(s*.155,.098,s*.239,.188)
  profile.quadraticCurveTo(s*.327,-.039,s*.195,-.261)
  profile.quadraticCurveTo(s*.15,-.067,-s*.122,-.079)
  return new ExtrudeGeometry(profile,{depth:.052,bevelSegments:1,bevelSize:.014,bevelThickness:.013})
}

// A pair of relief axes on the board-and-batten gable. Keep the projecting
// canopy above a rider's head even with the carpet flush against the house.
export function lodgeDoor(b,o,lantern,lights){
  if(o.shape!==432||o.x!==457||o.y!==703||o.z!==0||o.w!==4)return false
  b.origin(455.5,0,703)
  const pitch=atan2(2.19,3.25)
  for(const side of sides){
    b.block('shake',0x766052,side*1.625,4.045,-1.28,6.92,.152,3.94,0,pitch,side*half)
    timber(b,0,5.07,side*3.28,2.865,2.17,.225,.27,walnut)
    timber(b,0,5.11,side*3.28,2.905,2.312,.045,.027,hazel)
    b.box('wood',walnut,side*2.54,2.79,.936,.208,.246,2.68)
    b.box('wood',oak,side*2.54,2.3,.576,.235,.91,.242)
    b.box('wood',walnut,side*2.54,2.479,.838,.183,.157,.901,0,-.71)
    b.box('forged',iron,side*2.54,2.02,.592,.26,.113,.256)
    b.box('forged',iron,side*2.54,2.158,.802,.066,.058,.59)
    lantern(b,side*2.54,1.792,1.062)
    lights.push(b.point(side*2.54,1.792,1.125))
  }
  b.box('wood',dark,0,5.166,-1.28,.256,.151,7.02)
  b.box('wood',oak,0,2.932,2.039,6.178,.25,.344)
  b.block('boards',walnut,0,2.833,1.14,5.97,.123,1.841)
  // Enclose the gable with individual vertical boards, inset between the
  // rafters so their squared tops don't protrude through the shingles.
  for(let i=-13;i<=13;i++){
    const h=2.04-.143*Math.abs(i)
    b.block('boards',i%3?pine:0x415c54,i*.213,2.951+h*.5,2.026,.211,h,.149)
  }
  for(const s of sides){
    timber(b,-s*.45,3.16,s*.578,4.218,2.122+s*.014,.074,.052,gold)
    b.primitive(heads[s+1]??=axe(s))('brass',0xe3bb72,s*.49,4.109,2.162,1,1,1,-s*.765)
    if(!b.near)continue
    b.tower('iron',iron,s*.482,4.116,2.233,.068,.049,.068,0,half)
    for(let i=0;i<4;i++)
      b.block('brass',gold,s*(1.044+i*.294),3.266,2.114,.13,.13,.029,PI/4)
    for(const x of [1.22,2.48])b.tower('forged',iron,x*s,2.942,2.225,.11,.068,.11,0,half)
  }
  return true
}

// Paint the open face of a log with irregular age rings, heartwood,
// exposed sapwood and bark. Cache the variations for the whole stack.
const ends=[]
function billet(seed){
  const split=seed>=4,p=[],uv=[],colours=[],indices=[],n=split?8:13
  const layers=[[.016,0x744524],[.132,0xb87940],[.154,0xa26432],[.245,0xc28145],
    [.324,0xb57842],[.341,0xa45b27],[.391,0xd69855],[.429,0xeab77e],[.447,0x7e522f],[.492,0x503122]]
  function vertex(x,y,z,c){
    p.push(x,y,z)
    uv.push(.071+seed*.142+x*.105,.65+seed*.069+y*.12+z*.161)
    colours.push(c.r,c.g,c.b)
  }
  const value=.76+.25*cos(seed*11)
  for(const [r,tint] of layers){
    const start=p.length/3
    const c=new Color(tint).multiplyScalar(value)
    for(let i=0;i<n;i++){
      const a=split?PI*i/(n-1):i*2*PI/n,shift=(.495-r)*.174
      const d=r*(1+.026*sin(3*a+seed)+.036*cos(5*a+seed*.67))
      vertex(d*cos(a)+shift*cos(seed),d*sin(a)+(split?0:shift*sin(seed)),1,c)
      const u=start+i,v=start+(i+1)%n
      if(start&&(!split||i<n-1))indices.push(u-n,u,v,v,v-n,u-n)
      else if(i>0&&i<n-1)indices.push(start,u,v)
    }
  }
  // Separate rim vertices keep the cut flat and the bark faceted.
  const rim=p.slice(-3*n)
  for(let i=0;i<n;i++){
    const j=(i+1)%n,start=p.length/3
    const bark=new Color(split&&i===n-1?0xbe8d54:i%2?0x513925:0x664333)
    for(const z of [0,1])for(const k of [i,j])vertex(rim[k*3],rim[k*3+1],z,bark)
    indices.push(start,start+1,start+3,start,start+3,start+2)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(p,3))
  g.setAttribute('color',new Float32BufferAttribute(colours,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.userData.bakedPaint=g.userData.paintedUV=true
  return g
}

function firewood(b,seed){
  b.block('boards',dark,0,1.1,.034,3.9,2,.22)
  b.box('wood',walnut,0,.267,.28,3.83,.233,.469)
  for(const s of sides){
    b.box('wood',walnut,s*1.885,1.318,.32,.153,1.94,.443)
    for(const y of [.571,1.979]){
      b.block('forged',iron,s*1.885,y,.343,.178,.127,.432)
      b.tower('brass',gold,s*1.885,y,.573,.056,.038,.056,0,half)
    }
  }
  const render=b.near?Array.from({length:7},(_,i)=>b.primitive(ends[i]??=billet(i))):[]
  for(let j=0;j<5;j++)for(let i=0;i<8-(j%2);i++){
    const phase=17.376*i-21.761*j+seed
    const split=j===4
    if(split&&cos(phase)>.44)continue
    const x=.448*(i-3.5+(j%2)*.5)+.011*sin(phase*3)
    const y=(split?1.961:.601+.379*j)+.012*sin(phase*7)
    const d=.46+.026*cos(phase),depth=.428+.079*sin(phase)
    if(b.near){
      const part=split?4+i%3:(i+j+Math.floor(2.1+2*cos(phase)))%4
      render[part]('wood',0xffffff,x,y,.058,d,d*(.949+.061*cos(phase*3)),depth,split?0:phase)
    }else if(!split){
      b.cylinder('wood',walnut,x,y,.058+depth*.5,d,depth,d,0,half)
      b.cylinder('wood',hazel,x,y,.062+depth,.832*d,.01,.832*d,0,half)
    }
  }
  b.box('wood',oak,0,2.294,.347,4.16,.119,.738,0,.136)
}

let steelBlade
function sawBlade(){
  const blade=new Shape()
  blade.moveTo(-1.21,.087)
  blade.lineTo(1.21,.087)
  for(let i=0;i<=40;i++){
    const x=(20-i)*.06,y=-.069-.094*cos(x*1.21)
    blade.lineTo(x,y)
    if(i<40)blade.lineTo(x-.026,y-.052)
  }
  blade.closePath()
  return new ExtrudeGeometry(blade,{depth:.031,bevelEnabled:false})
}

function tools(b){
  // Hang a two-man crosscut saw and a coil of skidding rope on pins,
  // clear of the door and the actual openable shutters.
  b.box('wood',walnut,0,1.93,.416,3.803,.237,.114)
  for(const s of sides){
    b.tower('forged',iron,1.31*s,1.947,.497,.087,.178,.087,0,half)
    b.cylinder('wood',hazel,1.24*s,1.707,.55,.094,.665,.094,.066*s)
    b.block('forged',iron,1.206*s,1.671,.548,.169,.142,.111)
    if(b.near)for(const t of sides)b.tower('wood',oak,1.24*s,1.707+t*.301,.55,.127,.083,.127)
  }
  b.primitive(steelBlade??=sawBlade())('forged',steel,0,1.69,.535,1,1)
  b.box('wood',oak,.31,1.279,.44,2.805,.124,.119)
  for(const x of [-.81,.28,.69,1.0])b.tower('wood',hazel,x,1.298,.533,.062,.214,.062,0,half)
  for(let i=0;i<(b.near?4:2);i++){
    b.ring('straw',i%2?0xbd945f:0x946941,-.837+i*.017,.906,.529+i*.024,
      .705-.057*i,.911-.028*i,.3,-.085+i*.064)
  }
  b.block('wood',hazel,1.115,.95,.522,.062,.919,.062,.31)
  b.box('wood',oak,1.224,.617,.535,.454,.235,.155,.31)
  for(const x of [.28,.69]){
    b.block('forged',steel,x,.98,.545,.073,.477,.045)
    b.tower('wood',oak,x,.692,.545,.099,.287,.101)
    b.block('forged',iron,x,1.25,.551,.133,.072,.074)
  }
}

function storeWall(b,x,y){
  // Centre this bay on its native four-by-one wall. The deep backing
  // of a firewood rack leaves a full board wall on the room side.
  b.shade(0,0,0,6,2.74)
  b.block('boards',0xac8059,0,1.25,-.21,4,2.5,.39)
  b.box('masonry',0x928170,0,.167,0,4,.334,.92)
  for(const level of [.39,2.34])b.box('wood',walnut,0,level,0,4,.148,.951)
  if(y===703&&(x===436||x===452))firewood(b,x)
  else{
    b.block('boards',0xb18a65,0,1.25,.191,4,2.5,.41)
    if(y===688&&x===462||y===703&&x===446)tools(b)
    else{
      for(const s of sides)timber(b,s*1.927,.47,0,2.266,.423,.136,.091,oak)
      b.box('wood',walnut,0,1.362,.415,.146,1.847,.161)
    }
  }
  if(b.near&&y===703&&x!==452)ivy(b,x===446?-2.267:1.982,2.401,.567,x===436?1.2:1.932,x)
  for(const s of sides)timber(b,s*1.966,2.251,s*.891,1.045,-.432,.114,.106,oak)
}

// Herbs tied to a drying rail over the cold range. The pot and cooktop
// below are separate objects and keep their own lifts and activation.
function dryingRail(b){
  b.tower('forged',iron,0,2.301,.684,.049,2.86,.049,half)
  for(const s of sides){
    b.block('forged',iron,1.33*s,2.302,.199,.086,.09,1.043)
    b.tower('brass',gold,1.453*s,2.301,.684,.086,.033,.086,half)
  }
  for(const x of [-1.124,-.672,.722,1.125]){
    b.block('straw',0xb6915a,x,2.153,.683,.018,.312,.027)
    b.block('straw',0xcda076,x,2.069,.683,.071,.047,.071)
    for(let i=0;i<(b.near?14:5);i++){
      const a=i*2.397+x,r=.047+.064*cos(i*3.15)
      const y=1.917+.031*sin(i)+.049*sin(9*x)
      if(x===.722&&i%2===0){
        b.tower('straw',0xb2936a,x+r*cos(a),1.934,.687+r*sin(a),.017,.245,.016)
        b.ball('linen',0xe2c893,x+r*cos(a),y-.184,.687+r*sin(a),.093,.118,.094)
      }else{
        b.foliage('iron',i%3?0x71743a:0x464c26,x+r*cos(a),y,.682+r*sin(a),.122,.412,.079,
          .339*cos(a),-.418*sin(a),a)
      }
    }
  }
}

let jug,pot
function turned(profile){
  return new LatheGeometry(profile.map(([x,y])=>new Vector2(x,y)),20)
}

function pitcher(b){
  jug??=turned([[0,0],[.122,0],[.125,.031],[.178,.074],[.21,.17],[.186,.254],
    [.097,.344],[.093,.387],[.126,.444],[.13,.467],[.117,.473],[.09,.413],[.074,.368],[0,.341]])
  b.primitive(jug)('polished',0xb46639,0,0,0,1,1)
  b.ring('polished',0x854a2c,.172,.279,0,.253,.268,.318)
  b.ring('polished',0xe1b678,0,.182,0,.466,.466,.194,0,half)
  b.ring('polished',pine,0,.183,0,.478,.478,.098,0,half)
  b.ring('polished',0xf0bc77,0,.463,0,.283,.283,.125,0,half)
  b.shade(0,0,0,.652,.631)
}

function cauldron(b){
  pot??=turned([[0,0],[.135,0],[.203,.047],[.255,.147],[.244,.235],
    [.213,.321],[.228,.358],[.222,.383],[.204,.383],[.198,.325],[.214,.209],[.166,.065],[0,.043]])
  b.primitive(pot)('forged',0x51423c,0,0,0,1,1)
  for(const s of sides){
    b.ring('forged',0x937153,s*.257,.281,0,.19,.069,.227,0,half)
    b.tower('brass',gold,s*.23,.268,0,.047,.094,.047,half)
  }
  b.tower('iron',0x221d18,0,.101,0,.382,.024,.382)
  b.ring('brass',0x936739,0,.358,0,.502,.502,.097,0,half)
}

function dinner(b,lights){
  // The runner lies on the existing tabletop at lift 2. Neither its
  // border nor the ceiling lamp occupies a placement or interaction slot.
  b.block('linen',pine,0,1.002,0,1.274,.005,2.864)
  for(const s of sides){
    b.block('linen',pine,0,.853,s*1.437,1.274,.309,.018)
    b.block('linen',0xc5915a,0,.752,s*1.449,1.274,.037,.01)
    for(const x of [.464,.556])b.block('linen',0xcfac72,s*x,1.006,0,.018,.003,2.864)
    if(b.near)for(let i=-5;i<=5;i++){
      b.block('linen',0xc49b5c,s*.51,1.006,i*.253,.051,.003,.051,0,0,PI/4)
      b.block('linen',0x916a39,.114*i,.671,s*1.439,.027,.055,.017)
    }
  }
  b.block('wood',walnut,-.5,2.831,0,14.12,.176,.193)
  b.tower('forged',iron,0,2.641,0,.053,.235,.053)
  b.ring('brass',gold,0,2.489,0,.119,.147,.184)
  b.cone('forged',iron,0,2.365,0,.481,.159,.481)
  b.tower('flame',0xf7a445,0,2.185,0,.301,.285,.301)
  for(const s of sides){
    b.tower('forged',iron,0,2.185+s*.13,0,.401,.064,.401)
    b.tower('brass',gold,0,2.185+s*.121,0,.412,.021,.412)
  }
  for(let i=0;i<8;i++){
    const a=i*PI/4
    b.block('forged',iron,.167*cos(a),2.185,.167*sin(a),.023,.216,.023)
    if(i===0||i===4)b.panel('aura',0xffffff,0,2.18,cos(a)*.146,1.08,1.08,1,0,0,a)
  }
  lights.push(b.point(0,2.165,0))
}

export function lodgeDetail(b,o,lights){
  const {x,y,z,shape,frame}=o
  if(x<432||x>463||y<688||y>703)return false
  if(shape===824&&frame===2){
    pitcher(b)
    return true
  }
  if(shape===944&&frame===1){
    cauldron(b)
    return true
  }
  if(z!==0)return false
  if(shape===355&&frame===0&&o.w===4&&o.d===1&&
      (y===703&&[436,446,452,462].includes(x)||y===688&&[452,462].includes(x))){
    storeWall(b,x,y)
    return true
  }
  // A pantry backs onto the partition with the bedroom. No glazing
  // through the shelves or light from a window on the interior wall.
  if(shape===349&&x===448&&y===702&&o.d===4){
    b.block('boards',oak,0,1.25,0,4,2.5,.912)
    for(const level of [.39,2.34])b.box('wood',walnut,0,level,0,4,.148,.951)
    for(const s of sides)b.box('wood',walnut,s*1.789,1.25,0,.142,2.5,.984)
    b.shade(0,0,0,5.8,2.9)
    return true
  }
  if(shape===986&&x===452&&y===689&&o.w===3)dryingRail(b)
  if(shape===890&&frame===1&&x===458&&y===697&&o.w===5&&o.d===3)dinner(b,lights)
  return false
}
