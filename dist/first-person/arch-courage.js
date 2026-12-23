import * as T from './lib/three.module.min.js'
import {pedestal} from './relics.js'

const sides=[-1,1],half=Math.PI/2,tau=Math.PI*2
const bronze=0x956037,brass=0xcf9856,gold=0xe4ba75,iron=0x343037
const ash=0x5b5351,slate=0x393643,stone=0x9a8470,ivory=0xd7b992,bone=0xc4a27b
const red=0x8c2730,marble='terfinStone'
const lathe=(outline,n)=>new T.LatheGeometry(outline.map(([r,y])=>new T.Vector2(r,y)),n)
const forms=new Map()

// Local, tapered sections following a centre line. Both the ossified
// ribs in the lower passage and their bronze counterparts in the hall
// are drawn with the same profile. Cache only these fixed carvings.
function sweep(b,key,finish,color,points,at=[0,0,0],scale=[1,1,1],yaw=0){
  if(!forms.has(key)){
    const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)))
    const steps=(points.length-1)*4,n=10
    const {normals,binormals}=path.computeFrenetFrames(steps)
    const pos=[],uv=[],idx=[]
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=path.getPoint(t),j=Math.min(points.length-2,Math.floor(i/4))
      const r=T.MathUtils.lerp(points[j][3],points[j+1][3],i/4-j)
      for(let k=0;k<=n;k++){
        const a=k*tau/n,w=r*(1+.041*Math.cos(i*1.4+a*4))
        const v=p.clone().addScaledVector(normals[i],w*Math.cos(a)).addScaledVector(binormals[i],w*Math.sin(a))
        pos.push(v.x,v.y,v.z)
        uv.push(k/n,t)
        const h=i*(n+1)+k
        if(k&&i)idx.push(h-n-2,h-n-1,h-1,h-1,h-n-1,h)
      }
    }
    const shape=new T.BufferGeometry()
    shape.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    shape.setIndex(idx)
    shape.computeVertexNormals()
    forms.set(key,shape)
  }
  b.primitive(forms.get(key))(finish,color,...at,...scale,0,0,yaw)
}

// The bronze relief above the north shutter echoes the horned skull
// embedded in the eastern approach. The shutter can sink independently.
function relief(b){
  b.rock('forged',iron,0,3.28,.61,1.09,.96,.68)
  b.rock('brass',bronze,0,3.31,.71,.94,.82,.61)
  b.rock('forged',iron,0,3.052,.938,.576,.41,.796,0,.35)
  b.rock('brass',bronze,0,3.121,.956,.522,.34,.819,0,.35)
  b.rock('brass',bronze,0,3.098,1.232,.594,.278,.297)
  for(const s of sides){
    sweep(b,'crest'+s,'brass',brass,[[s*.277,3.456,.752,.157],[s*.498,3.675,.702,.103],
      [s*.773,3.783,.627,.069],[s*.895,4.071,.513,.002]])
    b.rock('forged',iron,s*.257,3.317,.958,.248,.156,.147,s*.392,0,s*.35)
    b.ball('flame',0xff7226,s*.259,3.319,1.019,.142,.057,.047,s*.391,0,s*.32)
    b.rock('brass',gold,s*.267,3.408,.988,.392,.094,.13,s*.401,0,s*.36)
    b.rock('forged',iron,s*.121,3.14,1.351,.098,.068,.042,s*.31)
    for(let i=0;i<3;i++){
      b.rock('brass',i===1?brass:bronze,s*(.405+.036*i),3.26+i*.129,.7,
        .713,.118,.161,s*(.26+i*.196),0,s*.422)
      b.cone('brass',gold,s*.207,2.948+.054*i,1.232-i*.142,.068,i===0?.177:.095,.068,Math.PI)
    }
    for(let i=0;i<6;i++){
      const x=.647+i*.418
      b.rock('brass',bronze,s*x,3.41-i*.108,.53,1.078,.285,.22,-s*.24)
      b.rock('brass',brass,s*x,3.414-i*.108,.596,1.054,.153,.155,-s*.24)
      if(b.near)b.rock('polished',red,s*x,3.414-i*.108,.658,.212,.084,.074,-s*.24)
    }
  }
  for(let j=0;j<4;j++)b.rock('brass',brass,0,3.245+j*.102,1.06-j*.047,.168,.175,.099)
}

// A full span over the shutter, with springers set into the masonry at
// either end. No part of the ornament occupies the moving opening.
function lintel(b,lights){
  for(const s of sides){
    b.block('stone',slate,s*2.678,2.956,0,1.35,.907,.91)
    b.box('masonry',ash,s*2.316,1.263,.44,.596,2.52,.406)
    for(const y of [.133,2.32]){
      b.tower('brass',bronze,s*2.337,y,.557,.629,.178,.538)
      b.tower('brass',brass,s*2.337,y+.086,.557,.657,.037,.571)
    }
    for(let i=0;i<7;i++){
      const x=(i+.5)*.379
      const y=2.564+.48*Math.cos(.59*x)
      b.box('masonry',i%2?slate:ash,s*x,y+.217,0,.412,.487,1.046,-s*.281*Math.sin(.59*x))
      b.block('brass',bronze,s*x,y+.055,.544,.41,.092,.075,-s*.281*Math.sin(.59*x))
    }
  }
  b.block('stone',ash,0,4.19,0,7.8,1.68,.924)
  b.block('forged',iron,0,2.752,0,4.056,.481,.708)
  relief(b)
  lights.push([...b.point(0,3.15,1.75),1.65])
}

let capital
function column(b,color,outside=false){
  const h=outside?2.5:3.72
  b.shade(0,0,0,3.391,3.258)
  b.cylinder(marble,color,0,h*.5,0,1.076,h-.536,1.076)
  if(!outside)b.block('stone',ash,0,4.268,0,1.718,1.198,1.718)
  capital??=lathe([[.522,0],[.554,.092],[.686,.157],[.714,.239],[.708,.274],[.786,.325]],24)
  for(const s of sides){
    const edge=s<0?0:h
    b.box('masonry',outside?ivory:stone,0,edge-.086*s,0,1.808,.178,1.808)
    b.block('brass',bronze,0,edge-.196*s,0,1.66,.047,1.66)
    b.primitive(capital)(marble,outside?ivory:ash,0,edge-.533*s,0,1,1,1,s<0?Math.PI:0)
    for(const [offset,rise,w] of [[.289,.049,1.494],[.53,.068,1.211],[.619,.026,1.121]])
      b.cylinder('brass',offset>.5?brass:bronze,0,edge-offset*s,0,w,rise,w)
  }
  if(!b.near)return
  for(let i=0;i<16;i++){
    const a=i*tau/16,x=Math.sin(a),z=Math.cos(a)
    b.tower(marble,color,.521*x,h*.5,.521*z,.095,h-1.128,.095)
    for(const s of sides){
      const y=(s===1?h:0)-s*.749
      b.rock('brass',bronze,x*.564,y,z*.564,.145,.383,.049,0,0,a)
      b.rock('brass',brass,x*.577,y,z*.577,.082,.263,.066,0,0,a)
    }
  }
}

function arcade(b){
  for(const s of sides){
    for(let j=0;j<6;j++){
      const x=(j+.5)*.42,y=3.655-.11*x*x,a=-s*Math.atan(.22*x)
      b.box('masonry',j%2?slate:ash,s*x,y,0,.473,.376,.943,a)
      b.block('brass',bronze,s*x,y-.091,.483,.481,.074,.068,a)
    }
  }
  b.rock('forged',iron,0,3.543,.492,.832,.915,.415)
  b.rock('brass',brass,0,3.542,.646,.574,.684,.199)
  b.rock('polished',red,0,3.526,.706,.411,.483,.142)
}

// Frames 13 and 17 are paired stone sentinels in the open court, not
// the speaking figure in the castle. Their plinths occupy just one cell.
let greave,cuirass,helm
function sentinel(b){
  greave??=lathe([[.079,0],[.072,.063],[.084,.181],[.107,.265],[.114,.353],[.097,.38]],12)
  cuirass??=lathe([[.216,0],[.269,.061],[.249,.147],[.205,.189],[.227,.276],
    [.299,.422],[.304,.523],[.253,.59],[.139,.652]],20)
  helm??=lathe([[.101,0],[.151,.039],[.169,.192],[.151,.272],[.116,.331],[.045,.368],[0,.379]],24)
  const chisel=0x98918a,light=0xc6b9a7,dark=0x575358
  b.shade(0,0,0,1.352,1.362)
  b.box(marble,dark,0,.071,0,.958,.142,.961)
  b.tower(marble,chisel,0,.191,0,.898,.127,.895)
  b.block('brass',bronze,0,.251,0,.778,.028,.765)
  b.box(marble,light,0,.293,0,.837,.058,.811)
  for(const s of sides){
    const z=.057*s
    b.ball(marble,chisel,s*.159,.394,z+.055,.186,.163,.352,0,.139,s*.21)
    b.primitive(greave)(marble,chisel,s*.158,.414,z,1,1,1.11,-s*.028,-z)
    b.ball(marble,dark,s*.142,.836,z,.214,.216,.222)
    b.rock(marble,light,s*.143,.842,z+.087,.199,.213,.122)
    b.ball(marble,chisel,s*.119,1.042,z*.5,.248,.524,.253,-s*.129,z)
    b.ball(marble,chisel,s*.315,1.574,0,.169,.426,.192,s*.19)
    b.ball(marble,dark,s*.354,1.423,0,.182,.176,.19)
    b.ball(marble,light,s*.336,1.284,.096,.146,.365,.157,-s*.053,-.578)
    b.rock(marble,chisel,s*.325,1.136,.197,.132,.189,.163,-s*.151)
    for(let i=0;i<3;i++){
      b.ball(marble,i%2?chisel:light,s*(.313-i*.008),1.653+i*.069,0,.247,.13,.321)
    }
    if(!b.near)continue
    for(const y of [.536,.743])b.cylinder(marble,light,s*.158,y,z,.202,.034,.221)
    for(let i=0;i<4;i++)b.ball(marble,light,s*(.286+i*.026),1.121,.257,.029,.089,.039)
    for(let i=0;i<4;i++)b.rock(marble,light,s*(.032+i*.058),1.211,.146-.014*i,.079,.207,.095,s*.063*i)
  }
  b.primitive(cuirass)(marble,chisel,0,1.167,0,1,1,.763)
  b.cylinder(marble,dark,0,1.352,0,.469,.071,.377)
  b.rock(marble,light,0,1.617,.212,.172,.267,.085)
  b.rock('brass',bronze,0,1.613,.248,.093,.142,.046)
  b.cylinder(marble,dark,0,1.846,0,.254,.163,.252)
  b.cylinder(marble,light,0,1.829,0,.359,.046,.342)
  b.primitive(helm)(marble,chisel,0,1.887,0,1,1,1.069)
  b.ball(marble,iron,0,2.059,.144,.274,.051,.085)
  b.rock(marble,light,0,2.112,.159,.367,.063,.113)
  b.rock(marble,light,0,2.019,.181,.061,.189,.07)
  b.ball(marble,light,0,2.174,-.029,.062,.263,.34,0,.127)
  if(!b.near)return
  for(const s of sides){
    b.rock(marble,light,s*.105,1.992,.133,.125,.159,.074,-s*.28,0,s*.523)
    for(let i=0;i<3;i++)b.rock(marble,dark,s*(.071+i*.023),1.996,.177-i*.006,.011,.064,.018,-s*.28)
  }
}

function coalBasket(b,lights,x,y,z){
  b.tower('forged',iron,x,y,z,.391,.096,.39)
  b.tower('brass',bronze,x,y+.111,z,.478,.078,.478)
  b.tower('flame',0xaf2e08,x,y+.148,z,.364,.052,.364)
  for(let i=0;i<7;i++){
    const a=i*tau/7
    b.rock(i%3?'forged':'flame',i%3?iron:0xce4216,x+.136*Math.cos(a),y+.185,z+.136*Math.sin(a),.154,.125,.147,0,a,a)
  }
  b.fire('flame',0xffa533,x,y+.172,z,1.124,1.574,1.124)
  for(const a of [0,half])b.panel('aura',0xffffff,x,y+.268,z,1.83,1.96,1,0,0,a)
  lights.push([...b.point(x,y+.45,z),3.56])
}

function hallColumn(b,lights,side,portal){
  column(b,portal?slate:stone)
  b.block('stone',ash,-side*.803,3.572,0,1.455,.583,1.16)
  b.box('masonry',slate,-side*1.117,3.299,0,1.28,.286,.922,side*.402)
  b.box('forged',iron,-side*.594,1.818,.607,.579,.977,.217,0,0,-side*.762)
  b.block('brass',bronze,-side*.674,1.605,.709,.307,.104,.544,0,.42,-side*.762)
  coalBasket(b,lights,-side*.759,1.741,.794)
  if(!b.near)return
  for(const sign of sides){
    b.rock('brass',brass,-side*.628+.183*sign,1.834,.651+sign*side*.183,.074,.856,.094)
    b.rock('polished',red,-side*.634,2.179,.662,.245,.374,.184,0,0,-side*.762)
  }
}

// Shape 418 is one long fossil in five consecutive six-tile sections.
// Its narrow end points north. Keep the floor clear along either flank,
// including the narrow route past the monolith and the two sconces.
function skull(b){
  b.shade(0,0,0,4.76,7.43)
  b.ball(marble,ash,0,.474,-1.875,.881,.854,2.45)
  b.ball(marble,ivory,0,.688,-1.229,2.847,1.478,3.209)
  b.rock(marble,bone,0,.426,.519,2.137,.943,3.799)
  b.rock(marble,ivory,0,.628,1.776,1.609,.827,1.884)
  b.ball(marble,ash,0,.301,1.967,1.456,.316,1.729)
  for(const s of sides){
    // The silhouette is hollow along the temples. The eyebrow continues
    // back into the horn and the lower jaw lies half buried in the dust.
    sweep(b,'horn'+s,marble,bone,[[s*.741,.989,-.87,.432],[s*1.382,1.146,-1.226,.301],
      [s*1.654,1.201,-1.986,.202],[s*1.53,1.228,-2.601,.121],[s*1.284,1.431,-2.826,.009]])
    sweep(b,'jaw'+s,marble,stone,[[s*1.19,.148,-.736,.286],[s*1.3,.179,.071,.164],
      [s*.782,.146,1.191,.17],[s*.563,.132,2.612,.135],[0,.145,2.741,.14]])
    sweep(b,'cheek'+s,marble,bone,[[s*1.012,.491,-1.197,.331],[s*1.436,.469,-.984,.151],
      [s*1.501,.338,-.169,.122],[s*.864,.442,.622,.19]])
    b.ball(marble,0x392822,s*1.056,.837,-.329,.809,.761,.834,-s*.351)
    b.ball(marble,0x1c1517,s*1.112,.893,-.234,.596,.528,.691)
    sweep(b,'orbit'+s,marble,bone,[[s*.82,1.039,.184,.166],[s*1.164,.682,.12,.143],
      [s*1.398,.627,-.341,.135],[s*1.441,.809,-.762,.119],[s*1.263,1.134,-.831,.108]])
    sweep(b,'brow'+s,marble,ivory,[[s*1.117,.934,-1.056,.228],[s*1.28,1.203,-.695,.172],
      [s*.894,1.242,-.141,.164],[s*.768,.823,.563,.204],[s*.415,.87,1.457,.122]])
    b.ball(marble,0x513524,s*.342,.829,2.163,.281,.139,.536,-s*.284,.51,-s*.142)
    b.rock(marble,bone,s*.316,.688,2.587,.73,.523,.559,s*.248,.186)
    for(let i=0;i<(b.near?9:4);i++){
      const z=2.532-i*.214,fang=i===2
      b.cone(marble,ivory,s*(.551+i*.039),.346,z,.129,fang?.445:.218,.138,Math.PI+s*.179,.18)
      if(i%3!==1)b.cone(marble,bone,s*(.594+i*.044),.237,z-.08,.137,.181,.116,-s*.18)
    }
  }
  b.rock(marble,stone,0,.143,2.719,.738,.319,.394)
  if(!b.near)return
  for(let i=-3;i<=3;i++){
    if(i===-2)continue
    b.cone(marble,i%2?bone:ivory,.139*i,.361,.04*Math.cos(i)+2.661,.102,
      .167+.063*Math.sin(3.634*i),.109,Math.PI+.123*Math.sin(i))
  }
  for(let j=0;j<8;j++){
    const z=-2.126+.437*j
    b.rock(marble,ivory,0,1.261+.105*Math.sin(j*.689)-.085*Math.max(0,j-4),z,.543,.299,.762,.06,.133)
  }
}

function vertebrae(b,section){
  b.shade(0,0,0,section>1?3.01:4.326,7.05)
  for(let j=0;j<4;j++){
    const number=section*4+j
    const z=2.25-1.5*j,size=1-.049*number,x=.365*Math.sin(number*.511)
    const w=.276+.753*size,y=section<2?.166+.469*size:w*.381
    b.ball(marble,stone,x,y,z,w*.877,w*.844,number===15?1.493:2.147)
    b.cylinder(marble,bone,x,y,z,w,1.196,w*.897,0,half)
    for(const s of sides){
      b.ball(marble,ivory,x,y,z+s*.463,w*1.163,w*.932,.418)
      b.rock(marble,bone,x+s*.522*w,y+.215*w,z,.693*w,.467*w,.622,s*.383,.282)
      if(section<2){
        const r=1-.064*number
        sweep(b,'rib'+s,marble,j%2?bone:ivory,[[s*.238,0,.04,.167],[s*.914,.213,.056,.145],
          [s*1.442,.214,.157,.129],[s*1.687,-.213,.417,.087],[s*1.566,-.734,.631,.048]],
          [x,y,z],[r,r,r])
      }else{
        const u=s*(1.14+.198*Math.sin(number*4+s)),a=-s*(.42+.414*Math.sin(j*3))
        b.rock(marble,stone,u,.058,z,.27,.192,1.118,0,0,a)
        if(b.near)b.rock(marble,bone,u-.31*Math.sin(a),.089,z-.31*Math.cos(a),.343,.225,.44,.172,0,a)
      }
    }
    b.rock(marble,ivory,x,y+w*.452,z-.179,w*.516,w*.761,1.067,.114,.57)
  }
}

function broken(b,o){
  const tint=o.frame===3?ash:stone
  b.shade(0,0,0,2.549,2.457)
  b.box('masonry',ash,0,.093,0,1.732,.203,1.732,0,0,.087)
  b.tower(marble,tint,0,.255,0,1.38,.155,1.38)
  b.cylinder(marble,stone,0,.382,0,1.219,.112,1.219)
  b.cylinder(marble,tint,0,.602,0,1.053,.354,1.053,0,.067)
  for(let j=0;j<11;j++){
    const angle=tau*j/11,high=.169+.337*Math.cos(angle*3+o.frame)**2
    b.rock(marble,j%2?tint:stone,.378*Math.cos(angle),.773,.378*Math.sin(angle),.397,high,.416,
      .18*Math.sin(j),.171*Math.cos(j),angle)
    if(!b.near)continue
    b.rock(marble,tint,.818*Math.cos(angle),.222,.816*Math.sin(angle),.218,.184,.232,j*.541,j*.82,j)
  }
  b.rock(marble,tint,0,.834,0,.591,.315,.692,.134)
}

// The stones form the outer lip of the nest. Put shards around the
// edges of the actual cells, leaving the ground and the centre of each
// cell unobscured for the gem if the player declines to take it.
function nestStones(b,o){
  const u=o.x-2311.5,v=o.y-1498.5,a=Math.atan2(u,v),count=b.near?22:7
  const k=lip.findIndex(([x,y])=>x===o.x&&y===o.y)
  // Divide the lip halfway between each pair of stones. Crossing the
  // angle seam at north must never sweep a full circle of extra shards.
  const between=([x,y])=>{
    const diff=Math.atan2(x-2311.5,y-1498.5)-a
    return .5*Math.atan2(Math.sin(diff),Math.cos(diff))
  }
  const start=between(lip[(k+lip.length-1)%lip.length]),end=between(lip[(k+1)%lip.length])
  for(let i=0;i<count;i++){
    const t=a+start+(end-start)*(i+.5)/count
    const r=2.951+.257*Math.cos(i*4+o.frame)+.071*Math.sin(i*8)
    const size=.251+.101*Math.sin(3*i+o.x),x=r*Math.sin(t)-u,z=r*Math.cos(t)-v
    if(Math.hypot(x-Math.round(x),z-Math.round(z))<.176)continue
    b.rock(marble,i%3?stone:ash,x,.019,z,size,.069,.184,0,0,t+.247)
    if(b.near&&i%3===0)b.rock(i%2?'brass':marble,i%2?brass:ivory,x,.033,z,.164,.051,.103,0,0,t)
  }
}

function ashRim(b,hot){
  b.shade(0,0,0,2.49,2.49)
  if(!b.near)return
  for(let j=0;j<18;j++){
    const a=j*2.4,r=.711+.171*Math.sin(8*a)
    const x=r*Math.sin(a),z=r*Math.cos(a)
    b.rock('plaster',j%2?iron:ash,x,.011,z,.126,.042,.253,0,0,a)
    if(hot&&j%3===0)b.rock('flame',0xb93708,x,.031,z,.033,.017,.101,0,0,a)
  }
}

// Shape 188/1 is an eight-square black rug with a double gold key.
// Lay the weave just above the floor and keep all trim in its footprint.
function rug(b){
  const thread=(color,x,z,w,d,y,angle=0)=>b.panel('linen',color,x,y,z,w,d,1,0,-half,angle)
  thread(0x231c24,0,0,7.99,7.99,.012)
  for(const s of sides){
    for(const [r,w,color] of [[3.698,.551,bronze],[3.698,.421,red],[3.94,.055,gold],
      [3.399,.055,brass],[3.255,.045,bronze]]){
      const level=color===bronze?.015:.017
      thread(color,s*r,0,w,r*2+w,level)
      thread(color,0,s*r,r*2-w,w,level)
    }
    for(let j=-9;j<=9;j++){
      const p=j*.369
      for(const [width,color,h] of [[.218,brass,.021],[.102,iron,.023]]){
        thread(color,s*3.698,p,width,width,h,half*.5)
        thread(color,p,s*3.698,width,width,h,half*.5)
      }
    }
  }
  for(const [width,color,y] of [[4.16,bronze,.015],[4.02,0x25171c,.017],[3.62,red,.019],[3.44,0x261921,.021]]){
    thread(color,0,0,width,width,y,half*.5)
  }
  if(!b.near)return
  // Paired wings, worked in tarnished gold thread.
  for(const s of sides){
    for(const t of sides){
      thread(bronze,s*2.46,t*2.46,.877,.877,.023,half*.5)
      thread(red,s*2.46,t*2.46,.691,.691,.025,half*.5)
      thread(brass,s*2.46,t*2.46,.207,.207,.028,half*.5)
    }
    for(let i=0;i<7;i++){
      const x=s*(.413+i*.178),z=-.24+i*.064
      thread(bronze,x,z,.179,1.492-i*.101,.024,-s*(.466+i*.038))
      thread(gold,x,z,.066,1.311-i*.089,.026,-s*(.466+i*.038))
    }
  }
  thread(bronze,0,0,.794,.794,.027,half*.5)
  thread(red,0,0,.651,.651,.029,half*.5)
  thread(gold,0,0,.32,.32,.032,half*.5)
}

// The south row of 750s overlaps the preceding row by two tiles.
// Trim it at the edge of the central 189/13 slab. In particular the
// carpet at 2249,1626 must not cover the exchange tile at 2248,1623.
const exchangeCarpet=[[2245,1620,16],[2249,1620,26],[2253,1620,17],[2245,1624,25],
  [2253,1624,24],[2245,1626,18],[2249,1626,29],[2253,1626,19]]
function exchangeWeave(b,o){
  const side=Math.sign(o.x-2249),end=Math.sign(o.y-1624),depth=end===1?2:4
  b.origin(o.x-1.5,0,o.y-(depth-1)*.5)
  const patch=(color,x,y,z,w,d,yaw=0)=>b.panel('linen',color,x,y,z,w,d,1,0,-half,yaw)
  patch(0x761622,0,.012,0,4,depth)
  for(const [edge,width,color] of [[.045,.09,brass],[.256,.267,0x38131a],[.421,.048,brass],[.491,.017,gold]]){
    if(side)patch(color,side*(2-edge),.015,0,width,depth)
    if(end)patch(color,0,.017,end*(depth*.5-edge),4,width)
  }
  if(!b.near)return
  for(let i=0;i<12;i++){
    const p=(i+.5)/3
    for(const [w,tint,h] of [[.144,brass,.019],[.08,red,.021]]){
      if(end)patch(tint,p-2,h,end*(depth*.5-.257),w,w,half*.5)
      if(side&&p<depth&&(!end||p>.34&&p<depth-.34))patch(tint,side*1.743,h,p-depth*.5,w,w,half*.5)
    }
  }
  // A low-contrast repeat in the red field of the original carpet.
  for(let i=0;i<8;i++)for(let j=0;j<depth*2;j++){
    const x=i*.5-1.75,z=j*.5-depth*.5+.25
    if(x*side>1.46||end*z>depth*.5-.54)continue
    patch(0x8d2631,x,.014,z,.263,.263,half*.5)
    patch(0x61141d,x,.016,z,.137,.137,half*.5)
  }
}

// Keep the outer slab on the fixed floor's centre. The inset and the
// north-facing crystal motif belong to the single tile checked by 070c.
function offeringSlab(b){
  b.block(marble,0x292932,0,-.018,0,4,.048,4)
  for(const s of sides){
    for(const r of [1.871,1.935]){
      b.block('brass',bronze,0,.007,s*r,r*2+.023,.004,.023)
      b.block('brass',bronze,s*r,.007,0,.023,.004,r*2-.023)
    }
    for(const t of sides)b.block('brass',brass,s*1.781,.009,t*1.781,.081,.004,.081,0,0,half*.5)
  }
  b.origin(2248,0,1623)
  // Concentric stone, bronze and enamel set into the floor. Adjacent
  // annuli share a rim, so they don't require overlapping floor decals.
  function band(inner,outer,h,material,tint){
    if(!forms.has(outer))forms.set(outer,new T.RingGeometry(inner,outer,64))
    b.primitive(forms.get(outer))(material,tint,0,h,0,1,1,1,0,-half)
  }
  band(0,.347,.013,'polished',0x112330)
  band(.347,.359,.016,'brass',gold)
  band(.359,.405,.015,marble,slate)
  band(.405,.439,.016,'brass',brass)
  band(.439,.482,.014,'forged',iron)
  band(.482,.494,.016,'brass',gold)
  band(.494,.541,.013,'polished',slate)
  if(b.near)for(let i=0;i<32;i++){
    const a=i*tau/32
    b.panel('brass',gold,.378*Math.sin(a),.019,.378*Math.cos(a),.018,.019,1,0,-half,a+half*.5)
  }
  for(let j=0;j<8;j++){
    const a=j*tau/8,r=.586
    b.panel('brass',brass,r*Math.sin(a),.016,r*Math.cos(a),.077,.077,1,0,-half,a+half*.5)
    b.panel('polished',0x2b7b89,r*Math.sin(a),.019,r*Math.cos(a),.042,.042,1,0,-half,a+half*.5)
  }
  // The glass sword is a flat, two-tone enamel emblem. Tilt it so the
  // brass hilt remains visible alongside the interaction prompt.
  function enamel(key,tint,points){
    if(!forms.has(key)){
      const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
      forms.set(key,new T.ShapeGeometry(shape))
    }
    b.primitive(forms.get(key))('flame',tint,0,.024,0,1,1,1,0,-half,-.707)
  }
  for(const s of sides){
    enamel('facet'+s,s===1?0x76ddfd:0x396b96,[[0,.336],[s*.041,.238],[s*.047,-.047],
      [s*.035,-.082],[0,-.082]])
    enamel('quillon'+s,0xc78936,[[0,-.082],[s*.106,-.082],[s*.167,-.051],[s*.147,-.109],
      [s*.031,-.132],[0,-.132]])
  }
  enamel('grip',0x855328,[[-.023,-.132],[.023,-.132],[.019,-.248],[-.019,-.248]])
  enamel('finial',0xdf9945,[[-.019,-.248],[.019,-.248],[.039,-.278],[0,-.325],[-.039,-.278]])
  const a=-.707
  b.panel('flame',0x5292aa,Math.sin(a)*.164,.026,Math.cos(a)*.164,.023,.014,1,0,-half,a)
  b.panel('polished',0x217e93,Math.sin(a)*.104,.026,Math.cos(a)*.104,.042,.042,1,0,-half,a+half*.5)
}

let crystal,shell
function exchangeOrb(b){
  // The blue inclusions are embedded in a single painted surface under
  // a smooth glass shell. Its dimensions follow the ordinary 729 globe.
  if(!crystal){
    crystal=new T.SphereGeometry(.262,48,32)
    const p=crystal.attributes.position,c=new T.Color(),paint=[]
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const wave=Math.sin(x*28+z*11)+.46*Math.sin(z*63-y*29)+.26*Math.cos(84*x+114*y)
      const mist=Math.pow(.5+.5*Math.sin(y*35+wave),3)
      const inner=.71*Math.max(0,1-6.3*Math.abs(y))+.26*mist
      c.setRGB(.007+.048*inner,.044+.216*inner,.162+.448*inner)
      paint.push(...c.toArray())
    }
    crystal.userData.bakedPaint=true
    crystal.setAttribute('color',new T.Float32BufferAttribute(paint,3))
    shell=new T.SphereGeometry(.284,36,24)
  }
  b.shade(0,0,0,.847,.846)
  b.cylinder('forged',iron,0,.037,0,.537,.074,.537)
  b.cylinder('brass',brass,0,.084,0,.491,.024,.491)
  b.tower(marble,slate,0,.119,0,.364,.054,.364)
  b.ring('brass',gold,0,.139,0,.472,.472,.253,0,half)
  b.primitive(crystal)('flame',0xffffff,0,.392,0,1,1)
  b.primitive(shell)('caseGlass',0xafdbff,0,.392,0,1,1)
  for(let i=0;i<3;i++){
    const a=i*tau/3+Math.PI
    sweep(b,'cradle','brass',brass,[[0,.055,.165,.039],[0,.121,.267,.032],
      [0,.241,.269,.024],[0,.297,.257,.01]],[0,0,0],[1,1,1],a)
    b.ball('brass',gold,.276*Math.sin(a),.269,.276*Math.cos(a),.067,.067,.067)
  }
}

// Echo the hall's horned lintel on the four recessed corners of the
// shrine. Nothing projects through the top where the real wedge sits.
function couragePedestal(b){
  pedestal(b,false)
  for(const s of sides)for(const t of sides){
    const x=s*.831,z=t*.831
    b.tower('forged',iron,x,.487,z,.198,.418,.198)
    b.tower('polished',red,x,.487,z,.203,.271,.203)
    for(const y of [.309,.656]){
      b.tower('brass',bronze,x,y,z,.244,.07,.244)
      b.tower('brass',gold,x,y,z,.246,.018,.246)
    }
    if(!b.near)continue
    const yaw=Math.atan2(s,t)
    for(const d of sides){
      sweep(b,'corner-horn','brass',brass,[[0,.38,.09,.024],[.063,.46,.101,.022],
        [.058,.537,.107,.016],[.032,.594,.108,.002]],[x,0,z],[d,1,1],yaw)
    }
    b.rock('polished',ivory,x+s*.08,.482,z+t*.08,.072,.107,.072)
  }
}

const columns=[
  [2213,1634,4],[2219,1634,4], // arrival
  [2309,1475,4],[2315,1475,4], // gate beyond the shutter
  [2309,1491,0],[2315,1517,0],[2309,1523,0],[2315,1523,0]
]
const court=[[2309,1563],[2315,1563],[2299,1573],[2325,1573],[2299,1579],[2325,1579],[2309,1589],[2315,1589]]
const guards=[[2312,1559,13],[2306,1573,13],[2319,1573,13],[2306,1579,17],[2319,1579,17],[2313,1593,17]]
const ruins=[[2315,1491,9],[2313,1494,8],[2309,1517,3],[2310,1518,6],[2312,1520,9],[2351,1576,9],[2349,1578,0]]
const lip=[[2310,1496,6],[2312,1496,8],[2314,1497,10],[2314,1498,7],[2314,1499,9],
  [2313,1500,4],[2312,1501,0],[2310,1501,3],[2309,1500,1],[2309,1498,2]]
const embers=[[2305,1494],[2316,1496],[2302,1497],[2299,1500],[2319,1500],[2295,1502],[2323,1503],[2327,1505]]
const matching=(list,o)=>list.some(([x,y,f])=>x===o.x&&y===o.y&&(f===undefined||f===o.frame))

export function courageProp(b,o,lights){
  const {shape:s,frame:f,x,y}=o
  if(x<2208||x>2351||y<1475||y>1665||o.actor)return false
  if(s===718&&x===2312&&y===1576&&o.z===1&&f===0){
    couragePedestal(b)
    return true
  }
  if(s===955&&x===2311&&y===1575&&o.z===3&&f===9){
    // Light the existing portable model and the inlay beneath it.
    // Picking it up removes both the object and its reflected light.
    lights.push([...b.point(0,.86,.22)])
    return false
  }
  if(s===729&&x===2248&&y===1619&&f===0&&o.z===2){
    exchangeOrb(b)
    return true
  }
  if(o.z!==0)return false
  // This particular 152/0 is a blank backing at the mouth of the
  // western passage. It has neither a stone face nor a collision hull.
  if(s===152&&f===0&&x===2271&&y===1535&&!o.solid)return true
  if(s===189&&f===13&&x===2249&&y===1624)offeringSlab(b)
  else if(s===750&&matching(exchangeCarpet,o))exchangeWeave(b,o)
  else if(s===718&&x===2248&&y===1619&&f===0){
    pedestal(b,false)
    for(const s of sides)for(const t of sides){
      b.tower(marble,slate,.825*s,.473,.825*t,.136,.428,.136)
      for(const y of [.297,.67])b.tower('brass',brass,.825*s,y,.825*t,.171,.038,.171)
    }
  }else if(s===687&&matching(columns,o)){
    const west=x===2213||x===2309
    hallColumn(b,lights,west?-1:1,f===4)
    if(west&&(f===4||y===1523)){
      b.origin(x+2.5,0,y-.5)
      arcade(b)
    }
  }else if(s===854&&matching(guards,o)){
    const facing=x===2306?half:x===2319?-half:f===17?Math.PI:0
    b.origin(x,0,y,facing)
    sentinel(b)
  }else if(s===687&&f===3&&matching(court,o))column(b,red,true)
  else if(s===544&&matching(ruins,o))broken(b,o)
  else if(s===253&&f===1&&x===2309&&y===1486){
    b.origin(2311.5,0,1486)
    lintel(b,lights)
    b.origin(2307.5,0,1486)
    // This wall is still handled by the regular wall builder.
    return false
  }else if(s===418&&x===2344&&[6,5,4,3,1][(y-1583)/6]===f&&f!==undefined){
    // The batch builder normally turns the longest side onto local X.
    // The fossil follows local Z from the northern tail to the skull.
    b.origin(x-1.5,0,y-2.5)
    if(f===1)skull(b)
    else vertebrae(b,f-3)
  }else if(s===188&&f===1&&x===2219&&y===1643)rug(b)
  else if(s===331&&matching(lip,o))nestStones(b,o)
  else if(s===168&&f===23){
    if(matching(embers,o))ashRim(b,true)
    else if(x>=2232&&x<=2246&&y>=1654&&y<=1665)ashRim(b,false)
    else return false
  }else return false
  return true
}
