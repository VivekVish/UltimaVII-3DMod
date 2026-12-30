import * as T from 'three';
import {distantProjection} from './distant-projection.js';

// Only shapes actually rooted in the terrain layer belong here. In
// particular, don't plant a second tree for raised tops or Emp platforms.
const widths=new Uint8Array(1024);
for(const id of [181,310,327,328,332,670,674,683])widths[id]=2;
widths[306]=3;
widths[453]=1;
widths[631]=4;
export const mappedTree=shape=>!!widths[shape];

// Besides the named trees, the Emp homes and one frame of the tall,
// multi-part trees have the same ivory trunk and blue crown.
export const isSilverleaf=(shape,frame)=>shape===674||shape===826||shape===683&&(frame&31)===0;

// The simplified crowns lose the individual blades and their emission.
// Retain the blue light through the transition, even at midnight.
export const silverleafGlow='vec3(.024,.18,.93)';

// Simplify each bough of the near tree into a folded, tapering spray.
// Using the actual joints preserves gaps, lean and the fork of each trunk
// from any bearing, including through a turn at the streaming boundary.
function crown({limbs,tips},pine){
  const pos=[],coverage=[],index=[];
  const p=(v,w)=>{
    pos.push(v.x,v.y,v.z);
    coverage.push(w);
  };
  const side=new T.Vector3(),up=new T.Vector3(0,1,0);
  for(const {path,radii} of limbs){
    const start=coverage.length;
    for(let j=0;j<path.length;j++){
      for(let i=0;i<4;i++){
        const v=path[j].clone();
        v.x+=Math.cos(i*Math.PI*.5)*radii[j];
        v.z+=Math.sin(i*Math.PI*.5)*radii[j];
        p(v,-1);
        if(j){
          const k=start+j*4+i,l=start+j*4+(i+1)%4;
          index.push(k,l,l-4,k,l-4,k-4);
        }
      }
    }
  }
  const at=(i,t)=>new T.Vector3(0,t,0).applyMatrix4(tips[i].matrix);
  const span=pine?9:20;
  for(let j=0;j<tips.length;j+=span){
    const end=Math.min(tips.length-1,j+span-1);
    const start=at(j,0),tip=at(end,.49);
    let center=start.clone().lerp(tip,.6);
    if(!pine){
      center.set(0,0,0);
      for(let i=j;i<=end;i++)center.add(at(i,.44));
      center.multiplyScalar(1/(end-j+1));
    }
    const s=pine?1.18-start.y*.08:.96;
    side.subVectors(tip,start).cross(up).normalize().multiplyScalar((pine?.8:1.02)*s);
    const k=coverage.length;
    const a=(pine?.58:.86)*s;
    p(center.clone().addScaledVector(up,a*(pine?.74:.9)),.02);
    p(center.clone().addScaledVector(up,-a),.01);
    p(center.clone().add(side).addScaledVector(up,-.14),.04);
    p(center.clone().sub(side).addScaledVector(up,-.16),.02);
    if(pine){
      p(start,.96);p(tip,.025);
      index.push(k+4,k,k+5,k+4,k+5,k+1,k+4,k+2,k+5,k+4,k+5,k+3);
    }else{
      const forward=side.cross(up);
      p(center.clone().add(forward),.4);p(center.clone().sub(forward),.4);
      for(const [l,r] of [[2,4],[4,3],[3,5],[5,2]]){
        index.push(k,k+l,k+r,k+1,k+l,k+r);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('coverage',new T.Float32BufferAttribute(coverage,1));
  g.setIndex(index);
  return g;
}

export function woodland(background,uniforms,read,plant,farTrees){
  if(!read||!background.isScene)return ()=>{farTrees.value=0;};
  uniforms.landVisibility??={value:1};
  const material=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,transparent:true,forceSinglePass:true,
    vertexShader:`
      attribute float coverage,silverleaf;
      varying float density,fade,silver;
      varying vec3 point,albedo;
      ${distantProjection}
      void main(){
        point=(instanceMatrix*vec4(position,1.)).xyz;
        vec2 d=abs(instanceMatrix[3].xz-cameraPosition.xz);
        float range=length(d);
        fade=smoothstep(33.,44.,range)*(1.-smoothstep(84.,114.,range));
        density=coverage;
        silver=silverleaf;
        albedo=instanceColor;
        gl_Position=projectDistant(point);
      }`,
    fragmentShader:`
      varying float density,fade,silver;
      varying vec3 point,albedo;
      uniform sampler2D noiseTex;
      uniform vec3 haze,sun;
      uniform float day,overcast,horizonFog,landVisibility;
      void main(){
        if(fade<.01)discard;
        float grain=texture2D(noiseTex,(point.xz+point.y*vec2(.67,-.8))/31.).r;
        vec3 norm=normalize(cross(dFdx(point),dFdy(point)));
        float gaps=texture2D(noiseTex,(point.zx-point.y*vec2(.43,.77))/81.).r;
        if(density>=0.&&grain*.74+gaps*.58+density*.46<.79)discard;
        float d=length(point.xz-cameraPosition.xz);
        float warm=max(0.,dot(normalize(point-cameraPosition),sun));
        float light=(.12+.88*day)*(.17+.72*grain+.4*smoothstep(1.,9.,point.y));
        vec3 color=density<0.?vec3(.075,.052,.045):albedo*vec3(.092,.149,.094);
        if(silver>.5)color=density<0.?vec3(.88,.88,.94):vec3(.027,.12,.38);
        float shade=(.54+.83*max(dot(norm,sun),-.36))*(.74+gaps*.6);
        color*=light*vec3(1.+warm*.32,1.,.94)*shade;
        if(silver>.5&&density>=0.)color+=${silverleafGlow}*(.32+.96*grain);
        float mist=.18+.42*smoothstep(32.,105.,d);
        vec3 air=mix(haze,vec3(.23,.33,.42)*(.06+.94*day),.38);
        float weather=landVisibility*(1.-max(horizonFog,.82*overcast));
        gl_FragColor=vec4(mix(color,air,mist),fade*weather*smoothstep(-.08,.94,point.y));
        #include <colorspace_fragment>
      }`
  });
  const stand=new T.Group();
  background.add(stand);
  const batches=new Map(),placement=new T.Object3D(),packed=read.packed??read;
  let lastX=-1000,lastZ=-1000;
  return state=>{
    farTrees.value=state.map?0:uniforms.landVisibility.value;
    stand.visible=farTrees.value>0;
    if(!stand.visible)return;
    const {x,y}=state;
    if(Math.max(Math.abs(x-lastX),Math.abs(y-lastZ))<8)return;
    lastX=x;lastZ=y;
    for(const m of batches.values())m.count=0;
    for(let dy=-126;dy<=126;dy++){
      const half=Math.floor(Math.sqrt(126*126-dy*dy));
      for(let dx=-half;dx<=half;dx++){
        if(dx*dx+dy*dy<15*15)continue;
        const px=x+dx,py=y+dy;
        if(px<0||py<0||px>=3072||py>=3072)continue;
        const tile=packed(px,py),shape=tile&1023,w=widths[shape];
        if(!w)continue;
        const {tree,pine,tint,silver}=plant({shape,frame:tile>>10,w,d:w,name:'tree',x:px,y:py,z:0},placement);
        let mesh=batches.get(tree);
        if(!mesh){
          mesh=new T.InstancedMesh(crown(tree,pine),material,512);
          mesh.geometry.setAttribute('silverleaf',new T.InstancedBufferAttribute(new Float32Array(512),1));
          mesh.count=0;
          mesh.frustumCulled=false;
          mesh.renderOrder=-1;
          batches.set(tree,mesh);
          stand.add(mesh);
        }
        if(mesh.count===mesh.instanceMatrix.count){
          const larger=new T.InstancedMesh(mesh.geometry,material,mesh.count*2);
          larger.count=mesh.count;larger.frustumCulled=false;larger.renderOrder=-1;
          larger.instanceMatrix.array.set(mesh.instanceMatrix.array);
          larger.setColorAt(0,tint);
          larger.instanceColor.array.set(mesh.instanceColor.array);
          const flags=new T.InstancedBufferAttribute(new Float32Array(mesh.count*2),1);
          flags.array.set(mesh.geometry.attributes.silverleaf.array);
          larger.geometry.setAttribute('silverleaf',flags);
          stand.remove(mesh);mesh.dispose();
          stand.add(larger);batches.set(tree,larger);mesh=larger;
        }
        const n=mesh.count++;
        mesh.setMatrixAt(n,placement.matrix);
        mesh.setColorAt(n,tint);
        mesh.geometry.attributes.silverleaf.setX(n,+silver);
      }
    }
    for(const mesh of batches.values()){
      mesh.visible=mesh.count>0;
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
      mesh.geometry.attributes.silverleaf.needsUpdate=true;
    }
  };
}
