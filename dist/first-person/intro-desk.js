import * as T from 'three'

// Distances here use the painted desk's 515 x 252 coordinate system. The
// optical axis is +Z toward the viewer. The tilted table has its own local
// coordinates, so all the feet, keys and books rest on the same surface.
function place(parent, object, x=0, y=0, z=0) {
  object.position.set(x,-y,z)
  parent.add(object)
  return object
}
const mesh = (parent, geometry, material, ...xyz) =>
  place(parent, new T.Mesh(geometry,material), ...xyz)
const finish = (color, roughness=.7, options={}) =>
  new T.MeshStandardMaterial({color,roughness,...options})

// Keep each bevel circular in object space, including on very long edges.
function casing(w,h,d,r) {
  const g = new T.BoxGeometry(1,1,1,7,7,7)
  const {position:p,normal:n} = g.attributes
  const v = new T.Vector3(), corner = new T.Vector3()
  for (let i=0; i<p.count; i++) {
    v.fromBufferAttribute(p,i)
    for (const [axis,size] of [['x',w],['y',h],['z',d]]) {
      const side = Math.sign(v[axis])
      corner[axis] = side*(size/2-r)
      v[axis] = Math.abs(v[axis]) - 1/14 < 1e-5 ? 0 : side*(Math.abs(v[axis])-1/14)
    }
    v.normalize()
    n.setXYZ(i,v.x,v.y,v.z)
    corner.addScaledVector(v,r)
    p.setXYZ(i,corner.x,corner.y,corner.z)
    const face=Math.floor(i/128)
    g.attributes.uv.setXY(i,.5+(face===0?corner.z/d:corner.x/w),
      .5+(face===1?corner.z/d:corner.y/h))
  }
  return g
}
const block = (parent,mat,x,y,z,w,h,d,r=.5) =>
  mesh(parent,casing(w,h,d,Math.min(r,w/2,h/2,d/2)),mat,x,y,z)
function oval(parent,mat,x,y,z,w,h,d) {
  const obj = mesh(parent,new T.SphereGeometry(1,40,24),mat,x,y,z)
  obj.scale.set(w,h,d)
  return obj
}
function cord(parent,mat,points,radius) {
  const curve = new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,-y,z)))
  return mesh(parent,new T.TubeGeometry(curve,points.length*6,radius,10),mat)
}

function surface(kind) {
  const size=512, rgba=new Uint8Array(size*size*4)
  let seed=103
  function noise() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296-.5
  }
  for(let y=0;y<size;y++){
    let streak=0
    const band=noise()*30
    for(let x=0;x<size;x++){
      const k=4*(y*size+x)
      const grain=y+4*Math.sin(x*.018+y*.12)+1.6*Math.sin(y*.33+x*.05)
      const fibre=Math.sin(grain*.8+2*Math.sin(.23*grain))
      streak=streak*.96+noise()*10
      let value=218+noise()*48
      if(kind==='walnut')value=173+noise()*28+fibre*27+streak+band+22*Math.sin(grain*.09)
      if(kind==='cloth')value=219+noise()*22+23*((x+y)%2?1:-1)
      rgba[k]=rgba[k+1]=rgba[k+2]=Math.min(255,value)
      rgba[k+3]=255
    }
  }
  const texture=new T.DataTexture(rgba,size,size)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  return texture
}

// Soft contact shadows on the wood, glass surround and mouse mat.
function contacts() {
  const data=new Uint8Array(128*128*4)
  for(let i=0;i<128*128;i++){
    const u=(i%128-63.5)/64, v=(Math.floor(i/128)-63.5)/64
    data[i*4+3]=255*Math.max(0,1-u*u-v*v)**2
  }
  const map=new T.DataTexture(data,128,128)
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return (parent,x,y,z,w,h,opacity,vertical=false)=>{
    const mat=new T.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false})
    const shade=mesh(parent,new T.PlaneGeometry(w,h),mat,x,y,z)
    if(!vertical)shade.rotation.x=-Math.PI/2
    return shade
  }
}

function rim(parent,mat,x,y,z,w,h,innerW,innerH,r,bevel) {
  function rounded(path,w,h,r){
    const a=w/2,b=h/2
    path.moveTo(-a+r,-b)
    path.lineTo(a-r,-b)
    path.quadraticCurveTo(a,-b,a,-b+r)
    path.lineTo(a,b-r)
    path.quadraticCurveTo(a,b,a-r,b)
    path.lineTo(-a+r,b)
    path.quadraticCurveTo(-a,b,-a,b-r)
    path.lineTo(-a,-b+r)
    path.quadraticCurveTo(-a,-b,-a+r,-b)
    return path
  }
  const shape=rounded(new T.Shape(),w,h,r)
  shape.holes.push(rounded(new T.Path(),innerW,innerH,Math.max(2,r-2)))
  return mesh(parent,new T.ExtrudeGeometry(shape,{depth:4,bevelSegments:5,
    bevelThickness:bevel,bevelSize:bevel}),mat,x,y,z)
}

function computer(scene,art,plastic,trim,shadow) {
  const brown=finish(0x75513b), black=finish(0x1b1716)
  block(scene,brown,174,170,-25,101,13,65,4)
  block(scene,trim,174,164,-23,143,13,64,5)
  block(scene,brown,174,159,-23,157,12,69,3)
  block(scene,black,172,78,-30,215,149,60,8)
  // Keep the original wear at the corners of the moulded case.
  const {width,height,pixels}=art.raw('desk')
  const paint=pixels.slice()
  // Remove the painted LED and overlapping cloth where the model has its
  // own parts. Leave the original desk texture used by the map untouched.
  for(let y=81;y<155;y++){
    for(let x=247;x<283;x++){
      const source=y>=147&&x<=256?x-13:y<=139&&x>=268?265-x%5:x
      const from=4*(y*width+source)
      paint.set(pixels.subarray(from,from+4),4*(y*width+x))
    }
  }
  const patina=new T.DataTexture(paint,width,height)
  patina.colorSpace=T.SRGBColorSpace
  patina.flipY=true
  patina.magFilter=patina.minFilter=T.LinearFilter
  patina.needsUpdate=true
  const shell=finish(0xfff6e6,.53,{map:patina,bumpMap:plastic.bumpMap,bumpScale:.14})
  shell.color.multiplyScalar(1.72)
  const bezel=rim(scene,shell,172,78,3,214,148,175,118,5,2.8)
  const {position:corners,uv}=bezel.geometry.attributes
  for(let i=0;i<corners.count;i++)
    uv.setXY(i,(172+corners.getX(i))/width,1-(78-corners.getY(i))/height)
  rim(scene,trim,172,78,1,174,117,170,113,4,.8)
  rim(scene,black,172,78,0,170,113,161,100,4,.7)
  oval(scene,brown,251,150.8,9.6,3.2,2.2,1.2)
  oval(scene,finish(0xa8d38a,.23,{emissive:0x579941}),251,150.6,10.3,1.6,1.1,1)
  shadow(scene,172,156,13,200,7,.4,true)

  // A bowed phosphor surface inside the recessed frame. The installed
  // miniature title, static bursts and fading white point share its glass.
  const face=new T.PlaneGeometry(164,103,64,40)
  const p=face.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)/82,y=p.getY(i)/51.5
    p.setZ(i,6*(1-x*x)*(1-y*y))
  }
  face.computeVertexNormals()
  const uniforms={picture:{value:art.texture('monitor')},mode:{value:0},clock:{value:0}}
  mesh(scene,face,new T.ShaderMaterial({uniforms,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D picture;
      uniform float clock;
      uniform int mode;
      float grain(vec2 p){
        vec3 h=fract(p.xyx*vec3(.1031,.11369,.13787));
        h+=dot(h,h.yzx+19.19);
        return fract((h.x+h.y)*h.z);
      }
      void main(){
        vec2 q=(v-.5)*2.04;
        vec2 st=.5+.5*q*(.975+.022*dot(q,q));
        vec3 light=vec3(.59,.84,1.);
        vec3 c=vec3(.001,.002,.004);
        float tick=floor(clock*48.);
        if(mode==0){
          vec2 d=q*vec2(80.,50.)+.7*vec2(sin(tick),cos(tick*2.7));
          c+=light*(exp(-dot(d,d))+.16*exp(-.05*dot(d,d)));
        }else if(mode==2){
          float snow=grain(floor(st*vec2(510.,315.))+tick*vec2(11.,17.));
          c+=light*(.017+.9*pow(snow,4.));
        }else if(mode==3){
          c+=texture2D(picture,st).rgb*1.28;
          c+=.024*light;
        }
        c*=max(.5,1.1-.28*dot(q,q))*(.92+.08*cos(st.y*622.));
        vec2 a=q-vec2(-.68,.82);
        c+=light*(.025*exp(-dot(a,a)*2.8)+.012*smoothstep(.58,.92,q.y));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }),172,78,1)
  const spill=place(scene,new T.PointLight(0xa6d9ff,0,185,2),164,91,44)
  return (t,mode)=>{
    uniforms.clock.value=t
    uniforms.mode.value={dot:0,black:1,static:2,title:3}[mode]
    spill.intensity=mode==='title'?1600:mode==='static'?2300:0
  }
}

function keyboard(table,plastic,trim,shadow) {
  const well=finish(0x392b24)
  shadow(table,179,-.1,130,448,245,.9)
  block(table,trim,180,-3,127,312,6,137,2)
  block(table,plastic,180,-6.2,127,312,5,137,1.9)
  for(const [x,z,w,d] of [[129,140,193,93],[239,122,43,56],[239,167,43,38],
    [296,140,54,93],[129,78,193,18],[239,78,43,18],[296,78,54,18]])
    block(table,well,x,-8.7,z,w,1,d,.4)
  const keys=[]
  function row(left,z,widths,pitch=12.6) {
    for(const width of widths){
      const w=Math.abs(width)*pitch
      if(width>0)keys.push([left+w/2,z,w-1.1])
      left+=w
    }
  }
  const units=n=>Array(n).fill(1)
  row(34,78,[1,-.9,...units(4),-.6,...units(4),-.6,...units(4)])
  row(34,104,[...units(13),2])
  row(34,121,[1.5,...units(12),1.5])
  row(34,138,[1.8,...units(11),2.2])
  row(34,155,[2.2,...units(10),2.8])
  row(34,172,[1.5,-1,1.4,7.2,1.4,-1,1.5])
  for(const z of [78,104,121,172])row(220,z,units(3))
  row(220,155,[-1,1])
  row(271,104,units(4))
  for(const z of [121,138,155])row(271,z,units(3))
  row(271,172,[2,1])
  for(const z of [129.5,163.5])keys.push([315.1,z,11.5,32])
  // Tapered keycaps with a shallow hollow across the top of every key.
  const cap=casing(12,5.8,15,1.2), p=cap.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const k=1-.035*(y+2.9)
    p.setXYZ(i,x*k,y+(y>0?.7*((x/6)**2-1):0),z*k)
  }
  const caps=new T.InstancedMesh(cap,finish(0xd5c9aa,.48),keys.length)
  keys.forEach(([x,z,w,d=15],i)=>{
    const m=new T.Matrix4().makeScale(w/12,1,d/15)
    caps.setMatrixAt(i,m.setPosition(x,11.7,z))
  })
  table.add(caps)
  const led=finish(0x9d7642,.36)
  for(const x of [275,291,307])block(table,led,x,-9.4,78,5,1.3,3)
  // Print the legends across the curved cap tops in one pass.
  if(typeof document==='undefined')return
  const canvas=document.createElement('canvas')
  canvas.width=2560
  canvas.height=960
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#473d33'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  const labels=[
    'Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12',
    '~ 1 2 3 4 5 6 7 8 9 0 - = Back',
    'Tab Q W E R T Y U I O P [ ] |',
    'Caps A S D F G H J K L : " Enter',
    'Shift Z X C V B N M , . / Shift',
    'Ctrl Alt _ Alt Ctrl',
    'Prt Scr Brk Ins Home PgU Del End PgD ← ↓ → ↑',
    'Num / * - 7 8 9 4 5 6 1 2 3 0 . + Ent'
  ].join(' ').split(' ')
  keys.forEach(([x,z],i)=>{
    const text=labels[i]
    if(!text||text==='_')return
    ctx.font=(text.length>2?'bold 26px':'bold 42px')+' sans-serif'
    ctx.fillText(text,(x-20)*8,(z-65)*8)
  })
  const ink=new T.CanvasTexture(canvas)
  ink.colorSpace=T.SRGBColorSpace
  ink.anisotropy=8
  const legends=mesh(table,new T.PlaneGeometry(320,120),
    new T.MeshBasicMaterial({map:ink,transparent:true,depthWrite:false}),180,-14.65,125)
  legends.rotation.x=-Math.PI/2
}

// Left and right selvedges of the hanging map at each change in its outline.
// The texture coordinates follow the painting through the folds, while
// the ridges, brass binding and turned lower edge are separate geometry.
function chart(scene,art,shadow) {
  const atlas=art.texture('desk')
  const edge=[[10,366,423],[14,337,430],[22,318,443],[40,303,477],[61,295,516],
    [90,284,531],[111,273,519],[120,274,512],[148,302,486],[179,336,457],
    [206,364,431],[211,374,426]]
  const columns=112, rows=104
  const cloth=new T.PlaneGeometry(1,1,columns,rows)
  const {position:p,uv}=cloth.attributes
  const left=[],right=[],bottom=[]
  for(let j=0;j<=rows;j++){
    const y=10+201*j/rows
    const index=edge.findIndex(([h],k)=>k>0&&h>=y)
    const a=edge[index-1],b=edge[index],f=(y-a[0])/(b[0]-a[0])
    const lo=a[1]+(b[1]-a[1])*f, hi=a[2]+(b[2]-a[2])*f
    for(let i=0;i<=columns;i++){
      const u=i/columns,x=lo+u*(hi-lo),k=j*(columns+1)+i
      const fold=x-323-y*.93
      const drape=4*Math.sin(.073*x+.019*y)+3*Math.sin(.13*x-.017*y)
      const z=71+.56*y+drape+7*Math.exp(-Math.abs(fold)/9)+
        4*Math.sin(.052*(x+y))+3*Math.cos(.09*(x-y))
      const v=y+1.3*Math.sin(.14*x)+.9*Math.sin(.08*(x+y))
      p.setXYZ(k,x,-v,z)
      uv.setXY(k,Math.min(514,x)/515,1-y/252)
      if(i===0)left.push([x,v,z])
      if(i===columns)right.push([x,v,z])
      if(j===rows)bottom.push([x,v,z])
    }
  }
  cloth.computeVertexNormals()
  const weave=surface('cloth')
  weave.repeat.set(5,4)
  const textile=finish(0xffffff,.86,{map:atlas,bumpMap:weave,bumpScale:.085})
  textile.color.multiplyScalar(1.48)
  mesh(scene,cloth,textile)
  const binding=finish(0x613723), gold=finish(0xdeae58,.43,{metalness:.26})
  for(const hem of [left,right,bottom]){
    cord(scene,binding,hem,1.65)
    cord(scene,gold,hem.map(([x,y,z])=>[x,y,z+1.45]),.68)
  }
  block(scene,gold,382,5,86,25,19,7,1.7)
  block(scene,binding,386,4,90,16,15,3,1.4)
  shadow(scene,336,110,33,160,213,.66,true)

  // The book is tilted behind the map. Project just its cover illustration
  // onto the hardback, leaving the paper edges and spine exposed.
  const book=place(scene,new T.Group(),489,177,129)
  book.rotation.set(-.47,0,-.27)
  const leather=finish(0x48312d), pages=finish(0xc2b49a)
  block(book,leather,0,5,-5,120,89,12,2)
  block(book,pages,0,2,0,116,86,13,1)
  block(book,leather,0,-2,7,120,84,4,1.5)
  const cover=new T.PlaneGeometry(118,82)
  const pos=cover.attributes.position
  for(let i=0;i<pos.count;i++){
    const q=new T.Vector3().fromBufferAttribute(pos,i).applyEuler(book.rotation).add(book.position)
    cover.attributes.uv.setXY(i,q.x/515,1+q.y/252)
  }
  mesh(book,cover,finish(0xffeacd,.74,{map:atlas}),0,-2,9.1)
}

function mouseAndOrb(table,plastic,trim,shadow) {
  const mat=finish(0x353135), seam=finish(0x473223)
  block(table,mat,436,-1,142,188,2,89,1)
  block(table,trim,436,-2,142,185,.6,86,.3)
  shadow(table,395,-2.5,161,130,65,.96)
  const mouse=place(table,new T.Group(),393,-3,153)
  mouse.rotation.y=-.31
  block(mouse,trim,0,-4,0,65,8,40,3.8)
  block(mouse,seam,0,-8,0,65,1.6,40,.7)
  block(mouse,plastic,9,-12,0,48,8,40,3.9)
  for(const z of [-10,10])block(mouse,plastic,-19,-13,z,27,7,19,2.9)
  cord(table,seam,[[361,-11,145],[354,-5,126],[348,-3,103],[355,-2,74]],1.2)

  shadow(table,374,-2.6,185,51,28,.95)
  const stone=finish(0x0f6267,.18,{metalness:.25,emissive:0x0b4347})
  oval(table,stone,371,-10.4,187,13.4,7.1,9.6)
  const light=place(table,new T.PointLight(0x54e9e4,0,36,2),369,-18,191)
  return t=>{
    const pulse=.5-.5*Math.cos(t*Math.PI*4)
    stone.emissiveIntensity=.34+1.12*pulse
    light.intensity=9+23*pulse
  }
}

function strikingHand(scene,art,shadow) {
  const arm=place(scene,new T.Group())
  const skin=finish(0xca835f,.68), joint=finish(0xac6144,.76)
  const nail=finish(0xebad8b,.5)
  // A swept forearm joins the heel of the palm. The curled fingers fold
  // back toward the viewer, with the thumb closing across the index finger.
  const forearm=oval(arm,skin,-19,118,23,27,76,21)
  forearm.rotation.z=-.64
  oval(arm,skin,11,71,24,41,37,20).rotation.z=-.49
  oval(arm,skin,30,77,24,26,23,18)
  oval(arm,skin,-2,67,34,24,26,17)
  for(let i=0;i<4;i++){
    const x=4+14.6*i,y=39+10*i,r=11-i*.48
    const jointX=x+4-i*.18
    oval(arm,skin,x,y+8,28,r+1,17,r+4).rotation.z=-.58
    oval(arm,joint,x-4,y+8,39,r-.5,10,r-2).rotation.z=-.6
    const knuckle=block(arm,skin,jointX-2,y+2,43,r*1.83,31-i,18,r*.62)
    knuckle.rotation.z=-.89
    knuckle.rotation.x=.35
    knuckle.rotation.y=.08
  }
  oval(arm,skin,-1,46,48,13,21,11).rotation.z=.45
  oval(arm,skin,9,37,55,18,9,9).rotation.z=-.52
  oval(arm,nail,16,40,62.9,7.4,4.8,1.2).rotation.z=-.52
  const shade=shadow(scene,37,72,14,120,124,.73,true)
  // Register the three poses against the rightmost pixel of each source
  // hand frame. Frame zero is entirely outside the shot.
  const grips=[null]
  for(let frame=1;frame<=3;frame++){
    const {width,pixels}=art.raw('hand',frame)
    let right=0,top=Infinity,bottom=0
    for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]){
      const x=i/4%width,y=Math.floor(i/4/width)
      if(x>right){right=x;top=y;bottom=y}
      else if(x===right){top=Math.min(top,y);bottom=Math.max(bottom,y)}
    }
    grips.push([right-7,(top+bottom)/2])
  }
  return index=>{
    arm.visible=shade.visible=index>0
    if(index<=0)return
    const [x,y]=grips[index]
    arm.position.set(x-60,69-y,20)
    shade.position.set(x-26,-y-5,14)
  }
}

export function buildDesk(scene,art) {
  const camera=new T.OrthographicCamera(0,320,0,-200,1,1200)
  camera.position.z=560
  const shadow=contacts()
  const stipple=surface('plastic'), grain=surface('walnut')
  const plastic=finish(0xc2a883,.53,{bumpMap:stipple,bumpScale:.055})
  const trim=finish(0x957559,.67)
  const wood=finish(0x693921,.59,{map:grain,bumpMap:grain,bumpScale:.25})
  const back=finish(0x46261b,.79,{map:grain,bumpMap:grain,bumpScale:.18})
  const table=place(scene,new T.Group(),0,173,0)
  table.rotation.x=.34
  block(table,wood,250,7,68,650,14,438,2)
  for(let i=0;i<5;i++)block(scene,back,250,10+i*35,-132,640,35,11,1.3)
  shadow(table,181,-.1,14,383,248,.98)
  shadow(scene,176,85,-124,442,256,.92,true)
  const display=computer(scene,art,plastic,trim,shadow)
  keyboard(table,plastic,trim,shadow)
  chart(scene,art,shadow)
  const orb=mouseAndOrb(table,plastic,trim,shadow)
  const hand=strikingHand(scene,art,shadow)

  scene.add(new T.HemisphereLight(0xfff5df,0xba967f,.93))
  place(scene,new T.DirectionalLight(0xffe8c7,2.45),-200,-315,180)
  place(scene,new T.DirectionalLight(0xaccdfc,.9),350,-80,185)
  return {camera,update(t,pose) {
    const [x,y,w,h]=pose.rect
    camera.left=x
    camera.right=x+w
    camera.top=-y
    camera.bottom=-y-h
    camera.updateProjectionMatrix()
    display(t,pose.monitor)
    orb(t)
    hand(pose.hand)
  }}
}
