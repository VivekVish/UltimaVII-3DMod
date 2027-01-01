// One 4x4 map module is a patch of shingles, not a complete building.
// Keep neighbouring roof materials and storeys separate. Prefer the largest
// contiguous span before filling wings, leaving courtyards and stairs open.
const tiles = new Set([156,908,966])
const boards = new Set([170,171,172,173,174,175,176,891,956])
export const roofs = new Set([...tiles,...boards,161,162,164,165,166,167,169,223,954,962,963])

// Clip only the leafy sprays that dip into a room. The higher branches
// still cast shadows over the shingles. Include the tip and the base of
// the stem, since wind can bend them to opposite sides of a roof edge.
export function roofClearance(objects) {
  const heights=new Map()
  for (const o of objects) if (roofs.has(o.shape)&&o.z>=4) {
    for(let x=o.x-o.w+1;x<=o.x;x++)for(let z=o.y-o.d+1;z<=o.y;z++){
      const tile=z*4096+x
      heights.set(tile,Math.max(heights.get(tile)||0,o.z*.5+.54))
    }
  }
  if(!heights.size)return null
  const hits=(x,y,z)=>y<(heights.get(Math.round(z)*4096+Math.round(x))||0)
  return {
    clips:m=>hits(m[12],m[13],m[14])||
      hits(m[12]+m[4]*.7,m[13]+m[5]*.7,m[14]+m[6]*.7),
    beside(x,y,z) {
      for(const distance of [1,2,3]) for(const s of sides) {
        if(hits(x+s*distance,y,z)||hits(x,y,z+s*distance))return true
      }
      return false
    }
  }
}
const key = (x,y,z) => (z*4096+y)*4096+x
const sides = [-1,1]
const half = Math.PI/2
const slate = [0x647785,0x6d756f,0x586778,0x7b808c]
const clay = [0xba644e,0xb45637,0xa84532,0xb67954]
const shake = [0x9e714b,0x9c8462,0xa0785a,0x977257]
const thatch = [0xc39b69,0xc9a270,0xbaa06d,0xc69359]
const wood = 0x674634, trim = 0xc9b69a, iron = 0x534743

// A collapsed section lies amid debris at ground level. The exposed
// rafters, broken battens and overlapping clay pans share one lift.
export function fallenRoof(b,o) {
  const tile=[0xa44228,0xc3653a,0x91422a,0xa85432,0xbd502b]
  b.shade(0,0,0,5.2,5.2)
  for(const x of [-1.49,0,1.49]){
    const length=x>0?3.42:3.83
    b.box('wood',wood,x,.104,length/2-1.94,.23,.208,length)
    if(b.near)for(const s of sides)
      b.block('wood',0x975c34,x+s*.061,.108,length-1.94,.066,.149,.196,.063,0,.11*s)
  }
  // Ragged edges leave the ends of the battens visible. Each row
  // overlaps the last, with a raised rib down one side of each pan.
  const rows=[[-1,2],[-2,3],[-3,3],[-3,1],[-2,1],[-3,-1]]
  for(let i=0;i<rows.length;i++){
    const z=(i-2.5)*.6,[left,right]=rows[i],a=Math.sin(i*4.1+(o.frame&31))
    const end=i===5?.38:1.78+.12*a
    b.block('boards',i%2?wood:0x805134,end/2-.92,.268,z,end+1.84,.124,.392)
    for(const x of [-1.49,0,1.49])if(x<end&&b.near)
      b.tower('forged',iron,x,.332,z,.065,.017,.065)
    for(let j=left;j<=right;j++){
      const x=.5*j,tint=tile[(i*3+j+3)%tile.length]
      b.block('plaster',tint,x,.374,z,.493,.046,.664,0,-.086)
      b.tower('plaster',tint,x+.212,.421,z,.109,.653,.102,0,half-.086)
    }
  }
  // Loose fragments of the missing corner spill down between the joists.
  for(const [x,y,z,a] of [[1.12,.356,.25,.34],[1.28,.354,.967,-.57],[.393,.365,1.52,.213],
    [.83,.057,1.58,-.647],[1.16,.057,1.664,.397],[1.652,.057,1.752,.816],[-1.224,.349,-1.44,-.461]]){
    b.block('plaster',0x9f442a,x,y,z,.408,.063,.27,.084,.062,a)
    if(b.near)b.rock('plaster',0xda8351,x+.159,y+.043,z+.054,.193,.085,.167,.104,.13,a)
  }
}

export function roofPlans(modules) {
  const remaining = new Map()
  for (const o of modules) remaining.set(key(o.x,o.y,o.z),o)
  const cover = o => !o ? null : o.shape===161||o.shape===162 ? thatch :
    tiles.has(o.shape) ? clay : boards.has(o.shape) ? shake : slate
  const plans = []
  const starts = [...remaining.values()].sort((a,b)=>a.z-b.z || a.y-b.y || a.x-b.x)
  while (remaining.size) {
    let best = null, score = 0
    for (const o of starts) {
      const {x,y,z} = o
      if (!remaining.has(key(x,y,z))) continue
      const finish = cover(o)
      const matches = (i,j) => cover(remaining.get(key(x+4*i,y+4*j,z)))===finish
      let nx = Infinity
      for (let ny=1; matches(0,ny-1); ny++) {
        let width = 1
        while (width<nx && matches(width,ny-1)) width++
        nx = width
        const rank = nx*ny + Math.min(nx,ny)/Math.max(nx,ny)*.5
        if (rank>score) {
          best = {x,y,z,nx,ny,finish}
          score = rank
        }
      }
    }
    const {x,y,z,nx,ny} = best
    for (let i=0;i<nx;i++) for (let j=0;j<ny;j++) remaining.delete(key(x+4*i,y+4*j,z))
    plans.push(best)
  }
  return plans
}

function hip(b,w,d,rise,color,recessed=false,thatched=false) {
  const x=w/2+.34, z=d/2+.34, inset=Math.min(x*.84,z*.87), end=x-inset
  if(!recessed)b.block('wood',wood,0,.085,0,x*2,.17,z*2)
  b.hip(color,2*x,2*z,rise,inset,thatched?'straw':'shake')
  if(thatched){
    for(const side of sides){
      b.block('straw',color,0,.225,side*z,2*x,.312,.34)
      b.block('straw',color,side*x,.225,0,.34,.312,2*z)
    }
  }
  b.box('wood',wood,0,rise+.187,0,2*end+.15,.14,.21)
  const len = Math.hypot(z,inset)
  for (const s of sides) {
    b.box('wood',wood,0,.105,s*z,2*x+.07,.23,.13)
    b.box('wood',wood,s*x,.105,0,.13,.23,2*z)
    for (const t of sides) {
      b.block('wood',wood,s*(x-inset*.5),rise*.5+.18,t*z*.5,
        .105,.1,Math.hypot(len,rise)+.11,0,Math.atan2(rise,len),Math.atan2(s*inset,t*z))
    }
  }
}

// The bakery has separate hearth piers and a broad rooftop stack.
// Preserve the original smoke outlet at the top of each assembly.
export function chimneySection(b,o,w,h,d) {
  if(o.shape===439){
    const rise=(2*h-.24)/6
    b.block('masonry',0x615149,0,h,0,w-.087,2*h,d-.087)
    for(let i=0;i<6;i++){
      const width=w-(i%2?.056:.039)
      b.box('stone',i%2?0x998370:0xb2997c,0,.121+rise*(i+.5),0,width,rise-.008,width)
    }
    b.box('stone',trim,0,.059,0,w,.118,d)
    b.box('masonry',0x867460,0,2*h-.105,0,w+.036,.121,d+.036)
    b.box('stone',trim,0,2*h+.029,0,w+.116,.162,d+.116)
    return
  }
  // Corbel the shoulders inwards from the five-tile opening, then
  // continue into the same paired clay pots as the neighbouring roofs.
  const rise=.234
  for(let i=0;i<6;i++){
    const width=w-.69*i,depth=d-.19*i
    b.box('masonry',i%2?0x997c66:0xb79273,0,(i+.5)*rise,0,width,rise,depth)
    if(b.near)for(const s of sides)
      b.block('stone',0xc3a386,s*(width/2-.125),(i+.5)*rise,0,.24,rise-.014,depth+.021)
  }
  chimney(b,0,0,h*2-.57,rise*6)
}

function chimney(b,x,z,height,base) {
  b.box('masonry',0xb6977a,x,(height+base)/2,z,.96,height-base,.82)
  b.box('stone',0x967b68,x,height-.17,z,1.08,.11,.96)
  b.box('plaster',trim,x,height,z,1.16,.18,1)
  for (const s of sides) {
    const px=x+s*.241
    b.tower('plaster',0xac6148,px,height+.35,z,.35,.62,.35)
    b.tower('plaster',0x9c513d,px,height+.6,z,.417,.12,.417)
    b.tower('iron',0x362a25,px,height+.67,z,.283,.021,.283)
  }
}

// Small gables sit on the pitch itself, with a deep timber reveal, glazed
// transom, sill, lead flashing and eaves. The rear intersects the shingle bed.
function dormer(b,x,side,d,rise,color) {
  const z=side*(d*.354+.2), y=.24+rise*.327
  const {block} = b
  block('boards',0xb18b64,x,y+.54,z-side*.91,1.79,1.36,1.98)
  block('wood',wood,x,y+.58,z+side*.14,1.65,1.26,.16)
  block('glass',0xc79974,x,y+.58,z+side*.232,1.34,.95,.05)
  block('wood',wood,x,y+.58,z+side*.28,.08,.97,.07)
  block('wood',wood,x,y+.06,z+side*.19,1.91,.119,.45)
  block('wood',wood,x,y+1.15,z+side*.19,1.93,.149,.38)
  b.triangle('plaster',trim,x,y+1.19,z+side*.16,1.93,.68,1,0,0,side===1 ? 0 : Math.PI)
  for (const s of sides) {
    block('shake',color,x+s*.548,y+1.51,z-side*1.31,3.33,.117,1.31,0,.572,s*half)
    block('wood',wood,x+s*.55,y+1.5,z+side*.38,1.39,.137,.12,-s*.572)
  }
}

// Raise the central ceiling into the empty roof cavity. The eaves, ridge,
// windows and gameplay lift remain unchanged. A 4-lift actor can be on
// a 1-lift bed in a 5-lift room, so even the ties need to clear that plane.
function recessedCeiling(b,plan,w,d,rise,hipped,headers) {
  const {x,y,z,nx,ny,finish}=plan
  const overhang=hipped?.34:.4
  // Hips are thin shingle skins, while gables have solid pitched boards.
  // Keep the ceiling inside both even on a single 4x4 roof module.
  const ledge=Math.max(.75,(d/2+overhang)*(hipped?.4:.53)/rise-overhang+.05)
  const u=w-2*ledge,v=d-2*ledge
  const paint=finish===shake?'boards':'plaster'
  b.block(paint,finish===shake?0x996e4c:0xd8c4a3,0,.536,0,u+.09,.086,v+.09)
  for(const s of sides){
    // A continuous wall plate and turned-in return close the perimeter,
    // including any end where another roof wing meets this one.
    const span=ledge+overhang
    b.block('wood',wood,0,.074,s*(v+span)*.5,w+2*overhang,.152,span+.02)
    b.block('wood',wood,s*(u+span)*.5,.073,0,span+.02,.153,v)
    b.block('boards',0x885a38,0,.312,s*v*.5,u+.132,.397,.132)
    b.block('boards',0x885a38,s*u*.5,.312,0,.132,.397,v)
    for(const h of [.191,.469]){
      b.box('wood',wood,0,h,s*v*.5,u+.185,.081,.186)
      b.box('wood',wood,s*u*.5,h,0,.186,.081,v)
    }
  }
  for(let i=2-w/2;i<u/2-.12;i+=4){
    if(i<=-u/2+.12)continue
    b.box('wood',wood,i,.414,0,.233,.181,v)
    if(b.near)for(const s of sides){
      b.block('forged',iron,i,.414,s*(v*.5-.194),.245,.19,.127)
      b.cylinder('brass',0x926848,i,.315,s*(v*.5-.194),.046,.027,.046)
    }
  }
  for(let j=1-d/2;j<v/2-.12;j+=2)
    if(j>-v/2+.12)b.block('wood',wood,0,.451,j,u,.106,.129)
  // Cap interior walls and lintels up to the new ceiling. Clip by the
  // plan's actual inner rectangle so no header crosses into another wing.
  const cx=x+2*nx-3.5,cz=y+2*ny-3.5
  const right=cx+(ny>nx?v:u)*.5,left=2*cx-right
  const back=cz+(ny>nx?u:v)*.5,front=2*cz-back
  b.origin(cx,z*.5,cz)
  for(const o of headers){
    const x0=Math.max(left,o.x-o.w+.5+(o.w===1?.09:0)),x1=Math.min(right,o.x+.5-(o.w===1?.09:0))
    const z0=Math.max(front,o.y-o.d+.5+(o.d===1?.09:0)),z1=Math.min(back,o.y+.5-(o.d===1?.09:0))
    if(x1>x0&&z1>z0)b.block('wood',wood,(x0+x1)*.5-cx,.25,(z0+z1)*.5-cz,x1-x0,.514,z1-z0)
  }
  b.origin(cx,z*.5,cz,ny>nx?-half:0)
}

// Keep the silhouette, pitch and chimney choice the same in the distant
// survey and in the fully furnished building.
export function roofProfile(plan,local) {
  const {x,y,z,nx,ny,finish} = plan
  const w = Math.max(nx,ny)*4, d = Math.min(nx,ny)*4
  const seed = (Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791))>>>0
  const color = local ? (finish===shake ? 0x9e6446 : finish===clay ? 0xb9583a : 0x637381) : finish[(seed>>>8)%4]
  const rise=local?Math.min(6,d*.315):d===4?.63:Math.min(6.3,d*(finish===clay ? .245 : finish===shake ? .29 : .333))
  const hipped=!local&&(d===4 || finish===clay || finish===thatch || (finish===slate && (seed>>>12)%3===0))
  const stack = !local && w>=12 && d>=8 && (seed>>>3)%4!==0
  return {w,d,color,rise,hipped,wooden:finish===shake,stackZ:stack ? ((seed>>>7)%2 ? 1 : -1)*d*.106 : 0}
}

// The steps up to an outdoor deck rise through the overhang. Cut back
// just the boards over the stair, including the sloping shingle bed.
// The two sides retain their full eaves and the ridge stays in place.
function openEave(b,at,width,side,run,rise) {
  const start=at-width/2,end=at+width/2
  // From the shingle tip, clear the .4 overhang, half the tread and a
  // little more for the back of the head when coming down the stairs.
  const setback=.4+.5+.14,limit=run-setback
  function trim(draw) {
    return (finish,color,x,y,z,w,h,d=1,roll=0,pitch=0,yaw=0)=>{
      const left=x-w/2,right=x+w/2
      const over=side*z+d*.5*Math.cos(pitch)-limit
      const eave=pitch?finish==='shake':y<=.15
      if(!eave||right<=start||left>=end||over<=0||roll||yaw&&yaw!==Math.PI)
        return draw(finish,color,x,y,z,w,h,d,roll,pitch,yaw)
      const a=Math.max(left,start),c=Math.min(right,end)
      if(a>left)draw(finish,color,(left+a)/2,y,z,a-left,h,d,roll,pitch,yaw)
      if(c<right)draw(finish,color,(right+c)/2,y,z,right-c,h,d,roll,pitch,yaw)
      const cut=over/Math.cos(pitch)
      if(cut<d)draw(finish,color,(a+c)/2,y+cut*.5*Math.sin(pitch),z-side*over*.5,
        c-a,h,d-cut,roll,pitch,yaw)
    }
  }
  // Close the exposed end between the soffit and the shortened pitch.
  const height=.17+setback*rise/run
  b.block('wood',wood,at,height/2,side*limit,width+.08,height,.14)
  for(const s of sides)b.triangle('wood',wood,at+s*(width/2+.01),.14,side*limit,
    2*setback,height-.14,1,0,0,-s*half)
  return {...b,box:trim(b.box),block:trim(b.block)}
}

export function townRoof(b,plan,roof,local,chimneys,headers=null,raisedSteps=[]) {
  const {x,y,z,nx,ny,finish} = plan
  const {w,d,color,rise,hipped,wooden,stackZ}=roofProfile(plan,local)
  const cx=x+2*nx-3.5,cz=y+2*ny-3.5
  b.origin(cx,z*.5,cz,ny>nx ? -half : 0)
  const recess=!!headers
  if(recess&&!hipped)for(const s of raisedSteps){
    if(s.z+5!==z||(ny>nx?s.w:s.d)!==1)continue
    const across=ny>nx?cx-s.x:s.y-cz
    const width=ny>nx?s.d:s.w,at=(ny>nx?s.y-cz:s.x-cx)-(width-1)/2
    if(Math.abs(across)===d/2-.5&&Math.abs(at)+width/2<w/2)
      b=openEave(b,at,width+.12,Math.sign(across),d/2+.4,rise)
  }
  if (hipped) hip(b,w,d,rise,color,recess,finish===thatch)
  else roof(b,w,d,rise,color,wooden,false,false,recess)
  if (!local && d===4) {
    // A narrow isolated strip is often a cut-off wing at the streaming edge.
    if(recess)recessedCeiling(b,plan,w,d,rise,true,headers)
    return
  }
  if(recess)recessedCeiling(b,plan,w,d,rise,hipped,headers)
  else {
    // With an occupied storey above there is no free roof cavity.
    if (finish!==shake) b.block('plaster',0xd8c4a3,0,-.017,0,w-.27,.056,d-.27)
    for(let x=2-w/2;x<w/2;x+=4)b.block('wood',wood,x,-.037,0,.246,.085,d-.15)
    for(let z=1-d/2;z<d/2;z+=2)b.block('wood',wood,0,-.029,z,w-.12,.063,.133)
  }
  if (local) return
  if (stackZ) {
    chimney(b,w*.246,stackZ,rise+1.08,recess?.51:0)
    chimneys.push(b.point(w*.246,rise+1.758,stackZ))
  }
  for (const s of sides) {
    const edge=s*(d/2+.15)
    b.block('wood',wood,0,.014,edge,w+.33,.18,.15)
    if (w>=16 && d>=12 && finish!==shake) {
      const count = Math.max(1,Math.floor((w-(hipped?d*.68:0))/7))
      for (let j=0;j<count;j++) dormer(b,(j-(count-1)/2)*6.2,s,d,rise,color)
    }
    if (!b.near) continue
    // Timber purlin ends and rain gutters run along the eaves.
    b.block('forged',iron,0,.035,edge+s*.251,w+.52,.11,.09)
    for(let i=.57;i<w;i+=1.33) b.block('wood',wood,i-w/2,-.04,edge,.124,.159,.57)
    if (hipped || rise<2.3) continue
    const face=s*(w/2+.13)
    b.block('wood',wood,face,rise*.47,0,.19,1.32,1.35)
    b.block('glass',0xb78650,face+s*.12,rise*.47,0,.079,1.09,1.12)
    for (const p of [-.36,0,.36]) b.block('wood',wood,face+s*.17,rise*.47,p,.08,1.1,.074)
    b.box('wood',wood,face,rise*.47-.67,0,.51,.124,1.61)
  }
}
