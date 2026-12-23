import * as T from 'three'

const {PI,sin,cos,abs,max,min}=Math
// Exposed faces of the original cavern runs. X, Y, inward normal and
// formation. The two teleports lie in open ground, never on these walls.
const sites=[
  // The fire bend and the springs farther up the north passage.
  [625,1020,0,-1,'basalt'],[620,1020,0,-1,'coal'],[623,1011,0,1,'coal'],
  [613,1017,1,0,'basalt'],[611,1008,1,0,'basalt'],[620,1006,-1,0,'shelf'],
  [620,992,-1,0,'spring'],[611,991,1,0,'shelf'],[619,983,-1,0,'shelf'],
  [611,976,1,0,'spring'],[621,972,0,-1,'shelf'],[633,965,0,1,'shell'],
  [642,972,0,-1,'spring'],[662,964,0,1,'shelf'],[677,979,1,0,'shell'],
  // The second crossing and the long descent beside the eastern wall.
  [684,990,-1,0,'shelf'],[691,994,1,0,'quartz'],[701,999,-1,0,'amethyst'],
  [689,1008,1,0,'quartz'],[702,1010,-1,0,'quartz'],[684,1023,1,0,'shelf'],
  [699,1031,-1,0,'amethyst'],[692,1049,1,0,'shell'],[700,1058,-1,0,'spring'],
  [713,1061,0,1,'quartz'],[732,1072,-1,0,'spring'],[724,1084,1,0,'shelf'],
  [723,1102,-1,0,'shell'],[716,1127,1,0,'quartz'],[723,1136,-1,0,'shelf'],
  // Shell beds around the western turn and the scorched hall of ghosts.
  [688,1148,0,-1,'spring'],[676,1162,1,0,'shelf'],[671,1180,0,-1,'shell'],
  [654,1180,0,-1,'shelf'],[643,1189,1,0,'spring'],[655,1203,0,1,'shell'],
  [650,1212,0,-1,'spring'],[641,1203,0,1,'shelf'],[630,1212,0,-1,'shell'],
  [609,1203,0,1,'spring'],[579,1212,0,-1,'shell'],[554,1202,0,1,'basalt'],
  [533,1207,1,0,'coal'],[531,1199,1,0,'basalt'],[551,1171,0,1,'basalt'],
  // Leave the blood trail, the actual fields and the red gate alone.
  [531,1165,1,0,'amethyst'],[540,1166,-1,0,'basalt'],[532,1142,1,0,'amethyst'],
  [539,1146,-1,0,'quartz'],[531,1136,1,0,'basalt'],[540,1135,-1,0,'amethyst']
]

// Lift the rock itself into lobed pockets. This is also the height used
// by wall builders, hanging deposits and the wet margins of the cave.
const vaults=[[624,1016,11,7,1.17],[616,986,9,14,2.46],[695,1005,12,13,1.9],
  [651,1207,17,8,1.91],[538,1203,11,13,1.32]]
export function despiseVault(x,z){
  if(x<525||x>709||z<972||z>1216)return 0
  for(const [cx,cz,w,d,h] of vaults){
    if(abs(x-cx)>=w||abs(z-cz)>=d)continue
    return h*max(0,1-((x-cx)/w)**2-((z-cz)/d)**2)**2
  }
  return 0
}

// Colour the existing rock itself so the chamber changes progressively
// as one turns a corner. Use world positions, never the camera or the
// source object number, to keep the seam continuous over split walls.
const beds=[
  [625,1016,16,12,1.53,.87,.64], [616,986,16,19,.69,1.33,1.21],
  [695,1005,17,23,.79,.98,1.5], [651,1207,22,13,1.62,1.19,.74],
  [538,1203,15,18,1.39,.83,.68], [535,1140,14,20,1.18,.81,1.41]
]
export function despiseStrata(state,verts,color){
  if(!state?.dungeon||state.map!==0)return
  for(const [x,z,w,d,r,g,b] of beds){
    if(abs(state.x-x)>w+54||abs(state.y-z)>d+54)continue
    for(let i=0;i<verts.length;i+=3){
      const u=verts[i]-x,v=verts[i+2]-z
      if(abs(u)>=w||abs(v)>=d)continue
      const f=max(0,1-u*u/(w*w)-v*v/(d*d))
      const band=cos(verts[i+1]*7.5+.586*u+.36*v)
      const amount=f*f*(.94+.38*band)
      color[i]*=1+(r-1)*amount
      color[i+1]*=1+(g-1)*amount
      color[i+2]*=1+(b-1)*amount
    }
  }
}

// All the mineral, fossil and fungus surfaces share one opaque pass.
// Keep the occasional luminous edge and the slick wet rock in the same
// batch as the matte shell. Both channels are carried in the UVs.
let finish
function material(noise){
  if(finish)return finish
  finish=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
  finish.onBeforeCompile=shader=>{
    const vars='varying vec3 outcrop; varying vec2 surface;\n'
    shader.uniforms.veins={value:noise}
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\noutcrop=position;surface=uv;')
    shader.fragmentShader=vars+'uniform sampler2D veins;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 rockUV=vec2(outcrop.x+.51*outcrop.z,outcrop.y+.24*outcrop.z-.14*outcrop.x);
        float grit=texture2D(veins,rockUV*2.8).b;
        float cut=texture2D(veins,rockUV*.67).b;
        float seam=sin(43.*rockUV.y+3.4*cut+1.1*grit);
        float vein=smoothstep(.91,.99,seam);
        diffuseColor.rgb*=.58+.67*grit+.29*cut+.26*vein;
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.87-.69*surface.y+.17*(grit-.5),.16,1.);
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
        totalEmissiveRadiance+=diffuseColor.rgb*surface.x*(.84+.78*grazing*grazing);
      `)
  }
  return finish
}

export function despiseGalleries(parent,{state,walls,covered,occupied,compact,key,seed,noise,height}){
  if(!state?.dungeon||state.map!==0||state.x<500||state.x>766||state.y<927||state.y>1246)return
  const p=[],colors=[],uv=[],indices=[],lights=[]
  const color=new T.Color()
  for(const [x,z,nx,nz,kind] of sites){
    const range=max(abs(x-state.x),abs(z-state.y))
    if(range>31)continue
    // Demand a continuous stone backing and an open, covered room on
    // this side. Never infer a formation from a single loaded corner.
    const clear=i=>{
      const a=x+nz*i,b=z-nx*i,wall=key(a,b),tile=key(a+nx,b+nz)
      return walls.has(wall)&&covered.has(wall)&&covered.has(tile)&&!walls.has(tile)&&!occupied.has(tile)
    }
    if(!clear(-1)||!clear(0)||!clear(1))continue
    const near=!compact&&range<19
    const random=seed(7*x+nx,11*z+nz)
    function vertex(u,h,d,tint,light=1,glow=0,wet=.35){
      // Stay on the wall side of the nearest walkable tile centre even
      // on a one-tile ledge. Tuck roots under the real stone.
      d=min(h>2.58?1.46:.926,d)
      p.push(x+nz*u+nx*d,h,z-nx*u+nz*d)
      color.setHex(tint)
      colors.push(color.r*light,color.g*light,color.b*light)
      uv.push(glow,wet)
    }
    function strip(a,b,n,loop=true){
      for(let i=0;i<n-(loop?0:1);i++){
        const q=(i+1)%n
        indices.push(a+i,b+i,b+q,a+i,b+q,a+q)
      }
    }
    function light(h,power,warm=false){
      const v=new T.Vector3(x+nx*1.85,h,z+nz*1.85)
      if(warm)v.firePower=power
      else v.wispPower=power
      lights.push(v)
    }
    // Deposit a broken lip of limestone around each inclusion. The back
    // rings run right into the wall, even where the cave surface recedes.
    function crust(u,y,w,h,depth,tint){
      const n=near?17:11,phase=random()*5
      let last
      for(const [size,d] of [[1.08,.107],[1,.487],[.85,.576],[.56,depth],[.001,depth-.04]]){
        const start=p.length/3
        for(let j=0;j<n;j++){
          const a=j*PI*2/n
          const r=size*(1+.067*sin(a*7+phase)+.117*cos(3*a-phase))
          vertex(u+w*r*cos(a),y+h*r*sin(a),d+r*.077*sin(a*6+phase),tint,.8+.26*cos(a*7+phase))
        }
        if(last!==undefined)strip(start,last,n)
        last=start
      }
    }
    // Calcite straws and little wet curtains follow the height of the
    // rock above them. Below head height the original passage stays open.
    function straws(){
      const rng=seed(z*61,x*113),wet=kind==='spring',hot=kind==='coal'
      const n=near?6:4
      for(let i=0;i<(near?19:11);i++){
        const u=2.15*(rng()-.5),d=.638+.701*rng()
        const y=height(x+u*nz+d*nx,z-u*nx+d*nz)+.56
        const len=min(y-2.653,.91+rng()*(wet?2.24:1.26))
        const width=(i%3?.055:.15)*(.52+rng()),slope=(rng()-.5)*.186
        const color=wet?0x72b6aa:hot?0xa76447:0x7f7886
        let last
        for(const [t,r] of [[0,1.64],[.48,.87],[.69,.52],[.906,.17],[1,.017]]){
          const start=p.length/3
          for(let j=0;j<n;j++){
            const a=2*PI*j/n
            vertex(u+r*width*cos(a)+slope*t,y-t*len,d+r*width*sin(a),
              color,.49+.48*rng(),t>.85?(wet?.95:hot?.35:.083):0,.85)
          }
          if(last!==undefined)strip(start,last,n)
          last=start
        }
      }
    }
    // Fused shafts of columnar basalt. A few joints carry orange
    // reflected heat. Their broken caps are individually pitched.
    function columns(heated){
      const n=6
      for(let i=-3;i<=3;i++){
        const u=i*.374,r=.25+random()*.091,depth=.472+.104*random()
        const top=.32+(3.06-.64*abs(i))*(.51+.59*random())
        const phase=random()*PI,tilt=.216*(random()-.5),joint=.23+random()*.39
        const hot=heated&&i%3!==0
        const tint=i%2?0x645050:0x524850
        const profile=[[-.17,1.34,.4],[.11,1.16,.72],[joint-.026,1,.83],
          [joint,.983,.82],[joint+.024,1.01,.88],[.94,.94,1.03],[1,.84,1.25],[1,.001,.9]]
        let last
        for(const [f,scale,shade] of profile){
          const start=p.length/3
          for(let j=0;j<n;j++){
            const a=j*PI/3+phase,radius=r*scale
            const h=f*top+tilt*scale*sin(a)+.053*cos(4*a+f)
            const ember=f===joint&&hot
            vertex(u+radius*cos(a)+f*tilt,h,depth+radius*sin(a),ember?0xff6833:tint,
              shade*(.84+.15*sin(a*3)),ember?3.36:0,.62)
          }
          if(last!==undefined)strip(last,start,n)
          last=start
        }
      }
    }
    // Radial, six-sided mineral growths. Split the faces at each
    // edge to pick up hard glints, then bevel and terminate each tip.
    function geode(violet){
      const body=violet?0x8e6cad:0x348c9a,tip=violet?0xf4cffa:0xaffbff
      const base=.405+.7*random()
      crust(0,base+.33,1.024,.641,.62,0x4d4756)
      for(let i=0;i<(near?24:13);i++){
        const a=i*2.4,rho=Math.sqrt(i/24),u=.88*rho*cos(a),y=base+rho*.46*sin(a)
        const length=(1.24-rho*.74)*(.57+.66*random()),r=.038+length*.097
        const tilt=.31*sin(a)+u*.77,depth=.39+random()*.233
        const start=p.length/3
        const phase=random()*.87,glow=.21+.59*random()
        for(let j=0;j<6;j++){
          const shade=.72+.23*cos(phase+j*1.62)
          for(const [t,w,shadeFactor,lum] of [[0,1,.21,.04],[.72,1,.86,.23],[.83,.971,1,.38],[1,.015,1.26,1.26]]){
            for(const k of [j,j+1]){
              const theta=k*PI/3+phase
              vertex(u+t*length*sin(tilt)+w*r*cos(theta),y+t*length*cos(tilt),
                .285+depth*t+w*r*sin(theta),t===1?tip:body,shade*shadeFactor,lum*glow,.978)
            }
          }
          for(let q=start+j*8;q<start+j*8+6;q+=2)strip(q,q+2,2,false)
        }
      }
      light(base+1.18,violet?1.84:3.17)
    }
    // Layered shelves of luminous cave fungus. Scalloped growing edge,
    // fluted gills underneath, a darker moist crust above.
    function brackets(spring){
      const n=near?14:8
      const phase=2*PI*random()
      for(let i=0;i<(near?14:8);i++){
        const y=.267+2.25*random(),u=.628*sin(phase+y*2.1)+.74*(random()-.5)
        const w=.097+random()*.258,d=.295+.186*random()
        const hue=i%3?0x559887:0x82a4b2
        let last
        for(const [radius,level,tint,lum] of [[.08,-.39,0x344944,0],[.83,-.146,hue,.31],
          [1,-.037,hue,1.14],[.982,.031,0x8ecbae,.57],[.681,.127,0x487076,.083],
          [.12,.25,0x213337,0]]){
          const start=p.length/3
          for(let j=0;j<n;j++){
            const a=PI*j/(n-1),f=sin(a)
            const roll=.102*sin(4*a+i)+.054*cos(7*a)
            const rim=radius*(1+.046*cos(6*a+i))
            vertex(u+rim*w*cos(a),y+w*(level+roll*rim),
              radius<.2?.162:.43+rim*d*f,tint,level<0&&j%2?.51:1,lum*(spring?1:.58),.79)
          }
          if(last!==undefined)strip(last,start,n,false)
          last=start
        }
      }
      if(spring)light(1.39,3.15)
    }
    // A weathered ammonite cast in relief. Model its logarithmic whorl
    // with the growth ribs following the widening aperture.
    function fossil(){
      const turns=4.86*PI,n=near?156:76,m=near?9:7
      const mid=1.45
      crust(0,mid,1.14,1.173,.656,0x907862)
      for(let i=0;i<=n;i++){
        const t=i/n,a=t*turns+.09,r=.068*Math.exp(t*2.51)
        const rib=(.5+.5*cos(2*PI*t*39))**3
        const tube=r*(.384+.069*rib)
        const start=p.length/3
        for(let j=0;j<m;j++){
          const theta=j*2*PI/m,radius=r+tube*cos(theta)
          vertex(radius*cos(a),mid+radius*sin(a),.636+min(.172,tube)*sin(theta),
            i%9===0?0x8b6743:0xc0a989,.39+.56*rib+.13*sin(theta),.053,.49)
        }
        if(i)strip(start-m,start,m)
      }
      for(let j=0;j<8;j++){
        const a=j*PI*.25+.1,wx=.896*cos(a),hy=.924*sin(a)
        crust(wx,mid+hy,.21+random()*.166,.128+random()*.19,.643,0x776653)
      }
      light(1.876,1.94,true)
    }
    if(kind==='shell')fossil()
    else if(kind==='spring'||kind==='shelf')brackets(kind==='spring')
    else if(kind==='quartz'||kind==='amethyst')geode(kind==='amethyst')
    else{
      columns(kind==='coal')
      if(kind==='coal')light(1.23,4.23,true)
    }
    if(kind==='spring'||kind==='coal'||kind==='amethyst')straws()
  }
  if(!p.length)return
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh=new T.Mesh(geometry,material(noise))
  mesh.name='Despise formations'
  parent.add(mesh)
  return lights
}
