import * as T from 'three';

// Blue lights trace the edge of a learned crossing. Keep the center
// open so movement, creatures and signs remain visible beyond it.
export function crossingGuide(scene,reduced){
  let veil;
  const clock={value:0},strength={value:0};
  function build(){
    const geometry=new T.PlaneGeometry(3.7,3.4,32,12);
    const material=new T.ShaderMaterial({
      uniforms:{clock,strength},side:T.DoubleSide,transparent:true,
      depthWrite:false,blending:T.AdditiveBlending,forceSinglePass:true,
      vertexShader:`
        varying vec2 p;
        void main(){
          p=vec2(position.x,position.y+1.7);
          vec3 v=vec3(p,.115*p.x*p.x-.08*sin(1.6*p.y));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
        }`,
      fragmentShader:`
        varying vec2 p;
        uniform float clock,strength;
        void main(){
          vec2 q=vec2(p.x,max(0.,p.y-1.04)*.81);
          float a=atan(p.x,max(.0001,q.y));
          float d=length(q)-1.24;
          float t=clock*.96;
          float wave=sin(6.*a+2.*p.y-t);
          float f=d+.046*wave;
          float h=(1.-smoothstep(2.8,3.38,p.y))*smoothstep(0.,.1,p.y);
          h*=1.-smoothstep(1.37,1.84,abs(p.x));
          float glow=.15*exp(-9.*abs(f))+.04*exp(-3.*abs(d));
          float thread=exp(-94.*abs(f))*.5+exp(-108.*abs(d-.068*wave))*.44;
          float light=glow+thread*(.63+.29*wave);
          float base=exp(-14.*abs(p.y-.052))*(1.-smoothstep(1.,1.62,abs(p.x)));
          for(int i=0;i<3;i++){
            float layer=float(i);
            vec2 field=vec2(p.x*8.+.4*sin(t+p.y*4.+layer),p.y*4.-t*(.78+.33*layer));
            field+=layer*13.74;
            vec2 cell=floor(field);
            float hash=fract(sin(dot(cell,vec2(34.41,73.37)))*921.57);
            vec2 center=.29+.42*fract(vec2(hash*13.8,hash*20.3));
            float spark=length(fract(field)-center);
            light+=step(.71,hash)*exp(-14.*spark)*exp(-3.6*abs(d))*(.7+.3*sin(t+hash*9.));
          }
          vec3 tint=mix(vec3(.2,.65,1.),vec3(.75,1.,1.),min(1.,thread+base));
          gl_FragColor=vec4(tint,strength*h*(light+.46*base));
        }`
    });
    const mesh=new T.Mesh(geometry,material);
    mesh.name='Remembered crossing';
    scene.add(mesh);
    return mesh;
  }
  return (leg,foot,time)=>{
    if(veil)veil.visible=false;
    if(leg?.name!=='Hidden crossing')return;
    // The guide stops one step before the hidden trigger. Set the arch
    // just inside the field to keep its outline in view at that distance.
    const depth=leg.y-2.2*Math.cos(leg.turn);
    const d=Math.hypot(foot.x-leg.x,foot.z-depth);
    if(d>=14)return;
    veil??=build();
    veil.visible=true;
    veil.rotation.y=-leg.turn;
    veil.position.set(leg.x,0,depth);
    strength.value=(1-T.MathUtils.smoothstep(d,7,14))*T.MathUtils.smoothstep(d,.18,.86);
    clock.value=reduced.matches?0:time;
  };
}
