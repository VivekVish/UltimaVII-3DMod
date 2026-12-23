import * as T from 'three';
import {sculptFace} from './people-identity.js';
import {maneSurface} from './avatar-mane.js';

const {PI,sin,cos,abs}=Math;
const {smoothstep}=T.MathUtils;

// Fur rises above the neck at the sides and across the shoulder blades.
// Tuck only the old beard and throat inside the replacement bust.
export function royalCollar(geometry){
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(y<.594||y>.74)continue;
    const front=smoothstep(z,.104,.17);
    const f=smoothstep(y,.68-.084*front,.716-.062*front)
      *(1-smoothstep(abs(x),.069,.092))*smoothstep(z,-.026,.03);
    p.setXYZ(i,x*(1-.5*f),y-.039*f,z+(.081-z)*f);
  }
}

// Fit the speaking bust before the jaw is split. Keep both the lip seam
// and the centres of the eyes in the portrait's native coordinates.
export function britishFace(geometry,material,spec){
  sculptFace(geometry,spec,[
    [.63,-.39,.57,.65,.124,0,.051,0], // high cheekbones
    [.66,-1.05,.57,.84,.04,0,.02,0],
    [0,-1.64,1.18,.69,-.181,-.016,.029,0], // tapered beard
    [.47,.01,.45,.36,-.043,0,-.029,.067],
    [.398,.265,.53,.246,-.037,-.031,.063,0],
    [0,-.27,.36,.562,-.161,0,.082,0],
    [0,-.57,.38,.32,-.08,0,.037,0],
    [0,-1,.694,.288,.072,0,.026,0]
  ]);
  // Let the original hairs and skin show through the russet beard.
  material.customProgramCacheKey=()=>'british-beard';
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 royalPos;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n royalPos=position;');
    s.fragmentShader='varying vec3 royalPos;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float x=abs(royalPos.x), y=royalPos.y, z=royalPos.z;
      vec3 roots=diffuseColor.rgb;
      float dark=1.-smoothstep(.025,.165,roots.r);
      float hair=max(smoothstep(.39,.51,y),1.-smoothstep(.02,.25,z));
      float beard=1.-smoothstep(-.12,.012,y-.21*smoothstep(.235,.388,x));
      float lip=(1.-smoothstep(.087,.151,x))*(1.-smoothstep(.022,.063,abs(y+.196)));
      float cover=dark*max(hair,beard*(1.-lip));
      float salt=smoothstep(.23,.405,x+.028*sin(y*15.));
      vec3 russet=vec3(.038,.012,.004)+sqrt(roots.rgb)*vec3(1.19,.716,.305);
      russet+=salt*vec3(.026,.021,.014);
      float brow=smoothstep(.224,.28,y)*(1.-smoothstep(.316,.364,y));
      cover=max(cover,dark*brow*.48);
      diffuseColor.rgb=mix(roots,russet,cover);`);
  };
}

// Locks start inside the circlet, part around the ears, then curl out
// against the high collar. Use the same fibre atlas as the Avatar.
let mane;
function royalHair(portrait){
  if(!mane){
    mane=maneSurface();
    mane.color.setHex(0xb77940);
  }
  const pos=[],normals=[],fibre=[],uv=[],rgb=[],indices=[];
  let seed=231;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const steps=20;
  for(const k of [-1,1])for(const count of [18,26,19]){
    for(let i=0;i<count;i++){
      const u=(i+random()*.55)/count;
      const base=count===18,edge=count===19,phase=random()*2*PI;
      const lane=edge?1+Math.floor(6*random()):0;
      const length=1.13+.137*random()+.055*sin(15*u)-.035*(1-smoothstep(u,0,.23));
      const width=edge?.034+.055*random():base?.163:.088+.063*random();
      const tone=(.87+.64*random())*(edge?1.48:base?.72:1);
      const curve=[];
      for(let j=0;j<=10;j++){
        const t=j/10,wave=sin(9*t+6*u+phase*.64);
        const tip=smoothstep(t,.67,1),turn=smoothstep(t,.02,.39);
        const ear=smoothstep(t,.03,.255)*(1-smoothstep(t,.55,.8));
        const part=(.761*ear+.154*turn-.163*tip)*(1-smoothstep(u,0,.62));
        const a=1.158+2.049*u+part+.064*wave;
        const r=.907+.119*turn-.096*tip+.062*wave*turn+(edge?.054:base?-.14:0);
        curve.push(new T.Vector3(
          k*(.534*r+.032*tip)*sin(a),.539-length*t,-.06+.605*r*cos(a)+.077*tip));
      }
      const path=new T.CatmullRomCurve3(curve);
      for(let j=0;j<=steps;j++){
        const t=j/steps,p=path.getPoint(t),tangent=path.getTangent(t);
        const out=new T.Vector3(p.x,0,p.z+.06).normalize();
        const side=new T.Vector3().crossVectors(out,tangent).normalize();
        const r=width*(1-.88*smoothstep(t,.79,1));
        const v=tone*(.66+.38*smoothstep(t,.07,.3))*(.85+.15*cos(t*14+phase));
        for(let s=-1;s<=1;s++){
          const q=p.clone().addScaledVector(side,r*s).addScaledVector(out,r*.21*(1-s*s));
          pos.push(q.x,q.y,q.z);
          const n=out.clone().addScaledVector(side,s*.24).normalize();
          normals.push(n.x,n.y,n.z);
          fibre.push(tangent.x,tangent.y,tangent.z);
          uv.push((lane+.5+s*.485)/8,t);
          rgb.push(v,v,v,1-.34*abs(s));
          if(j&&s>-1){
            const b=pos.length/3-1;
            indices.push(b-4,b-3,b-1,b-3,b,b-1);
          }
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  for(const [key,values,size] of [['position',pos,3],['normal',normals,3],['color',rgb,4],['uv',uv,2],['fibre',fibre,3]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(values,size));
  geometry.setIndex(indices);
  const locks=new T.Mesh(geometry,mane);
  locks.name='Royal locks';
  locks.receiveShadow=true;
  portrait.add(locks);
  return locks;
}

const gold=new T.MeshStandardMaterial({vertexColors:true,roughness:.31,metalness:.51,side:T.DoubleSide});

// The king's portrait in faces.vga has a broad gold circlet with blue
// stones. Build the rolled edges, points and settings in one draw call.
export function royalCrown(portrait){
  const pos=[],rgb=[],indices=[];
  const plate=new T.Color(0xeab052),light=new T.Color(0xffdf88),shade=new T.Color(0x804420);
  const sapphire=new T.Color(0x21459c);
  function strip(n,profile,point){
    const start=pos.length/3;
    for(let j=0;j<profile.length;j++){
      const [h,r,color]=profile[j];
      for(let i=0;i<n;i++){
        const [x,y,z,v=1]=point(2*PI*i/n,h,r);
        pos.push(x,y,z);
        rgb.push(color.r*v,color.g*v,color.b*v);
        if(j){
          const a=start+n*j+i,b=start+n*j+(i+1)%n;
          indices.push(a-n,b-n,a,b-n,b,a);
        }
      }
    }
  }
  function band(a,h,r){
    const peak=(.5+.5*cos(8*a))**3;
    const y=.399+.099*cos(a)+h+Math.max(0,(h-.187)/.142)*.197*peak;
    const width=r+.075*h+.044*peak*Math.max(0,h-.2);
    const gleam=.96+.055*sin(42*a+11*h)+.036*cos(93*a-5*h);
    return [(width+.538)*sin(a),y,(width+.62)*cos(a)-.063,gleam];
  }
  strip(192,[
    [.006,-.087,shade],[-.004,-.003,plate],[.004,.013,light],[.018,.015,light],
    [.029,.004,shade],[.042,.008,plate],[.049,.003,light],[.056,0,shade],
    [.085,.001,plate],[.167,.004,plate],[.239,.001,plate],[.274,0,shade],
    [.282,.008,light],[.299,.007,plate],[.311,.001,shade],[.316,.011,light],
    [.329,0,light],[.331,-.023,plate],[.317,-.034,shade],[.008,-.035,shade]
  ],band);
  for(let i=0;i<16;i++){
    const a=i*PI/8,stone=i%2===0;
    const [x,y,z]=band(a,stone?.197:.147,.004);
    const size=i===0?1.18:1;
    const set=(b,h,r)=>{
      const dx=r*sin(b)*size;
      return [x+h*sin(a)+dx*cos(a),y-r*cos(b)*size*(stone?1.26:1),z+h*cos(a)-dx*sin(a),
        stone?.93+.12*cos(3*b)+.13*sin(5*b):1];
    };
    if(stone)strip(12,[
      [-.019,.106,shade],[.01,.104,plate],[.018,.096,light],[.023,.086,shade],
      [.036,.08,light],[.038,.07,light],[.03,.068,shade],[.034,.066,sapphire],
      [.063,.041,sapphire],[.064,.001,sapphire]
    ],set);
    else strip(8,[[-.014,.038,shade],[.012,.035,plate],[.032,.02,light],[.037,.001,light]],set);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const crown=new T.Mesh(geometry,gold);
  crown.name='Crown of Lord British';
  crown.castShadow=crown.receiveShadow=true;
  portrait.add(crown);
  return [crown,royalHair(portrait)];
}
