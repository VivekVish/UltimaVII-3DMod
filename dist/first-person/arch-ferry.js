import * as T from './lib/three.module.min.js'

// The flat-bottomed Misty Channel ferry loads from either end. Leave the
// boarding lanes clear, including the two tiles between the rows of seats.
const sides=[-1,1],half=Math.PI/2
const tar=0x282431,oak=0x815337,edge=0x443a36,iron=0x42404a
const gold=0xb99155,bronze=0x796043,verdigris=0x42706b,glow=0x50deff
function rod(b,a,c,width,tint,finish='wood',taper=false){
  const dx=c[0]-a[0],dy=c[1]-a[1],dz=c[2]-a[2]
  const draw=taper?b.cone:b.cylinder
  draw(finish,tint,(a[0]+c[0])/2,(a[1]+c[1])/2,(a[2]+c[2])/2,
    width,Math.hypot(dx,dy,dz)+width*.08,width,Math.atan2(Math.hypot(dx,dz),dy),0,Math.atan2(dz,-dx))
}

function planking(b,f,tail){
  const side=f&2?1:-1
  b.block('wood',tar,0,.036,0,4,.73,4)
  for(let i=0;i<10;i++){
    const seam=((i*13+f)%9-4)*.375,z=(i-4.5)*.4
    const grain=[0x805139,0x936343,0x855741,0x8d5e40,0x92694f]
    b.block('wood',grain[(i+f)%5],seam/2-1,.45,z,seam+1.99,.1,.392)
    b.block('wood',grain[(i+f+3)%5],seam/2+1,.45,z,1.99-seam,.1,.392)
    if(b.near)for(const s of sides)b.block('iron',iron,seam+.075*s,.501,z,.032,.006,.032)
  }
  for(const y of [-.185,.065,.315])
    b.block('wood',y===.065?edge:tar,0,y,side*2,4,.234,.18)
  b.block('wood',oak,0,.49,side*1.87,4,.119,.41)
  b.block('brass',bronze,0,.32,side*2.099,4,.044,.028)
  for(const x of [-1.5,.5]){
    b.box('wood',edge,x,.022,side*2.08,.16,1,.143)
    b.block('forged',iron,x,.372,side*2.088,.18,.135,.158)
    b.ball('brass',gold,x,.375,side*2.17,.062,.062,.053)
    if(b.near){
      b.ring('brass',bronze,x,.106,side*2.18,.226,.243,.217)
      b.cylinder('forged',iron,x,.196,side*2.15,.071,.105,.071,0,half)
    }
  }
  const end=f&1?tail?1:0:-1
  if(!end)return
  b.block('wood',edge,end*1.904,.269,0,.192,.475,4)
  for(const s of sides)b.block('brass',bronze,end*1.996,.385,s*1.1,.022,.175,.106)
}

function light(b){
  b.tower('forged',iron,0,1.02,0,.348,.09,.348)
  b.tower('flame',glow,0,1.238,0,.231,.368,.231)
  for(const x of sides)for(const z of sides)b.block('brass',bronze,x*.103,1.238,z*.103,.035,.388,.035)
  b.tower('brass',bronze,0,1.427,0,.354,.058,.354)
  b.spire('iron',verdigris,0,1.53,0,.362,.184,.362)
  b.ring('brass',gold,0,1.659,0,.114,.136,.158,0,0,half)
}

function railing(b,o,guide){
  if(o.shape===420){
    b.box('wood',edge,0,.5,0,.239,1,.239)
    for(const y of [.08,.78,.94])b.block('forged',iron,0,y,0,.259,.063,.259)
    b.box('brass',bronze,0,1.014,0,.284,.064,.284)
    if(o.x===guide.x-8||o.x===guide.x+7)light(b)
    return
  }
  b.box('wood',oak,0,.864,0,2.78,.122,.158)
  if(!b.near)return
  for(let i=0;i<6;i++){
    const p=j=>[(j-3)*.48,.327+(j-3)**2*.03,0]
    rod(b,p(i),p(i+1),.049,0x978464)
    if(i===3)b.ring('brass',bronze,0,.258,0,.185,.202,.185)
  }
}

function bench(b,o){
  const back=o.frame===0?1:-1
  b.shade(0,0,0,1.37,1.14)
  for(const s of sides){
    for(const t of sides)b.box('wood',edge,s*.335,.234,t*.284,.109,.465,.113)
    b.box('wood',edge,s*.335,.735,back*.35,.102,.855,.109)
    b.tower('brass',bronze,s*.335,1.162,back*.35,.145,.082,.145)
  }
  b.box('wood',oak,0,.444,0,.912,.117,.867)
  for(const y of [.78,1.016])b.box('wood',oak,0,y,back*.35,.619,.191,.099)
  if(b.near)for(const s of sides)for(const y of [.78,1.016])
    b.cylinder('brass',bronze,s*.263,y,back*.35,.048,.122,.048,0,half)
}

// Shape 888/1 stands on both piers. The large brass bell and looping
// pipe distinguish the call horn from an ordinary inventory horn.
function horn(b){
  b.shade(0,0,0,2.61,.825)
  b.box('wood',edge,0,.08,0,2.397,.153,.49)
  for(const s of sides){
    b.box('wood',oak,s*.742,.345,0,.148,.551,.171)
    b.block('brass',bronze,s*.742,.53,0,.201,.104,.207)
  }
  const line=[[-1.08,.781],[-.962,.704],[-.65,.676],[.405,.676],[.556,.584],[.563,.393],[.428,.295],
    [-.41,.295],[-.536,.40],[-.53,.49],[-.382,.562],[.286,.562],[.657,.641],[.881,.641]]
  for(let i=1;i<line.length;i++)rod(b,[...line[i-1],0],[...line[i],0],i>10?.129:.079,gold,'brass')
  b.cylinder('brass',gold,-1.091,.781,0,.145,.092,.145,half)
  const bell=new T.LatheGeometry([[.061,.01],[.092,.171],[.169,.349],[.34,.465],[.368,.485],
    [.368,.524],[.337,.524],[.144,.364],[.07,.165],[.04,.025]].map(p=>new T.Vector2(...p)),24)
  b.primitive(bell)('brass',gold,.799,.641,0,1,1,1,-half)
  b.cylinder('iron',tar,.823,.641,0,.1,.04,.1,half)
}

// Folded wool fashioned around a tapered cowl. Cross sections vary in
// depth, throw and pleat width so the hem doesn't read as a solid cone.
function folds(rings,hood=false){
  const xyz=[],uv=[],index=[],n=48
  rings.forEach(([y,w,d,z,wrinkle],row)=>{
    for(let i=0;i<=n;i++){
      const a=i*2*Math.PI/n,h=Math.sin(7*a+.7*y)+.5*Math.sin(11*a-y)
      const r=1+wrinkle*h
      xyz.push(w*r*Math.sin(a),y+(!row&&!hood&&wrinkle ? .031*h : 0),z+d*r*Math.cos(a))
      uv.push(i/n,y)
      if(row&&i){
        const v=xyz.length/3-1,p=v-n-1
        index.push(p-1,p,v,v,v-1,p-1)
      }
    }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  if(hood)g.rotateX(-half)
  return g
}
const mantle=folds([[.061,.523,.407,-.066,.138],[.165,.469,.368,-.06,.122],
  [.451,.372,.321,-.04,.126],[.934,.293,.251,0,.101],[1.225,.309,.215,0,.074],
  [1.434,.412,.231,-.01,.09],[1.562,.413,.253,.018,.063],[1.69,.223,.205,.026,.042],[1.715,.01,.01,0,0]])
const cowl=folds([[-.226,.004,.003,0,0],[-.312,.174,.216,.017,.033],
  [-.353,.195,.242,.022,.063],[-.255,.242,.302,0,.046],[.05,.255,.307,0,.045],
  [.263,.175,.223,-.045,.028],[.35,.012,.045,-.089,0]],true)
const collar=folds([[1.486,.34,.28,.054,.057],[1.585,.449,.27,.052,.049],
  [1.663,.349,.283,.047,.074],[1.726,.198,.209,.058,.048]])
const wool=0x303240,hem=0x555561,bone=0x9d937d,voidColor=0x090913
const skull=folds([[1.708,.034,.044,.396,0],[1.717,.069,.074,.395,.022],
  [1.752,.092,.065,.383,.015],[1.769,.075,.067,.399,.011],[1.802,.07,.078,.392,.012],
  [1.832,.116,.089,.376,.013],[1.863,.113,.098,.371,.016],[1.922,.123,.115,.355,.018],
  [1.967,.123,.109,.36,.009],[2.016,.094,.093,.355,.018],[2.039,.027,.023,.352,.011]])
export function ferryman(b,rig){
  b.shade(0,0,0,2.06,1.472)
  b.primitive(mantle)('linen',wool,0,0,0,1,1,1)
  const head=rig?.head??b
  head.primitive(cowl)('linen',wool,0,1.869,.074,1,1,1)
  b.primitive(collar)('linen',0x414453,0,0,0,1,1,1)
  head.ball('linen',voidColor,0,1.869,.238,.436,.56,.346)
  if(!rig)stillFace(b)
  for(const s of sides){
    const shoulder=[s*.341,1.493,.009],elbow=[s*.462,1.092,.153]
    const hand=s===1?[.422,1.361,.445]:[-.361,1.154,.625]
    rod(b,shoulder,elbow,.282,wool,'linen')
    b.ball('linen',wool,...shoulder,.303,.294,.321)
    b.ball('linen',wool,...elbow,.256,.321,.273)
    sleeve(s===-1&&rig?rig.arm:b,s,elbow,hand,!!rig)
    rod(b,[0,1.443,.294],[s*.275,1.591,.232],.033,bronze,'brass')
  }
  b.cylinder('brass',gold,0,1.451,.277,.115,.043,.115,0,half)
  b.cylinder('iron',verdigris,0,1.451,.307,.074,.027,.074,0,half)
  const pole=y=>[.126+.219*y,y,.746-.224*y]
  rod(b,pole(.007),pole(2.678),.078,edge)
  for(const y of [.12,1.268,1.449,2.443,2.573])rod(b,pole(y),pole(y+.044),.104,bronze,'brass')
  b.ball('brass',gold,...pole(2.684),.093,.111,.093)
}

function stillFace(b){
  b.primitive(skull)('iron',bone,0,0,0,1,1,1)
  for(const s of sides){
    b.rock('iron',bone,s*.083,1.838,.433,.083,.037,.051,s*.46)
    b.ball('iron',voidColor,s*.058,1.882,.453,.094,.068,.042,s*.31)
    b.ball('flame',glow,s*.058,1.882,.474,.014,.017,.012)
    b.rock('iron',bone,s*.055,1.914,.451,.116,.031,.039,s*.277)
    b.ball('iron',voidColor,s*.01,1.828,.468,.022,.048,.018,s*.246)
  }
  b.ball('iron',voidColor,0,1.776,.465,.147,.04,.021)
  for(let i=-4;i<=4;i++)for(const s of sides)
    b.block('iron',i%3?bone:0xb7ae96,i*.0131,1.776+s*.009,.476-i*i*.00077,.011,.014,.008)
}
function sleeve(b,s,elbow,hand,animated){
    const cuff=hand.map((v,i)=>v*.74+elbow[i]*.26)
    rod(b,elbow,cuff,.274,wool,'linen')
    rod(b,cuff,hand,.077,bone,'iron')
    const rim=d=>cuff.map((v,i)=>(1-d)*v+d*hand[i])
    rod(b,cuff,rim(.13),.299,hem,'linen')
    rod(b,rim(.12),rim(.19),.281,bronze,'brass')
    rod(b,rim(.17),rim(.23),.261,voidColor,'linen')
    if(animated)return
    b.ball('iron',bone,...hand,.136,.062,.123)
    for(let i=0;i<4;i++){
      const x=hand[0]+(i-1.5)*.032,y=hand[1],z=hand[2]
      const a=[x,y,z+.033],joint=[x,y+.004,z+.091],tip=[x,y+.04,z+.117]
      rod(b,a,joint,.024,bone,'iron')
      rod(b,joint,tip,.021,bone,'iron')
    }
    rod(b,[hand[0]-s*.048,hand[1],hand[2]],[hand[0]-s*.087,hand[1]+.051,hand[2]+.068],.028,bone,'iron')
}

export function ferryPart(b,o,guide){
  switch(o.shape){
    case 402:planking(b,o.frame,guide&&o.x===guide.x+7);break
    case 888:horn(b);break
    case 155:if(!o.animated)ferryman(b);break
    case 378:case 420:railing(b,o,guide);break
    case 292:bench(b,o);break
  }
}
