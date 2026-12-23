// The floor, placement preview and inventory all batch the same sculpture.
// Architecture also runs in the worker without the page's import map.
import {BufferGeometry,CatmullRomCurve3,Float32BufferAttribute,LatheGeometry,
  SphereGeometry,TubeGeometry,Vector2,Vector3} from './lib/three.module.min.js'

const half=Math.PI/2,sides=[-1,1],{sin,cos}=Math
const brass=0xdb9d4c,gilt=0xffda88,bronze=0x91582a,enamel=0x1c323c,
  aqua=0x37d9e7,edge=0xe5f6ff,steel=0xadc4d0,iron=0x515b68,hide=0x492a23

function studio(near){
  const parts=[]
  const put=(color,geometry,finish='polished')=>parts.push({color,geometry,finish})
  function jewel(c,x,y,z,w,h,d,f='polished'){
    put(c,new SphereGeometry(1,near?10:6,near?6:4).scale(w,h,d).translate(x,y,z),f)
  }
  function line(c,pts,r,f='brass'){
    const path=new CatmullRomCurve3(pts.map(v=>new Vector3(...v)))
    put(c,new TubeGeometry(path,near?pts.length*2:pts.length,r,near?6:4,false),f)
  }
  // Facet edges keep separate normals so the two sides can catch
  // contrasting reflections. The order runs along the piece first.
  function sheet(c,rows,f='polished',flip=false){
    const p=[],uv=[],indices=[]
    const n=rows[0].length
    for(let i=0;i<rows.length;i++)for(let j=0;j<n;j++){
      const k=p.length/3
      p.push(...rows[i][j])
      uv.push(j/(n-1),i/(rows.length-1))
      if(i&&j){
        const a=k-n-1,b=k-n,d=k-1
        if(flip)indices.push(a,d,b,b,d,k)
        else indices.push(a,b,d,b,k,d)
      }
    }
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(p,3))
    g.setAttribute('uv',new Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    put(c,g,f)
  }
  return {near,parts,put,jewel,line,sheet}
}

// Shape 604. Keep the aqua, enamel and gold of the equipped model.
// The warm glint and ruby on the reverse recall its original 3×3 sprite.
function crystal({near,put,line,jewel,sheet}){
  const profile=[[-.522,.046,.021],[-.398,.086,.029],[.486,.066,.024],[.781,.048,.017],[.94,.001,.001]]
  for(const s of sides){
    const strip=(u,v,r,t)=>profile.map(([x,w,h])=>[[x,h*r,s*w*u],[x,h*t,s*w*v]])
    sheet(s<0?0x157488:0x278cad,strip(0,.73,1,.42),'polished',s<0)
    sheet(s<0?0xbaefff:0x7dd6eb,strip(.73,1,.42,0),'polished',s<0)
    sheet(0x2e6378,strip(0,1,-.76,0),'polished',s>0)
    sheet(aqua,strip(0,.86,1.25,.45),'caseGlass',s<0)
    sheet(edge,strip(.86,1,.45,0),'caseGlass',s<0)
    if(near){
      const glint=(x,w,h)=>[x,h,s*w]
      sheet(s<0?0x91fffc:0x3cb9ce,[
        [glint(-.399,.009,.028),glint(-.399,.01,.028)],
        [glint(-.242,.008,.028),glint(-.242,.052,.015)],
        [glint(.463,.005,.024),glint(.463,.006,.024)]],'polished',s<0)
      line(s<0?0xffe298:edge,profile.map(([x,w,h])=>[x,h*.15,s*w*.92]),.0031,'polished')
    }
  }
  line(0x4dc9de,profile.map(([x,,h])=>[x,h,0]),.004,'flame')
  function turn(c,points,f='brass'){
    put(c,new LatheGeometry(points.map(([x,r])=>new Vector2(r,x)),near?16:8).rotateZ(-half),f)
  }
  turn(hide,[[-.868,.043],[-.82,.036],[-.574,.036],[-.55,.042]],'iron')
  turn(brass,[[-.96,0],[-.928,.044],[-.894,.061],[-.861,.057],[-.84,.042],[-.832,.038]])
  turn(bronze,[[-.858,.042],[-.845,.045],[-.837,.042]])
  jewel(enamel,-.896,.046,0,.036,.014,.036)
  jewel(0xbd2637,-.896,.056,0,.025,.016,.025)
  if(near){
    const wrap=[]
    for(let i=0;i<=96;i++){
      const a=i*Math.PI/6
      wrap.push([-.814+i*.0024,.036*cos(a),.036*sin(a)])
    }
    line(0x8c5838,wrap,.004,'iron')
    for(const x of [-.821,-.8,-.59,-.569])turn(gilt,[[x-.009,.036],[x,.044],[x+.009,.036]])
  }
  for(const s of sides){
    const curl=[[-.461,0,s*.273],[-.512,0,s*.245],[-.535,0,s*.181],[-.515,0,s*.084],[-.515,0,0]]
    line(brass,curl,.027)
    if(near){
      line(gilt,curl.map(([x,y,z])=>[x,y+.026,z]),.004)
      jewel(bronze,-.46,0,s*.273,.029,.032,.028,'brass')
      jewel(aqua,-.46,.025,s*.273,.016,.011,.016)
    }
  }
  jewel(bronze,-.515,0,0,.097,.05,.079,'brass')
  jewel(gilt,-.515,.019,0,.084,.04,.063,'brass')
  jewel(enamel,-.515,.034,0,.069,.032,.05)
  jewel(aqua,-.515,.052,0,.045,.032,.032)
  if(near)for(const s of sides)jewel(edge,-.515+s*.062,.055,0,.006,.006,.006)
}

// Shape 545 has a rounded steel face and a dark serpentine device.
function heater({near,line,jewel,sheet}){
  const outline=[[-.48,.369],[-.457,.399],[-.214,.392],[-.034,.367],[.107,.315],
    [.229,.248],[.369,.142],[.456,.054],[.49,.006]]
  const height=(x,z)=>.031+(.145-.11*z*z)*(1-(x/.451)**2)
  const surface=(u,v,lift)=>{
    const n=near?12:6
    return outline.map(([z,w])=>Array.from({length:n+1},(_,j)=>{
      const x=w*(u+(v-u)*j/n)
      return [x,height(x,z)+lift,z]
    }))
  }
  sheet(0x45352a,surface(-1,1,-.035),'iron')
  sheet(0x8596a5,surface(-1,1,0),'brass',true)
  for(const k of sides){
    const lip=outline.map(([z,w])=>[k*w,height(w,z)-.015,z])
    line(iron,lip,.023)
    line(edge,lip.map(([x,y,z])=>[x,y+.016,z]),.009)
    if(near){
      const border=outline.map(([z,w])=>[k*w*.895,height(w*.895,z),z])
      line(0xdcb472,border,.006)
      for(const [x,y,z] of border.slice(1,-2))jewel(gilt,x,y+.003,z,.012,.011,.012,'brass')
    }
  }
  const rim=surface(-1,1,-.012)[0]
  line(iron,rim,.022)
  line(edge,rim.map(([x,y,z])=>[x,y+.012,z]),.01)
  const glyph=[[.114,-.268],[.064,-.316],[-.061,-.314],[-.119,-.261],
    [-.116,-.19],[-.049,-.12],[.068,-.065],[.115,.002],[.118,.061],[.064,.123],[-.068,.123],[-.106,.092]]
  line(enamel,glyph.map(([x,z])=>[x,height(x,z)-.012,z]),.034,'iron')
  if(near){
    line(0x425363,glyph.map(([x,z])=>[x,height(x,z)+.021,z]),.004,'polished')
    jewel(enamel,.108,.169,-.256,.044,.021,.047)
    for(const k of sides){
      jewel(gilt,.116+k*.017,.189,-.267,.007,.006,.007,'brass')
      line(bronze,[[.113,.174,-.217],[.115,.168,-.202],[.116+k*.01,.163,-.188]],.003)
    }
    for(let j=1;j<glyph.length-1;j++){
      const [x,z]=glyph[j]
      jewel(0x668088,x,height(x,z)+.021,z,.008,.005,.008)
    }
  }
}

// Shape 576 is stored as a pair. Overlapping steel shells, dark lining
// and brass rivets stay visible at inventory scale.
function leggings({near,line,jewel,sheet}){
  for(const s of sides){
    const at=(z,w,h,t)=>[s*(.197+.109*z)+cos(t)*w,.012+h*sin(t),z]
    const band=([z,w,h])=>Array.from({length:near?13:7},(_,i)=>at(z,w,h,Math.PI*(1-i/(near?12:6))))
    const plates=[
      [[-.543,.158,.156],[-.502,.16,.163],[-.26,.14,.145],[-.098,.115,.133]],
      [[.104,.109,.105],[.271,.119,.122],[.39,.102,.095],[.493,.076,.08],[.547,.092,.093]],
      [[-.174,.135,.162],[-.13,.124,.157],[-.062,.12,.142]],
      [[.064,.121,.131],[.132,.13,.137],[.177,.129,.136]],
      [[-.092,.126,.149],[-.039,.14,.185],[.01,.146,.196],[.052,.141,.174],[.098,.125,.149]]]
    sheet(hide,[[-.54,.149,.151],[-.113,.104,.133],[.163,.106,.103],[.542,.083,.083]].map(band),'iron')
    for(const [i,rows] of plates.entries()){
      sheet(i===4?steel:i<2?0x8396a8:0x606f80,rows.map(band),'brass',true)
      line(iron,band(rows.at(-1)),.01)
      if(!near)continue
      line(i<2?steel:0xd1a562,band(rows[0]),.0085)
      line(edge,rows.map(([z,w,h])=>at(z,w,h,half)),.005)
      const [z,w,h]=rows[1]
      for(const k of sides)jewel(gilt,...at(z,w,h,half+k*.935),.012,.012,.012,'brass')
    }
  }
}

// Cut stones use the hues and sizes of the fifteen original gem frames.
const stones=[
  0xa799ed,0x5989e7,0x13ab5c,0x21a449,0x99aaef,0x3c64db,0x5865c6,0xce2551,
  0xed3869,0xb34bba,0xf0bb42,0xf0a728,0x272aa0,0x0d72ce,0x78b4fc]
function gem({jewel,sheet,near},f){
  const c=stones[f]??stones[0],r=[3,5,6,8,11,12,13].includes(f)?.098:f===14?.181:.139
  const color=k=>((Math.min(255,(c>>16)*k)<<16)|(Math.min(255,(c>>8&255)*k)<<8)|Math.min(255,(c&255)*k))
  const n=near?8:6
  const p=(i,w,h)=>[sin(i*Math.PI*2/n)*r*w,r*h,cos(i*Math.PI*2/n)*r*w]
  for(let i=0;i<n;i++){
    sheet(color(i%2?.74:.53),[[p(i,.17,0),p(i+1,.17,0)],[p(i,1,.606),p(i+1,1,.606)]])
    sheet(color(1.64),[[p(i,1,.606),p(i+1,1,.606)],[p(i,1,.64),p(i+1,1,.64)]])
    sheet(i===3?edge:color([1.25,.99,1.42,.64,.89][i%5]),
      [[p(i,1,.64),p(i+1,1,.64)],[p(i+.5,.53,1.12),p(i+1.5,.53,1.12)]])
    sheet(color(1.4),[[p(i+.5,.53,1.12),p(i+1.5,.53,1.12)],[p(i,.001,1.12),p(i+1,.001,1.12)]])
  }
  if(near)jewel(0xcffaff,...p(4.5,.533,1.12),.008,.004,.01,'flame')
}

// A stack of elliptical bands, ordered from base to crown. The open
// front allows real gaps between the visor and the two cheek plates.
function bands(sheet,c,rows,near,arc=Math.PI,center=0){
  const n=near?24:12
  sheet(c,rows.map(([y,w,d,z=0])=>Array.from({length:n+1},(_,i)=>{
    const a=center+arc*(2*i/n-1)
    return [w*sin(a),y,d*cos(a)+z]
  })),'brass')
}

function helm({near,sheet,jewel,line}){
  const dome=(c,rows,arc,a)=>bands(sheet,c,rows,near,arc,a)
  dome(iron,[[.009,.177,.215],[.112,.195,.236],[.328,.203,.248]],Math.PI-.73,Math.PI)
  dome(0x182029,[[.027,.168,.21],[.344,.189,.221]])
  dome(0x697582,[[.301,.211,.266],[.349,.212,.259],[.404,.176,.212],
    [.453,.117,.148],[.472,.069,.086],[.486,.002,.002]])
  dome(steel,[[.298,.209,.261],[.313,.223,.278],[.333,.216,.267]])
  dome(0x8194a4,[[.042,.172,.25],[.066,.189,.278],[.189,.204,.291],[.234,.206,.271]],1.29)
  dome(iron,[[.209,.207,.286],[.232,.208,.28]],1.26)
  const crest=[[0,.286,-.256],[0,.419,-.194],[0,.495,-.06],[0,.494,.053],[0,.427,.198],[0,.314,.274]]
  line(iron,crest,.031)
  line(steel,crest.map(([x,y,z])=>[x,y+.023,z]),.014)
  if(!near)return
  for(const k of sides){
    jewel(bronze,k*.203,.266,.038,.024,.055,.052,'brass')
    jewel(gilt,k*.221,.266,.038,.016,.029,.028,'brass')
    for(let i=0;i<4;i++){
      const a=k*(.104+i*.176)
      line(enamel,[[.199*sin(a),.121,.288*cos(a)],[.21*sin(a),.191,.286*cos(a)]],.009,'iron')
    }
  }
}

// Magic armor, with fluted metal, blue enamel and layered spaulders.
function mantle({near,sheet,jewel,line}){
  const shell=(c,rows)=>bands(sheet,c,rows,near)
  const blue=0x3473a2
  shell(enamel,[[.02,.274,.16],[.322,.236,.164],[.724,.328,.18],[.863,.215,.127],[.9,.154,.104]])
  shell(0x8194a3,[[.32,.263,.186],[.432,.271,.205],[.619,.348,.239],
    [.737,.349,.212],[.826,.288,.183],[.87,.226,.147]])
  for(let i=0;i<4;i++){
    const y=.023+i*.089,w=.31-i*.014
    shell(i%2?0x7a8b98:0x8e9ba4,[[y,w,.209],[y+.078,w-.019,.184],[y+.112,w-.021,.179]])
    shell(blue,[[y,w+.007,.214],[y+.019,w+.005,.21]])
  }
  shell(blue,[[.84,.224,.156],[.894,.177,.129],[.952,.177,.129]])
  shell(steel,[[.941,.183,.137],[.968,.183,.136],[.97,.152,.107]])
  jewel(enamel,0,.94,0,.163,.019,.119)
  for(const k of sides){
    for(let j=0;j<3;j++){
      const x=k*(.426-.028*j),y=.699+j*.078
      jewel(blue,x,y,0,.166,.095,.19,'brass')
      jewel(j===2?steel:0x73889b,x,y+.032,0,.168,.092,.189,'brass')
      if(near)jewel(gilt,x,y+.011,.185,.012,.012,.012,'brass')
    }
    const piping=[[k*.233,.84,.107],[k*.187,.742,.191],[k*.125,.628,.226],[k*.029,.52,.231]]
    line(blue,piping,.021)
    if(near){
      line(steel,piping.map(([x,y,z])=>[x,y,z+.015]),.007)
      line(steel,[[k*.269,.674,.136],[k*.218,.564,.166],[k*.106,.417,.194],[k*.041,.373,.198]],.012)
      for(let i=0;i<4;i++)jewel(gilt,k*.135,.067+i*.089,.182,.011,.011,.011,'brass')
    }
  }
  jewel(brass,0,.579,.225,.062,.079,.034,'brass')
  jewel(enamel,0,.579,.243,.052,.069,.026)
  jewel(0x49b4de,0,.579,.258,.041,.056,.02)
}

function dagger({put,line,jewel,sheet}){
  for(const s of sides){
    sheet(s<0?steel:edge,[[-.085,.039],[-.037,.045],[.223,.029],[.34,.001]].map(([x,w])=>
      [[x,.057,0],[x,.026,s*w]]),'polished',s<0)
  }
  line(hide,[[-.33,.032,0],[-.078,.032,0]],.024,'iron')
  line(brass,[[-.081,.038,-.115],[-.099,.038,0],[-.081,.038,.115]],.02)
  for(const x of [-.289,-.27,-.142,-.123]){
    put(gilt,new LatheGeometry([new Vector2(.027,-.005),new Vector2(.027,.005)],10)
      .rotateZ(half).translate(x,.032,0),'brass')
  }
  jewel(brass,-.323,.038,0,.036,.034,.04,'brass')
}

const makers=new Map([[604,crystal],[545,heater],[576,leggings],[760,gem],[542,helm],[666,mantle],[594,dagger]])
// Three pairs of small items occupy exactly the same original tile.
// Separate just their presentation and the matching pick volumes.
export function hoardOffset({shape,x,y,z}){
  if(z!==0)return
  if(x===2714&&y===883){
    if(shape===641)return [.17,.238]
    if(shape===645)return [.06,-.216]
  }
  if(x===2712&&(y===882||y===884)){
    if(shape===760)return [.208,.062]
    if(y===884&&shape===640||y===882&&shape===644)return [-.233,-.062]
  }
}
const models=new Map()
export function treasure(b,o,objects){
  const s=o.shape,f=o.frame&31
  const make=makers.get(s)
  if(!make)return false
  const key=s*64+(s===760?f:0)*2+Number(b.near)
  if(!models.has(key)){
    const work=studio(b.near)
    make(work,f)
    models.set(key,work.parts)
  }
  const sword=s===604
  const hoard=objects&&s===666&&o.x===2716&&o.y===884&&o.z===1
  const yaw=sword||s===594?([half*1.5,half*1.5,half,0,-half][f]??half*1.5):
    s===545?[0,half/2,-half/2][f]||0:hoard?-.75:0
  // In the Deceit hoard the two footprints overlap at the same lift.
  // The glass rests across the curved plate only while both are there.
  const propped=sword&&f===0&&objects?.some(a=>a.shape===545&&a.x===o.x&&a.y===o.y&&a.z===o.z)
  const lift=hoard?-.495:sword?propped?.15:.062:0
  for(const {color,geometry,finish} of models.get(key)){
    b.primitive(geometry)(finish,color,0,lift,0,1,1,1,propped?-.127:0,0,yaw)
  }
  if(sword)b.panel('shadow',0xffffff,0,.014,0,2.37,.33,1,0,-half,yaw)
  else if(s===594)b.panel('shadow',0xffffff,0,.014,0,.93,.21,1,0,-half,yaw)
  else if(s===760)b.shade(0,0,0,.43,.43)
  else if(s===542)b.shade(0,0,0,.74,.84)
  else b.shade(0,hoard?lift:0,0,1.24,1.4)
  return true
}
