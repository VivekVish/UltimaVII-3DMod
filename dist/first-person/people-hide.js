import * as T from 'three';

// Keep the coat in bind space. Shoulders can turn, ears can flick and
// muscles can flex without the hair or the pied markings swimming.
export const hide=new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
hide.onBeforeCompile=shader=>{
  const varying='varying vec4 pelt;\n';
  shader.vertexShader=varying+`
    attribute float hair;
    #ifndef USE_SKINNING
      attribute vec3 coatPosition;
    #endif
  `+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    #ifdef USE_SKINNING
      pelt=vec4(position,hair);
    #else
      pelt=vec4(coatPosition,hair);
    #endif
  `);
  shader.fragmentShader=varying+`
    float tufts(vec2 p){
      vec2 i=floor(p),w=fract(p);
      w=w*w*(3.-2.*w);
      vec4 x=fract((i.x+vec4(0.,1.,0.,1.))*.1031);
      vec4 y=fract((i.y+vec4(0.,0.,1.,1.))*.1739);
      vec4 h=x*(y+33.33)+y*(x+31.8)+x*(x+17.);
      vec4 u=fract((x+y+2.*h)*(x+h));
      return mix(mix(u.x,u.y,w.x),mix(u.z,u.w,w.x),w.y)-.5;
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(pelt.w>.0){
      vec3 q=pelt.xyz;
      vec2 uv=vec2(q.z+.58*q.x,q.y+.13*q.x);
      float swirls=tufts(uv*6.);
      vec2 scalp=vec2(q.z*15.+q.x*11.,q.y*16.);
      float mottling=tufts(scalp)+.53*tufts(scalp*2.4);
      if(pelt.w>2.){
        // White saddles and flanks with irregular chestnut islands.
        vec2 v=vec2(q.z*1.4+q.x*.78,q.y*1.52);
        float patches=tufts(v*1.83+pelt.w)+.4*tufts(v*3.3)+.135*swirls+.09*mottling;
        float blend=max(.018,fwidth(patches));
        float white=smoothstep(-blend,blend,patches+.045+max(.0,.87-q.y)*.86);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.76,.61)*(.51+.62*diffuseColor.r),white);
      }
      vec2 f=vec2(q.y*296.+q.x*157.+swirls*24.+sin(uv.x*6.)*16.,q.z*112.+q.x*58.);
      float radius=length(fwidth(f));
      float cover=tufts(f*.44)*(1.-smoothstep(.92,2.1,radius));
      float guard=tufts(f*1.9)*(1.-smoothstep(.24,.78,radius));
      diffuseColor.rgb*=max(.25,1.+min(pelt.w,1.)*(.13*swirls+.125*mottling+.42*cover+.69*guard));
    }
  `);
};

// All sections are in thousandths of a tile. Each elliptical ring lies in
// the plane normal to the spine. Interpolate bone weights across the
// joins, especially the withers, the throatlatch and the lower legs.
export function hideMesh(){
  const bones=[],vertices=[],colors=[],joints=[],weights=[],triangles=[],hair=[];
  const axis=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),point=new T.Vector3();
  const tint=new T.Color();
  function bone(name,parent,x=0,y=0,z=0){
    const b=new T.Bone();
    b.name=name;b.userData.index=bones.length;
    b.userData.bind=new T.Vector3(x,y,z).multiplyScalar(.001);
    b.position.copy(b.userData.bind);
    if(parent){parent.add(b);b.position.sub(parent.userData.bind);}
    bones.push(b);
    return b;
  }
  // Section [x, y, z, width, depth, light, joint, secondary joint, weight].
  function tube(color,base,rows,n=12,fur=1){
    const first=vertices.length/3;
    for(let i=0;i<rows.length;i++){
      const [x,y,z,w,h=w,light=1,j=base,k=j,m=0]=rows[i];
      const a=rows[Math.max(i-1,0)],b=rows[Math.min(i+1,rows.length-1)];
      axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      if(!i)u.set(1,0,0);
      if(Math.abs(u.dot(axis))>.998)u.set(0,1,0);
      v.crossVectors(axis,u).normalize();u.crossVectors(v,axis).normalize();
      for(let r=0;r<n;r++){
        const theta=2*Math.PI*r/n,du=Math.cos(theta),dv=Math.sin(theta);
        point.set(x,y,z).addScaledVector(u,w*du).addScaledVector(v,h*dv);
        vertices.push(point.x*.001,point.y*.001,point.z*.001);
        tint.setHex(typeof color==='function'?color(point,du,dv,i):color);
        const shade=light*(1+.11*(u.y*du+v.y*dv));
        colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
        joints.push(j.userData.index,k.userData.index,0,0);weights.push(1-m,m,0,0);
        hair.push(fur);
        if(!i)continue;
        const p=first+(i-1)*n+r,q=r===n-1?p+1-n:p+1;
        triangles.push(p,q,p+n,q,q+n,p+n);
      }
    }
    const end=first+(rows.length-1)*n;
    for(let i=1;i<n-1;i++)triangles.push(first,first+i+1,first+i,end,end+i,end+i+1);
  }
  function bulb(color,j,x,y,z,w,h,d,n=10,fur=1){
    const rows=[];
    for(let i=-3;i<=3;i++){
      const a=i*.51;
      rows.push([x,y+h*Math.sin(a),z,w*Math.cos(a),d*Math.cos(a),1+.14*Math.sin(a)]);
    }
    tube(color,j,rows,n,fur);
  }
  function finish(scale){
    const g=new T.BufferGeometry();
    g.setIndex(triangles);
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    g.setAttribute('hair',new T.Float32BufferAttribute(hair,1));
    g.computeVertexNormals();
    const mesh=new T.SkinnedMesh(g,hide),group=new T.Group();
    mesh.add(bones[0]);mesh.bind(new T.Skeleton(bones));mesh.scale.setScalar(scale);
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1.03,0),2.86);
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    group.userData.dispose=()=>{mesh.skeleton.dispose();g.dispose();};
    return group;
  }
  return {bone,tube,bulb,finish};
}
