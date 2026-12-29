import * as T from 'three';
import {fadeDetail,groundFocus,meadowEnd} from './ground-detail.js';

// Low groundcover is grouped by species. One geometry per species, with
// placement and color determined entirely by the live terrain and tile seed.
const breeze={value:0}, storm={value:0};
const tau=2*Math.PI, {sin,cos}=Math;
const plants=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const blooms=plants.clone();
const tall=kind=>kind==='flowers'||kind==='poppies'||kind==='oat';
blooms.customProgramCacheKey=()=>'meadow-blooms';
plants.onBeforeCompile=blooms.onBeforeCompile=function(shader){
  shader.uniforms.t=breeze;
  shader.uniforms.storm=storm;
  shader.vertexShader='uniform float t,storm;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 anchor=instanceMatrix[3].xyz;
    float a=sin(dot(anchor.xz,vec2(.89,.39))+t*1.78);
    float b=sin(dot(anchor.xz,vec2(3.1,1.3))+t*3.48);
    float bend=max(0.,position.y);
    transformed+=transpose(mat3(instanceMatrix))*vec3(.11,0.,.043)*bend*bend*(a+.28*b)*(1.+storm);
  `);
  if(this===blooms)fadeDetail(shader,22,meadowEnd);
  else fadeDetail(shader);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
    '#include <normal_fragment_begin>\nnormal*=faceDirection;');
};

const models=new Map();
function model(kind) {
  if(models.has(kind))return models.get(kind);
  const p=[],c=[],index=[];
  function point(x,y,z,color,l=1) {
    const tint=new T.Color(color);
    p.push(x,y,z);
    c.push(tint.r*l,tint.g*l,tint.b*l);
  }
  function leaf(x,h,z,a,length,rise,w,color,bow=0) {
    const i=p.length/3, dx=length*cos(a),dz=length*sin(a);
    if(rise>.22){
      for(let j=0;j<=5;j++){
        const t=j/5, width=w*(1.-t*t)*.61;
        for(const s of [-1,1])point(x+dx*t*t-s*width*sin(a),h+rise*t+bow*sin(Math.PI*t),
          z+dz*t*t+s*width*cos(a),color,(.36+.7*t)*(s===1?1.1:.93));
        const k=i+2*j;
        if(j>0)index.push(k-2,k-1,k,k,k-1,k+1);
      }
      return;
    }
    point(x,h,z,color,.53);
    for(const s of [-1,1])point(x+dx*.53-s*w*sin(a),h+rise*.53+bow,z+dz*.53+s*w*cos(a),color,s===1?1.18:.94);
    point(x+dx,h+rise,z+dz,color,1.27);
    index.push(i,i+1,i+2,i+2,i+1,i+3);
  }
  function stalk(x,z,h0,h1,w,color){
    const i=p.length/3;
    for(let j=0;j<4;j++){
      const a=j*tau/3;
      point(x+w*cos(a),h0,z+w*sin(a),color,.41);
      point(x+w*.71*cos(a),h1,z+w*.71*sin(a),color,1.4);
      if(j<3)index.push(i+j*2,i+j*2+1,i+j*2+2,i+j*2+2,i+j*2+1,i+j*2+3);
    }
  }
  if(kind==='reed'||kind==='oat') {
    const reed=kind==='reed';
    for(let i=0;i<(reed?28:13);i++){
      const a=i*2.39996,h=(reed?.97:.56)*(.75+.21*sin(i*2.7));
      const x=.19*cos(a),z=.19*sin(a);
      leaf(x,-.025,z,a,.24,h*.74,.021,reed?0x8c9a40:0xb4a260,.14);
      if(i%3)continue;
      stalk(x,z,-.02,h,.007,0x9a9e57);
      if(reed)stalk(x,z,h*.77,h*.98,.024,0x6a3822);
      else for(let j=0;j<9;j++)leaf(x,h*.77+j*.014,z,j*2.4,.023,.047,.008,0xe6c984);
    }
  } else if(kind==='bunchgrass'){
    // Curled, straw-coloured blades retain a small amount of green at
    // the base. A few dry seed heads stand above the rest of the bunch.
    for(let i=0;i<33;i++){
      const a=i*2.39996,r=.062+.051*sin(1.62*i);
      const x=r*cos(a),z=r*sin(a),h=.168+.086*cos(a*1.34)-.78*r;
      leaf(x,-.018,z,a,.19+.11*sin(a*2.4),h,.011,
        [0xb5995b,0x927d43,0xd4b675,0x969557][i%4],.096+.021*sin(a));
      if(i%8===0){
        stalk(x,z,-.02,.21+h,.004,0xb0954d);
        stalk(x,z,.21+h,.259+h,.011,0xdab265);
      }
    }
  } else if(kind==='sage'){
    for(let i=0;i<17;i++){
      const a=i*2.39996,r=.19+.15*sin(i*3.78),h=.42-.6*r+.09*cos(i*3.65);
      const x=r*cos(a),z=r*sin(a);
      leaf(0,-.03,0,a,r,h,.015,0x705231);
      for(let j=0;j<8;j++){
        // Follow the bow of taller stems, including at their low forks.
        const f=.42+j*.081,along=h>.22?f*f:f;
        leaf(x*along,h*f-.03,z*along,a+j*2.4,.078+.051*cos(i+j),.095+.041*sin(i+j),
          .023,[0xa9a05a,0x9b9e6a,0x7e834b,0x868f67][(i+j)%4],.032);
      }
    }
  } else if(kind==='fern'||kind==='bracken') {
    const pine=kind==='bracken';
    for(let i=0;i<8;i++){
      const a=i*2.39996,l=.37+.16*sin(i*3.5),dx=cos(a)*l,dz=sin(a)*l;
      const h=.14+.26*(1-l)-(pine?.09+.07*cos(a):0);
      const y=f=>h*f+.19*sin(f*Math.PI)-.018;
      for(let j=0;j<11;j++){
        const f=j/11,x=f*dx,z=f*dz;
        leaf(x,y(f),z,a,l*.108,y(f+.108)-y(f),.006,pine?0x7a8045:0x889744);
        if(j<2)continue;
        const len=.015+.122*sin(f*Math.PI);
        for(const s of [-1,1]){
          if(!pine)leaf(x,y(f),z,a+s*.97,len,.027,.019,0x659042,.021);
          else {
            const tint=[0x536f37,0x637a3e,0x6d8044,0x7d8b4a][Math.floor(f*4)];
            leaf(x,y(f),z,a+s*(1.33-.61*f),len*.94,.014+.016*sin(i+j*s),
              .011+.006*sin(f*Math.PI),tint,.011);
          }
        }
      }
    }
  } else if(kind==='needles'){
    // Paired needles drop in small fans. Keep the tips just proud of
    // the soil so their silhouettes survive a grazing view.
    for(let i=0;i<22;i++){
      const a=i*2.4,r=.12+.44*(.5+.5*cos(5.71*i));
      const x=r*cos(a),z=r*sin(a),len=.091+.041*cos(i);
      for(const s of [-1,1])leaf(x,.004,z,a*1.62+s*.187,len,.006,.007,
        [0x835135,0xad6d39,0x917044,0xcb9858,0x71543b][i%5],.008);
    }
  } else if(kind==='sprig'){
    // A broken bough with tapered bark, forked joints and a few spent
    // needles. Model the underside too for low third-person angles.
    function twig(x,y,z,a,len,r,h){
      const start=p.length/3;
      for(let j=0;j<4;j++){
        const u=cos(j*tau/4)*r,v=sin(j*tau/4)*r,k=start+2*j,m=start+(2*j+2)%8;
        point(x-u*sin(a),y+v,z+u*cos(a),0x623e2b,.72+v/r*.48);
        point(x+len*cos(a)-u*.46*sin(a),y+h+v*.46,z+len*sin(a)+u*.46*cos(a),
          0x76503a,.78+v/r*.52);
        index.push(k,k+1,m,m,k+1,m+1);
      }
      index.push(start,start+2,start+4,start,start+4,start+6);
    }
    twig(-.44,.022,0,.21,.244,.024,.009);
    twig(-.205,.031,.051,-.067,.251,.018,.014);
    twig(.045,.045,.034,-.29,.38,.014,-.035);
    twig(-.15,.037,.046,-.87,.29,.012,-.029);
    twig(.02,.044,.032,.75,.32,.013,.024);
    twig(.183,.061,.183,.33,.19,.008,.017);
    for(let i=0;i<11;i++){
      const t=i/10;
      for(const s of [-1,1])leaf(.09+t*.156,.054+t*.017,.095+t*.147,
        .75+s*(.66+.23*cos(i)),.094-.036*t,.028+.022*sin(i*3),.008,
        i%2?0x828049:0x59653a,.009);
    }
  } else if(kind==='sorrel'){
    // Short stems carry three folded heart-shaped leaflets.
    for(let i=0;i<12;i++){
      const a=i*2.4,r=.044+.019*i,x=r*cos(a),z=r*sin(a),h=.16-r*.28+.035*sin(i*3.9);
      stalk(x,z,-.01,h,.003,0x879c57);
      for(let j=0;j<3;j++){
        const u=a+j*tau/3;
        for(const s of [-1,1])leaf(x,h,z,u+s*.26,.06,.021,.022,i%3?0x587944:0x728849,.013);
      }
    }
  } else if(kind==='litter'){
    for(let i=0;i<25;i++){
      const a=i*2.4,r=.45+.33*sin(i*1.4);
      leaf(cos(a)*r,.002,sin(a)*r,a*1.63,.074+.046*cos(i),.01,.027,
        [0x996238,0x76513a,0xbb7a3e,0xd5a951,0x715535][i%5],.013);
    }
  } else if(kind==='plantain'){
    for(let j=0;j<3;j++){
      const x=.11*cos(j*2.4),z=.11*sin(j*2.4),size=1-.18*j;
      for(let i=0;i<10;i++){
        const a=i*2.39996+2.8*j;
        leaf(x,-.014,z,a,size*(.14+.06*cos(a*1.36)),.04+.06*sin(a*1.75),
          .036*size,i%2?0x76833a:0x638036,.055);
      }
      if(j===0){
        stalk(x,z,-.019,.18,.004,0x9b9e42);
        stalk(x,z,.178,.218,.012,0x926436);
      }
    }
  } else if(kind==='poppies'){
    for(let i=0;i<4;i++){
      const a=i*2.4,x=.16*cos(a),z=.16*sin(a),h=.29+.112*cos(a*1.73);
      stalk(x,z,-.021,h,.005,0x75843b);
      for(let j=0;j<5;j++)leaf(x,h*(.17+j*.09),z,a+j*2.4,.109,.01,.022,0x537535,.032);
      for(let j=0;j<5;j++)leaf(x,h,z,a+j*tau/5,.064,.04+.017*cos(a+j),
        .042,j%2?0xd44123:0xba281b,-.009);
      stalk(x,z,h,h+.027,.015,0x2e1910);
    }
  } else if(kind==='flowers') {
    for(let i=0;i<5;i++){
      const a=i*2.4,x=.19*cos(a),z=.19*sin(a),h=.33+.094*sin(a*1.73);
      stalk(x,z,-.02,h,.005,0x819139);
      for(let j=0;j<3;j++)leaf(x,h*(.23+j*.15),z,a+j*2.4,.085,.04,.023,0x6c8b39);
      for(let j=0;j<8;j++)leaf(x,h,z,a+j*tau/8,.047,.016*sin(j*2.3)+.017,.016,0xffffef,.009);
      stalk(x,z,h,h+.022,.018,0xfaba2e);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(c,3));
  geometry.setIndex(index);
  // Soften the normals of thin blades, retaining their response to sun.
  geometry.computeVertexNormals();
  const n=geometry.attributes.normal;
  for(let i=0;i<n.count;i++)n.setXYZ(i,n.getX(i)*.48,.83+Math.abs(n.getY(i))*.17,n.getZ(i)*.48);
  models.set(kind,geometry);
  return geometry;
}
const rock=new T.DodecahedronGeometry(.5,1);
const chip=new T.IcosahedronGeometry(.5);
const rockFinish=new T.MeshStandardMaterial({roughness:.78});
const detailDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
rockFinish.onBeforeCompile=detailDepth.onBeforeCompile=shader=>fadeDetail(shader);
const swarm=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
const wing=new T.BufferGeometry();
const vertices=[],hues=[],faces=[];
for(const side of [-1,1]) {
  const edge=[[0,-.016],[.03,-.036],[.047,-.022],[.036,0],[.058,.039],[.053,.047],[.023,.04],[0,.018]];
  const start=vertices.length/3;
  for(const f of [.82,1])for(const [x,z] of edge){
    vertices.push(x*f*side,0,z*f);
    hues.push(...(f<1?[1,1,1]:[.08,.045,.025]));
  }
  for(let j=1;j<edge.length-1;j++)faces.push(start,start+j,start+j+1);
  for(let j=start;j<start+7;j++)faces.push(j,j+8,j+1,j+8,j+9,j+1);
}
wing.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
wing.setAttribute('color',new T.Float32BufferAttribute(hues,3));
wing.setIndex(faces);
const lightBugs=new T.PointsMaterial({size:.19,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
for(const m of [swarm,lightBugs]){
  const butterfly=m===swarm;
  m.customProgramCacheKey=()=>butterfly?'butterflies':'fireflies';
  m.onBeforeCompile=shader=>{
    shader.uniforms.t=breeze;
    shader.uniforms.groundFocus=groundFocus;
    shader.vertexShader='uniform float t;uniform vec2 groundFocus;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 start=${butterfly?'instanceMatrix[3].xyz':'position'};
      float detail=1.-smoothstep(8.,12.,distance(start.xz,groundFocus));
      float f=dot(start.xz,vec2(1.34,4.52));
      float a=t*(1.66+.38*sin(f))+f;
      vec3 flight=vec3(.55*cos(a)+.19*cos(a*2.5),.16*sin(1.8*a)+.031*cos(a*5.),.42*sin(a));
      ${butterfly?`
        float flap=.62+.81*sin(t*31.+f);
        vec2 wings=vec2(position.x*cos(flap),position.z);
        transformed.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*wings;
        transformed.y=abs(position.x)*sin(flap);
        transformed*=detail;
      `:`vPulse=detail*pow(.5+.5*sin(f+2.1*t),3.);`}
      transformed+=flight;
    `);
    if(!butterfly){
      shader.vertexShader='varying float vPulse;\n'+shader.vertexShader;
      shader.fragmentShader='varying float vPulse;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float r=length(gl_PointCoord-.5);
        outgoingLight=vec3(1.41,1.12,.36)*vPulse*(3.*exp(-800.*r*r)+.42*exp(-24.*r*r));
        #include <opaque_fragment>
      `);
    }
  };
}
export function animateWilds(t,raining,state) {
  breeze.value=t;
  storm.value=+raining;
  const hour=state?.hour??10, outside=!state?.inside&&!state?.dungeon&&!raining;
  swarm.visible=outside&&hour>=7&&hour<18;
  lightBugs.visible=outside&&(hour>=18||hour<6);
}

export function dressLandscape(out,sites,compact) {
  const batches=new Map(),glow=[];
  // Keep the tile's random sequence intact, including sizes drawn after
  // gravel or reeds. Only retain tall plants in the outer band.
  let distant;
  function add(kind,x,z,size,yaw,color,y=0){
    if(distant&&!tall(kind))return;
    if(!batches.has(kind))batches.set(kind,[]);
    batches.get(kind).push({x,y,z,size,yaw,color});
  }
  function firefly(x,y,z){
    if(!distant)glow.push(x,y,z);
  }
  for(const site of sites){
    const {x,z,forest,pine,kind,shore,rnd,shape,lane,dry,roots}=site;
    distant=site.distant;
    const r=rnd(),angle=rnd()*tau;
    if(dry&&!shore&&kind==='sand'&&!lane){
      if(distant)continue;
      // Sparse colonies in sheltered hollows and around the roots of
      // the authored cacti. Leave foundations and entrances uncluttered.
      const field=.46*sin(x*.35+z*.59)+.33*cos(z*.51-x*.38)+.21*sin(z*1.12+x*.78);
      const cover=dry*(.026+.36*Math.max(0,field)+.71*roots)*(compact?.68:1);
      if(r<cover&&(shape===10||shape===111||roots)){
        const x0=x+.31*cos(angle),z0=z+.31*sin(angle);
        const sage=rnd()<.22;
        const size=.59+.73*rnd();
        add(sage?'sage':'bunchgrass',x0,z0,size,angle,rnd()<.54?0xffebc9:0xe5e6ce);
        if(!compact&&rnd()<.64){
          const a=angle+1.54;
          add('bunchgrass',x0+.31*cos(a),z0+.31*sin(a),size*.58,a,0xe9d7a9);
        }
      }
      if(rnd()<(.085+.14*Math.max(0,-field)+.24*roots)*dry){
        const reach=.15+.48*rnd(),size=.045+.28*rnd()**3;
        for(let j=0;j<(compact?4:8);j++){
          const a=rnd()*tau,d=reach*rnd();
          add('chip',x+cos(a)*d,z+sin(a)*d,j?.021+size*rnd()**4*.65:size,a,
            [0xa5724d,0x886150,0x685142,0xb4906c,0xcaa578][j%5]);
        }
      }
      continue;
    }
    if(lane&&lane.quality>.25&&!shore&&['dirt','grass','scrub'].includes(kind)){
      const d=Math.hypot(lane.dx,lane.dz),margin=d-lane.width;
      const edge=margin>-.55&&margin<.9;
      if(r<(edge?.83:.29)&&margin<.72){
        const n=compact?4:edge?11:6;
        for(let j=0;j<n;j++){
          const a=rnd()*tau,spread=.43*rnd();
          const size=.027+rnd()**3*(edge?.14:.061);
          add('chip',x+spread*cos(a),z+spread*sin(a),size,a,
            [0x887560,0x9d8b76,0x716759,0x584d43,0xb8a286][j%5]);
        }
      }
      if(!compact&&edge&&r<.71)add('plantain',x+.17*cos(angle),z+.19*sin(angle),.62+.54*rnd(),angle,0xffefa6);
      if(margin>.08&&margin<1.66&&sin(.37*x+.6*z)>.26&&r<.58)
        add('poppies',x+.15*cos(angle),z+.17*sin(angle),.78+.67*rnd(),angle,0xfff0dd);
    }
    if(pine>.12&&!lane&&!shore&&(kind==='grass'||kind==='scrub')){
      if(distant)continue;
      // Shade-tolerant colonies gather on the margins of the crown.
      // Use a second, slower field to leave some open strips of duff.
      const hollow=.5+.26*sin(.75*x+.62*z)+.24*cos(.31*x-.83*z);
      const edge=4*pine*(1-pine);
      const x0=x+.27*cos(angle),z0=z+.27*sin(angle);
      if(r<pine*(compact?.43:.95))
        add('needles',x0,z0,.76+.55*rnd(),angle,rnd()<.6?0xf3e7ca:0xc2c2a1);
      if(rnd()<pine*(compact?.054:.21))
        add('sprig',x,z,.65+.8*rnd(),rnd()*tau,0xeadbbe);
      if(!compact){
        if(rnd()<(.07+.54*hollow)*edge)
          add('bracken',x0,z0,.68+.75*rnd(),angle,rnd()<.5?0xc8d9cf:0xe5d7bd);
        if(rnd()<.45*hollow)
          add('sorrel',x-.23*sin(angle),z+.23*cos(angle),.74+.79*rnd(),angle,0xd3dfc4);
        if(r>.91)firefly(x,.36+rnd()*.72,z);
      }
      continue;
    }
    if(compact)continue;
    if(shore||kind==='sand'||shape===46){
      if(r<.14||shore&&r<.84)for(let j=0;j<9;j++){
        const a=rnd()*tau,d=.38*rnd();
        const size=(.03+.19*rnd()**3)*(shore?1.54:.77);
        add('pebble',x+cos(a)*d,z+sin(a)*d,size,a,[0x876c56,0x574f42,0x7b776e,0xaa9380][j%4]);
      }
      if(kind==='sand'&&shape>=118&&r>.72)add('oat',x,z,.76+rnd()*.6,angle,0xf5c986);
    }
    if(kind==='marsh'||shore&&kind!=='sand'){
      if(r<(kind==='marsh'?.37:.48))add('reed',x,z,.72+.74*rnd(),angle,0xf5edc4);
      if(r>.71)firefly(x,.48+rnd(),z);
    }
    if(kind!=='grass'&&kind!=='scrub')continue;
    if(forest>.21){
      if(distant)continue;
      if(r<forest)add('litter',x,z,.73+rnd()*.64,angle,0xf5df9e);
      if(r<forest*.49)add('fern',x+.13,z-.18,.89+rnd()*.7,angle,0xc8e48c);
      if(r>.87)firefly(x,.43+rnd(),z);
    } else {
      const field=sin(.53*x+.21*z)+.58*cos(.71*z-.26*x);
      if(!shore&&r>.7&&field<.72)add('plantain',x-.24*cos(angle),z+.24*sin(angle),.74+.69*rnd(),angle,0xfff3c1);
      if(field>.43&&r<.49){
        const tint=field>1.16?0xffd762:cos(.42*x)<-.4?0xb7a4fc:0xfff6de;
        add('flowers',x+.22*cos(angle),z+.21*sin(angle),.81+.54*rnd(),angle,tint);
        if(rnd()<.13)add('wings',x,z,1,angle,rnd()>.56?0xffa531:0xffefbd,.68+rnd()*.51);
      }else if(field<-.48&&r<.64)add('oat',x,z,.81+.68*rnd(),angle,0xffefae);
    }
  }
  const m=new T.Object3D(), tint=new T.Color();
  for(const [kind,items] of batches){
    const gravel=kind==='chip',pebble=kind==='pebble'||gravel,bug=kind==='wings';
    const finish=pebble?rockFinish:bug?swarm:tall(kind)&&!compact?blooms:plants;
    const mesh=new T.InstancedMesh(gravel?chip:pebble?rock:bug?wing:model(kind),finish,items.length);
    mesh.name=kind;
    items.forEach(({x,y,z,size,yaw,color},i)=>{
      m.position.set(x,y,z);
      m.rotation.y=yaw;
      m.scale.set(size,pebble?size*(.48+.16*cos(yaw)):size,pebble?size*.71:size);
      m.updateMatrix();
      mesh.setMatrixAt(i,m.matrix);
      mesh.setColorAt(i,tint.set(color));
    });
    mesh.receiveShadow=true;
    mesh.castShadow=pebble||kind==='bunchgrass'||kind==='sage';
    if(mesh.castShadow)mesh.customDepthMaterial=detailDepth;
    out.add(mesh);
  }
  if(glow.length){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(glow,3));
    out.add(new T.Points(geometry,lightBugs));
  }
}
