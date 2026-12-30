import * as T from 'three';

const {sin,cos,abs,exp,PI}=Math;
const {damp,clamp}=T.MathUtils;
const turn=PI*2;

// The upper folds cling to the shoulders while the torn hems ripple
// and trail behind the moving spirit.
const vertexShader=`
  uniform float time,pace,wind,thrust,flinch;
  attribute vec4 weave;
  varying vec4 thread;
  varying vec3 local,n,eye;
  varying float aperture;
  #include <fog_pars_vertex>
  void main(){
    vec3 p=position,N=normal;
    thread=weave;
    local=p;
    float wave=5.*p.y+time*2.2+p.z*3.;
    float curl=p.x*16.+p.z*8.+time*3.1;
    p+=weave.z*vec3(.083*sin(wave)+.016*sin(curl),
      .033*sin(wave+curl*.5),.047*cos(wave)+.034*cos(curl)-.31*pace);
    if(weave.w<0.){
      // Spread the fingers during the windup. The wrist leads the cast,
      // then the talons hook inward, each at a slightly different angle.
      float digit=-weave.w-1.;
      float twitch=sin(2.9*time+digit*.94);
      float point=smoothstep(.512,.657,p.z);
      float bend=(.16+.12*twitch-.78*wind+.26*thrust+.28*flinch)*point;
      float nod=(.16+.11*sin(2.7*time)-.58*wind-.30*thrust+.24*flinch)
        *smoothstep(.329,.452,p.z);
      p.x+=point*(digit-2.5)*(.005+.018*wind+.009*thrust);
      const vec2 knuckle=vec2(-.092,.53),wrist=vec2(-.109,.43);
      p.yz-=knuckle;
      p.yz=mat2(cos(bend),sin(bend),-sin(bend),cos(bend))*p.yz;
      p.yz+=knuckle-wrist;
      p.yz=mat2(cos(nod),sin(nod),-sin(nod),cos(nod))*p.yz;
      p.yz+=wrist;
      N.yz=mat2(cos(nod+bend),sin(nod+bend),-sin(nod+bend),cos(nod+bend))*N.yz;
    }else if(weave.w>1.5){
      p.y-=(.005*sin(time*3.)+.026*thrust)*smoothstep(.032,.147,-p.y);
    }
    vec4 mvPosition=modelViewMatrix*vec4(p,1.);
    eye=-mvPosition.xyz;
    n=normalMatrix*N;
    aperture=dot(normalize(normalMatrix[2]),normalize(eye));
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;
const fragmentShader=`
  uniform float time,wrath,dissolve,tone;
  varying vec4 thread;
  varying vec3 local,n,eye;
  varying float aperture;
  #include <fog_pars_fragment>
  void main(){
    vec3 view=normalize(eye),N=normalize(n);
    float facing=dot(N,view);
    if(facing<0.)N=-N;
    float rim=pow(1.-min(1.,abs(facing)),2.);
    float sky=.5+.5*dot(N,vec3(-.49,.81,.32));
    float density=thread.y;
    vec3 p=local;
    float smoke=sin(p.x*17.+p.z*12.+1.3*sin(8.*p.y+time)+time)
      +.5*sin(p.x*37.-p.z*28.+4.*p.y+time*1.6);
    float seam=sin(p.x*97.+p.z*122.+4.*smoke);
    float vein=sin(p.y*23.+p.z*18.+smoke*6.+sin(p.y*64.+seam)*.7);
    float light=max(0.,thread.x*(.12+.73*sky*sky+.115*smoke+.044*seam+.048*vein));
    vec3 dark=vec3(.003,.009,.026),cold=vec3(.045,.24,.35),ice=vec3(.63,1.14,1.);
    float edge=.16+.34*thread.x;
    vec3 color=dark+cold*light+ice*(.37*light*light+rim*edge);
    if(thread.w>1.5){
      // A sunken death mask. Dark sockets surround two small coals.
      if(!gl_FrontFacing||aperture<.42)discard;
      density*=smoothstep(.42,.77,aperture);
      vec2 q=vec2(abs(p.x),p.y);
      float crack=sin(390.*p.x+49.*p.y+1.5*cos(p.y*81.+p.x*76.));
      float streak=.5+.5*sin(215.*q.x+q.y*26.+.66*crack);
      float socket=length(vec2(q.x-.043,q.y-.014-.29*(q.x-.041))*vec2(25.,42.));
      float mouth=length((q-vec2(0.,-.089))*vec2(29.,17.));
      float nasal=length((q-vec2(.006,-.019))*vec2(105.+1400.*(q.y+.018),55.));
      float bone=smoothstep(.68,1.23,min(socket,min(mouth,nasal))+.09*crack);
      float tears=(1.-smoothstep(.023,.049,abs(q.x-.051)))*smoothstep(-.14,.008,q.y);
      float shade=bone*(.48+.4*streak+.12*crack)*(1.-.74*tears*streak);
      float brow=1.-smoothstep(.028,.12,q.y);
      float eyelight=length((q-vec2(.041,.014))*vec2(137.,210.));
      float glow=exp(-eyelight*.63);
      color=.085*dark+shade*vec3(.115,.32,.37)*(.12+sky*sky+rim*.4)*thread.x*brow;
      color+=mix(vec3(.055,1.36,1.14),vec3(.88,1.6,1.37),wrath)
        *(glow*.66+4.*exp(-eyelight*eyelight))*(1.+.13*sin(time*5.)+wrath);
    }else{
      density+=rim*.13;
      float fray=thread.z*smoothstep(.2,1.,thread.z);
      density*=clamp(1.16-fray*(.78+.44*smoke+.26*seam),0.,1.);
      // Two bands of silver along the mantle, breaking up at the cuffs.
      float band=min(abs(thread.w-.95)*.58,abs(thread.w-.865));
      float edgeLight=1.-smoothstep(.003,.016+fwidth(band),band);
      color+=ice*(edgeLight*max(.02,.155+.14*smoke+.07*vein)+rim*rim*.27);
      color+=cold*wrath*.31;
      if(thread.w<0.){
        float knuckle=smoothstep(.41,.57,p.z);
        float tip=smoothstep(.55,.655,p.z);
        float pulse=exp(-abs(.37+.28*wrath-p.z)*28.);
        color*=.66+.21*vein+.16*knuckle;
        color+=ice*(.33*tip+.27*rim*knuckle+wrath*(.29*pulse+.91*tip));
      }
    }
    // Keep each apparition distinct as their translucent habits cross.
    color*=vec3(.84+.09*tone,.82-.13*tone,.90+.07*tone);
    float alpha=clamp(density,0.,.985)*(1.-dissolve);
    #ifdef USE_FOG
      alpha*=1.-smoothstep(fogNear,fogFar,vFogDepth);
    #endif
    if(alpha<.045)discard;
    gl_FragColor=vec4(color,alpha);
    #include <colorspace_fragment>
  }
`;

// Weave stores the local fold illumination, translucency, freedom of
// motion and region (negative for hands, 0-1 for robes, 2 for mask).
// Each joint uses one indexed mesh.
function fabric(draw){
  const positions=[],threads=[],indices=[];
  function grid(cols,rows,vertex){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const at=positions.length/3;
      const [x,y,z,shade,density,loose=0,kind=0]=vertex(i/cols,j/rows,j);
      positions.push(x,y,z);
      threads.push(shade,density,loose,kind);
      if(i&&j)indices.push(at-cols-2,at-1,at,at-cols-2,at,at-cols-1);
    }
  }
  draw(grid);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('weave',new T.Float32BufferAttribute(threads,4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.boundingSphere.radius+=.43;
  return geo;
}

function gown(grid){
  grid(64,28,(u,v)=>{
    const a=u*turn+.17*sin(v*6.)+.07*cos(u*turn*3+v*5.);
    const fold=sin(a*11.+.47*sin(a*3+v*7.))+.42*sin(a*19.-v*4.);
    const waist=exp(-((v-.34)**2)*44.);
    const width=.297-.126*waist-.187*v*v;
    const fray=(.116*cos(a*7)+.074*sin(a*13)+.042*cos(a*23))*v**4;
    const r=1.+(.062+.092*v)*fold;
    return [sin(a)*width*r+.15*v*v*sin(v*6),1.425-1.22*v+fray,
      cos(a)*(.164-.049*waist+.024*v)*r-.51*v*v+.039,
      .57+.34*fold,.67-.61*v**1.7,v**1.5];
  });
  // Cascading pointed folds from the collar over both shoulders.
  for(let k=0;k<3;k++)grid(58,9,(u,v)=>{
    const a=turn*u,front=(1+cos(a))*.5,peak=front**8;
    const fold=sin(a*9.+v*.41)+.47*cos(a*16.+v*.92);
    const r=1+.038*fold,spread=sin(v*1.76);
    return [sin(a)*(.138+spread*(.235-.018*k))*r,
      1.516-v*(.34-.066*k+peak*.238+(1-front)*.207)-.024*fold*v,
      (.114+spread*(.101+.016*k))*cos(a)*r+.039-.033*v,
      (.47+.045*k+.198*fold+.12*peak)*(v===1?1.88:1),.56,.057*v,k===2?v:0];
  });
  // Split hems continue beyond the heavy robe, curling around its wake.
  for(let i=0;i<13;i++)grid(4,18,(u,v)=>{
    const angle=i*2.4+.6*v+v*v*.87;
    const a=angle+(u-.5)*(.32+.17*sin(i*4))*(1-v*v);
    const r=.17+.15*sin(PI*v)+.051*sin(v*8+i);
    return [r*sin(a)+.086*sin(v*5),1.18-v*(.91+.207*cos(i*7.1))+.023*sin(a*9+v*9),
      r*cos(a)-.78*v*v,.72+.51*sin(PI*u)+.22*sin(i),.49*sin(PI*u)*(1-v*v),v];
  });
}

let hoodCount;
function hood(grid){
  const rings=[
    [.115,.169,.018,-.014,.014],[.124,.175,.188,-.016,.16],
    [.138,.201,.216,-.016,1.47],[.147,.209,.207,-.015,.51],
    [.161,.223,.142,.001,1.17],[.171,.233,.078,.003,.8],
    [.19,.223,-.023,.014,.97],[.185,.211,-.12,.012,.85],
    [.137,.172,-.198,-.035,.63],[.087,.138,-.235,-.122,.61],
    [.014,.021,-.247,-.343,.65]
  ];
  grid(54,rings.length-1,(u,v,j)=>{
    const [rx,ry,z,y,tone]=rings[j];
    const a=turn*u,X=sin(a),Y=cos(a),groove=sin(a*8+v*1.7)+.4*cos(a*13+v*4);
    const r=1+.039*groove;
    return [rx*X*r,y+ry*Y*r+.049*Y**9*(1-v),
      z+Y*.035+groove*.009,tone+.27*groove,.83,0,j<2?0:1-v+.19];
  });
  // Sculpt brow, temples, cheekbones, nasal bridge and open jaw.
  hoodCount=54*(rings.length-1)*6;
  grid(44,42,(u,v)=>{
    const y=.17-.345*v,x=(u*2-1)*(.135-.045*v)*Math.sqrt(Math.max(0,sin(v*PI)));
    const bump=(a,b,w,h)=>exp(-(((abs(x)-a)/w)**2+((y-b)/h)**2));
    const brow=bump(.042,.048,.04,.018),socket=bump(.041,.018,.033,.022);
    const nose=bump(0,.005,.014,.042),cheek=bump(.067,-.014,.024,.023);
    const hollow=bump(.052,-.052,.017,.037),mouth=bump(0,-.082,.026,.049);
    const arc=Math.sqrt(Math.max(0,sin(PI*v)*sin(PI*u)));
    const z=.051+.081*arc+.023*brow-.026*socket+.032*nose+.026*cheek-.02*hollow-.049*mouth;
    return [x,y,z,arc*(.68+.35*brow+.66*cheek-.63*hollow),.977,0,2];
  });
}

function sleeve(grid){
  // Shoulder to wrist with a hanging bell sleeve below the elbow.
  grid(36,16,(u,v)=>{
    const a=u*turn,fold=cos(a*8+v*2)+.36*sin(a*13-v*3);
    const rise=cos(a),low=Math.max(0,-rise);
    const r=(.10+.05*v+.034*sin(PI*v))*(1+.088*fold)*Math.min(1,v*8);
    const tatter=(.45+.152*sin(a*9)+.063*cos(a*14))*v*v*low;
    return [.137*sin(v*2.37)+r*sin(a),-.222*sin(v*2.69)+rise*r-tatter,
      v*.369+.023*fold*v-.21*tatter,.63+.26*fold+(v===1?.47:0),.69-.68*tatter,tatter,v];
  });
  for(let j=0;j<4;j++)grid(4,12,(u,v)=>{
    const offset=j*.041;
    const width=sin(PI*u);
    return [.18+.07*sin(v*4+j)+.021*width,-.16-v*(.42+.16*cos(j*7.9))+.016*cos(v*9+j),
      .185+offset+.041*(u-.5)-v*v*.4,.79+.44*width,.46*(1-v)*width,v*.54];
  });
  // Sweep the forearm, palm and the long bent knuckles.
  function bone(rows,n=8,digit=0){
    grid(n,rows.length-1,(u,v,j)=>{
      const [x,y,z,w,h=w]=rows[j],a=turn*u;
      const previous=rows[Math.max(0,j-1)],next=rows[Math.min(j+1,rows.length-1)];
      const pitch=Math.atan2(next[1]-previous[1],next[2]-previous[2]);
      return [x+w*sin(a),y+h*cos(a)*cos(pitch),z-h*cos(a)*sin(pitch),
        (.85+.24*cos(a))*clamp(z*2.14,.37,1),.89,0,-1-digit];
    });
  }
  bone([[.135,-.195,.104,.031],[.128,-.211,.181,.061],[.124,-.157,.312,.045],[.076,-.109,.43,.038],
    [.058,-.104,.465,.058,.035],[.05,-.095,.522,.067,.026],[.044,-.095,.548,.05,.009]],14);
  for(let i=0;i<4;i++){
    const s=i-1.5,d=.127-.019*s*s;
    const x=.048+s*.028,h=-.092-.006*s*s;
    bone([[.058+.012*s,-.083,.462,.012],[x,h,.522,.017],
      [x+.009*s,h+.011,.546,.012],[x+.022*s,h-.002,.542+d*.49,.013],
      [x+.027*s,h-.028,.54+d*.83,.009],[x+.027*s,h-.058,.535+d,.002]],8,i+1);
  }
  bone([[.023,-.118,.453,.028],[-.021,-.139,.484,.021],[-.049,-.149,.523,.016],
    [-.046,-.154,.562,.011],[-.027,-.147,.585,.001]],8,-.5);
}

// Small veils of mist stream upward from the dissolving hem. The wider
// halos and the flecks ride one camera-facing draw, without scene lights.
const mistVertex=`
  uniform float time,pace;
  varying vec2 uvMist;
  varying float fade,dust;
  #include <fog_pars_vertex>
  void main(){
    uvMist=position.xy;
    float k=position.z;
    dust=step(14.,k);
    float u=fract(k*.612+time*(.21+.066*sin(k)));
    float sway=k*2.398+u*2.7;
    float r=(.32+.14*sin(k*1.61))*(.42+.58*sin(3.14159*u));
    vec3 center=vec3(r*cos(sway),.16+u*1.76,r*sin(sway)-(.51+.3*pace)*(1.-u));
    float size=mix(.21+.089*cos(k*2.14),.043,dust);
    fade=sin(u*3.14159)*(.72+.28*cos(time*3.1+k));
    vec4 mvPosition=modelViewMatrix*vec4(center,1.);
    mvPosition.xy+=uvMist*size;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;
const mistFragment=`
  uniform float dissolve,wrath;
  varying vec2 uvMist;
  varying float fade,dust;
  #include <fog_pars_fragment>
  void main(){
    float r=dot(uvMist,uvMist);
    float fleck=exp(-r*37.)+.12*exp(-r*7.);
    float opacity=fade*mix(.117*exp(-r*4.),fleck,dust)*(1.-dissolve);
    #ifdef USE_FOG
      opacity*=1.-smoothstep(fogNear,fogFar,vFogDepth);
    #endif
    gl_FragColor=vec4(vec3(.15,.85,.96)+.36*wrath,opacity);
    #include <colorspace_fragment>
  }
`;

function mist(){
  const geometry=new T.BufferGeometry(),positions=[],indices=[];
  for(let i=0;i<45;i++){
    const a=i*4;
    positions.push(-1,-1,i,1,-1,i,1,1,i,-1,1,i);
    indices.push(a,a+1,a+2,a,a+2,a+3);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,1,-.2),1.74);
  return geometry;
}

let shared,users=0;
export function createGhost(obj){
  const forms=shared??={body:fabric(gown),head:fabric(hood),arm:fabric(sleeve),mist:mist()};
  users++;
  const seed=((obj.id??1)*.381966%1)*turn;
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),time:{value:0},pace:{value:0},
    wind:{value:0},thrust:{value:0},flinch:{value:0},wrath:{value:0},dissolve:{value:0},
    tone:{value:sin(seed)}};
  // Write the surviving cloth depth so the hands stay inside the cuffs
  // and the eyes disappear behind the hood when seen from the side.
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,
    transparent:true,depthWrite:true,side:T.DoubleSide,forceSinglePass:true,fog:true});
  const group=new T.Group(),body=new T.Mesh(forms.body,material),head=new T.Mesh(forms.head,material);
  const haze=new T.Mesh(forms.mist,new T.ShaderMaterial({
    uniforms,vertexShader:mistVertex,fragmentShader:mistFragment,transparent:true,
    depthWrite:false,fog:true,blending:T.AdditiveBlending
  }));
  group.add(body);
  body.add(head,haze);
  head.position.set(0,1.615,.172);
  body.userData.cowl=head;
  head.userData.hoodCount=hoodCount;
  const arms=[-1,1].map(side=>{
    const arm=new T.Mesh(forms.arm,material);
    arm.position.set(.258*side,1.363,.021);
    arm.scale.x=side;
    body.add(arm);
    return arm;
  });
  let last,pace=0,look=0,down=obj.hp<=0?1:0;
  let spread=0,sink=0,packed=0;
  group.userData.eyeHeight=1.63;
  group.userData.animate=(time,walking,speech,frame,framed,context)=>{
    const dt=clamp(time-(last??time),0,.1);last=time;
    const t=time+seed;
    const {wind=0,thrust=0,flinch=0}=context?.battle??{};
    const actor=context?.actor??obj,dead=(actor.hp??obj.hp)<=0;
    down=damp(down,+dead,dead?6:16,dt);
    pace=damp(pace,walking?1:0,6,dt);
    const distance=context?.distance??20,watch=context?.watch??0;
    // Non-solid summons can all occupy the same tile. Fan their cowls
    // across that tile, keeping the root and the selection box fixed.
    // Rank by native id so a change of draw order cannot swap the faces.
    let rank=0,count=1;
    if(context?.objects&&!dead)for(const other of context.objects){
      if(other.shape!==337||!other.actor||other.hp<=0||other.id===actor.id||
          other.x!==actor.x||other.y!==actor.y||other.z!==actor.z)continue;
      count++;
      if(other.id<actor.id)rank++;
    }
    const side=count===1?0:2*rank/(count-1)-1;
    spread=damp(spread,side*.327,11,dt);
    sink=damp(sink,count===1?0:.026-.174*abs(side)+.042*side,11,dt);
    packed=damp(packed,+(count>1),11,dt);
    // A separate aim on a companion behind the Avatar should not
    // whip the head back and forth as the relative angle wraps at pi.
    const attention=clamp((2.35-abs(watch))*1.6,0,1);
    const guide=distance<7?attention*(clamp(watch,-1.23,1.23)-Math.atan2(spread,Math.max(1,distance))):0;
    look=damp(look,guide,9,dt);
    const sway=sin(t*1.6),rise=.63*sin(t*2.44)+.37*cos(t*3.49);
    const wing=spread/.327;
    const lead=T.MathUtils.lerp((obj.id&1)?1:-1,wing,abs(wing));
    uniforms.time.value=t;
    uniforms.pace.value=pace;
    uniforms.wind.value=wind;
    uniforms.thrust.value=thrust;
    uniforms.flinch.value=flinch;
    uniforms.wrath.value=Math.min(1,wind+thrust+.47*flinch);
    uniforms.dissolve.value=down;
    haze.visible=(context?.distance??0)<12&&down<.96;
    const draw=.04*sin(t*1.72)-.149*wind+.168*thrust-.102*flinch;
    // Keep the lower faces just ahead of the central mantle.
    const depth=-.072*packed+.111*abs(wing);
    const drift=.041*sway*(1-.84*packed);
    body.position.set(clamp(spread*cos(watch)+depth*sin(watch)+drift+draw*sin(look),-.35,.35),
      sink+.064*rise+.061*wind-.052*thrust,
      clamp(-spread*sin(watch)+depth*cos(watch)+draw*cos(look),-.35,.35));
    body.rotation.set(.046*pace-.044*wind+.069*thrust-.101*flinch,
      .61*look+.054*sway+lead*(.27*wind-.18*thrust),
      .031*rise+.081*flinch+lead*(.053*wind-.028*thrust));
    body.scale.set(1-.089*packed,1-.71*down,1);
    head.rotation.set(.093+.07*cos(t*2.02)-.24*wind-.31*flinch-.16*abs(spread),
      .39*look+.077*sin(t*1.14)-lead*(.24*wind-.15*thrust),
      -.072*sway+.098*sin(t*.69)+lead*(.13*wind-.065*thrust));
    for(const arm of arms){
      const sign=arm.scale.x,wave=sin(1.97*t+sign),front=.5+.5*sign*lead;
      const hang=(.27+.31*wave-.18*pace)*(1-.76*(wind+thrust));
      arm.rotation.set(hang-(.09+.85*front)*wind+(.14-.36*front)*thrust+.63*flinch+.29*packed,
        sign*(.087+.13*sin(t*1.23+sign)+(.45-.17*front)*wind-(.09+.38*front)*thrust),
        sign*(.39+.19*wave+(.18+.46*front)*wind-(.24+.35*front)*thrust));
      arm.position.z=.021+(.078*front-.026)*thrust-.042*front*wind;
    }
  };
  let disposed=false;
  group.userData.dispose=()=>{
    if(disposed)return;
    disposed=true;
    material.dispose();
    haze.material.dispose();
    if(--users===0)for(const geo of Object.values(forms))geo.dispose();
  };
  group.userData.animate(0,false);
  return group;
}
