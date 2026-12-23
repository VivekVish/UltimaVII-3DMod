import {BufferGeometry,CanvasTexture,Float32BufferAttribute,MeshStandardMaterial,SRGBColorSpace} from './lib/three.module.min.js'

// Each little flake has a centre, two radii, height and angle in radians.
// The source frames differ in outline. Only the last is the sample that
// Richter describes and Leigh accepts, also found elsewhere in Britannia.
const groups=[
  [[.046,-.036,.113,.069,.093,-.67],[-.057,.07,.104,.047,.052,-.18],[-.126,-.014,.048,.026,.044,.49]],
  [[-.053,-.04,.125,.047,.058,.28],[.081,.049,.095,.058,.072,.56],[-.044,.071,.052,.039,.051,-.48]],
  [[.018,.008,.136,.054,.081,.66],[-.117,-.087,.057,.034,.03,-.53],[.125,.031,.038,.034,.063,.22]],
  [[.047,-.031,.118,.067,.095,-.52],[-.091,.047,.085,.052,.068,.05],[.084,.08,.061,.035,.041,-.8]],
  [[-.033,-.054,.108,.073,.094,-.32],[.112,.029,.076,.056,.073,.57],[-.029,.078,.089,.04,.047,-.36],
   [-.145,.039,.048,.032,.042,.51],[.106,-.094,.045,.029,.04,-.46],[-.132,.124,.026,.019,.02,.53]]
]
const outlines=[
  [[-1,.25],[-.62,.89],[.75,.55],[1,.16],[.82,-.52],[.36,-.73],[-.86,-1]],
  [[-.97,.46],[.15,.93],[.99,.04],[.92,-.41],[.27,-1],[-.21,-.68],[-.89,-.18]],
  [[-1,-.31],[-.68,.71],[-.15,.98],[.42,.68],[.48,.54],[.64,.58],[.86,.37],[1,-.68],[.75,-.95],[.38,-.94],[-.51,-.64]]
]

const meshes=[]
function flakes(frame){
  const xyz=[],rgb=[],uv=[]
  let seed=421+frame
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const face=(a,b,c,upper=false)=>{
    const light=.63+.34*random()
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const ex=c[0]-a[0],ey=c[1]-a[1],ez=c[2]-a[2]
    const nx=Math.abs(dy*ez-dz*ey),ny=Math.abs(dz*ex-dx*ez),nz=Math.abs(dx*ey-dy*ex)
    for(const [x,y,z,shade] of [a,b,c]){
      const k=light*shade
      xyz.push(x,y,z)
      rgb.push(.81*k,.9*k,1.03*k)
      // Use side projections on the edges to avoid stretching the grain
      // or mirroring the red specks onto the underside of the same chip.
      if(upper)uv.push((frame===4?.75:.25)+.98*x,.5-1.96*(z-.4*y))
      else if(ny>=Math.max(nx,nz))uv.push(.25+.98*x,.5-1.96*z)
      else uv.push(.25+.98*(nx>nz?z:x),.5-1.96*y)
    }
  }
  for(const [i,[cx,cz,w,d,h,angle]] of groups[frame].entries()){
    const cos=Math.cos(angle),sin=Math.sin(angle)
    const point=(x,y,z,v)=>[cx+x*w*cos-z*d*sin,h*y,cz+x*w*sin+z*d*cos,v]
    const ridge=point(-.18,1,.09,1.1),bottom=point(.036,0,-.09,.48)
    const rim=outlines[(i+2*frame)%outlines.length].map(([x,z])=>{
      const lip=.51+.19*x-.15*z+.15*random()
      const bevel=.59+.26*random()
      return [point(.68*x,0,.68*z,.44),point(x,.1+.14*random(),z,.75),
        point(.94*x,lip,.94*z,1),point(bevel*x,lip+.076,bevel*z,1.16)]
    })
    for(let j=0;j<rim.length;j++){
      const a=rim[j],b=rim[(j+1)%rim.length]
      face(b[0],a[0],bottom)
      for(let k=1;k<a.length;k++){
        face(a[k-1],b[k-1],a[k],k===3)
        face(a[k],b[k-1],b[k],k===3)
      }
      face(a.at(-1),b.at(-1),ridge,true)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new Float32BufferAttribute(rgb,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.userData.bakedPaint=g.userData.paintedUV=true
  g.computeVertexNormals()
  return g
}

export function drawStoneChips(b,frame){
  b.primitive(meshes[frame]??=flakes(frame))('stoneChips',0xffffff,0,0,0,1,1)
  for(const [x,z,w,d] of groups[frame])b.shade(x,-.02,z,w*4.1,d*4.7)
}

// One mottled stone finish. The right half alone carries the small
// red marks described at handoff. Leave their interpretation to Leigh.
function grain(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const g=canvas.getContext('2d')
  let seed=815
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  g.fillStyle='#acabaa'
  g.fillRect(0,0,1024,512)
  for(let i=0;i<98;i++){
    const layer=-435+random()*960,a=random()*6.28
    g.beginPath()
    for(let x=0;x<=1024;x+=3){
      g.lineTo(x,layer+.42*x+7*Math.sin(a+x*.04)+1.7*Math.sin(x*.16)+2.3*random())
    }
    g.lineWidth=.5+3*random()
    g.strokeStyle=i%3?'#fdfbf23d':'#352f2d5c'
    g.stroke()
  }
  for(let i=0;i<22;i++){
    const offset=1140*random(),slant=.1+random()*.6
    let drift=0
    g.beginPath()
    for(let y=0;y<512;y+=2){
      drift+=3*(random()-.5)
      g.lineTo(offset-y*slant+drift+6*Math.sin(y*.08),y)
    }
    g.lineWidth=.45+random()*2.1
    g.strokeStyle=i%3?'#32262077':'#fefaeeb0'
    g.stroke()
  }
  g.fillStyle='#842916'
  for(const [x,y,r] of [[729,171,20],[748,183,15],[707,174,9],[754,155,6],[877,272,13],[865,260,7]]){
    for(let i=0;i<95;i++){
      const angle=random()*6.28,k=random()*1.4
      g.beginPath()
      g.arc(x+r*k*Math.cos(angle),y+r*k*Math.sin(angle),.65+r*.46*random()**3,0,Math.PI*2)
      g.globalAlpha=.24+.66*random()
      g.fill()
    }
  }
  const noise=document.createElement('canvas')
  const n=noise.getContext('2d')
  for(const [size,opacity] of [[29,.25],[130,.13],[512,.19]]){
    noise.width=size*2;noise.height=size
    const field=n.createImageData(noise.width,size)
    for(let i=0;i<field.data.length;i+=4){
      field.data[i]=field.data[i+1]=field.data[i+2]=random()*255
      field.data[i+3]=255
    }
    n.putImageData(field,0,0)
    g.globalAlpha=opacity
    g.drawImage(noise,0,0,1024,512)
  }
  const map=new CanvasTexture(canvas)
  map.colorSpace=SRGBColorSpace
  map.anisotropy=4
  return map
}

let material
export function chipMaterial(){
  if(material)return material
  const map=typeof document==='undefined'?null:grain()
  return material=new MeshStandardMaterial({vertexColors:true,roughness:.84,map,bumpMap:map,bumpScale:.0013})
}
