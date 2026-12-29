import * as T from 'three';
import {caddelliteHelm} from './caddellite-helm.js';
import {caddelliteMetal} from './caddellite-metal.js';
import {pendantParts} from './fellowship-items.js';
import {wornLocket} from './portable-locket.js';
import {goldLocket} from './relics.js';
import {curriedHide} from './avatar-weave.js';
import {leatherPanels,waistBelt,packStrap,beltPurse,throat} from './avatar-harness.js';

const {sin,cos,PI,sign,abs}=Math;
const V=T.Vector3;
const brown=0x75452d,edge=0x47271b,russet=0xa4683e,brass=0xd4a65e,
  steel=0x8597a1,rim=0xc2d2d8,magic=0x285d87,gild=0xe5bd72,
  bronze=0x926b44,iron=0x4c5b69,azure=0x67d6ef;
const metal=new Set([brass,steel,rim,magic,gild,bronze,iron,azure]);

// A single shared surface for all the moving pieces. Polished edges and
// studs respond to highlights independently of the pebbled leather.
let surface;
function finish(){
  if(surface)return surface;
  surface=new T.MeshStandardMaterial({vertexColors:true,...curriedHide(),normalScale:new T.Vector2(.54,.54),
    side:T.DoubleSide,roughness:.72,metalness:0});
  surface.onBeforeCompile=s=>{
    s.vertexShader='attribute float polish;varying float shine;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nshine=polish;');
    s.fragmentShader='varying float shine;\n'+s.fragmentShader
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=.52*clamp(shine,0.,1.);')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,.75*clamp(shine,0.,1.)));')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor-=.33*clamp(shine,0.,1.)+.48*(sampledDiffuseColor.g-.77);')
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        // Stagger the courses. Fade the small links to their average
        // value when a traveller is more than a few strides away.
        vec2 p=vMapUv*(shine>2.5?vec2(12.,8.):vec2(24.,16.));
        vec2 footprint=fwidth(p);
        // Plaited thread at either edge of a cut strap. V runs across
        // the hide and U measures distance along the seam in bind space.
        vec2 leather=vMapUv;
        float edge=min(leather.y,1.-leather.y);
        float st=leather.x*24.+.07*(leather.y-.5)+.026*sin(81.*leather.x);
        float blur=min(.18,fwidth(st)*.38);
        if(shine<-.5){
          float scuff=sampledDiffuseColor.r;
          float welt=1.-smoothstep(.01,.12,edge);
          float line=abs(edge-(shine<-1.5?.306:.147));
          float thread=1.-smoothstep(.28-blur,.34+blur,abs(fract(st)-.5));
          diffuseColor.rgb*=.71+.29*smoothstep(.06,.3,edge);
          diffuseColor.rgb+=vec3(.155,.068,.025)*welt*scuff;
          diffuseColor.rgb*=.56+.44*smoothstep(.001,.071,line);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.227,.085)*scuff,
            (1.-smoothstep(.006,.033,line))*thread*.66);
        }
        float scratch=smoothstep(.88,1.,sampledDiffuseColor.g);
        diffuseColor.rgb+=vec3(.097,.058,.027)*scratch*(1.-clamp(shine,0.,1.));
        if(shine>1.5){
          float fine=1.-smoothstep(.12,.63,max(footprint.x,footprint.y));
          float row=mod(floor(p.y),2.);
          vec2 q=fract(p+vec2(.5*row,0.))-.5;
          float radius=length(vec2(q.x+.39*q.y*(2.*row-1.),q.y*.8));
          float link=smoothstep(.21,.34,radius)*(1.-smoothstep(.36,.5,radius));
          float lip=q.y+.91*q.x*q.x;
          float scallop=smoothstep(-.22,.22,lip)*(1.-smoothstep(.23,.32,lip));
          float relief=shine>2.5?.62+1.03*scallop:.55+link*(.96+q.y*1.34);
          diffuseColor.rgb*=mix(1.,relief,fine);
        }`);
  };
  return surface;
}

// Work in each garment's bind coordinates. Each articulated section
// becomes one indexed mesh, so a buckle or stitch adds no draw call.
const origin=new V();
export function tailor(){
  const pos=[],uv=[],tint=[],indices=[],polish=[],seams=[];
  const color=new T.Color();
  function put(c,x,y,z,u,v,light=1,shine=metal.has(c)){
    pos.push(x,y,z);uv.push(u,v);color.setHex(c).multiplyScalar(light);
    tint.push(color.r,color.g,color.b);polish.push(Number(shine));
  }
  function add(c,g,shine=metal.has(c)){
    const {position:p,uv:coords}=g.attributes,start=pos.length/3;
    if(g.userData.bakedPaint){
      pos.push(...p.array);
      tint.push(...g.attributes.color.array);
      for(let i=0;i<p.count;i++){uv.push(0,0);polish.push(Number(shine));}
    }else for(let i=0;i<p.count;i++)put(c,p.getX(i),p.getY(i),p.getZ(i),coords.getX(i),coords.getY(i),1,shine);
    for(const i of g.index.array)indices.push(start+i);
    g.dispose();
  }
  function stud(c,x,y,z,r){
    add(c,new T.SphereGeometry(r,6,3).translate(x,y,z));
  }
  function cord(c,r,path,closed=false){
    const curve=new T.CatmullRomCurve3(path.map(p=>new V(...p)),closed);
    const steps=path.length>=15?Math.ceil(path.length*1.25):path.length*2;
    add(c,new T.TubeGeometry(curve,steps,r,5,closed));
  }
  // A strip lies directly on the curvature of a particular garment.
  // U measures length along the seam, V always crosses the full width.
  function strip(c,n,m,length,point,stitched=true){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m,k=pos.length/3;
      const [x,y,z,shade=1]=point(u,v);
      put(c,x,y,z,u*length,v,shade,stitched?-1:metal.has(c));
      if(i&&j)indices.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k);
    }
  }
  // The exponent flattens a rounded pack or leather plate without
  // producing the knife edges of a box. Rings can taper off-centre.
  function rings(c,x,z,rows,power=1,n=24,hide=false,finish=metal.has(c),start=0,end=2*PI,fall=0){
    const signed=t=>sign(t)*abs(t)**power;
    // Parameterize mail by distance along the cross section. Uniform
    // angle alone elongates links down the centre of a flattened chest.
    const span=finish>1&&[0];
    const tiles=span?Math.max(1,Math.round(10*Math.max(...rows.map(row=>row[1])))):3;
    if(span)for(let j=1;j<=n;j++){
      const a=start+(end-start)*j/n,b=start+(end-start)*(j-1)/n;
      span.push(span[j-1]+Math.hypot(signed(sin(a))-signed(sin(b)),signed(cos(a))-signed(cos(b))));
    }
    let v=0;
    for(let i=0;i<rows.length;i++){
      const [y,w,d,shade=1,ox=0,oz=0]=rows[i];
      if(end-start===2*PI)seams.push([pos.length/3,pos.length/3+n]);
      if(i)v+=Math.hypot(y-rows[i-1][0],w-rows[i-1][1]);
      for(let j=0;j<=n;j++){
        const a=start+(end-start)*j/n,k=pos.length/3;
        const sx=signed(sin(a)),sz=signed(cos(a));
        const dx=w*sx,dz=d*sz;
        // Leather panels use their cut dimensions, so the grain stays
        // fine on a broad flap and does not streak across its centre.
        if(hide)put(c,x+ox+dx,y,z+oz+dz,(dx+.46*dz)*5.4,y*5.4,shade);
        else put(c,x+ox+dx,y-fall*sx,z+oz+dz,(span?span[j]/span[n]:j/n)*tiles,finish<0?i/(rows.length-1):v*3,shade,finish);
        if(i&&j)indices.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k);
      }
    }
  }
  function panel(c,x,y,z,w,h,d){
    if(Math.min(w,h)<.01){
      add(c,new T.BoxGeometry(w*2,h*2,d*2).translate(x,y,z));
      return;
    }
    const lip=Math.min(h*.29,d*.51,.024);
    rings(c,x,z,[[y-h,.001,.001,.5],[y-h+.002,w*.89,d*.78,.58],
      [y-h+lip,w,d,.89],[y+h-lip,w,d],[y+h-.002,w*.89,d*.85,1.13],[y+h,.001,.001]],.36,w>.06?20:12);
  }
  function attach(parent,name,anchor=parent.pivot??origin){
    if(!indices.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(tint,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('polish',new T.Float32BufferAttribute(polish,1));
    geo.setIndex(indices);geo.translate(-anchor.x,-anchor.y,-anchor.z);
    geo.computeVertexNormals();
    // Same vertex, different texture coordinates at the front seam.
    const normal=geo.attributes.normal,a=new V(),b=new V();
    for(const [i,j] of seams){
      a.fromBufferAttribute(normal,i).add(b.fromBufferAttribute(normal,j)).normalize();
      normal.setXYZ(i,a.x,a.y,a.z);normal.setXYZ(j,a.x,a.y,a.z);
    }
    const m=new T.Mesh(geo,finish());
    m.name=name;m.castShadow=m.receiveShadow=true;
    m.position.copy(anchor).sub(parent.pivot??origin);parent.add(m);
    return m;
  }
  return {rings,panel,cord,stud,add,strip,attach};
}

export function pendant(add,r,y,z,tilt=0){
  for(const [color,g] of pendantParts)
    add(color,g.clone().scale(r,r,r).rotateX(PI/2-tilt).translate(0,y,z),true);
}

// The habit and wooden cross are a single primitive in monk.glb.
// Flatten just the raised carving into the mantle on this actor's copy.
// Keep the leather cord, meeting the new bail above the silver bezel.
export function batlinMedallion(trunk,geometry){
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i);
    if(y>.294&&y<.464&&abs(p.getX(i))<.056&&p.getZ(i)>.211)
      p.setZ(i,Math.min(p.getZ(i),.216+(.435-y)*.11));
  }
  const g=tailor();
  g.add(rim,new T.TorusGeometry(.013,.004,6,16).translate(0,.459,.224));
  g.add(brass,new T.CylinderGeometry(.009,.009,.039,12).rotateZ(PI/2).translate(0,.45,.228));
  pendant(g.add,.111,.396,.234,.115);
  return g.attach(trunk,'Fellowship Medallion');
}

function satchel(gear){
  const {stud,panel,rings,cord,add}=gear;
  // The leather turns under at the lip, with a lighter burnished ridge
  // and a darker band directly beneath the blanket and the pocket lids.
  panel(edge,0,.306,-.339,.216,.196,.078);
  panel(brown,0,.311,-.355,.207,.19,.082);
  rings(0x8a5031,0,-.39,[
    [.301,.185,.049,.31],[.306,.197,.063,.39],[.311,.201,.068,1.43],
    [.316,.204,.066,.68],[.323,.206,.067,.95],[.369,.21,.068,1.17],
    [.406,.212,.067,1.02],[.439,.211,.065,.65],[.463,.208,.06,.38],
    [.48,.196,.044,.46],[.495,.155,.009,.56]
  ],.36,32,true);
  // Flat, inset saddle stitches. Avoid suspended rows of round studs.
  function stitch(x,y,z,vertical=false){
    // A low ridge along the thread catches the light on its exposed half.
    const g=new T.PlaneGeometry(.009,.0027,1,2);
    g.attributes.position.setZ(2,-.0014);
    g.attributes.position.setZ(3,-.0014);
    add(0xc59c68,g.rotateZ(vertical?1.48:-.08).translate(x,y,z));
  }
  for(const k of [-1,1]){
    const x=.109*k;
    panel(edge,x,.224,-.433,.087,.085,.036);
    rings(0x8c5335,x,-.445,[[.151,.069,.024,.38],[.16,.079,.031,.67],
      [.188,.084,.034,1.1],[.21,.085,.035,.81],[.23,.083,.031,.29],
      [.287,.075,.024,.46]],.42,20,true);
    rings(0x75452d,x,-.462,[[.219,.073,.018,.42],[.224,.082,.023,1.38],
      [.229,.086,.022,.64],[.245,.088,.023,1.16],[.282,.085,.021,.92],
      [.294,.082,.016,.57],[.304,.07,.008,.37]],.39,20,true);
    // One tapered strap follows the flap over the pocket to the buckle.
    rings(0x67361f,x,-.45,[
      [.163,.012,.004,.43,0,-.032],[.179,.02,.008,.82,0,-.033],
      [.292,.021,.008,.74,0,-.035],[.321,.022,.009,1,0,-.028],
      [.355,.022,.008,.93,0,-.012],[.434,.022,.009,1.12,.004*k,-.01],
      [.47,.022,.008,.87,.007*k,-.006],[.514,.022,.006,1.24,.007*k,.015],
      [.531,.022,.006,1.32,.007*k,.018]
    ],.35,16,true);
    rings(russet,x,-.493,[[.187,.008,.002,.52],[.195,.015,.004,.92],
      [.241,.015,.004,1.1],[.27,.015,.004,.68],[.314,.015,.004,.94],
      [.327,.015,.004,.81,0,.006],[.334,.012,.003,.49,0,.014]],.38,12,true);
    for(const y of [.213,.237,.303])stud(brass,x,y,-.497,.005);
    stud(brass,x,.365,-.468,.006);
    cord(brass,.005,[[-.022,-.023],[.022,-.023],[.028,-.017],[.028,.017],
      [.022,.023],[-.022,.023],[-.028,.017],[-.028,-.017]].map(([dx,dy])=>[x+dx,.295+dy,-.499]),true);
    panel(brass,x,.288,-.505,.003,.017,.005);
    cord(0x54311d,.009,[[k*.16,.135,-.387],[k*.205,.145,-.394],[k*.223,.311,-.394],[k*.21,.455,-.381]]);
    cord(0x9a6038,.004,[[k*.201,.142,-.321],[k*.216,.172,-.321],[k*.216,.411,-.321],[k*.21,.478,-.321]]);
    stud(brass,k*.217,.19,-.321,.007);
    for(let j=0;j<13;j++){
      const u=.006+.013*j;
      if(abs(u-.11)>.024)stitch(k*u,.322,-.457+.007*(u/.18)**4);
    }
    for(let j=0;j<9;j++){
      stitch(.172*k,.334+.012*j,-.4536+.0022*((j-4)/4)**2,true);
      const y=.35+.013*j;
      for(const s of [-1,1]){
        const u=x+k*(s*.014+.035*(y-.35));
        stitch(u,y,-.469-.001*(.41-y)/.06+.19*Math.max(0,y-.433),true);
      }
    }
    for(const d of [-1,1])for(let j=0;j<3;j++)stitch(x+d*(.032+.012*j),.235,-.485+.001*j);
    cord(edge,.004,[[.189*k,.455,-.442],[.189*k,.386,-.448],[.187*k,.342,-.447],[.173*k,.318,-.45]]);
    stud(brass,.172*k,.326,-.452,.005);
  }
  // Compress the rolled wool beneath the girths. The coloured bands
  // share the cloth profile and have no overlapping coplanar end caps.
  const profile=[[0,.076],[.045,.076],[.072,.0745],[.097,.069],[.132,.069],[.158,.075],
    [.196,.076],[.215,.077],[.237,.077],[.245,.072]];
  const mid=profile.length-1;
  const segments=28;
  const wool=new T.CylinderGeometry(1,1,1,segments,2*mid,true);
  const {position:p,uv}=wool.attributes;
  for(let i=0;i<p.count;i++){
    const row=mid-Math.floor(i/(segments+1));
    const [distance,radius]=profile[abs(row)];
    const x=distance*sign(row),a=uv.getX(i)*2*PI;
    const r=radius+.0014*cos(5*a+x*24)*Math.max(0,1-distance/.17);
    p.setXYZ(i,p.getX(i)*r,x,p.getZ(i)*r);
    uv.setXY(i,uv.getX(i)*2,x*4.4);
  }
  add(0x796342,wool.rotateZ(-PI/2).translate(0,.522,-.363));
  function band(c,a,b,r,s,k){
    const g=new T.CylinderGeometry(s,r,b-a,segments,1,true);
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const x=k*(a+(b-a)*uv.getY(i));
      uv.setXY(i,uv.getX(i)*2,x*4.4);
    }
    add(c,g.rotateZ(-PI/2).scale(k,1,1).translate(k*(a+b)/2,.522,-.363));
  }
  for(const k of [-1,1]){
    add(0x9c805a,new T.CircleGeometry(.072,32).rotateY(k*PI/2).translate(k*.245,.522,-.363));
    const spiral=[];
    for(let i=0;i<=28;i++){
      const a=i*.51,r=.007+.00228*i;
      spiral.push([k*.246,.522+sin(a)*r,-.363+cos(a)*r]);
    }
    cord(0x493524,.0032,spiral);
    band(0x463722,.196,.233,.0776,.078,k);
    for(const [a,b] of [[.198,.202],[.21,.22],[.228,.232]])band(0xc5a971,a,b,.0786,.079,k);
    band(edge,.093,.139,.075,.075,k);
    band(brown,.097,.135,.077,.077,k);
    for(const a of [.096,.132])band(russet,a,a+.004,.078,.078,k);
  }
  // Antiqued clasp with a recessed enamel field and raised ankh.
  for(const [c,r,z,d] of [[edge,.042,-.457,.33],[brass,.034,-.465,.36],
    [0x254044,.028,-.47,.33],[magic,.023,-.474,.31]])
    add(c,new T.SphereGeometry(r,18,6).scale(1,1,d).translate(0,.39,z));
  cord(gild,.0021,[[0,.387,-.482],[.007,.397,-.481],[0,.406,-.48],[-.007,.397,-.481]],true);
  for(const [w,h,y] of [[.012,.002,.386],[.002,.008,.378]])
    add(gild,new T.BoxGeometry(w*2,h*2,.004).translate(0,y,-.481));
}

function pouch({rings,cord,stud}){
  rings(0x915c37,0,-.32,[[.113,.012,.012,.56],[.14,.15,.075,.74],[.23,.168,.11],
    [.341,.136,.096],[.392,.064,.048,.63],[.43,.097,.071],[.45,.061,.036,.42]],.83);
  for(const h of [.387,.398])rings(edge,0,-.32,[[h,.082,.057],[h+.009,.082,.057]]);
  cord(russet,.007,[[0,.39,-.378],[-.027,.372,-.403],[.012,.301,-.429]]);
  stud(brass,.012,.301,-.429,.011);
}

function kit(shape){
  if(shape===836)return [bronze,gild];
  if([383,686,835].includes(shape))return [magic,gild];
  if(shape===666)return [steel,magic];
  if(shape===571||shape===570||shape===575)return [steel,brass];
  if([353,539,541,542,573,576,580].includes(shape))return [steel,rim];
  return [brown,russet];
}

// Bind-pose measurements taken from the fitted garments. The archer's
// wrists are well ahead of his elbows, while the scout's sleeves flare
// out to the side. A plain scale of the scout floats off both arms.
// Chest: belt height, half width and front/back reach, underarm width,
// bust, back, collar. Shoulder: centre, half width and depth, top.
// Cuffs: wrist centre, half width and depth, flare towards the elbow.
const cuts={
  farmer:{
    chest:[.065,.281,.214,.232,.284,.188,.25,.535],
    sleeve:[.289,-.071,.126,.153,.578],
    wrist:[.429,.038,-.048,.079,.103,-.055,-.093],
    palm:[.431,-.101,.018,.069,.081],
    shin:[.214,-.086,.101,.122,-.617]
  },
  archer:{
    chest:[.151,.233,.26,.215,.226,.222,.215,.54],
    sleeve:[.256,.008,.092,.137,.559],
    wrist:[.288,.082,.09,.068,.083,.018,-.092],
    palm:[.286,-.076,.122,.058,.078],
    shin:[.151,-.03,.091,.103,-.64]
  },
  woman:{
    chest:[.205,.234,.194,.159,.236,.203,.188,.521],
    sleeve:[.261,-.046,.097,.126,.542],
    wrist:[.386,.08,.004,.067,.074,-.057,-.069],
    palm:[.402,-.056,.028,.048,.061]
  },
  warrior:{
    chest:[.099,.267,.23,.205,.27,.238,.194,.57],
    sleeve:[.317,.003,.116,.129,.569],
    wrist:[.317,.085,.079,.076,.082,-.008,-.04],
    palm:[.333,-.052,.106,.06,.073],
    shin:[.209,-.073,.105,.127,-.545]
  }
};

// A compact two-strap knapsack for followers. Reserve the rolled blanket
// and embroidered ankh for the Avatar, even in the party dressing view.
function knapsack({rings,panel,stud}){
  panel(edge,0,.316,-.335,.197,.164,.07);
  panel(brown,0,.312,-.356,.191,.152,.069);
  rings(0x905532,0,-.379,[[.312,.172,.05,.32],[.32,.189,.065,1.28],
    [.328,.191,.067,.84],[.413,.192,.062,1],[.457,.189,.055,.76],
    [.479,.169,.042,.52],[.481,.061,.01,.37]],.34,22,true);
  for(const k of [-1,1]){
    const x=k*.102;
    panel(edge,x,.336,-.435,.023,.139,.009);
    panel(russet,x,.337,-.444,.014,.141,.006);
    for(const y of [.263,.302])panel(brass,x,y,-.456,.024,.004,.005);
    for(const s of [-1,1])panel(brass,x+s*.022,.283,-.456,.004,.02,.005);
    for(const y of [.218,.328,.439])stud(brass,x,y,-.454,.007);
  }
}

// The belt and cuirass use the same section table. Ribs and buckles
// interpolate the local radius, including on a curved or tapered plate.
function cuirass(gear,cut,torso,pack,packOffset,pendantFrame){
  const {rings,cord,stud,add}=gear;
  const [y,w,f,b,chest,front,back,neck]=cut.chest;
  const [base,trim]=kit(torso);
  const high=y+.059;
  const steelwork=torso===573||torso===666||torso===836;
  const mail=torso===571||torso===570;
  const rows=[
    [y-.055,w*.91,f-.018,b-.018,.44],[y,w-.007,f-.01,b-.01,.83],
    [high,w-.003,f-.009,b-.009,.65],[high+.051,chest,front-.009,back-.003,.83],
    [.338,chest,front,back,1],[.413,chest,front-.005,back-.008,1.06],
    [neck-.032,chest*.925,front*(cut===cuts.farmer?.59:.87),back*.91,.97],
    [neck,.139,front*(cut===cuts.farmer?.36:.59),back*.75,.71]
  ];
  const power=cut===cuts.farmer?.68:cut===cuts.woman?.745:.844;
  const signed=t=>sign(t)*abs(t)**power;
  const shell=(c,profile,finish)=>rings(c,0,0,profile.map(([h,u,a,b,l])=>
    [h,u,(a+b)*.5,l,0,(a-b)*.5]),power,32,false,finish);
  const point=(a,h,d=.004)=>{
    let i=1;
    while(i<rows.length-1&&rows[i][0]<h)i++;
    const A=rows[i-1],B=rows[i],t=(h-A[0])/(B[0]-A[0]);
    const at=j=>A[j]+t*(B[j]-A[j]);
    return [(at(1)+d)*signed(sin(a)),h,(at(2)+at(3)+2*d)*.5*signed(cos(a))+(at(2)-at(3))*.5];
  };
  if(torso){
    shell(base,rows,mail?torso===571?2:3:metal.has(base));
    if(steelwork){
      for(const side of [-1,1]){
        for(const j of [1,2]){
          const path=[.02,.14,.36,.57,.8,cut===cuts.woman?.866:1].map(t=>
            point(side*(.052*j+t*(.33*j+.085)),high-.031+(neck-high-.026)*t,.003));
          cord(j===2?trim:rim,j===2?.008:.004,path);
          stud(brass,...path[4],.009);
        }
      }
      for(const dh of [.015,.049]){
        gear.strip(trim,36,4,2.63,(u,v)=>{
          const a=(u-.5)*3.06;
          const h=high+dh+.027*cos(a*1.56)+.013*(v-.5);
          return [...point(a,h,.004+.007*sin(v*PI)),.37+1.12*v];
        },false);
        for(const a of [-.65,0,.65])stud(brass,...point(a,high+dh+.027*cos(a*1.56),.012),.0058);
      }
      if(torso!==573){
        const [x,h,z]=point(0,Math.max(.343,high+.122));
        for(const [c,r,d] of [[brass,.044,0],[iron,.036,.007],[torso===666?azure:0x8e331e,.026,.016]])
          add(c,new T.SphereGeometry(r,14,7).scale(.9,1.1,.56).translate(x,h,z+d));
      }
    }else if(!mail){
      leatherPanels(gear,point,high,neck);
    }
    if(cut===cuts.farmer)throat(gear,point,steelwork?base:edge,steelwork?trim:russet);
    // Rolled belt edges and a tongue seated in the front of the buckle.
    const belt=(dy,u,l=1)=>[y+dy,w+u,f+u,b+u,l];
    shell(edge,[belt(-.047,-.009,.41),belt(-.034,.005),belt(.034,.005),belt(.046,-.012,.71)]);
    for(const h of [-.034,.03])
      shell(russet,[belt(h-.005,.002,.48),belt(h,.009,1.27),belt(h+.006,.002)]);
    waistBelt(gear,cut,power);
    if(cut===cuts.farmer&&torso===569)beltPurse(gear,cut);
  }
  if(pendantFrame){
    // Follow the breastplate or shirt. The central gem on the heavier
    // armour needs a little more clearance under the pendant.
    const decorated=torso===666||torso===836;
    const z=front+(decorated?.047:.019),r=.077;
    const h=decorated?Math.max(.343,high+.122):.376;
    const loop=h+r/2+.006;
    for(const k of [-1,1]){
      const path=[[.102*k,neck+.021,-.036],[.112*k,neck+.016,.069],
        point(.36*k,neck-.02,.023),point(.19*k,.464,.019),[0,loop+.008,z]];
      // The warrior's high breastplate turns sharply below the collar.
      if(pendantFrame===2&&cut===cuts.warrior)path.splice(3,0,point(.3*k,neck-.04,.024));
      cord(rim,.005,path);
      for(const p of path.slice(2,4))stud(steel,...p,.0075);
    }
    if(pendantFrame===2){
      add(brass,new T.TorusGeometry(.012,.0035,5,12).translate(0,loop-.003,z+.008));
      add(gild,wornLocket(h,z));
    }else{
      add(rim,new T.TorusGeometry(.009,.0035,5,12).translate(0,loop,z));
      pendant(add,r,h,z);
    }
  }
  if(!pack)return;
  for(const k of [-1,1]){
    // The straps disappear under the shoulder cloth and meet the
    // waist beneath the arms, avoiding the articulated upper arm.
    const path=[[.101,.283,-.313+packOffset],[.133,.452,-.299+packOffset],
      [.153,neck+.007,-back*.65],[.17,neck+.024,-.024]];
    if(torso||cut===cuts.farmer){
      packStrap(gear,point,k,neck,y,packOffset,!torso);
      continue;
    }
    const heavy=cut===cuts.warrior;
    path.push([.147,neck-.046,front*.68],[.165,.385,front*.72],
      [.188,.314,front*.54],[w*.915,high,.013],[w*.797,high,-back*(heavy?.55:.72)],
      [.119,.241,heavy?-.13:-.302+packOffset]);
    for(const s of [-1,0,1])
      cord(s?edge:brown,s?.006:.019,path.map(([x,y,z])=>[k*(x+s*.013),y,z-s*.009]));
    for(const [x,h,z] of path.slice(5,7))stud(brass,k*(x+.012),h,z+.015,.009);
  }
}

function shoulder({rings,stud},cut,k,torso){
  const [base,trim]=kit(torso),[x,z,w,d,h]=cut.sleeve;
  const row=(y,u,v,l=1,dx=0)=>[h+y,w*u,d*v,l,k*dx];
  const at=(c,rows,fall=.019,finish=metal.has(c))=>rings(c,k*x,z,rows,.96,20,false,finish,0,PI*2,fall*k);
  at(base,[row(-.191,.55,.54,.47,.025),row(-.184,.798,.78,.78,.022),
    row(-.127,.829,.815,.67),row(-.066,.928,.915,1.07),row(-.035,.88,.87,1.2,-.017),
    row(-.012,.63,.57,1.15,-.038),row(0,.05,.03,.86,-.049)],.003);
  for(let j=0;j<3;j++){
    const y=-.187+j*.045,u=.928+j*.054,dx=.022-j*.012;
    at(base,[row(y,.87,.85,.36,dx),row(y+.007,u,u,.79,dx),
      row(y+.04,u-.05,u-.05,1.06,dx-.004),row(y+.067,u-.13,u-.13,.46,dx-.016)],.019,metal.has(base)?1:-2);
    at(trim,[row(y+.001,u-.04,u-.04,.42,dx),row(y+.006,u+.021,u+.021,1.24,dx),
      row(y+.011,u+.004,u+.004,.82,dx)]);
    for(const s of [-1,1])stud(brass,k*(x+dx),h+y+.026,z+s*d*u,.007);
    stud(brass,k*(x+dx+w*(u-.032)),h+y+.01,z,.007);
  }
}

function glove({rings,stud,cord},cut,k,shape){
  const [base,trim]=kit(shape);
  const [x,y,z,w,d,dx,dz]=cut.wrist;
  function row(t,r,l){
    return [y+t*.16,w*r,d*r,l,k*t*dx,t*dz];
  }
  const span=(c,rows)=>rings(c,x*k,z,rows,.95,18);
  span(base,[row(-.61,.67,.42),row(-.51,.947,.98),row(-.23,.955,.66),
    row(.24,1.002,.91),row(.54,1.11,1.1),row(.61,1.118,.92),row(.66,.74,.51)]);
  if(cut===cuts.archer){
    // Cover the turned leather cuff moulded into the original glove.
    span(base,[row(-.842,.87,.54),row(-.697,1.123,.93),row(-.571,1.138,1.15),row(-.389,.93,.87)]);
  }
  for(const t of [-.37,.48]){
    const r=1.055+t*.165;
    span(trim,[row(t-.053,r-.044,.78),row(t,r,1.17),row(t+.057,r-.032,.93)]);
  }
  for(const u of [-.67,0,.67]){
    const path=[-.32,0,.3,.45].map(t=>[k*(x+t*dx+u*w),y+t*.16,z+t*dz+Math.sqrt(1-u*u)*d*(1.03+t*.2)]);
    cord(shape===579?edge:trim,.004,path);
    stud(brass,...path[0],.007);
  }
  if(shape===835){
    stud(gild,k*(x+w),y,z,.029);
    stud(azure,k*(x+w+.012),y,z,.023);
  }
  // Cover the knuckles and keep the inside of the palm free to grip
  // whatever the actor is holding. The wrist tucks under the bracer.
  const [mx,my,mz,mw,md]=cut.palm;
  const plate=(c,rows)=>rings(c,mx*k,mz,rows,.98,12,false,metal.has(c),k*PI/2-1.61,k*PI/2+1.61);
  plate(base,[[my-.026,mw*.56,md*.734,.56],[my-.016,mw,md,1.08],[my+.021,mw*1.04,md,1.16],
    [y-.061,w*.83,d*.839,.91,k*(x-mx),z-mz-.38*dz]]);
  plate(trim,[[my-.021,mw*.852,md*.901],[my-.014,mw*1.025,md*1.018],[my-.008,mw,md]]);
  for(const j of [-1,0,1])stud(brass,k*(mx+mw*(1.035-.127*abs(j))),my+.008,mz+j*md*.48,.006);
}

function gaiter({rings,stud,cord},cut,k,legs,feet,magicBoot){
  const [x,center,w,d,y]=cut.shin;
  const z=center+(cut.stagger??0)*k;
  const [base,trim]=kit(legs);
  const boot=magicBoot?magic:feet===588?0x5c5d38:brown;
  const row=(dy,r,l=1)=>[y+dy,w*r,d*r,l];
  const band=(c,rows,finish)=>rings(c,k*x,z,rows,.93,18,false,finish);
  const h=feet===585?-.11:legs?-.077:.019;
  if(feet){
    band(boot,[row(-.16,.66,.47),row(-.157,.804,.9),row(-.118,.821,1),row(h,.914,.97),row(h+.023,.823,.78)]);
    band(magicBoot?gild:edge,[row(h-.028,.86,.57),row(h-.017,.954,1.13),row(h,.95,.88),row(h+.016,.90,.67)]);
    stud(magicBoot?azure:brass,k*(x+w*.94),y+h-.009,z,.012);
  }
  if(!legs)return;
  const soft=legs===574;
  band(base,[row(-.101,.78,.55),row(-.093,.916,.89),row(-.038,.974,.96),
    row(.044,1.132,1.07),row(.09,1.084,.92),row(.121,.848,.64)],legs===575?2:metal.has(base));
  if(cut!==cuts.warrior&&(legs===576||legs===686)){
    // A convex, pointed kneecap projects over the front edge. Keep
    // the rear open so it clears the thigh during a long stride.
    const cap=(c,rows)=>rings(c,k*x,z,rows,.94,12,false,true,-1.17,1.17);
    cap(base,[row(.085,1.031,.75),row(.118,1.176,1.12),row(.165,1.132,1.19),row(.19,.783,.82)]);
    cap(trim,[row(.097,1.098,.73),row(.109,1.162,1.07),row(.116,1.171,.86)]);
    stud(legs===686?azure:brass,k*x,y+.141,z+d*1.16,.009);
  }
  for(const dy of [-.074,.067]){
    const r=dy<0?.966:1.141;
    band(trim,[row(dy-.009,r-.031,.66),row(dy,r,1.13),row(dy+.013,r-.029,.81)]);
    stud(brass,k*(x+w*r),y+dy,z,.009);
  }
  for(const u of [-.37,.37]){
    const path=[[-.068,.88],[-.034,.926],[.042,1.078],[.061,1.047]].map(([t,r])=>[k*(x+w*u),y+t,z+d*r]);
    cord(soft?edge:trim,.004,path);
  }
}

// A hem can conceal the shins completely. Only the stitched toe and welt
// of the shoe should peek out below the dress, even on a long stride.
function slipper({rings,stud},k,feet,magicBoot){
  const c=magicBoot?magic:feet===588?0x5c5d38:brown;
  const x=k*.168;
  rings(c,x,.061,[[-.943,.073,.12,.37],[-.932,.08,.127,.86],
    [-.911,.077,.122,1.05],[-.887,.061,.094,.92,0,-.011],[-.856,.055,.064,.6,0,-.06]],.88);
  rings(magicBoot?gild:russet,x,.061,[[-.941,.076,.122],[-.933,.081,.128],[-.926,.077,.126]]);
  stud(magicBoot?azure:brass,x,-.884,.131,.009);
}

// The native protection check uses the individual wearer's head slot.
// Fit the rim above their eyes and allow extra depth over a cloth hood.
function headSize({body,depth,child}){
  return child?[1,1.12,1.24,.07]:
    body==='archer'&&!depth?[1,1,1.16,.006]:
    body==='archer'?[.94,.91,.96,.047]:
    body==='warrior'&&!depth?[.94,.95,.92,.005]:
    [.94,.96,.98,(depth??.06)*.88];
}

export function wornCaddellite(head,fit){
  const {eyes,body,depth,child}=fit;
  // Keep the cheek plates close to the face while clearing the fringe
  // and the tip of the nose. Both Avatar portraits use the farmer rig.
  const [w,h,d,z]=child?[.98,1.12,1.24,.07]:
    body==='farmer'&&depth?[.9,.96,.97,depth*.82]:
    body==='archer'&&depth?[.92,.91,.96,.037]:
    body==='warrior'&&depth?[.98,.96,.99,depth*.94]:headSize(fit);
  const geometry=caddelliteHelm().clone().scale(w,h,d)
    .translate(-head.pivot.x,eyes+.04-head.pivot.y,z-head.pivot.z);
  const helmet=new T.Mesh(geometry,caddelliteMetal());
  helmet.name='Headgear';
  helmet.castShadow=helmet.receiveShadow=true;
  head.add(helmet);
  return helmet;
}
function headgear({rings,stud,cord,add},fit,shape,frame){
  const hood=shape===444,leather=shape===1004,coif=shape===539;
  const closed=shape===541||shape===542||shape===383;
  const [base,trim]=hood?[frame&1?0x776846:0x894125,0xad945d]:
    coif?[iron,steel]:kit(shape);
  const [w,h,d,z]=headSize(fit),y=fit.eyes+.036;
  const hooded=fit.body==='archer'&&!fit.depth;
  const p=(x,v,t)=>[w*x,y+h*v,z+d*t];
  const row=([v,a,b,l=1,t=0])=>[y+h*v,a*w,b*d,l,0,t*d];
  const dome=[[0,.13,.16],[.038,.128,.157],[.083,.118,.148],
    [.122,.09,.115,1.14,-.008],[.148,.051,.074,1,-.016],[.162,.001,.001,1,hood?-.102:-.016]];
  rings(base,0,z,dome.map(row),1,26);
  rings(trim,0,z,[[-.005,.125,.155,.51],[.003,.135,.166,1.12],
    [.023,.135,.165,1.04],[.029,.126,.152,.83]].map(row),1,26);
  const low=coif||hood?-.175:-.128;
  const cowl=(c,v,finish)=>rings(c,0,z,v.map(row),1,21,false,finish,1.04,2*PI-1.04);
  cowl(base,[[low,.118,.131,.56,-.006],[-.064,.123,.154],[-.031,.131,.157],[.008,.131,.16]],coif?2:metal.has(base));
  cowl(trim,[[low-.004,.116,.13,.48,-.006],[low,.122,.136,1,-.006],[low+.01,.121,.138,.87,-.006]]);
  for(let j=0;j<16;j++){
    const a=2*PI*j/16;
    stud(leather?brass:trim,...p(.136*sin(a),.012,.166*cos(a)),.005);
    if(j%4===0)
      cord(coif?steel:hood?brown:leather?edge:trim,.003,
        dome.slice(1).map(([v,u,r,l,t=0])=>p(u*sin(a),v,t+r*cos(a))));
  }
  if(!closed)return;
  // The raised visor leaves both eyes visible. Layered cheek guards
  // pivot below it, with a narrow nasal and a brighter polished edge.
  for(const k of [-1,1]){
    const side=(c,rows)=>rings(c,0,z,rows.map(row),1,9,false,true,k*1.163-.482,k*1.163+.482);
    side(base,[[-.144,.078,.113,.51],[-.139,hooded?.14:.101,.136,.86],[-.095,hooded?.143:.12,.16],
      [-.054,.134,.161,1.16],[-.04,.132,.151,.88]]);
    side(trim,[[-.137,hooded?.142:.103,.138],[-.129,hooded?.145:.108,.144]]);
    for(let i=0;i<3;i++){
      const a=k*(.774+.151*i);
      cord(0x20232a,.003,[p((hooded?.146:.115)*sin(a),-.113,.155*cos(a)),p((hooded?.14:.132)*sin(a),-.071,.163*cos(a))]);
    }
    for(const [c,x,r] of [[base,.123,.035],[brass,.139,.023],[trim,.147,.013]])
      add(c,new T.CylinderGeometry(r,r,.014,12).rotateZ(PI/2).translate(...p(k*x,-.027,.046)));
    if(shape===383){
      const tine=[[.017,.119,.032],[.034,.15,.04],[.063,.181,.033],[.102,.199,.021],[.154,.201,.001]];
      rings(steel,0,z,tine.map(([v,x,r])=>[y+h*v,r*w,r*1.45*d,1,k*x*w]),1,12);
      stud(azure,...p(k*.151,.037,.052),.012);
    }
  }
  const crest=dome.slice(0,5).map(([v,a,b,l,t=0])=>p(0,v,b+t));
  crest.push(p(0,.163,-.016));
  for(const [v,a,b,l,t=0] of dome.slice(0,5).reverse())crest.push(p(0,v,-b+t));
  cord(shape===542?iron:trim,shape===542?.017:.006,crest);
  if(shape===542)cord(rim,.007,crest.map(([x,h,z])=>[x,h+.015,z]));
  else{
    // Leave room for the nose while keeping the guard attached at the brow.
    const [tip,bridge,brow]=fit.noseGuard??[.139,.151,.168];
    cord(trim,.008,[p(0,-.084,tip),p(0,-.038,bridge),p(0,.015,brow)]);
  }
  if(shape===383){
    stud(gild,...p(0,.042,.159),.023);
    stud(azure,...p(0,.042,.173),.016);
  }
}

const defaultHead={body:'farmer',eyes:.781,depth:.079};
// A costume, shirt and kidney belt can share the same native slot as a
// cuirass. Never turn unrelated clothes into a suit of leather armour.
const pairedGloves=[579,580,835];
const wornShapes={
  0:[383,444,539,541,542,638,1004],1:[801,802],4:pairedGloves,
  5:[353,574,575,576,686],6:[585,587,588],9:[569,570,571,573,666,836],16:pairedGloves
};
export function supportsWear(shape,slot,frame){
  if(slot===10)return goldLocket(shape,frame)||shape===955&&frame===1;
  return wornShapes[slot]?.includes(shape)??false;
}
const noOutfit=[];

export function travelGear(rig){
  const {trunk,sides,companion}=rig;
  const head=rig.head??trunk.children.find(b=>b.isBone&&b.pivot?.y>.57);
  const size=rig.helmetFit??defaultHead;
  const cut=rig.atelier?{...cuts.farmer,
    sleeve:rig.atelier.female?[.265,-.01,.106,.103,.505]:[.282,-.01,.119,.125,.511],
    shin:rig.atelier.female?[.16,.002,.096,.107,-.561]:[.19,.002,.107,.12,-.561],
    stagger:rig.atelier.female?.039:.05
  }:cuts[size.body]??cuts.farmer;
  const packOffset=size.body==='warrior'?-.078:companion?(size.body==='archer'?.018:.034):0;
  const shoulderCloth=companion&&cut===cuts.woman?
    trunk.children.filter(mesh=>['Shoulder cloth','Fastening'].includes(mesh.name)):[];
  function shortenCollar(worn){
    // Gather the long mantle above the raised edge of a breastplate.
    // Keep the sewn clasp and the cloth in the same coordinate system.
    for(const item of shoulderCloth){
      item.scale.set(worn?.87:1,worn?.478:1,1);
      item.position.y=(1-item.scale.y)*.563-trunk.pivot.y;
    }
  }
  let pack,last=[],pieces=[],boots=[];
  function clear(){
    for(const item of pieces){item.removeFromParent();item.geometry.dispose();}
    shortenCollar(false);
    pieces=[];boots=[];pack=null;last=[];
  }
  function fit(outfit=noOutfit,frames=noOutfit){
    // Original Black Gate saves keep paired gloves at the first ring
    // index. Ignore ordinary rings and carried items in the hands.
    const helm=supportsWear(outfit[0],0)?outfit[0]:0,
      back=supportsWear(outfit[1],1)?outfit[1]:0,
      legs=supportsWear(outfit[5],5)?outfit[5]:0,
      feet=supportsWear(outfit[6],6)?outfit[6]:0,
      torso=supportsWear(outfit[9],9)?outfit[9]:0,
      cuffs=supportsWear(outfit[16],16)?outfit[16]:supportsWear(outfit[4],4)?outfit[4]:0,
      shade=helm===444?frames[0]&1:0,
      magicBoot=feet===587&&(frames[6]&31)===1,
      pendantFrame=supportsWear(outfit[10],10,frames[10])?frames[10]:0;
    if(last[0]===helm&&last[1]===back&&last[2]===legs&&last[3]===feet&&
        last[4]===torso&&last[5]===cuffs&&last[6]===shade&&last[7]===magicBoot&&last[8]===pendantFrame)return;
    clear();
    last=[helm,back,legs,feet,torso,cuffs,shade,magicBoot,pendantFrame];
    function part(bone,label,build,origin){
      const g=tailor();build(g);
      const mesh=g.attach(bone,label,origin);
      if(mesh)pieces.push(mesh);
      return mesh;
    }
    if(back===801||back===802){
      const make=back===802?pouch:companion?knapsack:satchel;
      pack=part(trunk,'Travel pack',make,new V(0,.432,-.285));
      pack.position.z+=rig.atelier?.024:packOffset;
      if(rig.atelier)pack.scale.setScalar(.89);
    }
    if(torso)shortenCollar(true);
    if(rig.atelier){
      if(pendantFrame){
        const jewel=part(trunk,'Necklace',g=>cuirass(g,cut,0,false,0,pendantFrame));
        jewel.position.z+=.053;
        jewel.position.x+=.114;
      }
    }else if(pack||torso||pendantFrame)part(trunk,'Harness',g=>cuirass(g,cut,torso,!!pack,packOffset,pendantFrame));
    if(helm===638&&head)pieces.push(wornCaddellite(head,size));
    else if(helm&&head)part(head,'Headgear',g=>headgear(g,size,helm,shade));
    for(const {k,upper,fore,shin,foot} of sides){
      if(torso)part(upper,'Shoulder',g=>shoulder(g,cut,k,torso));
      if(cuffs)part(fore,'Cuff',g=>glove(g,cut,k,cuffs));
      if(cut.shin&&(legs||feet))
        boots.push(part(shin,'Gaiter',g=>gaiter(g,cut,k,legs,feet,magicBoot)));
      else if(foot&&feet)
        boots.push(part(foot,'Shoe',g=>slipper(g,k,feet,magicBoot)));
    }
  }
  return {fit,dispose:clear,pose(sway,bob){
    const skin=rig.root.parent;
    const [kneel=0,seat=0]=skin?.morphTargetInfluences??[];
    const scale=skin?.scale.y||1;
    for(const boot of boots){
      // Follow the seat and kneel morph targets in garment space.
      const k=sign(boot.parent.pivot.x);
      const follow=companion||rig.atelier;
      const bend=follow?cut.shin?.[4]??-.93:0;
      const t=follow?Math.min(1,(-.05-bend)/.795):1;
      boot.position.y=.385*kneel*t+(rig.seatDip??(.87-.595/scale))*seat;
      boot.position.z=.435/(skin?.scale.z||scale)*seat+(follow?(k>0?.14:-.12)*t*kneel:0);
      boot.position.x=follow?k*(cut.shin?.[0]??.168)*.095*t*kneel:0;
    }
    if(!pack)return false;
    pack.rotation.set(.026*bob,.034*sway,.038*sway);
    pack.position.y=.432-trunk.pivot.y+.009*bob;
    return true;
  }};
}
