import * as T from './lib/three.module.min.js'

const {PI,sin,cos}=Math
const lining=0x171628,shadow=0x0e1332,deep=0x142457,blue=0x263e90,
  ridge=0x4158a3,steel=0x8fa3c3,silver=0xdee6ef,glass=0x76d8ff

// Shape 638 faces +Z, with its origin at the brow. Build one indexed,
// painted mesh for the worker and item studio. Worn copies are fitted to
// individual head bones and disposed independently of this template.
const cache=new Map()
export function caddelliteHelm(near=true){
  if(cache.has(near))return cache.get(near)
  const xyz=[],uv=[],rgb=[],indices=[],seams=[],tint=new T.Color()
  // Each section is a sequence of rings. Keep duplicate UVs at a full
  // turn for the engraver, but weld their normals after assembly.
  function sweep(rows,n,point,wrap=true){
    for(let i=0;i<rows.length;i++){
      const start=xyz.length/3
      for(let j=0;j<=n;j++){
        const [color,x,y,z,u=0,v=0,shade=1]=point(rows[i],j/n,i)
        xyz.push(x,y,z)
        uv.push(u,v)
        tint.setHex(color).multiplyScalar(shade)
        rgb.push(tint.r,tint.g,tint.b)
        const k=start+j
        if(i&&j)indices.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k)
      }
      if(wrap)seams.push([start,start+n])
    }
  }
  // The U intervals select the turned surfaces for the etched borders.
  // V follows the metal, including the sweep at the ears and nape.
  const count=near?40:20
  function ring(rows,n=count,pattern=0){
    sweep(rows,n,([c,y,w,d,v=0],t)=>[c,w*sin(2*PI*t),y,d*cos(2*PI*t),t+pattern,v])
  }
  ring([[lining,.15,.0001,.0001],[lining,.112,.082,.10],[lining,.062,.11,.135],
    [lining,-.005,.117,.142],[shadow,-.006,.13,.157]],near?24:12)
  // Shallow flutes are struck into the dome. Each narrows to a point
  // under the button at the crown.
  sweep([[shadow,.016,.128,.155],[deep,.037,.128,.154],[blue,.052,.127,.153],
    [blue,.086,.118,.142],[blue,.12,.094,.117],[blue,.144,.063,.079],
    [ridge,.157,.033,.042],[deep,.164,.012,.014],[steel,.168,.011,.012],
    [silver,.17,.0001,.0001]],count,([c,y,w,d],t)=>{
    const a=2*PI*t,f=cos(8*a),k=1+.019*f
    return [c,w*k*sin(a),y,d*k*cos(a),t+2,y,.87+.15*f]
  })
  ring([[shadow,-.006,.13,.157],[steel,-.004,.135,.163],[silver,-.001,.136,.164],
    [deep,.004,.134,.162],[deep,.028,.134,.162,1],[steel,.031,.136,.164,1],
    [silver,.034,.135,.164,1],[shadow,.039,.126,.154,1]],count,4)

  // Three flared lames nestled one over another. Roll the free bottom
  // edge around the lining and widen behind the ear to clear the hair.
  function nape(rows,n){
    sweep(rows,n,([c,y,w,d],t)=>{
      const a=1.31+(2*PI-2.62)*t
      return [c,w*sin(a),y*(1-.43*sin(a)**4),d*cos(a),6+t,-y]
    },false)
  }
  nape([[lining,.009,.118,.142],[lining,-.128,.114,.135],[shadow,-.131,.126,.151]],near?24:12)
  nape(near?[[shadow,-.131,.126,.151],[silver,-.127,.13,.154],[blue,-.118,.13,.153],
    [deep,-.089,.129,.146],[shadow,-.085,.13,.148],[steel,-.085,.134,.154],
    [blue,-.079,.134,.153],[deep,-.049,.132,.148],[shadow,-.044,.133,.15],
    [steel,-.044,.138,.157],[blue,-.038,.138,.156],[deep,.009,.134,.153]]:
    [[steel,-.131,.126,.151],[blue,-.12,.13,.152],[deep,.009,.134,.153]],near?24:12)

  // The smith sets a fragment of the raw blue mineral into each star.
  // Bevel the rays and the recess as a single relief to avoid floating
  // parts, including when looking up into a helmet on the ground.
  function boss(x,y,z,r,side=0){
    sweep(near?[[shadow,.90,-.36],[shadow,1,0],[steel,1,.15],[silver,.92,.22],[deep,.84,.17],
      [shadow,.80,.17],[silver,.75,.26],[steel,.42,.34],[deep,.32,.29],
      [blue,.295,.35],[glass,.21,.45],[blue,.001,.48]]:
      [[shadow,1,0],[steel,.91,.22],[deep,.77,.25],[glass,.001,.5]],
      near?16:8,([c,radius,h],t,i)=>{
        if(near&&i===6)radius*=.71+.29*cos(t*16*PI)
        const a=t*2*PI,u=r*radius*sin(a),v=r*radius*cos(a)
        return [c,x+(side?side*r*h:-u),y+v,z+(side?side*u:r*h)]
      })
  }
  for(const s of [-1,1]){
    // The edge of the cheek piece curls inward under the chin.
    const cheek=[[steel,-.143,.0003,.0003,.079,.095],[blue,-.131,.012,.03,.085,.088],
      [blue,-.093,.021,.053,.103,.075],[deep,-.058,.024,.06,.115,.061],
      [blue,-.028,.025,.062,.118,.045],[shadow,.016,.022,.045,.114,.04]]
    sweep(cheek,near?16:8,([c,y,w,d,x,z],t)=>{
      const a=t*2*PI
      return [c,s*x+w*sin(a),y,z+d*cos(a),8+t,-y]
    })
    if(near){
      // A rolled edge and a second rib that sweeps out from the point.
      // Follow the ellipse of each row so they cannot lift off the cheek.
      for(const off of [0,1])sweep(cheek,6,([,y,w,d,x,z],t,i)=>{
        const a=s*off*(.46+i*.31),r=Math.min(w,off?.0019:.0028)
        return [off?steel:silver,s*x+w*sin(a)+r*sin(t*2*PI),y,z+d*cos(a)+r*cos(t*2*PI)]
      })
    }
    boss(s*.142,-.024,.027,.043,s)

    // Perpendicular sections through the curved horn, from the flared
    // socket through a single continuous cobalt-to-frost colour ramp.
    // Rows contain colour, centre, radius and tangent inclination.
    const socket=[[shadow,.038,.091,.006,.051,.94],[blue,.062,.122,.001,.052,.89],
      [deep,.077,.143,-.004,.05,.82],[steel,.08,.147,-.005,.054,.81],
      [silver,.084,.152,-.006,.055,.8],[ridge,.089,.157,-.008,.054,.78],
      [shadow,.093,.161,-.009,.048,.77],[steel,.096,.164,-.011,.049,.76],
      [deep,.099,.167,-.012,.043,.74]]
    const horn=[[0x3c55aa,.11,.176,-.017,.041,.66],[0x6375cf,.132,.19,-.026,.037,.47],
      [0x8391dc,.158,.201,-.037,.033,.31],[0xa5b0eb,.186,.208,-.049,.029,.16],
      [0xc0c8f3,.217,.211,-.061,.024,.04],[0xd3dbf6,.25,.21,-.074,.017,-.06],
      [0xe4ebff,.282,.206,-.087,.009,-.14],[0xf8faff,.31,.201,-.098,.0003,-.2]]
    const rows=near?[...socket,...horn]:[socket[0],socket[4],socket[8],horn[1],horn[3],horn[5],horn[7]]
    sweep(rows,near?16:8,([c,y,x,z,r,tilt],t)=>{
      const a=t*2*PI,slope=.38,k=1+.028*cos(8*a),u=r*k*sin(a),v=r*k*cos(a)
      return [c,s*x+u*cos(tilt),y-s*u*sin(tilt)*cos(slope)+v*sin(slope),
        z+s*u*sin(tilt)*sin(slope)+v*cos(slope),10+t,y]
    })
  }
  // A tapering nasal, creased down the centre. Leave a gap between
  // the point and the upper lip even on the smaller faces.
  sweep([[steel,-.091,.0005,.001,.167],[blue,-.079,.014,.011,.166],
    [blue,-.04,.011,.012,.164],[deep,.004,.019,.014,.162],
    [blue,.035,.03,.014,.156],[blue,.06,.02,.012,.15],
    [steel,.091,.0005,.002,.14]],8,([c,y,w,d,z],t)=>{
      const a=t*2*PI
      return [c,w*sin(a),y,z+d*cos(a)*(1+.37*cos(4*a)),12+t,y]
    })
  boss(0,.034,.176,.022)
  if(near){
    // Flush silver pins sit in the centres of alternating links.
    for(let j=1;j<12;j++){
      const a=j*PI/6
      sweep([[shadow,.006,.001],[silver,.004,.004],[steel,.0001,.005]],6,
        ([c,r,h],t)=>{
          const u=r*sin(2*PI*t)
          return [c,(.134+h)*sin(a)-u*cos(a),.016+r*cos(2*PI*t),(.162+h)*cos(a)+u*sin(a)]
        })
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const normal=g.attributes.normal,a=new T.Vector3(),b=new T.Vector3()
  for(const [i,j] of seams){
    a.fromBufferAttribute(normal,i).add(b.fromBufferAttribute(normal,j)).normalize()
    normal.setXYZ(i,a.x,a.y,a.z)
    normal.setXYZ(j,a.x,a.y,a.z)
  }
  g.userData.bakedPaint=g.userData.paintedUV=true
  cache.set(near,g)
  return g
}
