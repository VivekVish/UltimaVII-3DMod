// Alagner's workroom and private chamber on New Magincia. The fittings
// are anchored to the original furniture and the wall over the bed.
import {BufferGeometry,Float32BufferAttribute,RingGeometry,TorusGeometry,LatheGeometry,SphereGeometry,
  Shape,ShapeGeometry,Vector2} from './lib/three.module.min.js'
import {workshopVictim,workshopMark} from './arch-workshop.js'

const {PI,cos,sin}=Math,half=PI/2,sides=[-1,1]
const oak=0x88522f,walnut=0x50291d,ebony=0x301e1b,iron=0x35272b
const bronze=0x9d5d2e,gold=0xe0a552,leaf=0xf9ce7d,silver=0xcfd9d1
const peacock=0x155656,ink=0x192842,leather=0x753928,ivory=0xeed29c
let wire,thin,broad,pan,shred,underquilt

function circle(b,x,y,z,r,tint,wide=false){
  const shape=wide?(broad??=new RingGeometry(.47,.5,96)):(thin??=new RingGeometry(.497,.5,96))
  b.primitive(shape)('brass',tint,x,y,z,r*2,r*2,1,0,-half)
}

// A mounted armillary sphere. The vertical frame and feet are fixed
// to the writing desk, to the left of its actual lamp, quill and letter.
function armillary(b,x,z){
  const y=1.629
  const orbit=b.primitive(wire??=new TorusGeometry(.49,.011,6,56))
  b.shade(x,.991,z,1.221,1.08)
  for(const [dy,d,h,c,m] of [[.046,.778,.09,ebony,'wood'],[.089,.73,.017,gold,'brass'],
    [.12,.653,.055,walnut,'wood'],[.15,.526,.02,bronze,'brass'],[.194,.18,.091,gold,'brass']])
    b.cylinder(m,c,x,1+dy,z,d,h,d)
  b.ball('brass',leaf,x,y,z,.153,.153,.153)
  b.cylinder('brass',gold,x,y,z,.022,.991,.022,-.34)
  orbit('brass',bronze,x,y,z,.865,.865,.865)
  orbit('brass',gold,x,y,z,.81,.81,.81,0,half)
  orbit('brass',gold,x,y,z,.712,.712,.712,.41,.6,.54)
  orbit('brass',leaf,x,y,z,.525,.525,.525,.26,1.19,-.55)
  orbit('brass',gold,x,y,z,.327,.327,.327,.7,-.74,.2)
  for(const s of sides){
    b.tower('brass',gold,x+s*.401,y,z,.064,.109,.064,half)
    b.ball('brass',gold,x+s*.163,y+s*.461,z,.078,.078,.078)
    b.ball('polished',s>0?peacock:ivory,x+s*.314,y+s*.118,z-s*.101,.091,.091,.091)
  }
  if(!b.near)return
  for(let i=0;i<48;i++){
    const a=i*PI/24
    b.block('brass',i%3?gold:leaf,x+.423*sin(a),y+.423*cos(a),z+.009,.011,i%3?.023:.052,.008,-a)
  }
}

function writingDesk(b){
  armillary(b,-1.59,-.688)
  if(!b.near)return
  // The old vellum ruler, its brass stops and pockmarks from the pen.
  b.block('wood',ebony,0,1.003,1.188,4.36,.014,.133)
  b.block('brass',gold,0,1.011,1.237,4.357,.005,.013)
  for(let i=-48;i<=48;i++)
    b.block('brass',leaf,i*.044,1.013,1.166,.011,.005,i%4?.037:.079)
  for(let i=0;i<13;i++){
    const a=i*2.43,r=.007+i*.014
    b.puddle('iron',ink,.773+r*cos(a),1.002,-.616+r*sin(a),i?.024:.082,i?.022:.066,1,0,-half)
  }
  for(const s of sides){
    b.block('brass',bronze,s*2.267,.74,1.275,.042,.337,.068)
    for(let j=0;j<3;j++){
      const y=.21+j*.226
      b.block('brass',gold,s*1.45,y,1.443,.092,.092,.022,PI/4)
      b.ring('brass',bronze,s*1.45,y-.036,1.465,.113,.11,.2)
    }
  }
}

// The extinguished lamp on the desk is 997/8. Its small wick should
// stay dark. Let another frame or a moved item use the normal renderer.
function oilLamp(b){
  b.shade(0,0,0,.845,.534)
  b.cylinder('brass',bronze,0,.031,0,.303,.058,.303)
  b.ball('brass',gold,0,.119,0,.407,.191,.387)
  b.cylinder('brass',bronze,0,.201,0,.276,.027,.276)
  b.ball('brass',gold,0,.219,0,.241,.079,.241)
  b.cylinder('brass',bronze,0,.268,0,.047,.031,.047)
  b.ring('brass',bronze,.24,.174,0,.193,.199,.143,.56)
  b.cone('brass',gold,-.248,.168,0,.158,.387,.146,1.18)
  b.cylinder('brass',bronze,-.406,.246,0,.061,.033,.061)
  b.cylinder('iron',iron,-.412,.272,0,.022,.028,.022,.36)
  if(b.near)for(let i=0;i<18;i++){
    const a=i*PI/9
    b.rock('brass',bronze,.207*cos(a),.122,.196*sin(a),.018,.031,.018,PI/4)
  }
}

// A small counterpoise balance mounted along the short end of the
// alchemist's work surface. Nothing crosses the original flask tiles.
function balance(b){
  const x=1.086,z=-.303,y=1.624
  b.shade(x,.993,z,1.396,.71)
  b.beam('wood',ebony,x,1.034,z,1.201,.064,.561)
  b.beam('brass',gold,x,1.072,z,1.1,.017,.459)
  b.cylinder('brass',bronze,x,1.128,z,.219,.116,.219)
  b.cylinder('brass',gold,x,1.404,z,.04,.533,.04)
  b.cylinder('brass',bronze,x,y,z,.039,.93,.039,half)
  b.ring('brass',gold,x,y+.012,z+.013,.216,.216,.101)
  b.tower('brass',gold,x,y,z+.046,.092,.047,.092,0,half)
  const bowl=b.primitive(pan??=new LatheGeometry([[0,0],[.076,.008],[.134,.046],
    [.157,.079],[.148,.08],[.127,.051],[.075,.017],[0,.009]].map(p=>new Vector2(...p)),24))
  for(const s of sides){
    const centre=x+s*.39
    bowl('brass',gold,centre,1.256,z,1,1,1)
    if(!b.near)continue
    b.ball('brass',leaf,centre,y,z,.064,.064,.064)
    b.block('brass',gold,x+s*.163,y+.044,z,.319,.015,.019,-.247*s)
    for(let i=0;i<3;i++){
      const a=i*2*PI/3
      b.cylinder('brass',silver,centre+.072*cos(a),1.476,z-.072*sin(a),.006,.325,.006,.469,0,a)
    }
  }
}

// The turned-down spread drops a whole lift. A folded linen quilt
// bridges the gap between the pillow and the low sheet, under the
// sleeper's shoulders and down to his boots. Both halves use one
// continuous surface so there is no silhouette when the room is empty.
function quilt(){
  const pos=[],uv=[],ix=[],colors=[],cols=56,rows=36
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const t=j/rows,u=i/cols,x=u*2-1
    const edge=Math.max(0,(Math.abs(x)-.9)/.1)
    const hem=Math.max(0,1-t*12,(t-.946)/.054)
    const fold=.011*cos(21*x+4*t)+.008*sin(41*x+3*sin(11*t))
    const crease=.013*cos(11*x+7*t)+.008*sin(7*t+x*36)
    const h=.659-.044*t+.009*sin(13*t)-.261*Math.max(hem,edge)**1.64+fold+crease
    pos.push(x*(1.338+.013*sin(19*t)),h,-1.477+t*1.989+.024*sin(11*x))
    uv.push(3*u,t*2)
    if(j===30||j===33)colors.push(.66,.32,.089)
    else if(j===31||j===32)colors.push(.013,.074,.082)
    else colors.push(.825,.669,.421)
    if(i<cols&&j<rows){
      const a=j*(cols+1)+i,c=a+cols+1
      ix.push(a,c,a+1,a+1,c,c+1)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.userData.bakedPaint=g.userData.paintedUV=true
  g.setIndex(ix);g.computeVertexNormals()
  return g
}

// The head of the bed is on the north side. Suspend the tester from
// the wall and the carved head posts, keeping the foot open to players.
function tester(b,open){
  b.origin(2253,0,1910)
  if(open)b.primitive(underquilt??=quilt())('linen',ivory,0,0,0,1,1)
  for(const s of sides){
    const x=s*1.381
    b.box('wood',walnut,x,1.849,-2.382,.177,.991,.184)
    b.block('wood',walnut,x,2.309,-.19,.153,.138,4.485)
    b.block('linen',peacock,x,2.165,-.185,.145,.185,4.48)
    b.block('brass',gold,x,2.061,-.185,.148,.023,4.481)
    b.cylinder('brass',bronze,x,2.448,1.836,.046,.181,.046)
    b.cylinder('brass',gold,x,2.393,1.836,.155,.041,.155)
    for(const y of [1.45,1.55,1.991,2.26])
      b.tower('brass',gold,x,y,-2.382,.222,.038,.222)
    for(let i=0;i<6;i++){
      const z=-2.302+i*.128
      b.block('linen',i%2?peacock:0x204946,x+.036*cos(i*2.16),1.492,z,
        .067,1.486,.199,0,0,i%2?.57:-.57)
    }
    b.block('linen',bronze,x,1.283,-1.974,.193,.066,.84)
    b.block('brass',leaf,x,1.29,-1.974,.196,.019,.844)
    if(b.near)for(let i=-6;i<=6;i++){
      b.block('brass',gold,x,2.168,i*.335-.167,.151,.073,.073,0,PI/4)
      b.ball('brass',gold,x,2.028,i*.335-.167,.052,.078,.052)
    }
  }
  for(const z of [-2.38,1.988]){
    b.block('wood',walnut,0,2.306,z,2.901,.137,.133)
    b.block('linen',peacock,0,2.165,z,2.896,.182,.137)
    b.block('brass',gold,0,2.061,z,2.895,.023,.14)
    if(b.near)for(let i=-4;i<=4;i++)
      b.block('brass',gold,i*.329,2.168,z,.077,.077,.142,PI/4)
  }
  b.block('linen',0x204644,0,2.344,-.18,2.758,.025,4.31)
  b.block('boards',walnut,0,1.735,-2.408,2.61,.743,.118)
  b.block('wood',oak,0,1.717,-2.338,2.514,.522,.054)
  b.block('linen',ink,0,1.716,-2.301,2.412,.432,.031)
  for(let i=-3;i<=3;i++){
    const x=i*.324
    b.ring('brass',gold,x,1.716,-2.284,.239,.239,.08)
    b.block('brass',leaf,x,1.716,-2.266,.105,.105,.023,PI/4)
  }
}

// The illuminated brass compass at the corners repeats the sage's sea
// chart. The boards at the centre and original Usecode marks stay bare.
function compass(b,west,north){
  const u=west?-.413:.413,v=north?-.413:.413
  circle(b,u,.0081,v,.774,bronze,true)
  circle(b,u,.0082,v,.892,gold)
  circle(b,u,.0083,v,.947,bronze)
  circle(b,u,.0082,v,.333,gold,true)
  for(let j=0;j<16;j++){
    const a=PI*j/8
    b.triangle('brass',j%2?bronze:gold,u,.0086,v,.141,j%4?j%2?.426:.67:.922,1,a,-half)
  }
  if(b.near)for(let j=0;j<48;j++){
    const a=j*PI/24
    b.block('brass',j%4?bronze:gold,u+.839*sin(a),.0087,v+.839*cos(a),
      .013,.001,j%4?.061:.104,0,0,a)
  }
}

// A long inlaid meridian and radial graduations across the crystal's
// companion table. No added obstacles between the player and the ball.
function meridian(b){
  b.block('linen',0x28474a,0,1.002,.037,4.5,.009,4.473)
  b.block('wood',walnut,0,.871,0,4.929,.21,4.925)
  for(const s of sides){
    b.block('brass',gold,s*2.214,1.009,.037,.023,.004,4.399)
    b.block('brass',gold,0,1.009,.037+s*2.178,4.442,.004,.024)
    b.block('brass',bronze,s*2.461,.849,0,.012,.022,4.9)
  }
  for(const r of [.416,1.276,1.607,1.891,2.039])
    circle(b,0,1.01,0,r,r<1?leaf:gold,r<1)
  for(let j=0;j<16;j++){
    const a=j*PI/8
    b.block('brass',bronze,.987*sin(a),1.008,.987*cos(a),.013,.003,1.873,0,0,a)
    b.block('brass',gold,1.768*sin(a),1.011,1.768*cos(a),.137,.003,.14,0,0,a+PI/4)
    b.triangle('brass',j%2?bronze:gold,0,1.013,0,.148,j%2?.739:1.213,1,a,-half)
  }
  if(b.near)for(let j=0;j<120;j++){
    const a=j*PI/60
    b.block('brass',gold,1.962*sin(a),1.012,1.962*cos(a),.014,.003,j%5?.057:.129,0,0,a)
  }
}

// Keep the centre and outer radius of shape 729. The recording belongs
// to Usecode, so there is no image of that scene in the glass itself.
let globe,haze,foot,claw,bead
function crystalBall(b,lights){
  if(!globe){
    globe=new SphereGeometry(.284,48,32)
    haze=new SphereGeometry(.266,80,52)
    const p=haze.attributes.position,paint=[]
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const vein=sin(23*z+5*x)+cos(19*x-17*y)+.37*cos(47*x+37*z)
      const mist=(.5+.5*cos(34*y+vein+.52*sin(65*z+x)))**3
      const glow=Math.exp(-((y+.024*vein)**2)*56)
      const blue=.17*glow+.73*mist
      const ribbon=.077*glow*Math.exp(-((63*y+1.37*vein+sin(x*31))**2))
      paint.push(.004+.031*blue+ribbon,.009+.091*blue+ribbon,.048+.322*blue+ribbon)
    }
    haze.userData.bakedPaint=true
    haze.setAttribute('color',new Float32BufferAttribute(paint,3))
    foot=new LatheGeometry([[0,.009],[.239,.009],[.273,.021],[.281,.041],
      [.269,.052],[.254,.057],[.248,.088],[.219,.099],[.203,.134],
      [.224,.143],[.223,.154],[0,.158]].map(p=>new Vector2(...p)),40)
    bead=new LatheGeometry([[.896,-.5],[.985,-.5],[1,0],[.985,.5],[.896,.5]]
      .map(p=>new Vector2(...p)),40)
    claw=new LatheGeometry([[.136,.063],[.249,.102],[.285,.148],[.297,.213],
      [.303,.227],[.288,.263],[.289,.312],[.278,.342],[.258,.301],[.246,.221],
      [.218,.153],[.136,.124],[.136,.063]].map(p=>new Vector2(...p)),9,-.116,.232)
  }
  b.shade(0,0,0,.91,.91)
  b.primitive(foot)('wood',ebony,0,0,0,1,1)
  for(const [h,r] of [[.039,.286],[.085,.256],[.147,.23]])
    b.primitive(bead)('brass',gold,0,h,0,r,.013,r)
  b.primitive(haze)('flame',0xffffff,0,.392,0,1,1)
  b.primitive(globe)('caseGlass',0xbedcff,0,.392,0,1,1)
  for(let i=0;i<3;i++){
    const a=2*PI*i/3,x=sin(a),z=cos(a)
    b.primitive(claw)('brass',gold,0,0,0,1,1,1,0,0,a)
    b.ball('brass',bronze,x*.268,.204,z*.268,.064,.213,.071,0,.29,a)
    b.ball('brass',leaf,x*.289,.287,z*.289,.083,.108,.079)
    b.ball('polished',peacock,x*.313,.29,z*.313,.048,.069,.047)
    if(!b.near)continue
    for(const s of sides){
      b.ring('brass',bronze,x*.282+s*z*.048,.22,z*.282-s*x*.048,.113,.098,.14,0,0,a)
      b.foliage('brass',gold,x*.262+s*z*.042,.154,z*.262-s*x*.042,.046,.113,.042,-s*.31,-.29,a)
    }
  }
  if(b.near)for(let i=0;i<36;i++){
    const a=i*PI/18
    b.block('brass',i%3?bronze:leaf,.256*sin(a),.067,.256*cos(a),.019,.019,.007,PI/4,0,a)
  }
  lights.push([...b.point(0,.475,0),.84])
}

// Supplied frame 338/9 is red wax, a grey foot and a blue flame.
// It is distinct from the ordinary brass beeswax candlesticks.
function vigil(b,o,lights){
  const a=o.x*.62+o.y
  b.shade(0,0,0,.88,.88)
  b.candlestick('forged',0x3e3636,0,0,0,1.11,.664,1.11)
  b.cylinder('linen',0x840c13,0,.544,0,.182,.361,.182)
  b.cylinder('iron',0x37171b,0,.724,0,.153,.017,.153)
  b.cylinder('iron',iron,0,.75,0,.013,.056,.013)
  if(b.near){
    for(const [h,r] of [[.043,.356],[.131,.129],[.253,.111],[.354,.358]])
      b.ring('forged',0x837169,0,h,0,r,r,.083,0,half)
    for(let i=0;i<13;i++){
      const t=i*2.4+a,h=.048+.16*cos(a+i*2.91)**4
      b.ball('polished',i%2?0x9e1521:0x64101c,.092*cos(t),.73-h*.5,.092*sin(t),.029,h,.032)
      b.puddle('polished',0x651219,.241*cos(t),.011,.259*sin(t),h*.224,h*.266,1,0,-half)
    }
    b.puddle('polished',0x510b1a,.16*cos(a),.01,.16*sin(a),.336,.188,1,0,-half,a)
  }
  b.fire('flame',0x2355f6,0,.753,0,1.212,1.054+.072*sin(a),1.053,0,0,a)
  b.fire('flame',0x99e0ff,0,.736,0,.942,.919,.972,0,0,a)
  b.ball('flame',0xdfeaff,0,.788,0,.083,.076,.085)
  // Reuse the scene's cool fill for the light cast across the boards.
  lights.push([...b.point(o.x===2228?.22:-.22,.87,o.y===1908?.18:-.18),5.1])
}

// Only the released marks get torn flecks of Alagner's blue-green
// and russet cloth. Keep the edges of the original decals visible.
function remnants(b,o){
  b.origin(o.x,0,o.y)
  const a=2.173*o.x+.51*o.y
  shred??=new ShapeGeometry(new Shape([[-.19,-.5],[.18,-.48],[.37,-.17],[.24,.18],
    [.37,.43],[.05,.26],[.09,.5],[-.18,.29],[-.28,.42],[-.29,.117],[-.43,-.18]]
    .map(p=>new Vector2(...p))))
  const torn=b.primitive(shred)
  for(let i=0;i<6;i++){
    const t=a+i*2.4,r=.244+i*.039
    const x=r*cos(t),z=r*sin(t)
    if(i<3){
      torn('linen',i?0x663128:0x183334,x,.012,z,.096,.172+.061*sin(a+i),1,0,-half,t)
      if(!i)for(const k of sides)
        b.block('brass',bronze,x+.028*sin(t)+k*.009*cos(t),.013,z+.028*cos(t)-k*.009*sin(t),.007,.001,.063,0,0,t)
    }
    b.puddle('polished',i%2?0x350710:0x48070a,x+.048,.011,z,.052,.116,1,0,-half,t)
  }
}

// The right drawer normally sits flush below the writing surface.
function drawer(b,open){
  const z=open?.245:.012
  b.block('wood',walnut,.591,.73,.679+z*.5,1.051,.213,.356+z)
  b.block('wood',ebony,.591,.73,.859+z,.993,.197,.064)
  b.block('wood',oak,.591,.73,.896+z,.922,.141,.027)
  b.block('brass',gold,.591,.741,.913+z,.088,.088,.012,PI/4)
  b.ring('brass',gold,.591,.697,.953+z,.089,.097,.061)
  if(!open)return
  b.block('linen',ivory,.611,.843,.968,.749,.008,.263,0,0,.066)
  b.block('linen',0xc69964,.788,.851,.993,.527,.008,.222,0,0,-.26)
  for(let j=0;j<6;j++)
    b.block('iron',walnut,.804-.006*j,.857,.927+j*.019,.289+.066*sin(j),.002,.006,0,0,-.26)
  // The ink has seeped into the mat on the side facing the hall.
  for(let i=0;i<12;i++){
    const a=i*1.697,r=i*.038
    b.puddle('iron',0x1f1622,-.744+r*cos(a),1.009,.426+.58*r*sin(a),
      i?.081:.503,i?.043:.326,1,0,-half,a)
  }
}

// Empty bays at the east end of the oak press hold rolls in cubbies.
// Both ranks of original removable books occupy the western bays.
function folios(b){
  const x=1.036
  for(const y of [.685,1.691]){
    b.box('wood',ebony,x,y,-.012,2.58,.341,.65)
    for(const s of sides){
      b.block('wood',oak,x,y+s*.176,.02,2.618,.062,.692)
      b.block('brass',bronze,x,y+s*.176,.37,2.623,.019,.029)
    }
    for(let i=0;i<8;i++){
      const u=x+(i-3.5)*.318
      b.block('wood',oak,u+.16,y,.321,.038,.296,.066)
      if((i===5||i===2)&&y>1)continue
      const z=.403+.026*sin(i*5+y),d=.184+.041*sin(3*i+y)
      b.cylinder('linen',i%2?ivory:0xc89259,u,y-.14+d*.5,z-.093,d,.186,d,0,half)
      b.cylinder('wood',walnut,u,y-.14+d*.5,z+.004,d*.37,.011,d*.37,0,half)
      if(!b.near)continue
      b.ring('brass',bronze,u,y-.14+d*.5,z+.009,d*.761,d*.761,.08)
      b.block('linen',i%2?peacock:leather,u,y-d*.27,z+.016,.039,.131,.008)
    }
  }
}

export function alagnerHome(b,o,lights,objects){
  const {shape,x,y,z,frame}=o
  // The recording uses a second set of furniture. Repeat the fixed
  // instruments and floor inlay there, never the aftermath.
  if(x>=2681&&x<=2700&&y>=2408&&y<=2429&&z===0){
    if(shape===189&&(x===2692||x===2700)&&(y===2421||y===2429))compass(b,x===2692,y===2421)
    if(shape===964&&frame===0&&x===2681&&y===2427)meridian(b)
    if(shape===1018&&x===2695&&y===2408){
      balance(b)
      drawer(b,false)
    }
    return false
  }
  if(x<2210||x>2255||y<1888||y>1919)return false
  if(shape===997&&frame===8&&x===2247&&y===1905&&z===2){
    oilLamp(b)
    return true
  }
  if(shape===729&&frame===0&&x===2217&&y===1910&&z===2){
    crystalBall(b,lights)
    return true
  }
  if(shape===919&&x===2238&&y===1889&&z===1)folios(b)
  if(workshopMark(o)&&b.near)remnants(b,o)
  if(z!==0)return false
  if(shape===338&&frame===9&&(x===2228||x===2234)&&(y===1908||y===1913)){
    vigil(b,o,lights)
    return true
  }
  if(shape===348&&x===2255&&y===1909){
    const bed=objects.filter(p=>p.shape===1011&&p.x===2254&&p.y===1912)
    if(bed.some(p=>p.z===0)){
      tester(b,bed.some(p=>p.z===1&&p.frame===12))
      b.origin(x,0,y-1.5,-half)
    }
  }
  // The fittings belong to the study at the north window. Preserve
  // the plain desk's one-unit top when it is shown in isolation.
  if(shape===407&&x===2249&&y===1907&&objects.some(p=>p.shape===438&&p.x===2249&&p.y===1904&&p.z===2))
    writingDesk(b)
  if(shape===1018&&x===2234&&y===1894){
    balance(b)
    drawer(b,objects.some(workshopVictim))
  }
  if(shape===964&&frame===0&&x===2218&&y===1915)meridian(b)
  if(shape===189&&(x===2228||x===2236)&&(y===1908||y===1916))compass(b,x===2228,y===1908)
  return false
}
