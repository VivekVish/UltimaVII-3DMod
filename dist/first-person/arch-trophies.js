import * as T from './lib/three.module.min.js'

const half=Math.PI/2,sides=[-1,1]
const gold=0xd8a659,brass=0x9c6b38,dark=0x2f2925,ivory=0xe8d5ac

// The wall mount has separate empty and occupied frames in each direction.
// Local +Z points away from the wall, along the bracket.
function torch(b,lit){
  b.beam('forged',dark,0,.386,.029,.169,.586,.101)
  b.beam('brass',brass,0,.381,.083,.115,.486,.032)
  b.beam('forged',dark,0,.342,.201,.081,.071,.314)
  b.block('forged',dark,0,.251,.196,.054,.296,.052,0,.817)
  b.ring('brass',gold,0,.387,.405,.233,.233,.529,0,half)
  if(b.near)for(const y of [.16,.599])
    b.tower('brass',gold,0,y,.108,.048,.027,.048,0,half)
  if(!lit)return
  b.cylinder('boards',0x985934,0,.364,.396,.097,.671,.097,0,.219)
  b.cylinder('forged',0x392c28,0,.652,.461,.132,.178,.132,0,.219)
  for(let i=0;i<3;i++)
    b.ring('brass',brass,0,.581+i*.057,.445+i*.013,.15,.15,.169,0,half+.219)
  b.fire('flame',0xff7a24,0,.695,.47,1.649,1.227,1.649)
  b.fire('flame',0xffec8d,0,.694,.504,1.12,.739,1.12)
  b.panel('aura',0xffffff,0,.806,.534,1.34,1.34,1)
  b.panel('aura',0xffffff,0,.806,.497,1.24,1.24,1,0,0,half)
}

// Frame zero stands on tables, and sometimes directly on the ground.
function eagle(b){
  b.shade(0,0,0,1.149,1.132)
  b.tower('boards',0x6d4129,0,.078,0,.691,.156,.591)
  b.tower('brass',gold,0,.159,0,.648,.043,.55)
  b.cylinder('brass',brass,0,.236,0,.234,.151,.234)
  b.ball('brass',0x8a5731,0,.443,0,.325,.372,.543,0,-.379)
  b.ball('terfinStone',ivory,0,.604,.243,.221,.226,.247)
  b.cone('brass',gold,0,.594,.396,.092,.152,.112,0,half+.296)
  for(const s of sides){
    b.ball('brass',brass,s*.264,.595,-.026,.602,.168,.467,s*.486)
    b.ball('iron',dark,s*.077,.637,.314,.042,.039,.042)
    const n=b.near?8:4
    for(let j=0;j<n;j++){
      const t=j/(n-1)
      b.ball('brass',j%2?0xa87537:gold,s*(.504+.099*t),.73-.113*t,.147-.473*t,
        .595-.094*t,.072,.127,s*(.846-.36*t),0,s*.223)
      if(b.near)b.ball('brass',0x8c582b,s*(.245+.127*t),.683-.136*t,.131-.336*t,
        .37,.06,.094,s*.56)
    }
    if(b.near)for(let i=0;i<3;i++)
      b.ball('brass',gold,s*(.096+i*.036),.203,.112,.042,.052,.163)
  }
}

// Cache the handful of fixed curves. The distance version still follows
// the same path so a horn or tusk does not jump when a batch changes.
const forms=new Map()
function sweep(b,key,points,tint){
  const id=key+(b.near?'Near':'Far')
  if(!forms.has(id)){
    const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)))
    const segments=(points.length-1)*(b.near?4:2),sides=b.near?8:5
    const mesh=new T.TubeGeometry(path,segments,1,sides)
    const p=mesh.attributes.position,v=new T.Vector3()
    for(let j=0;j<=segments;j++){
      const t=j/segments,u=t*(points.length-1),i=Math.min(Math.floor(u),points.length-2)
      const center=path.getPointAt(t),r=T.MathUtils.lerp(points[i][3],points[i+1][3],u-i)
      for(let k=0;k<=sides;k++){
        const n=j*(sides+1)+k
        v.fromBufferAttribute(p,n).lerp(center,1-r)
        p.setXYZ(n,v.x,v.y,v.z)
      }
    }
    mesh.computeVertexNormals()
    forms.set(id,mesh)
  }
  b.primitive(forms.get(id))('terfinStone',tint,0,0,0,1,1,1)
}

function horns(b,f,s){
  if(f===1){
    sweep(b,'antler'+s,[[s*.129,.58,.593,.047],[s*.376,.633,.476,.04],
      [s*.639,.771,.459,.026],[s*.719,.975,.635,.004]],0x986942)
    for(let i=0;i<3;i++)b.cone('terfinStone',ivory,s*(.331+i*.114),.727+i*.041,.511,
      .044,.209,.042,-s*(.781-i*.284),.418)
  }else if(f===2){
    sweep(b,'ram'+s,[[s*.12,.592,.63,.116],[s*.293,.731,.468,.108],
      [s*.406,.573,.351,.093],[s*.364,.295,.432,.064],[s*.287,.307,.658,.008]],0xa2814c)
  }else if(f===3){
    sweep(b,'tusk'+s,[[s*.084,.27,.852,.032],[s*.151,.304,.905,.025],
      [s*.189,.403,.863,.006]],ivory)
  }else if(f===5||f===11){
    const dragon=f===11
    sweep(b,'horn'+s,[[s*.117,.575,.518,.094],[s*.33,.599,.419,.078],
      [s*.52,.738,.298,.052],[s*.566,.946,.305,.004]],dragon?ivory:gold)
  }
}

const hides=[0,0x96623e,0xe3d9c2,0x8c4a28,0x736f6e,0xa35b32,0x885331,
  0xa97532,0xa87055,0xad2524,0x457132,0x8a1b21,0xb97a55,0xaa7053]
function head(b,f){
  const hide=hides[f],dragon=f===11,boar=f===3,wolf=f===4
  const noseZ=dragon?1.046:.928
  b.ball('plaster',hide,0,.493,.298,.451,.504,.781,0,-.056)
  b.ball('plaster',hide,0,.489,.624,.459,.485,.426,0,.29)
  b.ball('plaster',f===2||f===5?ivory:hide,0,.386,.769,.289,.324,dragon?.642:.43,0,.464)
  b.ball('plaster',hide,0,.256,noseZ-.071,.227,.119,.256)
  b.ball('iron',boar?0x69392e:dark,0,.318,noseZ,.206,.122,.134)
  for(const s of sides){
    b.ball('plaster',hide,s*.231,.582,.541,.148,wolf?.351:.242,.139,-s*(wolf?.457:1.194))
    horns(b,f,s)
    b.ball('polished',dark,s*.157,.496,.779,.091,.063,.068,-s*.174)
    if(b.near){
      b.ball('plaster',0x603933,s*.252,.61,.591,.061,wolf?.22:.15,.037,-s*(wolf?.457:1.194))
      b.ball('plaster',hide,s*.164,.556,.749,.161,.071,.114,-s*.337)
      b.ball('polished',dragon?0x78ce4b:0xba7627,s*.158,.495,.802,.054,.047,.034)
      b.ball('polished',0x181616,s*.157,.494,.818,.022,.036,.017)
      b.ball('polished',0xf4f6ed,s*.166,.507,.821,.014,.014,.014)
      b.ball('iron',0x121111,s*.049,.327,noseZ+.054,.041,.034,.029)
      if(wolf||dragon)for(let i=0;i<3;i++)
        b.cone('terfinStone',ivory,s*.106,.258+i*.009,noseZ-i*.074,.042,.107-.021*i,.044,Math.PI)
      if(dragon)for(let i=0;i<3;i++)
        b.cone('terfinStone',ivory,s*.12,.767-i*.033,.625-i*.17,.103,.218,.093,-s*.153,-.386)
    }
  }
}

function mask(b,f){
  if(f===10){
    sweep(b,'snake',[[0,.595,.12,.068],[-.105,.561,.229,.074],
      [.066,.489,.329,.056],[-.024,.277,.238,.048],[.098,.216,.277,.007]],0x588637)
    b.ball('plaster',0x4e7732,0,.589,.202,.182,.091,.25)
    for(const s of sides)b.ball('polished',gold,s*.068,.62,.269,.031,.03,.031)
    return
  }
  const hide=hides[f],crest=f===8?0x484445:f===9||f===12?0x992322:gold
  b.ball('plaster',hide,0,.465,.245,.451,.472,.348)
  b.rock('plaster',hide,0,.406,.387,.113,.164,.113)
  for(const s of sides){
    b.ball('polished',dark,s*.092,.469,.401,.082,.035,.04)
    b.ball('plaster',hide,s*.205,.419,.235,.125,.201,.114,-s*.627)
    if(b.near)b.ball('plaster',hide,s*.096,.522,.393,.129,.052,.062,s*.241)
  }
  if(f===6)return
  b.ball('plaster',crest,0,.657,.216,.482,.287,.417)
  b.ring('brass',brass,0,.617,.22,.511,.441,.193,0,half)
  if(f===7||f===9)for(const s of sides)
    b.cone('brass',gold,s*.187,.768,.224,.149,.31,.146,-s*.728)
  if(b.near)b.ball('polished',0x366097,0,.641,.424,.074,.081,.041)
}

export function wallDisplay(b,o,objects=[]){
  const {shape,x,y,z,w,d}=o,bracket=shape===868
  if(!bracket&&shape!==311&&shape!==409)return false
  const f=o.frame&31
  const east=(bracket?!(f&1):shape===409)!==!!(o.frame&32)
  const cx=x-(w-1)*.5,cz=y-(d-1)*.5
  if(!bracket&&!f){
    b.origin(cx,z*.5,cz,east?half:0)
    eagle(b)
    return true
  }
  // The large heads occupy two squares in front of the wall. Some small
  // plaques share a tile with it. Place their backs on the actual wall.
  let wall=east?x-w:y-d
  for(const m of objects){
    if((m.name!=='wall'&&m.name!=='cavern')||z<m.z||z>=m.z+m.h)continue
    if(east?m.y-m.d+.5>cz||m.y+.5<cz:m.x-m.w+.5>cx||m.x+.5<cx)continue
    const edge=east?m.x:m.y
    if(edge>wall&&edge<=(east?x:y))wall=edge
  }
  b.origin(east?wall+.397:cx,z*.5+(shape===409?.196:0),east?cz:wall+.397,east?half:0)
  if(bracket){
    torch(b,f>=2)
    return true
  }
  const size=f<=5||f===11?.734:.55
  b.cylinder('boards',0x583626,0,.493,.04,size,.112,size*1.251,0,half)
  b.cylinder('brass',brass,0,.493,.104,size*.947,.02,size*1.18,0,half)
  b.cylinder('boards',0x96623d,0,.493,.122,size*.877,.039,size*1.117,0,half)
  if(b.near)for(const s of sides)b.ball('brass',gold,0,.493+size*.48*s,.147,.048,.042,.036)
  // The paired sets exchange their eighth and ninth relief.
  if(f<=5||f===11)head(b,f)
  else mask(b,shape===409&&(f===8||f===9)?17-f:f)
  return true
}
