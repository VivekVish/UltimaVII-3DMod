import * as T from 'three'

const v=(...p)=>new T.Vector3(...p)
const count=24
const sides=Array.from({length:count},(_,i)=>{
  const a=(i+.5)*2*Math.PI/count
  return [Math.cos(a),Math.sin(a)]
})

// The ball travels along +X. Save that line in spine space at the hit, so
// both holes and the channel between them roll with the falling body.
function ring(radius){
  return Array.from({length:count},(_,i)=>{
    const a=i*2*Math.PI/count
    return {y:radius*Math.cos(a),z:radius*Math.sin(a),near:Infinity,far:-Infinity}
  })
}

// Measure both skins at the rim, including the folds of the outer garment.
function depths(samples,a,b,c){
  const by=b.y-a.y,bz=b.z-a.z,cy=c.y-a.y,cz=c.z-a.z
  const det=by*cz-bz*cy
  if(Math.abs(det)<1e-10)return
  for(const p of samples){
    const y=p.y-a.y,z=p.z-a.z
    const u=(y*cz-z*cy)/det,w=(by*z-bz*y)/det
    if(u>=0&&w>=0&&u+w<=1){
      const x=a.x+u*(b.x-a.x)+w*(c.x-a.x)
      p.near=Math.min(p.near,x)
      p.far=Math.max(p.far,x)
    }
  }
}

// Split a triangle against each side of a convex aperture. Keep only the
// outside pieces and interpolate all vertex streams, including the UVs.
// New edge vertices belong rigidly to the spine, like the inner lining.
function pierce(mesh,back,toBore,radius,samples){
  const source=mesh.geometry
  const {position,skinIndex,skinWeight}=source.attributes
  let matrix=toBore.clone(),joint=-1
  if(mesh.isSkinnedMesh){
    joint=mesh.skeleton.bones.indexOf(back)
    if(joint<0)return
    matrix.multiply(mesh.skeleton.boneInverses[joint]).multiply(mesh.bindMatrix)
  }else{
    let bone=mesh.parent
    while(bone&&!bone.isBone)bone=bone.parent
    if(bone!==back)return
    matrix.multiply(back.matrixWorld.clone().invert()).multiply(mesh.matrixWorld)
  }
  const old=source.index?.array,n=old?.length??position.count
  const points=new Array(position.count),indices=[],added=[]
  const point=i=>{
    if(points[i])return points[i]
    const p=points[i]=v().fromBufferAttribute(position,i).applyMatrix4(matrix)
    p.id=i
    p.torso=joint<0
    if(joint>=0)for(let j=0;j<4;j++){
      if(skinIndex.getComponent(i,j)===joint&&skinWeight.getComponent(i,j)>.15)p.torso=true
    }
    return p
  }
  function save(p){
    if(p.id==null){
      p.a=save(p.a)
      p.b=save(p.b)
      p.id=position.count+added.length
      added.push(p)
    }
    return p.id
  }
  const width=radius*Math.cos(Math.PI/count)
  let cut=false
  const {start,count:length}=source.drawRange
  for(let i=start;i<Math.min(n,start+length);i+=3){
    const a=point(old?old[i]:i),b=point(old?old[i+1]:i+1),c=point(old?old[i+2]:i+2)
    if(!(a.torso||b.torso||c.torso)||
      Math.min(a.y,b.y,c.y)>radius||Math.max(a.y,b.y,c.y)<-radius||
      Math.min(a.z,b.z,c.z)>radius||Math.max(a.z,b.z,c.z)<-radius){
      indices.push(a.id,b.id,c.id)
      continue
    }
    depths(samples,a,b,c)
    let poly=[a,b,c]
    for(const [y,z] of sides){
      const outside=[],inside=[]
      let last=poly.at(-1),d=last.y*y+last.z*z-width
      for(const p of poly){
        const h=p.y*y+p.z*z-width
        if((d>0)!==(h>0)){
          const t=d/(d-h)
          const q=v().lerpVectors(last,p,t)
          q.a=last;q.b=p;q.t=t
          inside.push(q);outside.push(q)
        }
        if(h>0)outside.push(p)
        else inside.push(p)
        last=p;d=h
      }
      for(let k=2;k<outside.length;k++)indices.push(save(outside[0]),save(outside[k-1]),save(outside[k]))
      poly=inside
      if(!poly.length)break
    }
    if(poly.length)cut=true
  }
  if(!cut)return
  function extend(attr,name){
    const size=attr.itemSize,data=new attr.array.constructor((attr.count+added.length)*size)
    data.set(attr.array)
    for(const {id,a,b,t} of added)for(let j=0;j<size;j++){
      data[id*size+j]=name==='skinIndex'?(j?0:joint):name==='skinWeight'?(j?0:1):
        T.MathUtils.lerp(data[a*size+j],data[b*size+j],t)
    }
    return new T.BufferAttribute(data,size,attr.normalized)
  }
  const g=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,extend(attr,name))
  for(const [name,attrs] of Object.entries(source.morphAttributes))g.morphAttributes[name]=attrs.map(a=>extend(a))
  g.morphTargetsRelative=source.morphTargetsRelative
  g.setIndex(indices)
  return g
}

function channel(samples,toBack,depth){
  const positions=[],colors=[],triangles=[]
  const rows=8
  function vertex(x,y,z,color,light){
    const p=v(x,y,z).applyMatrix4(toBack)
    positions.push(p.x,p.y,p.z)
    const c=new T.Color(color).multiplyScalar(light)
    colors.push(c.r,c.g,c.b)
    return positions.length/3-1
  }
  // Keep the cut convex for clipping but break up the edges of the torn
  // garment and the raised flesh with a different profile on either side.
  for(let i=0;i<count;i++){
    const s=samples[i]
    for(const side of [-1,1]){
      const x=side<0?s.near:s.far
      const surface=Number.isFinite(x)?x:side*depth
      const k=17*i+5*side
      const tear=Math.sin(k),lip=Math.cos(k*2.35)
      const profile=[
        [1.25+.16*tear+.07*lip,.005,0x380704],
        [1.03+.071*lip,.012+.007*tear,0xb92311],
        [.9+.065*tear,.003+.005*lip,0x720906],
        [.84+.064*lip,-.032,0x210201]
      ]
      if(side>0)profile.reverse()
      for(const [r,bias,color] of profile){
        vertex(surface+side*bias,s.y*r,s.z*r,color,.68+.43*Math.sin(39*i+side))
      }
    }
    for(let j=1;j<rows;j++){
      const a=i*rows+j,b=((i+1)%count)*rows+j
      triangles.push(a-1,a,b,b,b-1,a-1)
    }
  }
  // Narrow radial splits extend beyond the shredded edge. Lower ones run
  // down the tunic, away from the shot.
  for(const side of [-1,1])for(const i of [1,5,11,13,21]){
    const s=samples[i]
    const x=side<0?s.near:s.far
    if(!Number.isFinite(x))continue
    const lower=i===11||i===13
    const scale=lower?1.54:1.35
    const y=s.y*scale,z=s.z*scale
    const l=vertex(x+.012*side,y-.12*s.z,z+.12*s.y,0x520503,1)
    const r=vertex(x+.012*side,y-.19*s.z,z+.19*s.y,0x790b06,1)
    const tip=vertex(x+.01*side,y*(lower?1.34:1.16),z+(lower?.18:.38)*s.y,0x3a0602,1)
    const a=i*rows+(side<0?1:rows-2)
    triangles.push(a,a+rows,r,r,l,a,l,r,tip)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(triangles)
  return g
}

export function bore(stage,model,rig,shot){
  const {back}=rig
  const radius=T.MathUtils.clamp(shot.radius*.34,.058,.102)
  const samples=ring(radius)
  const centre={y:0,z:0,near:Infinity,far:-Infinity}
  samples.push(centre)
  const copies=new Map()
  let toBore,toBack,lining
  function update(age){
    if(age<0)return
    model.updateWorldMatrix(true,true)
    if(!toBore){
      toBore=new T.Matrix4().makeTranslation(-shot.distance,-shot.height,0)
        .multiply(stage.matrixWorld.clone().invert()).multiply(back.matrixWorld)
      toBack=toBore.clone().invert()
    }
    let changed=false
    // A fitted costume may finish loading after contact.
    model.traverseVisible(mesh=>{
      if(!mesh.isMesh||mesh===lining||!mesh.layers.mask)return
      // Cast animation restores its fitted cloak geometry every frame.
      // Keep the private cut in place through the whole fall.
      const previous=copies.get(mesh)
      if(previous){
        if(mesh.geometry===previous.cut)return
        if(mesh.geometry===previous.source){
          if(previous.cut)mesh.geometry=previous.cut
          return
        }
        previous.cut?.dispose()
      }
      const cut=pierce(mesh,back,toBore,radius,samples)
      copies.set(mesh,{source:mesh.geometry,cut})
      if(!cut)return
      mesh.geometry=cut
      changed=true
    })
    if(changed){
      const g=channel(samples,toBack,shot.radius)
      if(lining){
        lining.geometry.dispose()
        lining.geometry=g
      }else{
        lining=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
        lining.name='Musket channel'
        back.add(lining)
      }
    }
    const point=x=>stage.worldToLocal(back.localToWorld(v(x,0,0).applyMatrix4(toBack)))
    const entry=point(Number.isFinite(centre.near)?centre.near:-shot.radius)
    const exit=point(Number.isFinite(centre.far)?centre.far:shot.radius)
    return {entry,exit}
  }
  update.dispose=()=>{
    for(const [mesh,{source,cut}] of copies){
      if(mesh.geometry===cut)mesh.geometry=source
      cut?.dispose()
    }
    copies.clear()
    if(lining){
      lining.removeFromParent()
      lining.geometry.dispose()
      lining.material.dispose()
      lining=null
    }
  }
  return update
}
