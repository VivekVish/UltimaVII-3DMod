// One sculpture per appearance, shared by the world, placement and pack.
// Y=0 rests on the surface. Clothing faces +Z and is hollow at the openings.
import {BoxGeometry,BufferGeometry,Float32BufferAttribute,SphereGeometry} from './lib/three.module.min.js'

const {PI,sin,cos}=Math,sides=[-1,1]
const iron=0x43505e,steel=0x869bab,silver=0xc8d8de,dark=0x19191e,edge=0x352018,
  leather=0x773b21,russet=0xb06734,brass=0xc7893f,gold=0xfacf76,blue=0x285b72,
  azure=0x4aaecc,gem=0x86fcf7
const stud=new SphereGeometry(1,6,3),jewel=new SphereGeometry(1,12,7),box=new BoxGeometry()

// Loft ellipses through [height, half width, half depth, x, z] stations.
// Returning down the inside of a cuff gives the lip thickness and the
// lining its own inward normals. Partial arcs leave open faces on hoods.
function loft(rows,n,start,end){
  const p=[],uv=[],idx=[],closed=end-start===2*PI
  const count=closed?n:n+1
  for(const [i,[y,w,d,x=0,z=0]] of rows.entries()){
    for(let j=0;j<count;j++){
      if(!closed&&!w&&j===n&&i===rows.length-1)continue
      const a=start+(end-start)*j/n
      p.push(x+w*sin(a),y,z+d*cos(a))
      uv.push(j/n,i/(rows.length-1))
      if(!i||!closed&&j===n)continue
      const a0=i*count+j,a1=i*count+(j+1)%count
      if(rows[i-1][1])idx.push(a0-count,a1-count,a0)
      if(w)idx.push(a1-count,a1,a0)
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

// A single raised lap repeats around the coat. Narrow mail links lean
// against alternate neighbours while broad scales overlap like shingles.
const lap=loft([[0,.08,.16],[.19,.49,.39],[.81,.5,.21],[1,.39,.035]],4,-1.61,1.61)
const link=loft([[0,.5,.5],[.083,.305,.305]],8,0,2*PI).rotateX(PI/2)
function tailor(near){
  const parts=[]
  const put=(geometry,c,x=0,y=0,z=0,w=1,h=1,d=1,roll=0,yaw=0,finish='polished',pitch=0)=>
    parts.push([geometry,finish,c,x,y,z,w,h,d,roll,pitch,yaw])
  function shell(c,rows,finish='polished',start=0,end=2*PI,n=20){
    put(loft(rows,near?n:8,start,end),c,0,0,0,1,1,1,0,0,finish)
  }
  function pin(c,x,y,z,r=.012){
    if(near)put(stud,c,x,y,z,r,r,r)
  }
  function band(c,y,w,d,h,x=0,z=0){
    const r=Math.min(h*.21,.005)
    shell(c,[[y,w-.013,d-.013,x,z],[y,w-r,d-r,x,z],[y+r,w,d,x,z],
      [y+h-r,w,d,x,z],[y+h,w-r,d-r,x,z],[y+h,w-.013,d-.013,x,z]],'brass')
  }
  function buckle(x,y,z,w){
    const h=w*.65,t=w*.094
    put(box,leather,x,y,z,w,h,t)
    if(!near)return
    for(const s of sides){
      put(box,brass,x+s*w*.5,y,z+t,t,h,t)
      put(box,s>0?gold:brass,x,y+s*h*.5,z+t,w+t,t,t)
    }
    put(box,gold,x-.22*w,y,z+t*1.36,w*.65,t*.63,t*.75)
    pin(gold,x+w*.24,y,z+t*.67,t*.77)
  }
  function mouth(y,w,d,x=0,z=0){
    shell(edge,[[y,w,d,x,z],[y,w-.012,d-.012,x,z],[y-.044,w-.017,d-.017,x,z]],'iron')
    shell(dark,[[y-.045,w-.014,d-.014,x,z],[y-.05,0,0,x,z]],'iron')
  }
  function mail(rows,scales=false,x=0,start=0,end=2*PI){
    if(!near)return
    const n=scales?20:x?12:24
    const hues=scales?[0x798c9f,0x92a5b5,0x657688]:[0x96a4b3,0xb5c3cc,0x8b97a1]
    for(const [i,[y,w,d]] of rows.entries()){
      const [y0,w0,d0]=rows[i?i-1:i+1]
      for(let j=0;j<n;j++){
        const a=(j+(i%2)*.5)*2*PI/n
        if(a<start||a>end)continue
        const t=Math.atan2(d*sin(a),w*cos(a))
        const span=2*PI/n*Math.hypot(w*cos(a),d*sin(a))
        const pitch=Math.atan(((d-d0)*cos(a)**2+(w-w0)*sin(a)**2)/(y-y0))
        const c=hues[(j+2*i)%3]
        if(scales)put(lap,c,x+(w+.005)*sin(a),y,(d+.005)*cos(a),span*1.16,.09,.056,0,t,'polished',pitch)
        else put(link,c,x+(w+.008)*sin(a),y,(d+.008)*cos(a),span*.89,.048,.062,i%2?.48:-.48,t,'polished',pitch)
      }
    }
  }
  return {parts,near,put,shell,pin,band,buckle,mouth,mail}
}

function helm({near,shell,pin,put,mail},shape,frame){
  const hood=shape===444,coif=shape===539,hide=shape===1004,magic=shape===383
  const shade=hide?leather:hood?(frame?0x776846:0x894125):coif?iron:magic?blue:0x505c6c
  const rim=hide?russet:hood?0xad945d:coif?steel:magic?gold:silver
  const f=hide||hood?'iron':'polished'
  // The recessed opening remains dark through the eye slit.
  shell(dark,[[.009,0,0],[.009,.154,.174],[.25,.163,.173],[.289,.133,.155]],'iron')
  shell(shade,[[.009,.151,.166],[.012,.183,.195],[.109,.176,.198],[.293,.183,.205]],f,.83,2*PI-.83)
  if(hood||coif||hide)for(const s of sides){
    // Close the two cut edges between the cheek and the dark lining,
    // including the far edge visible at grazing angles in the turntable.
    const y=hide?.138:.174,h=hide?.268:.198
    shell(rim,[[y-h/2,.009,.026,s*.13,.126],[y+h/2,.011,.03,s*.139,.126]],f,0,2*PI,8)
  }
  shell(shade,[[.263,.166,.203],[.278,.195,.226],[.324,.186,.209],[.398,.145,.181,0,-.021],
    [.446,.09,.104,0,-.038],[.469,0,0,0,hood?-.137:-.038]],f)
  shell(rim,[[.251,.164,.19],[.259,.197,.232],[.284,.2,.232],[.295,.187,.215]],f)
  if(near){
    // The reinforcing ribs follow the dome over the crown and down the back.
    for(let j=0;j<6;j++){
      const a=j*PI/3
      shell(hood?0x6b4e39:hide?edge:magic?azure:steel,[[.291,.199,.228],[.324,.19,.214],
        [.398,.15,.186,0,-.021],[.446,.095,.11,0,-.038],[.473,0,0,0,hood?-.137:-.038]],
        f,a-.061,a+.061,3)
      pin(rim,.191*sin(a),.318,.216*cos(a),.009)
    }
    if(!hood)put(jewel,rim,0,.466,-.038,.034,.014,.034)
  }
  if(coif||hood){
    shell(shade,[[.008,0,0],[.008,.301,.239],[.038,.295,.243],
      [.102,.186,.189],[.119,.17,.18]],f)
    shell(rim,[[.011,.305,.246],[.03,.302,.247],[.037,.293,.243]],f)
    if(coif){
      mail([[.051,.273,.231],[.077,.228,.211]])
      mail(Array.from({length:5},(_,i)=>[.117+.031*i,.177,.201]),false,0,.91,2*PI-.91)
    }
    for(const s of sides){
      shell(rim,[[.086,.143,.151],[.104,.181,.208],[.267,.193,.212]],f,
        s*.83-.055,s*.83+.055,3)
      if(near)for(let j=0;j<6;j++)pin(hood?edge:silver,s*.135,.123+j*.022,.152,.006)
      pin(gold,s*.123,.102,.145,.015)
    }
    return
  }
  if(!hide){
    // Layered visor, a rolled lower edge, brass vents and side pivots.
    shell(shade,[[.009,.147,.185],[.021,.18,.214],[.178,.193,.261],[.216,.196,.256]],f,-1.47,1.47)
    for(const [y,w,d] of [[.02,.181,.214],[.205,.197,.262]])
      shell(rim,[[y,w,d],[y+.012,w+.001,d+.004]],'brass',-1.49,1.49)
    shell(rim,[[.017,.18,.217],[.181,.198,.275],[.224,.2,.266],[.284,.194,.238]],'brass',-.083,.083,4)
    for(const s of sides){
      pin(brass,s*.194,.201,.04,.034)
      pin(rim,s*.216,.202,.04,.018)
      if(near)for(let i=0;i<5;i++){
        const a=s*(.22+i*.178)
        for(const y of [.099,.147]){
          const t=y-.021
          put(stud,dark,(.181+.083*t)*sin(a),y,(.215+.3*t)*cos(a),.011,.017,.004,0,a,'iron',.28)
        }
      }
    }
  }
  for(const s of sides){
    for(let j=0;j<5;j++){
      const a=s*(.15+j*.3)
      pin(hide?brass:gold,.199*sin(a),.272,.232*cos(a),.009)
    }
    if(hide){
      shell(rim,[[.012,.188,.2],[.025,.193,.203],[.11,.181,.207],[.279,.194,.222]],
        'iron',s*.86-.055,s*.86+.055,3)
      for(let j=0;j<7;j++)pin(brass,s*.143,.033+j*.029,.131,.006)
    }
    if(magic){
      shell(steel,[[.251,.038,.061,s*.167],[.299,.051,.081,s*.195],[.356,.045,.06,s*.255],
        [.446,.028,.037,s*.293,0],[.526,0,0,s*.281,-.036]],'brass')
      if(near)for(let i=0;i<3;i++)
        put(stud,azure,s*(.196+i*.028),.311+i*.023,.046,.018,.069,.023,-s*.63)
    }
  }
  if(magic){
    put(stud,gold,0,.31,.222,.044,.058,.022)
    put(stud,gem,0,.31,.24,.029,.041,.015)
  }
}

function cuirass({shell,band,pin,mail,mouth,near,put,buckle},shape){
  const plate=shape===573,antique=shape===836,hard=plate||antique
  const base=plate?steel:antique?0x967552:iron,rim=antique?gold:plate?silver:brass
  shell(edge,[[.008,0,0],[.008,.248,.16],[.029,.244,.152],[.28,.215,.134],[.37,.248,.133]],'iron')
  const thorax=[[.211,.205,.136],[.252,.222,.143],[.319,.248,.175],[.441,.279,.196],
    [.549,.27,.168],[.603,.227,.129],[.618,.129,.107],[.655,.117,.092]]
  shell(base,thorax)
  mouth(.656,.117,.092)
  band(rim,.621,.13,.106,.035)
  if(hard){
    for(let i=0;i<3;i++){
      const y=.024+i*.065,w=.26-.011*i,d=.172-.009*i
      shell(i===1?antique?0x78583b:0x728596:base,[[y,w-.019,d-.016],[y+.006,w,d],[y+.073,w-.012,d-.01]])
      if(near)band(rim,y+.005,w+.003,d+.002,.011)
    }
    if(near){
      // Fine ribs follow the exact breastplate stations front and back.
      for(const a of [0,PI])for(const offset of [-.72,-.39,0,.39,.72]){
        const t=a+offset
        const rows=thorax.slice(1,7).map(([y,w,d])=>[y,w+.005,d+.005])
        shell(offset?rim:brass,rows,'brass',t-.023,t+.023,2)
        for(const [y,w,d] of [rows[1],rows[4]])pin(antique?gold:brass,w*sin(t),y,d*cos(t),.009)
      }
      for(const s of sides){
        // A shallow scallop catches the light along the top of the plackart.
        for(let i=0;i<6;i++){
          const a=s*(.07+i*.139)
          pin(rim,.263*sin(a),.362-.035*i/5,.185*cos(a)-.009*i/5,.012)
        }
      }
    }
    if(antique){
      put(stud,edge,0,.446,.192,.07,.087,.018)
      put(stud,gold,0,.446,.204,.057,.073,.018)
      put(stud,0x893024,0,.446,.218,.032,.046,.017)
    }
  }else{
    shell(iron,[[.027,.251,.164],[.197,.231,.143],[.279,.225,.15]])
    const scales=shape===570
    const rows=(count,y0,w0,d0,w1,d1)=>Array.from({length:count},(_,i)=>{
      const t=i/(count-1)
      return [y0+i*(scales?.059:.032),w0+(w1-w0)*t,d0+(d1-d0)*t]
    })
    mail(rows(scales?3:5,scales?.02:.045,.249,.163,.232,.148),scales)
    mail(rows(scales?4:7,scales?.24:.263,.23,.15,.278,.197),scales)
    mail(rows(scales?2:4,scales?.468:.484,.281,.194,.264,.164),scales)
    if(near){
      shell(iron,[[.548,.267,.168],[.555,.278,.18],[.602,.234,.136],[.62,.129,.115]])
      band(rim,.551,.281,.183,.012)
      for(let j=0;j<18;j++){
        const a=PI*j/9
        pin(brass,.254*sin(a),.581,.156*cos(a),.008)
      }
    }
  }
  band(edge,.186,.247,.165,.067)
  buckle(0,.22,.168,.102)
  for(const s of sides){
    const x=s*.264
    shell(leather,[[.344,.075,.092,x],[.414,.091,.115,x],[.596,.068,.084,x]],'iron')
    for(let i=0;i<3;i++){
      const y=.36+i*.075,w=.086+.014*i,d=.118+.015*i,u=x+s*(.055-i*.026)
      shell(hard?base:steel,[[y,0,0,u],[y,w,d,u],[y+.05,w,d,u],[y+.101,w*.81,d*.77,u-s*.022],
        [y+.125,0,0,u-s*.045]],'polished',0,2*PI,14)
      if(near)band(rim,y+.005,w+.004,d+.004,.014,u)
      pin(brass,u,y+.031,d)
    }
    if(near){
      for(const a of [s*.81,PI+s*.81]){
        const rows=thorax.slice(3,7).map(([y,w,d])=>[y,w+.009,d+.014])
        shell(edge,rows,'iron',a-.132,a+.132,5)
        for(const [y,w,d] of rows.slice(0,3))pin(gold,w*sin(a),y,d*cos(a),.011)
      }
    }
  }
}

function gloves({shell,band,mouth,pin,put,near},shape){
  const magic=shape===835,soft=shape===579
  const base=soft?leather:magic?blue:steel,rim=soft?russet:magic?gold:silver
  const f=soft?'iron':'polished'
  for(const s of sides){
    const x=s*.125
    // Individually tapered fingers curve towards the palm. The shorter
    // fingers end slightly above the table, each with a raised knuckle.
    for(let i=0;i<4;i++){
      const u=x+s*(i-1.5)*.034,h=[.014,.004,.008,.028][i]
      shell(base,[[h,0,0,u,-.025],[h+.009,.015,.017,u,-.021],
        [.061,.019,.019,u,.005],[.128,.018,.027,u,.011]],f,0,2*PI,8)
      if(near){
        shell(soft?edge:iron,[[.061,.02,.02,u,.005],[.067,.02,.02,u,.005]],f,0,2*PI,8)
        put(jewel,rim,u,.118,.03,.017,.023,.016)
      }
    }
    shell(base,[[.108,0,0,x],[.113,.072,.038,x],[.16,.084,.042,x],[.217,.065,.036,x]],f)
    put(near?jewel:stud,soft?russet:base,x-s*.073,.152,-.023,.03,.073,.039,-s*.46,0,f)
    shell(base,[[.194,.061,.041,x],[.208,.071,.045,x],[.289,.102,.07,x],
      [.302,.1,.067,x]],f)
    mouth(.302,.1,.067,x)
    if(near){
      band(edge,.19,.078,.045,.028,x)
      band(rim,.286,.106,.074,.018,x)
      for(let j=0;j<3;j++)
        put(stud,rim,x+(j-1)*.033,.157,.04-.004*Math.abs(j-1),.005,.036,.006)
      pin(gold,x,.204,.043,.012)
      for(let j=0;j<12;j++){
        const a=j*PI/6
        pin(soft?russet:brass,x+.096*sin(a),.275,.066*cos(a),.005)
      }
    }
    if(magic){
      put(stud,gold,x,.25,.06,.027,.032,.009,0,0,'brass',.28)
      put(stud,gem,x,.25,.068,.019,.023,.008,0,0,'polished',.28)
    }
  }
}

function collar({shell,pin,buckle,near},shape){
  const belt=shape===584,metal=shape===586
  const f=metal?'polished':'iron',base=metal?steel:leather,rim=metal?silver:russet
  const w=belt?.241:.162,d=belt?.151:.134,h=belt?.115:.153
  const t=belt?0:.048
  shell(base,[[.005,w+t-.018,d+t-.018],[.005,w+t,d+t],[.046,w+t*.42,d+t*.42],
    [h*.65,w,d],[h,w,d],[h,w-.016,d-.016]],f)
  shell(metal?iron:edge,[[h,w-.016,d-.016],[h*.65,w-.016,d-.016],
    [.047,w+t*.42-.016,d+t*.42-.016],[.005,w+t-.018,d+t-.018]],f)
  for(const [y,r] of [[.004,t],[h-.02,0]]){
    shell(rim,[[y,w+r-.014,d+r-.014],[y+.004,w+r+.004,d+r+.004],[y+.016,w+r+.002,d+r+.002],
      [y+.02,w+r-.012,d+r-.012]],f)
  }
  const z=d+t*.23
  buckle(0,h*.52,z,.089)
  if(near){
    for(let j=1;j<16;j++){
      const a=j*PI/8
      pin(metal?silver:brass,(w+t*.24)*sin(a),h*.54,(d+t*.24)*cos(a),.009)
    }
    for(let j=0;j<30;j++){
      const a=j*PI/15
      // Punched cord holes and the embossing on the gorget follow the flare.
      if(metal){
        shell(j%2?steel:silver,[[.017,w+.044,d+.044],[.046,w+.026,d+.026],[.057,w+.018,d+.018]],
          'brass',a-.06,a+.06,3)
      }else{
        const r=belt?0:.03
        pin(russet,(w+r)*sin(a),.029,(d+r)*cos(a),.004)
        pin(russet,w*sin(a),h-.028,d*cos(a),.004)
      }
    }
  }
}

// The magic gorget has a standing band and a fluted skirt. Return the
// lining to the underside of the hem so the throat stays open in both
// directions when the player turns it over.
function magicGorget({shell,put,pin,near}){
  const midnight=0x193458,cobalt=0x2560a1,ice=0xe0f6ff
  const rim=(c,rows)=>shell(c,rows,'brass',0,2*PI,36)
  shell(midnight,[[.005,.228,.197],[.006,.248,.217],[.02,.246,.215],
    [.057,.187,.165],[.086,.155,.138],[.118,.148,.13],
    [.158,.153,.135],[.176,.16,.142],[.176,.14,.122]],'polished',0,2*PI,36)
  shell(iron,[[.176,.14,.122],[.123,.131,.113],[.078,.138,.121],
    [.042,.177,.151],[.005,.228,.197]],'iron',0,2*PI,36)
  rim(silver,[[.004,.228,.197],[.004,.246,.215],[.009,.255,.224],
    [.017,.253,.222],[.022,.24,.209]])
  rim(steel,[[.077,.163,.145],[.081,.166,.149],[.092,.16,.143],[.096,.151,.134]])
  rim(silver,[[.153,.15,.132],[.158,.162,.144],[.171,.166,.148],
    [.179,.162,.144],[.18,.142,.124],[.175,.138,.12],[.165,.14,.122]])
  if(near){
    rim(ice,[[.083,.167,.15],[.087,.164,.147]])
    rim(azure,[[.144,.152,.134],[.148,.155,.137],[.152,.152,.134]])
    for(let i=0;i<24;i++){
      const a=PI*i/12
      if(!i)continue
      // Alternate long raised silver ribs and short enamel facets.
      shell(i%2?cobalt:silver,[[.018,.241,.211],[.025,.246,.216],
        [.051,.2,.177],[.061,.183,.161],i%2?[.068,.171,.15]:[.085,.161,.144]],
        'polished',a-.044,a+.044,2)
      if(i%2)pin(ice,.217*sin(a),.04,.191*cos(a),.006)
      else{
        put(box,steel,.149*sin(a),.12,.131*cos(a),.035,.035,.009,PI/4,a,'brass')
        put(stud,azure,.154*sin(a),.12,.136*cos(a),.012,.017,.009,0,a)
      }
    }
  }
  // Incline the bezel against the breast. Cut a flat table and separate
  // facets into the stone to keep the blue highlight as it is rotated.
  const cut=loft([[-1,.72,.72],[0,1,1],[.41,.92,.92],[1,.52,.52],[1,0,0]],
    8,0,2*PI).rotateX(PI/2).toNonIndexed()
  cut.computeVertexNormals()
  const pitch=-.51
  function set(c,z,w,h,d,material='brass'){
    put(cut,c,0,.085-z*sin(pitch),.167+z*cos(pitch),w,h,d,0,0,material,pitch)
  }
  set(steel,0,.066,.084,.015)
  set(ice,.009,.059,.078,.02)
  set(midnight,.019,.048,.062,.018,'polished')
  set(0x2388ef,.029,.042,.056,.019,'polished')
  if(near){
    for(const s of sides){
      pin(silver,s*.044,.097,.182,.008)
      pin(ice,0,.093+s*.058,.184-s*.033,.009)
    }
  }
}

function shoes({shell,mouth,band,pin,put,near},shape){
  const low=shape===585,magic=shape===587
  const base=low?0xa46837:magic?blue:0x55583a,rim=low?russet:magic?gold:leather
  for(const s of sides){
    const x=s*.109,z=s*.045-.079
    shell(edge,[[.002,0,0,x,z+.095],[.002,.092,.195,x,z+.095],[.037,.097,.199,x,z+.095]],'iron')
    shell(base,[[.03,.094,.193,x,z+.095],[.048,.096,.196,x,z+.095],
      [.085,.09,.174,x,z+.077],[.116,.076,.123,x,z+.022],[.129,.079,.105,x,z]],'iron')
    if(low)mouth(.129,.079,.105,x,z)
    else{
      const h=magic?.435:.539
      shell(base,[[.108,.077,.102,x,z],[.176,.078,.094,x,z],[.246,.093,.113,x,z],
        [.288,.086,.108,x,z],[h-.097,.103,.123,x,z],[h,.094,.119,x,z]],'iron')
      mouth(h,.094,.119,x,z)
      shell(rim,[[h-.102,.108,.131,x,z],[h-.085,.11,.13,x,z],
        [h,.1,.123,x,z]],'iron')
      if(near){
        for(const y of [.182,.206,.261])band(edge,y,y<.19?.085:.096,y<.19?.101:.115,.012,x,z)
        for(let j=0;j<7;j++){
          const a=(j-3)*.396
          pin(magic?gem:brass,x+sin(a)*.107,h-.05,z+cos(a)*.126,.008)
        }
        band(magic?gold:russet,h-.104,.113,.132,.012,x,z)
      }
      if(magic)put(stud,gem,x,.319,z+.111,.021,.043,.012)
    }
    if(near){
      band(rim,.035,.098,.202,.013,x,z+.095)
      for(let i=0;i<3;i++){
        const dir=i%2?1:-1
        put(jewel,edge,x,.108+i*.008,z+.179-i*.025,.06,.005,.006,dir*.071,dir*.246,'iron')
        for(const side of sides)pin(brass,x+side*.05,.101+i*.008+side*dir*.004,z+.179-i*.025-side*dir*.012,.007)
      }
      for(let i=0;i<19;i++){
        const a=i*.168-1.51
        pin(russet,x+.096*sin(a),.059,z+.089+.191*cos(a),.004)
      }
    }
  }
}

function leggings({shell,mouth,mail,pin,band,put,buckle,near},shape){
  const greaves=shape===353,magic=shape===686,chain=shape===575
  const base=magic?blue:chain?iron:steel,rim=magic?gold:chain?brass:silver
  if(!greaves){
    shell(base,[[.611,0,0],[.615,.215,.116],[.722,.25,.146],[.846,.226,.131]])
    band(edge,.785,.25,.154,.061)
    mouth(.846,.231,.135)
    buckle(0,.815,.154,.083)
    if(chain)mail([[.63,.226,.124],[.663,.236,.132],[.696,.246,.14],[.729,.248,.145],[.76,.242,.141]])
  }
  for(const s of sides){
    const x=s*.128,h=greaves?.42:.368
    shell(base,[[.005,0,0,x],[.005,.084,.09,x],[.056,.075,.077,x],[.242,.104,.108,x],
      [h-.022,.092,.103,x],[h,.097,.11,x]])
    if(greaves)mouth(h,.097,.11,x)
    else{
      shell(base,[[.327,.087,.101,x],[.454,.11,.117,x],[.613,.12,.129,x],[.706,.116,.135,x],[.742,.068,.09,x]])
      if(chain){
        for(const start of [.086,.473])mail(Array.from({length:7},(_,i)=>{
          const t=i/6
          const w=start>.4?.111+.009*t:.082+.022*sin(t*2.1)
          return [start+i*.033,w,w+.006]
        }),false,x)
      }
      put(near?jewel:stud,chain?edge:steel,x,.37,.08,.102,.108,.082)
      put(near?jewel:stud,magic?azure:leather,x,.373,.124,.073,.086,.046)
      pin(rim,x,.376,.167,.016)
    }
    if(near){
      for(const [y,w,d] of [[.011,.088,.093],[.052,.081,.082],[h-.055,.102,.114],[h-.016,.101,.114]])
        band(rim,y,w,d,.015,x)
      if(!chain){
        for(const a of [0,-.53,.53])shell(a?base:rim,[[.064,.079,.083,x],[.242,.109,.117,x],[h-.028,.098,.116,x]],'brass',a-.061,a+.061,3)
        if(magic){
          for(const a of [-.42,.42])shell(gold,[[.443,.114,.123,x],[.613,.123,.136,x],[.722,.117,.14,x]],'brass',a-.047,a+.047,3)
          band(rim,.619,.129,.139,.024,x)
          for(let i=0;i<7;i++)pin(azure,x+.127*sin(i*.4-1.2),.651,.14*cos(i*.4-1.2),.009)
        }
        for(const y of [.068,h-.066])for(const side of sides)
          pin(brass,x+side*.053,y,y>.1?.089:.062,.009)
      }
    }
  }
}

// Keep the original leather boots, plate leggings, magic armour and
// crested and Caddellite helmets on their dedicated models.
const makers=new Map([
  [383,helm],[444,helm],[539,helm],[541,helm],[1004,helm],
  [570,cuirass],[571,cuirass],[573,cuirass],[836,cuirass],
  [579,gloves],[580,gloves],[835,gloves],
  [582,collar],[584,collar],[586,collar],[843,magicGorget],
  [585,shoes],[587,shoes],[588,shoes],
  [353,leggings],[575,leggings],[686,leggings]
])
const models=new Map()
export function armourModel({shape,frame}){
  return makers.has(shape)&&(shape!==587||(frame&31)===1)
}
export function portableArmour(b,o){
  if(!armourModel(o))return false
  const make=makers.get(o.shape)
  const frame=o.shape===444?o.frame&1:0
  const key=o.shape*4+frame*2+Number(b.near)
  if(!models.has(key)){
    const work=tailor(b.near)
    make(work,o.shape,frame)
    models.set(key,work.parts)
  }
  for(const [geometry,...args] of models.get(key))b.primitive(geometry)(...args)
  const w=make===cuirass?1.06:make===gloves?.55:.78
  b.shade(0,0,0,w,make===cuirass?.73:make===gloves?.32:.69)
  return true
}
