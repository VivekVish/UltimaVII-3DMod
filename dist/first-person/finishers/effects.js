import * as T from 'three'
import {elements} from './elements.js'
import {beheads,crushes,shocks} from './anatomy.js'

const {sin,cos,PI,exp,min,max}=Math
const v=(...a)=>new T.Vector3(...a)
const gold=[1,.47,.085],ice=[.26,.73,1],violet=[.53,.165,1],ember=[1,.18,.025]
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)

// One streaming mesh per shot. Streaks face the travelling camera and taper
// at their tails, so a glancing view doesn't turn a slash into a solid disc.
export function effects(stage,shot,foe){
  const {kind,hit,first,black,distance,radius,height}=shot
  const storm=kind==='storm',fire=kind==='fire',magic=storm||fire
  const charged=shot.weapon===549,torch=shot.weapon===701,blast=shot.explosive
  const musket=kind==='musket',smallShot=musket||kind==='sling'||kind==='blowgun'
  const hue=shot.combo==='thunder'?ice:shot.combo==='inferno'?ember:black?violet:storm||charged?ice:fire||blast||torch?ember:gold
  const sweep=kind==='sweep'
  const point=v(sweep?distance+.12:distance-radius,beheads(shot)?shot.neck:sweep?.73:height,0)
  const physical=shot.combo==='eyes'||shot.combo==='inferno'||shot.combo==='thunder'||beheads(shot)||kind==='spike'||musket||crushes(shot)
  const elemental=elements(stage,shot,foe,vertex,streak)
  const firstPoint=v(distance-radius,sweep?.232:height*.82,.06)
  const geometry=new T.BufferGeometry()
  for(const k of ['position','color'])
    geometry.setAttribute(k,new T.BufferAttribute(new Float32Array((shocks(shot)?12288:4096)*3),3).setUsage(T.DynamicDrawUsage))
  const {position,color}=geometry.attributes
  const material=new T.MeshBasicMaterial({blending:T.AdditiveBlending,vertexColors:true,depthWrite:false,
    transparent:true,side:T.DoubleSide,toneMapped:false})
  material.forceSinglePass=true
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  stage.add(mesh)
  let n,eye
  function vertex(p,c,f){
    position.setXYZ(n,p.x,p.y,p.z)
    color.setXYZ(n++,f*c[0],f*c[1],f*c[2])
  }
  function streak(a,b,w,c,f){
    const side=v().subVectors(b,a).cross(v().subVectors(eye,a)).setLength(w)
    vertex(a,c,0)
    vertex(v().addVectors(b,side),c,f)
    vertex(v().subVectors(b,side),c,f)
  }
  function flash(center,t,size,c){
    if(t<0||t>.83)return
    for(let i=0;i<44;i++){
      const a=i*2.4,y=sin(i*5.42)*.89+.35
      const speed=size*(1.7+sin(i*11.29))
      const at=u=>center.clone().add(v(speed*u*cos(a),speed*u*y-2.45*u*u,speed*u*sin(a)))
      streak(at(max(0,t-.091)),at(t+.012),.014*size,i%3?c:gold,2.54*exp(-t*3.7))
    }
    for(let i=0;i<10;i++){
      const a=PI*.2*i,r=size*(i%2?.57:.32)
      streak(center.clone().add(v(r*cos(a),r*sin(a),.13)),center,.06*size,c,5*exp(-t*17))
    }
  }
  function blade({trail},time){
    for(let i=1;i<trail.length;i++){
      const a=trail[i-1],b=trail[i]
      const speed=min(1,a.tip.distanceTo(b.tip)/max(.001,b.t-a.t)/6)
      const f=(1-(time-b.t)/.14)*speed*(black?.85:.28)
      vertex(a.base,hue,0);vertex(a.tip,hue,f);vertex(b.tip,hue,f)
      vertex(b.tip,hue,f);vertex(b.base,hue,0);vertex(a.base,hue,0)
      streak(a.tip,b.tip,.016,black?ice:gold,2.6*f)
    }
  }
  function drain({tip,hand},age){
    const hilt=hand.clone().lerp(tip,.22)
    streak(hilt,tip,.043,violet,2.5)
    streak(tip,hilt,.028,ice,1.85)
    // A trio of intertwined wisps spirals back into the blade's gem.
    if(age<0||age>1.43)return
    const from=point.clone()
    from.y=max(.31,from.y-.74*ease(.12,.85,age))
    for(let k=0;k<3;k++){
      let last=from
      for(let i=1;i<=44;i++){
        const u=i/44,a=4*PI*u-age*13+k*2.094,r=.21*sin(PI*u)
        const p=from.clone().lerp(hilt,u)
        p.y+=r*(2.2+cos(a));p.z+=r*sin(a)
        const w=exp(-13*(u-age*1.51+.38)**2)
        streak(last,p,.012+.026*w,k===1?ice:violet,3.2*w)
        last=p
      }
    }
    flash(hilt,age-.78,.29,ice)
  }
  function lightning(start,end,age,width,strength){
    for(let j=0;j<4;j++){
      let last=start
      const k=Math.floor(30*age)*2.76+j*18
      for(let i=1;i<=19;i++){
        const p=start.clone().lerp(end,i/19),w=width*sin(PI*i/19)
        p.y+=w*sin(5*i+k);p.z+=w*cos(14*i+k)
        streak(last,p,.025,ice,strength)
        last=p
      }
    }
  }
  function spell(tip,age){
    if(age<-.59||age>(storm?.32:.1))return
    const u=ease(-.56,0,age)
    const core=tip.clone().lerp(point,u)
    if(storm){
      lightning(tip,core,age,.1,2.2*(1-ease(.04,.31,age)))
      elemental?.arc(tip,core,age,eye)
    }else{
      const power=ease(-.59,-.43,age)*(1-ease(0,.098,age))
      const axis=tip.clone().sub(point).normalize()
      for(let i=0;i<82;i++){
        const a=2.4*i-7*age,r=.143*sin(i*3.77)
        const p=core.clone().add(v(.134*cos(i*3.77),r*sin(a),r*cos(a)))
        const tail=p.clone().addScaledVector(axis,.09+u*(.18+.23*cos(14*age+i)))
        tail.y+=.046*sin(i+14*age)
        streak(tail,p,.043,i%4?ember:gold,2.7*power)
      }
    }
  }
  // Carry a narrow shower along the cut instead of obscuring the body's
  // reaction with a single stationary flash. Keep the path in shot space.
  const sparks=[]
  function slice(trace,t){
    if(trace&&(!sparks.length||t-sparks.at(-1).t>=1/120))sparks.push({trace,t})
    while(sparks.length&&t-sparks[0].t>.24)sparks.shift()
    const tint=black?ice:ember
    for(const {trace:p,t:start} of sparks){
      const age=t-start,k=157*start
      const at=u=>p.clone().add(v(-.82*u,u*(sweep?.47:1.22)-4.9*u*u,(sweep?1.41:-.61)*u))
        .add(v(.54*sin(k),.8*cos(k),.76*sin(k*3)).multiplyScalar(u))
      streak(at(max(0,age-.066)),at(age+.018),.009,tint,2.13*exp(-age*11))
    }
  }
  function update(t,pose,localEye,trace){
    eye=localEye
    n=0
    const age=t-hit
    const split=shot.combo==='thunder'||shot.combo==='inferno'
    const reaction=elemental?.update(split?t-first:age,eye)
    blade(pose,pose.time??t)
    if(black&&!shot.combo)drain(pose,age)
    if(magic)spell(pose.tip,age)
    const fired=t-shot.release
    const powder=musket&&fired>=0&&fired<.2
    const snap=charged&&age>-.094&&age<.19
    if(powder){
      const flame=pose.muzzle.clone().addScaledVector(pose.axis,.25*exp(-8*fired))
      streak(flame,pose.muzzle,.078,gold,6*exp(-21*fired))
      flash(pose.muzzle,fired,.48,gold)
    }
    if((smallShot||blast)&&pose.flight&&fired>0&&age<0){
      streak(pose.flight.clone().add(v(blast?-.45:-.24,.02,0)),pose.flight,
        blast?.045:.018,hue,blast?3:1.32)
    }
    if(snap)lightning(pose.hand,pose.tip,age,.059,2.3*(1-ease(.04,.19,age)))
    if(torch){
      for(let j=0;j<7;j++){
        const flame=pose.tip.clone().add(v(.04*cos(j*3),.14+.09*sin(t*27+j),.043*sin(j*4)))
        streak(flame,pose.tip,.044,j%2?ember:gold,1.3)
      }
    }
    if(first&&!shot.combo)flash(firstPoint,t-first,.57,hue)
    if(trace||sparks.length)slice(trace,t)
    if(blast&&age>=0&&age<.36){
      const r=.1+1.32*ease(0,.36,age)
      for(let j=0;j<44;j++){
        const a=j*2.4
        const outward=v(cos(a),sin(a),cos(j*7.1)).setLength(r*(.78+.29*sin(j*6.7)))
        const p=point.clone().add(outward)
        streak(p,point.clone().addScaledVector(outward,.61),.037,j%2?gold:ember,2.6*(1-ease(0,.31,age)))
      }
    }
    if(shot.block)flash(pose.off,age,.64,gold)
    else if(!physical)flash(point,age,shot.combo==='guard'||shot.combo==='kneel'?.27:magic||charged?.57:blast||kind==='hammer'?1.37:sweep||kind==='uppercut'?.53:black?1:.75,hue)
    else if(musket&&age>=0&&age<.21){
      const p=point.clone().add(v(age*10,0,0))
      streak(p.clone().add(v(-.36,0,0)),p,.017,gold,2.8)
    }
    mesh.visible=n>0
    geometry.setDrawRange(0,n)
    position.needsUpdate=color.needsUpdate=true
    const impact=sweep&&t>=first&&t<first+.21
    const light=trace??(impact?firstPoint:powder?pose.muzzle:torch||age<0&&(black||snap)?pose.tip:point)
    const sweepLight=impact?2.8*exp(-18*(t-first)):trace?.73:0
    const intensity=sweepLight+(black?1.3:0)+(magic?3*ease(-.5,0,age)*(1-ease(0,.48,age)):0)+
      (powder?6*exp(-18*fired):snap?1.8:torch?.64:0)+
      (age>=0?exp(-age*11)*(blast?15:black||magic||charged?10:3):0)
    if(reaction)return {light:reaction.light,intensity:reaction.intensity+intensity*.36,hue}
    return {light,intensity:physical?intensity*.47:intensity,hue}
  }
  return {update,takeFlames:elemental?.takeFlames,dispose(){elemental?.dispose();mesh.removeFromParent();geometry.dispose();material.dispose()}}
}
