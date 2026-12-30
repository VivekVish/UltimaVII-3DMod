// Draw the farewell and vault in step with the live dialogue.
const {sin,cos,atan2,hypot,PI,min,max}=Math
const clamp=q=>min(1,max(0,q))
const ease=(x,l,h)=>{const u=clamp((x-l)/(h-l));return u*u*(3-2*u)}
const mix=(a,b,t)=>a+t*(b-a)
const wrap=a=>atan2(sin(a),cos(a))
const costumes=new WeakMap()

// The fitted velvet robe has a fused right sleeve. Free the matching
// articulated arm from the actor's own underlying rig. Leave the shared
// wardrobe, left hand, sword, face and all other actors untouched.
function tailoring(T,model){
  const skin=model.children[0],body=model.getObjectByName('Cast body')
  if(!body||!body.parent.visible)return
  let cut=costumes.get(body)
  if(cut)return cut
  const robe=body.geometry.clone(),p=robe.attributes.position
  const joints=robe.attributes.skinIndex
  for(let i=0;i<joints.array.length;i++){
    if(joints.array[i]===11||joints.array[i]===12)joints.array[i]=2
  }
  // Below the split in the mantle, the boot and cloth surfaces are
  // independent. Follow triangle connectivity even where they overlap.
  const parent=Array.from({length:p.count},(_,i)=>i),weld=new Map()
  const root=i=>i===parent[i]?i:(parent[i]=root(parent[i]))
  for(let i=0;i<p.count;i++)if(p.getY(i)<.381){
    const key=[p.getX(i),p.getY(i),p.getZ(i)].join()
    if(weld.has(key))parent[i]=weld.get(key)
    else weld.set(key,i)
  }
  const faces0=robe.index.array
  for(let i=0;i<faces0.length;i+=3){
    const a=faces0[i],b=faces0[i+1],c=faces0[i+2]
    if(Math.max(p.getY(a),p.getY(b),p.getY(c))<.381){
      parent[root(b)]=root(a);parent[root(c)]=root(a)
    }
  }
  const boots=new Set(),hems=new Set()
  for(let i=0;i<p.count;i++){
    if(p.getY(i)<.025)boots.add(root(i))
    if(p.getY(i)<.381&&p.getZ(i)<-.18)hems.add(root(i))
  }
  const weights=robe.attributes.skinWeight
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(y>=.94)continue
    // The mantle trails behind the jump. Don't let its fur hem fold
    // around the same joints as the knees of the man wearing it.
    const a=Math.abs(x),hip=x<0?13:18,knee=hip+1
    const leg=ease(.87-y,0,.25)
    const back=.114-.058*ease(y,.29,.67)
    const cape=boots.has(root(i))?0:hems.has(root(i))?1:
      clamp(Math.max(ease(-z,back-.022,back+.018),
        ease(a,.206,.245)*(1-ease(z,.012,.073))))
    const below=ease(.535-y,0,.164)
    const trailing=cape*ease(.95-y,0,.255)
    const f=leg*(1-trailing)
    joints.setXYZW(i,0,1,hip,knee)
    weights.setXYZW(i,1-trailing-f,trailing,f*(1-below),f*below)
  }
  const kept=[],v=robe.index.array
  for(let i=0;i<v.length;i+=3){
    const a=v[i],b=v[i+1],c=v[i+2]
    const x=(p.getX(a)+p.getX(b)+p.getX(c))/3
    const y=(p.getY(a)+p.getY(b)+p.getY(c))/3
    const z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3
    if(x<-.192&&y>.74&&y<1.311&&z>Math.max(-.09,.080-.68*(y-.94)))continue
    kept.push(a,b,c)
  }
  robe.setIndex(kept)
  const arm=skin.geometry.clone(),faces=[],ids=arm.attributes.skinIndex,points=arm.attributes.position
  for(let i=0;i<arm.index.count;i+=3){
    const j=ids.getX(arm.index.getX(i))
    if(j===11||j===12)faces.push(...arm.index.array.subarray(i,i+3))
  }
  arm.setIndex(faces)
  const rgb=arm.attributes.color
  for(let i=0;i<points.count;i++){
    const y=points.getY(i)
    const f=ease(y,.84,.91)
    const width=mix(.94,.79,f)-.19*ease(y,1.16,1.335)
    const center=-.311+.062*ease(y,1.185,1.42)
    const bias=.054*ease(y,1.19,1.36)
    points.setX(i,center+(points.getX(i)-center)*width+bias)
    points.setZ(i,points.getZ(i)*width)
    const tint=y<.857?[.136,.195,.22]:y<.878||y>1.175&&y<1.2?[.098,.078,.027]:[.005,.025,.088]
    rgb.setXYZ(i,...tint)
  }
  arm.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(points.count*2),2))
  const mat=body.material.clone()
  mat.defines={CAST_CLOTH:1}
  mat.uniforms=body.material.uniforms
  const sleeve=new T.SkinnedMesh(arm,mat)
  sleeve.name='Forsythe • right sleeve'
  sleeve.bind(skin.skeleton,skin.bindMatrix)
  sleeve.scale.copy(skin.scale)
  sleeve.frustumCulled=false
  sleeve.visible=false
  model.add(sleeve)
  cut={body,robe,sleeve}
  costumes.set(body,cut)
  const dispose=model.userData.dispose
  model.userData.dispose=()=>{
    sleeve.removeFromParent();arm.dispose();mat.dispose();robe.dispose()
    costumes.delete(body)
    dispose?.()
  }
  return cut
}

// Two-bone solve in the shoulder parent's space. Bend the elbow away from
// the rib cage while keeping the palm on the moving chin or the stone.
function reach(T,upper,fore,goal,pole,weight){
  if(weight<=0)return
  const a=fore.position.clone(),b=new T.Vector3(-.010,-.305,.098)
  const u=a.length(),v=b.length(),dir=goal.clone().sub(upper.position)
  const r=Math.max(.135,Math.min(u+v-.001,dir.length()))
  dir.normalize()
  const along=(r*r+u*u-v*v)/(2*r)
  const elbow=pole.addScaledVector(dir,-dir.dot(pole)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,u*u-along*along))).addScaledVector(dir,along)
  const shoulder=new T.Quaternion().setFromUnitVectors(a.normalize(),elbow.clone().normalize())
  const local=dir.multiplyScalar(r).sub(elbow).applyQuaternion(shoulder.clone().invert()).normalize()
  upper.quaternion.slerp(shoulder,weight)
  fore.quaternion.slerp(new T.Quaternion().setFromUnitVectors(b.normalize(),local),weight)
}

export function moveAt(t,radius){
  const dt=Math.max(0,t-.475),run=clamp(t/.475)
  const advance=mix(radius,2.67,run*run*(2-run))
  const crouch=ease(t,.08,.365)*(1-ease(t,.365,.51))
  const height=3.38*dt-4.04*dt*dt-.20*crouch
  const r=advance-2.51*dt
  const tuck=ease(t,.455,.731)*(1-ease(t,1.055,1.325))
  const lean=.12+.93*ease(t,.04,.415)-.70*ease(t,.996,1.318)
  const brace=ease(t,.08,.355)*(1-ease(t,.624,.774))
  return {dt,run,r,height,lean,brace,tuck,crouch}
}

// Controller receives a pair of hooks that bracket exactly one draw.
// The game continues to own all world positions, poses, voice and saves.
function perform(T,model,s){
  const {phase,age:t,d,dx,dz,x,z,base}=s
  const bones=model.children[0]?.skeleton?.bones
  if(bones?.length!==21)throw Error('Missing Forsythe rig')
  const [root,drape,trunk,head]=bones,shoulder=bones[11],fore=bones[12]
  const capture=[model,...bones].map(b=>[b,b.position.clone(),b.quaternion.clone(),b.scale.clone()])
  const visible=model.visible
  const parts=tailoring(T,model),geometry=parts?.body.geometry
  const undo=()=>{
    for(const [b,p,q,k] of capture){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(k)}
    if(parts){parts.body.geometry=geometry;parts.sleeve.visible=false}
    model.visible=visible
    model.updateMatrixWorld(true)
  }
  try{
    if(parts){parts.body.geometry=parts.robe;parts.sleeve.visible=true}
    const reflection=phase==='reflect',jump=phase==='vault'
    const turn=jump?mix(.59,1,ease(t,0,.27)):reflection?ease(t,1.55,2.19)*.37:.37+.22*ease(t,.3,4.7)
    const toward=atan2(dx,dz),start=s.facing
    const facing=start+wrap(toward-start)*turn
    const k=jump?moveAt(Math.min(t,1.65),d):{height:0,r:d,tuck:0,crouch:0,dt:0,run:0,lean:0,brace:0}
    model.rotation.set(0,facing,0)
    model.position.set(x-dx*k.r,base+k.height,z-dz*k.r)
    model.visible=!jump||t<1.59
    const touch=reflection?ease(t,.055,.73)*(1-ease(t,1.49,2.12)):0
    const think=reflection?ease(t,.06,.82)*(1-ease(t,1.44,2.24)):0
    root.position.y=.884
    root.rotation.z=jump?-.16*k.tuck:0
    trunk.rotation.x=(jump?k.lean:.061+.054*think)
    trunk.rotation.y=jump?.07*k.tuck:-.045*think
    // Dip once into the hand, then hold the gaze even if the dialogue lingers.
    head.rotation.x=jump?-.38*ease(t,.12,.45)+.51*ease(t,.66,1.19):
      .049+.045*think+.083*turn
    head.rotation.z=jump?.065*k.tuck:-.084*think
    head.rotation.y=jump?0:.22*turn-.09*think
    shoulder.rotation.set(-.07-.15*think,0,-.085)
    fore.rotation.set(-.19,0,0)
    if(touch>0){
      const palm=new T.Vector3(-.084,-.016+.022*ease(t,.74,1.35),.15)
        .applyQuaternion(head.quaternion).add(head.position)
      reach(T,shoulder,fore,palm,new T.Vector3(-.08,-.92,.55),touch)
    }
    if(jump){
      const stretch=ease(t,.505,.76)*(1-ease(t,.93,1.31))
      shoulder.rotation.x=-.59+.10*stretch-1.13*ease(t,.93,1.31)
      shoulder.rotation.z=-.26-.57*stretch
      fore.rotation.x=-.29-.36*stretch
      for(const [i,side] of [[13,-1],[18,1]]){
        const hip=bones[i],knee=bones[i+1],ankle=bones[i+2]
        const stride=(side===1?1:-1)*sin(PI*k.run)
        hip.rotation.x=-.39*stride-.72*k.crouch-(side<0?1.65:.89)*k.tuck
        knee.rotation.x=.53*Math.max(0,-stride)+1.39*k.crouch+(side<0?1.46:2.17)*k.tuck
        ankle.rotation.x=-.61*k.crouch-.32*k.tuck
      }
      drape.rotation.x=.78*k.tuck
      if(k.brace>0){
        model.updateMatrixWorld(true)
        const hand=model.parent.localToWorld(new T.Vector3(x-dx*1.99+dz*.26,base+.98,z-dz*1.99-dx*.26))
        reach(T,shoulder,fore,trunk.worldToLocal(hand),new T.Vector3(-.6,.22,-.9),k.brace)
      }
    }
    model.updateMatrixWorld(true)
    return undo
  }catch(error){undo();throw error}
}

export function wellPerformance(ctx,entry,phase,age){
  const model=entry?.model,p=model?.position
  if(!p)return null
  const x=167,z=1363
  const d=hypot(x-p.x,z-p.z)
  if(d<2.45||d>5.4)return null
  const dx=(x-p.x)/d,dz=(z-p.z)/d
  const facing=model.rotation.y
  const s={phase,age,d,dx,dz,x,z,base:p.y,facing}
  const pose=T=>perform(T,model,s)
  if(phase!=='vault'){
    const f=phase==='reflect'?ease(age,0,1.83):1
    const r=1.83-.25*f
    const a=facing-.55+.125*f
    return {eye:[p.x+r*sin(a),p.y+1.60+.035*f,p.z+r*cos(a)],
      target:[p.x+.036,p.y+1.353+.089*f,p.z],fov:37-2*f,subject:entry.o.id,pose,close:true}
  }
  const t=age
  const q=moveAt(t,d)
  const follow=ease(t,.28,1.57)
  const from=(r,h,lateral)=>[x-dx*r-dz*lateral,p.y+h,z-dz*r+dx*lateral]
  const retreat=ease(t,0,1.5)
  return {eye:from(d*.25-.82*retreat,1.71+.33*retreat,3.58+.28*retreat),
    target:from(d*.59*(1-follow),1.14+.27*q.tuck-.17*follow,0),
    fov:42+7.5*retreat,subject:ctx.objects?.find(o=>o.shape===748)?.id,pose}
}
