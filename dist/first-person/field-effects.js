import * as T from 'three';

// These are the three persistent floor fields in BG shape_info.txt.
// The egg beneath each one remains responsible for its effects.
export const fieldKind=o=>o.actor?0:o.shape===895?1:o.shape===900?2:o.shape===902?3:0;
// The iron scatter is drawn by arch-deceit. Like the spell fields it
// is a native trigger, even when the shape advertises drag support.
export const fieldWarning=o=>!o.actor&&o.shape===756?'Caltrops · Keep clear':
  ['','Fire field · Keep clear','Poison field · Keep clear','Sleep field · Keep clear'][fieldKind(o)];

// Only suggest the three-tile running jump at the lip of a two-tile
// strip. A diagonal jump is shorter. The engine still checks the arc.
export function spikeJump(state,objects,yaw,footing){
  if(!state.dungeon||state.jump||state.ship||state.wizardEye||state.combat||!objects)return false;
  const dir=Math.round(yaw*4/Math.PI);
  if(dir%2)return false;
  const dx=Math.round(Math.sin(dir*Math.PI/4)),dy=-Math.round(Math.cos(dir*Math.PI/4));
  const {x,y,z}=state;
  const covers=(o,i)=>o.shape===756&&!o.actor&&o.z===z&&o.x>=x+i*dx&&o.x-o.w<x+i*dx&&
    o.y>=y+i*dy&&o.y-o.d<y+i*dy;
  return objects.some(o=>covers(o,1)&&covers(o,2))&&footing(x+3*dx,y+3*dy,z)===z;
}
let material;
function fieldMaterial(){
  return material??=new T.ShaderMaterial({
    uniforms:{clock:{value:0}},transparent:true,side:T.DoubleSide,depthWrite:false,
    forceSinglePass:true,
    vertexShader:`
      attribute vec4 seed;
      varying vec2 st;
      varying vec4 attr;
      varying float distanceToField;
      void main(){
        attr=seed;st=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        distanceToField=length(p.xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec2 st;
      varying vec4 attr;
      varying float distanceToField;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1041,.1137,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float type=attr.x;
        bool fire=type<1.5;
        bool venom=type<2.5;
        float t=clock*(fire?1.1:.42)+attr.y;
        vec3 hue=fire?vec3(1.,.075,.002):venom?vec3(.22,.7,.031):vec3(.34,.19,1.);
        float v=st.y;
        vec2 p=st*2.-1.;
        float rim=max(abs(p.x),abs(p.y));
        float alpha;
        vec3 col;
        if(attr.z<0.){
          // Stationary clinker with a moving glow inside the fissures.
          // The ragged edge reaches all four sides of the contact area.
          float coarse=noise(p*5.+attr.y);
          float stone=noise(p*14.+coarse*1.3)+.24*noise(p*36.);
          float base=1.-smoothstep(.72,1.,rim+.14*(stone-.57));
          float pulse=noise(p*4.2+t*.65);
          float vein=1.-smoothstep(.012,.121,abs(stone-.61));
          if(fire){
            float heat=(.29+pulse*.97)*(.13+coarse);
            col=vec3(.012,.006,.004)*(.6+stone)+hue*heat*(.15+vein*1.17);
            col+=vec3(1.4,.45,.021)*pow(heat*vein,2.);
            alpha=base*.96;
          }else{
            float ring=1.-smoothstep(.003,.036,abs(length(p)-.81+.008*sin(t)));
            col=hue*(.23+pulse*coarse*1.8+(venom?vein*.37:ring*1.2));
            alpha=base*(.48+.35*pulse);
          }
        }else{
          vec2 q=vec2(st.x*6.8+attr.y,v*3.5-t*2.15);
          float a=noise(q*.66);
          vec2 curl=q+vec2((1.3+v)*(a-.5)+.31*sin(v*12.+t*2.+attr.y),a*.88);
          float n=.56*noise(curl)+.28*noise(2.46*curl+t*.21)+.16*noise(5.8*curl);
          float edge=1.-smoothstep(.59,1.,abs(p.x));
          float heat=.83-v*1.14+1.47*(n-.56)-pow(abs(p.x),3.)*.39;
          if(fire){
            float flame=smoothstep(.27,.43,heat);
            float core=smoothstep(.51,.94,heat);
            vec2 cells=vec2(q.x*3.+.7*sin(v*9.+t), (v-t*.43)*10.);
            vec2 dust=fract(cells)-.5;
            float spark=step(.925,hash(floor(cells)))*exp(-dot(dust*dust,vec2(220.,36.)));
            float smoke=smoothstep(.27,.79,n)*smoothstep(.21,.54,v);
            alpha=edge*(.8*flame+.14*smoothstep(-.09,.37,heat)+.16*smoke+spark);
            col=mix(vec3(.066,.047,.039),hue,smoothstep(-.12,.44,heat));
            col+=vec3(1.8,.62,.051)*core+vec3(2.,1.2,.28)*(spark+core*core*.42);
          }else{
            float wave=.5+.5*sin(v*19.+n*7.-t*3.);
            vec2 cells=vec2(st.x*8.+.19*sin(t+v*8.),v*8.-t*2.);
            cells.y+=hash(vec2(floor(cells.x),attr.y))*4.6;
            float id=hash(floor(cells)+attr.y);
            vec2 mote=fract(cells)-.5+.39*(vec2(id,hash(floor(cells)-attr.y))-.5);
            mote/=mix(.55,1.24,hash(floor(cells)+31.3));
            float r=length(mote);
            float glint=venom?(.3+.34*smoothstep(-.1,.08,mote.y))*(1.-smoothstep(.001,.044,abs(r-.122)))+
              .78*(1.-smoothstep(.017,.067,length(mote-vec2(-.057,.067)))):
              (1.-smoothstep(.105,.16,r))*smoothstep(.091,.147,length(mote-vec2(.052,.046)));
            glint*=step(.884,id);
            alpha=edge*(smoothstep(-.11,.56,heat)*(.24+.44*wave)*n+.91*glint);
            col=hue*(.36+n*n*1.32)+glint*(venom?vec3(.52,.95,.1):vec3(1.2,.91,.56));
          }
          alpha*=smoothstep(.012,.09,v)*(1.-smoothstep(.72,1.,v));
        }
        alpha*=1.-smoothstep(17.,34.,distanceToField);
        if(alpha<.006)discard;
        gl_FragColor=vec4(col,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// Four offset curtains and a bed of embers give the field volume
// from either side and from above. All nearby fields share one draw.
export function buildFields(objects){
  const positions=[],uv=[],attributes=[],indices=[];
  for(const o of objects){
    const kind=fieldKind(o);
    if(!kind)continue;
    const x=o.x-(o.w-1)/2,y=o.z*.5,z=o.y-(o.d-1)/2;
    const h=Math.min(2.1,Math.max(1.4,o.h*.5)),phase=(o.x*13+o.y*31)%71;
    for(let i=-1;i<4;i++){
      const start=positions.length/3,angle=i*Math.PI/4,offset=i%2?-.156:.173;
      for(const [s,t] of [[0,0],[1,0],[0,1],[1,1]]){
        const u=s-.5;
        if(i<0)positions.push(x+u*o.w,y+.04,z+(t-.5)*o.d);
        else positions.push(x+o.w*(u*Math.cos(angle)-offset*Math.sin(angle)),
          y-.04+t*h*(.92+.08*Math.cos(i*4)),z+o.d*(u*Math.sin(angle)+offset*Math.cos(angle)));
        uv.push(s,t);
        attributes.push(kind,phase+i*5.41,i,0);
      }
      indices.push(start,start+1,start+2,start+2,start+1,start+3);
    }
  }
  if(!indices.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('seed',new T.Float32BufferAttribute(attributes,4));
  g.setIndex(indices);
  const mesh=new T.Mesh(g,fieldMaterial());
  mesh.name='Spell fields';
  return mesh;
}
export function animateFields(time){
  if(material)material.uniforms.clock.value=time;
}
