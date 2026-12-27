// Island architecture follows the supplied tile anchors, including the
// separate plinths and figures in the open courts of the Hall of Knowledge.
import * as T from './lib/three.module.min.js'
import {hallColumn,plinth,shrineFigure} from './arch-terfin-shrine.js'
import {bed} from './arch-bed.js'

const half=Math.PI/2, sides=[-1,1]
const cedar=0x904d32,heart=0x562a20,ebony=0x35282a,bronze=0xb07539,gold=0xf0bc65
const shale=0x726a68
const royal=(x,y)=>x>=2064&&x<=2079&&y>=2800&&y<=2815
const hall=(x,y)=>x>=2064&&x<=2175&&y>=2736&&y<=2783

// Scallops hang between the loops. Leave the hems loose against the
// masonry so the light catches both the weave and the edges of each fold.
let hanging
function tapestry(b,o) {
  const rear=o.shape===293?-1:1
  const finish=o.frame===6?'terfinBlack':o.frame===1?'terfinRed':'terfinBlue'
  if(!b.near) {
    b.panel(finish,0xffffff,0,1.156,rear*.648,3.56,1.85,1,0,0,rear>0?0:Math.PI)
    b.cylinder('brass',bronze,0,2.117,rear*.683,.073,3.824,.073,half)
    return
  }
  if(!hanging) {
    hanging=new T.PlaneGeometry(1,1,96,10)
    const p=hanging.attributes.position
    for(let i=0;i<p.count;i++){
      const t=p.getY(i)+.5,a=(p.getX(i)+.5)*16*Math.PI
      p.setZ(i,.06*Math.cos(a+t*.29)+.017*Math.sin(2*a+t)+.038*(1-t))
      p.setY(i,p.getY(i)-.009*(1-Math.cos(a))-.018*(1-t)**4*Math.sin(a*.63))
    }
    hanging.computeVertexNormals()
  }
  b.primitive(hanging)(finish,0xffffff,0,1.156,rear*.648,3.56,1.85,1,0,0,rear>0?0:Math.PI)
  b.cylinder('brass',bronze,0,2.149,rear*.683,.064,3.824,.064,half)
  for(const s of sides){
    b.rock('brass',gold,s*1.903,2.149,rear*.683,.163,.147,.147)
    b.block('forged',ebony,s*1.846,2.149,rear*.527,.074,.123,.343)
    b.cylinder('brass',bronze,s*1.761,.174,rear*.735,.036,.143,.036)
    b.cone('linen',gold,s*1.761,.079,rear*.735,.087,.138,.087)
  }
  for(let i=-4;i<=4;i++){
    b.block('linen',bronze,i*.438,2.108,rear*.704,.071,.136,.041)
    b.cylinder('brass',gold,i*.438,2.149,rear*.683,.092,.088,.092,half)
  }
}

function post(b) {
  b.shade(0,0,0,2.45,2.45)
  b.box('wood',heart,0,1.25,0,.914,2.5,.914)
  b.box('masonry',shale,0,.219,0,1.07,.438,1.07)
  b.box('wood',ebony,0,2.342,0,1.099,.315,1.099)
  for(const y of [.423,2.172,2.407])b.block('brass',bronze,0,y,0,1.108,.042,1.108)
  if(!b.near)return
  for(const s of sides)for(const t of sides){
    b.block('wood',cedar,s*.414,1.294,t*.414,.164,1.716,.164)
    b.block('brass',bronze,s*.494,1.294,t*.494,.021,1.712,.021)
  }
}

function panelling(b,o) {
  const h=o.h*.5
  b.shade(0,0,0,5.2,2.26)
  b.block('boards',0xb4825e,0,h/2,0,4,h,.758)
  b.block('masonry',shale,0,.169,0,4,.338,.89)
  for(const y of [.368,h-.078]){
    b.box('wood',heart,0,y,0,4,.145,.964)
    b.block('brass',bronze,0,y,0,4,.026,.975)
  }
  if(h<2)return
  for(const s of sides){
    b.box('wood',heart,s*1.821,1.41,0,.138,1.996,.851)
    for(const face of sides){
      b.block('wood',cedar,s*1.64,2.216,face*.421,.638,.114,.078,s*.756)
      b.block('wood',cedar,s*1.64,.641,face*.421,.638,.114,.078,-s*.756)
    }
  }
  if(!b.near)return
  const outside=o.x===2064||o.y===2815?1:-1
  for(const s of sides){
    const x=s*.818
    b.block('wood',heart,x,1.389,outside*.413,1.273,1.273,.114,half/2)
    b.block('wood',cedar,x,1.389,outside*.478,1.154,1.154,.027,half/2)
    b.block('wood',ebony,x,1.389,outside*.506,.888,.888,.04,half/2)
    for(const t of sides){
      b.block('brass',bronze,x+t*.219,1.389,outside*.535,.387,.387,.026,half/2)
      b.block('wood',heart,x+t*.219,1.389,outside*.558,.301,.301,.026,half/2)
      b.block('brass',bronze,x,1.389+t*.319,outside*.537,.117,.117,.034,half/2)
    }
  }
}

function door(b) {
  // The two dark, gold-bound leaves are independent live Exult doors.
  // Nothing here is attached to a fixed frame or spans the open doorway.
  b.box('boards',0x554047,0,1.25,0,3.973,2.49,.185)
  for(const s of sides){
    b.box('wood',ebony,s*1.872,1.25,0,.184,2.493,.249)
    for(const y of [.22,2.259]){
      b.box('wood',heart,0,y,s*.107,3.914,.183,.091)
      b.block('brass',bronze,0,y,s*.159,3.943,.048,.024)
    }
    b.ring('brass',gold,-1.424,1.025,s*.206,.317,.377,.314)
    b.block('brass',bronze,-1.424,1.177,s*.133,.196,.196,.111,half/2)
    for(const t of sides){
      b.block('brass',bronze,t*.822,1.237,s*.111,.088,1.964,.055)
      if(!b.near)continue
      for(const y of [.455,2.016]){
        b.block('brass',gold,t*.822,y,s*.146,.161,.161,.027,half/2)
        b.ball('forged',ebony,t*.822,y,s*.163,.077,.077,.049)
      }
    }
    if(b.near){
      b.block('wood',heart,0,1.25,s*.111,.987,.987,.079,half/2)
      b.block('brass',bronze,0,1.25,s*.158,.852,.852,.032,half/2)
      b.block('wood',ebony,0,1.25,s*.18,.802,.802,.021,half/2)
      circles(b,0,1.25,s*.197,.544)
    }
  }
  b.shade(0,0,0,4.45,.96)
}

const fineRing=new T.TorusGeometry(.47,.03,5,32)
function circles(b,x,y,z,size,yaw=0) {
  for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3,dx=Math.sin(a)*size*.269
    b.primitive(fineRing)('brass',gold,x+Math.cos(yaw)*dx,y+Math.cos(a)*size*.269,
      z-Math.sin(yaw)*dx,size,size,size,0,0,yaw)
  }
}

// Use the whole 4 by 4 timber module footprint only when it has streamed
// in. The gable windows and carved verge follow the two native entrances.
export function royalRoof(b,{x,y,z,nx,ny},roof,lantern,lights) {
  if(x!==2067||y!==2803||z!==5||nx!==4||ny!==4)return false
  b.origin(2071.5,2.5,2807.5)
  roof(b,16,16,4.94,0x80513e,true,false,true)
  for(const s of sides){
    const x=s*8.131
    // Set the coloured glass into a crown with stepped, winglike stays.
    b.cylinder('wood',ebony,x,2.244,0,2.368,.306,2.368,half)
    b.cylinder('vitrail',0xf4d479,x+s*.162,2.244,0,1.981,.051,1.981,half)
    b.primitive(fineRing)('brass',bronze,x+s*.217,2.244,0,2.163,2.163,2.3,0,0,half)
    circles(b,x+s*.254,2.244,0,1.283,half)
    b.cylinder('vitrail',0xf4d479,s*7.955,2.244,0,1.981,.051,1.981,half)
    b.primitive(fineRing)('brass',bronze,s*7.906,2.244,0,2.163,2.163,2.3,0,0,half)
    circles(b,s*7.874,2.244,0,1.283,half)
    for(const t of sides){
      for(let i=0;i<3;i++){
        const len=4.344-i*.566
        b.box('wood',heart,x+s*.17,1.69-i*.348,t*(len*.5+.823),.189,.218,len,0,t*.218)
        b.block('brass',bronze,x+s*.27,1.69-i*.348,t*(len*.5+.823),.028,.053,len,0,t*.218)
      }
      b.block('brass',bronze,s*8.487,2.65,t*4.205,.028,.063,9.91,0,t*.532)
      b.box('wood',ebony,s*8.362,5.105,t*.62,.221,.224,2.267,0,-t*.485)
      b.box('brass',bronze,s*8.362,5.541,t*1.436,.244,.253,.334,0,-t*.485)
    }
    b.spire('brass',bronze,s*8.36,5.603,0,.32,1.157,.32)
    b.ball('brass',gold,s*8.36,5.276,0,.378,.365,.378)
    if(!b.near)continue
    // Finish the visible interior faces of the truss ties.
    for(const j of [-3.75,0,3.75]){
      b.block('wood',heart,j,.364,s*6.98,.258,.234,1.754,0,s*.388)
      b.block('brass',bronze,j,.279,s*7.18,.282,.261,.098,0,s*.388)
    }
  }
  // Mount lanterns on fixed jambs. A swung door carries no wall hardware.
  for(const [cx,cz,yaw] of [[2071.5,2815,0],[2079,2807.5,half]]){
    b.origin(cx,0,cz,yaw)
    b.box('wood',heart,0,2.486,.542,5.39,.223,.526)
    b.block('brass',bronze,0,2.468,.813,5.381,.059,.026)
    for(const s of sides){
      b.box('wood',heart,s*2.316,2.111,.653,.175,.16,1.092,0,-.621)
      b.block('forged',ebony,s*2.316,2.336,.798,.08,.078,.845)
      b.cylinder('brass',bronze,s*2.316,2.214,1.152,.044,.253,.044)
      lantern(b,s*2.316,1.825,1.152)
      lights.push(b.point(s*2.316,1.825,1.196))
    }
  }
  return true
}

let pedestal
function roundTable(b) {
  pedestal??=new T.LatheGeometry([[0,0],[.752,0],[.752,.066],[.638,.135],
    [.5,.145],[.376,.181],[.217,.264],[.174,.35],[.165,.554],
    [.199,.628],[.36,.701],[.47,.741],[.51,.823],[0,.823]].map(p=>new T.Vector2(...p)),24)
  b.shade(0,0,0,3.271,3.271)
  b.primitive(pedestal)('wood',heart,0,0,0,1,1,1)
  b.cylinder('wood',heart,0,.867,0,2.815,.16,2.815)
  b.cylinder('wood',0xb4784e,0,.958,0,2.966,.084,2.966)
  b.cylinder('brass',bronze,0,.893,0,2.853,.023,2.853)
  if(!b.near)return
  for(const [h,d] of [[.206,.686],[.312,.399],[.559,.367],[.706,.776]])
    b.cylinder('brass',bronze,0,h,0,d,.037,d)
  b.primitive(fineRing)('brass',bronze,0,.995,0,2.771,2.771,.316,0,half)
}

function inlaidTable(b,frame) {
  const red=frame===0
  b.box('wood',cedar,0,.917,0,2.91,.164,2.91)
  b.block('linen',red?0x942a28:0x284573,0,.997,0,2.357,.008,2.357)
  for(const s of sides){
    b.block('wood',heart,s*1.225,.776,0,.133,.219,2.592)
    b.block('wood',heart,0,.776,s*1.225,2.441,.219,.133)
    for(const t of sides){
      const x=1.219*s,z=1.219*t
      b.tower('wood',heart,x,.406,z,.32,.812,.32)
      b.shade(x,0,z,.8,.8)
      if(!b.near)continue
      b.box('wood',cedar,x,.144,z,.345,.288,.345)
      b.tower('brass',bronze,x,.284,z,.379,.052,.379)
      b.tower('brass',bronze,x,.661,z,.381,.052,.381)
      b.block('brass',bronze,x,.995,z,.28,.019,.28,0,0,half/2)
    }
    if(b.near)for(const p of [1.123,1.209]){
      b.block('brass',gold,s*p,1,0,.019,.01,p*2)
      b.block('brass',gold,0,1,s*p,p*2,.01,.019)
    }
  }
  if(b.near){
    b.block('brass',bronze,0,1,0,.037,.011,2.244)
    b.primitive(fineRing)('brass',gold,0,1.003,0,.58,.58,.138,0,half)
    b.block('brass',gold,0,1.001,0,.14,.018,.14,0,0,half/2)
  }
  b.shade(0,0,0,4.18,4.18)
}

// Preserve the sleeper's native height and pillow placement. The island
// futons have a warm woven cover and a low bound edge instead of bedposts.
function islandFuton(b,o) {
  bed(b,{...o,spread:9},'gargoyle futon',5,0,3)
  const edge=b.near?b.beam:b.block
  edge('linen',0xb06541,0,.119,0,4.711,.187,2.897)
  if(!b.near)return
  for(const s of sides){
    for(const y of [.081,.185]){
      b.cylinder('linen',gold,s*2.352,y,0,.024,2.803,.024,0,half)
      b.cylinder('linen',gold,0,y,s*1.446,.024,4.635,.024,half)
    }
    for(let j=-6;j<=6;j++){
      b.block('linen',gold,s*2.357,.134,j*.2,.011,.059,.059,0,half/2)
    }
    for(const t of sides){
      b.cylinder('linen',bronze,s*2.334,.146,t*1.422,.085,.178,.085)
      b.ball('linen',gold,s*2.334,.233,t*1.422,.091,.082,.091)
    }
  }
}

let frond
export function palm(b) {
  b.shade(0,0,0,1.49,1.49)
  b.jar('plaster',0xc27550,0,0,0,.734,.563,.734)
  b.cylinder('wood',0x3a231a,0,.509,0,.379,.016,.379)
  for(const [y,r] of [[.171,.737],[.217,.741],[.503,.482]])
    b.cylinder('brass',bronze,0,y,0,r,.031,r)
  if(!frond) {
    frond=new T.PlaneGeometry(1,1,4,13)
    const p=frond.attributes.position
    for(let i=0;i<p.count;i++){
      const t=p.getY(i)+.5,u=p.getX(i)
      p.setXYZ(i,-u*Math.sin(Math.PI*t)**.79,.79*Math.sin(2.48*t)-.1*Math.abs(u),t)
    }
    frond.computeVertexNormals()
  }
  for(let i=0;i<(b.near?23:11);i++){
    const height=.37+i%7*.093, a=i*2.411
    const length=.806-height*.42
    b.primitive(frond)('iron',[0x667334,0x57732d,0x466c30,0x899247][i%4],0,.517,0,.231,height,length,0,-(.278*i%1),a)
  }
}

function rug(b) {
  // The futon and statue plinths share lift 0 with the rug.
  b.panel('terfinRug',0xffffff,0,.027,0,7.93,7.93,1,0,-half)
  for(const s of sides) {
    b.block('linen',bronze,s*3.959,.018,0,.039,.031,7.92)
    b.block('linen',bronze,0,.018,s*3.959,7.92,.031,.039)
    if(b.near)for(let i=0;i<84;i++)b.panel('linen',i%2?bronze:gold,
      (i-41.5)*.094,.021,s*4.012,.059,.144+Math.sin(i*3.827)*.031,1,0,-half)
  }
}

// The gate is part of the Hall's fixed parapet. Keep its lintel and
// winged roundel above the opening, even when the door has been swung.
function lintel(b) {
  for(const s of sides){
    b.box('plaster',shale,0,-.224,s*.46,5.946,.454,.438)
    b.block('brass',bronze,0,-.336,s*.695,5.891,.054,.049)
    b.box('plaster',shale,0,.112,s*.503,6.514,.218,.573)
    for(const t of sides){
      b.box('plaster',shale,t*2.478,-1.556,s*.494,.641,2.821,.421)
      for(const y of [-2.821,-.642]) {
        b.box('plaster',0xb3a28e,t*2.478,y,s*.504,.884,.302,.667)
        b.block('brass',bronze,t*2.478,y,s*.851,.863,.044,.028)
      }
      if(b.near)for(const u of sides)b.block('brass',bronze,t*2.478+u*.188,-1.73,
        s*.717,.041,1.843,.03)
      for(let i=0;i<3;i++){
        const len=2.132-i*.31
        b.box('plaster',shale,t*(.697+len/2),.743-.303*i,s*.631,len,.219,.278,t*.238)
        b.block('brass',bronze,t*(.697+len/2),.743-.303*i,s*.779,len,.042,.027,t*.238)
      }
    }
    b.cylinder('plaster',0x645a58,0,.454,s*.638,1.722,.419,1.722,0,half)
    b.cylinder('polished',0x294743,0,.454,s*.861,1.443,.068,1.443,0,half)
    b.primitive(fineRing)('brass',bronze,0,.454,s*.912,1.57,1.57,1.7)
    circles(b,0,.454,s*.933,.933)
  }
}

// Match the long pins, close-set jewels and linked necklace in shape 937.
// The model is shared by three-dimensional wares and the pack thumbnails.
export function gargoyleJewelry(b,frame) {
  const f=frame&31
  if(f===0||f===1){
    const l=f===0?.834:.557
    b.shade(0,0,0,l*1.44,.236)
    b.cone('brass',gold,0,.041,0,.05,l,.05,half)
    for(const x of [.176,.251,.344]){
      b.cylinder('brass',bronze,l*x,.048,0,.081,.047,.081,half)
      b.cylinder('brass',gold,l*x,.048,0,.086,.011,.086,half)
    }
    b.ring('brass',gold,l*.464,.041,0,.193,.177,.211,0,half)
    b.rock('polished',f===0?0xffdc8c:0xe88743,l*.464,.053,0,.11,.089,.104)
    for(const s of sides)b.foliage('brass',gold,l*.426,.031,s*.098,.215,.045,.063,0,0,s*.696)
  } else if(f===4){
    b.shade(0,0,0,.926,.966)
    const count=22
    if(!b.near)b.primitive(fineRing)('brass',gold,0,.042,0,.511,.684,.317,0,half)
    else for(let i=0;i<count;i++){
      const a=i*2*Math.PI/count
      b.ring('brass',i%2?gold:bronze,.245*Math.sin(a),.042,.328*Math.cos(a),
        2.59/count,1.616/count,.117,0,i%2?.732:half,Math.atan2(.328*Math.sin(a),.245*Math.cos(a)))
    }
    b.block('brass',gold,.314,.039,0,.151,.051,.151,0,0,half/2)
    b.rock('polished',0xffbe4f,.315,.064,0,.142,.083,.134)
  } else if(f===2){
    b.shade(0,0,0,.42,.351)
    b.cylinder('brass',bronze,0,.031,0,.201,.062,.133)
    b.primitive(fineRing)('brass',gold,0,.067,0,.204,.138,.411,0,half)
    b.ball('polished',0xf7d179,0,.068,0,.173,.113,.104)
    for(const s of sides)b.ball('brass',gold,s*.105,.048,0,.051,.07,.073)
  } else {
    const stone=f===3?0x3470dc:f===5?0x9d3f9d:0xffbe54
    b.shade(0,0,0,.558,.426)
    b.ring('brass',gold,-.053,.032,0,.226,.203,.229,0,half)
    b.cylinder('brass',bronze,.086,.041,0,.144,.081,.144)
    b.ring('brass',gold,.086,.078,0,.157,.157,.179,0,half)
    b.rock('polished',stone,.086,.107,0,.138,.138,.138,0,.23)
    if(b.near)for(const s of sides)for(const t of sides)
      b.ball('brass',gold,.086+s*.048,.127,t*.046,.028,.056,.028)
  }
}

export function terfinProp(b,o) {
  const {x,y,z,shape,frame}=o
  if(x<2032||x>2243||y<2736||y>2962)return false
  if(hall(x,y)){
    if(shape===896&&frame===2&&x===2121&&y===2783&&z===6){
      // Leave the original parapet below this ornament in the common pass.
      lintel(b)
      return false
    }
    if(shape===687&&z===0){hallColumn(b);return true}
    if(shape===906&&frame===3&&z===0){plinth(b);return true}
    if(shape===906&&frame<3&&z===3){shrineFigure(b,frame);return true}
  }
  if(shape===486&&frame===0&&y===2793&&(x===2111||x===2133)){
    shrineFigure(b,2,true)
    return true
  }
  if(royal(x,y)){
    if(shape===497&&z===0){post(b);return true}
    if([349,355,358,374].includes(shape)&&z===0){panelling(b,o);return true}
    if(shape===999&&frame===0){palm(b);return true}
  }
  if(shape===937)gargoyleJewelry(b,frame)
  else if((shape===312||shape===363)&&z===0)islandFuton(b,o)
  else if((shape===270||shape===376)&&frame>=16&&frame<24&&x>=2063&&x<=2083&&y>=2799&&y<=2819)door(b)
  else if((shape===293||shape===849)&&z===0&&(royal(x,y)||hall(x,y)))tapestry(b,o)
  else if(shape===188&&frame===1&&z===0)rug(b)
  else if(shape===633&&(frame===0||frame===5))inlaidTable(b,frame)
  else if(shape===633&&frame===4)roundTable(b)
  else return false
  return true
}
