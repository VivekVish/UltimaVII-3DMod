// The stone harpie atop the dais in Spektran. The original south-facing
// frames show wings in place of arms, a dark mantle and long pale talons.
import * as T from 'three'
import {fitCrest} from './people-crest.js'

const {PI,sin,cos,min,max}=Math
const {damp,clamp,smoothstep}=T.MathUtils
const ash=0x584f4c,onyx=0x33303a,cleft=0x211f24,edge=0xd1bfa3
const stone=0x9e9082,marble=0xc3b39d,shade=0x807066,horn=0xc4cad4

// The living harpies (532) have russet hair, bone-white flights over a
// dark wing, and ochre legs. Use the same anatomy, with different surfaces
// for the mantle, skin and feet. Leave the other actors' palette untouched.
const plumage={[onyx]:0x28202a,[ash]:0x4a3f42,[shade]:0x75645f,[stone]:0xc1aca2,
  [marble]:0xeee0d1,[edge]:0xf9eee0}
const ruddy={[onyx]:0x582012,[ash]:0x8f391d,[shade]:0x92492d,[stone]:0xbd795e,
  [marble]:0xcf8865,[edge]:0xdb7e42,[cleft]:0x42191a}
const ochre={[onyx]:0x713711,[ash]:0x985115,[shade]:0xc58432,[horn]:0xdfdfe9}

function dyed(r,palette){
  const color=draw=>(c,...args)=>draw(palette[c]??c,...args)
  return {bone:r.bone,bind:r.bind,featherStarts:r.featherStarts,get count(){return r.count},
    profile:color(r.profile),path:color(r.path),oval:color(r.oval)}
}

// Feather coordinates describe the two sides of each vane in bind space.
// The fine barbs slope away from the quill. Average them in the distance
// to prevent flicker as a wing sweeps through the torchlight.
function plumageMaterial(geometry,featherStarts,light){
  const values=new T.BufferAttribute(new Float32Array(geometry.attributes.position.count*3),3)
  for(const [index,first] of featherStarts.entries()){
    for(let row=0;row<6;row++)for(let i=0;i<8;i++)
      values.setXYZ(first+8*row+i,sin(i*PI*.25),row*.2,(index%13+1)/13)
  }
  geometry.setAttribute('vane',values)
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.72})
  material.onBeforeCompile=s=>{
    s.uniforms.harpieLight=light
    const varying='varying vec3 quill,plumePoint;\n'
    s.vertexShader=varying+'attribute vec3 vane;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nquill=vane;plumePoint=position;')
    s.fragmentShader=varying+'uniform vec2 harpieLight;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(quill.z>0.){
        float side=abs(quill.x),v=quill.y;
        float shaft=1.-smoothstep(.015,.07+fwidth(quill.x),side);
        float stria=v-.137*side+.011*sin(7.*side+v*8.);
        float pattern=198.*stria+21.*quill.z;
        float fine=cos(pattern)*(1.-smoothstep(.5,4.,fwidth(pattern)));
        float dark=smoothstep(.75,.985,cos(27.*stria+quill.z*4.));
        diffuseColor.rgb*=.78+.21*quill.z+.18*v+.15*fine-.24*dark-.25*side*side;
        diffuseColor.rgb+=vec3(.082,.063,.045)*shaft*(1.-v);
      }else if(vColor.b>vColor.r*2.){
        float x=abs(plumePoint.x)-.053;
        float pupil=1.-smoothstep(.003,.006+fwidth(x),abs(x));
        float lid=abs(plumePoint.y-1.518-x*.16);
        float open=1.-smoothstep(.008*harpieLight.x,.011*harpieLight.x+.0001,lid);
        float glint=1.-smoothstep(.001,.003,length(vec2(x+.006,plumePoint.y-1.521)));
        diffuseColor.rgb=mix(vec3(.024,.008,.004),vec3(.79,.32,.025)*(1.-pupil),open);
        totalEmissiveRadiance+=(vec3(.48,.21,.019)*(1.-pupil)+glint)*open*harpieLight.x;
      }else{
        vec3 p=plumePoint;
        float hair=smoothstep(1.22,1.39,p.y)*(1.-smoothstep(.17,.22,p.z))
          *smoothstep(.068,.125,abs(p.x)+max(.07-p.z,0.));
        float strand=566.*p.x+233.*p.z+7.*sin(17.*p.y)+2.*cos(37.*p.y+17.*p.x);
        float grain=fract(sin(dot(floor(p*560.),vec3(12.73,75.2,39.19)))*4375.12)-.5;
        diffuseColor.rgb*=1.+grain*.18+hair*.31*sin(strand)*(1.-smoothstep(.3,4.,fwidth(strand)));
      }
      totalEmissiveRadiance+=vec3(.13,.028,.013)*harpieLight.y;
    `)
  }
  return material
}

// Coordinates in the original stone block, before skinning. Keep the
// mineral veins still while the feathers and talons articulate.
function porphyry(light){
  const material=new T.MeshStandardMaterial({roughness:.81,vertexColors:true})
  material.onBeforeCompile=s=>{
    s.uniforms.harpieLight=light
    const varying='varying vec3 slab;\n'
    s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nslab=position;')
    s.fragmentShader=varying+`
      uniform vec2 harpieLight;
      float crystal(vec3 v) {
        v=fract(v*vec3(.1031,.11369,.13787));
        v+=dot(v,v.yzx+19.19);
        return fract((v.x+v.y)*v.z);
      }
      float ore(vec3 p) {
        vec3 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        vec2 e=vec2(0.,1.);
        return mix(mix(mix(crystal(q),crystal(q+e.yxx),f.x),
          mix(crystal(q+e.xyx),crystal(q+e.yyx),f.x),f.y),
          mix(mix(crystal(q+e.xxy),crystal(q+e.yxy),f.x),
          mix(crystal(q+e.xyy),crystal(q+1.),f.x),f.y),f.z)-.5;
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=slab;
      float coarse=ore(p*7.),grit=ore(p*163.),flake=ore(p*42.);
      float cloud=ore(p*vec3(3.,9.,4.)+coarse+.19*flake);
      float seam=abs(cloud-.084);
      float vein=1.-smoothstep(.003,.019,seam);
      float fleck=crystal(floor(p*610.))-.5;
      float polish=1.-.72*smoothstep(1.36,1.49,p.y)*(1.-smoothstep(.11,.17,abs(p.x)));
      diffuseColor.rgb*=1.+polish*(coarse*.24+grit*.38+fleck*.21+flake*.25+cloud*.48-vein*.51);
      diffuseColor.rgb+=vec3(.056,.041,.022)*smoothstep(.116,.37,cloud)*polish;
      float spark=harpieLight.x,impact=harpieLight.y;
      if(vColor.b>vColor.r*2.) {
        diffuseColor.rgb=vec3(.071,.053,.046);
        totalEmissiveRadiance+=vec3(.36,1.16,2.1)*spark;
      }
      vec3 eyeDelta=(abs(p)-vec3(.055,1.519,.264))*vec3(1.,1.35,1.);
      totalEmissiveRadiance+=vec3(.044,.196,.32)*spark*exp(-490.*dot(eyeDelta,eyeDelta));
      totalEmissiveRadiance+=vec3(.41,.24,.107)*vein*impact;
    `)
  }
  return material
}

let fallen
export function fallenStone(){
  return fallen??=porphyry({value:new T.Vector2()})
}

// Each vane has a tapered blade and a raised shaft. Sweep along the
// leading edge first, so the next feather can overlap the trailing one.
function feather(r,c,start,end,width,bow,ridge=1){
  const [x,y,z]=start,dx=end[0]-x,dy=end[1]-y,dz=end[2]-z
  const p=(t,k,h,w=0)=>[x+t*dx,y+t*dy+bow*4*t*(1-t),z+t*dz+w,k*width,h]
  r.featherStarts?.push(r.count)
  r.path(c,[p(0,.2,.48),p(.27,.89,.68),p(.56,1,1),p(.82,.72,1.16),
    p(.966,.23,1.02),p(1,.022,.88)],8,.24)
  if(ridge)r.path(edge,[p(.15,.055,.58,.17*width*ridge),p(.51,.079,.95,.225*width*ridge),
    p(.84,.035,.83,.167*width*ridge),p(.938,.005,.64,.087*width*ridge)],5)
}

function wing(r,spine,s){
  const {bone,path,oval}=r
  const arm=bone(spine,s*171,1220,-52)
  oval(ash,s*209,1204,-46,129,138,121,12)
  path(ash,[[s*154,1202,-61,94],[s*351,1258,-100,107],[s*554,1427,-71,87]],13)
  const wrist=bone(arm,s*542,1412,-73)
  oval(shade,s*554,1422,-79,105,109,79,12)
  path(stone,[[s*491,1374,-88,68],[s*566,1466,-82,67],[s*765,1508,-86,51],
    [s*1010,1596,-127,12]],11)
  // The long outer flights form a swept fan, with shorter scalloped
  // coverts over the wrist. Varying depth keeps the edges legible.
  for(let i=0;i<12;i++){
    const u=i/11,x=1546-817*u**1.66,y=1796-824*u
    feather(r,i%4===0?stone:marble,[s*(865-337*u),1498-143*u,-114+61*u],
      [s*x,y,-242+51*u],86-14*u,-54+69*u)
  }
  for(let i=0;i<10;i++){
    const u=i/9
    feather(r,i%3?stone:marble,[s*(689-174*u),1462-58*u,-86+65*u],
      [s*(1186-567*u**1.42),1609-521*u,-115+81*u],66,-53+95*u)
  }
  for(let i=0;i<9;i++){
    const u=i/8
    feather(r,i%3?shade:stone,[s*531,1431-58*u,-62+80*u],
      [s*(954-384*u**1.5),1538-348*u,-48+50*u],47,-19+52*u,false)
    feather(r,i%3?stone:shade,[s*(671-156*u),1456-28*u,-132-27*u],
      [s*(1196-599*u**1.24),1647-595*u,-227+52*u],76,-22+96*u,-1)
  }
  // A little spur follows the wrist when the entire fan folds back.
  path(edge,[[s*518,1415,-19,39],[s*531,1501,-28,31],
    [s*567,1552,-37,15],[s*608,1574,-41,1]],9)
  r.bind(arm)
  for(let i=0;i<9;i++){
    const u=i/8
    feather(r,i%3?marble:stone,[s*(524-361*u),1417-212*u,-72],
      [s*(727-488*u),944-276*u,-201-64*u],64,39)
  }
  for(let i=0;i<8;i++){
    const u=i/7
    feather(r,i%3?stone:shade,[s*(511-334*u),1390-184*u,-34],
      [s*(615-365*u),1098-245*u,-64-36*u],58,36)
  }
  for(let i=0;i<7;i++){
    const u=i/6
    feather(r,i%2?ash:shade,[s*(464-264*u),1371-150*u,-38],
      [s*(517-278*u),1176-172*u,17-18*u],47,13,false)
    feather(r,i%2?shade:stone,[s*(520-356*u),1424-189*u,-140-16*u],
      [s*(606-447*u),1119-217*u,-222-32*u],58,49,-1)
    feather(r,i%2?stone:shade,[s*(494-312*u),1454-175*u,-53],
      [s*(509-287*u),1243-146*u,42-23*u],44,31,false)
  }
  for(let i=0;i<5;i++){
    const u=i/4
    feather(r,shade,[s*(205+98*u),1274+13*u,8],
      [s*(229+191*u),1097+53*u,54-35*u],41,6,false)
  }
  path(stone,[[s*176,1261,-64,42],[s*306,1323,-87,52],[s*444,1406,-64,42],
    [s*537,1468,-34,19]],9)
  return {arm,wrist}
}

function crest(r,spine,fallen,locks,regions){
  const {bone,profile,path,oval}=r
  const head=bone(spine,0,1374,87)
  const start=r.count
  profile(marble,[[1354,32,45,181],[1370,57,59,176],[1404,87,89,148],
    [1464,125,118,124],[1489,129,124,124],[1519,124,118,126],
    [1556,126,127,123],[1608,114,118,113],[1644,82,83,106],[1661,42,41,92]],20)
  profile(stone,[[1451,7,11,246],[1457,12,17,254],[1464,18,20,258],
    [1473,15,20,257],[1504,13,17,245],[1542,22,13,238],[1559,18,9,236]],12)
  path(shade,[[-38,1419,229,1],[-18,1425,240,6],[0,1422,240,7],
    [18,1425,240,6],[38,1419,229,1]],8)
  path(stone,[[-33,1416,231,2],[0,1412,241,8],[33,1416,231,2]],8)
  path(cleft,[[-39,1418,231,1],[0,1419,245,3],[39,1418,231,1]],7)
  regions.push([start,r.count])
  oval(onyx,0,1576,68,153,121,159,16)
  for(let i=-5;i<=5;i++){
    const u=i/5,x=sin(1.34*u),z=cos(1.34*u)
    path(i%2?onyx:ash,[[34*x,1653,102,32],[109*x,1689,78-78*z,33],
      [133*x,1643,47-131*z,39],[142*x,1514,52-149*z,43],
      [125*x,1365,5-117*z,37],[106*x,1295,-74-74*z,31],
      [153*x,1142+118*u*u,-159-61*z,21],[172*x,1003+145*u*u,-209-44*z,2]],8)
  }
  for(const s of [-1,1]){
    const line=(c,knots,n=9,flat=1)=>path(c,knots.map(([x,...rest])=>[s*x,...rest]),n,flat)
    const cheek=r.count
    // Swept temples, a deep socket and angular planes above the cheek.
    line(stone,[[19,1486,238,4],[64,1485,220,16],[106,1503,193,18],[127,1517,133,5]])
    line(ash,[[21,1514,239,3],[47,1517,236,18],[76,1526,216,19],[105,1537,193,4]])
    line(fallen?onyx:0x337cff,[[25,1516,248,1],[41,1516,249,8],
      [55,1519,246,10],[70,1522,238,7],[90,1531,218,1]],12)
    line(onyx,[[22,1516,247,1],[43,1525,251,3],[62,1529,243,4],[97,1533,215,2]])
    oval(stone,s*17,1463,252,11,10,12,10)
    oval(ash,s*15,1458,263,6,4,3,8)
    line(shade,[[11,1532,246,8],[35,1535,243,15],[84,1554,211,21],[124,1551,156,7]])
    line(onyx,[[8,1547,248,8],[39,1551,242,14],[85,1568,217,16],[130,1580,148,6]])
    regions.push([cheek,r.count])
    line(stone,[[107,1489,109,24],[155,1513,87,23],[192,1569,25,2]])
    for(let i=0;i<7;i++){
      const t=i/6
      line(i%2?onyx:ash,[[12+126*t,1632-18*t,167-93*t,37],
        [63+79*t,1658-97*t,161-117*t,46],
        [106+55*t,1622-152*t,115-145*t,41],
        [139+33*t,1557-181*t,72-158*t,37],
        [140+40*t,1461-223*t,66-198*t,27],
        [130+69*t,1282-198*t,60-254*t,4]],8)
    }
    if(r.featherStarts){
      // Loose temple locks sweep back in place of the statue's diadem.
      for(let i=0;i<4;i++){
        const u=i/3
        line(i%2?ash:onyx,[[12+64*u,1659,173,23],[52+43*u,1643,203,24],
          [94+28*u,1598,198,16],[123+21*u,1551,152,14],[146+23*u,1411+104*u,99,1]])
      }
      line(onyx,[[0,1604,233,7],[31,1622,226,23],[73,1615,211,23],
        [109,1597,179,22],[134,1527,153,3]],12)
      for(let j=0;j<9;j++){
        const t=j/8
        line(j%3?onyx:ash,[[3,1609+16*t,214,12],[10+14*t,1605+44*t,245-22*t,11],
          [34+8*t,1606+45*t,252-27*t,8],[61,1605+36*t,237-10*t,7],
          [94,1581+t*37,211-9*t,6],[122,1512+73*t,162,1]],7)
      }
      const lock=bone(head,s*132,1548,99)
      for(let i=0;i<3;i++){
        const x=138+i*7
        line(i===1?ash:onyx,[[x,1571,110-i*23,19],[x+4,1502,125-i*23,18],
          [x-9,1438,114-i*23,16],[x+6,1358,121-i*23,11],
          [x-11,1295+i*18,129-i*31,1]],7)
      }
      locks.push({lock,s})
      r.bind(head)
      continue
    }
    for(let i=0;i<5;i++){
      const u=i/4
      feather(r,i%2?stone:marble,[s*(22+77*u),1579+19*u,210-45*u],
        [s*(63+178*u),1751-82*u,60-174*u],31,36)
    }
    line(edge,[[0,1551,266,6],[43,1572,251,9],[102,1593,218,11],
      [158,1615,123,9],[163,1626,65,3]])
  }
  if(r.featherStarts)return head
  path(shade,[[0,1543,258,3],[0,1588,239,27],[0,1642,200,22],[0,1728,105,1]],8)
  path(edge,[[0,1552,271,3],[0,1588,264,13],[0,1642,217,10],[0,1729,106,2]],7)
  return head
}

function leg(r,root,s,rig){
  const {bone}=r
  const {path,oval}=r.featherStarts?dyed(rig,ochre):r
  const hip=bone(root,s*121,769,-28)
  r.path(stone,[[s*97,779,-52,91],[s*150,694,11,130],[s*171,595,91,115],
    [s*181,539,133,77]],14)
  for(let i=0;i<7;i++){
    const a=(i-3)*.54
    feather(r,i%2?ash:shade,[s*(132+86*sin(a)),753,17+72*cos(a)],
      [s*(182+133*sin(a)),562+43*cos(a),82+148*cos(a)],48,15,false)
  }
  const knee=bone(hip,s*181,539,133)
  r.oval(shade,s*181,542,133,79,87,77)
  if(r.featherStarts)for(let i=-2;i<=2;i++){
    const a=i*.71
    feather(r,i%2?shade:stone,[s*(176+69*sin(a)),596,130+68*cos(a)],
      [s*(199+95*sin(a)),455+25*i*i,76+109*cos(a)],43,12,false)
  }
  path(ash,[[s*183,563,149,65],[s*186,479,89,73],[s*207,419,9,55],
    [s*216,306,-117,38]],12)
  const hock=bone(knee,s*216,306,-117)
  oval(onyx,s*216,306,-117,51,53,53)
  path(onyx,[[s*216,306,-120,39],[s*221,156,-19,33],[s*226,74,60,46]],10)
  for(let i=0;i<8;i++) {
    const t=i/7
    path(i%2?shade:ash,[[s*221,276-155*t,-95+112*t,41],
      [s*221,259-155*t,-83+112*t,44],[s*221,251-155*t,-77+112*t,38]],10)
  }
  const foot=bone(hock,s*226,74,60)
  oval(ash,s*226,62,74,65,57,71)
  for(const i of [-1,0,1,2]){
    const a=i===2?PI:i*.65,dx=sin(a),dz=cos(a),l=i===2?128:i===0?230:209
    const toe=(t,y,w)=>[s*(226+t*dx*l),y,60+t*dz*l,w]
    path(ash,[toe(0,61,37),toe(.31,44,32),toe(.55,40,27),toe(.68,45,24)],9)
    path(horn,[toe(.57,42,21),toe(.71,54,24),toe(.87,49,16),toe(.96,28,8),toe(1,3,1)],9)
  }
  return {hip,knee,hock,foot}
}

export function createGuardian(rig,o){
  const living=o.shape===532
  if(living)rig.featherStarts=[]
  const r=living?dyed(rig,plumage):rig
  const {bone,profile,oval}=r
  const root=bone(null,0,760,0)
  oval(ash,0,766,-37,224,209,185,15)
  const tail=bone(root,0,800,-112)
  for(let i=-5;i<=5;i++){
    const u=i/5
    feather(r,i%2?ash:shade,[u*106,842,-109],[u*305,375+112*u*u,-658],73,-62)
  }
  const spine=bone(root,0,859,2)
  profile(ash,[[756,187,156,-56],[863,175,135,-19],[924,144,122,21],
    [1006,147,135,30],[1109,202,170,30],[1172,235,177,33],
    [1227,234,139,28],[1266,203,117,25],[1302,89,89,42]],16)
  const face=living?dyed(rig,ruddy):r
  face.path(stone,[[0,1193,38,96],[0,1288,55,85],[0,1409,109,73],[0,1464,121,69]],13)
  // Layer the mantle across the breast and flanks.
  for(let row=0;row<6;row++)for(let i=-6;i<=6;i++){
    const a=i*.32,u=row/5,y=862+row*88+66*(1-cos(a))
    const spot=(h,k,t)=>[(165+39*u+k)*sin(a+t),h,(125+44*u+k)*cos(a+t)+u*53-26]
    feather(r,[onyx,ash,shade,ash,stone,marble][row],
      spot(y,0,0),spot(y-193+18*sin(i*6.92+row),51,-.083*i/6),44+u*14,0,false)
  }
  const locks=[],regions=[],head=crest(face,spine,o.remains,locks,regions)
  const limbs=[-1,1].map(s=>({s,...wing(r,spine,s),...leg(r,root,s,rig)}))
  const group=new T.Group(),mesh=rig.finish({padding:2.25})
  const light={value:new T.Vector2()}
  mesh.material=living?plumageMaterial(mesh.geometry,rig.featherStarts,light):porphyry(light)
  group.add(mesh)
  group.name=living?'Harpie':'Stone harpie'
  // Spell or contact damage can arrive during the unsealing. Give the
  // native telegraph precedence, including when loading mid-encounter.
  // Its enemy flag is already set while it stands completely still.
  // Egg 0x6ac releases the statue by changing schedule 10 to combat.
  const active=a=>living||a.schedule===0||a.incomingMs>=0
  const pedestal=a=>!living&&a.x===1834&&a.y===2543&&a.z===2
  const prone=a=>a.remains||a.hp<=0||living&&a.asleep
  const phase=(o.id||0)*2.39996
  let perch=pedestal(o)?1:0,warning=0,dive=0
  let awake=active(o)?1:0,drop=prone(o)?1:0,flight=0,last
  group.userData.animate=(time,walking,speech,frame,framed,ctx)=>{
    const actor=ctx?.actor??o,dt=clamp(time-(last??time),0,.1)
    last=time
    const {wind=0,thrust=0,flinch=0}=ctx?.battle??{}
    if(prone(actor))drop=min(1,drop+dt*2.16)
    else if(living)drop=max(0,drop-dt*1.93)
    if(active(actor)||walking)awake=min(1,awake+dt*1.67)
    const down=smoothstep(drop,0,1),live=1-down
    const wake=max(smoothstep(awake,0,1),wind,thrust)*live
    // The 3x3 actor and 2x2 plinth have different native hotspots. Put
    // both feet on the cap of 718/2 and carry the visual hitbox along.
    // Leave the simulation tile and movement interpolation untouched.
    perch=damp(perch,pedestal(actor)?1:0,10,dt)
    if(!living&&ctx?.move?.position){
      group.position.copy(ctx.move.position)
      group.position.x-=1.5*perch
      group.position.z-=.5*perch
    }
    flight=damp(flight,walking?1:0,9,dt)
    const fly=(living ? .52+.48*flight : flight)*live,load=wind*live,hit=flinch*live
    const cycle=time*(8.5+.49*sin(phase))+phase
    const beat=living?-sin(cycle-.75)*live:sin(10*time)*fly,breath=wake*sin(2.6*time)
    // The original monster can claw across the whole 3x3 occupied tile
    // from the dais. Cover the gap during its confirmed melee action.
    // Attacks on companions keep the facing selected by the engine.
    warning=actor.incomingMs>=0 ? .27 : max(0,warning-dt)
    dive=max(warning&&!actor.obstructed ? .17*load+thrust : 0,damp(dive,0,8,dt))
    // Keep the claws drawn up until the bird settles back on the cap.
    const kick=max(thrust,dive)*live
    const yaw=group.rotation.y+(ctx?.watch??0),range=ctx?.distance??0
    const dx=sin(yaw)*range+1.5*perch,dz=cos(yaw)*range+.5*perch
    const distance=Math.hypot(dx,dz),aim=range?Math.atan2(dx,dz)-group.rotation.y:0
    const turn=range?Math.atan2(sin(aim),cos(aim)):ctx?.watch??0
    const reach=clamp(distance-1.93,0,2.4)*dive*live
    const flap=living?live*(1-.56*max(kick,load)):0
    const open=wake+(living?(.26*sin(cycle)-.133)*flap:.17*beat)+.04*breath+.19*load-.17*kick
    const bank=.046*flap*sin(time*2.3+phase)
    const height=.76+.17*fly+.049*beat+.118*load+.234*kick+.019*hit
    const tilt=PI*.5*down
    // Roll the weight along the toes until the breast takes the load.
    const support=.287*sin(tilt)+.035*sin(PI*down)-.038*down**4
    const facing=clamp(turn,-1.2,1.2)*max(warning?load:0,dive)*live
    root.position.set(.044*hit+reach*sin(aim),height*cos(tilt)+support-.131*reach*perch*kick,
      .32*kick-.093*load-.096*hit+reach*cos(aim))
    root.rotation.set(tilt+.107*fly-.37*kick-.25*hit,.091*load-.15*kick+facing,bank-.084*hit-.075*down,'YXZ')
    tail.rotation.x=-.83*down+.041*breath+.21*fly+.109*flap*sin(cycle-1.3)
    spine.rotation.set(.192*(1-wake)*live+.028*breath-.217*load+.235*kick-.134*hit-.018*down,
      clamp(turn-facing,-.43,.43)*.34*wake,.021*breath)
    const gaze=.156*wake*perch+.197*load+.126*kick
    head.rotation.set(gaze+.244*(1-wake)*live-.042*breath-.122*fly-.201*hit+.049*down,
      clamp(turn-facing,-.59,.59)*.54*wake+.85*down,.11*hit-.21*down-1.23*bank)
    for(const {lock,s} of locks){
      lock.rotation.set(.21*fly+.115*flap*sin(cycle-.7)+.14*hit-.11*kick,0,s*.068*beat-bank)
    }
    for(const {s,arm,wrist,hip,knee,hock,foot} of limbs){
      arm.rotation.set(-.14*fly-.13*hit,s*(.53-.28*open-.34*kick-.746*down),s*(-.63+.63*open+.32*down))
      const flex=flap*(.182*sin(cycle-.99)-.064)
      wrist.rotation.set(.16*fly,s*(.066+.18*load-.55*kick-.18*down),s*(-1.156+.967*open+.74*down+flex))
      const step=s*.097*fly*cos(5*time)
      hip.rotation.x=step-.48*fly-.23*load-1.12*kick
      knee.rotation.x=.44*fly+.45*load-.33*kick
      hock.rotation.x=-.16*fly-.82*load+.27*kick
      foot.rotation.x=.58*fly-.31*load-.44*kick+.49*down
    }
    const blink=living?Math.pow(max(0,sin(1.73*time+phase)),217):0
    light.strike=.21*load+.83*kick+.37*hit
    light.value.set(smoothstep(awake,0,.45)*live*(.88+.12*breath+.42*load)*(1-blink),hit)
    group.userData.eyeHeight=height*live+.737
  }
  group.userData.dispose=()=>{mesh.skeleton.dispose();mesh.geometry.dispose();mesh.material.dispose()}
  group.userData.animate(0,false)
  return fitCrest(group,o,head,regions,light)
}
