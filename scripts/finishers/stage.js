import * as T from 'three'
import {materials,architectureReady} from '../../dist/first-person/arch-materials.js'

export const v=(...args)=>new T.Vector3(...args)
export const {sin,cos,PI,exp,sqrt}=Math
export const mix=(a,b,t)=>a+(b-a)*t
export const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
export function seeded(n){
  return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
}

function gradient(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const ctx=canvas.getContext('2d')
  const g=ctx.createRadialGradient(128,128,0,128,128,128)
  for(const [at,alpha] of [[0,1],[.07,.84],[.19,.44],[.38,.16],[.63,.043],[1,0]])
    g.addColorStop(at,'rgba(255,255,255,'+alpha+')')
  ctx.fillStyle=g
  ctx.fillRect(0,0,256,256)
  return new T.CanvasTexture(canvas)
}
const flareMap=gradient()
export function halo(scene,tint,opacity=.5){
  const m=new T.SpriteMaterial({map:flareMap,color:tint,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false})
  const s=new T.Sprite(m)
  scene.add(s)
  return s
}
export function shadow(scene,x,z,w,d,amount=.85){
  const mat=new T.MeshBasicMaterial({color:0x08080c,transparent:true,opacity:amount,depthWrite:false,map:flareMap})
  const obj=new T.Mesh(new T.PlaneGeometry(w,d),mat)
  obj.position.set(x,.004,z)
  obj.rotation.x=-PI/2
  scene.add(obj)
  return obj
}

// A small, neutral stone court lets us judge camera clearance and footing
// without touching the player's campaign or borrowing a story location.
export async function court(scene,id){
  await architectureReady
  const random=seeded(313)
  const storm=id==='storm',ember=id==='hammer',moss=id==='sword'
  const fog=new T.Color(storm?0x15223e:ember?0x533024:moss?0x203e45:0x263953)
  scene.background=fog
  scene.fog=storm?new T.Fog(fog,4,16):new T.FogExp2(fog,.058)
  const warm=ember?0xffc58c:0xffe2bf
  const cold=storm?0x7abfff:moss?0x79ffd9:0x8dcfff
  const light=(color,power,pos)=>{
    const l=new T.DirectionalLight(color,power)
    l.position.copy(pos)
    scene.add(l)
    return l
  }
  scene.add(new T.HemisphereLight(0xc9e4ff,0xf4ae82,storm?.64:1.04))
  const key=light(warm,storm?1.15:2.8,v(-2.1,4,2.4))
  key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{near:.1,far:14,left:-5,right:5,top:5,bottom:-5})
  key.shadow.normalBias=.013
  key.shadow.bias=-.00016
  key.shadow.radius=3
  light(ember?0xffb24e:cold,4.1,v(.75,1.1,-2.5))
  light(cold,1.23,v(4,1.5,.35))
  function surf(type,color,roughness=.85){
    const src=materials()[type]
    const m=new T.MeshStandardMaterial({map:src.map,normalMap:src.normalMap,aoMap:src.aoMap,roughnessMap:src.roughnessMap,color,roughness})
    m.normalScale.set(.9,.9)
    return m
  }
  const floor=surf('masonry',0x63636d,.91),wall=surf('stone',0x898993),trim=surf('masonry',0x94877a)
  const iron=new T.MeshStandardMaterial({color:0x2c2520,metalness:.4})
  const brass=new T.MeshStandardMaterial({color:0xdf923a,metalness:.48})
  const box=new T.BoxGeometry(1,1,1)
  const piece=(parent,g,m,x,y,z,w=1,h=1,d=1)=>{
    const a=new T.Mesh(g,m)
    a.position.set(x,y,z)
    a.scale.set(w,h,d)
    a.receiveShadow=true
    parent.add(a)
    return a
  }
  const ground=new T.PlaneGeometry(45,45)
  const uv=ground.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*17,uv.getY(i)*17)
  piece(scene,ground,floor,0,0,0).rotation.x=-PI/2
  const beacon=[]
  function fire(row,x,y,z){
    piece(row,new T.CylinderGeometry(.156,.083,.23,12),iron,x,y-.08,z)
    for(const j of [-.18,-.025,.015])piece(row,new T.CylinderGeometry(j<-.1?.095:.165,j<-.1?.095:.165,.018,16),brass,x,y+j,z)
    piece(row,box,iron,x,y-.25,z-.175,.046,.09,.4)
    const light=new T.PointLight(0xff852c,5,4)
    light.position.set(x,y+.27,z+.17)
    row.add(light)
    const h=halo(row,0xff761c)
    h.position.set(x,y+.12,z+.15)
    const flames=[]
    for(let k=0;k<9;k++){
      const flame=piece(row,new T.SphereGeometry(1,7,7),new T.MeshBasicMaterial({color:new T.Color(6,1+random()*2,.16+random()*.5)}),x+random()*.15-.075,y+.09,z+random()*.09-.045)
      flames.push(flame)
    }
    beacon.push({x,y,light,h,flames})
  }
  function arcade(x,z,yaw){
    const row=new T.Group()
    scene.add(row)
    row.position.set(x,0,z)
    row.rotation.y=yaw
    const stone=new T.CylinderGeometry(.36,.43,2.7,12)
    for(let i=-3;i<=3;i++){
      const px=i*3.35+.75
      piece(row,stone,trim,px,1.55,0)
      for(const [y,w,h] of [[.17,1.22,.34],[.39,1.04,.12],[.53,.91,.17],[2.45,.92,.12],[2.62,1.08,.22],[2.79,1.25,.13]])
        piece(row,box,trim,px,y,0,w,h,w)
      if(i%2===0)fire(row,px,1.57,.71)
      for(let k=0;k<17;k++){
        const a=(k+.5)*PI/17
        const block=piece(row,box,wall,px+1.675+1.54*cos(a),2.8+1.54*sin(a),0,.54,.312,.698)
        block.rotation.z=a
      }
      piece(row,box,wall,px,5.6,0,3.35,2.28,.74)
      piece(row,box,wall,px,.28,-.27,3.35,.55,.5)
      piece(row,box,trim,px,.6,-.27,3.35,.09,.72)
    }
  }
  arcade(0,-5.1,0)
  arcade(-7,0,PI/2)
  arcade(8,0,-PI/2)
  for(let i=0;i<58;i++){
    const a=i*.39,r=10+random()*9
    piece(scene,box,wall,r*cos(a),2,r*sin(a),1+random()*1.8,3+random()*10,1)
  }
  const gravel=new T.DodecahedronGeometry()
  for(let i=0;i<155;i++){
    const a=i*2.4,r=1.6+random()*5,w=.012+random()**3*.13
    const chip=piece(scene,gravel,trim,r*cos(a),0,r*sin(a),w,w*.52,w*1.7)
    chip.rotation.set(random()*.65,random()*PI,.18)
  }
  const dust=new T.BufferGeometry(),xyz=[],colors=[]
  for(let i=0;i<1120;i++){
    xyz.push((random()-.5)*15,random()*5-1,random()*9-6.6)
    const bright=random()**3*2
    colors.push(bright,bright*.79,bright*.48)
  }
  dust.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  dust.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const dots=new T.Points(dust,new T.PointsMaterial({vertexColors:true,blending:T.AdditiveBlending,map:flareMap,transparent:true,opacity:.68,size:.047,depthWrite:false}))
  scene.add(dots)
  return time=>{
    for(const {x,y,light,h,flames} of beacon){
      const pulse=sin(16*time+x)+.7*sin(25*time+x*3)
      light.intensity=5.6+.76*pulse
      h.scale.setScalar(1.96+.1*pulse)
      h.material.opacity=.84+.067*pulse
      for(const [k,f] of flames.entries()){
        const size=.147+.056*sin(k+18*time+x)+.019*sin(28*time-2*k)
        f.position.y=y+size*.54
        f.rotation.z=.21*sin(time*11+k)
        f.scale.set(.04,size,.04)
      }
    }
    dots.position.set(.25*time,.19*time,.07*sin(time))
  }
}

// Render the lit scene in linear colour. Use depth to soften the background
// and a few mip levels for the light scattered by sparks and flames.
export function lens(renderer,width,height){
  const rt=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,samples:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  rt.depthTexture=new T.DepthTexture(width,height)
  const uniform={picture:{value:rt.texture},depth:{value:rt.depthTexture},focus:{value:3},pixel:{value:new T.Vector2(1/width,1/height)},time:{value:0}}
  const pass=new T.Scene(),view=new T.OrthographicCamera(-1,1,1,-1,0,2)
  const mat=new T.ShaderMaterial({uniforms:uniform,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 tc;void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      varying vec2 tc;
      uniform sampler2D picture,depth;
      uniform vec2 pixel;
      uniform float focus,time;
      float dist(vec2 uv){return 2.4/(60.-texture2D(depth,uv).x*59.96);}
      void main(){
        vec2 uv=tc;
        float z=dist(uv);
        float coc=min(.011,.012*max(0.,abs(z-focus)-.24*focus)/max(.25,focus));
        vec3 col=textureLod(picture,uv,0.).rgb;
        // Translucent arcs and sparks may be in focus even when the wall
        // behind them is soft. Recover their locally emitted light.
        vec3 highlight=max(col-vec3(.8),0.);
        if(coc>pixel.y*.45){
          float n=1.;
          vec2 line=vec2(1.,0.);
          for(int i=0;i<20;i++){
            line=mat2(-.7374,.6755,-.6755,-.7374)*line;
            vec2 p=uv+line*vec2(.5625,1.)*coc*sqrt(float(i+1)*.05);
            float near=step(z-.45,dist(p));
            col+=textureLod(picture,p,max(0.,log2(coc/pixel.y*.35))).rgb*near;
            n+=near;
          }
          col=max(col/n,highlight);
        }
        vec3 halo=.48*textureLod(picture,uv,3.).rgb+.29*textureLod(picture,uv,4.5).rgb+.23*textureLod(picture,uv,6.).rgb;
        col+=.26*max(halo-.16,0.);
        vec2 q=uv-.5;
        col*=1.07-.92*dot(q,q);
        col=max(col-.006,vec3(0.));
        col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);
        col=pow(max(col,vec3(0.)),vec3(1.07));
        col=col*mix(vec3(.89,.99,1.09),vec3(1.018,1.,.959),smoothstep(.14,.85,col.g));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=.015*(fract(52.982*fract(dot(gl_FragCoord.xy+time,vec2(.06711,.005838))))-.5);
      }`})
  pass.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
  return (scene,camera,target,time)=>{
    uniform.focus.value=target.distanceTo(camera.position)
    uniform.time.value=time
    renderer.setRenderTarget(rt)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(pass,view)
  }
}
