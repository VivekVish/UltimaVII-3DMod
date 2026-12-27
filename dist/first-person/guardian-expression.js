// Both films use the same portrait coordinates, eyelids, teeth and
// incandescent material. They supply their own geometry and skin lighting.
export function guardianGrain() {
  let seed = 59137
  const noise = new Uint8Array(256*256*4)
  for (let i = 0; i < noise.length; ++i) {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0
    noise[i] = seed >>> 24
  }
  return noise
}

export const grainNoise = `
float sat(float x) {return clamp(x,0.,1.);}
float sq(float x) {return x*x;}
float bell(vec2 p) {return exp(-dot(p,p));}
float bump(float x) {return exp(-x*x);}
float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
vec4 noise4(vec2 p) {
  vec2 a=floor(p), b=fract(p);
  return textureLod(grain,(a+b*b*(3.-2.*b)+.5)/256.,0.);
}
float n(vec2 p) {return noise4(p).r;}
const mat2 turn=mat2(.8,.6,-.6,.8);
float mist(vec2 p) {
  float f=0.;
  float amp=.5;
  for(int i=0;i<6;i++){
    f+=amp*n(p);
    p=2.07*turn*p+14.33;
    amp*=.5;
  }
  return f;
}
float flicker() {return .89+.06*sin(t*4.)+.05*sin(13.5*t)+.035*sin(24.1*t);}
`

export const mineralGrain = `
// Broken mineral grain, with fine, branching fissures along cell edges.
vec2 mineralCells(vec2 p) {
  vec2 cell=floor(p), f=fract(p);
  float d1=4., d2=4.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y);
    vec2 seed=textureLod(grain,(cell+g+.5)/256.,0.).zw;
    vec2 delta=g+.09+.82*seed-f;
    float d=dot(delta,delta);
    d2=min(d2,max(d,d1));
    d1=min(d1,d);
  }
  return vec2(sqrt(d1),sqrt(d2)-sqrt(d1));
}
`

export const enamel = `
// Two uneven, staggered rows of dark enamel lit from inside the throat.
vec3 teeth(vec3 fire, vec2 p, float side, float heat) {
  float x=p.x+side*.84+.42*sin(p.x*.45)+.16*sin(p.x*1.6+side);
  float id=floor(x/7.3);
  float seed=hash(vec2(id,side));
  float a=abs(x/7.3-id-.5)*2.;
  float depth=side*p.y;
  float fang=bump((abs(id+.5)-2.5)*1.5);
  float len=5.+seed*3.6+4.2*fang;
  float contour=len*(1.-pow(a,1.5+.7*seed)*(.36+.47*fang))-depth-.8*n(p*.69);
  float coverage=min(contour,(1.-a)*3.65-.14-.06*depth);
  float edge=exp(-max(0.,coverage)*2.);
  vec3 enamel=vec3(.055,.002,.009)+vec3(.25,.019,.009)*sat(.8-.65*a+.24*n(p*.5))*heat;
  enamel+=heat*vec3(1.,.19,.015)*(.79*edge+.04*depth+.067*noise4(p*3.).x);
  enamel+=vec3(.15,.056,.044)*bump((a-.55)*7.)*seed;
  return mix(fire,enamel,smoothstep(-.17,.17,coverage));
}
`

export const expressionLayout = `
  float a=abs(p.x);
  float y=p.y;
  float lid=eyes.x;
  float brow=eyes.y;
  float grin=mouth.y;
  float jaw=mouth.x;
  float width=20.+mouth.z*.44;
  float arch=pow(sat(1.-pow(a/width,2.65)),.74);
  float line=20.3+.0012*a*a+.16*sin(p.x*.43)+.12*sin(p.x*.72);
  float top=line-arch*(.76*mouth.w+2.2*grin)-1.1*grin*bump(a/7.);
  float bottom=line+arch*(.65*jaw+6.*grin+.06)+grin*1.5*bump(a/14.);
  float lip=min(min(y-top,bottom-y),width-a);
  float socket=bell(vec2((a-25.)/20.,(y+24.8)/9.));
  vec2 o=vec2(a-24.5,y+25.3);
  float floorY=6.65-sq(o.x/4.25)-.065*o.x;
  float edgeY=-(4.9+1.82*brow)-(.27-.17*brow)*o.x+.014*sq(o.x);
  float orb=length(o*vec2(.90,1.)) - 9.6;
  float eyeEdge=min(-orb,min(floorY-o.y,o.y-mix(floorY,edgeY,lid)));
  float iris=bell((o-vec2(0.,eyes.z*3.3))*vec2(.112,.16));
  float light=flicker();
`

export const skinRelief = `
  vec2 rock=uv*vec2(1.+.22*sq(uv.x/60.),1.+.12*sq(uv.y/77.));
  vec2 warp=noise4(rock*.22).xy+.35*noise4(rock*.7).xy+.08*noise4(rock*2.74).xy;
  vec2 cell=mineralCells(rock*.074+.23*warp);
  vec2 small=mineralCells(rock*.38+.25*warp);
  float rough=mist(rock*.37);
  float dust=n(rock*4.7);
  float pores=n(rock*1.9);
  float split=(1.-smoothstep(.002,.034,cell.y))*smoothstep(.27,.64,n(rock*.113));
  float micro=(1.-smoothstep(.007,.15,small.y))*rough;
  float wrinkle=abs(a-4.2-.36*(-33.-y));
  float fold=bump(wrinkle*.88)*bump((y+37.)/8.);
  float crease=bump((y+50.+.096*a+.0018*a*a+.25*warp.x)*1.37)*bump(a/30.);
  float lids=bump((eyeEdge+1.5)/1.15)*bump(o.x/14.);
  float lower=bump((floorY+3.6-o.y)*1.02)*bump(o.x/12.);
  float bag=bump((floorY+6.2-o.y)*.70)*bump(o.x/10.);
  float rim=bump((lip+1.)/1.24);
  float h=.23*rough+.042*pores+.014*dust-.12*split-.038*micro-.18*fold-.12*crease+.57*lids+.45*rim-.3*lower+.24*bag;
`

export const innerLight = `
  float nostril=bell(vec2((a-7.8)/3.,(y+5.6-.24*(a-8.))/1.47));
  c*=1.-.97*nostril;
  c*=1.-.42*bell(vec2(a/12.,(y+1.)/4.5));

  // Eyes act as two light sources, with a bright core, molten outer
  // surface, and reflected light on the lower lid and cheek.
  float e=smoothstep(.0,.23,lid);
  float halo=bell(o/vec2(16.,10.))*lid;
  c*=1.-.66*socket-.12*lower;
  c+=vec3(.98,.091,.004)*halo*(.47+.76*lids)*light;
  c+=vec3(.49,.053,.004)*lid*bell(o/vec2(25.,17.))*sat(-N.y+.08+.32*abs(N.x));
  c*=1.-.25*lower;
  vec3 eye=vec3(1.,.032,.006)+vec3(1.,1.12,.43)*pow(iris,1.36)*light;
  eye+=vec3(.22,.23,.12)*smoothstep(.19,.73,iris)*mist(o*.75+vec2(0.,t*1.9));
  c=mix(c,eye,smoothstep(-.19,.19,eyeEdge)*e);
  c+=vec3(1.,.44,.018)*iris*lid*.44;
  c+=vec3(.64,.155,.02)*lid*light*bell(o/vec2(43.,.39))*.26;

  // The inner light follows the installed mouth shapes. Close the lips
  // over the teeth between words, leaving a thin dark seam.
  float heat=sat(grin*2.9);
  float glow=bump((y-mix(top,bottom,.5))/15.)*bump(a/34.)*heat;
  c*=1.-.90*bump((lip+.14)/.57)*(1.-smoothstep(width-4.,width+1.,a));
  c+=vec3(1.,.077,.012)*(glow*.32+heat*.32*rim)*light;
  c*=1.-.66*bump((a-width)/4.)*bump((y-line)/3.6);
  if(lip>-.26 && heat>0.){
    vec2 f=vec2(p.x*.16,y*.22+2.*t);
    vec3 fire=vec3(.79,.007,.004)+vec3(.82,.54,.076)*(.38+.55*mist(f))*bump(a/23.)*light;
    fire=teeth(fire,vec2(p.x,y-line+4.5+mouth.w*.04),1.,heat);
    fire=teeth(fire,vec2(p.x,y-line-.67*jaw-7.-grin),-1.,heat);
    fire*=.36+.64*smoothstep(-.25,3.4,lip);
    fire+=vec3(.32,.035,.012)*bump(a/24.)*heat*light;
    c=mix(c,fire,smoothstep(-.26,.22,lip)*sat(grin*22.));
    c+=vec3(.88,.088,.009)*sat(grin*2.)*bump(lip*2.4)*.36;
  }
`
