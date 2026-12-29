// Seeded plasma noise for the Guardian's introduction.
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
`
