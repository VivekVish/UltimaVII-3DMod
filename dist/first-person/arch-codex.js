// Shrine of the Codex. The paired guardians face each other, with a
// kneeling figure and swept wings as in the two frames of shape 945.
import {BufferGeometry,Float32BufferAttribute,Vector3} from './lib/three.module.min.js'

const {sin,cos,PI,atan2,hypot}=Math,half=PI/2,quarter=PI/4,sides=[-1,1]
const basalt=0x34394a,slate=0x565969,pearl=0xc2bba7,bone=0xddceaf,flint=0x848080
const gold=0xefbd62,bronze=0xaf7940,iron=0x4e4641,lapis=0x244364,verdigris=0x347470
const argent=0x9599a0,grey=0x777e89

// Successive oval sections along a bone or a ridge. The short axes
// stay in the plane of the silhouette as the ridge changes direction.
const carvings=new Map()
function carving(key,sections,n){
  if(carvings.has(key))return carvings.get(key)
  const positions=[],uv=[],indices=[]
  let run=0
  const center=sections.map(([x,y,z])=>new Vector3(x,y,z))
  for(let i=0;i<center.length;i++){
    const p=center[i],t=center[i+1]??p,r=center[i-1]??p
    const direction=t.clone().sub(r).normalize()
    const axis=new Vector3(-direction.y,direction.x,0).normalize()
    const across=new Vector3().crossVectors(direction,axis)
    const [,,,a,c=a]=sections[i]
    run+=p.distanceTo(r)
    for(let j=0;j<=n;j++){
      const u=j/n,theta=2*PI*u
      const v=p.clone().addScaledVector(axis,a*cos(theta)).addScaledVector(across,c*sin(theta))
      positions.push(v.x,v.y,v.z)
      uv.push(2*u,run)
      if(i&&j){
        const k=i*(n+1)+j
        indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
      }
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  carvings.set(key,g)
  return g
}

function guardian(b,o){
  const x=o.x-2,z=o.y-.5,yaw=o.frame?PI:0
  b.origin(x,0,z,yaw)
  b.shade(0,.02,0,6.1,2.91)
  for(const [y,h,w,d,material,color] of [
    [.084,.185,4.97,1.99,'masonry',slate],[.19,.059,4.856,1.932,'brass',bronze],
    [.315,.215,4.664,1.758,'stone',basalt],[.447,.058,4.817,1.915,'brass',bronze],
    [.53,.128,4.942,1.974,'plaster',grey]])b.box(material,color,0,y,0,w,h,d)
  const cut=(id,samples,tint=argent,s=1,n=10)=>{
    const line=carving(id+s,samples.map(([x,y,z,r,d])=>[x,y,z*s,r,d]),n)
    b.primitive(line)('plaster',tint,0,0,0,1,1,1)
  }
  // Rounded haunches, bent spine and bowed neck.
  cut('chest',[[-.34,.68,0,.12,.19],[-.33,.868,0,.331,.397],[-.404,1.09,0,.351,.415],
    [-.491,1.342,0,.297,.316],[-.526,1.604,0,.314,.351],[-.482,1.88,0,.386,.486],
    [-.45,2.038,0,.411,.545],[-.31,2.208,0,.334,.476],[-.157,2.29,0,.223,.29],
    [.064,2.367,0,.185,.185],[.173,2.37,0,.011,.021]],argent,1,18)
  cut('head',[[.119,2.137,0,.008,.028],[.14,2.22,0,.16,.158],[.173,2.336,0,.312,.254],
    [.19,2.528,0,.411,.3],[.205,2.742,0,.324,.282],[.221,2.861,0,.16,.194],
    [.223,2.881,0,.003,.002]],argent,1,16)
  cut('muzzle',[[.578,2.109,0,.041,.047],[.569,2.139,0,.096,.13],[.51,2.198,0,.154,.168],
    [.47,2.275,0,.175,.187],[.386,2.438,0,.166,.225],[.281,2.54,0,.111,.156]],grey)
  cut('beak',[[.677,2.25,0,.008],[.635,2.302,0,.064,.093],[.528,2.431,0,.085,.069],
    [.448,2.545,0,.072]],argent)
  for(const s of sides){
    const side=(id,sections,color=argent,n)=>cut(id,sections,color,s,n)
    // Bat-like folds arch back from each shoulder. The compressed
    // inner web, outer blade and spurs share a single stone base.
    side('web',[[-1.55,.565,.415,.26,.087],[-1.684,.79,.51,.495,.142],[-1.768,1.299,.586,.493,.162],
      [-1.712,1.848,.66,.533,.154],[-1.479,2.429,.707,.528,.137],[-1.169,2.949,.724,.363,.118],
      [-.731,3.434,.697,.234,.073],[-.248,3.69,.633,.145,.051],[.19,3.86,.594,.045,.018],[.39,3.9,.578,.002]],grey)
    side('blade',[[-1.097,.586,.375,.154,.117],[-1.49,.858,.487,.18,.134],[-1.808,1.231,.604,.194,.14],
      [-1.937,1.869,.649,.18,.151],[-1.796,2.49,.72,.191,.171],[-1.443,3.069,.751,.156,.134],
      [-.984,3.439,.71,.131,.126],[-.36,3.739,.633,.099,.096],[.079,3.867,.593,.053,.048],
      [.565,3.928,.563,.002]],argent)
    side('claw',[[-.669,1.956,.293,.087],[-1.017,2.028,.435,.133],[-1.352,2.093,.537,.147],
      [-1.479,2.312,.598,.159],[-1.332,2.647,.639,.116],[-.985,2.971,.612,.068],
      [-.432,3.243,.599,.002]],argent)
    side('shoulder',[[-.815,2.13,.421,.019],[-.634,2.154,.482,.207],[-.439,2.133,.53,.269],
      [-.233,1.991,.511,.205],[-.093,1.864,.573,.178],[.149,1.64,.665,.157],[.306,1.581,.676,.126],
      [.364,1.552,.672,.024]],argent)
    side('arm',[[.168,1.619,.672,.038],[.312,1.583,.673,.15],[.483,1.62,.655,.174],
      [.707,1.817,.551,.147],[.94,2,.412,.104],[1.096,2.133,.335,.093],
      [1.227,2.165,.299,.106,.119],[1.316,2.17,.268,.071,.113]],argent)
    for(let k=0;k<4;k++){
      const h=2.17-.018*k,d=.178+.062*k,w=.051*k
      side('digit'+k,[[1.254,h,d,.044],[1.382-w,h+.022,d,.041],[1.514-w,h+.117,d-.045,.029],
        [1.511-w,h+.192,d-.1,.005]],argent,6)
    }
    side('thumb',[[1.164,2.149,.211,.061],[1.204,2.241,.133,.053],[1.278,2.319,.119,.017]],argent,7)
    side('shin',[[-1.25,.584,.262,.123],[-1.069,.719,.291,.141],[-.68,.713,.307,.155],
      [-.164,.719,.293,.178],[.486,.72,.345,.153],[.818,.771,.38,.147],[.889,.948,.381,.102]],grey)
    side('leg',[[-.539,.969,.197,.124],[-.357,.989,.196,.266],[-.113,.996,.256,.244],
      [.386,1.013,.299,.234],[.758,1.009,.369,.194],[.894,.942,.39,.182],[.99,.856,.388,.029]],argent)
    side('ear',[[.209,2.417,.209,.048],[.102,2.433,.27,.102],[-.048,2.473,.341,.078],
      [-.331,2.674,.41,.003]],grey)
    side('brow',[[.586,2.522,.032,.084],[.512,2.574,.141,.073],[.373,2.569,.244,.066],
      [.203,2.574,.273,.018]],argent,9)
    b.ball('polished',basalt,.488,2.432,.18*s,.13,.056,.068,.14,-.31*s,-.61*s)
    if(!b.near)continue
    for(const offset of [0,.097]){
      side('vein'+offset,[[-1.394+offset,.59,.528,.029],[-1.594+offset,1.17,.732,.036],
        [-1.574+offset,1.907,.824,.047],[-1.371+offset,2.41,.847,.044],
        [-1.018+offset,2.979,.849,.041],[-.648+offset,3.42,.789,.025],[-.134+offset,3.696,.652,.009]],argent,7)
    }
    side('spine',[[-.69,2.064,.33,.047],[-.844,2.19,.395,.111],[-1.083,2.37,.401,.071],
      [-1.16,2.562,.382,.016]],grey)
    for(let i=-4;i<=4;i++)b.block('brass',bronze,i*.492,.314,.881*s,.108,.108,.011,quarter)
  }
}


// Lintel and relief follow the stone deck, independent of the two
// moving door leaves. The face at y=2823 sits on the higher colonnade.
function crest(b,h,scale){
  const y=h+1.01*scale
  const disk=(finish,c,z,r,d)=>b.tower(finish,c,0,y,z,r*scale,d,r*scale,0,half)
  disk('stone',flint,.624,2.194,.402)
  disk('brass',bronze,.856,2.107,.169)
  disk('forged',basalt,.954,1.974,.082)
  disk('brass',gold,1.008,1.764,.051)
  disk('polished',lapis,1.057,1.711,.065)
  b.ring('brass',bronze,0,y,1.102,1.481*scale,1.481*scale,.461)
  for(let i=0;i<8;i++){
    const a=quarter*i
    b.block('brass',gold,.913*scale*sin(a),y+.913*scale*cos(a),1.005,
      .094*scale,.094*scale,.071,quarter)
    b.block('brass',bronze,.571*scale*sin(a),y+.571*scale*cos(a),1.106,
      .15*scale,.15*scale,.068,quarter-a)
  }
  for(const s of sides){
    const page=(finish,c,z,w,height,depth)=>b.block(finish,c,s*.276*scale,y,z,
      w*scale,height*scale,depth,s*.119,0,s*.147)
    page('brass',gold,1.196,.557,.677,.116)
    page('forged',0x6a3924,1.275,.546,.623,.073)
    page('brass',bronze,1.322,.491,.595,.069)
    page('plaster',bone,1.387,.475,.576,.087)
    for(let i=0;i<6;i++){
      const dy=.185-.069*i
      b.block('brass',i===0?bronze:flint,s*(.276-dy*.117)*scale,y+dy*scale,1.438,
        (i===0||i===5?.219:.334)*scale,.018*scale,.014,s*.119,0,s*.147)
    }
    for(let i=0;i<6;i++){
      const x=(1.132+.247*i)*scale
      b.block('brass',bronze,s*x,y+(.031*i-.159)*scale,.736,.4*scale,.118*scale,.075,s*(.382-.023*i))
      b.block('brass',gold,s*x,y+(.031*i-.159)*scale,.789,.296*scale,.032*scale,.02,s*(.382-.023*i))
    }
  }
  b.block('brass',bronze,0,y,1.457,.033,.64*scale,.04)
  b.block('cloth',0x812b23,.053*scale,y-.322*scale,1.473,.073*scale,.285*scale,.027,-.137)
}

function gate(b,o){
  const high=o.z===12,h=high?6:2.5,inside=o.y===2832
  b.origin(2719.5,0,o.y,inside?PI:0)
  for(const [y,d,w,tint,material] of [
    [.123,.246,1.226,basalt,'stone'],[.269,.061,1.324,bronze,'brass'],
    [.416,.242,1.165,pearl,'plaster'],[.567,.089,1.242,bronze,'brass']])
    b.block(material,tint,0,h+y,0,8.23,d,w)
  for(const s of sides){
    for(let i=1;i<=5;i++){
      b.block('forged',slate,i*.716*s,h+.42,.604,.647,.171,.072)
      b.block('brass',gold,i*.716*s,h+.42,.654,.111,.111,.036,quarter)
    }
    if(!high){
      const x=4.347*s
      b.box('stone',slate,x,1.432,.422,.543,2.864,.49)
      b.box('plaster',flint,x,1.345,.696,.453,1.98,.091)
      b.block('forged',basalt,x,1.345,.754,.226,1.893,.036)
      b.block('brass',bronze,x,1.345,.783,.067,1.723,.035)
      for(const [y,w,d] of [[.193,.651,.386],[.4,.576,.081],[2.28,.629,.107],[2.447,.65,.267]]){
        b.block('plaster',pearl,x,y,.554,w,d,.573)
        b.block('brass',bronze,x,y+.041,.556,w+.023,.047,.584)
      }
    }
  }
  if(inside)return
  crest(b,h,high?1.26:1.025)
}

// All four native light sources stand one tile forward of their
// supports. Bring a carved corbel out from the merlon to the cup.
function fireBasket(b,o,lights){
  b.origin(o.x+(o.x<2720?-.145:-.752),o.z*.5,o.y)
  b.block('forged',slate,0,-.431,-.584,.433,.813,.381)
  b.block('brass',bronze,0,-.352,-.27,.163,.164,.991,0,-.743)
  for(const [d,h,r,finish,c] of [
    [-.125,.155,.246,'forged',iron],[-.01,.112,.354,'brass',bronze],
    [.122,.185,.467,'forged',basalt],[.23,.083,.578,'brass',gold],
    [.29,.08,.612,'forged',iron]])b.tower(finish,c,0,d,0,r,h,r)
  for(let i=0;i<8;i++){
    const a=i*quarter
    b.spire('brass',bronze,.271*sin(a),.481,.271*cos(a),.082,.422,.082,0,.087,a)
    if(o.shape===435&&!(i%2))b.fire('flame',i%4?0xfc6817:0xffbe5a,.119*sin(a),.269,.119*cos(a),
      1.5,2.823+.518*cos(i*2),1.52,.186*sin(a))
  }
  if(o.shape!==435)return
  b.panel('aura',0xffaa43,0,.614,.251,2.83,2.96)
  lights.push(b.point(0,.752,.109))
}


// The arcade follows the eighteen paired pillars that carry the
// battlement. A rebuilt patch can omit its far edge, so spring each
// arch only when both feet are present in the current survey.
const across=[2697,2705,2713,2727,2735,2743]
const down=[2793,2801,2808,2815,2823]
function column(b,o){
  b.origin(o.x-.5,o.z*.5,o.y-.5)
  const top=o.z===6
  if(!top)b.shade(0,.005,0,3,3)
  b.tower('plaster',pearl,0,1.25,0,1.459,2.5,1.459,0,0,quarter/2)
  for(const [y,h,d,mat,tint] of [
    [.092,.185,2.048,'stone',slate],[.218,.081,2.015,'brass',bronze],
    [.358,.215,1.914,'stone',flint],[.529,.137,1.856,'plaster',bone],
    [.604,.051,1.792,'brass',bronze],[.695,.14,1.634,'polished',lapis],
    [.765,.046,1.625,'brass',gold],[.854,.144,1.553,'plaster',bone],
    [2.384,.245,1.558,'polished',lapis],[2.26,.079,1.621,'brass',bronze],
    [2.46,.023,1.595,'brass',gold]]){
    const draw=d>=2?b.block:b.tower
    draw(mat,tint,0,top?2.5-y:y,0,d,h,d,0,0,d>=2?0:quarter/2)
  }
  for(let i=0;i<8;i++){
    const a=i*quarter,u=sin(a),v=cos(a)
    b.block('plaster',flint,.67*u,top?.884:1.616,.67*v,.108,1.322,.029,0,0,a)
    if(b.near){
      b.block('brass',bronze,.681*u,top?.898:1.602,.681*v,.022,1.221,.024,0,0,a)
      b.block('brass',gold,.722*u,top?.127:2.373,.722*v,.109,.109,.068,quarter,0,a)
    }
  }
}

function bracket(b,mat,c,x1,y1,x2,y2,z,h,d){
  b.block(mat,c,(x1+x2)/2,(y1+y2)/2,z,hypot(x2-x1,y2-y1)+.019,h,d,atan2(y2-y1,x2-x1))
}
function arcade(b,x,y,u,v){
  b.origin((x+u)/2-.5,0,(y+v)/2-.5,x===u?half:0)
  const length=u-x+v-y,r=length*.5-.378
  b.block('forged',basalt,0,5.39,0,length,.245,.739)
  b.block('brass',bronze,0,5.246,0,length,.054,.722)
  for(const s of sides){
    const start=length*.5-.82
    // A carved knee under each capital leaves the lanes between
    // shafts open, including the full height at the four corners.
    b.block('plaster',flint,s*start,4.997,0,1.08,.416,.726)
    for(let i=0;i<6;i++){
      const a=i*half/6,c=(i+1)*half/6
      const px=s*r*cos(a),qx=s*r*cos(c),py=3.47+1.673*sin(a),qy=3.47+1.673*sin(c)
      bracket(b,'plaster',i%2?pearl:bone,px,py,qx,qy,0,.314,.651)
      for(const f of sides)bracket(b,'brass',bronze,px,py,qx,qy,.329*f,.084,.036)
    }
    for(const f of sides){
      b.tower('brass',bronze,s*(start-.405),4.976,.391*f,.505,.088,.505,0,half)
      b.tower('polished',lapis,s*(start-.405),4.976,.453*f,.392,.053,.392,0,half)
      b.block('brass',gold,s*(start-.405),4.976,.49*f,.194,.194,.044,quarter)
    }
  }
  b.block('forged',slate,0,5.154,0,.421,.566,.812)
  for(const s of sides)b.block('brass',gold,0,5.135,s*.42,.202,.202,.067,quarter)
}

function pillar(b,o,objects){
  column(b,o)
  if(o.z!==6)return
  const {x,y}=o
  const span=(u,v)=>{
    if(u&&v&&objects.some(t=>t.shape===687&&t.x===u&&t.y===v&&t.z===6&&!t.actor))arcade(b,x,y,u,v)
  }
  if(y===2793||y===2823)span(across[across.indexOf(x)+1],y)
  if(x===2697||x===2743)span(x,down[down.indexOf(y)+1])
}

function rail(b,o,lights){
  const {x,y,z,w,d}=o
  b.origin(x-(w-1)*.5,z*.5,y-(d-1)*.5,w<d?half:0)
  const l=Math.max(w,d)
  if(o.shape===420){
    b.shade(0,.009,0,1.031,.991)
    b.tower('plaster',flint,0,.451,0,.398,.868,.398)
    for(const [h,r,height,c] of [[.071,.532,.152,slate],[.16,.471,.062,bronze],
      [.777,.465,.057,bronze],[.856,.538,.126,basalt],[.923,.549,.035,gold]]){
      b.tower('brass',c,0,h,0,r,height,r)
    }
    const lamp=z===3&&(y===2811||y===2804)&&(x===2716||x===2723)
    if(lamp){
      b.tower('forged',iron,0,.974,0,.498,.067,.498)
      for(let i=0;i<5;i++){
        const a=i*PI*.4
        b.fire('flame',i%2?0xfe8328:0xffc053,.105*cos(a),.996,.105*sin(a),1.22,2.095+.521*cos(2*a),1.243)
      }
      for(const t of [0,PI])b.panel('aura',0xffb160,0,1.25,.145,2.413,2.582,1,0,0,t)
      lights.push([...b.point(0,1.426,0),2.9])
    }else b.spire('brass',bronze,0,.978,0,.468,.102,.468)
    return
  }
  for(const [h,w,c] of [[.233,.086,iron],[.695,.055,bronze],[.786,.116,basalt],[.857,.034,gold]])
    b.block('brass',c,0,h,0,l+.685,w,.166)
  for(let i=0;i<l;i++){
    const px=i+.5-l*.5
    b.block('forged',iron,px,.479,0,.042,.449,.084)
    for(const s of sides)b.block('brass',bronze,px,.472,0,.347,.042,.091,quarter*s)
    b.block('brass',gold,px,.472,0,.094,.094,.126,quarter)
  }
}

// A raised manuscript rests on the actual 718 pedestal. Geometry for
// the scroll belongs only to the movable shape so it vanishes on pickup.
function pedestal(b){
  b.shade(0,.01,0,2.853,2.827)
  for(const [y,h,d,mat,c] of [
    [.052,.104,2,'stone',slate],[.131,.056,1.944,'brass',bronze],
    [.213,.11,1.813,'plaster',pearl],[.283,.051,1.672,'brass',gold],
    [.498,.401,1.591,'forged',lapis],[.722,.061,1.668,'brass',gold],
    [.791,.112,1.774,'plaster',pearl],[.896,.115,1.927,'stone',slate],
    [.965,.038,1.944,'brass',bronze],[.986,.031,1.889,'polished',basalt]])
    b.box(mat,c,0,y,0,d,h,d)
  for(let i=0;i<4;i++){
    b.origin(2719.5,1.5,2807.5,half*i)
    b.block('brass',gold,0,1.005,.853,1.748,.009,.027)
    b.block('brass',bronze,0,1.004,.806,1.656,.006,.018)
    for(const s of sides){
      for(let j=0;j<4;j++)
        b.block('brass',bronze,s*(.331+j*.1),.499,.805,.078,.078,.055,quarter)
      b.tower('brass',bronze,s*.709,.501,.71,.239,.493,.239)
      b.block('brass',gold,s*.724,1.012,.749,.144,.021,.147,0,0,quarter)
    }
    b.block('brass',bronze,0,.484,.832,.344,.344,.126,quarter)
    b.block('polished',verdigris,0,.484,.917,.259,.259,.051,quarter)
    b.block('brass',gold,0,.484,.966,.131,.131,.059,quarter)
  }
}
function manuscript(b){
  b.origin(2719.5,2.5,2807.5,.046)
  b.shade(0,.01,0,1.774,1.518)
  b.block('linen',0xffdf9f,0,.052,0,1.235,.041,.945)
  for(const s of sides){
    b.cylinder('linen',0xffdf9f,0,.123,.493*s,.203,1.25,.203,half)
    b.block('brass',bronze,s*.523,.076,0,.017,.007,.912)
    for(const end of sides){
      b.cylinder('brass',bronze,.656*end,.123,.493*s,.238,.081,.238,half)
      b.cylinder('brass',gold,.719*end,.123,.493*s,.115,.064,.115,half)
    }
  }
  // Fine strokes give the same impression of ink as frame 1. Reading
  // the object still opens its original text through the regular action.
  for(let i=0;i<10;i++){
    const h=-.291+.061*i
    if(!i){
      b.block('cloth',0x99351b,0,.078,h,.482,.009,.019)
      continue
    }
    for(let j=0;j<9;j++){
      const width=.038+.046*(.5+.5*sin(i*3.1+j*119))
      if(j>6&&i%3===0)break
      b.block('cloth',0x735434,-.401+j*.1,.077,h,width,.008,.015)
    }
  }
}

function step(b,h,y,top){
  // Detail the vertical face only. The real floor slabs and the raised
  // carpet supply all three tread surfaces and their collision heights.
  b.origin(2719.5,h,y+.5)
  b.block('forged',slate,0,-.258,.023,8,.457,.067)
  for(const dy of [-.041,-.432]){
    b.block('brass',bronze,0,dy,.073,8,.068,.062)
    b.block('brass',gold,0,dy,.106,8,.017,.013)
  }
  for(let i=0;i<8;i++){
    const x=i-3.5
    b.block('polished',lapis,x,-.239,.064,.965,.315,.028)
    b.block('brass',bronze,x,-.239,.103,.206,.206,.054,quarter)
    b.block('polished',top?verdigris:pearl,x,-.239,.141,.139,.139,.032,quarter)
    for(const s of sides)b.block('brass',bronze,x+s*.292,-.239,.099,.245,.037,.035)
  }
}

export function codexProp(b,o,lights,objects=[]){
  if(o.actor)return false
  const {x,y,z,shape,frame}=o
  if(shape===945&&y===2849&&z===0&&((x===2713&&frame===0)||(x===2730&&frame===1))){
    guardian(b,o)
    return true
  }
  if(x<2696||x>2743||y<2792||y>2840)return false
  if(shape===368&&x===2719&&(y===2823&&z===12||z===5&&(y===2832||y===2839))){
    gate(b,o)
    return false
  }
  if((shape===435||shape===481)&&(x===2715||x===2725)&&(y===2840&&z===7||y===2824&&z===14)){
    fireBasket(b,o,lights)
    return true
  }
  if(x===2719&&(shape===1014&&(y===2823&&z===0||y===2819&&z===1)||shape===269&&y===2811&&z===2)){
    step(b,(z+1)*.5,y,z===2)
    return false
  }
  if(shape===687&&across.includes(x)&&down.includes(y)&&(z===1||z===6)&&frame===0&&
    (x===2697||x===2743||y===2793||y===2823)){
    pillar(b,o,objects)
    return true
  }
  if(x>=2703&&x<=2736&&y>=2799&&y<=2816&&(z===2||z===3)&&
    (shape===420||shape===421||shape===422||shape===378||shape===538)){
    rail(b,o,lights)
    return true
  }
  if(x===2720&&y===2808){
    if(shape===718&&z===3){
      b.origin(x-.5,1.5,y-.5)
      pedestal(b)
      return true
    }
    if(shape===797&&frame===1&&o.quality===27&&z===5){
      manuscript(b)
      return true
    }
  }
  return false
}
