import * as T from 'three'
import { staticPortrait } from './people-humans.js'

// Shape 867 is one searchable object. Its separate pieces are modelled in
// local space, with the north end of the sprite pointing along negative Z.
const {cos,sin,PI,hypot,abs}=Math
const skin=0xb58c78, pale=0xc2a590, linen=0xd7cbb3, indigo=0x344770
const cut=0x68121a, clot=0x320b12, muscle=0x9b3130, bone=0xd5ae83
const dry=0, weave=1, wet=2

function surface(kind) {
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
    roughness:[.8,.93,.37][kind],metalness:0})
  m.customProgramCacheKey=()=>'stable-surface-'+kind
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 localP;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nlocalP=position;')
    shader.fragmentShader=`
      varying vec3 localP;
      float grain(vec3 p) {
        p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float fleck(vec3 p) {
        vec3 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        vec2 o=vec2(0.,1.);
        return mix(mix(mix(grain(q),grain(q+o.yxx),f.x),
          mix(grain(q+o.xyx),grain(q+o.yyx),f.x),f.y),
          mix(mix(grain(q+o.xxy),grain(q+o.yxy),f.x),
          mix(grain(q+o.xyy),grain(q+o.yyy),f.x),f.y),f.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=localP;
      float stain=fleck(p*21.)*.54+fleck(p*66.)*.31+fleck(p*167.)*.15;
      float fibre=fleck(p*460.);
      float light=.63+.56*stain+.2*fibre;
      #if ${kind} == 1
        light*=.91+.21*sin(1140.*(p.x+p.y*.4))*sin(1140.*p.z);
        // Frayed, blood-soaked seams around the torn ends of the sleeves.
        float sleeve=1.-smoothstep(.46,.65,abs(p.x));
        float danger=max(sleeve*step(p.z,-.22),1.-smoothstep(.14,.4,abs(p.z)));
        float drops=smoothstep(.64,.78,stain+.17*fibre+.38*danger);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.117,.004,.007),drops*.93);
      #elif ${kind} == 2
        light*=.46+1.13*stain;
      #else
        diffuseColor.rgb*=vec3(1.,.78+.35*stain,.8+.35*stain);
        float splash=smoothstep(.72,.84,stain+.13*fibre+.16*(1.-smoothstep(.01,.13,p.y)));
        float run=.036*(stain-.5)+.018*sin(13.*p.z);
        float chest=1.-smoothstep(.003,.018,abs(p.x-.064+.17*(p.z+.3)+run));
        chest*=smoothstep(-.525,-.362,p.z)*(1.-smoothstep(-.245,-.13,p.z));
        float film=max(splash,.89*chest);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.004,.009),film);
        diffuseColor.rgb*=.62+.38*smoothstep(.014,.125,p.y);
      #endif
      diffuseColor.rgb*=light;
    `)
  }
  return m
}

// Loft closed, non-circular sections along each limb. The section normals
// stay level with the floor so cloth can bunch and settle under its weight.
function sculpt() {
  const batches=[dry,weave,wet].map(()=>({p:[],c:[],index:[]}))
  let seed=31967
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  // Each row is [x,height,z,half width,half depth, optional colour].
  function sweep(kind,color,rows,fold=0,segments=22) {
    const {p,c,index}=batches[kind]
    let distance=0
    const phase=rnd()*6.28
    for(let i=0;i<rows.length;i++){
      const [x,y,z,w,h=w,tint=color]=rows[i]
      const prev=rows[Math.max(0,i-1)],next=rows[Math.min(rows.length-1,i+1)]
      const dx=next[0]-prev[0],dz=next[2]-prev[2],len=hypot(dx,dz)
      distance+=hypot(x-prev[0],y-prev[1],z-prev[2])
      const base=p.length/3,paint=new T.Color(tint)
      for(let j=0;j<segments;j++) {
        const a=2*PI*j/segments,u=cos(a),v=sin(a)
        const ripple=sin(a*7+phase+distance*12)+.46*sin(a*11-distance*5)+.28*sin(a*3+distance*53)
        const r=1+fold*ripple
        const px=x+(len?dz/len:1)*w*u*r, pz=z-dx/(len||1)*w*u*r
        const py=Math.max(.012,y+h*v*r)
        p.push(px,py,pz)
        const k=(.98+fold*ripple*1.65)*(.56+.44*Math.min(1,py/.085))*(.93+.14*rnd())
        c.push(paint.r*k,paint.g*k,paint.b*k)
        const l=base+j,m=base+(j+1)%segments
        if(i)index.push(l-segments,m-segments,l,m-segments,m,l)
      }
    }
  }
  // Sinews, creased edges and fingers need a rotating cross-section.
  function strand(kind,col,points,width,taper=.18,n=7) {
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const count=points.length*3,axes=path.computeFrenetFrames(count,false)
    const {p,c,index}=batches[kind],paint=new T.Color(col)
    for(let i=0;i<=count;i++){
      const pt=path.getPointAt(i/count),base=p.length/3
      const radius=width*(.89+.11*sin(i*1.24))*Math.min(1,taper+Math.min(i,count-i)*.4)
      for(let j=0;j<n;j++) {
        const a=2*PI*j/n
        const v=pt.clone().addScaledVector(axes.normals[i],cos(a)*radius).addScaledVector(axes.binormals[i],sin(a)*radius)
        p.push(v.x,Math.max(.012,v.y),v.z)
        const k=(.8+rnd()*.34)*Math.min(1,.6+v.y*7)
        c.push(paint.r*k,paint.g*k,paint.b*k)
        const l=base+j,m=base+(j+1)%n
        if(i)index.push(l-n,m-n,l,m-n,m,l)
      }
    }
  }
  function tear(k,x,y,z,dx,dz,radius) {
    x*=k
    const section=(d,r,color)=>[x+k*dx*d,y,z+dz*d,r*radius,r*radius*.86,color]
    sweep(wet,cut,[section(-.027,0,clot),section(-.024,.64,cut),section(.005,.98,muscle),
      section(.028,1.03,cut),section(.065,.97,clot)],.12)
    for(let i=0;i<9;i++) {
      const angle=i*.698,ox=cos(angle)*radius*.72,oy=sin(angle)*radius*.69
      const q=(d,l=1)=>[x+k*(dx*d+ox*dz*l),y+oy*l,z+dz*d-ox*dx*l]
      strand(wet,i%3===1?0xc17161:0x852327,[q(.07),q(.02),q(-.025-rnd()*.062,.83)],.004+rnd()*.009)
    }
    const end=(d,r,c)=>[x+k*dx*d,y+.007,z+dz*d,r,r*.82,c]
    sweep(dry,bone,[end(-.064,0,cut),end(-.058,.016,0xa9775b),end(-.045,.019,bone),end(-.012,.014,muscle)],.055,12)
  }

  function arm(k) {
    const handed=k>0?.069:0
    const armRows=rows=>rows.map(([x,y,z,...other])=>[k*x,y,z+handed,...other])
    tear(k,.425,.104,-.408+handed,.82,-.57,.093)
    sweep(weave,linen,armRows([
      [.441,.11,-.425,.085,.074,cut],[.47,.115,-.449,.094,.09,0x9b5650],
      [.507,.116,-.471,.112,.101],[.56,.109,-.509,.102,.096],
      [.58,.113,-.522,.12,.109],[.634,.114,-.552,.112,.107],
      [.68,.117,-.574,.101,.099],[.698,.116,-.594,.125,.104],
      [.727,.119,-.621,.113,.104],[.75,.115,-.653,.13,.106],
      [.782,.117,-.69,.113,.102],[.819,.106,-.734,.107,.089],
      [.853,.096,-.776,.083,.072],[.868,.092,-.792,.087,.076],
      [.878,.087,-.808,.056,.053],[.887,.082,-.822,.058,.05],
      [.908,.079,-.845,.053,.05,0x928575],[.91,.077,-.85,.041,.037,0x6b4c3d]
    ]),.088,34)
    sweep(dry,skin,armRows([
      [.885,.076,-.816,.037,.034],[.94,.063,-.885,.038,.034],[.973,.055,-.913,.048,.033],
      [1.007,.052,-.954,.059,.031,pale],[1.029,.052,-.984,.049,.024],[1.037,.051,-.991,.014,.01]
    ]),.02)
    for(let i=0;i<4;i++) {
      const offset=(i-1.5)*.025, length=[.081,.101,.095,.069][i]
      const x=1.019+.75*offset,z=-.971+.66*offset+handed
      const curl=k>0?.037:.0
      strand(dry,skin,[[k*x,.05,z],[k*(x+length*.43),.045+curl*.46,z-length*.33],
        [k*(x+length*.66+offset*.46),.035+curl,z-length*.66],
        [k*(x+length*.72+offset*.5-curl),.022+curl*1.6,z-length*.74+curl]],.013-i*.00075,.44,9)
    }
    strand(dry,pale,armRows([[.958,.059,-.911],[.938,.055,-.95],[.947,.042,-.989],[.962,.031,-1.004]]),.018)
    for(let i=0;i<13;i++){
      const t=i/13
      const x=.41+t*.11,z=-.456+t*.07
      strand(weave,i%3?0xb48972:linen,armRows([[x+.055,.165,z-.045],[x,.146+.04*rnd(),z],[x-.045*rnd(),.09+.04*rnd(),z+.03]]),.0025+rnd()*.004)
    }
  }

  function leg(k) {
    const skew=k<0?.052:-.032
    const limb=rows=>rows.map(([x,y,z,...other])=>[x*k,y,z+skew,...other])
    tear(k,.309,.14,.411+skew,.77,.64,.136)
    sweep(dry,skin,limb([
      [.34,.145,.44,.124,.117,0x902f2a],[.372,.148,.464,.126,.122,0xb9735c],
      [.414,.14,.505,.119,.114],[.467,.13,.557,.11,.106],
      [.52,.119,.604,.098,.092,pale],[.59,.111,.665,.086,.082]
    ]),.029,32)
    sweep(weave,indigo,limb([
      [.468,.128,.559,.111,.104,0x422535],[.483,.133,.572,.122,.113],[.5,.131,.593,.111,.104],
      [.519,.127,.608,.134,.111],[.548,.112,.641,.111,.105],[.571,.114,.676,.12,.108],
      [.589,.112,.701,.12,.101],[.616,.106,.72,.135,.094],[.631,.105,.75,.119,.098],
      [.662,.104,.792,.111,.093],[.698,.101,.83,.103,.096],[.709,.095,.849,.119,.091],
      [.73,.089,.868,.087,.084],[.75,.085,.881,.096,.075],[.77,.081,.905,.079,.067],
      [.776,.077,.917,.064,.061,0x192c47],[.79,.078,.933,.067,.062],[.799,.081,.945,.063,.06]
    ]),.087,32)
    for(let i=0;i<3;i++){
      const hh=.202+i*.01
      strand(weave,0x19233b,limb([[.438,.156,.689],[.485,hh,.641],[.52,hh+.006,.6],[.62,.157,.553]]),.006+i*.001)
    }
    // Bare heels weighted on the ground, feet falling outwards.
    sweep(dry,skin,limb([
      [.762,.077,.917,.05,.044],[.812,.073,.974,.049,.056],[.834,.081,1.006,.058,.071],
      [.851,.085,1.024,.058,.077],[.866,.09,1.035,.054,.071],[.889,.104,1.045,.044,.059],
      [.925,.121,1.047,.042,.05],[.96,.135,1.054,.052,.05,pale],
      [.986,.142,1.064,.062,.05,0xad7d62],[1.009,.148,1.069,.053,.04],[1.017,.148,1.078,.01,.01]
    ]),.025)
    for(let i=0;i<5;i++){
      const z=1.016+i*.024,y=.16-i*.008,x=1.055-i*.009
      strand(dry,i===0?pale:skin,limb([[.966,y,z],[x-.032,y+.006,z+.001],[x-.008,y+.006,z+.005],
        [x+.005,y,z+.009],[x+.01,y-.009,z+.01]]),.021-i*.002,.16,10)
      strand(dry,0x9b8170,limb([[x-.015,y+.021-i*.002,z+.008],[x-.005,y+.023-i*.002,z+.008],
        [x+.002,y+.019-i*.002,z+.008]]),.006-i*.00068)
    }
  }

  // Torn shirt, open waist and the remains of the blue breeches. The
  // ribcage and the loose linen below it have different silhouettes.
  sweep(weave,linen,[
    [0,.108,-.58,.086,.055,cut],[0,.122,-.539,.186,.085,0xaa8270],
    [0,.129,-.454,.263,.099],[0,.134,-.4,.292,.109],[0,.136,-.345,.284,.1],
    [0,.115,-.24,.25,.091],[0,.096,-.164,.216,.068,0xa46050],
    [.01,.068,-.053,.232,.05,cut],[0,.06,.091,.183,.043,clot]
  ],.075,46)
  sweep(dry,skin,[
    [0,.168,-.569,.024,.01,clot],[0,.182,-.541,.074,.073,cut],
    [0,.17,-.48,.161,.108,pale],[0,.169,-.425,.212,.135],
    [0,.178,-.365,.216,.149],[0,.177,-.315,.216,.146],
    [0,.177,-.27,.206,.135],[0,.17,-.22,.197,.129],
    [0,.154,-.183,.197,.123,0xb96d53],[0,.142,-.143,.195,.115,muscle],
    [0,.112,-.109,.164,.08,cut],[0,.11,-.095,.124,.04,clot]
  ],.018,60)
  // Ease in the sternum and paired pectoral contours. The deep shadow by
  // the collar and the pooled blood follow the surface of the chest.
  const chest=batches[dry]
  for(let i=0;i<chest.p.length;i+=3){
    const x=chest.p[i],y=chest.p[i+1],z=chest.p[i+2]
    const hollow=Math.exp(-610*x*x)
    const rise=Math.exp(-96*(z+.36)**2)
    const pec=Math.exp(-105*(abs(x)-.112)**2)
    const w=Math.max(0,(y-.185)/.14)
    chest.p[i+1]+=w*(rise*(pec*.024-hollow*.009)-.016*Math.exp(-940*(z+.477+abs(x)*.26)**2))
    const shade=1-w*(.21*hollow+.33*Math.exp(-700*(z+.253)**2))
    const blood=Math.min(1,Math.max(0,(z+.248+.021*sin(58*x)+.013*sin(x*113))*10)+
      .71*Math.exp(-1200*(x-.065+z*.15)**2-55*(z+.27)**2))
    chest.c[i]*=shade*(1-blood*.56)
    chest.c[i+1]*=shade*(1-blood*.98)
    chest.c[i+2]*=shade*(1-blood*.94)
  }
  sweep(weave,indigo,[
    [.008,.071,.095,.139,.059,cut],[0,.104,.135,.191,.093,0x501b2a],[0,.128,.169,.223,.109],
    [0,.134,.225,.242,.125],[0,.122,.292,.212,.109],
    [0,.108,.338,.122,.074],[0,.094,.364,.063,.058,0x1c253c],[0,.083,.396,0,0]
  ],.066,42)
  sweep(wet,clot,[
    [0,.12,-.182,.145,.09],[0,.134,-.13,.191,.103],[.01,.119,-.064,.197,.102,cut],
    [.019,.112,.003,.199,.101],[.006,.129,.072,.188,.091],[.003,.15,.124,.168,.082,cut],
    [0,.18,.176,.156,.042,clot],[0,.186,.197,.117,.027,clot]
  ],.128,44)
  for(const k of [-1,1]) {
    arm(k);leg(k)
    tear(k,.273,.145,-.4,-.99,.12,.094)
    // Raised collar and the torn, rolled-back sides of the shirt.
    for(let i=0;i<3;i++){
      strand(weave,i===0?linen:0xb8a997,[[k*.059,.207,-.547],[k*.131,.256,-.477],
        [k*(.176+i*.013),.255,-.4],[k*(.197+i*.021),.224,-.313],[k*(.196+i*.019),.204,-.245],
        [k*(.216+i*.025),.158-i*.032,-.18]],.016-i*.001)
    }
    for(let i=0;i<4;i++) {
      const z=-.231+i*.042
      strand(wet,i===0?0x7c2922:muscle,[[k*.19,.142,z-.022],[k*.178,.215,z-.014],[k*.146,.246,z+.013],[k*(.099+i*.011),.247,z+.029]],.019)
      strand(dry,i===0?0xc49b7e:0xbd8a6d,[[k*.18,.196,z-.022],[k*.155,.237,z],[k*(.111+i*.014),.255,z+.02]],.011)
    }
    for(let i=0;i<6;i++) {
      const x=.165+rnd()*.053,z=.07+rnd()*.12
      strand(wet,i%2?cut:muscle,[[k*x,.127,z],[k*(x+.04),.085,z+.065],[k*(x+.065),.026,z+.106]],.009+rnd()*.019)
    }
  }
  // Asymmetrically collapsed cavity. Keep highlights on the tissue and
  // use deeper colours on its underside and between folds.
  for(let i=0;i<5;i++){
    const path=[]
    for(let j=0;j<=10;j++) {
      const a=j*.51+i*1.11
      path.push([.05*sin(2.9*i)+(.064+i*.023)*cos(a),.231+.026*sin(2*a+i)-i*.002,
        -.077+i*.045+(.047+i*.002)*sin(a)])
    }
    strand(wet,[0x70202a,0x883335,0x983a3e,0x741924,0x78272d][i],path,.024+i*.002,.34,12)
  }
  strand(wet,0x782429,[[.106,.219,-.03],[.17,.221,.037],[.214,.14,.052],[.28,.055,.092],
    [.36,.046,.023],[.423,.038,.097],[.327,.04,.152],[.28,.047,.114],[.235,.116,.1],[.16,.194,.119]],.027,.44,12)
  for(let i=0;i<28;i++){
    const x=(rnd()-.5)*.32,z=rnd()*.27-.15
    strand(wet,i%4?cut:0xba574e,[[x,.184,z],[x+.02,.238+rnd()*.044,z-.041],[x+.07,.201,z-.07]],.004+rnd()*.008)
  }
  // The neck is ragged at both ends, with the chin turned off axis.
  sweep(wet,cut,[[.02,.121,-.716,.063,.048],[.012,.118,-.673,.077,.058,muscle],
    [.01,.11,-.633,.07,.054],[0,.106,-.615,.052,.041,clot],[-.006,.1,-.612,0,0,clot]],.121)
  tear(1,0,.14,-.557,0,1,.067)
  for(let i=0;i<9;i++) {
    const x=rnd()*.122-.061
    strand(wet,i%2?muscle:cut,[[x,.123,-.651],[x+.013,.09,-.605+rnd()*.04],[x+.03,.017,-.61+rnd()*.07]],.008+rnd()*.005)
  }
  const model=new T.Group()
  for(const [kind,{p,c,index}] of batches.entries()){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(c,3))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    model.add(new T.Mesh(geometry,surface(kind)))
  }
  const head=staticPortrait('beard')
  if(head) {
    head.position.set(.005,.145,-.795)
    head.rotation.set(-PI*.5,-.81,.016,'XYZ')
    head.scale.set(.216,.202,.215)
    head.material.color.set(0xc6bcbc)
    const p=head.geometry.attributes.position,colors=[]
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      // Matted blood on the temple, cheek and lower beard.
      if(y<-.53){
        const pinch=Math.min(1,(-y-.53)/.35)
        p.setXYZ(i,x*(1-pinch*.41),y+pinch*(.126+.043*sin(x*31+z*9)),z*(1-pinch*.42))
      }
      const smear=y<-.43+.11*sin(x*15)+.044*rnd()||x<-.12&&z>.12&&abs(y-.19-x*.37)<.1+.07*rnd()||
        x>.12&&z>.17&&abs(y-.197+x*.22+.017*sin(47*x))<.047+.026*rnd()
      if(smear)colors.push(.46+.14*rnd(),.026,.039)
      else colors.push(.94,.92,.96)
    }
    head.material.vertexColors=true
    head.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    model.add(head)
  }
  return model
}

let master
export function createChristopher() {
  master??=sculpt()
  const group=master.clone()
  group.name='Christopher'
  for(const mesh of group.children) {
    mesh.geometry=mesh.geometry.clone()
    mesh.castShadow=mesh.receiveShadow=true
  }
  return group
}
