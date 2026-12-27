import * as T from './lib/three.module.min.js'
import {displayLens} from './museum-lens.js'
import {museumSculpture} from './arch-museum-sculpture.js'

const half=Math.PI/2,turn=half*4,sides=[-1,1]
const {sin,cos,hypot}=Math
const brass=0xb7803e,gold=0xeec57a,walnut=0x56352a,dark=0x28202b,navy=0x172750
const marble='terfinStone',cream=0xe3dac4,slate=0x394456

// Each exhibit is one solid object, three lifts high. The setting and
// lens leave together when the object is picked up. A normal dropped lens
// elsewhere uses the portable model in arch-props.
function stand(b,violet){
  const color=violet?0x65204d:navy,gem=violet?0xc686de:0x6c9bf5
  b.shade(0,.016,0,1.33,1.26)
  b.tower(marble,slate,0,.064,0,.98,.128,.94)
  b.tower('brass',brass,0,.139,0,.924,.033,.89)
  b.tower(marble,cream,0,.175,0,.82,.042,.79)
  b.tower('polished',color,0,.291,0,.724,.205,.724)
  b.tower('brass',brass,0,.391,0,.811,.029,.811)
  b.tower(marble,slate,0,.449,0,.941,.089,.941)
  b.tower('brass',gold,0,.493,0,.912,.017,.912)
  b.tower('linen',color,0,.506,0,.866,.008,.866)
  b.cylinder('brass',brass,0,.527,0,.216,.035,.216)
  b.ring('brass',gold,0,.553,0,.188,.188,.108,0,half)
  for(let i=0;i<8;i++){
    const a=turn*i/8,h=a+half*.25
    b.cylinder('brass',gold,.361*sin(a),.288,.361*cos(a),.029,.187,.029)
    b.block('brass',brass,.339*sin(h),.285,.339*cos(h),.09,.09,.015,half*.5,0,h)
    if(b.near)b.rock('polished',gem,.35*sin(h),.285,.35*cos(h),.057,.057,.028,0,0,h)
  }
  // Two gilt arms cradle the disc, leaving both optical surfaces clear.
  for(const s of sides){
    const a=s*.279
    b.tower('brass',brass,a,.531,0,.123,.042,.123)
    b.cylinder('brass',brass,a,.692,0,.028,.31,.028)
    b.ball('brass',gold,a,.842,0,.073,.073,.095)
    if(b.near)for(const h of [.572,.613,.786])
      b.cylinder('brass',gold,a,h,0,.045,.016,.045)
  }
  displayLens(b,Number(violet))
}

// Brass spandrels follow the glazing. The trim stays outside the lens's
// tile, so the opening remains a window even after the exhibit is gone.
function surround(b,x){
  b.origin(x,0,1312.423)
  for(const s of sides){
    b.beam('wood',walnut,s*1.836,1.317,0,.197,2.301,.142)
    b.block('brass',gold,s*1.841,1.32,.078,.019,2.197,.019)
    for(const y of [.261,.931,2.262]){
      b.tower('brass',brass,s*1.836,y,0,.261,.112,.194)
      b.tower('brass',gold,s*1.836,y+.059,0,.275,.021,.197)
    }
  }
  for(let i=0;i<32;i++){
    const a=(i+.5)*Math.PI/32,s=sin(a),c=cos(a)
    const slope=-Math.atan2(.653*c,1.718*s)
    b.block('brass',i%2?gold:brass,1.718*c,1.666+.653*s,.017,
      Math.hypot(1.718*s,.653*c)*.099,.061,.057,slope)
    if(b.near&&i%2===1)b.block('brass',gold,1.718*c,1.666+.653*s,.017,.022,.174,.077,slope)
  }
  b.rock('polished',x<895?0x476ad1:0x924cae,0,2.326,.037,.207,.234,.097)
}

function light(b,lights,x,y,wide=false){
  const r=wide?.493:.363,rise=wide?.354:.267
  b.origin(x,rise,y)
  b.cylinder('forged',dark,0,2.707-.5*rise,0,.048,.589-rise,.048)
  for(const h of [2.42,2.531])b.tower('brass',brass,0,h,0,.153,.049,.153)
  b.tower('forged',dark,0,2.387,0,r*2,.076,r*2)
  b.tower('brass',gold,0,2.339,0,r*1.968,.021,r*1.968)
  b.tower('flame',0xffbd64,0,2.262,0,r*1.672,.139,r*1.672)
  b.tower('brass',brass,0,2.181,0,r*1.796,.042,r*1.796)
  b.ball('flame',0xffe1a3,0,2.204,0,r*1.471,.186,r*1.471)
  b.rock('polished',0x214878,0,2.113,0,.146,.139,.146)
  if(b.near)for(let i=0;i<8;i++){
    const a=i*turn/8,u=r*sin(a),v=r*cos(a)
    b.block('brass',brass,u*.84,2.247,v*.84,.035,.199,.048,0,0,a)
    b.block('brass',brass,u*.36,2.147,v*.36,.023,.024,r*.77,0,-.083/r,a)
    b.block('brass',brass,u*.385,2.454,v*.385,.025,.023,r*.82,0,.117/r,a)
    b.block('brass',brass,u*.846,2.262,v*.846,.033,.126,.026,.92,0,a+.32)
    b.block('brass',brass,u*.846,2.262,v*.846,.033,.126,.026,-.92,0,a-.32)
  }
  lights.push(b.point(0,1.952-rise,0))
}

// The map uses overlapping four-tile patches, including three columns
// down the central aisle. Trim the internal seams instead of stacking
// multiple patterned surfaces at the same height.
function field(b,o){
  const {frame:f,x,y}=o
  let left=x-3.5,right=x+.5
  if(y===1316){
    if((x===888||x===904)&&f===2)right-=1.5
    else if((x===889||x===905)&&f===3)left+=1.5
    else return false
  }else{
    if(y<1321||y>1337||(y-1321)%4)return false
    const row=y===1321?0:y===1337?1:2
    if(x===893&&f===[0,2,9][row])right-=.5
    else if(x===896&&f===[10,11,12][row])left+=.5
    else if(x!==900||f!==[1,3,8][row])return false
  }
  const width=right-left,cx=(left+right)/2
  b.origin(cx,0,y-1.5)
  function thread(color,h,u,v,w,d,a=0){b.panel('linen',color,u,h,v,w,d,1,0,-half,a)}
  thread(0x182f65,.024,0,0,width,4)
  for(const s of sides){
    const end=y===1316||y===(s<0?1321:1337)
    const edge=y===1316?f===(s<0?2:3):x===(s<0?893:900)
    for(const [color,h,shift,w] of [[navy,.026,.204,.392],[brass,.028,.061,.116],
      [gold,.03,.165,.019],[gold,.03,.371,.037]]){
      if(end)thread(color,h,0,s*(2-shift),width,w)
      if(edge)thread(color,h+.001,s*(width*.5-shift),0,w,4)
    }
    if(!b.near)continue
    if(end)for(let i=.125;i<width;i+=.25)
      thread(gold,.032,i-.5*width,s*1.738,.093,.093,half*.5)
    if(edge)for(let i=-1.625;i<1.89;i+=.25)
      thread(gold,.032,s*(.5*width-.262),i,.093,.093,half*.5)
  }
  if(x===896){
    // A heraldic sun repeats along the runner. The linen catches light
    // from the hanging lamps and keeps the original blue and gold palette.
    const u=895-cx
    for(let i=0;i<16;i++){
      const a=turn*i/16,s=sin(a),c=cos(a)
      b.triangle('linen',i%2?0x876334:0xc68b42,u-.377*s,.029,-.377*c,
        .161,i%2?.373:.782,1,0,-half,a)
      if(b.near)thread(0xd4a654,.031,u+s*1.274,c*1.274,.051,.051,half*.5)
    }
    b.cylinder('linen',gold,u,.026,0,.776,.012,.776)
    b.cylinder('linen',navy,u,.03,0,.713,.009,.713)
    thread(0xdaaa51,.036,u,0,.354,.354,half*.5)
    thread(navy,.037,u,0,.262,.262,half*.5)
  }
  return true
}

let curtain
function tapestry(b,o){
  if(!curtain){
    curtain=new T.PlaneGeometry(1,1,64,10)
    const {position:p,uv}=curtain.attributes
    for(let i=0;i<p.count;i++){
      const u=uv.getX(i),v=uv.getY(i),a=turn*7*u+.344*v+.46*sin(u*17)
      p.setZ(i,.068*sin(a)+.019*cos(a*2)+.046*(1-v))
      p.setY(i,p.getY(i)-.019*(1-v)*sin(12*u)-.012*cos(a))
    }
    curtain.computeVertexNormals()
  }
  const pivot=new T.Color().setRGB(0,0,o.x)
  b.primitive(curtain)(o.frame?'gateRed':'gateBlue',pivot,0,1.252,.671,3.636,1.952,1)
  b.cylinder('brass',brass,0,2.261,.691,.054,3.861,.054,half)
  for(const s of sides){
    b.block('forged',dark,s*1.758,2.26,.546,.078,.084,.34)
    b.rock('brass',gold,s*1.915,2.26,.691,.157,.142,.142)
  }
  if(b.near)for(let i=-5;i<=5;i++)b.cylinder('brass',gold,i*.342,2.212,.691,.073,.152,.073)
}

// Both side galleries are open passages. Draw the two leaves back from
// the walking line, gathering the silk at waist height into heavier folds.
const leaves=new Map()
export function galleryCurtain(b,o){
  b.origin(o.x,0,o.y-1.5,half)
  b.cylinder('brass',brass,0,2.409,0,.063,3.98,.063,half)
  for(const s of sides){
    if(!leaves.has(s)){
      const g=new T.PlaneGeometry(1,1,44,18)
      const {position:p,uv}=g.attributes
      for(let i=0;i<p.count;i++){
        const u=uv.getX(i),v=uv.getY(i),t=s>0?u:1-u,fall=1-v
        const gather=1-(1-fall*1.42)**2
        const gap=.022+1.16*gather
        const a=turn*5*t+.55*fall+.83*sin(2.17*fall+4.1*t)
        const fold=(.094+.028*gather)*sin(a)+.031*sin(2*a+.62)+.044*t*fall
        p.setXYZ(i,s*(gap+(1.98-gap)*t),.088+2.278*v-.021*cos(a)-.041*fall*t,fold)
      }
      g.computeVertexNormals()
      leaves.set(s,g)
    }
    b.primitive(leaves.get(s))('gateRed',new T.Color().setRGB(o.x,0,o.y),0,0,0,1,1,1)
    b.ball('brass',gold,s*1.938,2.409,0,.123,.123,.123)
    for(const y of [.712,.756])b.ring('brass',gold,s*1.576,y,.028,.842,.411,.094,0,half)
    for(const t of sides){
      b.cylinder('brass',brass,1.461*s,.644,.214*t,.026,.186,.026)
      b.ball('brass',gold,1.461*s,.548,.214*t,.077,.077,.077)
      b.spire('linen',brass,1.461*s,.469,.214*t,.094,.122,.094)
    }
    if(b.near)for(let k=0;k<9;k++)b.ring('brass',gold,s*(.126+k*.211),2.37,0,.176,.159,.121,0,0,half)
  }
}

// The left and right rows are oppositely numbered. Lay out each stone
// from its own frame so a missing or moved piece leaves an empty pedestal.
const seals=[
  [[[-2,4],[-2,-1],[-1,-3],[1,-3],[2,-2],[2,0],[-2,4]]],
  [[[0,3],[0,-3]],[[-2,-3],[2,-3]],[[-4,2],[4,2]],
    [[-4,2],[-5,-1],[-3,-1],[-4,2]],[[4,2],[3,-1],[5,-1],[4,2]]],
  [[[-1,-3],[-1,0],[-3,2],[-2,3],[2,3],[3,2],[1,1],[1,-3],[-1,-3]]],
  [[[0,-3],[0,4]],[[-2,3],[1,3],[2,2],[2,1],[1,0],[-2,0]]],
  [[[0,3],[0,-1]],[[-2,-1],[0,-3],[2,-1]]],
  [[[-3,1],[-2,2],[-1,2],[0,1],[1,2],[2,2],[3,1],[3,0],[0,-3],[-3,0],[-3,1]]],
  [[[-3,3],[3,3],[3,2],[1,0],[1,-2],[2,-3],[-2,-3],[-1,-2],[-1,0],[-3,2],[-3,3]]],
  [[[-3,0],[-2,-2],[0,-3],[2,-2],[3,0],[3,2]],[[1,0],[1,3]],[[-1,0],[-1,3]],[[-3,0],[-3,2]]]
]
const patina=[0x514d4a,0x796357,0x845442,0x996852,0x956344,0x795447,0x565552,0xa56b39]
function rune(b,o){
  b.origin(o.x,1,o.y,o.x===883?half:-half)
  b.shade(0,0,0,.822,.521)
  b.beam('wood',walnut,0,.028,0,.493,.056,.312)
  b.beam('brass',brass,0,.064,0,.464,.021,.297)
  for(const s of sides){
    b.beam('brass',gold,.124*s,.124,.028,.033,.156,.067,0,-.47)
    b.ball('brass',gold,.124*s,.145,.085,.045,.045,.038)
  }
  runeFace(b,o.frame,false)
}

export function looseRune(b,f){
  b.shade(0,0,0,.615,.605)
  runeFace(b,f,true)
}

// Lay the same relief face-up when it leaves the gallery mount.
function runeFace(b,f,flat){
  const point=(x,y,z)=>flat?[x,.043+z,-y]:[x,.275+y,z]
  const pitch=flat?-half:0
  b.tower(marble,patina[f],...point(0,0,0),.434,.084,.434,0,half+pitch)
  b.tower(marble,patina[f],...point(0,0,.044),.393,.018,.393,0,half+pitch)
  if(!b.near)return
  b.ring('brass',brass,...point(0,0,.054),.381,.381,.068,0,pitch)
  for(const path of seals[f])for(let j=1;j<path.length;j++){
    const [x,y]=path[j-1],[u,v]=path[j],len=.031*hypot(u-x,v-y)
    const a=Math.atan2(v-y,u-x)
    for(const [tint,h,d] of [[dark,.026,.057],[gold,.014,.063]])
      b.block('brass',tint,...point(.0155*(x+u),.0155*(y+v),d),len+h*.4,h,.008,a,pitch)
  }
}

function pillar(b){
  for(const s of sides){
    const x=.5*s
    for(const [y,d,w] of [[.101,.202,.986],[.262,.118,.847],[2.236,.118,.847],[2.399,.202,.986]])
      b.tower(marble,slate,x,y,0,w,d,w)
    for(const y of [.209,.335,2.163,2.301])b.cylinder('brass',brass,x,y,0,.813,.043,.813)
    b.cylinder(marble,cream,x,1.247,0,.61,1.829,.61)
    if(b.near)for(let i=0;i<12;i++){
      const a=turn*i/12
      b.block('brass',brass,x+.301*sin(a),1.247,.301*cos(a),.022,1.82,.021,0,0,a)
    }
  }
}

function table(b){
  b.shade(0,0,0,4.52,4.49)
  b.beam('wood',walnut,0,.849,0,2.93,.182,2.93)
  b.beam('brass',brass,0,.926,0,2.951,.032,2.951)
  b.block('linen',0x772028,0,.968,0,2.935,.064,2.935)
  for(const s of sides){
    b.block('brass',gold,s*1.337,.999,0,.032,.004,2.705)
    b.block('brass',gold,0,.999,s*1.337,2.705,.004,.032)
    for(const t of sides){
      const x=1.306*s,z=1.306*t
      b.tower('wood',walnut,x,.408,z,.269,.816,.269)
      for(const y of [.049,.208,.717])b.tower('brass',brass,x,y,z,.325,.09,.325)
    }
  }
}

function sidePiece(b,s){
  b.tower('brass',brass,0,.052,0,.616,.104,.608)
  b.tower('polished',navy,0,.121,0,.543,.041,.549)
  if(s===955){
    b.cylinder('brass',gold,0,.247,0,.054,.216,.054)
    b.cylinder('brass',gold,0,.302,0,.042,.277,.042,half)
    b.ring('brass',gold,0,.388,0,.205,.218,.246)
    b.rock('polished',0x24698c,0,.291,.03,.05,.059,.039)
    return
  }
  vortexCube(b,.311)
}

export function vortexCube(b,y=.205){
  b.beam('forged',slate,0,y,0,.351,.33,.352)
  for(const side of sides)for(const t of sides){
    b.block('brass',brass,.166*side,y,.166*t,.027,.35,.027)
    b.block('brass',brass,.166*side,y+.162*t,0,.027,.027,.352)
    b.block('brass',brass,0,y+.162*side,.166*t,.352,.027,.027)
  }
  if(!b.near)return
  for(const s of sides){
    const d=.18*s
    for(const [x,h,z,rx,ry] of [[0,y,d,0,0],[d,y,0,0,half],[0,y+d,0,half,0]]){
      b.ring('brass',brass,x,h,z,.223,.223,.079,0,rx,ry)
      b.rock('polished',0x328899,x,h,z,.103,.103,.048,0,rx,ry)
      b.block('brass',gold,x,h,z,.132,.132,.014,half/2,rx,ry)
    }
  }
}

export function museumProp(b,o,lights){
  const {x,y,z,shape:s,frame:f}=o
  if(x<864||x>927||y<1312||y>1343||o.actor)return false
  if(s===726&&y===1313&&z===0&&(x===887&&f===0||x===903&&f===1))stand(b,f===1)
  else if(s===854&&z===0&&((f===6&&x===896&&y===1316)||(f===4&&x===872&&y===1315)))museumSculpture(b,f===6)
  else if(s===877&&z===2&&y>=1329&&y<=1341&&(x===883&&4*f===y-1329||x===908&&4*f===1357-y))rune(b,o)
  else if(s===913&&z===0&&(x===880&&f===0||x===911&&f===1)&&(y===1315||y===1324))pillar(b)
  else if(s===633&&f===0&&x===877&&(y===1316||y===1324)&&z===0)table(b)
  else if(x===876&&z===2&&f===0&&(s===955&&y===1315||s===786&&y===1323))sidePiece(b,s)
  else if(s===750&&z===0)return field(b,o)
  else if(s===678&&f===6&&z===0&&y===1321&&(x===879||x===912)&&!o.solid)galleryCurtain(b,o)
  else if(s===849&&y===1312&&z===0&&(f===0&&[884,894,899,910].includes(x)||f===1&&(x===868||x===877)))tapestry(b,o)
  else {
    if(s===438&&z===2&&y===1312&&(x===889||x===905)){
      surround(b,x-1.5)
      b.origin(x-1.5,z*.5,y)
    }
    if(z===5&&(s===908||s===966||s===156)){
      if(y===1315&&(x===887||x===903))light(b,lights,x,1314.53)
      if(x===895&&y===1319)for(const s of sides)light(b,lights,896+s*2.31,1317.1)
      if(y===1319&&(x===883||x===911))light(b,lights,x===883?881.72:909.28,1319.5)
      if(x===895&&[1323,1331,1339].includes(y))light(b,lights,895,y-1.53,true)
      if((y===1331||y===1339)&&(x===883||x===907))light(b,lights,x===883?884:907,y)
      if((x===875||x===919)&&(y===1319||y===1327))light(b,lights,x===875?874.48:916.52,y-2.34)
    }
    return false
  }
  return true
}
