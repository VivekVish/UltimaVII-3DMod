import * as T from './lib/three.module.min.js';
import {swordArt} from './black-sword.js';
import {firedoomArt} from './firedoom-staff.js';
import {equipmentArt} from './arms-equipment.js';

// Spark's smaller silhouette needs its own prop. The general ranged
// fallback would give him the same large arc as the adults.
export function sparkPieces(){
  const pieces=[];
  function add(g,tint){
    const c=new T.Color(tint),n=g.attributes.position.count,colors=new Float32Array(3*n);
    for(let i=0;i<n;i++)c.toArray(colors,3*i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    pieces.push(g);
  }
  for(const k of [-1,1]){
    const curve=new T.CatmullRomCurve3([
      new T.Vector3(.009*k,0,0),new T.Vector3(.018*k,-.12,.021),
      new T.Vector3(.038*k,-.275,.017),new T.Vector3(.022*k,-.388,.048)]);
    add(new T.TubeGeometry(curve,16,.007,6),k<0?0x76432c:0xad8049);
  }
  const bead=(y,w,h,d,tint)=>add(new T.SphereGeometry(1,12,8).scale(w,h,d).translate(0,y,.05),tint);
  bead(-.421,.059,.081,.04,0x71452b);
  bead(-.38,.054,.014,.037,0xba9150);
  bead(-.442,.06,.012,.041,0x956035);
  return pieces;
}

// Each moving piece is a single indexed mesh. Its fourth through sixth
// paint channels are roughness, metalness and self-illumination.
function paint(hex,roughness=.8,metalness=0,light=0) {
  const {r,g,b}=new T.Color(hex);
  return {r,g,b,roughness,metalness,light};
}
const walnut=paint(0x532f22),oak=paint(0x8e5533),suede=paint(0x6f4230,.72);
const leather=paint(0x492a23,.62),seam=paint(0x281b1b),flax=paint(0xe3af6b);
const bronze=paint(0x91582a,.46,.39),brass=paint(0xdb9d4c,.34,.49),gilt=paint(0xffda88,.31,.45);
const wool=paint(0x273440),velvet=paint(0x116166,.62),enamel=paint(0x1c323c,.38,.29);
const steel=paint(0xadc4d0,.3,.48),edge=paint(0xe5f6ff,.24,.35),iron=paint(0x57626d,.49,.44);
const ruby=paint(0xc3311c,.2,.15,.32),aqua=paint(0x37d9e7,.21,.17,.43),ember=paint(0xff7e26,.23,.15,.63);
const {PI,sin,cos}=Math;
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];

function surface(overlay) {
  const material=new T.MeshStandardMaterial({vertexColors:true});
  material.customProgramCacheKey=()=>overlay?'arms-lit':'arms-world';
  material.onBeforeCompile=shader=>{
    const vary='varying vec3 patina, finish;\n';
    shader.vertexShader=vary+'attribute vec3 surface;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\npatina=position;finish=surface;');
    shader.fragmentShader=vary+`
      float fleck(vec3 p){
        p=fract(p*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float mottling(vec3 p){
        vec3 a=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(mix(fleck(a),fleck(a+vec3(1,0,0)),f.x),
                       mix(fleck(a+vec3(0,1,0)),fleck(a+vec3(1,1,0)),f.x),f.y),
                   mix(mix(fleck(a+vec3(0,0,1)),fleck(a+vec3(1,0,1)),f.x),
                       mix(fleck(a+vec3(0,1,1)),fleck(a+1.),f.x),f.y),f.z)-.5;
      }
    `+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float grain=(mottling(patina*vec3(220.,96.,170.))+.65*mottling(patina*625.))
                    *(1.-smoothstep(.001,.005,length(fwidth(patina))));
        diffuseColor.rgb*=1.+grain*(.24+.41*finish.x);
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(finish.x+.14*grain,.18,1.);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=finish.y;')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*finish.z;');
    // The overlay is drawn after optics.js. Reuse its display curve, but
    // leave the world-space copy linear for the regular postprocessing pass.
    if(overlay)shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',`
      vec3 c=max(gl_FragColor.rgb*1.03,vec3(0.));
      c=c*(1.42*c+.24)/(c*(1.46*c+.67)+.142);
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(l),c,.945)*mix(vec3(.93,.99,1.08),vec3(1.04,1.,.97),smoothstep(.025,.51,l));
      gl_FragColor.rgb=pow(max(c,vec3(.0001)),vec3(1.055));`);
  };
  return material;
}

function sculpt() {
  const positions=[],colors=[],finishes=[],index=[];
  function vertex(x,y,z,tone,k=1) {
    positions.push(x,y,z);
    colors.push(tone.r*k,tone.g*k,tone.b*k);
    finishes.push(tone.roughness,tone.metalness,tone.light);
    return positions.length/3-1;
  }
  // A sweep of elliptical sections. The optional sixth value gives the
  // occlusion in the fold or under a raised edge.
  function sweep(tone,rows,n=12,axis=X) {
    const start=positions.length/3;
    const t=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
    for(let i=0;i<rows.length;i++){
      const [x,y,z,u,v=u,shade=1]=rows[i];
      t.fromArray(rows[Math.min(rows.length-1,i+1)]).sub(b.fromArray(rows[Math.max(0,i-1)])).normalize();
      a.fromArray(axis);a.addScaledVector(t,-t.dot(a)).normalize();
      b.crossVectors(t,a);
      for(let j=0;j<n;j++){
        const phi=2*PI*j/n,r=cos(phi)*u,s=sin(phi)*v;
        const k=vertex(x+r*a.x+s*b.x,y+r*a.y+s*b.y,z+r*a.z+s*b.z,tone,shade);
        const m=j===n-1?k+1-n:k+1;
        if(i)index.push(k-n,m-n,k,k,m-n,m);
      }
    }
    const end=start+n*(rows.length-1);
    for(let i=1;i<n-1;i++)index.push(start,start+i+1,start+i,end,end+i,end+i+1);
    return start;
  }
  function oval(tone,x,y,z,w,h,d,n=10) {
    return sweep(tone,[-1.54,-1,-.55,0,.55,1,1.54].map(a=>
      [x,y+sin(a)*h,z,w*cos(a),d*cos(a),.93+.08*sin(a)]),n);
  }
  function axisY(tone,profile,n) {sweep(tone,profile.map(([y,w,d=w,k])=>[0,y,0,w,d,k]),n);}
  function geometry() {
    const geo=new T.BufferGeometry();
    for(const [name,array] of [['position',positions],['color',colors],['surface',finishes]])
      geo.setAttribute(name,new T.Float32BufferAttribute(array,3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
  }
  function mesh(overlay){return new T.Mesh(geometry(),surface(overlay));}
  return {sweep,oval,axisY,geometry,mesh,vertex,index};
}

// Model one gloved right hand in the space of the curled fingers. The
// matching left hand uses the same geometry with a reflected transform.
export function gauntlet(overlay) {
  const {sweep,oval,mesh}=sculpt();
  // Linen folds, turned cuff and a narrow embossed brass border.
  function sleeve(tone,rows){
    sweep(tone,rows.map(([z,r,k=1])=>[
      .019+.41*(z-.064),-.022-.57*(z-.064),z,r,.93*r,k]),22);
  }
  sleeve(wool,[[.096,.041],[.13,.057],[.141,.061],[.155,.062,.8],[.16,.057,.45],
    [.17,.067],[.19,.068,.72],[.2,.063,.49],[.217,.075],[.26,.077],[.39,.088],[.55,.091]]);
  sleeve(leather,[[.038,.03],[.046,.035],[.07,.038],[.079,.041],[.081,.037,.38],
    [.085,.042],[.108,.048],[.125,.051],[.134,.054],[.136,.046,.45]]);
  sleeve(velvet,[[.089,.045],[.097,.047,.76],[.116,.051],[.123,.052]]);
  for(const [z,r] of [[.065,.0385],[.088,.045],[.122,.0535],[.132,.055]]){
    sleeve(bronze,[[z-.002,r-.002],[z,r],[z+.004,r+.001],[z+.005,r-.001,.5]]);
    sleeve(brass,[[z+.0008,r+.0004],[z+.002,r+.001],[z+.0026,r+.0007]]);
  }
  // A row of lozenges follows the tilted cuff rather than a flat decal.
  for(let i=0;i<10;i++){
    const a=i*PI/5,x=.036+.044*cos(a),y=-.046+.04*sin(a),z=.106-.018*cos(a)+.023*sin(a);
    oval(brass,x,y,z,.004,.004,.004,6);
  }
  // Palm and the edge of the leather that gathers over the wrist.
  sweep(suede,[[.016,-.045,.009,.013,.020,.55],[.015,-.036,.009,.025,.034],
    [.017,-.011,.01,.029,.043],[.019,.012,.006,.027,.04],
    [.017,.032,.001,.024,.039],[.015,.043,0,.014,.027]],16);
  oval(leather,.017,-.013,.039,.031,.033,.03);
  oval(leather,-.002,-.003,.006,.022,.043,.025);
  // Four separate curled fingers, narrowing to the little finger, with
  // darker compression folds across the two knuckles.
  for(let i=0;i<4;i++){
    const y=.034-i*.0215,r=[.0118,.012,.0118,.0106][i],f=i===3?.005:0;
    const row=(x,z,s=1,v=1,k=1)=>[x+f,y,z,r*s,r*v,k];
    sweep(suede,[row(.032,-.01,1.04,1.12,.62),row(.025,-.026,1.16,1.21),
      row(.014,-.033,1.02,1.05),row(.012,-.033,.97,1,.55),row(.01,-.033,1.06,1.09),
      row(-.012,-.031,1.03),row(-.019,-.028,1.04,1.06),row(-.023,-.023,.97,1,.49),
      row(-.026,-.018,1.01,1.05),row(-.028,.004,1.03,1,.75),
      row(-.025,.015,.94,.96,.56),row(-.015,.022,.71,.72,.46)],12,Y);
    oval(leather,.029+f,y,-.027,.013,r*.95,.012);
    sweep(walnut,[row(-.033,-.021,.08,.1),row(-.038,-.012,.084,.1),row(-.039,.002,.08,.1)],5,Y);
  }
  sweep(suede,[[.016,-.009,.04,.022,.021,.6],[.006,.012,.043,.02,.018],
    [-.009,.029,.038,.016,.017],[-.022,.035,.029,.015,.016],
    [-.03,.029,.017,.014,.014,.6],[-.033,.026,.013,.015,.016],
    [-.036,.016,-.002,.014,.014],[-.035,.011,-.007,.011,.012],
    [-.031,.008,-.012,.005,.007,.72]],14,X);
  const thread=[[-.004,.022,.058,.00082],[-.011,.034,.053,.00088],[-.024,.041,.042,.00088],
    [-.033,.037,.027,.0008],[-.04,.026,.014,.00081],[-.045,.017,.005,.00074]];
  sweep(seam,thread,6,X);
  for(let i=0;i<thread.length-1;i++){
    const [x,y,z]=thread[i],[u,v,w]=thread[i+1];
    for(const t of [.23,.73]){
      const a=x*(1-t)+u*t,b=y*(1-t)+v*t,c=z*(1-t)+w*t;
      sweep(oak,[[a-.0019,b-.0014,c+.002,.00075],[a,b+.00054,c+.00073,.00071],
        [a+.002,b+.001,c-.0014,.00055]],6,Y);
    }
  }
  for(let i=0;i<5;i++){
    const y=.013-i*.007;
    sweep(flax,[[.044,y,.019,.00075],[.045,y-.003,.015,.0007]],5);
  }
  const hand=mesh(overlay);
  // Open the curled fingertips on release without stretching the cuff.
  const p=hand.geometry.attributes.position,open=p.clone();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const curl=T.MathUtils.smoothstep(-x,.006,.035)*(1-T.MathUtils.smoothstep(z,.017,.032));
    const spread=curl*T.MathUtils.smoothstep(z,-.033,.012);
    open.setXYZ(i,x-.018*curl-.03*spread,y+(.011+y*.19)*spread,z-.046*spread);
  }
  hand.geometry.morphAttributes.position=[open];
  hand.updateMorphTargets();
  return hand;
}

function crest(b,shape) {
  const {sweep,oval,vertex,index}=b;
  const etched=shape===663,base=shape===572?oak:etched?enamel:leather;
  // Concave face, turned rim and chased star on the reverse. Both sides
  // are visible because the same model appears on the travelling Avatar.
  function disk(tone,rows) {
    let prior;
    for(const [z,r,k=1] of rows){
      const ring=[];
      for(let i=0;i<48;i++){
        const a=i*PI/24;
        const shade=shape===572&&tone===base?.86+.16*sin(i*4.71):1;
        ring.push(vertex(cos(a)*r,sin(a)*r,z,tone,k*shade));
      }
      if(prior)for(let i=0;i<48;i++){
        const j=(i+1)%48;
        index.push(prior[i],prior[j],ring[i],ring[i],prior[j],ring[j]);
      }
      prior=ring;
    }
  }
  disk(base,[[-.121,.015],[-.115,.11],[-.083,.207],[-.071,.221],[-.056,.217],
    [-.065,.193,.62],[-.089,.112,.91],[-.098,.046,.62],[-.1,.006,.55]]);
  disk(bronze,[[-.084,.207],[-.078,.224],[-.067,.226],[-.054,.218],[-.059,.202],[-.071,.206]]);
  disk(brass,[[-.075,.225],[-.068,.228],[-.06,.225],[-.055,.219],[-.054,.216],[-.056,.211]]);
  disk(brass,[[-.073,.181],[-.068,.179],[-.067,.173],[-.074,.171]]);
  disk(enamel,[[-.093,.13],[-.082,.124],[-.087,.104],[-.098,.101]]);
  disk(brass,[[-.089,.118],[-.081,.116],[-.083,.112],[-.091,.111]]);
  disk(leather,[[-.1,.069],[-.09,.058],[-.085,.035],[-.086,.002]]);
  oval(iron,0,0,-.13,.083,.083,.036,18);
  oval(etched?aqua:brass,0,0,-.158,.036,.036,.016,14);
  if(shape===578)for(let i=0;i<=8;i++){
    const x=i?.135*cos(i*PI/4):0,y=i?.135*sin(i*PI/4):0,z=i?-.112:-.171;
    oval(bronze,x,y,z,.029,.029,.009);
    sweep(steel,[[x,y,z,.022],[x,y,z-.012,.019],[x*1.09,y*1.09,z-(i?.067:.109),.001]],8);
  }
  for(let i=0;i<16;i++){
    const x=cos(PI*i/8),y=sin(PI*i/8);
    oval(gilt,x*.208,y*.208,-.056,.0047,.0047,.005,7);
    if(i%2)continue;
    for(const side of [1,-1]){
      const row=(r,z,w)=>[x*r,y*r,z,w,w*.31];
      const front=side<0;
      sweep(etched?brass:bronze,[row(.033,front?-.123:-.088,.009),
        row(.107,front?-.117:-.085,.019),row(.162,front?-.101:-.071,.006),
        row(.186,front?-.095:-.065,.001)],7,[-y,x,0]);
      if(!front)oval(etched?aqua:gilt,.108*x,.108*y,-.077,.006,.006,.007,7);
    }
  }
  sweep(walnut,[[0,-.095,-.1,.014],[0,-.071,-.031,.018],[0,-.046,0,.016],
    [0,.046,0,.016],[0,.071,-.031,.018],[0,.095,-.1,.014]]);
}

function arc(b,shape) {
  const {sweep,oval}=b;
  const magic=shape===606,wide=shape===598||shape===647;
  const axis=wide?Y:X;
  for(const s of [-1,1]){
    const c=(a,z,r,offset=0)=>wide?[s*a,offset+.08,z-.13,r,r*.76]:
      [offset,s*a,z,r,r*.79];
    sweep(magic?velvet:oak,[c(0,0,.018),c(.091,-.023,.023),c(.162,-.079,.017),
      c(.246,-.106,.012),c(.31,-.067,.009),c(.34,-.048,.003)],12,axis);
    sweep(brass,[c(.043,-.006,.014,.012),c(.094,-.024,.012,.014),
      c(.181,-.089,.004,.013),c(.241,-.106,.002,.011)],9,axis);
    sweep(magic?aqua:flax,[c(.329,-.052,.0012),c(.155,.081,.00125),
      c(.001,.182,.00125)],5,axis);
    const [x,y,z]=c(.097,-.002);
    oval(magic?aqua:gilt,x,y,z,.008,.008,.008);
  }
  if(wide)b.sweep(enamel,[[0,0,.095,.027],[0,.032,-.052,.031],[0,.078,-.141,.038],
    [0,.089,-.235,.02],[0,.093,-.309,.014]]);
}

// Camera-space art. Keep the small static model on the travelling Avatar
// separate from the close-up, where the limbs and string deform together.
export function arcArt(shape,overlay){
  const wide=shape===598||shape===647;
  const magical=shape===606,bar=magical?velvet:walnut;
  function frame(t){
    const {sweep,oval,axisY,mesh}=sculpt();
    if(wide){
      sweep(walnut,[[0,-.008,.144,.029,.037],[0,.018,.075,.034,.042],
        [0,.045,0,.029,.033],[0,.062,-.118,.036,.032],
        [0,.066,-.327,.042,.035],[0,.074,-.42,.033,.027],
        [0,.083,-.507,.027,.018]],12);
      sweep(leather,[[0,-.01,.147,.03,.04],[0,-.003,.125,.033,.043],
        [0,.017,.081,.035,.044],[0,.03,.055,.036,.044],[0,.031,.046,.033,.042]],16);
      for(const [z,y] of [[.123,-.001],[.118,.001],[.074,.021],[.059,.028],[.054,.03]]){
        sweep(brass,[[0,y-.001,z+.002,.036,.044],[0,y,z,.037,.046],[0,y+.001,z-.002,.036,.044]],16);
      }
      for(const s of [-1,1]){
        sweep(bronze,[[s*.024,.047,.035,.002],[s*.031,.068,-.095,.005],
          [s*.038,.07,-.32,.004],[s*.029,.082,-.43,.003]],8);
        sweep(iron,[[s*.011,.085,-.045,.007,.014],[s*.012,.095,-.096,.007,.008],
          [s*.012,.095,-.367,.009,.008],[s*.009,.096,-.51,.006,.005]],8);
        for(const z of [-.113,-.174,-.25,-.319])oval(brass,s*.03,.089,z,.005,.006,.005,7);
        oval(steel,s*.023,.091,-.052,.008,.021,.018);
      }
      oval(bronze,0,.089,-.045,.032,.012,.022);
      oval(enamel,0,.096,-.049,.025,.013,.016);
      oval(shape===647?aqua:ruby,0,.103,-.049,.016,.009,.011);
    }
    axisY(leather,[[-.088,.017],[-.042,.021],[.039,.019],[.063,.02]]);
    for(let i=-6;i<=4;i++){
      const y=i*.012;
      axisY(i%5?suede:brass,[[y-.003,.02],[y,.021],[y+.003,.019]]);
    }
    if(!wide){
      sweep(bronze,[[0,.052,0,.011,.014],[.022,.054,0,.005,.012],
        [.043,.054,0,.004,.009],[.046,.058,0,.002,.006]],10,Y);
      oval(magical?aqua:enamel,.017,.053,.01,.006,.006,.009,8);
    }
    for(const s of [-1,1]){
      const axis=wide?Y:X;
      const arcPoint=(u,z,r,d=r*.66,offset=0)=>{
        const a=s*u*(wide?.318:.566)*(1-t*.093*u);
        const depth=z+(wide?-.367:.021)+t*u*u*(wide?.044:.127);
        return wide?[a,.095+offset,depth,r,d]:[offset,a,depth,r,d];
      };
      const ribs=[[0,0,.02],[.14,-.032,.025],[.24,-.061,.023],[.39,-.08,.018],
        [.54,-.074,.015],[.72,-.033,.012],[.85,.007,.01],[.927,.019,.008],[1,.01,.0034]];
      const line=(offset,r,d)=>ribs.map(([u,z,w])=>arcPoint(u,z,w*r,w*d,offset*w));
      sweep(bar,line(0,1,.85),16,axis);
      sweep(magical?aqua:oak,line(.16,.77,.83),12,axis);
      sweep(brass,line(.81,.19,.54),9,axis);
      sweep(bronze,line(-.77,.24,.57),9,axis);
      for(const [u,z,w] of ribs.slice(1,-1)){
        sweep(u===.39?enamel:brass,[arcPoint(u-.009,z,w*1.08,w*.96),
          arcPoint(u,z,w*1.15,w*1.03),arcPoint(u+.009,z,w*1.08,w*.96)],12,axis);
      }
      const [gx,gy,gz]=arcPoint(.24,-.043,.01);
      oval(bronze,gx,gy,gz,.014,.015,.008);
      oval(magical?aqua:enamel,gx,gy,gz+.005,.01,.011,.006);
      const center=wide?[0,.116,-.331+.249*t]:[.034,.063,.135+.269*t];
      const [tx,ty,tz]=arcPoint(.985,.01,0);
      oval(bronze,tx,ty,tz,.008,.008,.008);
      sweep(magical?aqua:flax,[arcPoint(.985,.01,.00128,.00128),
        [...center,.00125,.00125]],7,wide?Y:X);
    }
    return mesh(overlay);
  }
  const root=frame(0),flex=frame(1);
  for(const key of ['position','normal'])
    root.geometry.morphAttributes[key]=[flex.geometry.attributes[key]];
  root.updateMorphTargets();
  root.frustumCulled=false;
  root.userData.style='arc';
  flex.geometry.dispose();flex.material.dispose();
  return root;
}

// The first-person prop ends at release. Flight, visibility in the world
// and recovery of the actual item all belong to the simulation.
export function quiverArt(item,overlay) {
  const {sweep,mesh}=sculpt();
  const wide=item===417||item===723||item===948;
  const size=wide?.47:.592;
  const hue=({417:aqua,554:ember,556:aqua,558:brass,560:ruby,568:velvet,948:bronze})[item]||flax;
  const along=(tone,rows,n=10)=>sweep(tone,rows.map(([z,r])=>[0,0,-z*size,r]),n);
  along(oak,[[0,.0045],[.14,.0051],[.88,.0049],[.96,.004]]);
  along(bronze,[[.865,.006],[.89,.008],[.94,.006]]);
  along(hue===flax?steel:hue,[[.89,.01],[.918,.015],[1,.0005]],5);
  for(const z of [.027,.186,.199,.871])along(flax,[[z,.0055],[z+.006,.0056]]);
  for(let i=0;i<3;i++){
    const x=cos(2*PI*i/3),y=sin(2*PI*i/3);
    const row=(z,w,d)=>[x*w,y*w,-z*size,.00155,d];
    sweep(i===0?velvet:hue,[row(.036,.006,.003),row(.045,.013,.01),
      row(.108,.011,.008),row(.175,.005,.002)],6,[-y,x,0]);
  }
  return mesh(overlay);
}

function magicFocus(b,shape) {
  const {axisY,sweep,oval}=b;
  const gem=shape===630?ember:shape===771?ruby:shape===792?gilt:shape===885?brass:aqua;
  const length=shape===885?.54:.33;
  const base=length-.11;
  axisY(enamel,[[-.26,.007],[-.1,.019],[.09,.016],[base,.013],[base+.018,.022]]);
  axisY(brass,[[base-.039,.014],[base-.036,.018],[base-.032,.017],
    [base-.02,.014],[base,.022],[base+.008,.025]]);
  for(let i=0;i<5;i++){
    const phi=i*PI*.4;
    function curve(y,r,w) {
      const a=phi+(y-base)*13;
      return [sin(a)*r,y,cos(a)*r,w];
    }
    sweep(i%2?bronze:brass,[curve(base,.011,.009),curve(base+.045,.036,.007),
      curve(length-.03,.038,.004),curve(length,.028,.0008)],8);
  }
  oval(gem,0,length-.037,0,.027,.048,.027,7);
  oval(gilt,0,length+.022,0,.004,.006,.004);
}

// The five frames of 636 show the same silver wave and gold fittings
// in flight. The engraving is the detail De Snel examines in 0477.
function serpentineDagger({axisY,sweep,oval,vertex,index}){
  const bend=t=>.017*sin(PI*t*3.5)*sin(PI*t)
  const y=t=>.087+.265*t
  const etch=paint(0x242e38,.62,.16)
  for(const face of [-1,1]){
    for(const side of [-1,1]){
      let previous
      for(let i=0;i<=40;i++){
        const t=i/40,taper=Math.min(1,5*(1-t))
        const width=(.029-.008*t)*taper
        const line=(x,z,c,k=1)=>vertex(bend(t)+side*width*x,y(t),face*z*taper,c,k)
        const row=[line(0,.0076,steel),line(.53,.0076,steel),line(.56,.007,iron),
          line(.8,.0035,steel,.76),line(.81,.0034,edge),line(1,0,edge,1.3)]
        if(previous)for(let j=0;j<row.length-1;j++){
          const a=previous[j],b=previous[j+1],c=row[j],d=row[j+1]
          if(face*side>0)index.push(a,b,c,c,b,d)
          else index.push(a,c,b,c,d,b)
        }
        previous=row
      }
    }
    // Seat a dark, tapering snake in the flat central fuller, with a
    // narrow highlight along one cut edge and a split tongue at the tip.
    const line=[]
    for(let i=0;i<=36;i++){
      const t=i/36,u=.105+.6*t
      line.push([bend(u)+.0071*sin(4*PI*t),y(u),face*.00765,.00042,.00045+.0031*Math.sqrt(t)])
    }
    sweep(etch,line,6,Z)
    sweep(gilt,line.map(([x,y,z,h,w])=>[x+w*.69,y,z+face*h,.00031,.00056]),5,Z)
    const [x,tip,z]=line.at(-1)
    oval(etch,x,tip+.004,z,.0052,.008,.00062,8)
    for(const s of [-1,1]){
      oval(gilt,x+s*.0029,tip+.006,z+face*.00065,.00089,.001,.00031,6)
      sweep(etch,[[x,tip+.01,z,.00042,.0009],[x+s*.0023,tip+.016,z,.00024,.00038]],5,Z)
    }
    oval(bronze,0,.083,face*.011,.028,.029,.01)
    oval(gilt,0,.083,face*.015,.023,.024,.009)
    oval(brass,0,.083,face*.018,.017,.018,.008)
    const row=(x,y,r)=>[x*face,.083+y*face,0,r,r*.8]
    sweep(brass,[row(.001,0,.017),row(.033,0,.014),row(.061,.009,.01),
      row(.072,.027,.008),row(.085,.032,.006)],10,Z)
    oval(gilt,.085*face,.083+face*.032,0,.008,.009,.008,8)
  }
  axisY(brass,[[-.14,.008],[-.132,.02],[-.114,.026],[-.101,.021],[-.094,.015]])
  axisY(gilt,[[-.121,.025],[-.117,.027],[-.113,.026]])
}

function relic(b,shape) {
  const {axisY,sweep,oval,vertex,index}=b;
  const fire=shape===551,glass=shape===604,ornate=shape===608,custom=shape===635;
  const bright=shape===547||shape===567||glass;
  const gem=fire?ember:bright?aqua:shape===564||custom?velvet:shape===559?enamel:ruby;
  const face=glass?aqua:fire?bronze:ornate?brass:shape===559?iron:steel;
  const trim=fire?ember:shape===564?paint(0x79b755,.3,.2,.15):edge;
  const parrying=shape===591,short=parrying||[561,564,594].includes(shape);
  const h=parrying?.393:short?shape===561?.396:.342:shape===602?.884:custom?.77:ornate?.628:.703;
  const width=short?.021:custom?.024:ornate?.045:.032;
  // The angular facets catch the sky and lantern independently. A raised
  // central ridge and two narrow contrasting borders survive at a distance.
  for(const sign of [-1,1]){
    for(const side of [-1,1]){
      const line=(y,x,z,tone,lum)=>vertex(side*x*width,y,sign*z,tone,lum);
      let prior;
      for(const [y,w,k] of [[.076,.68,.56],[.126,1,1],[h*.72,.79,.93],[h-.055,.59,1],[h,.002,.94]]){
        const t=w<.01?.036:1;
        const current=[line(y,0,.011*t,face,k*1.05),line(y,.72*w,.005*t,face,k*.72),
          line(y,.73*w,.0051*t,trim,k),line(y,w,.0001*t,trim,k*1.3)];
        if(prior)for(let j=0;j<3;j++){
          const a=prior[j],b=prior[j+1],c=current[j],d=current[j+1];
          if(sign*side>0)index.push(a,b,c,c,b,d);else index.push(a,c,b,c,d,b);
        }
        prior=current;
      }
      const row=(x,y,w)=>[side*x,y,0,w,w*.81];
      if(parrying&&sign>0){
        // Swept quillons catch the opposing blade. Turn the tips back
        // toward the point, clear of the hand inside the knuckle bow.
        sweep(steel,[row(.001,.077,.016),row(.044,.079,.015),row(.079,.087,.01),
          row(.103,.108,.008),row(.109,.139,.006),row(.104,.15,.003)],10,Z);
        oval(gilt,side*.106,.132,0,.008,.009,.008,8);
      }else if(sign>0&&(ornate||custom||shape===567)){
        const reach=ornate?.136:custom?.119:.101;
        sweep(custom?steel:brass,[row(0,.08,.018),row(.046,.085,.015),row(reach,.137,.013),
          row(reach+.007,.158,.007),row(reach-.006,.169,.002)],10,Z);
        if(ornate)for(let i=0;i<3;i++)
          sweep(gilt,[row(.036+i*.029,.083+i*.014,.01),row(.043+i*.035,.135+i*.016,.001)],8,Z);
        else if(custom)sweep(iron,[row(.009,.085,.007),row(.069,.05,.008),row(.084,-.071,.007),row(.013,-.114,.009)],8,Z);
      }else if(sign>0)sweep(brass,[row(.001,.078,.018),row(.041,.079,.014),
        row(.084,.069,.009),row(.111,.084,.011),row(.115,.101,.0025)],10,Z);
    }
    sweep(bright?aqua:brass,[[0,.119,sign*.011,.001],[0,.134,sign*.011,.006],
      [0,h*.66,sign*.011,.00055]],6);
    oval(bronze,0,.083,sign*.011,.029,.04,.01);
    oval(brass,0,.083,sign*.015,.025,.035,.009);
    oval(enamel,0,.083,sign*.018,.019,.027,.008);
    oval(gem,0,.084,sign*.024,.014,.02,.008,8);
    for(const s of [-1,1])oval(gilt,0,.084+s*.03,sign*.021,.002,.002,.002,6);
  }
  if(parrying){
    sweep(brass,[[.071,.081,0,.009],[.088,.052,0,.007],[.092,-.033,0,.008],
      [.079,-.081,0,.009],[.042,-.109,0,.007],[.01,-.12,0,.009]],12,Z);
    for(const y of [-.05,-.04,-.03,-.02,-.01,0,.01,.02,.03,.04])
      axisY(bronze,[[y-.001,.0155],[y,.0164],[y+.001,.0155]],9);
  }
  axisY(brass,[[-.148,.004],[-.127,.024],[-.11,.025],[-.101,.017],[-.088,.013]]);
  oval(gem,0,-.12,.019,.009,.012,.008,7);
}

function heavyRelic(b,shape) {
  const {axisY,sweep,oval}=b;
  const crescent=[552,593,601].includes(shape);
  const h=shape===623||shape===593?.308:shape===600||shape===601?.63:.49;
  axisY(walnut,[[-.21,.014],[.082,.019],[h,.014]]);
  axisY(bronze,[[h-.143,.019],[h-.123,.025],[h-.106,.02],[h-.04,.024],[h,.022]]);
  if(crescent) {
    for(const s of [-1,1]){
      const row=(x,y,w)=>[x*s,y+h,0,w,w*.31];
      if(shape===593&&s>0){
        sweep(iron,[row(0,-.045,.034),row(.047,-.046,.023),row(.064,-.054,.018)],9,Y);
        continue;
      }
      sweep(iron,[row(0,-.045,.037),row(.073,-.039,.047),
        row(.115,-.058,.098),row(.142,-.067,.113)],10,Y);
      sweep(shape===552?aqua:steel,[row(.137,-.065,.112),row(.151,-.066,.115),row(.156,-.065,.121)],7,Y);
    }
  } else if(shape===590||shape===596||shape===659){
    oval(shape===590?oak:iron,0,h-.05,0,.061,.085,.061);
    if(shape===596){
      for(let i=0;i<3;i++)for(let j=0;j<6;j++){
        const a=(j+.5*i)*PI/3,y=i-1;
        const point=(r,w)=>[r*sin(a),h-.05+r*y,r*cos(a),w];
        sweep(steel,[point(.042,.015),point(.056,.013),point(.103,.0007)],7,Y);
      }
    }else if(shape===590){
      for(const y of [h-.1,h-.006])axisY(iron,[[y-.009,.052],[y,.056],[y+.009,.054]]);
    }else for(let j=0;j<8;j++)oval(bronze,.057*sin(j*PI/4),h-.05,.057*cos(j*PI/4),.009,.058,.009);
  } else {
    sweep(iron,[[-.104,h,0,.045,.044],[-.089,h,0,.053,.047],[0,h,0,.04,.04],
      [.089,h,0,.053,.047],[.104,h,0,.045,.044]],8,Y);
  }
  oval(shape===557?aqua:brass,0,h-.043,.041,.018,.018,.011);
}

// The little bronze Hawk rests in the hand at the base of the tail.
// The same indexed casting lies flat on the ground and in the pack.
export function hawkGeometry(){
  const {oval,sweep,geometry}=sculpt();
  const copper=paint(0xc88235,.39,.43);
  for(const s of [-1,1]){
    for(let j=0;j<2;j++){
      const x=s*(.009+j*.017),y=j*.014;
      sweep(j?copper:brass,[[s*.005,.041,0,.006,.004],[x*.53,-.006,0,.011,.007],
        [x,-.055+y,0,.012,.005],[x*1.14,-.07+y,0,.008,.004],[x*1.13,-.074+y,0,.002,.002]],8);
    }
    // A fan of overlapping primaries with a raised gold shaft on each.
    for(let i=0;i<8;i++){
      const t=i/7,x=.041+.094*t,y=.086+.022*t;
      const u=.043+.166*t,v=.002+.102*t*t;
      const z=.004-.013*t;
      const feather=(f,w,d,rise=0)=>[s*(x+(u-x)*f+.004*sin(PI*f)),y+(v-y)*f,
        z+.008*f-rise,d,w];
      sweep(i%2?bronze:copper,[feather(0,.011,.004),feather(.43,.016,.006),
        feather(.79,.012,.005),feather(.96,.006,.003),feather(1,.001,.001)],8,Z);
      for(const face of [-1,1])
        sweep(brass,[feather(.18,.002,.001,.005*face),feather(.54,.0016,.001,.006*face),
          feather(.91,.0004,.0004,.004*face)],5,Z);
    }
    // A swept leading edge and a second, shorter row of coverts.
    sweep(brass,[[s*.011,.091,0,.014,.025],[s*.056,.103,-.007,.019,.031],
      [s*.095,.112,-.009,.016,.024],[s*.135,.117,-.009,.011,.015],
      [s*.177,.11,-.005,.005,.006],[s*.199,.104,-.003,.001,.001]],14,Z);
    for(let j=0;j<6;j++){
      const x=.031+.019*j,y=.075+.007*j;
      sweep(j%2?brass:copper,[[s*x,y+.025,-.018,.01,.007],[s*(x+.003),y,-.019,.013,.008],
        [s*(x+.005),y-.021,-.014,.009,.005],[s*(x+.004),y-.026,-.01,.002,.002]],8);
    }
  }
  sweep(bronze,[[0,-.017,0,.013,.01],[0,.016,0,.019,.015],[0,.079,0,.034,.028],
    [0,.112,-.004,.029,.025],[0,.145,-.015,.018,.018]],16);
  oval(brass,0,.151,-.018,.024,.027,.024,16);
  sweep(copper,[[0,.167,-.019,.014,.011],[0,.181,-.018,.012,.01],
    [0,.194,-.013,.008,.007],[0,.2,-.003,.003,.003],[0,.199,.003,.001,.001]],10);
  for(const s of [-1,1]){
    oval(enamel,s*.017,.16,-.032,.005,.006,.005);
    oval(gilt,s*.016,.162,-.036,.0016,.0016,.0016,7);
    for(const face of [-1,1]){
      // Fit the raised ribs into both sides of the casting. The reverse
      // faces the first-person camera when the Hawk is in the gauntlet.
      const rib=(x,y,z,depth,r)=>[s*x,y,z+face*depth,r];
      sweep(gilt,[rib(.011,.112,-.004,.023,.001),rib(.018,.1,-.0025,.021,.002),
        rib(.02,.082,0,.022,.0025),rib(.018,.062,0,.02,.002),
        rib(.01,.043,0,.018,.0017),rib(0,.026,0,.0165,.001)],7);
    }
  }
  return geometry();
}

// Visual families refer to the supplied Black Gate TEXT.FLX entries.
export function itemStyle(shape,ranged) {
  if(!shape)return 'bare';
  if([553,629,630,761,771,792,885].includes(shape))return 'magic';
  if([597,598,606,647].includes(shape))return 'arc';
  if([548,552,557,562,589,590,593,596,600,601,603,618,620,623,624,625,626,659].includes(shape))return 'heavy';
  if([550,555,561,564,565,591,592,594,605,614,615,636,698,782,994].includes(shape))return 'short';
  return ranged?'arc':'relic';
}

const {held:heldSword,resting:restingSword}=swordArt(sculpt,paint);
const {held:heldStaff,resting:restingStaff}=firedoomArt(sculpt,paint);
const equipment=equipmentArt({paint,walnut,oak,suede,leather,seam,flax,bronze,brass,gilt,velvet,enamel,steel,edge,iron,ruby,aqua,ember});
export {restingSword,restingStaff};

export function heldItem(shape,ranged=false,shield=false,overlay=false,frame=15) {
  if(!shape)return null;
  const kind=shield?'crest':itemStyle(shape,ranged);
  if(shape===553&&!shield){
    const item=heldStaff(overlay);
    item.userData.style=kind;
    return item;
  }
  if(!shield&&(shape===707||shape===668)){
    const item=heldSword(shape===707,shape===707?15:frame&31,overlay);
    item.userData.style=kind;
    return item;
  }
  if(shape===555&&!shield){
    const item=new T.Mesh(hawkGeometry(),surface(overlay));
    item.userData.style=kind;
    return item;
  }
  const b=sculpt();
  if(shape===578||shield&&shape!==545&&shape!==609)crest(b,shape);
  else if(!equipment(b,shape)){
    b.axisY(leather,[[-.103,.018],[-.085,.015],[.062,.015],[.071,.017]]);
    for(const y of [-.089,-.077,-.065,.054,.063])
      b.axisY(brass,[[y-.003,.016],[y,.018],[y+.002,.017]]);
    if(kind==='arc')arc(b,shape);
    else if(kind==='magic')magicFocus(b,shape);
    else if(kind==='heavy')heavyRelic(b,shape);
    else if(shape===636)serpentineDagger(b);
    else relic(b,shape);
  }
  const item=b.mesh(overlay);
  if(b.whip)item.userData.whip=b.whip;
  item.userData.style=kind;
  return item;
}
