// The southern coast of the Isle of the Avatar. Four-tile shapes
// block the foothills. Eight-tile shapes cover the dungeon beneath.
// Build only from those mountain records, including the western lintel.
export function onIsle(o){
  return o.x>=2635&&o.x<=2770&&o.y>=2750&&o.y<=2879;
}
export const westPortal=p=>p.east&&p.x===2640&&p.z===2791.5;

const {sin,cos,PI,min,max}=Math;
const small=[[0,1,.56],[.73,.95,.92],[1,.59,1.35]];
const stem=[[0,1,.37],[.24,1,.68],[.82,.88,.77],[.95,.84,1.16],[1,.64,1.22]];
const crest=[[0,1,.44],[.36,1.08,.65],[.49,.86,.84],[.58,.94,.69],[.89,.64,.92],[1,.49,1.28]];
const cap=[[0,1,.48],[.56,.93,.73],[.97,.86,.84],[1,.72,1.26]];
const blade=[[0,1,.45],[.4,.91,.74],[.64,.87,.82],[.855,.54,.9],[1,.225,1.19]];
const broken=[[0,1,.47],[.88,.92,.76],[1,.78,1.16]];

// Add directly to the main rock batch. Faces on a joint have a long
// flat centre and two short bevels. A duplicated edge at the crown
// keeps the top in direct light even where its southern face is dark.
export function isleShore(rocks,compact,seed,buffers,state){
  const {verts,uv,color,triangles}=buffers;
  const shore=state&&!state.dungeon&&state.map===0;
  function column(rnd,limit,x,z,base,width,depth,h,yaw,leanX,leanZ,tilt,tone,levels){
    const sides=levels===small?4:6;
    const U=cos(yaw),V=sin(yaw),section=[];
    const fracture=rnd()*.58-.28;
    const start=verts.length/3;
    for(let i=0;i<sides;i++){
      const a=i*PI*2/sides+fracture,r=.86+rnd()*.23;
      const u=r*cos(a)*width,v=r*sin(a)*depth;
      section.push([u*U-v*V,v*U+u*V,.79+rnd()*.31,u/width*tilt+.057*rnd()]);
    }
    const n=levels===small||compact||width>2.4?sides:sides*2;
    const bevel=n>sides;
    const slope=.024+rnd()*.031;
    for(let j=0;j<levels.length;j++){
      const [t,r,value]=levels[j];
      const pivot=slope*sin(5*t)*r;
      for(let i=0;i<n;i++){
        const a=bevel?i>>1:i;
        const [dx,dz,c,s]=section[a];
        const [nx,nz]=section[(a+1)%sides];
        const weight=bevel?(i%2?.925:.075):0;
        const u=(dx+weight*(nx-dx))*r,v=(dz+weight*(nz-dz))*r;
        const y=base+h*t+h*t*s*r*.68,k=verts.length/3;
        let px=x+u+t*leanX-pivot*v,pz=z+v+t*leanZ+pivot*u;
        if(limit){
          const [u0,u1,v0,v1]=limit;
          const offset=.035+.037*sin(3*dx+5*t+z);
          px=min(u1-offset,max(u0+offset,px));pz=min(v1-offset,max(v0+offset,pz));
        }
        verts.push(px,y,pz);
        uv.push((px+pz*.74)*.28,(y+px*.42-pz*.27)*.28);
        const L=tone*value*c;
        color.push(L,L,L);
        if(j){
          const q=i===n-1?k+1-n:k+1;
          triangles.push(k-n,k,q-n,q-n,k,q);
        }
      }
    }
    const end=verts.length/3-n;
    for(let i=0;i<n;i++){
      const k=(end+i)*3;
      verts.push(verts[k],verts[k+1],verts[k+2]);
      uv.push(verts[k]*.24,verts[k+2]*.24);
      color.push(tone*1.39,tone*1.39,tone*1.39);
      if(i>=2)triangles.push(end+n,end+n+i,end+n+i-1);
      if(base>0&&i>=2)triangles.push(start,start+i-1,start+i);
    }
  }

  // The narrow aperture is only four tiles across at the rock face.
  // Inside it opens into a masonry vestibule with two four-tile leaves.
  function mouth(){
    const rnd=seed(2640,2793);
    for(const side of [-1,1]){
      const limit=[2639.55,2643.52,side<0?2787.58:2793.51,side<0?2789.49:2795.42];
      for(let i=0;i<4;i++){
        const z=2791.5+side*(2.42+.26*i);
        column(rnd,limit,2642.89+i*.13,z,-.34,.6+.22*rnd(),.38+.21*rnd(),
          4.75+.58*i,side*.19,-.34,-side*.19,.116,.61+rnd()*.41,stem);
      }
      for(let i=0;i<(compact?5:19);i++){
        const s=.19+rnd()*.26;
        column(rnd,limit,2643.29,2791.5+side*(2.24+rnd()*1.55),
          -.17,s*.83,s*1.17,s*1.94,rnd()*PI,-.04,.04,.08,.82,small);
      }
    }
    for(let i=-5;i<=5;i++){
      const a=Math.abs(i);
      column(rnd,null,2642.91-.16*rnd(),2791.5+i*.72,3.32-.087*a,
        1.18+.37*rnd(),.59+.25*rnd(),2.56+3.26*rnd()+.41*a,
        .39+sin(i)*.22,-.71-.74*rnd(),i*.126,.13,.69+.24*rnd(),i%3?stem:cap);
    }
    // Smaller joints form a broken overhang on the leading edge.
    // The broken underside stays clear of all four passage lanes.
    for(let i=-6;i<=6;i++){
      const a=Math.abs(i);
      column(rnd,null,2643.13+.29*rnd(),2791.5+i*.54,2.87-.054*a+.19*rnd(),
        .81+.36*rnd(),.42+.18*rnd(),1.71+1.18*rnd(),
        .18+sin(i)*.27,-.44+.28*rnd(),i*.172,.113,.62+.3*rnd(),cap);
    }
  }
  for(const o of rocks){
    if(!onIsle(o))continue;
    if(o.shape===959&&o.x===2640&&o.y===2793&&o.z===5){mouth();continue;}
    if(!shore||o.d!==o.w)continue;
    const x=o.x-(o.w-1)*.5,z=o.y-(o.d-1)*.5,rnd=seed(o.x+358,o.y);
    const lift=sin(.157*x+.092*z)+.58*cos(.257*z-.037*x);
    const near=max(Math.abs(state.x-x),Math.abs(state.y-z))<=29;
    if(o.w===8&&o.z===5){
      // Split summit. The high faces sink into the old rock mass and
      // keep their roots above the roof line of rooms and passages.
      const h=10.6+lift*3.14+rnd()*2.72;
      const root=x<2645&&Math.abs(z-2791.5)<14?4.86:3.17;
      const turn=sin(x*.38+z*.17)*.81;
      for(let i=0;i<(compact?1:3);i++){
        const a=i*1.93+turn,tier=rnd();
        column(rnd,null,x+2.36*cos(a),z+2.27*sin(a),root,
          4.19+rnd(),2.47+1.18*rnd(),h*(i===0?1:.59+.29*rnd())+4.86-root,
          turn+.17*rnd(),.44+3.09*rnd(),-.91+2.72*rnd(),.143,.7+rnd()*.35,
          tier<.23?blade:tier<.67?crest:cap);
      }
    }else if(!o.z&&o.w===4){
      const h=5.1+lift*1.62+rnd()*2.5;
      const limit=[x-2.04,x+2.04,z-2.04,z+2.04];
      // Staggered seams, with occasional broken columns below the
      // main crest. Never give the broken toes an extra solid tile.
      const n=compact?4:7;
      const turn=sin(z*.14+x*.22)*.55;
      column(rnd,limit,x,z,-.57,2.34,2.13,h+.64,turn,.55,.12,.26,.74,rnd()<.57?cap:crest);
      for(let i=0;i<n;i++){
        const a=turn+2*PI*i/n,p=cos(a),q=sin(a);
        const w=(.72+.48*rnd())*(compact?1.36:1);
        const rise=h*(.39+rnd()*.49+.213*cos(a*2+z*.27));
        column(rnd,limit,x+p*1.36,z+q*1.36,-.63,w,.95*w,rise,turn+.38*rnd(),
          .11-.35*p,-.13-.29*q,.181,.56+rnd()*.54,compact?broken:rnd()<.45?cap:stem);
      }
      if(near)for(let i=0;i<(compact?3:14);i++){
        const a=rnd()*PI*2,p=cos(a),q=sin(a),s=.18+.54*rnd();
        const dist=2.04/max(Math.abs(p),Math.abs(q));
        column(rnd,limit,x+(dist-.21)*p,z+(dist-.21)*q,-.115,s,s*.715,
          .22+s*rnd()*.97,a,-.12*p,-.12*q,.18,.63+.38*rnd(),small);
      }
    }
  }

  if(!shore||state.y<2818||state.x<2653)return;
  // Windrows settle on the last band of sand. Nothing is placed on
  // water, grass, the carpet, a deck, or any interactive object.
  const key=(x,y)=>x+y*4096;
  const water=new Set(),occupied=new Set();
  for(const t of state.terrain??[])if(t.water||t.shape===7||t.shape===8||t.shape===13)water.add(key(t.x,t.y));
  for(const o of state.objects??[])if(!o.actor&&o.z<=1){
    for(let i=0;i<o.w;i++)for(let j=0;j<o.d;j++)occupied.add(key(o.x-i,o.y-j));
  }
  for(const t of state.terrain??[]){
    const {x,y,shape}=t;
    if(x<2692||x>2747||y<2864||y>2879||shape!==10&&shape!==28&&(shape<118||shape>133))continue;
    if(max(Math.abs(x-state.x),Math.abs(y-state.y))>40)continue;
    const id=key(x,y);
    if(water.has(id)||occupied.has(id))continue;
    const wet=water.has(id-1)||water.has(id+1)||water.has(id-4096)||water.has(id+4096);
    const rnd=seed(x,y+241);
    const drift=.45+.32*sin(.61*x+.53*y)+.21*cos(.14*x-.84*y);
    if(!wet&&drift<.67)continue;
    for(let i=0;i<(compact?2:6);i++){
      const r=.023+.112*rnd()**3;
      column(rnd,null,x+rnd()*.66-.33,y+rnd()*.66-.33,-.22*r,r*1.11,r*.74,
        r*(.41+.62*rnd()),.44+rnd()*.7,0,0,.17,.49+rnd()*.53,small);
    }
  }
}

// Project the shared volcanic material in world space so oxidation
// streaks run from column to column and seams survive the lower LOD.
let basalt;
export function isleStone(stone,noise){
  if(basalt)return basalt;
  basalt=stone.clone();
  basalt.customProgramCacheKey=()=>'isle-basalt';
  basalt.onBeforeCompile=shader=>{
    shader.uniforms.veins={value:noise};
    shader.vertexShader='varying vec3 site,cliffNormal;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nsite=position;cliffNormal=normal;');
    shader.fragmentShader='varying vec3 site,cliffNormal;uniform sampler2D veins;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 band=min(site.xz-vec2(2634.,2749.),vec2(2770.,2879.)-site.xz);
        float coast=smoothstep(0.,4.,min(band.x,band.y));
        vec3 blend=cliffNormal*cliffNormal;
        blend*=blend;
        blend/=max(.0001,blend.x+blend.y+blend.z);
        vec3 uvRock=site*.253;
        float wetRock=0.;
        if(coast>.0){
          vec3 texel=texture2D(map,uvRock.zy).rgb*blend.x+texture2D(map,uvRock.xz).rgb*blend.y+
            texture2D(map,uvRock.xy).rgb*blend.z;
          vec2 layer=vec2(dot(site.xz,vec2(.71,.91)),site.y+dot(site.xz,vec2(.14,-.09)));
          float mass=texture2D(veins,.063*layer).b;
          float strike=texture2D(veins,layer*vec2(.31,.085)+.046*mass).b;
          float grain=texture2D(veins,.877*layer).b;
          float cracks=abs(sin(layer.y*2.32+1.31*sin(layer.y*1.85+strike)+3.4*mass+.98*strike+.67*grain));
          float split=(1.-smoothstep(.01,.156,cracks))*smoothstep(.49,.83,mass+.29*grain);
          float rust=smoothstep(.44,.76,strike*.79+.31*mass+.28*(grain-.6));
          float chalk=smoothstep(.76,.97,grain*.43+.51*strike+.22*cliffNormal.y);
          float lichens=smoothstep(.63,.85,.54*mass+.42*grain+.19*strike)
            *(1.-smoothstep(2.,6.5,site.y+.61*grain));
          float ash=dot(texel,vec3(.33,.56,.11));
          vec3 rock=vColor.rgb*ash*mix(vec3(.52,.67,.81),vec3(1.24,.81,.56),rust);
          rock*=max(.19,.54+.38*mass+.39*grain-.53*split);
          rock*=1.+.73*chalk;
          rock*=mix(vec3(1.),vec3(1.17,1.57,.63),lichens);
          wetRock=coast*(1.-smoothstep(.09,1.51,site.y+.8*mass-.36))*(1.-cliffNormal.y*.52);
          float inside=min(min(2644.-site.x,2.3-abs(site.z-2791.5)),3.79-site.y);
          coast*=1.-smoothstep(.08,1.17,inside);
          diffuseColor.rgb=mix(diffuseColor.rgb,rock*(1.-.44*wetRock),coast);
        }
      `)
      .replace('#include <normal_fragment_maps>',`
        if(coast>.001){
          vec2 nx=texture2D(normalMap,uvRock.zy).xy*2.-1.;
          vec2 ny=texture2D(normalMap,uvRock.xz).xy*2.-1.;
          vec2 nz=texture2D(normalMap,uvRock.xy).xy*2.-1.;
          vec3 gradient=blend.x*vec3(0.,nx.yx)+blend.y*vec3(ny.x,0.,ny.y)+blend.z*vec3(nz,0.);
          normal=normalize(normal+mat3(viewMatrix)*gradient*.83*faceDirection);
        }else{
          #include <normal_fragment_maps>
        }
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.43,wetRock);
      `);
  };
  return basalt;
}
