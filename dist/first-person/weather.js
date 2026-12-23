import * as T from 'three';
import {rainSurface,seed} from './terrain.js';
import {createCover,coverShader,movingDeck} from './rain-cover.js';

// A single wind field drives both the flight and impact of each drop.
// Arrival positions are in the world, so they don't slide under a moving
// camera. The wrapping boundaries are outside the visible splash radius.
const field=`
  attribute vec3 start;
  uniform float seconds;
  uniform sampler2D floorMap;
  uniform sampler2D deckMap;
  uniform vec4 deckPose;
  uniform vec2 deckCenter;
  varying vec2 st;
  varying float alpha;
  ${coverShader}
  float floorHeight(vec2 xz){
    float height=0.;
    if(dot(deckPose.zw,deckPose.zw)>.5){
      vec2 local=mat2(deckPose.z,deckPose.w,-deckPose.w,deckPose.z)*(xz-deckPose.xy);
      vec2 cell=(local+deckCenter)/vec2(textureSize(deckMap,0));
      if(all(greaterThanEqual(cell,vec2(0.)))&&all(lessThan(cell,vec2(1.)))){
        height=texture2D(deckMap,cell).r;
      }
    }
    vec2 uv=(xz-roofOrigin+.5)/vec2(textureSize(floorMap,0));
    if(height==0.&&all(greaterThanEqual(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.))))
      height=texture2D(floorMap,uv).r;
    return height*127.5;
  }
  const vec3 span=vec3(28.,13.,28.);
  const vec2 wind=vec2(1.7,.65);
  float travel(float t){
    return t+.11*sin(2.4*t)+.69*sin(.42*t);
  }
  vec3 wrap(vec3 delta){
    return mod(start*span+delta-cameraPosition+.5*span,span)-.5*span;
  }
  vec3 fall(){
    return wrap(vec3(wind.x*travel(seconds),-(13.+4.*start.x)*seconds,wind.y*travel(seconds)));
  }
  vec3 velocity(){
    vec2 gust=wind*(1.+.264*cos(2.4*seconds)+.2898*cos(.42*seconds));
    return vec3(gust.x,-13.-4.*start.x,gust.y);
  }
  // Test the entire streak at shelter edges. Also catch the rain shadow
  // just downwind of the eaves, rather than spawning a drop below them.
  bool blocked(vec3 point,vec3 v){
    if(roofHeight(point.xz)>point.y+.001)return true;
    float dt=max(0.,(3.-point.y)/-v.y);
    return dt>0.&&roofHeight(point.xz-v.xz*dt)>=3.;
  }
`;

// Each burst is a short fan of three ballistic droplets. All three share
// their incoming drop's start attribute, time and landing point, including
// on elevated decks and steps. No particle buffers change between frames.
function impacts(uniforms,starts){
  const geo=new T.InstancedBufferGeometry();
  const p=[],indices=[];
  for(let i=0;i<3;i++){
    for(const v of [[-1,-1],[1,-1],[1,1],[-1,1]])p.push(...v,i);
    for(const index of [0,1,2,0,2,3])indices.push(i*4+index);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('start',starts);
  geo.setIndex(indices);
  const material=new T.ShaderMaterial({uniforms:{...uniforms,...rainSurface},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:field+`
      uniform sampler2D groundIndex;
      uniform vec2 corner;
      void main(){
        st=position.xy;
        gl_Position=vec4(2.,2.,2.,1.);
        alpha=0.;
        vec3 p=fall();
        if(dot(p.xz,p.xz)>90.)return;
        vec3 v=velocity();
        float floorY=floorHeight(cameraPosition.xz+p.xz);
        // From a high third-person view a drop can wrap back into the
        // sky while its splash is still airborne below the camera.
        float eye=cameraPosition.y-floorY;
        float age=(mod(eye+p.y+.5*span.y,span.y)-.5*span.y)/v.y;
        if(age<0.||age>.22)return;
        vec2 site=cameraPosition.xz+p.xz-wind*(travel(seconds)-travel(seconds-age));
        // Crossing a riser after impact must not move a splash to the
        // next step. Never place a spray under or above a pitched roof.
        if(abs(floorHeight(site)-floorY)>.01||blocked(vec3(site.x,floorY,site.y),v))return;
        vec4 ground=texture2D(groundIndex,(site-corner)/vec2(textureSize(groundIndex,0)));
        // Swells and foam have their own animated height and rain ripples.
        if(floorY==0.&&ground.b>.5)return;
        float hard=floorY>0.?1.:clamp(.74+ground.r*.26-ground.g*.48,.26,1.);
        float jet=position.z;
        float amount=fract(start.y*41.35+jet*.378);
        float angle=start.z*93.+jet*2.0944+amount*.8;
        float up=(.61+.46*amount)*(.76+.24*hard);
        float lift=age*(up-4.905*age);
        if(lift<0.)return;
        vec2 side=vec2(cos(angle),sin(angle))*(.28+.51*fract(amount*3.9));
        vec2 drift=(side+v.xz*.1)*age;
        vec3 q=vec3(site.x+drift.x,floorY+.009+lift,site.y+drift.y);
        if(roofHeight(q.xz)>q.y)return;
        vec3 view=mat3(viewMatrix)*(q-cameraPosition);
        float d=length(view);
        float f=age*4.905/up;
        alpha=hard*(.39+.29*amount)*(1.-smoothstep(.48,1.,f))*
          smoothstep(.35,1.,d)*(1.-smoothstep(4.5,9.,d))*(1.-smoothstep(5.3,6.47,abs(eye)));
        // A brief bright crown spreads into individual beads, then falls
        // below the surface. Stretch the beads slightly along their path.
        vec3 motion=mat3(viewMatrix)*vec3(side.x,up-9.81*age,side.y);
        float radius=(.004+.004*amount)*(1.+.83*exp(-age*65.));
        view.xy+=st*max(.0014*d,radius)+.006*motion.xy*dot(motion.xy,st);
        gl_Position=projectionMatrix*vec4(view,1.);
      }
    `,
    fragmentShader:`
      varying vec2 st;
      varying float alpha;
      uniform float light;
      void main(){
        float spot=max(0.,1.-dot(st,st));
        gl_FragColor=vec4(vec3(.77,.89,1.)*light,spot*alpha);
        #include <colorspace_fragment>
      }
    `});
  const mesh=new T.Mesh(geo,material);
  mesh.name='Rain splashes';
  mesh.visible=false;
  mesh.frustumCulled=false;mesh.renderOrder=4;
  return mesh;
}

// Rain streaks follow the projected velocity even while looking upward.
export function precipitation(scene) {
  const n=5200,rnd=seed(157,631),points=new Float32Array(3*n);
  for(let i=0;i<points.length;i++)points[i]=rnd();
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry());
  const starts=new T.InstancedBufferAttribute(points,3);
  geometry.setAttribute('start',starts);
  const cover=createCover(),deck=movingDeck();
  const uniforms={...deck.uniforms,seconds:{value:0},mode:{value:0},light:{value:0},
    roofMap:{value:cover.map},roofOrigin:{value:cover.origin},floorMap:{value:cover.floor}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:field+`
      uniform float mode;
      void main(){
        st=uv*2.-1.;
        float t=seconds,phase=start.y*91.;
        vec3 p,v;
        if(mode==2.){
          p=fall();
          v=velocity();
        }else{
          v=mode==1.?vec3(.38,-.78-.42*start.z,.11):vec3(.075,.055,.02);
          p=wrap(v*t+.35*vec3(sin(t*.85+phase),.52*cos(t+phase),sin(t+phase)));
        }
        vec3 pos=mat3(viewMatrix)*p;
        float d=length(pos);
        float trail=.006+.003*start.z,lead=trail;
        alpha=smoothstep(.6,2.,d)*(1.-smoothstep(9.,14.,d));
        if(mode==0.||mode==3.)alpha*=.55+.45*cos(phase+t*2.);
        else {
          vec3 world=cameraPosition+p;
          float height=world.y-floorHeight(world.xz);
          // Shorten the streak down to contact just before impact.
          lead=min(trail,max(0.,height/-v.y));
          vec3 lower=world+v*(mode==2.?lead:.052);
          if(height<0.||blocked(lower,v)||blocked(world,v)||lower.y+.001<floorHeight(lower.xz))alpha=0.;
          alpha*=1.-smoothstep(5.3,6.47,abs(p.y));
        }
        if(alpha<=0.){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        if(mode==2.) {
          vec3 motion=mat3(viewMatrix)*v;
          vec2 tangent=motion.xy*pos.z-pos.xy*motion.z;
          float width=.0026+.0028*start.x;
          float footprint=max(width,d*.00115);
          alpha*=width/footprint;
          pos.xy+=normalize(vec2(-tangent.y,tangent.x)+1.e-6)*st.x*footprint;
          pos+=motion*mix(-trail,lead,uv.y);
        }else{
          float radius=(mode==1.?.023:mode==3.?.057:.012)*(.55+start.x);
          pos.xy+=radius*st;
        }
        gl_Position=projectionMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float alpha;
      uniform float mode,light;
      void main() {
        float factor=max(0.,1.-dot(st,st))*alpha;
        vec3 rgb=vec3(.81,.89,1.)*light;
        if(mode==0.)rgb=vec3(1.,.73,.37)*light*1.5;
        if(mode==3.)rgb=vec3(.3,1.,.87)*2.;
        gl_FragColor=vec4(rgb,factor*(mode==2.?.32:.8));
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Precipitation';
  mesh.frustumCulled=false;mesh.renderOrder=4;
  const splash=impacts(uniforms,starts);
  scene.add(mesh,splash);
  function update(state,time,day){
    const rain=T.MathUtils.clamp(state.rain??(state.weather===2?1:0),0,1);
    const mode=state.weather===3?3:state.weather===1?1:rain>0?2:0;
    mesh.visible=mode===3||!state.dungeon;
    geometry.instanceCount=[145,2400,Math.round(n*rain),680][mode];
    splash.visible=mesh.visible&&mode===2;
    splash.geometry.instanceCount=geometry.instanceCount;
    uniforms.seconds.value=time;
    uniforms.mode.value=mode;
    uniforms.light.value=.065+.935*day;
  }
  update.survey=cover.survey;
  update.deck=deck;
  return update;
}
