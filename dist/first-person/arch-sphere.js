import * as T from './lib/three.module.min.js'
import {field,turbulence,fractureStage} from './arch-generator-fields.js'
import {tetraVault} from './arch-tetrahedron.js'
import {cubeVault} from './arch-cube.js'
import {escutcheon,gunwale,inlays,spindle,regulator} from './arch-sphere-ornament.js'

// The four 8x8 quadrants occupy one 16x16 footprint with its south
// edge at 1119.5. The entrance egg is against that edge at (535,1119).
const X=535.5,Z=1111.5,Y=1.23
const half=Math.PI/2,turn=half*4
const steel=0x82889e,bronze=0x996746,gold=0xeab862,slate=0x414451,ash=0x696775
const blue=0x2f61f9,pale=0x86cdff,black=0x1a1a29
const {sin,cos}=Math
const quadrant=o=>o.shape>=234&&o.shape<=237
const signal=o=>o.shape===231
const enclosed=o=>o.shape===968&&o.frame===0
const platform=o=>o.shape===364
const post=o=>o.shape===391&&o.z===0&&o.y===1127&&(o.x===534||o.x===537)

// Keep the collision map unchanged. Blend the ceiling into the surrounding
// rock at the edge of each chamber, sampling the same curve at every seam.
export function sphereVault(x,z) {
  if(x>523&&x<548&&z>1099&&z<1124)
    return Math.max(0,1-((x-X)**2+(z-Z)**2)/144)*8.15
  if(x>574&&x<625&&z>1246&&z<1297)
    return Math.max(0,1-((x-599.5)**2+(z-1271.5)**2)/625)*13.6
  return cubeVault(x,z)||tetraVault(x,z)
}

let hoop,disc
function ring(b,finish,tint,x,y,z,r,t,roll=0,pitch=0,yaw=0) {
  hoop??=new T.TorusGeometry(1,.018,6,56)
  b.primitive(hoop)(finish,tint,x,y,z,r,r,t,roll,pitch,yaw)
}

// The cave leaves two low, solid uprights in front of the red gate.
// Bind them into the adjoining rock. The opening between their inner
// faces remains two tiles wide and the original footpad is one tile back.
function threshold(b,o) {
  const s=o.x===534?-1:1
  b.shade(0,0,0,1.7,1.84)
  b.tower('masonry',0x897971,.041*s,.914,0,.889,1.828,.92,0,0,half/4)
  for(const [y,h,w,finish,tint] of [
    [.117,.234,1.02,'plaster',ash],[.268,.069,.973,'forged',steel],
    [.344,.055,.929,'brass',bronze],[1.494,.063,.896,'brass',bronze],
    [1.596,.137,.94,'plaster',ash],[1.693,.046,.982,'brass',bronze],
    [1.779,.122,1.005,'plaster',0xa88f76],[1.899,.119,.86,'forged',steel]
  ])b.tower(finish,tint,.041*s,y,0,w,h,w,0,0,half/4)
  b.rock('plaster',0x6d625e,s*.18,1.92,-.084,.66,.284,.594,.23,.31,s)
  b.block('forged',slate,.041*s,.926,.43,.49,1.113,.052)
  for(const t of [-1,1]) {
    b.block('brass',bronze,.041*s+t*.197,.921,.466,.026,1.047,.024)
    b.block('brass',gold,.041*s,1.01+t*.35,.468,.066,.066,.026,half/2)
    for(let j=0;j<3;j++)
      b.block('brass',bronze,.041*s+t*.111,.545+j*.067,.475,.169,.021,.021,t*.45)
  }
  for(const [r,c] of [[.184,gold],[.149,bronze]])ring(b,'brass',c,.041*s,1.036,.482,r,.4)
  b.ball('polished',0x521524,.041*s,1.036,.491,.235,.235,.164)
  b.ball('flame',0xd52524,.041*s,1.036,.524,.158,.158,.124)
  b.foliage('flame',0xffaa68,.041*s,1.036,.579,.058,.139,.036)
  for(let j=0;j<9;j++) {
    const w=.24+.16*sin(j*2.387)
    b.rock('plaster',j%2?0x625956:0x958978,.384*s,.116+j*.183,-.17+.271*cos(j),w,w*.847,w,j,.33,j*.62)
  }
}

// Native 364 is a floating octagon of striated silver stone. Keep the two
// gate thresholds flat and fully clear, even on the starting platform.
function island(b,o) {
  disc??=new T.CylinderGeometry(.5,.5,1,8,1,false,Math.PI/8)
  const oct=b.primitive(disc)
  for(const [y,h,w,material,tint] of [
    [.091,.168,5.68,'forged',slate],[.187,.081,5.94,'brass',bronze],
    [.294,.166,6.09,'plaster',ash],[.387,.036,6.2,'forged',steel],
    [.447,.106,6.38,'plaster',0xb7b6cb]
  ])oct(material,tint,0,y,0,w,h,w)
  const goal=o.y===1258&&o.x===602
  gunwale(b,goal)
  for(let i=0;i<8;i++) {
    const a=i*turn/8,s=sin(a),c=cos(a)
    for(const r of [2.66,2.714,2.883]) {
      const rim=r>2.8
      b.block(rim?'forged':'brass',rim?slate:bronze,r*s,.501,r*c,.828*r,.007,rim?.09:.023,0,0,a)
    }
    b.block('flame',goal?gold:0x6788be,2.881*s,.504,2.881*c,.76,.006,.018,0,0,a)
    if(!b.near)continue
    const u=sin(a+half/4),v=cos(a+half/4)
    b.tower('forged',slate,2.847*u,.502,2.847*v,.322,.012,.322,0,0,a)
    b.tower('brass',gold,2.847*u,.51,2.847*v,.193,.009,.193,0,0,a)
    b.foliage('flame',goal?gold:pale,2.847*u,.513,2.847*v,.113,.05,.113)
    for(const r of [-.94,.94])b.block('brass',bronze,2.808*s+c*r,.503,2.808*c-s*r,.044,.011,.214,0,0,a)
  }
  // The prism is offset half a tile from the centre of the final
  // island. Its own inlaid dais replaces the ordinary compass rose.
  if(goal)return
  for(const r of [1.15,1.236])ring(b,'brass',bronze,0,.502,0,r,.42,0,half)
  for(const r of [.678,.725])ring(b,'brass',steel,0,.502,0,r,.29,0,half)
  b.tower('forged',slate,0,.5,0,1.273,.015,1.273,0,0,half/4)
  b.tower('brass',steel,0,.507,0,1.185,.009,1.185,0,0,half/4)
  b.tower('polished',black,0,.512,0,1.144,.006,1.144,0,0,half/4)
  for(let i=0;i<8;i++) {
    const a=i*turn/8,s=sin(a),c=cos(a)
    b.foliage('brass',i%2?bronze:gold,s*.31,.517,c*.31,.142,.021,i%2?.277:.458,0,0,a)
    b.foliage('flame',pale,s*.92,.514,c*.92,.055,.014,.133,0,0,a)
    b.block('brass',bronze,s*1.993,.503,c*1.993,.021,.008,1.439,0,0,a)
  }
  b.tower('brass',gold,0,.521,0,.169,.023,.169)
  inlays(b)
  if(!b.near)return
  for(let i=0;i<24;i++) {
    const a=i*turn/24,s=sin(a),c=cos(a)
    b.block('forged',slate,1.054*s,.501,1.054*c,.039,.009,i%3===0?.19:.076,0,0,a)
  }
}

// 968/0 is the enclosed prize. The script itself swaps in the loose 981/0
// at the outside landing. Do not leave the cage around the recovered item.
function prize(b) {
  b.shade(0,-.499,0,2.5,2.5)
  for(const [y,w,h,f,t] of [
    [-.484,2.126,.026,'brass',bronze],[-.467,2.042,.014,'polished',black],
    [-.431,1.456,.061,'forged',slate],[-.391,1.23,.022,'brass',gold],
    [-.367,1.184,.032,'polished',black],[-.325,.857,.059,'brass',bronze],
    [-.289,.774,.031,'forged',steel],[-.267,.71,.02,'polished',black],
    [-.249,.423,.017,'polished',0x163470],[-.233,.109,.021,'flame',0xa9ebff]
  ])b.cylinder(f,t,0,y,0,w,h,w,0,0,half/6)
  for(const [r,y,tint] of [[1.22,-.486,bronze],[1.177,-.486,gold],[.872,-.452,bronze],
    [.701,-.4,gold],[.537,-.354,gold],[.454,-.352,bronze],[.303,-.255,gold]])
    ring(b,'brass',tint,0,y,0,r,.43,0,half)
  for(let i=0;i<12;i++) {
    const a=turn*i/12,s=sin(a),c=cos(a)
    b.foliage('brass',bronze,1.29*s,-.483,1.29*c,.14,.02,.95,0,0,a)
    b.foliage('brass',gold,1.296*s,-.478,1.296*c,.068,.022,.813,0,0,a)
    b.foliage('flame',i%2?blue:pale,.124*s,-.235,.124*c,.02,.008,.182,0,0,a)
    b.foliage('brass',gold,.753*s,-.415,.753*c,.079,.151,.372,0,.38,a)
    b.foliage('flame',pale,.954*s,-.452,.954*c,.052,.035,.089,0,0,a)
    b.foliage('flame',pale,.269*s,-.243,.269*c,.026,.048,.041,0,0,a)
    if(i%3!==0)continue
    b.foliage('brass',bronze,.487*s,-.191,.487*c,.158,.386,.161,0,.15,a)
    b.foliage('brass',gold,.492*s,-.06,.492*c,.064,.369,.085,0,-.28,a)
    b.foliage('flame',pale,.443*s,.071,.443*c,.073,.11,.073,0,-.28,a)
  }
  for(let i=0;i<72;i++){
    const a=turn*i/72,s=sin(a),c=cos(a)
    if(i%6!==0)b.block('brass',i%3?bronze:gold,.938*s,-.459,.938*c,.011,.009,i%3?.058:.128,0,0,a)
    b.block('brass',i%3?bronze:gold,.482*s,-.346,.482*c,.01,.008,i%3?.043:.093,0,0,a)
  }
  for(const s of [-1,1]) {
    ring(b,'brass',gold,0,.249,0,.235,.43,0,s*.683,s*.39-.23)
    ring(b,'brass',bronze,0,.249,0,.218,.21,0,s*.683,s*.39-.23)
    b.foliage('flame',pale,s*.219,.249,0,.04,.04,.04)
  }
  ring(b,'brass',gold,0,.249,0,.196,.44,0,half)
  for(let i=0;i<8;i++) {
    const a=turn*i/8
    b.ball('flame',i%2?gold:pale,.196*sin(a),.249,.196*cos(a),.017,.017,.017)
  }
}

function generatorRock(b,frame) {
  // Rocks close the corners of the rectangular collision boundary. Leave
  // the central approach open and the loose prism's landing unobstructed.
  for(let i=0;i<58;i++) {
    const a=i*turn/58,s=sin(a),c=cos(a)
    if(c>.93)continue
    const d=7.06/Math.max(Math.abs(s),Math.abs(c))
    const h=.887+.612*cos(i*1.63)+.94*(d-6.95)
    b.rock('plaster',i%3?slate:ash,d*s,h*.168,d*c,1.876,h,1.71,i*.24,.31,i*4)
    b.shade(d*s,0,d*c,2.67,2.67)
    for(let j=0;j<4;j++) {
      const u=a+.094*sin(i+j),k=7.64/Math.max(Math.abs(sin(u)),Math.abs(cos(u)))
      const w=.45+.29*sin(6.14*i+j*2.1)
      b.rock('plaster',j%2?0x655f60:0x796a5e,k*sin(u),w*(.12+.1*cos(i*j)),k*cos(u),w,.805*w,w,i,.52,j)
    }
  }
  if(frame>=6) {
    b.cylinder('plaster',black,0,.023,0,15.43,.044,15.43)
    for(let i=0;i<125;i++) {
      const a=i*2.39996,r=7.13*Math.sqrt((i+.5)/125)
      const h=.127+.48*r/7+.44*sin(i*.94)**2
      b.rock('plaster',i%3?slate:ash,r*sin(a),h*.161,r*cos(a),1.29,h,1.15,a,.18,a*.7)
      if(i%4===0)b.foliage('flame',i%7?0x528ee1:0xffebc7,r*sin(a),h*.59,r*cos(a),.052,.069,.052)
    }
    // Fragments of the iris have lost their light. Stay behind the
    // outside landing where the original 981/0 must still be reachable.
    for(let i=0;i<33;i++) {
      const a=turn*i/33,r=3.81+.46*cos(a*7)
      b.beam('forged',steel,r*sin(a),.374,r*cos(a),.689,.49,.23,i*.86,.1*i,a)
      b.block('brass',bronze,r*sin(a),.56,r*cos(a),.647,.124,.071,i*.86,.1*i,a)
    }
    return
  }
  escutcheon(b,X,Y,Z)
  b.origin(X-.5,Y,Z+7.87,-.063)
  for(const [r,z,tint,finish] of [[1.421,.009,bronze,'brass'],[1.37,.03,steel,'forged'],[1.274,.079,steel,'brass'],
    [1.212,.084,slate,'forged'],[1.177,.096,gold,'brass'],[1.136,.102,blue,'flame']])
    ring(b,finish,tint,0,0,z,r,1.6)
  for(let i=0;i<32;i++) {
    const a=i*turn/32,s=sin(a),c=cos(a)
    b.beam('forged',i%2?steel:ash,1.293*s,1.293*c,.042,.238,.16,.117,-a)
    if(i%4===0) {
      b.block('brass',gold,1.296*s,1.296*c,.109,.146,.146,.04,half/2-a)
      b.block('polished',black,1.296*s,1.296*c,.133,.119,.119,.025,half/2-a)
      b.foliage('flame',pale,1.296*s,1.296*c,.163,.108,.151,.064,-a)
    } else {
      b.block('brass',bronze,1.302*s,1.302*c,.108,.024,.108,.016,-a)
      b.foliage('brass',gold,1.304*s,1.304*c,.122,.043,.043,.047)
    }
  }
}

export function sphereProp(b,o,lights) {
  if(post(o))threshold(b,o)
  else if(quadrant(o)) {
    if(o.shape!==236)return true
    b.origin(X,0,Z)
    generatorRock(b,o.frame)
    if(o.frame<6)lights.push([X-.5,Y,Z+8.51,7.2+o.frame*1.8])
  } else if(platform(o))island(b,o)
  else if(enclosed(o)) {
    prize(b)
    lights.push(b.point(.18,.784,.43))
  } else if(signal(o)) {
    b.tower('forged',slate,0,.139,0,.723,.22,.723)
    b.cylinder('brass',steel,0,.253,0,.69,.025,.69)
    b.ball('polished',ash,0,.358,0,.234,.204,.234)
    spindle(b)
    if(o.x===600&&o.y===1278)regulator(b)
  } else return false
  return true
}

// Graphite gives way to polished silver along the engraved orbits. Keep
// the pits and fault lines fixed on the sphere as the viewer moves.
const skyNoise=turbulence+`
  float cloud(vec2 p) {
    return .53*fogNoise(p)+.27*fogNoise(p*3.71)+.14*fogNoise(p*11.91)+.06*fogNoise(p*27.);
  }
  vec3 stars(vec2 p,float power) {
    vec2 c=floor(p),q=fract(p)-.5+.57*(vec2(hash(c+.28),hash(c+13.))-.5);
    float k=hash(c),r=length(q);
    float ray=exp(-min(abs(q.x),abs(q.y))*97.-r*8.);
    float pulse=.74+.26*sin(time*1.63+613.*k);
    float sparkle=smoothstep(.91,1.,k)*power*pulse*(2.5*exp(-r*19.)+ray);
    return mix(vec3(.34,.56,1.),vec3(1.,.86,.61),hash(c+.7))*sparkle;
  }
`
const shellFragment=skyNoise+`
  uniform float stage;
  float fracture(vec2 q) {
    vec2 g=floor(q);
    float near1=8.,near2=8.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 c=g+vec2(float(i),float(j));
      vec2 d=c+vec2(hash(c),hash(c+5.33))-q;
      float r=dot(d,d);
      near2=min(near2,max(near1,r));
      near1=min(near1,r);
    }
    return sqrt(near2)-sqrt(near1);
  }
  void main(){
    vec3 n=normalize(p),v=normalize(eye);
    vec2 q=p.xy+vec2(.43,-.29)*p.z;
    float grain=hash(floor(q*154.));
    float stone=cloud(q*3.64),patina=cloud(q*.82+stone*.28);
    vec3 axis=normalize(vec3(-.063,0.,1.));
    float theta=acos(clamp(dot(axis,n),-.99999,.99999));
    float arc=theta*7.98;
    float a=atan(n.y,n.x*.998+n.z*.063);
    float rim=pow(1.-clamp(dot(v,n),0.,1.),2.);
    vec3 reflected=reflect(-v,n);
    float shine=pow(max(dot(reflected,normalize(vec3(.64,.83,.63))),0.),19.);
    float streak=exp(-abs(reflected.y-.32+.062*patina)*10.);
    float r=abs(fract((arc-1.67)/2.47+.5)-.5)*2.47;
    float band=line(r-.084,.043)+line(r-.186,.012);
    float ruler=abs(fract(a*15.278875+.5)-.5);
    float divisions=line(ruler,.061)*line(r,.113);
    float seam=line(r,.024)+.42*band;
    float etch=0.,circuit=0.;
    for(int i=0;i<3;i++) {
      float j=float(i);
      vec3 dir=normalize(vec3(sin(j*2.094),cos(j*2.094),-.46));
      float d=abs(dot(n,dir))*7.98;
      float dist=abs(d-.49);
      etch+=line(d,.016)+.52*line(d-.065,.007);
      float s=cos(theta*8.-time*1.63+j*2.);
      circuit+=line(dist,.005)*.26+exp(-dist*17.)*pow(max(0.,s),14.);
    }
    vec3 base=vec3(.012,.017,.026)*(.12+patina+grain*.185+stone*.34);
    base*=.39+.82*max(n.y+.3,0.);
    vec3 col=base+vec3(.095,.127,.196)*(rim*.58+(.53*shine+.14*streak)*(.53+patina));
    col*=1.-.84*seam;
    col+=vec3(.13,.141,.17)*(.57*divisions+.52*line(r-.153,.006)+etch*.49)*(.5+stone);
    col+=vec3(.33,.174,.076)*line(r-.21,.008)*(.29+patina);
    // The area between the raised ribs is a recessed, chased panel.
    // Divide each sector into two lancets with a hammered background
    // and a pierced trefoil over the join. Use the same pole and
    // 24 equal sectors as the metal casework.
    float around=a*3.819718634;
    float sector=fract(around)-.5;
    float arch=arc-2.905;
    float inset=max(abs(arch)-.796,abs(sector)*.8-.332);
    float plate=smoothstep(.0,.032,-inset);
    float outline=abs(arch)-.706+pow(abs(sector)*3.21,3.)*.68;
    float local=abs(sector)-.133;
    float leaf=length(vec2(local*6.96,(arch-.064)*1.56))-1.;
    float stem=abs(local)-.11*(.11+.89*(1.-smoothstep(.0,.566,abs(arch+.061))));
    float flute=line(outline,.018)+.48*line(outline+.047,.011)+line(leaf,.029)+line(stem,.006);
    float marquetry=abs(arch+.01)-.415+abs(sector)*1.99;
    float stud=length(vec2(sector,arch*.79));
    float studs=line(stud-.093,.008)+line(stud-.082,.003)+line(stud,.03);
    float lace=flute+line(marquetry,.012)+studs;
    float tool=pow(fogNoise(q*29.),2.);
    float dents=fogNoise(q*79.+stone);
    float tarnish=smoothstep(.19,.79,stone+.39*tool-.22*dents);
    vec3 gilding=mix(vec3(.22,.114,.048),vec3(.88,.526,.232),tarnish);
    vec3 enamel=vec3(.011,.027,.055)*(.32+tool*.64+stone*.91+grain*.18);
    enamel+=vec3(.055,.12,.18)*(streak*.32+.89*shine)*(.19+.76*tool);
    enamel=mix(enamel,vec3(.003,.004,.007),min(1.,lace));
    enamel+=gilding*lace*(.28+.19*grain+.31*streak);
    enamel+=vec3(.023,.164,.35)*line(stud,.033);
    col=mix(col,enamel,plate);
    col*=.7+.26*tool+.21*dents;
    col+=gilding*line(inset,.008)*.48;
    // A turning register in the dark slot just outside the entrance.
    float rotor=abs(fract(around+.023*time)-.5);
    float y=arc-1.659;
    float cartouche=abs(y)+.22*rotor;
    float rimlight=line(cartouche-.116,.009)+.44*line(cartouche-.141,.006);
    float axle=length(vec2(rotor*.5,y));
    float pins=line(axle-.043,.008)+line(axle,.014);
    float channel=line(y,.141);
    col=mix(col,vec3(.004,.007,.012)+gilding*(rimlight*.79+.8*pins),channel);
    col+=vec3(.229,.66,1.)*line(axle,.011);
    float breath=.72+.28*sin(7.*theta-1.32*time);
    col+=vec3(.023,.133,.49)*(circuit*.64+exp(-abs(arc-1.24)*2.18)*breath*(.31+1.2*stone));
    if(stage>.5) {
      col+=stars(q*3.9,1.7);
      if(stage>1.5) {
        float d=fracture(q*.72+.12*stone+.026*grain);
        float split=1.-smoothstep(.0,.012+.009*stage,d);
        float flare=smoothstep(2.,4.6,stage);
        col*=1.-.91*split;
        col+=vec3(.68,.84,1.)*flare*(.075+split*6.+1.7*exp(-d*13.));
        col+=vec3(.68,.81,1.)*max(0.,stage-3.75)*(.8+stone*1.6);
      }
    }
    gl_FragColor=vec4(col,1.);
  `

// The original blue aperture contains points of white light. Spiral two
// layers of fine stars into an indigo well, behind the metal rim.
const irisFragment=skyNoise+`
  uniform float stage;
  void main(){
    vec2 face=p.xy/1.138;
    float r=length(face),t=time*.29;
    vec2 q=face+.12*eye.xy*max(0.,1.-r);
    float a=atan(q.y,q.x)+length(q)*3.21+t;
    vec2 whirl=vec2(cos(a),sin(a))*length(q);
    float haze=cloud(whirl*5.6+vec2(sin(t),cos(t)));
    float fire=cloud(whirl*13.-t*.73+haze);
    float density=pow(haze+.51*fire,3.);
    float lane=pow(.5+.5*sin(34.*r+7.*t+11.*haze+4.*fire),5.);
    float swell=1.+.24*sin(time*1.47+3.*a);
    vec3 col=vec3(.001,.004,.041);
    col+=vec3(.036,.047,.511)*density*(.34+.91*r);
    col+=vec3(.018,.246,.87)*(lane*r*.46+density*fire*swell*r);
    col+=vec3(.073,.533,1.)*exp(-abs(r-.94)*23.)*swell;
    col+=vec3(.54,.84,1.)*exp(-abs(r-.967)*113.);
    col+=stars(whirl*11.,1.61)+stars(q*21.-vec2(t,.0),.84);
    col+=vec3(.74,.86,1.)*max(0.,stage-3.)*(.43+density);
    gl_FragColor=vec4(col,1.);
  `

// 231 has 32 frames. A yellow sync flash is followed by four groups
// of three coloured frames. Project the signal above the nearby gate so
// all four original blinkers can be read from the arrival island.
export function signalColor(frame) {
  if(frame===2)return 0xffde3f
  if(frame>=5&&frame<=7||frame>=23&&frame<=25)return 0xff2336
  if(frame>=11&&frame<=13||frame>=17&&frame<=19)return 0x246dff
  return 0x91a7c6
}

function signalField() {
  const tint={value:new T.Color()},strength={value:0}
  const material=field(turbulence+`
    uniform vec3 tint;
    uniform float strength;
    void main(){
      float h=p.y+3.23;
      vec2 d=vec2(p.x,h-5.68);
      float r=length(d),a=atan(d.y,d.x);
      float core=1.-smoothstep(.388,.421,r);
      float aura=exp(-3.47*r)*3.19;
      float rays=exp(-14.*abs(d.x))*exp(-2.*abs(d.y))+
                 exp(-22.*abs(d.y))*exp(-2.5*abs(d.x));
      float rail=abs(abs(d.x)-.084*sin(6.*h-2.*time));
      float beam=exp(-23.*rail)*smoothstep(.12,.39,h)*(1.-smoothstep(4.93,5.35,h));
      vec3 n=normalize(vec3(d,sqrt(max(.0,.171-r*r))));
      float shading=.23+.71*max(dot(n,vec3(.43,.67,.6)),0.)+.44*pow(1.-n.z,3.);
      float glint=pow(max(dot(n,vec3(.38,.48,.791)),0.),42.);
      float e=strength*(aura+1.42*rays)*(1.-smoothstep(.72,1.43,r))+beam;
      vec3 col=tint*e*(.18+strength);
      // An opaque split bezel separates the signal from the gate
      // directly behind it. Four cardinal points mark the glass rim.
      float bezel=1.-smoothstep(.573,.602,r);
      float crown=abs(fract(a*1.273239545+.5)-.5);
      float setting=abs(r-.526)+.51*crown;
      float metal=.43+.31*sin(3.*a+.97)+.17*cos(7.*a);
      vec3 brass=vec3(.79,.437,.18);
      float grooves=line(r-.552,.016)+line(r-.443,.012)+line(setting,.043);
      float polish=pow(.5+.5*sin(8.*a+154.*r),3.);
      vec3 rim=vec3(.005,.009,.019)+brass*(.09+.76*metal+.37*polish)*grooves;
      rim+=vec3(.94,.82,.71)*line(setting,.017);
      rim+=tint*strength*(.24*grooves+.028);
      col=mix(col,rim,bezel);
      // Bright cyan annulus, hot red diamond and yellow sync star
      // separate the three flashes even in monochrome.
      float diamond=abs(d.x)+abs(d.y);
      float glyph=tint.g>.48?line(r-.21-.087*cos(4.*a),.033):
        tint.r>tint.b?line(diamond-.274,.038):line(r-.219,.034);
      float sheen=pow(1.-n.z,2.);
      float refraction=exp(-18.*abs(n.y+.54+.28*n.x*n.x));
      vec3 lens=tint*(.094+strength*1.55)*(.12+.88*shading);
      lens+=vec3(.82,.92,1.)*(glint+.24*sheen+strength*glyph+.11*refraction);
      col=mix(col,lens,core);
      float alpha=max(bezel,clamp(e*(.58+.4*strength),0.,1.));
      gl_FragColor=vec4(col,alpha);
    `,{
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 p,eye;
      void main(){
        p=position;
        eye=vec3(0.);
        vec4 origin=modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*(origin+vec4(position,0.));
      }`
  })
  material.uniforms.tint=tint
  material.uniforms.strength=strength
  const update=material.onBeforeRender
  material.onBeforeRender=()=>{
    update()
    const frame=Math.floor(material.uniforms.time.value*6)%32
    const color=signalColor(frame)
    tint.value.setHex(color)
    strength.value=color===0x91a7c6?0:1
  }
  return material
}

// Project both halves onto the generator's inner surface. Using the
// actual camera ray below the islands keeps the starfield continuous
// across the horizon and gives the shape 48 void real depth.
const firmament=skyNoise+`
  vec3 sky(vec3 n){
    float az=atan(n.x,n.z);
    float h=n.y;
    float t=time*.043;
    vec2 q=n.xz/sqrt(max(.16,1.+h));
    float a=az+.37*h+1.18*min(h,0.)*min(h,0.)+t*.15;
    vec2 dust=vec2(sin(a),cos(a))*length(q);
    float x=cloud(dust*7.4+vec2(.31*t,.04*t));
    float y=cloud(dust*18.+.73*x-vec2(.13*t,.42*t));
    float mist=pow(.73*x+.64*y,4.);
    float b=.15+.29*sin(az*2.+t)+.26*sin(az*3.-t*.4);
    float lane=exp(-abs(h-b+(x-.5)*.48)*6.);
    vec3 tint=mix(vec3(.046,.16,.39),vec3(.18,.059,.31),.5+.47*sin(az*3.+h*6.+t));
    vec3 col=vec3(.0014,.0031,.012)*(.41+mist);
    col+=tint*mist*(.68*lane+.057);
    col+=vec3(.17,.38,.65)*pow(mist,2.)*lane;
    col+=stars(q*112.,.23)+stars(q*43.,.424);
    float meridian=abs(fract(az*2.546479+.5)-.5);
    float rib=.31*line(meridian,.002)+.12*line(meridian-.013,.003);
    col+=vec3(.14,.112,.075)*rib*(1.-smoothstep(.75,1.,abs(h)));
    for(int i=0;i<2;i++) {
      float k=float(i),u=az+2.1*k+t*.33;
      float d=h-.19-.35*k-.25*sin(u);
      float tick=abs(fract(az*30.55775+.5)-.5);
      float arc=line(d,.00064)+.23*line(d-.013,.00091)+.32*line(d,.008)*line(tick,.047);
      col+=vec3(.18,.21,.34)*(.32*arc+.087*exp(-57.*abs(d)));
      float star=length(vec2(d,2.*sin((u+t*1.3)*2.)));
      col+=vec3(.81,.64,.38)*(line(star,.007)+.22*exp(-star*19.));
    }
    return col;
  }
`
const liningFragment=firmament+`
  void main(){
    if(distance(cameraPosition.xz,vec2(599.5,1271.5))>23.5)discard;
    gl_FragColor=vec4(sky(normalize(p)),1.);
  `
const abyssFragment=firmament+`
  void main(){
    vec3 at=cameraPosition-vec3(599.5,.14,1271.5);
    if(length(at.xz)>23.5)discard;
    vec3 ray=normalize(vec3(p.x,-.122,-p.y)-at);
    float b=dot(at,ray);
    vec3 n=normalize(at+ray*(-b+sqrt(max(0.,b*b+23.5*23.5-dot(at,at)))));
    gl_FragColor=vec4(sky(n)*(.32+.68*exp(6.*n.y)),1.);
  `

// A miniature of the generator in the golden cage. Its engraved bands
// and blue aperture revolve independently of the stationary outer hoops.
const prizeFragment=skyNoise+`
  void main(){
    vec3 n=normalize(p),v=normalize(eye);
    vec3 dir=normalize(vec3(.48*sin(.91*time),.27,1.));
    float r=acos(clamp(dot(dir,n),-.99999,.99999));
    float rim=1.-max(dot(n,v),0.);
    vec2 q=n.xy+.43*n.z;
    float mist=cloud(3.*q+time*.16);
    float ring=abs(fract((r-.41)*1.87+.5)-.5);
    vec3 c=vec3(.009,.017,.046)*(.57+mist);
    c+=vec3(.37,.64,.91)*(rim*rim+.53*line(ring,.013)+.19*line(ring-.074,.006));
    vec3 u=normalize(cross(dir,vec3(0.,1.,0.)));
    float a=atan(dot(n,cross(dir,u)),dot(n,u));
    float ticks=abs(fract(2.546479*a+.11*time)-.5);
    c+=vec3(.82,.47,.16)*(.31*line(r-.89,.024)+line(r-.77,.089)*line(ticks,.062));
    c+=vec3(.16,.23,.43)*pow(mist,2.)*(.19+sin(6.*a+time*.71)*.16);
    float halo=exp(-17.*abs(r-.36));
    c+=vec3(.069,.32,1.)*(1.-smoothstep(.0,.39,r))*(.61+mist*mist*1.8);
    c+=vec3(.39,.81,1.)*(line(r-.36,.017)+halo);
    c+=stars(q*8.,1.5)+stars(q*13.+time*.16,.63);
    vec3 reflected=reflect(-v,n);
    c+=vec3(1.,.92,.68)*pow(max(0.,dot(reflected,normalize(vec3(.67,.72,.24)))),21.);
    gl_FragColor=vec4(c,1.);
  `

let shell,iris,blinker,lining,abyss,core
export function addSphereFields(group,o) {
  if(o.shape===236&&o.frame<6) {
    if(!shell) {
      // Both exterior surfaces are visible down the long approach. Fade
      // each fragment at the same depth as the surrounding cavern rock.
      shell=field(shellFragment,{fog:true})
      shell.uniforms.stage={value:0}
      iris=field(irisFragment,{fog:true})
      iris.uniforms.stage=shell.uniforms.stage
    }
    const orb=new T.Mesh(new T.SphereGeometry(7.98,112,40,0,turn,0,1.728),shell)
    orb.name='Sphere Generator'
    orb.position.set(X,Y,Z)
    orb.onBeforeRender=fractureStage(shell,o.frame)
    const gate=new T.Mesh(new T.CircleGeometry(1.138,72),iris)
    gate.name='Sphere entrance'
    gate.position.set(535,Y,1119.49)
    gate.rotation.y=-.063
    gate.onBeforeRender=orb.onBeforeRender
    group.add(orb,gate)
  } else if(enclosed(o)) {
    core??=field(prizeFragment)
    const orb=new T.Mesh(new T.SphereGeometry(.164,40,24),core)
    orb.name='Enclosed Sphere prism'
    orb.position.set(o.x,o.z*.5+.249,o.y)
    group.add(orb)
  } else if(signal(o)) {
    blinker??=signalField()
    const beacon=new T.Mesh(new T.PlaneGeometry(3.4,8.42),blinker)
    beacon.name='Sphere blinker'
    // Draw after the transparent thresholds. The dark edging keeps the
    // signal's actual colour legible against the other colour's rim.
    beacon.renderOrder=2
    beacon.position.set(o.x,o.z*.5+3.54,o.y)
    group.add(beacon)
  } else if(platform(o)&&o.x===602&&o.y===1290) {
    lining??=field(liningFragment,{side:T.BackSide})
    const horizon=new T.Mesh(new T.SphereGeometry(1,96,48),lining)
    horizon.position.set(599.5,.14,1271.5)
    horizon.scale.set(23.5,13.6,23.5)
    horizon.name='Inside the Sphere'
    abyss??=field(abyssFragment)
    const voidPlane=new T.Mesh(new T.CircleGeometry(23.51,96),abyss)
    voidPlane.rotation.x=-half
    voidPlane.position.set(599.5,.018,1271.5)
    voidPlane.name='Ethereal void'
    group.add(horizon,voidPlane)
  }
}
