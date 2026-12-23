import * as T from 'three';

// A single sword fern blade. Following each pair of leaflets outwards
// from the rib gives us fine serrations and veins without hundreds of
// little triangles per frond. Keep colour in the cutouts for the mipmaps.
function frondMap(){
  const w=128,h=512,pixels=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const t=(y+.5)/h,u=(x+.5)/w*2-1,r=Math.abs(u);
    const centre=.19+.025*(u<0?1:0);
    const s=(t-centre)*23;
    const rib=r<.039-.031*t;
    let light=rib?1.24:.84,solid=rib;
    for(let i=Math.max(0,Math.floor(s)-3);i<=Math.min(17,Math.ceil(s));i++){
      const f=i/18;
      const span=(.51+.51*Math.sin(.3+f*3.1))*(1-.69*f*f);
      const q=r/span;
      if(q>1)continue;
      const bend=q*(.39+f)+q*q*(.57+.32*Math.sin(i*4.3+u));
      const d=s-i-bend;
      const width=(.53-.24*f)*Math.sqrt(1-q)*(.79+.35*Math.sin(q*3.9)+.09*Math.cos(q*57));
      if(Math.abs(d)>width)continue;
      solid=true;
      light=.62+.26*q+.16*d+.08*Math.sin(i*2.1)+.07*Math.sin(60*q-6*Math.abs(d));
      if(Math.abs(d)<width*.095)light+=.24;
    }
    const k=(y*w+x)*4;
    pixels[k]=Math.min(255,196*light);
    pixels[k+1]=Math.min(255,209*light);
    pixels[k+2]=Math.min(255,146*light);
    pixels[k+3]=solid?255:0;
  }
  const map=new T.DataTexture(pixels,w,h);
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.anisotropy=4;
  map.needsUpdate=true;
  return map;
}

// Older, wider fronds bow back towards the earth. The new ones stand
// up inside them. Each curved strip twists about its own growth axis.
function crown(){
  const positions=[],uv=[],colors=[],indices=[];
  for(let i=0;i<8;i++){
    const angle=i*2.4,x=Math.cos(angle),z=Math.sin(angle),age=i/7;
    const reach=.27+.61*age+.075*Math.sin(i*5);
    const rise=.64+.11*Math.cos(i*3.7);
    for(let j=0;j<=4;j++){
      const t=j/4,k=positions.length/3;
      const r=.02+reach*t*(.62+.38*t);
      const y=rise*t*(1.88-.88*t)-.45*t*t*age*age-.014;
      const light=(.36+.78*t)*(1.08-.33*age);
      for(const edge of [-1,1]){
        const across=edge*(.095+.073*age)*Math.min(1,t*4+.1);
        const curl=across*Math.sin(i*2.1+t*3.2)*.54;
        positions.push(x*r-z*across,y+curl,z*r+x*across);
        uv.push(edge===1?1:0,t);
        colors.push(light*(.6+.53*age+.31*t),light,light*(1.13-.42*t));
      }
      if(j)indices.push(k-2,k-1,k,k,k-1,k+1);
    }
  }
  const shape=new T.BufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

let geometry,material,depth;
function leaves(clock,windStrength){
  const leaf=new T.MeshLambertMaterial({
    map:frondMap(),vertexColors:true,side:T.DoubleSide,alphaTest:.39
  });
  depth=new T.MeshDepthMaterial({
    depthPacking:T.RGBADepthPacking,map:leaf.map,alphaTest:leaf.alphaTest,side:T.DoubleSide
  });
  leaf.onBeforeCompile=depth.onBeforeCompile=function(shader){
    Object.assign(shader.uniforms,{clock,windStrength});
    shader.vertexShader='uniform float clock,windStrength;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 root=instanceMatrix[3].xz;
      float gust=sin(dot(root,vec2(.89,.39))+clock*1.78);
      float wave=sin(dot(position.xz,vec2(3.1,1.3))+clock*3.48);
      transformed+=transpose(mat3(instanceMatrix))*vec3(.032,0.,.013)*uv.y*uv.y*(gust+.28*wave)*windStrength;
      // Disappear gradually before the 8-tile ground refresh can
      // unload a colony. Keep every plant rooted at its world anchor.
      ${this===leaf?'transformed*=1.-smoothstep(22.,30.,distance(root,cameraPosition.xz));':''}`);
    if(this===depth)return;
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal*=faceDirection;');
  };
  return leaf;
}

// Follow the original evergreen cover, including its clearances around
// roads, objects and Emp structures. Leave gaps of bare needles and soil
// between colonies. A second field sets the local mix of fresh and old growth.
export function fernSite(beds,x,z,pine,rnd){
  const bank=.5+.29*Math.sin(x*.83+z*.35)+.21*Math.sin(z*.94-x*.31);
  if(rnd()>(.04+.71*bank)*Math.min(1,pine*3))return;
  const age=Math.sin(x*.41+z*.23)+.56*Math.cos(z*.54-x*.24)+.43*rnd();
  const color=age>1.53?0xb69456:age>.73?0x859950:age>-.15?0x708c51:0x568054;
  const size=(.43+.6*bank)*(.79+.37*rnd());
  beds.push({x:x+.8*rnd()-.4,z:z+.8*rnd()-.4,yaw:rnd()*Math.PI*2,size,color});
}

export function fernBeds(group,beds,clock,windStrength){
  if(!beds.length)return;
  geometry??=crown();
  material??=leaves(clock,windStrength);
  const mesh=new T.InstancedMesh(geometry,material,beds.length);
  mesh.name='Sword ferns';
  const plant=new T.Object3D(),tint=new T.Color();
  beds.forEach(({x,z,size,color,yaw},i)=>{
    plant.position.set(x,0,z);
    plant.rotation.y=yaw;
    plant.scale.set(size,size*(.88+.18*Math.cos(yaw)),size);
    plant.updateMatrix();
    mesh.setMatrixAt(i,plant.matrix);
    mesh.setColorAt(i,tint.set(color));
  });
  mesh.customDepthMaterial=depth;
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
}
