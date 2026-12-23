import * as T from 'three';

// Black Gate shape 494. Amber plates, deep blue compound eyes, two
// pairs of wings. Keep the full stroke inside the three-tile footprint.
const {sin,cos,PI,abs}=Math;
const {clamp,damp}=T.MathUtils;
const amber=0xcd7d1c,ochre=0x985019,gold=0xf5b843,smoke=0x43281f;
const shell=0x291b19,black=0x181314,velvet=0x6b3919,ivory=0xf4dda5;
const cuticle=new T.MeshStandardMaterial({vertexColors:true,roughness:.61});
// Sample on the bind pose so the grain and facets move with the head.
cuticle.onBeforeCompile=s=>{
  const varying='varying vec3 shellPoint;\n';
  s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nshellPoint=position;');
  s.fragmentShader=varying+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=shellPoint;
    float blur=length(fwidth(p));
    float eye=smoothstep(.065,.21,vColor.b-vColor.r);
    float coat=smoothstep(.062,.32,vColor.r);
    vec3 seed=fract(floor(p*vec3(331.,312.,148.))*vec3(.1031,.11369,.13787));
    seed+=dot(seed,seed.yzx+19.19);
    float hair=(fract((seed.x+seed.y)*seed.z)-.5)*(1.-smoothstep(.002,.008,blur));
    float goldDust=sin(p.y*147.+p.x*138.+2.5*sin(p.z*42.));
    float mane=1.-smoothstep(.25,.38,abs(p.z));
    float strand=sin(p.y*513.+p.x*483.+5.*sin(p.z*33.+6.*p.y));
    diffuseColor.rgb*=1.+(.29+.53*coat)*hair+(.107*goldDust+.155*strand*mane)
      *(1.-smoothstep(.004,.014,blur));
    // Hexagonal ommatidia on the blue domes. Use an angled projection
    // to keep the facets visible from both the front and the side.
    vec2 uv=vec2(abs(p.x)-p.z*.78,p.y)*64.;
    vec2 cell=vec2(1.,1.73205);
    vec2 a=mod(uv,cell)-cell*.5,b=mod(uv+cell*.5,cell)-cell*.5;
    vec2 local=abs(dot(a,a)<dot(b,b)?a:b);
    float edge=smoothstep(.35,.5,max(local.x,dot(local,vec2(.5,.866))));
    float detail=eye*(1.-smoothstep(.002,.011,blur));
    diffuseColor.rgb*=1.-.58*detail*edge;
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(.37+(.22+.24*mane)*coat,.13+.23*edge*detail,eye);
  `).replace('#include <opaque_fragment>',`
    outgoingLight+=eye*vec3(.002,.013,.052);
    #include <opaque_fragment>
  `);
};

// A curved, tapered forewing and a smaller hindwing. The opaque spars
// double as a lightweight wing silhouette in the baked body geometry.
const membrane=new T.MeshStandardMaterial({side:T.DoubleSide,transparent:true,
  opacity:.37,depthWrite:false,vertexColors:true,roughness:.26,metalness:.16});
membrane.forceSinglePass=true;
function wing(u,v,hind){
  const spread=Math.sqrt(Math.max(0,u*(1-u)))*(1.31+u);
  const bulge=spread*(hind?113:173);
  return [u*(hind?774:1116),18*sin(u*PI)+17*v*v*spread-(hind?22:0),
    (hind?-44-u*414:29-u*158)-bulge*(.32+v)];
}

function panels(){
  const positions=[],tints=[],indices=[];
  const hue=new T.Color(),m=28,n=6;
  for(const hind of [false,true]){
    const start=positions.length/3;
    for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
      const u=i/m,v=2*j/n-1;
      const [x,y,z]=wing(u,v,hind);
      positions.push(x*.001,y*.001,z*.001);
      hue.setHSL(.47+.14*sin(u*6+v*1.2),.43,.71+.093*cos(u*17+v*3.7));
      tints.push(hue.r,hue.g,hue.b);
      if(i<m&&j<n){
        const k=start+i*(n+1)+j;
        indices.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

function bindPose({bone,bind,path,oval,profile,finish}){
  const thorax=bone(null,0,0,0),wings=[],legs=[],jaws=[],feelers=[];
  oval(ochre,0,0,0,268,249,314,22);
  oval(ochre,0,114,33,216,142,254,20);
  oval(smoke,0,-117,9,216,131,223,18);
  // A broken pelt around the collar and the shoulder girdle. The
  // silhouettes of these tufts survive dim lighting below the canopies.
  for(let row=0;row<6;row++)for(let i=0;i<43;i++){
    const l=sin(i*11.73+row*13.2);
    const a=(i*2+.49*row+.51*l)*PI/43,x=sin(a),y=cos(a);
    if(y<-.63&&row%2)continue;
    const z=221-77*row+19*l,r=Math.sqrt(1-(z/321)**2);
    const h=1+.21*sin(11*i+row*5.7),d=r*238;
    const pigment=y<-.64?velvet:row===2||row===5||i%4===1?ochre:i%3?amber:gold;
    path(pigment,[[x*d*.96,y*d*.88,z+18,15,.48],[x*(d+20),y*(d+16),z,24],
      [x*(d+39*h),y*(d+36*h),z-37,15],[x*(d+56*h)-16*y*l,y*(d+51*h)+16*x*l,z-96*h,1]],5,.47);
  }
  const tail=bone(thorax,0,-16,-248);
  // Each ring swells from under the preceding chitin plate. The paired
  // dark rims stop at the paler, flexible lower edge.
  const shellRadii=[143,226,269,279,248,186,97];
  for(let i=0;i<6;i++){
    const r=shellRadii[i],d=shellRadii[i+1],z=-211-i*104;
    const a=-28-i*6,b=a-5;
    path(shell,[[0,a,z+7,r*.98,.58],[0,a,z-29,.72*r+.34*d],[0,b,z-67,d],
      [0,b,z-92,d*1.012],[0,b,z-112,d*.97,.76]],28,.86);
    path(i===5?ochre:amber,[[0,a,z-11,r*.92+.12*d],[0,a,z-26,.81*r+.29*d],
      [0,b,z-46,.29*r+.794*d],[0,b,z-68,d*1.015,.92]],28,.86);
    for(const k of [-1,1]){
      oval(smoke,k*d*.997,b-25,z-76,9,16,14,8);
      for(let j=0;j<6;j++){
        const angle=.62+j*.33,x=k*d*sin(angle),y=b+.86*d*cos(angle);
        path(j%2?ochre:gold,[[x*.98,y,z-62,4],[x*1.02,y+4,z-76,3],[x*1.04,y,z-89,1]],4);
      }
    }
  }
  path(black,[[0,-69,-811,94],[0,-91,-905,47],[0,-137,-1018,2]],14);
  path(ivory,[[0,-96,-919,26],[0,-144,-1032,1]],10);
  const head=bone(thorax,0,9,281);
  profile(smoke,[[-199,46,59,457],[-154,142,131,435],[-65,204,171,422],
    [42,220,182,407],[149,167,132,397],[205,93,84,383],[214,14,17,388]],22);
  profile(ochre,[[-179,54,53,514],[-112,132,89,514],[-31,108,47,561],
    [51,71,41,563],[145,57,36,508],[197,48,25,421]],18);
  for(let i=-1;i<2;i++)oval(black,i*46,184-10*abs(i),460+24*abs(i),19,20,21,10);
  for(const k of [-1,1]){
    bind(head);
    // Blue compound eyes reach around the sides of the head.
    const dome=[];
    for(let i=0;i<=14;i++){
      const a=PI*(i+.04)/14.08;
      dome.push([16-166*cos(a),101*sin(a),120*sin(a),481-19*cos(a),
        k*(171-16*cos(a)),.83-.41*cos(a)]);
    }
    profile(black,dome.map(([y,w,d,z,x])=>[y*1.059,w,d*.983,z-23,x-k*10]),24);
    profile(0x254baa,dome,24);
    oval(0xb8d4ee,k*219,107,578,8,11,5,9);
    path(gold,[[k*43,145,520,9],[k*66,58,582,11],[k*79,-15,592,12],[k*112,-93,569,4]],8);
    const jaw=bone(head,k*92,-132,515);
    path(shell,[[k*125,-108,516,53],[k*113,-169,594,43],[k*74,-196,642,31],
      [k*22,-182,671,19],[-k*14,-152,676,2]],12,.75);
    path(velvet,[[k*108,-173,614,18],[k*47,-140,641,3]],8);
    jaws.push({k,jaw});
    const feeler=bone(head,k*62,90,546);
    oval(smoke,k*62,82,550,27,30,38,9);
    path(shell,[[k*62,90,560,17],[k*113,204,674,13],[k*148,244,707,16],
      [k*213,250,784,9],[k*283,230,868,9],[k*318,190,908,5]],9);
    oval(gold,k*318,190,908,16,20,25,8);
    feelers.push({k,feeler});
    const pivot=bone(thorax,k*149,147,59);
    wings.push({k,pivot});
    oval(shell,k*164,155,65,66,58,79,11);
    for(const hind of [false,true]){
      const vein=(a,b,c,d,r,n=11)=>{
        const line=[];
        for(let i=0;i<=n;i++){
          const t=i/n,[x,y,z]=wing(a+(c-a)*t,b+(d-b)*t,hind);
          line.push([k*(149+x),147+y,59+z,r*(1-.55*t)]);
        }
        path(r>8?0x87715a:0xb5a78d,line,5);
      };
      vein(0,-1,1,-1,11,27);vein(0,1,1,1,7,27);
      vein(.01,.14,.77,-.37,6);vein(.17,-.93,.26,-.05,5,4);
      vein(.27,-.04,.49,1,5,7);vein(.59,-.23,.72,.64,4,6);
      vein(.71,.64,.94,.99,4,5);vein(.71,.64,.78,-.37,4,5);
      vein(.77,-.37,.96,-.98,5,5);
    }
    for(let i=0;i<3;i++){
      const z=195-i*187,x=k*(296+22*i);
      const kneeX=k*(386+44*i),kneeZ=z+(1-i)*143;
      const upper=bone(thorax,k*123,-94,z);
      path(shell,[[k*94,-79,z,51],[k*207,-203,z,43],[x,-173,z,52],
        [kneeX,-129,kneeZ,29]],10);
      const lower=bone(upper,kneeX,-129,kneeZ);
      const ankle=kneeZ+(1-i)*109;
      oval(black,kneeX,-129,kneeZ,39,40,36,9);
      path(smoke,[[kneeX,-129,kneeZ,27],[kneeX+k*53,-218,kneeZ,33],
        [kneeX+k*71,-316,ankle,39],[kneeX+k*64,-389,ankle,22]],10,.72);
      if(i===2)oval(ochre,kneeX+k*88,-285,ankle+24,32,55,41,12);
      for(let j=0;j<5;j++){
        const y=-265-j*22;
        path(amber,[[kneeX+k*88,y,ankle,5],[kneeX+k*(114-j),y-25,ankle-8,1]],4);
      }
      path(black,[[kneeX+k*64,-370,ankle,21],[kneeX+k*50,-445,ankle+6,19],
        [kneeX+k*66,-495,ankle+25,13],[kneeX+k*91,-512,ankle+60,7],
        [kneeX+k*114,-495,ankle+76,1]],8);
      legs.push({k,i,upper,lower});
    }
  }
  return {skin:finish({padding:1.2}),wings,legs,jaws,feelers,thorax,head,tail,panels:panels()};
}

let template,users=0;
export function createBee(rig,obj){
  const base=template??=bindPose(rig);
  // One opaque skin plus two translucent wing pairs. The shared model
  // retains independent bones for each member of the swarm.
  const bones=base.skin.skeleton.bones.map(b=>b.clone(false));
  const copy=b=>bones[b.userData.index];
  for(const b of base.skin.skeleton.bones)if(b.parent.isBone)copy(b.parent).add(copy(b));
  const skin=new T.SkinnedMesh(base.skin.geometry,cuticle),group=new T.Group();
  skin.add(bones[0]);
  skin.bind(new T.Skeleton(bones));
  skin.castShadow=skin.receiveShadow=true;
  skin.boundingSphere=new T.Sphere(new T.Vector3(0,.9,0),1.86);
  group.add(skin);
  const thorax=copy(base.thorax),tail=copy(base.tail),head=copy(base.head);
  for(const {k,pivot} of base.wings){
    const panel=new T.Mesh(base.panels,membrane);
    panel.scale.x=k;
    copy(pivot).add(panel);
  }
  const seed=(obj.id||1)*1.71;
  let last,pace=0,down=obj.hp<=0?1:0,turn=0,smoked=0;
  group.userData.animate=(time,walking,speech,frame,framed,context)=>{
    const dt=last==null?0:clamp(time-last,0,.12);
    last=time;
    const {wind=0,thrust=0,flinch=0}=context?.battle||{};
    const dead=(context?.actor?.hp??obj.hp)<=0;
    down=damp(down,dead?1:0,11,dt);
    pace=damp(pace,walking&&!dead?1:0,12,dt);
    turn=damp(turn,clamp(context?.watch||0,-.55,.55),9,dt);
    const alive=1-down,t=time+seed;
    const brace=alive*wind,lunge=alive*thrust,hit=alive*flinch;
    // Shield the eyes and slip low as smoke reaches this bee. A live
    // attack takes priority so its wind-up and reach still read clearly.
    smoked=damp(smoked,group.parent?.userData.smoke?.at(group.position)||0,7,dt);
    const duck=smoked*alive*(1-Math.max(brace,lunge,hit));
    const bob=(.049*sin(t*3.74)+.021*sin(t*6.3))*alive*(1-duck);
    thorax.position.set(.04*sin(t*3)*alive+.072*hit,
      .884+bob+.113*brace-.064*lunge-.57*down*down-.215*duck,
      .032*cos(t*3.6)*alive-.162*brace+.276*lunge-.134*hit);
    thorax.rotation.set(.089*pace-.218*brace+.174*lunge+.043*sin(t*4)*alive,
      .073*sin(t*2.23)*alive+.13*hit,.046*cos(t*3.17)*alive+.28*hit+PI*down);
    head.rotation.set(.053*sin(4*t)*alive+.164*brace-.13*lunge+.45*duck,turn*.48*alive,.085*sin(t*2.65)*alive);
    tail.rotation.set((-.138+.081*sin(t*3.8))*alive+.194*pace-.33*brace+.37*lunge,
      -.161*sin(t*2.04)*alive,.115*hit);
    for(const {k,jaw} of base.jaws)copy(jaw).rotation.y=k*(.05*sin(t*11)*alive+.408*brace-.249*lunge);
    for(const {k,feeler} of base.feelers)
      copy(feeler).rotation.set(.109*sin(t*7+k)*alive+.34*brace,k*.14*cos(t*4.3+k)*alive,0);
    // The return stroke swings aft and twists relative to the downstroke.
    // A second slow rhythm offsets adjacent bees and breaks frame lock.
    const cycle=t*56+.79*sin(t*4.36)+.37*sin(t*7.6);
    // Tuck both wings along the abdomen before rolling onto the back.
    // Otherwise the lower tip passes through the floor on the way down.
    const flight=alive**5*(1-.55*duck);
    for(const {k,pivot} of base.wings){
      copy(pivot).rotation.set((.28*cos(cycle)+.064)*flight,
        k*((.14-.135*cos(cycle))*flight+(1.239-.29*down)*(1-flight)),
        k*((.12+.48*sin(cycle)+.105*brace)*flight-.12*(1-flight)),'YZX');
    }
    for(const {k,i,upper,lower} of base.legs){
      const twitch=.061*sin(7.2*t+k+i*2.38)*alive;
      const reach=i===0?1:.12;
      copy(upper).rotation.set(twitch+.34*pace+.28*brace*reach-.58*lunge*reach-.96*duck*reach,
        k*.18*down,k*(-.068+twitch+.17*brace-.715*down));
      copy(lower).rotation.set(.14+twitch+.28*pace-.18*lunge*reach,0,
        k*(-.068+twitch-.191*brace-.73*down));
    }
    group.userData.eyeHeight=thorax.position.y+.02;
  };
  users++;
  let disposed=false;
  group.userData.dispose=()=>{
    if(disposed)return;
    disposed=true;
    skin.skeleton.dispose();
    if(--users===0){
      skin.geometry.dispose();base.panels.dispose();template=null;
    }
  };
  group.userData.animate(0,false);
  return group;
}
