import * as T from 'three';
import {isProne} from './people-stance.js';

// Black Gate actor 492. All measurements below are thousandths of a tile,
// with +Z forward, as in people.js. One skin, including the teeth and toes.
const {sin,cos,PI,abs,min,max}=Math;
const {smoothstep,damp,clamp}=T.MathUtils;
const dark=0x232623,hide=0x394136,olive=0x52593e,lichen=0x848061,belly=0xb5a275;
const mud=0x665f45,ivory=0xd2bc91,amber=0xcb8d34,coal=0x0c100f,gum=0x603631;
const sides=[-1,1];
export const alligatorHide=new T.MeshStandardMaterial({vertexColors:true,roughness:.64});
// The small scales follow the bind-pose surface. Fade their grooves at a
// distance so a receding animal doesn't shimmer against the reeds.
alligatorHide.onBeforeCompile=shader=>{
  const vary='varying vec3 scaleUV;\n';
  shader.vertexShader=vary+'attribute vec3 hideUV;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nscaleUV=hideUV;');
  shader.fragmentShader=vary+`
    float mottling(vec2 q) {
      vec3 p=fract(q.xyx*vec3(.1031,.1030,.0973));
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=scaleUV.xy;
    float blur=length(fwidth(p));
    p+=.17*sin(p.yx*1.9)+.066*sin(p.xy*4.23)+.22*cos(p.xy*.92+p.yx*.31);
    p.x+=.5*mod(floor(p.y),2.);
    float speck=mottling(floor(p));
    vec2 cell=abs(fract(p)-.5)*(1.87+.29*speck);
    float border=length(max(cell-vec2(.61,.50),vec2(0.)));
    float light=1.-smoothstep(.20,.47,border);
    float strength=scaleUV.z*(1.-smoothstep(.34,1.45,blur));
    diffuseColor.rgb*=1.+strength*(.69*(speck-.5)+.53*(light-.72)+.13*cell.y);
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor+=strength*(.16-.31*light);
  `);
};

// Cross-sections from the tip of the tail to the throat. The dorsal and
// ventral halves have different depths so the belly flattens near the mud.
const body=[
  [-1940,45,3,6,5],[-1810,51,17,28,21],[-1650,64,32,48,37],[-1490,81,46,69,56],
  [-1320,102,64,93,77],[-1150,130,87,119,98],[-990,167,118,138,119],
  [-830,205,153,150,135],[-687,241,182,156,147],[-560,262,207,165,154],
  [-430,273,242,174,166],[-296,272,264,189,177],[-128,273,279,199,192],
  [40,275,283,203,191],[209,282,269,191,181],[349,288,246,174,164],
  [457,302,223,157,147],[555,318,202,138,128],[667,333,183,130,113],
  [761,343,188,124,110],[842,340,167,115,99],[942,336,118,89,78]
];
// Jaw line, cheek width, crown and depth of the lower jaw.
const muzzle=[
  [676,304,136,127,72],[744,304,185,156,84],[816,298,201,162,83],
  [895,293,197,161,81],[955,283,174,144,76],[1002,277,159,113,68],
  [1060,281,146,88,65],[1135,293,140,70,64],[1201,281,139,68,60],
  [1285,274,144,65,57],[1350,283,146,62,55],[1405,279,139,76,54],
  [1450,273,126,82,52],[1495,271,96,69,47],[1514,273,60,55,38],
  [1521,276,22,35,25],[1523,280,2,13,10]
];
function section(table,z) {
  let i=1;
  while(i<table.length-1&&table[i][0]<z)i++;
  const a=table[i-1],b=table[i],t=clamp((z-a[0])/(b[0]-a[0]),0,1);
  return a.map((v,j)=>v+(b[j]-v)*t);
}

export function createAlligator(obj) {
  const bones=[],vertices=[],colors=[],uv=[],indices=[],joints=[],weights=[];
  const color=new T.Color();
  const seed=(obj.id??0)%47;
  function joint(parent,x,y,z) {
    const b=new T.Bone();
    b.userData.index=bones.length;
    b.userData.rest=new T.Vector3(x*.001,y*.001,z*.001);
    b.position.copy(b.userData.rest);
    if(parent){
      b.position.sub(parent.userData.rest);
      parent.add(b);
    }
    bones.push(b);
    return b;
  }
  const root=joint(null,0,0,0);
  const torso=joint(root,0,266,-362),chest=joint(torso,0,283,188);
  const neck=joint(chest,0,319,532),head=joint(neck,0,335,743),jaw=joint(head,0,304,787);
  const eyes=[],legs=[],tail=[];
  for(const z of [-522,-771,-1004,-1234,-1452,-1660])
    tail.push(joint(tail.at(-1)??root,0,section(body,z)[1],z));
  const spine=[...tail].reverse().concat(torso,chest,neck,head);
  let a=root,b=root,blend=0;
  function bind(parent,child=parent,mix=0){a=parent;b=child;blend=mix;}
  function back(z) {
    const start=spine.findIndex(j=>j.userData.rest.z*1000>=z);
    if(start<=0)return bind(start===0?spine[0]:head);
    const p=spine[start-1],q=spine[start];
    bind(p,q,smoothstep(z,p.userData.rest.z*1000,q.userData.rest.z*1000));
  }
  function point(x,y,z,tone,k=1,u=0,v=0,mask=0) {
    color.setHex(tone);
    vertices.push(x*.001,y*.001,z*.001);
    colors.push(color.r*k,color.g*k,color.b*k);
    uv.push(u,v,mask);
    joints.push(a.userData.index,b.userData.index,0,0);
    weights.push(1-blend,blend,0,0);
    return vertices.length/3-1;
  }
  function join(start,count,n) {
    const end=start+(count-1)*n;
    for(let i=start;i<end;i++){
      const j=(i-start)%n===n-1?i+1-n:i+1;
      indices.push(i,j,i+n,j,j+n,i+n);
    }
    for(let i=1;i<n-1;i++)indices.push(start,start+i+1,start+i,end,end+i,end+i+1);
  }
  function globe(tone,x,y,z,w,h,d,n=9,mask=0) {
    const start=vertices.length/3;
    for(let i=0;i<=5;i++)for(let j=0;j<n;j++){
      const f=(i/5-.5)*3.05,r=cos(f),t=j*2*PI/n;
      point(x+w*r*cos(t),y+h*r*sin(t),z+d*sin(f),tone,.9+.17*r*sin(t),j*1.3,i*1.2,mask);
    }
    join(start,6,n);
  }
  // Local cross-section frames keep the skin continuous across folded
  // limbs. Each section can have its own pair of pose weights.
  function curve(tone,rows,n=7,mask=.7) {
    const start=vertices.length/3;
    const along=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(0,1,0);
    for(let i=0;i<rows.length;i++){
      const [x,y,z,r,shade=1,width=r,links]=rows[i];
      if(links)bind(...links);
      along.fromArray(rows[min(i+1,rows.length-1)]).sub(u.fromArray(rows[max(0,i-1)])).normalize();
      u.crossVectors(v,along);
      if(u.lengthSq()<.001)u.set(1,0,0);
      u.normalize();v.crossVectors(along,u);
      for(let j=0;j<n;j++){
        const t=j*2*PI/n,c=r*cos(t),s=width*sin(t);
        point(x+u.x*c+v.x*s,y+u.y*c+v.y*s,z+u.z*c+v.z*s,tone,
          shade*(.84+.22*sin(t)),j*1.95,i*3.64,mask);
      }
    }
    join(start,rows.length,n);
  }
  const n=32;
  for(let z=-1940;z<=820;z+=40){
    const [,cy,w,up,down]=section(body,z);
    back(z);
    for(let i=0;i<n;i++){
      const t=(i/n-.5)*2*PI,q=cos(t);
      const fleck=sin(4*t+seed+z*.071)*.08+.09*sin(i*2.58+z*.127);
      const band=sin(z*.028+sin(t*5)*.71+seed);
      const tone=q<-.56?belly:q<-.12+fleck?lichen:q<.43+fleck?olive:hide;
      const light=(.86+.16*q+fleck)*(1+band*(z<-590?.38:.19))*(q<.32&&band<-.63?.59:1);
      point(-w*sin(t),cy+(q<0?down:up)*q,z,tone,light,
        (i-16)*min(2.5,w/82+.38),z/33,.94);
    }
  }
  join(0,vertices.length/(3*n),n);

  // Keeled scutes, in paired rows over the shoulders, merging to one
  // crest on the narrowing tail. Fit each plate directly to the back.
  function scute(z,t,span,h) {
    const start=vertices.length/3;
    const variation=sin(z*.47+13*t+seed);
    const hue=variation>.49?olive:hide;
    for(let i=0;i<5;i++){
      const depth=z+(i-2)*span;
      const [,cy,w,up]=section(body,depth);
      back(depth);
      for(let j=-2;j<=2;j++){
        const a=t+j*.105*(i===0||i===4?.69:1)+.022*variation;
        const ridge=[.08,1,.8,.52,.06][i]*[0,.35,1,.35,0][j+2];
        const rise=(h*(1+.19*variation)+5)*ridge-4;
        point(-sin(a)*(w+rise),cy+cos(a)*(up+rise),depth,hue,
          .66+.73*ridge+.17*sin(t*13+z*2),j*.8,i*.73,.4);
        const k=start+i*5+j+2;
        if(i&&j>-2)indices.push(k-6,k-5,k,k-6,k,k-1);
      }
    }
  }
  for(let i=0;i<26;i++){
    const z=686-i*98;
    if(z<-1300)scute(z,0,25,clamp((z+1950)*.125,9,59));
    else for(const s of sides){
      scute(z,s*.19,25,z<-550?54:34);
      if(z>-900)scute(z+7,s*.57,24,25);
      if(z>-524&&z<621)scute(z-5,s*.94,23,14);
    }
  }

  // Broad U-shaped snout with a scalloped lip. Two separate, nearly
  // flat oral surfaces rotate around the actual rear hinge of the jaw.
  for(const upper of [true,false]){
    bind(upper?head:jaw);
    const start=vertices.length/3;
    for(const [z,y,w,top,bottom] of muzzle)for(let i=0;i<28;i++){
      const t=2*PI*i/28;
      const q=sin(t),outer=upper?q>=-.001:q<=.001;
      const shade=sin(i*7+z*.12)*.13+sin(z*.086+i*.8)*.09;
      const tone=!outer?gum:upper?q<.22?lichen:q<.47?olive:hide:q>-.46?mud:belly;
      point(w*(upper?1:.937)*cos(t),y+(upper?5:-6)+(outer?(upper?top:bottom):5)*q,z,
        tone,outer?.91+shade+.12*q:.68,i*1.68,z/(upper?18:22),outer?.92:.06);
    }
    join(start,muzzle.length,28);
    for(const s of sides){
      const lip=muzzle.slice(3).map(([z,y,w])=>[s*w*(upper?.942:.87),y+(upper?6:-7),z,7,.91]);
      curve(0x704c3c,lip,7,.2);
      for(let i=0;i<15;i++){
        const z=(upper?958:988)+i*(upper?39:37)+4*sin(i*6.9+s);
        const [,y,w]=section(muzzle,z);
        const size=(upper?1:.74)*(i===4||i===10||i===13?37:10+13*sin(i*4.13)**2);
        const k=upper?1:-1,x=s*w*(upper?.969:.874);
        curve(ivory,[[x,y+k*12,z,8,.58],[x+s*3,y-k*5,z,7,1.11],
          [x+s*2,y-k*size,z-5,1,1]],6,0);
      }
      if(upper)for(let i=0;i<3;i++){
        const x=s*(14+i*27);
        curve(ivory,[[x,284,1522-i*3,8],[x,266,1523-i*3,6],[x,251-i*4,1518-i*4,1]],5,0);
      }
    }
  }
  bind(jaw);
  globe(0x955b52,0,276,1148,112,18,304,15);
  bind(head);
  globe(0x42211d,0,302,852,166,49,102,16);
  for(let z=957;z<1480;z+=42){
    const [,y,w]=section(muzzle,z);
    curve(0x874d45,[[-.76*w,y+2,z,5],[-.31*w,y,z+9,4],
      [.31*w,y,z+9,4],[.76*w,y+2,z,5]],6,0);
  }
  for(const s of sides){
    curve(olive,[[s*143,367,740,55],[s*163,376,821,58],[s*162,369,910,42],
      [s*132,341,1019,26],[s*115,342,1140,7]],11);
    // Recessed orbital mound, heavy brow and a narrow gold iris.
    globe(dark,s*132,418,922,49,43,57,12,.4);
    curve(hide,[[s*96,403,815,41],[s*117,451,869,48],
      [s*126,471,923,32],[s*119,455,960,24],[s*104,387,1028,18],
      [s*97,356,1114,6]],10);
    curve(olive,[[s*97,467,874,8],[s*114,488,918,13],[s*115,469,949,9],[s*108,441,978,3]],7);
    const eye=joint(head,s*158,431,953);eyes.push(eye);bind(eye);
    globe(amber,s*158,431,953,18,13,17,12);
    globe(coal,s*169,431,965,6,13,5);
    globe(0xffebbe,s*164,439,966,3,3,3,6);
    bind(head);
    curve(hide,[[s*169,433,922,14],[s*162,446,944,16],[s*148,449,961,14],
      [s*137,434,977,10],[s*128,420,985,6]],9);
    globe(olive,s*51,350,1442,31,18,52,11,.59);
    globe(dark,s*52,360,1460,16,9,26,9);
    globe(coal,s*54,363,1465,10,8,19,9);
    curve(olive,[[s*49,432,908,14],[s*58,386,1040,12],[s*62,355,1178,6],[s*52,336,1354,4]],8);
    for(let i=0;i<16;i++){
      const z=903+i*37,[,y,w]=section(muzzle,z);
      globe(dark,s*(w-2),y+10,z,5,5,7,5);
    }
  }

  for(const front of sides)for(const side of sides){
    const fore=front===1,z=fore?395:-438,x=side*(fore?388:406);
    const socket=fore?chest:torso;
    const hinge=joint(root,side*374,194,z-front*87);
    const ankle=joint(root,x,46,z),sole={x:x*.001,y:0,z:z*.001,ground:0};
    legs.push({hinge,ankle,side,front,sole});
    curve(hide,[
      [side*145,277,z,83,.72,88,[socket]],
      [side*219,258,z,fore?83:107,1.16,90,[socket,hinge,.2]],
      [side*301,227,z-front*40,fore?66:88,.95,79,[socket,hinge,.62]],
      [side*370,199,z-front*88,60,.95,65,[hinge]],
      [side*395,147,z-front*66,54,1.12,60,[hinge,ankle,.32]],
      [x,81,z-front*11,39,1,41,[hinge,ankle,.8]],
      [x,39,z+24,27,.82,35,[ankle]]
    ],12,.93);
    globe(olive,x,37,z+45,60,31,82,11,.9);
    for(let i=0;i<(fore?5:4);i++){
      const f=i-(fore?2:1.5),len=(fore?157:180)-f*f*12;
      const toe=x+side*(f*43+29);
      curve(hide,[[x+side*f*16,36,z+61,23],[x+side*(f*27+12),23,z+100,18],
        [toe,14,z+len,12]],7);
      if(i<3)curve(mud,[[toe,16,z+len-5,11],[toe+side*f*5,14,z+len+15,7],
        [toe+side*f*9,5,z+len+25,1]],6,0);
    }
  }

  const geometry=new T.BufferGeometry();
  geometry.setIndex(indices);
  for(const [name,values] of [['position',vertices],['color',colors],['hideUV',uv]])
    geometry.setAttribute(name,new T.Float32BufferAttribute(values,3));
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  geometry.computeVertexNormals();
  const mesh=new T.SkinnedMesh(geometry,alligatorHide),model=new T.Group();
  mesh.add(root);mesh.bind(new T.Skeleton(bones));
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.3,-.12),2.24);
  model.add(mesh);
  model.userData.eyeHeight=.43;
  model.userData.soles=legs.map(l=>l.sole);
  model.userData.dispose=()=>{mesh.skeleton.dispose();geometry.dispose();};
  function rest(){
    // Roll onto one flank with the jaw resting on the ground. The feet
    // and tail have independent roots so they can settle against the floor.
    torso.position.y=.188;
    torso.rotation.set(.01,-.04,-.226);
    chest.rotation.set(.016,.121,.032);
    neck.rotation.set(.028,.16,-.03);
    head.rotation.set(-.128,.26,-.059);
    jaw.rotation.x=.094;
    for(const eye of eyes)eye.scale.y=.03;
    tail[0].position.y=tail[0].userData.rest.y-.103;
    const pitch=[.118,.018,-.051,-.031,-.023,.021],bend=[.07,.195,.275,.31,.324,.269];
    for(const [i,j] of tail.entries())j.rotation.set(pitch[i],bend[i],0);
    for(const {hinge,ankle,front,side,sole} of legs){
      hinge.position.copy(hinge.userData.rest);
      hinge.position.y=.095-.02*side;
      hinge.position.x+=.058*side;
      hinge.position.z+=.024*side;
      ankle.position.copy(ankle.userData.rest);
      ankle.position.x+=side*(front===1?.126:.095);
      ankle.position.z+=front*(.066-.055*side);
      ankle.rotation.set(0,side*(front===1?.51:1.377),0);
      sole.x=ankle.position.x;sole.y=0;sole.z=ankle.position.z+.065;
    }
  }
  if(obj.remains){
    rest();
    model.userData.animate=()=>{};
    return model;
  }
  model.userData.animate=motion({obj,restPose:rest,seed,legs,eyes,torso,chest,neck,head,jaw,tail});
  model.userData.animate(0,false,false,0);
  return model;
}

function motion({obj,restPose,seed,legs,eyes,torso,chest,neck,head,jaw,tail}){
  let last,phase=seed%2*.5,weight=0,look=0,gape=0,resting=false;
  return (time,walking,speech,frame,framed,context)=>{
    const dt=clamp(time-(last??time),0,.12);last=time;
    if(isProne(context?.actor??obj)){
      if(!resting)restPose();
      resting=true;
      return;
    }
    if(resting){
      resting=false;
      weight=look=gape=0;
      chest.rotation.set(0,0,0);
      tail[0].position.copy(tail[0].userData.rest);
      for(const joint of tail)joint.rotation.x=0;
      for(const {ankle} of legs)ankle.rotation.y=0;
    }
    const move=context?.move,travel=move?.warp?0:move?.travel??(walking?dt*1.6:0);
    const stride=.87;
    phase=(phase+travel/stride)%1;
    weight=damp(weight,travel>0?1:0,walking?18:10,dt);
    const cycle=2*PI*phase,roll=sin(cycle)*weight,breath=sin(time*2.08+seed);
    const {wind=0,thrust=0,flinch=0}=context?.battle??{};
    const poised=(frame&15)===5||(frame&15)===8;
    const open=clamp(wind+thrust*(poised?.82:.035)+speech*.46,0,1);
    gape=damp(gape,open,open>gape?24:35,dt);
    const focus=(context?.distance??30)<5?clamp(context.watch??0,-.36,.36):0;
    look=damp(look,focus,4,dt);
    const rest=.034*(1-weight)*(1-max(wind,thrust,gape));
    torso.position.y=.266-rest+.006*breath+.013*weight-.009*thrust;
    torso.scale.y=1+.019*breath;
    torso.rotation.set(.019*breath-.056*wind+.03*thrust,.085*roll,.026*roll);
    chest.rotation.y=-.145*roll;
    neck.position.z=.344+.124*thrust-.074*wind-.047*flinch;
    neck.rotation.set(-.128*wind-.15*gape+.023*thrust+.073*flinch*(1-gape),
      .06*roll+.48*look+.042*sin(time*.86+seed),.04*flinch);
    head.rotation.set(-.18*gape-.022*breath+.017*weight*cos(cycle*2),
      .52*look+.025*sin(time*1.59),-.019*roll);
    jaw.rotation.x=.025+.012*breath+.485*gape;
    const blink=1-.93*(1-smoothstep(abs((time+seed*.31)%5.32-4.31),0,.12));
    for(const eye of eyes)eye.scale.y=blink;
    for(const [i,j] of tail.entries()){
      const turn=.105*sin(time*.73+seed-i*.52);
      j.rotation.y=turn*(1-.62*weight)+weight*.128*sin(cycle-i*.76);
    }
    // Stance moves the sole backwards by the distance the actor travelled.
    // Opposite diagonal pairs swing together, bending elbows back and knees
    // forward. The ankle is independent of torso breathing and roll.
    for(const {side,front,ankle,hinge,sole} of legs) {
      const t=(phase+(side*front===1?.5:0))%1;
      const step=clamp((t-.53)/.47,0,1),arc=sin(step*PI)**2*weight;
      const z=stride*(.265-t+step*step*(3-2*step))*weight;
      const y=.086*arc;
      ankle.position.copy(ankle.userData.rest);
      ankle.position.z+=z;ankle.position.y+=y;ankle.position.x+=side*.044*arc;
      ankle.rotation.x=-.14*arc;
      hinge.position.copy(hinge.userData.rest);
      hinge.position.x+=side*(.045*arc-.026*abs(z));
      hinge.position.z+=z*.59;hinge.position.y+=.47*y-.53*rest;
      sole.x=ankle.position.x;sole.y=y;sole.z=ankle.position.z+.065;
    }
  };
}
