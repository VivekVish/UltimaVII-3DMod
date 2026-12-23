import * as T from 'three';

const {PI,sin,cos}=Math;
const {smoothstep}=T.MathUtils;
const clock={value:0};
let geometry,material;

// Small workers, never the creatures the party can fight. One shared
// instanced mesh. Wingbeats are offset on the GPU, independent of speed.
function worker(){
  const pos=[],colors=[],indices=[],wing=[];
  const black=0x231411,fur=0x703911,gold=0xf4a82e;
  function vertex(x,y,z,color,flex=0){
    pos.push(x*.001,y*.001,z*.001);
    colors.push(...new T.Color(color).toArray());
    wing.push(flex);
  }
  for(const [z,r,hue] of [
    [-49,1,black],[-43,12,black],[-41,13,gold],[-34,17,gold],[-31,18,black],[-26,19,black],
    [-23,19,gold],[-17,18,gold],[-14,16,black],[-9,9,black],[-7,17,fur],[4,21,gold],
    [14,18,fur],[17,13,black],[23,16,black],[32,12,black],[35,2,black]]){
    const base=pos.length/3;
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      vertex(cos(a)*r,sin(a)*r+Math.min(z,0)*.17,z,hue);
      if(!base)continue;
      const b=base+i,c=base+(i+1)%8;
      indices.push(b-8,c-8,b,b,c-8,c);
    }
  }
  for(const side of [-1,1]){
    const i=pos.length/3;
    vertex(side*8,12,9,0x976c36);
    vertex(side*51,14,11,0xffedbf,1);
    vertex(side*56,15,-4,0xf9eee5,1);
    vertex(side*31,13,-17,0xa79372,.5);
    vertex(side*9,12,-6,0x55381e);
    indices.push(i,i+1,i+2,i,i+2,i+3,i,i+3,i+4);
  }
  geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('flex',new T.Float32BufferAttribute(wing,1));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.66});
  material.onBeforeCompile=s=>{
    s.uniforms.flightTime=clock;
    s.vertexShader='uniform float flightTime; attribute float flex;\n'+s.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float beat=sin(flightTime*68.+float(gl_InstanceID)*7.39);
        transformed.y+=flex*(.017+.031*beat);
        transformed.x*=1.-flex*beat*beat*.26;
      `);
  };
}

export function hiveWorkers(sites){
  if(!geometry)worker();
  const flock=new T.InstancedMesh(geometry,material,sites.length);
  flock.name='Hive workers';
  const transform=new T.Object3D();
  const p=transform.position;
  function fly(t,smoke){
    clock.value=t;
    for(let i=0;i<sites.length;i++){
      const {x,y,z,nx,nz,phase,foraging}=sites[i];
      const a=t*(1.48+.35*sin(phase))+phase;
      const distance=.57+.31*cos(a)+.18*sin(3*a);
      const d=.57*sin(a)+.15*cos(a*3.3);
      if(foraging)p.set(x+distance*nx*.29,y+.16+.11*sin(1.53*a),z-d*.37);
      else p.set(x+distance*nx+d*nz,y+.29*sin(1.53*a)+.064*sin(7*a),z+distance*nz-d*nx);
      // A few pause on the comb. Smoke sends the closest workers
      // back into their own cells until the cloud disperses.
      const rest=smoothstep(cos(.38*a),.7,.97);
      const retreat=Math.min(1,2.3*(smoke?.at(p)||0));
      const approach=foraging?rest:Math.max(rest,retreat);
      p.x+=(x-p.x)*approach;
      p.y+=(y-p.y)*approach;
      p.z+=(z-p.z)*approach;
      if(foraging){
        p.x+=.68*nx*retreat;
        p.y+=.48*retreat;
      }
      transform.rotation.set(.38*cos(1.53*a)-1.2*approach,
        Math.atan2(-nx,-nz)+1.28*cos(a)*(1-approach),.44*sin(2.1*a),'YXZ');
      transform.scale.setScalar((.88+.24*cos(phase))*(1-smoothstep(retreat,.42,1)));
      transform.updateMatrix();
      flock.setMatrixAt(i,transform.matrix);
    }
    flock.instanceMatrix.needsUpdate=true;
  }
  fly(0);
  flock.computeBoundingSphere();
  flock.boundingSphere.radius+=3;
  flock.onBeforeRender=(_,scene)=>{
    const smoke=scene.userData.smoke;
    fly(smoke?.time||0,smoke);
  };
  return flock;
}
