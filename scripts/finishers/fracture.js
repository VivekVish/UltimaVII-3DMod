import * as T from 'three'

const V = T.Vector3, Q = T.Quaternion
const {smoothstep, clamp} = T.MathUtils
const breakAt = .24

// Distort the boundaries of irregular stone cells in the original bind
// pose. The cracks therefore stay fixed as the blocks break free and spin.
function hotStone(original, clock, loose) {
  const material = original.clone()
  material.customProgramCacheKey = () => 'hammer-granite-' + loose
  material.onBeforeCompile = shader => {
    original.onBeforeCompile(shader)
    shader.uniforms.fractureTime = clock
    if (loose) shader.vertexShader = 'attribute vec3 blockPoint;\n' +
      shader.vertexShader.replace('granitePoint=position;', 'granitePoint=blockPoint;')
    shader.fragmentShader = `
      uniform float fractureTime;
      vec3 chipHash(vec3 p) {
        p = fract(p*vec3(.1031,.11369,.13787));
        p += dot(p,p.yzx + 19.19);
        return fract((p.xxy+p.yxx)*p.zyx);
      }
      float stoneSeam(vec3 p) {
        p += .048*sin(p.zxy*11.+p.yzx*5.)+.015*sin(p.yzx*29.-p.zxy*24.);
        vec3 cell = floor(p), f = fract(p);
        float near1 = 9., near2 = 9.;
        for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++) for(int c=-1;c<=1;c++) {
          vec3 j=vec3(float(a),float(b),float(c));
          vec3 diff=j + .11 + .78*chipHash(cell+j) - f;
          float d=dot(diff,diff);
          near2=min(near2,max(near1,d));
          near1=min(near1,d);
        }
        return sqrt(near2)-sqrt(near1);
      }
    ` + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      if (fractureTime >= 0. && fractureTime < 1.55) {
        vec3 q=granitePoint;
        float dist=length(q-vec3(0.,1.51,.288));
        float front=fractureTime*6.35+.17-dist+.026*sin(31.*q.x+23.*q.y);
        float heat=smoothstep(-.07,.11,front)*
          (1.-smoothstep(.38,1.45,fractureTime+.1*sin(q.y*24.+q.x*19.)));
        float seam=stoneSeam(q*4.4+vec3(1.29,4.23,1.19));
        float focus=exp(-5.7*dist)*(1.-smoothstep(.05,.32,fractureTime));
        float glint=1.-smoothstep(.006,.032+.022*heat,seam);
        float flare=1.+.9*exp(-5.*abs(front-.12));
        totalEmissiveRadiance+=heat*flare*(
            vec3(4.6,1.28,.105)*glint + vec3(1.85,.26,.008)*exp(-12.*seam)
            + vec3(4.8,1.54,.1)*focus);
      }
    `)
  }
  return material
}

// Each of the sculptor's closed profiles is an independent stone. Preserve
// the face as a unit, keep the toes and fingers with their respective joints
// and break the big central slab into four solid, capped wedges.
function fragments(skin, material) {
  const {attributes:{position, normal, color, skinIndex}, index} = skin.geometry
  const points = Array.from({length:position.count}, (_,i)=>({
    p:new V().fromBufferAttribute(position,i),
    n:new V().fromBufferAttribute(normal,i),
    c:new V().fromBufferAttribute(color,i)
  }))
  const pieces = new Map()
  const faces = index.array
  let last = -1, profile = -1
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i], b=faces[i+1], c=faces[i+2]
    if(Math.min(a,b,c)>last) profile++
    last=Math.max(last,a,b,c)
    const joint=skinIndex.getX(a)
    const key=[2,3,6,9,12,15].includes(joint) ? -joint : profile
    if(!pieces.has(key))pieces.set(key,{joint,triangles:[]})
    pieces.get(key).triangles.push([points[a],points[b],points[c]])
  }
  function clip(triangles, axis, level) {
    const result=[], cuts=[]
    const capCenter = new V(), capNormal=axis.clone().normalize().negate()
    for(const tri of triangles){
      const poly=[],edge=[]
      for(let i=0;i<3;i++){
        const a=tri[i],b=tri[(i+1)%3],da=a.p.dot(axis)-level,db=b.p.dot(axis)-level
        if(da>=0)poly.push(a)
        if((da>=0)===(db>=0))continue
        const t=da/(da-db)
        const p=a.p.clone().lerp(b.p,t)
        poly.push({p,n:a.n.clone().lerp(b.n,t).normalize(),c:a.c.clone().lerp(b.c,t)})
        edge.push(p)
        capCenter.add(p)
      }
      for(let j=2;j<poly.length;j++)result.push([poly[0],poly[j-1],poly[j]])
      if(edge.length===2)cuts.push(edge)
    }
    capCenter.divideScalar(2*cuts.length)
    const cap=p=>({p,n:capNormal,c:new V(.135,.109,.095)})
    for(let [a,b] of cuts){
      if(a.clone().sub(capCenter).cross(b.clone().sub(capCenter)).dot(capNormal)<0)[a,b]=[b,a]
      result.push([cap(capCenter),cap(a),cap(b)])
    }
    return result
  }
  const main=pieces.get(1)
  pieces.delete(1)
  for(const side of [-1,1])for(const up of [-1,1]){
    const half=clip(main.triangles,new V(1,.14,-.13).multiplyScalar(side),.214*side)
    const wedge=clip(half,new V(-side*.29,1,.14).multiplyScalar(up),1.34*up)
    pieces.set('split'+side+up,{joint:1,triangles:wedge})
  }
  return Array.from(pieces.values(),({joint,triangles})=>{
    const pos=[], normals=[], colors=[]
    for(const tri of triangles)for(const {p,n,c} of tri){
      pos.push(p.x,p.y,p.z)
      normals.push(n.x,n.y,n.z)
      colors.push(c.x,c.y,c.z)
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('blockPoint',geometry.attributes.position.clone())
    geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.computeBoundingBox()
    const center=geometry.boundingBox.getCenter(new V()), size=geometry.boundingBox.getSize(new V())
    geometry.translate(-center.x,-center.y,-center.z)
    const mesh=new T.Mesh(geometry,material)
    mesh.castShadow=mesh.receiveShadow=true
    return {mesh,joint,center,radius:.259*size.length(),path:[]}
  })
}

const frequency=96
function* scatter(skin,blocks){
  skin.updateWorldMatrix(true,true)
  const {bones,boneInverses}=skin.skeleton
  let seed=8281
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  for(const b of blocks){
    const {joint,center,radius}=b
    const matrix=new T.Matrix4().multiplyMatrices(bones[joint].matrixWorld,boneInverses[joint])
    b.p=center.clone().applyMatrix4(matrix)
    b.q=new Q().setFromRotationMatrix(matrix)
    b.v=new V(.52-2.25*center.z+1.54*(random()-.5),.01+random()*.8,
      1.36*center.x+1.29*(random()-.5))
    b.w=new V(random()-.5,random()-.5,random()-.5).multiplyScalar(2.3/radius**.6)
    b.delay=.041*random()+Math.max(0,1.37-center.y)*.117
    b.invMass=1/Math.max(.06,radius)**3
    b.path.length=0
    if(joint===2){
      // Let the massive brow hang for a beat and turn towards camera.
      b.delay=.105
      b.v.set(1.04,.44,.73)
      b.w.set(-.42,1.43,-.55)
    }else if(joint===6||joint===12){
      b.v.multiplyScalar(.17)
      b.w.multiplyScalar(.04)
    }
  }
  const step=1/frequency, delta=new V(), spin=new Q(), axis=new V(), vertical=new V()
  for(let frame=0;frame<=frequency*1.72;frame++){
    for(const b of blocks){
      const {p,q,v,w}=b
      b.path.push({p:p.clone(),q:q.clone()})
      if(frame*step<b.delay)continue
      v.y-=11.8*step
      p.addScaledVector(v,step)
      spin.setFromAxisAngle(axis.copy(w).normalize(),w.length()*step)
      q.premultiply(spin).normalize()
      // Use the actual lowest moving vertex for ground contact.
      vertical.set(0,1,0).applyQuaternion(spin.copy(q).invert())
      const points=b.mesh.geometry.attributes.position.array
      let lowest=0
      for(let i=0;i<points.length;i+=3)
        lowest=Math.min(lowest,points[i]*vertical.x+points[i+1]*vertical.y+points[i+2]*vertical.z)
      b.floor=.005-lowest
    }
    for(let pass=0;pass<3;pass++){
      for(let i=0;i<blocks.length;i++){
        const a=blocks[i]
        if(frame*step<a.delay)continue
        // Only resolve inter-block contacts once the original, nested
        // shoulder and breast plates have had a chance to separate.
        if(frame*step>.18)for(let j=0;j<i;j++){
          const b=blocks[j]
          if(frame*step<b.delay)continue
          const r=a.radius+b.radius
          const d=delta.subVectors(a.p,b.p).length()
          if(d>=r||d<1e-5)continue
          delta.divideScalar(d)
          const fraction=a.invMass/(a.invMass+b.invMass)
          const correction=(r-d)*.7
          a.p.addScaledVector(delta,correction*fraction)
          b.p.addScaledVector(delta,-correction*(1-fraction))
          const approach=(b.v.dot(delta)-a.v.dot(delta))*1.14
          if(approach<=0)continue
          a.v.addScaledVector(delta,approach*fraction)
          b.v.addScaledVector(delta,-approach*(1-fraction))
          a.w.multiplyScalar(.956)
          b.w.multiplyScalar(.956)
        }
        if(a.p.y<a.floor){
          a.p.y=a.floor
          if(a.v.y<0){
            const hard=a.v.y<-.76
            a.v.y=hard?-a.v.y*.223:0
            a.v.x*=hard?.62:.82
            a.v.z*=hard?.62:.82
            a.w.multiplyScalar(hard?.56:.84)
          }
        }
      }
    }
    yield
  }
}

export function fracture(scene,foe){
  const skin=foe.children[0], original=skin.material, clock={value:-1}
  const solid=hotStone(original,clock,false), debris=hotStone(original,clock,true)
  const blocks=fragments(skin,debris), pile=new T.Group()
  skin.material=solid
  pile.name='Broken granite'
  pile.add(...blocks.map(b=>b.mesh))
  scene.add(pile)
  pile.visible=false
  const [,chest,head,jaw]=skin.skeleton.bones
  let simulation
  function update(age){
    clock.value=age
    const broken=age>=breakAt
    skin.visible=!broken
    pile.visible=broken
    if(age<0)return
    if(!broken||!blocks[0].path.length){
      const shock=smoothstep(age,0,.118), whiplash=smoothstep(age,.049,.215)
      chest.rotation.x-=.21*shock
      chest.rotation.y+=.09*shock
      head.rotation.x-=.123*whiplash
      head.rotation.y+=.38*whiplash
      jaw.rotation.x+=.28*shock
      for(const i of [7,13]){
        const arm=skin.skeleton.bones[i]
        arm.rotation.z+=(i===7?-1:1)*(.22*whiplash+.065*shock)
      }
      if(!broken)return
      simulation=scatter(skin,blocks)
    }
    // Advance only to the requested frame and cache previous poses for replay.
    const frame=(age-breakAt)*frequency
    while(blocks[0].path.length<=Math.ceil(frame)&&!simulation.next().done){}
    const pos=clamp(frame,0,blocks[0].path.length-1)
    const i=Math.floor(pos),f=pos-i
    for(const {mesh,path} of blocks){
      const a=path[i],b=path[i+1]||a
      mesh.position.lerpVectors(a.p,b.p,f)
      mesh.quaternion.slerpQuaternions(a.q,b.q,f)
    }
  }
  update.dispose=()=>{
    skin.visible=true
    skin.material=original
    pile.removeFromParent()
    for(const b of blocks)b.mesh.geometry.dispose()
    solid.dispose()
    debris.dispose()
  }
  return update
}
