// The Dark Tower is built from four corner keeps and a two-storey hall.
// Keep each addition on the streamed wall, floor or furnishing it belongs
// to. In particular neither stair void is inferred from the roof above it.
import * as T from './lib/three.module.min.js'

const {PI,sin,cos,abs,hypot,atan2}=Math
const sides=[-1,1],half=PI/2
const slate=0x606479,basalt=0x42475a,ash=0x9a96a2,granite=0x787587
const bronze=0x917046,brass=0xdbb577,patina=0x4a7270,iron=0x252333
const plum=0x5b193b,cedar=0x4a2328,night=0x141635,ice=0x387add
const stoneWall=new Set([151,253,273,308,344,348,362,365,425,869,871,879,899,909,910])
const parapets=new Set([852,878,896,901,903])

// Draw a pointed moulding over the spring line. Rotate the rectangular
// fillets in their own plane so arch depth doesn't vary with the slope.
function arch(b,finish,color,x,y,z,r,h,width,depth,steps=6){
  for(const side of sides){
    let px=side*r,py=0
    for(let i=1;i<=steps;i++){
      const t=i/steps,q=1-cos(t*1.24)
      const nx=side*r*(1-q/.6752037),ny=h*sin(t*1.24)/.945784
      b.block(finish,color,x+(px+nx)*.5,y+(py+ny)*.5,z,
        hypot(nx-px,ny-py)+width*.23,width,depth,atan2(ny-py,nx-px))
      px=nx
      py=ny
    }
  }
}

// Narrow lancets are recessed into an octagonal lantern. Only the upper
// stages flare outward: the walkable roof below stays completely open.
function pinnacle(b,x,base,z,r,rise,lit){
  const y=base+rise*.36
  const mould=(level,width,height,finish,color)=>
    b.tower(finish,color,x,level,z,width*r,height,width*r,0,0,PI/8)
  mould(base+rise*.18,1.87,rise*.36,'masonry',granite)
  mould(base,2.17,.26*r,'stone',ash)
  mould(base+.21*r,1.99,.13*r,'forged',bronze)
  mould(y-.16*r,2.13,.29*r,'stone',ash)
  mould(y+.067*r,2.3,.18*r,'forged',patina)
  for(let j=0;j<8;j++){
    const a=j*PI/4,dx=sin(a)*r,dz=cos(a)*r
    const h=rise*.201
    const panel=(finish,color,offset,w,height,y=0)=>
      b.block(finish,color,x+dx*offset,base+rise*.18+y,z+dz*offset,w*r,height,.054*r,0,0,a)
    panel('forged',iron,.87,.46,h*1.18)
    panel(lit?'flame':'polished',lit?0x1a4367:night,.91,.28,h*.86)
    b.triangle(lit?'flame':'polished',lit?0x2c6180:night,x+dx*.929,base+rise*.18+h*.428,
      z+dz*.929,.28*r,.16*h,1,0,0,a)
    panel('forged',bronze,.95,.043,h*.95)
    for(const t of [-.279,.17])panel('forged',iron,.95,.306,.052*r,t*h)
    panel('stone',ash,.95,.588,.083*r,-h*.566)
    // Pilasters at the corners carry short flanking needles.
    const xx=x+sin(a+PI/8)*r,zz=z+cos(a+PI/8)*r
    b.block('stone',slate,xx,base+.182*rise,zz,.206*r,.36*rise,.19*r,0,0,a+PI/8)
    if(j%2===0){
      b.spire('forged',patina,xx,y+.104*rise,zz,.44*r,.234*rise,.44*r)
      b.foliage('brass',brass,xx,y+.224*rise,zz,.128*r,.31*r,.128*r)
    }
  }
  b.spire('shake',slate,x,y+.267*rise,z,2.54*r,.536*rise,2.54*r)
  // Standing seams across the slate roof.
  const length=hypot(r*1.28,rise*.538),angle=atan2(r*1.28,rise*.538)
  for(let j=0;j<8;j++){
    const a=j*PI/4
    b.block('forged',patina,x+sin(a)*r*.64,y+.268*rise,z+cos(a)*r*.64,
      .043*r,length,.068*r,0,-angle,a)
  }
  mould(y+.478*rise,.33,.139*r,'brass',bronze)
  b.foliage('brass',brass,x,y+.541*rise,z,.184*r,.39*r,.184*r)
  b.spire('forged',iron,x,y+.586*rise,z,.113*r,.154*rise,.113*r)
}

function belfry(b){
  // Corbels tie the crown into the upper gate wall. The shield, its
  // stepped surrounds and both flanking turrets share the same spring.
  b.block('stone',slate,0,2,0,7.67,4,.954)
  b.block('masonry',basalt,0,.911,.022,8.48,.757,1.108)
  b.block('plaster',ash,0,1.291,.051,8.526,.106,1.17)
  b.block('stone',granite,0,3.928,0,8.18,.285,1.42)
  for(const s of sides){
    const x=s*3.64
    b.tower('masonry',slate,x,1.64,.182,1.78,3.28,1.34)
    b.tower('stone',ash,x,2.87,.126,1.91,.29,1.66)
    pinnacle(b,x,3.18,0,.84,6.75,false)
    b.block('masonry',slate,s*2.6,3.27,.47,2.84,.534,1.13,s*.78)
    b.block('stone',slate,s*4.99,1.242,0,3.758,.656,1.04,-s*.622)
    b.block('stone',granite,s*1.673,3.314,.991,.36,1.73,1.49,-s*.517)
  }
  arch(b,'stone',ash,0,1.34,.658,2.61,2.47,.325,.64)
  arch(b,'forged',patina,0,1.34,1.004,2.46,2.37,.092,.12)
  b.tower('masonry',granite,0,4.31,0,4.71,1.15,4.71)
  b.tower('forged',patina,0,4.04,0,5.05,.188,5.05)
  pinnacle(b,0,4.92,0,2.38,14.36,true)
  b.ring('brass',bronze,0,2.491,.685,1.94,1.94,.68)
  b.foliage('flame',ice,0,2.491,.685,.55,1.41,.51)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    b.foliage('brass',brass,sin(a)*1.071,2.491+cos(a)*1.071,.786,.131,.388,.142,-a)
  }
}

function corner(b,px,pz){
  b.origin(px,6,pz)
  const outer=px===144||px===191
  const tx=px===144||px===176?1:-1,tz=pz===1407?-1:1
  // Wrap the courses around both legs of the existing L-shaped corner
  // rather than standing a wide turret on the very last merlon.
  for(const [y,h,span,width,color] of [[-3.03,5.972,2.356,1.104,slate],
    [-.09,.34,2.843,1.229,ash],[1.169,2.426,2.48,1.184,granite],[2.269,.244,2.681,1.246,ash]]){
    const reach=span/2-width/2
    b.block('masonry',color,tx*reach,y,0,span,h,width)
    b.block('masonry',color,0,y,tz*span/2,width,h,span-width)
  }
  b.tower('stone',slate,0,-1.677,0,1.274,8.632,1.274)
  for(const [y,rise,w] of [[-2.935,.28,1.599],[.139,.419,1.687],
    [1.184,1.707,2.034],[2.13,.396,2.426],[2.377,.143,2.68],[2.571,.262,2.934]]){
    b.tower('masonry',y>2?granite:slate,-.164*tx,y,-.164*tz,w,rise,w)
  }
  pinnacle(b,0,2.746,0,outer?1.552:1.325,outer?9.45:6.666,true)
}

function parapet(b,o){
  const span=Math.max(o.w,o.d)
  b.block('masonry',granite,0,.24,0,span,.48,.91)
  b.block('stone',ash,0,.52,0,span,.105,1.06)
  const count=Math.ceil(span/2)
  for(let i=0;i<count;i++){
    const x=(i+.5)*span/count-span/2
    b.block('stone',slate,x,.919,0,.915,.747,.93)
    b.block('plaster',ash,x,1.305,0,1.02,.107,1.01)
    b.block('stone',granite,x,-.134,0,.62,.35,1.18)
  }
  const {x,y}=o
  if(x===170&&y===1403&&o.shape===896){
    b.origin(167.5,6,1403)
    belfry(b)
  }
  // Some corners are the far end of a 6-tile crenellation. Test the
  // footprint so popping the adjoining module into view never doubles it.
  for(const px of [144,159,176,191])for(const pz of [1360,1407]){
    if(px>x||px<=x-o.w||pz>y||pz<=y-o.d)continue
    if(pz===1360&&(px===159||px===176))continue
    corner(b,px,pz)
  }
}

function masonry(b,o){
  const span=Math.max(o.w,o.d),h=o.h*.5
  const tint=o.z?slate:granite
  b.block('stone',tint,0,h/2,0,span,h,.942)
  b.block('masonry',basalt,0,.159,0,span,.318,1.004)
  b.block('plaster',ash,0,.364,0,span,.096,1.034)
  b.block('masonry',basalt,0,h-.17,0,span,.34,1.047)
  b.block('plaster',granite,0,h-.331,0,span,.101,1.073)
  if(h>2)b.shade(0,0,0,span+1,1.78)
  if(span===1&&h>2){
    b.block('masonry',slate,0,h*.5,0,1.072,h,1.069)
    for(const t of [.32,h-.29])b.block('stone',ash,0,t,0,1.18,.157,1.185)
  }
  if(o.z||span<3||!b.near||o.y===1360&&o.x>=167&&o.x<=175)return
  // Shallow blind arches. The mouldings hug the wall tile and leave the
  // paths and hangings at floor level unchanged.
  for(const s of sides){
    const r=span*.5-.132
    arch(b,'plaster',ash,0,1.44,s*.502,r,.79,.097,.101,5)
    for(const side of sides){
      const x=side*r
      b.block('stone',slate,x,.763,s*.475,.174,1.455,.145)
      b.block('plaster',ash,x,1.411,s*.486,.246,.117,.191)
    }
  }
}

function gate(b,lights){
  b.origin(167.5,0,1403)
  arch(b,'stone',granite,0,2.65,.47,3.44,1.37,.417,.7)
  arch(b,'plaster',ash,0,2.65,.86,3.47,1.38,.127,.107)
  arch(b,'forged',bronze,0,2.61,.87,3.28,1.23,.056,.109)
  for(const s of sides){
    const x=s*3.83
    b.block('stone',slate,x,2.96,.45,.84,5.92,.877)
    b.block('masonry',granite,x,.286,.45,1.022,.572,1.093)
    for(const y of [.72,2.62,2.87,5.52])
      b.block('stone',ash,x,y,.45,1.06,.151,1.031)
    b.tower('forged',bronze,x,2.14,1,.34,.28,.34)
    b.foliage('flame',ice,x,2.49,1,.272,.681,.271)
    lights.push(b.point(x,2.47,1.194).concat(2.4))
  }
  b.foliage('brass',brass,0,4,.96,.48,.78,.172)
  b.foliage('polished',patina,0,4,1.07,.32,.55,.137)
}

// A shallow four-part vault, built once for all 4x4 tiles. The shell
// rises inside the half-tile deck, never changing its walking surface.
let shell
function vault(){
  const positions=[],uv=[],index=[],n=8
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=i/n*2-1,z=j/n*2-1,h=.374*(1-Math.max(x*x,z*z))
    positions.push(x*2,h,z*2)
    uv.push(x*2,z*2)
    if(i&&j){
      const c=j*(n+1)+i,a=c-n-2
      index.push(a,a+1,c,c,c-1,a)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
function ceiling(b,o){
  const rug=o.shape===186
  b.block('masonry',granite,0,.456,0,4,rug?.088:.076,4)
  if(rug)b.panel('tapestry',0xffffff,0,.529,0,4,4,1,0,-half)
  b.primitive(shell??=vault())('masonry',basalt,0,0,0,1,1,1)
  for(const s of sides){
    b.block('masonry',slate,0,.219,1.972*s,4,.449,.058)
    b.block('masonry',slate,1.972*s,.219,0,.058,.449,3.946)
  }
  if(!b.near)return
  // Ribs run to a bronze boss, picked out by blue reflected light.
  for(const s of sides)for(const t of sides){
    for(let j=0;j<3;j++){
      const a=j/3,u=(j+1)/3
      const y=.374*(1-a*a),h=.374*(1-u*u)
      const run=2*Math.SQRT2/3
      b.block('plaster',granite,s*(a+u),(y+h)/2-.022,t*(a+u),
        .111,.089,hypot(run,h-y)+.012,0,atan2(y-h,run),atan2(s,t))
    }
  }
  b.tower('forged',bronze,0,.285,0,.41,.107,.41)
  b.foliage('brass',brass,0,.245,0,.209,.153,.209)
}

function stair(b,o){
  const h=o.h*.5,s=o.x===167?-1:1
  b.block('masonry',slate,0,h*.5,0,3,h,.995)
  b.block('plaster',ash,0,h-.062,0,3,.124,1.04)
  // Follow the existing two halves of each riser without obscuring the
  // tread edge. The velvet runner climbs the middle of the stairs.
  b.block('linen',plum,-s*.731,h+.004,0,1.538,.011,1.02)
  b.block('linen',plum,-s*.731,h-.247,.522,1.538,.508,.014)
  for(const x of [.05,.141]){
    b.block('linen',brass,s*x,h+.011,0,.037,.005,1.02)
    b.block('linen',brass,s*x,h-.248,.53,.037,.504,.012)
  }
  b.block('brass',bronze,-s*.66,h+.014,.489,1.68,.021,.037)
  b.block('linen',bronze,-s*.731,h-.068,.532,1.538,.028,.012)
  if(b.near)for(let i=0;i<4;i++){
    const x=-s*(.171+.366*i)
    b.block('linen',0x952f41,x,h-.283,.538,.2,.2,.008,PI/4)
    b.block('linen',bronze,x,h-.283,.545,.082,.082,.008,PI/4)
    b.block('linen',brass,x,h+.014,.022,.134,.006,.134,0,0,PI/4)
  }
}

function throne(b,x,lights){
  // Build onto the rear of the two original 292 seats. Their cushions
  // and neighbouring 897 chairs are still drawn by the furniture path.
  const right=x===170
  const wood=right?cedar:iron
  b.block('wood',wood,0,1.42,-.452,.984,1.495,.121)
  b.triangle('wood',wood,0,2.148,-.382,.976,.26)
  b.triangle('wood',wood,0,2.148,-.51,.976,.26,1,0,0,PI)
  b.block('linen',right?plum:night,0,1.469,-.377,.828,1.36,.047)
  for(const s of sides){
    const post=s*.449
    b.tower('wood',wood,post,1.626,-.382,.126,1.32,.126)
    for(const y of [1.24,1.88,2.169])b.tower('brass',bronze,post,y,-.382,.166,.074,.166)
    b.spire('forged',patina,post,2.313,-.382,.153,.286,.153)
    b.block('brass',bronze,s*.366,1.406,-.334,.021,.97,.023)
    if(b.near)for(let i=0;i<6;i++)
      b.foliage('brass',brass,s*.326,1.2+i*.124,-.339,.044,.069,.026)
  }
  arch(b,'brass',brass,0,1.907,-.332,.369,.412,.041,.041)
  arch(b,'wood',wood,0,1.924,-.376,.457,.452,.113,.115)
  b.ring('brass',bronze,0,1.974,-.31,.346,.346,.127)
  b.foliage('flame',right?0xbe4569:ice,0,1.97,-.316,.139,.301,.137)
  for(let i=0;i<8;i++){
    const a=i*PI/4
    b.foliage('brass',brass,sin(a)*.219,1.974+cos(a)*.219,-.31,.047,.073,.045,-a)
  }
  lights.push(b.point(0,2.08,.112).concat(1.85))
}

// Hand-gathered silk across the head and the foot of the bed. Both
// faces are visible, including when the camera is inside the canopy.
let silk
function valance(){
  const pos=[],uv=[],ix=[],n=48
  for(let j=0;j<=4;j++)for(let i=0;i<=n;i++){
    const t=i/n,x=t*2-1,v=j/4
    const hem=.242+.178*(1-cos(t*6*PI))*.5
    pos.push(x*1.413,2.357-v*hem,.043*sin(t*32*PI+v*.67)*(.67+v*.33))
    uv.push(t*6,v)
    if(!i||!j)continue
    const d=j*(n+1)+i,a=d-n-2
    ix.push(a,d,a+1,a,d-1,d)
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  mesh.setIndex(ix)
  mesh.computeVertexNormals()
  return mesh
}

function canopy(b,lights){
  // The sleeper occupies the east pillow, and the cage comes down onto
  // that side from above. Only the bedposts sit below the tie beams.
  b.origin(167,0,1384)
  const near=b.near
  for(const s of sides){
    const x=1.368*s,z=2.368*s
    b.block('wood',cedar,x,2.343,0,.141,.139,4.77)
    b.block('wood',cedar,0,2.342,z,2.91,.138,.147)
    b.block('forged',bronze,0,2.347,z+s*.075,2.927,.046,.034)
    for(const t of sides){
      const p=t*2.368
      b.tower('wood',cedar,x,1.335,p,.123,2.084,.123)
      for(const y of [.58,1.97,2.27]){
        b.tower('forged',bronze,x,y,p,.188,.093,.188)
        if(near)b.tower('brass',brass,x,y+.042,p,.201,.027,.201)
      }
      b.block('wood',cedar,x,2.083,p-.241*t,.092,.085,.782,0,-t*.78)
    }
    if(!near)continue
    for(const t of sides)b.primitive(silk??=valance())('linen',plum,0,0,z+.011*t,1,1,1,0,0,t>0?0:PI)
    for(let j=0;j<=18;j++){
      const a=j/18,u=(j+1)/18,hem=t=>2.116-.089*(1-cos(6*PI*t))
      const h=hem(a)
      if(j%3===0){
        b.foliage('brass',brass,(a-.5)*2.798,h-.046,z,.071,.145,.069)
        b.foliage('flame',ice,(a-.5)*2.798,h-.111,z,.03,.055,.029)
      }
      if(j<18)b.block('brass',bronze,(a+u-1)*1.412,(h+hem(u))*.5,z,.191,.036,.115,atan2(hem(u)-h,.157))
    }
    for(let j=0;j<7;j++){
      const px=x-s*(.018+.052*j)
      b.block('linen',j%2?0x6b2943:plum,px,1.496,-2.294+sin(j*2.53)*.066,.088,1.659,.085,0,0,s*.381)
    }
    for(const h of [1.34,1.41])b.block('brass',bronze,x-s*.153,h,-2.197,.393,.043,.075)
  }
  b.block('linen',night,0,2.394,0,2.72,.038,4.72)
  b.block('wood',cedar,0,1.113,-2.354,2.721,.65,.113)
  for(const s of sides)b.block('brass',bronze,0,1.109+s*.249,-2.282,2.718,.039,.064)
  b.ring('brass',brass,0,1.16,-2.262,.514,.519,.172)
  b.foliage('flame',ice,0,1.178,-2.252,.157,.331,.117)
  // A votive on the west post and a reflected blue light over the
  // occupied pillow share the existing fixture pool.
  b.block('forged',bronze,-1.217,1.201,-2.16,.422,.058,.078)
  b.tower('brass',brass,-1.054,1.28,-2.16,.171,.104,.171)
  b.cylinder('linen',0xe7d8b6,-1.054,1.408,-2.16,.093,.23,.093)
  b.fire('flame',0xff9121,-1.054,1.486,-2.16,.695,.89,.771)
  b.panel('aura',0xffffff,-1.054,1.551,-2.123,.714,.714)
  lights.push([167.64,1.449,1383.34,4.4],[166.074,1.72,1382.12])
  b.origin(167,0,1384,-half)
}

// Circular tracery beyond the Well of Souls. The bronze framework
// survives the release. All borrowed light and luminous inlay die with
// the water. The well itself continues through arch-skara as usual.
function sanctuary(b,lights,active){
  b.origin(167,0,1360)
  const metal=active?'flame':'forged',color=active?ice:patina
  const h=1.324
  b.cylinder('forged',iron,0,h,.601,2.084,.13,2.084,0,half)
  for(let i=0;i<3;i++){
    const w=2.246-i*.104
    b.ring('forged',i===1?patina:bronze,0,h,.675,w,w,.516)
  }
  for(const s of sides){
    b.tower('masonry',granite,s*1.469,1.251,.581,.395,2.499,.395)
    for(const y of [.273,2.144,2.302])b.tower('stone',ash,s*1.469,y,.581,.543,.141,.543)
    for(let i=0;i<3;i++)b.block('forged',i===1?bronze:patina,s*1.469+.07*(i-1),1.296,.78,.047,1.674,.058)
    arch(b,'plaster',ash,s*2.63,1.549,.541,.834,.742,.097,.188)
  }
  if(b.near){
    // The broken arcs interlock around a single black stone, like the
    // crossed hoops of the Soul Cage. Keep the thin strips flush.
    for(let i=0;i<8;i++){
      const a=i*PI/4,q=sin(a),p=cos(a)
      b.ring('brass',i%2?bronze:brass,q*.414,h+p*.414,.746,.408,.982,.311,-a)
      b.foliage(metal,color,q*.694,h+p*.694,.787,.096,.234,.06,-a)
      b.foliage('brass',brass,q*.942,h+p*.942,.783,.109,.174,.09,-a)
    }
    for(let i=0;i<48;i++){
      const a=i*PI/24
      b.block(metal,color,.863*sin(a),h+.863*cos(a),.75,.021,.032+i%3*.033,.024,-a)
    }
    b.ring('brass',brass,0,h,.825,.458,.458,.349)
    b.ring(metal,color,0,h,.842,.381,.381,.183)
    b.ball('polished',night,0,h,.805,.266,.266,.219)
    b.foliage(metal,color,0,h,.923,.047,.169,.027)
  }
  b.origin(167,0,1363)
  if(active)lights.push([167,1.579,1363,7.6])
  if(!b.near)return
  // Inlaid floor circles remain low enough for the original well rim,
  // and leave the south approach unobstructed.
  for(let i=0;i<48;i++){
    const a=i*PI/24,x=sin(a),z=cos(a)
    b.block('forged',bronze,2.376*x,.014,2.376*z,.318,.021,.051,0,0,a)
    b.block(metal,color,2.477*x,.019,2.477*z,.041,.017,i%3?.068:.146,0,0,a)
  }
}

export function darkTower(b,o,lights,objects){
  const {shape:s,x,y,z}=o
  if(x<144||x>191||y<1360||y>1407)return false
  if(z===12&&parapets.has(s)){
    parapet(b,o)
    return true
  }
  if((z===0||z===6||s===899)&&stoneWall.has(s)){
    masonry(b,o)
    if(s===899&&x===169&&y===1403&&z===6)gate(b,lights)
    // The tracery is mounted to a wall. Never attach it to the isolated
    // inventory rendering of the well or leave it behind while streaming.
    if(s===253&&x===167&&y===1360&&!z){
      const well=objects.find(p=>p.shape===748&&p.x===169&&p.y===1365&&!p.z)
      if(well)sanctuary(b,lights,well.frame===1)
    }
    return true
  }
  if(z===5&&(s===1014||s===186)&&o.w===4&&o.d===4){
    ceiling(b,o)
    return true
  }
  if(z===5&&(s===1016||s===368||s===369||s===441)){
    const w=Math.max(o.w,o.d)
    b.block('masonry',basalt,0,.244,0,w,.5,1)
    b.block('stone',ash,0,.269,0,w,.122,1.043)
    return true
  }
  if(z)return false
  if(s>=426&&s<=430&&(x===167||x===170)&&y===1374-(s-426)){
    stair(b,o)
    return true
  }
  if(s===292&&o.frame===22&&y===1377&&(x===164||x===170))throne(b,x,lights)
  if(s===1011&&x===168&&y===1386&&o.w===3&&o.d===5)canopy(b,lights)
  return false
}
