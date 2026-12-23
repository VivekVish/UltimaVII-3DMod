import * as T from 'three';
import {mergeGeometries} from './lib/utils/BufferGeometryUtils.js';

// Trinsic, stable wall. Pose taken from the imported game, shape 414 frame 26.
// Dimensions are in world units. South is +Z. Head coordinates are local to
// the tilted skull, so the eyelids, ridges, ears and horns share its angle.
const V=(x,y,z)=>new T.Vector3(x,y,z);
const {sin,cos,PI,sqrt,max,min}=Math;
const skull=new T.Euler(.46,-.39,.24,'YXZ');
const face=(x,y,z)=>V(x,y,z).applyEuler(skull).add(V(-.329,1.813,-.345)).toArray();

// Sculpt an uninterrupted skin with soft unions. Only cells immediately
// around each muscle are sampled. Surface nets share vertices across cells.
function sculpt(){
  const h=.013,n=202,m=181,l=99,nm=n*m;
  const field=new Float32Array(nm*l).fill(1);
  const origin=[-1.31,-.06,-.769];
  function flesh([x,y,z],[a,b,c],r,s=r,blend=.031,depth=1){
    const dx=a-x,dy=b-y,dz=c-z;
    const len=dx*dx+dy*dy+dz*dz/(depth*depth)||1;
    const border=(max(r,s)+blend+.026)*max(depth,1);
    const low=[x,y,z].map((q,i)=>max(0,Math.floor((min(q,[a,b,c][i])-border-origin[i])/h)));
    const high=[x,y,z].map((q,i)=>min([n,m,l][i]-1,Math.ceil((max(q,[a,b,c][i])+border-origin[i])/h)));
    for(let k=low[2];k<=high[2];k++){
      const w=(k*h+origin[2]-z)/depth;
      for(let j=low[1];j<=high[1];j++){
        const v=j*h+origin[1]-y;
        for(let i=low[0],index=i+n*j+nm*k;i<=high[0];i++,index++){
          const u=i*h+origin[0]-x;
          const t=max(0,min(1,(u*dx+v*dy+w*dz/depth)/len));
          const X=u-t*dx,Y=v-t*dy,Z=w-t*dz/depth;
          const d=sqrt(X*X+Y*Y+Z*Z)-r-t*(s-r);
          const original=field[index], f=max(blend-Math.abs(original-d),0);
          field[index]=min(original,d)-f*f/(4*blend);
        }
      }
    }
  }
  function mesh(){
    const offset=[0,1,n,n+1,nm,nm+1,nm+n,nm+n+1],step=[1,n,nm];
    const cell=new Int32Array(field.length),p=[],indices=[];
    for(let z=1;z<l-1;z++)for(let y=1;y<m-1;y++)for(let x=1,i=1+n*y+nm*z;x<n-1;x++,i++){
      if(field[i]>.038 || field[i]<-.038)continue;
      let count=0,X=0,Y=0,Z=0;
      for(let a=0;a<7;a++)for(let b=1;b<8;b*=2){
        if(a&b)continue;
        const u=field[i+offset[a]],v=field[i+offset[a+b]];
        if((u<0)===(v<0))continue;
        const t=u/(u-v);
        X+=(a&1)+(b===1?t:0);
        Y+=((a>>1)&1)+(b===2?t:0);
        Z+=(a>>2)+(b===4?t:0);
        count++;
      }
      if(!count)continue;
      const a=cell[i]=p.length/3;
      p.push((x+X/count)*h+origin[0],(y+Y/count)*h+origin[1],(z+Z/count)*h+origin[2]);
      for(let d=0;d<3;d++){
        if((field[i]<0)===(field[i+step[d]]<0))continue;
        const u=step[(d+1)%3],v=step[(d+2)%3],b=cell[i-u],c=cell[i-u-v],e=cell[i-v];
        if(field[i]<0)indices.push(a,b,c,a,c,e);
        else indices.push(a,e,c,a,c,b);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  return {flesh,mesh};
}

function build(){
  const group=new T.Group();
  group.name='Inamo';
  const {flesh,mesh}=sculpt();
  const add=(g,material)=>{
    const o=new T.Mesh(g,material);
    o.castShadow=o.receiveShadow=true;
    group.add(o);
    return o;
  };
  const material=(color,roughness=.68,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const skin=material(0x852825), lip=material(0x59211c), shadow=material(0x210c09);
  const horn=material(0xd3b286), claw=material(0x4c3026), cord=material(0x9b6736);
  const oak=material(0x855134), bronze=material(0xac7439,.39,.63), iron=material(0x888078,.43,.52);
  const leather=material(0x44241d), cloth=material(0x302023), wound=material(0x580409,.44);
  // Tapered sweeps with a transported cross-section keep fine details
  // continuous even where the path turns sharply.
  function sweep(mat,knots,depth=1,ridge=0){
    const points=knots.map(([x,y,z])=>V(x,y,z));
    const path=new T.CatmullRomCurve3(points);
    const count=(knots.length-1)*5,segments=14;
    const p=[],idx=[],axis=V(0,0,1);
    if(Math.abs(path.getTangent(0).z)>.95)axis.set(1,0,0);
    for(let i=0;i<=count;i++){
      const t=i/count,q=path.getPoint(t),tangent=path.getTangent(t);
      const side=V().crossVectors(tangent,axis).normalize();
      axis.crossVectors(side,tangent).normalize();
      const k=min(knots.length-2,Math.floor(i/5));
      const r=T.MathUtils.lerp(knots[k][3],knots[k+1][3],i/5-k)*(1+ridge*sin(i*2.8));
      for(let j=0;j<segments;j++){
        const a=j*2*PI/segments;
        const pos=q.clone().addScaledVector(side,r*cos(a)).addScaledVector(axis,depth*r*sin(a));
        p.push(...pos.toArray());
        if(i){
          const b=(i-1)*segments+j,c=(i-1)*segments+(j+1)%segments;
          idx.push(b,b+segments,c,c,b+segments,c+segments);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g,mat);
  }
  const detail=(mat,knots,depth=1,ridge=0)=>sweep(mat,knots.map(([x,y,z,r])=>[...face(x,y,z),r]),depth,ridge);
  // Weight is on the haunch. Chest twists away from the displaced pelvis.
  flesh([.187,.836,-.226],[.246,.87,-.236],.216,.208,.055,.84);
  flesh([.164,.952,-.245],[.015,1.19,-.347],.17,.223,.052,.82);
  flesh([-.034,1.276,-.391],[-.137,1.466,-.437],.228,.258,.061,.77);
  flesh([-.35,1.533,-.46],[.107,1.442,-.454],.154,.176,.067);
  flesh([-.191,1.496,-.448],[-.297,1.783,-.394],.142,.101,.042);
  flesh(face(0,.047,-.008),face(0,-.029,.017),.157,.144,.031,.97);
  flesh(face(0,-.109,.063),face(0,-.164,.093),.098,.069,.02);
  flesh(face(0,.038,.128),face(0,-.059,.193),.027,.034,.013);
  for(const k of [-1,1]){
    const side=k>0;
    flesh(face(.101*k,.061,.084),face(.028*k,.018,.145),.041,.036,.014);
    flesh(face(.114*k,-.019,.093),face(.065*k,-.07,.114),.044,.034,.014);
    flesh(face(.014*k,-.073,.146),face(.06*k,-.088,.124),.041,.027,.015);
    flesh(face(.135*k,.03,-.005),face(.243*k,.097,-.065),.045,.008,.013,.52);
    detail(lip,[[.148*k,.018,.021,.012],[.196*k,.071,-.018,.009],[.225*k,.088,-.043,.001]]);
    detail(horn,[[.098*k,.113,-.012,.056],[.164*k,.165,-.018,.06],[.196*k,.238,-.056,.041],
      [.194*k,.305,-.104,.023],[.171*k,.358,-.134,.001]],1,.083);
    detail(claw,[[.078*k,.083,.003,.07],[.102*k,.115,-.012,.078],[.144*k,.146,-.014,.074],[.154*k,.156,-.016,.055]],1,.04);
    detail(shadow,[[.019*k,-.005,.156,.002],[.056*k,-.009,.156,.007],[.095*k,.012,.128,.002]]);
    detail(lip,[[.024*k,.002,.155,.004],[.055*k,.002,.157,.009],[.095*k,.018,.131,.002]]);
    detail(shadow,[[.012*k,-.071,.22,.003],[.025*k,-.063,.218,.008],[.037*k,-.06,.203,.001]]);
    detail(horn,[[.054*k,-.122,.161,.013],[.06*k,-.097,.173,.008],[.057*k,-.073,.177,.001]]);
    flesh(face(.094*k,.086,.12),face(.027*k,.031,.149),.022,.014,.011);
    flesh(face(.085*k,.12,.084),face(.034*k,.081,.14),.025,.016,.012);
    detail(lip,[[.082*k,-.019,.14,.001],[.072*k,-.041,.146,.004],[.046*k,-.052,.164,.001]]);
    // Pectorals, ribs and obliques blend directly into the torso.
    flesh([-.099+k*.093,1.41-k*.029,-.244],[-.107+k*.18,1.452-k*.03,-.285],.095,.089,.042,.8);
    flesh([-.155,1.558,-.274],[-.153+k*.232,1.53-k*.026,-.335],.033,.043,.02);
    flesh([-.19+k*.076,1.62,-.326],[-.246+k*.082,1.754,-.327],.04,.029,.011);
    for(let j=0;j<3;j++){
      const x=.003+j*.046+.065*k,y=1.253-.095*j-k*.02,z=-.203+j*.05;
      flesh([x,y,z-.01],[x+.025,y-.018,z-.01],.068,.063,.046,.67);
      flesh([x+.072*k,y+.07,z-.081],[x+.059*k,y+.015,z-.062],.048,.034,.034,.87);
    }
    const shoulder=side?[.204,1.464,-.445]:[-.451,1.518,-.478];
    const elbow=side?[.594,1.381,-.537]:[-.757,1.461,-.565];
    const wrist=side?[.927,1.642,-.563]:[-1.008,1.678,-.555];
    const palm=side?[1.023,1.693,-.535]:[-1.092,1.727,-.513];
    flesh(shoulder,elbow,.112,.067,.031);
    flesh(shoulder,[shoulder[0]+k*.095,shoulder[1],shoulder[2]+.011],.136,.117,.043);
    flesh([shoulder[0]+k*.117,shoulder[1]-.027,shoulder[2]+.059],
      [elbow[0]-k*.073,elbow[1]-.009,elbow[2]+.065],.078,.045,.014);
    flesh([shoulder[0]+k*.129,shoulder[1]+.045,shoulder[2]+.068],
      [elbow[0]-k*.068,elbow[1]+.036,elbow[2]+.051],.053,.037,.012);
    flesh(elbow,wrist,.09,.047,.032);
    flesh([elbow[0]+.087*k,elbow[1]+.034,elbow[2]+.042],wrist,.079,.044,.022);
    flesh([elbow[0]+.081*k,elbow[1]+.11,elbow[2]+.011],wrist,.059,.033,.015);
    flesh(wrist,palm,.047,.073,.017,.64);
    for(let j=0;j<5;j++){
      const [x,y,z]=palm,thumb=j===0;
      const a=thumb?-.065:(j-2.4)*.037;
      const base=[x+k*a,y+.024,z+.003];
      const tip=[x+k*(a*1.23+.053),y+(thumb?.064:.12)-.012*Math.abs(j-2),z+.042];
      const end=[tip[0]+.022*k,tip[1]-.033,tip[2]+.041];
      flesh(base,tip,.024,.017,.009);
      flesh(tip,end,.017,.013,.009);
      sweep(claw,[[...end,.014],[end[0]+k*.01,end[1]-.022,end[2]+.016,.009],
        [end[0],end[1]-.051,end[2]+.015,.001]]);
    }
    const hip=side?[.344,.836,-.217]:[.137,.804,-.202];
    const knee=side?[.595,.525,.053]:[.134,.564,.124];
    const ankle=side?[.811,.131,.175]:[.184,.131,.214];
    flesh(hip,knee,.151,.092,.05);
    flesh([hip[0]+k*.028,hip[1]-.05,hip[2]+.07],knee,.117,.083,.03);
    flesh(knee,ankle,.09,.056,.028);
    flesh(knee,[knee[0],knee[1]-.036,knee[2]+.055],.087,.068,.022);
    flesh([knee[0]+k*.042,knee[1]-.137,knee[2]-.002],ankle,.099,.058,.028);
    const foot=[ankle[0]+k*.082,.075,ankle[2]+.093];
    flesh(ankle,foot,.073,.076,.013);
    for(let j=-1;j<=1;j++){
      const toe=[foot[0]+j*.05+k*.032,.047,foot[2]+.067-Math.abs(j)*.016];
      flesh(foot,toe,.044,.03,.012);
      sweep(claw,[[...toe,.026],[toe[0]+k*.024,.046,toe[2]+.033,.017],[toe[0]+k*.034,.022,toe[2]+.072,.001]]);
    }
  }
  detail(shadow,[[-.077,-.129,.135,.001],[-.047,-.119,.162,.006],[0,-.111,.174,.008],[.055,-.117,.162,.006],[.077,-.124,.137,.001]]);
  const g=mesh(),p=g.attributes.position,c=[],normal=g.attributes.normal;
  // Estimate signed curvature from the mesh Laplacian, then diffuse it
  // locally for a soft occlusion term under the ribs, jaw and eyelids.
  const degree=new Uint16Array(p.count),indices=g.index.array;
  let occlusion=new Float32Array(p.count),buffer=new Float32Array(p.count);
  for(let j=0;j<indices.length;j++){
    const a=indices[j],b=indices[j%3===2?j-2:j+1];
    degree[a]++;
    occlusion[a]+=(p.getX(b)-p.getX(a))*normal.getX(a)+
      (p.getY(b)-p.getY(a))*normal.getY(a)+(p.getZ(b)-p.getZ(a))*normal.getZ(a);
  }
  for(let i=0;i<p.count;i++)occlusion[i]=max(0,min(1,occlusion[i]*1700/(degree[i]||1)));
  for(let pass=0;pass<6;pass++){
    buffer.fill(0);
    for(let j=0;j<indices.length;j++){
      const a=indices[j],b=indices[j%3===2?j-2:j+1];
      buffer[a]+=occlusion[b]/degree[a];
    }
    [occlusion,buffer]=[buffer,occlusion];
  }
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const dist=Math.hypot(x-.057,y-1.038,(z+.086)*.6);
    const stain=T.MathUtils.smoothstep(dist+.009*sin(130*x+25*y),.054,.174);
    const ao=.43+.57*T.MathUtils.smoothstep(z,-.67,-.235);
    const patches=.11*sin(35*x+27*y)*cos(24*z-39*y)+.068*cos(61*x+47*y+71*z);
    const crease=1-.65*T.MathUtils.smoothstep(occlusion[i],.06,.6);
    const tone=crease*ao*(.92+patches+.07*sin(113*y+87*z)*cos(142*x));
    c.push(tone*(.5+.5*stain),tone*(.04+.96*stain),tone*(.18+.82*stain));
  }
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  skin.vertexColors=true;
  skin.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 hidePosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nhidePosition=position;');
    shader.fragmentShader='varying vec3 hidePosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 q=hidePosition*vec3(160.,290.,123.);
      float pore=sin(q.x+sin(q.y))*sin(q.y+q.z)*sin(q.z+q.x);
      float mottling=sin(q.z*.4+q.y*.29)*cos(q.x*.52+sin(q.y*.42));
      vec2 hideUV=(hidePosition.xy+hidePosition.z*vec2(.27,.32))*vec2(34.,45.);
      hideUV.x+=.5*mod(floor(hideUV.y),2.);
      vec2 cell=fract(hideUV)-.5;
      float rim=smoothstep(.28,.50,length(cell));
      float weight=smoothstep(.25,.39,abs(hidePosition.x+.125))*
        smoothstep(1.16,1.45,hidePosition.y)*(1.-smoothstep(1.53,1.71,hidePosition.y));
      diffuseColor.rgb*=1.+.19*pore+.11*mottling+weight*(.06-.2*rim);`);
  };
  add(g,skin);
  // Overlapping leather panels and a braided belt cover the hips.
  function oval(mat,x,y,z,w,d,h){
    const o=add(new T.SphereGeometry(1,24,16),mat);
    o.position.set(x,y,z);o.scale.set(w,h,d);
    return o;
  }
  oval(cloth,.229,.823,-.19,.293,.224,.186).rotation.z=.18;
  // The belt rises over the far hip. Vary the apron hem, weave and depth
  // along its folds, with a stitched border following the same curve.
  function fold(u,t){
    const edge=.021*sin(u*9+t*.91)+.013*cos(17*u);
    return [.218+u*(.186-.049*t)-.031*t,
      .905+u*.031-(.334+.063*cos(u*PI)+edge)*t,
      .028+.143*sin(t*PI*.57)-u*u*(.048-.028*t)+edge*(.3+.39*t)];
  }
  function panel(){
    const pleats=56,rows=18,p=[],idx=[],rgb=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=pleats;i++){
      const u=i*2/pleats-1,t=j/rows;
      p.push(...fold(u,t));
      const color=(.63+.22*sin(8*u+t)+.08*sin(47*u))*(1-.34*t);
      rgb.push(color,color,color);
      const a=j*(pleats+1)+i;
      if(i&&j)idx.push(a-pleats-2,a-1,a,a-pleats-2,a,a-pleats-1);
    }
    const g=new T.BufferGeometry(),mat=material(0x784332);
    mat.vertexColors=true;mat.side=T.DoubleSide;
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g,mat);
  }
  panel();
  for(const u of [-.96,.96])sweep(cord,Array.from({length:14},(_,i)=>[...fold(u,i/13),.005]));
  sweep(cord,Array.from({length:27},(_,i)=>[...fold(i/13-1,.972),.005]));
  for(let i=0;i<8;i++){
    const x=.187+(i-3.5)*.031;
    const pt=fold((i-3.5)*.22,.975);
    sweep(leather,[[...pt,.009],[x,pt[1]-.033,pt[2]-.004,.01],[x+.001,pt[1]-.065-.014*sin(i),pt[2]-.004,.004]],.42);
  }
  oval(leather,.21,.911,-.204,.275,.256,.068).rotation.z=.17;
  for(let i=-4;i<=4;i++){
    const x=.21+i*.053,y=.921+i*.009,z=-.204+.257*sqrt(1-(i*.191)**2);
    oval(bronze,x,y,z,.014,.011,.015);
  }
  sweep(bronze,[[.16,.863,.061,.008],[.157,.949,.051,.008],[.254,.965,.05,.008],[.258,.878,.061,.008],[.16,.863,.061,.008]]);
  // The diagonal silhouette and bloodied iron at the waist are visible
  // through the stable doorway in the original frame.
  oval(wound,.066,1.049,-.092,.112,.033,.052).rotation.z=.21;
  for(let i=-2;i<=2;i++){
    const x=.066+i*.034,offset=.046*sin(i*5.1+11);
    const z=-.204+.254*sqrt(1-((x-.21)/.275)**2);
    sweep(wound,[[x,1.049,-.068,.011],[x-.012,1.003,-.061,.009],[x-.007,.947,z-.015,.008],
      [x,.913+offset*.39,z,.006],[x-.004,.867+offset*.27,z+.005,.001]]);
  }
  sweep(oak,[[.012,.016,.784,.03],[.016,.318,.562,.026],[.045,.793,.211,.024]],1,.025);
  sweep(iron,[[.041,.73,.256,.031],[.046,.81,.196,.036],[.054,.883,.132,.026]]);
  sweep(iron,[[-.053,.895,.126,.016],[-.034,.876,.142,.019],[.058,.874,.14,.026],[.143,.882,.136,.019],[.158,.906,.12,.016]]);
  for(const x of [-.053,.056,.158]){
    sweep(iron,[[x,.888,.13,.017],[x,.966,.052,.014],[x,1.041,-.093,.011]]);
    sweep(wound,[[x,.994,.002,.014],[x,1.041,-.093,.012]]);
  }
  // Batch each finish independently, including those shared by dozens of
  // small details. The cached template retains no per-part transforms.
  const batches=new Map();
  for(const item of group.children){
    item.updateMatrix();
    item.geometry.applyMatrix4(item.matrix);
    item.geometry.deleteAttribute('uv');
    if(!batches.has(item.material))batches.set(item.material,[]);
    batches.get(item.material).push(item.geometry);
  }
  group.clear();
  for(const [mat,list] of batches){
    const geom=list.length===1?list[0]:mergeGeometries(list);
    if([claw,horn,leather,iron,wound].includes(mat)){
      const p=geom.attributes.position,rgb=[];
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const grain=sin(137*x+56*z+296*y)+.77*sin(191*z+77*y-91*x);
        const ivory=mat===horn?.36+.58*T.MathUtils.smoothstep(y,1.97,2.22):1;
        const level=(.83+.15*grain)*ivory;
        rgb.push(level,level,level);
      }
      geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      mat.vertexColors=true;
    }
    // Sample one continuous stain across the skin, belt, clasp and folds.
    // Narrow secondary streaks follow the near thigh down past the knee.
    if(![wound,oak,iron,claw,horn].includes(mat)){
      const pos=geom.attributes.position;
      if(!geom.attributes.color)geom.setAttribute('color',
        new T.Float32BufferAttribute(new Float32Array(pos.count*3).fill(1),3));
      const color=geom.attributes.color;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        if(y>1.13||z<-.146||x<-.128||x>.371)continue;
        const u=x-.097-.014*sin(y*24)-.009*sin(y*61+x*22);
        const blot=.015*sin(98*x+42*y)+.021*sin(131*y+15*x)*cos(102*x);
        const mask=T.MathUtils.smoothstep(z,-.136,-.042)*T.MathUtils.smoothstep(y,.21,.69)*
          (1-T.MathUtils.smoothstep(y,1.045,1.13));
        const broad=1-T.MathUtils.smoothstep(Math.abs(u)+blot,.066*y,.172*y);
        const streak=1-T.MathUtils.smoothstep(Math.abs(u+.012)+blot*.3,.011,.031);
        const amount=mask*Math.min(1,broad*(.82+.17*cos(147*u))+.45*streak);
        const red=mat===skin?.235:.44;
        color.setXYZ(i,color.getX(i)*(1-amount*(1-red)),color.getY(i)*(1-.964*amount),color.getZ(i)*(1-.9*amount));
      }
      mat.vertexColors=true;
    }
    add(geom,mat);
  }
  oak.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 grainPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngrainPosition=position;');
    shader.fragmentShader='varying vec3 grainPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 wood=grainPosition;
      float line=wood.x*520.+(wood.z+.746*wood.y)*790.+sin(wood.y*27.);
      float patina=sin(line)*.14+sin(line*1.93+37.*wood.y)*.1+sin(line*3.73+wood.y*73.)*.09;
      diffuseColor.rgb*=.97+patina;`);
  };
  return group;
}

let template;
export function createInamo(){
  template??=build();
  const group=template.clone();
  group.traverse(o=>{if(o.geometry)o.geometry=o.geometry.clone();});
  return group;
}
