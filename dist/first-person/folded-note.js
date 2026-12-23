import {BufferGeometry,Color,Float32BufferAttribute,LatheGeometry,Vector2} from './lib/three.module.min.js'

// Four overlapping flaps. Keep the address side blank: reading the
// original scroll is how the player discovers its contents and author.
function parchment(){
  const positions=[],pigment=[],uv=[],indices=[]
  function vertex([x,y,z,tone]){
    const i=positions.length/3
    positions.push(x,y,z)
    pigment.push(...new Color(tone).toArray())
    uv.push(.5+x/.62,.5-z/.42)
    return i
  }
  function flap(vertices,centre){
    // Share the top normals across a sheet but keep its cut edge sharp.
    const top=vertices.map(vertex),mid=vertex(centre)
    const side=vertices.map(vertex),under=vertices.map(([x,y,z])=>vertex([x,y-.005,z,0x754522]))
    for(let i=0;i<vertices.length;i++){
      const j=(i+1)%vertices.length
      indices.push(mid,top[j],top[i],side[i],side[j],under[i],under[i],side[j],under[j])
    }
  }
  const edge=0xc89552,cream=0xffe3a2,fold=0x996138
  flap([[-.303,.015,-.19,edge],[.002,.022,-.006,fold],[-.3,.015,.19,edge]],
    [-.21,.019,0,0xf9d591])
  flap([[.301,.015,-.187,edge],[.303,.014,.19,edge],[0,.022,0,fold]],
    [.21,.019,0,0xe6bc79])
  flap([[-.301,.017,.192,edge],[-.035,.022,-.031,fold],[.044,.023,-.029,fold],
    [.298,.017,.188,cream],[.19,.015,.196,edge],[-.146,.016,.193,cream]],
    [.02,.023,.133,0xf2ce86])
  flap([[-.303,.02,-.187,edge],[-.194,.016,-.192,cream],[.151,.016,-.193,edge],
    [.301,.018,-.186,cream],[.025,.034,.057,0xe8ae5d],[-.03,.035,.056,edge]],
    [-.006,.026,-.058,cream])
  const sheet=new BufferGeometry()
  sheet.setIndex(indices)
  sheet.setAttribute('position',new Float32BufferAttribute(positions,3))
  sheet.setAttribute('color',new Float32BufferAttribute(pigment,3))
  sheet.setAttribute('uv',new Float32BufferAttribute(uv,2))
  sheet.userData.bakedPaint=sheet.userData.paintedUV=true
  sheet.computeVertexNormals()
  return sheet
}

// Let the wax pool beyond the pressed rim, with a few smaller drips.
function seal(){
  const surface=new LatheGeometry([[0,-.01],[.064,-.01],[.077,.004],[.079,.009],[.076,.012],
    [.066,.014],[.062,.019],[.058,.02],[.055,.017],[.052,.013],[0,.013]]
    .map(p=>new Vector2(...p)),48)
  const pos=surface.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),t=Math.atan2(x,z)
    const k=Math.hypot(x,z)<.067?1:1+.084*Math.sin(5*t)+.047*Math.cos(8*t)+.028*Math.sin(19*t)
    pos.setXYZ(i,k*x,pos.getY(i),k*z)
  }
  surface.computeVertexNormals()
  return surface
}

let paper,wax
export function drawFoldedNote(b){
  const half=Math.PI/2,brown=0x985a32,cord=0x383b50,red=0x952c29
  b.shade(0,-.021,0,.86,.59)
  b.block('linen',brown,0,.006,0,.599,.01,.378)
  b.block('linen',0xe6c283,0,.011,0,.604,.006,.381)
  b.primitive(paper??=parchment())('linen',0xffffff,0,0,0,1,1)
  for(const s of [-1,1]){
    const tilt=s*.031
    b.cylinder('iron',cord,s*.151,.027,.019,.012,.314,.012,half+tilt)
    b.cylinder('iron',cord,s*.151,.026,.029,.009,.314,.009,half+tilt)
    b.cylinder('iron',cord,s*.304,.016,.024,.012,.023,.022)
  }
  b.block('iron',cord,0,.001,.024,.611,.002,.021)
  b.primitive(wax??=seal())('polished',red,0,.031,.025,1,1)
  if(!b.near)return
  b.ring('polished',0xc74a32,0,.049,.025,.14,.14,.024,0,half)
  for(let n=0;n<6;n++){
    const t=n*Math.PI/3
    b.ring('polished',0x692021,.018*Math.sin(t),.044,.025+.018*Math.cos(t),.026,.058,.019,0,half,t)
  }
  b.ball('polished',0xb83b2f,0,.046,.025,.021,.008,.021)
  for(const [x,z,r] of [[.058,.088,.022],[-.086,.013,.019],[-.095,.034,.009]]){
    b.ball('polished',red,x,.024,z,r,.012,r*.92)
  }
}
