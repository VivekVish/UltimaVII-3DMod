import * as T from 'three';
import {sockets} from './avatar-sockets.js';

const {lerp}=T.MathUtils;
// Surface coordinates are in the scan's units. A separate, shallow dome
// per eye lets both the iris and reflections turn independently of the head.
function cornea(gaze){
  const material=new T.MeshStandardMaterial({roughness:.23});
  material.onBeforeCompile=s=>{
    s.uniforms.look={value:gaze};
    const varying='varying vec2 globe; varying vec3 edge,across,upward;\n';
    s.vertexShader=varying+'attribute vec3 eyeRim;\n'+s.vertexShader.replace(
      '#include <morphtarget_vertex>',`
      #include <morphtarget_vertex>
      // Link the aperture to the moving lid, while the iris behind it
      // keeps its circular section all the way through a blink.
      globe=uv+(transformed.xy-position.xy)/vec2(.288,.285);
      edge=eyeRim;
      across=normalize(normalMatrix[0]);
      upward=normalize(normalMatrix[1]);
    `);
    s.fragmentShader=varying+`
      uniform vec2 look;
      float fibres(float a){return sin(a*37.)*.44+sin(a*53.)*.35+sin(a*97.)*.21;}
    `+s.fragmentShader.replace('#include <color_fragment>',`
      vec2 xy=(globe-look+vec2(.006*edge.z,0.))/.108;
      float r=length(xy);
      float aa=min(.32,.55*length(fwidth(xy)));
      float a=atan(xy.y,xy.x+1e-6);
      float fine=1.-smoothstep(.024,.126,aa);
      float noise=fine*fibres(a*2.+.073*sin(a*13.-4.*r));
      float strand=fibres(a+.034*sin(a*5.+r*6.))*.37*fine;
      float collar=r-.071*fibres(a)*fine-.026*sin(a*11.+.8);
      vec3 iris=mix(vec3(.178,.121,.05),vec3(.083,.146,.156),smoothstep(.44,.72,collar));
      iris*=.88+.62*strand+.19*noise+.089*sin(16.*collar-1.)*fine-.53*xy.y;
      iris=mix(vec3(.004,.006,.006),iris,smoothstep(.405-aa,.446+aa,r));
      iris=mix(iris,vec3(.017,.027,.029),smoothstep(.723,1.01,r+.082*strand));

      // Warm the tear duct and soften the transition to the sclera.
      float outside=abs(edge.x);
      float ducts=smoothstep(.57,.814,-edge.x-.048*edge.y);
      vec3 white=mix(vec3(.452,.398,.361),vec3(.408,.160,.123),ducts);
      float margin=1.-smoothstep(.623,1.,abs(edge.y));
      float contact=1.-smoothstep(.65,1.,outside);
      // The warm inner rim colours the whites where they meet the lid.
      white*=mix(vec3(1.,.681,.557),vec3(1.),margin*contact);
      vec3 albedo=mix(iris,white,smoothstep(.933-aa,1.09+aa,r));
      float shade=(1.-.744*smoothstep(-.59,.84,edge.y))*(.52+.48*margin);
      diffuseColor.rgb=albedo*shade*(1.-.71*outside*outside);
      float water=smoothstep(.65,.92,-edge.y)*(.24+.76*margin)*contact;
      diffuseColor.rgb+=vec3(.042,.023,.014)*water;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // A shallow spherical cap over each iris keeps reflections aligned
      // across both eyes, even where the surrounding sockets differ.
      vec2 cap=(globe-.65*look)*3.68;
      vec3 wetNormal=normalize(cross(across,upward)+cap.x*across+cap.y*upward);
      normal=normalize(mix(normal,wetNormal,1.-smoothstep(.91,1.45,r)));
    `).replace('#include <opaque_fragment>',`
      vec3 V=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
      vec2 ray=vec2(dot(V,across),dot(V,upward));
      vec2 h=cap*2.46+vec2(.315,-.189)-.82*ray;
      float glint=1.-smoothstep(.03,.145+aa,length(h*vec2(.93,1.07)));
      float sky=1.-smoothstep(.021,.5,length((h-vec2(.11,.033))*vec2(.61,1.4)));
      float glimmer=1.-smoothstep(.016,.108+aa,length(h-vec2(.24,.082)));
      float reflection=(glint*.414+sky*.058+.102*glimmer)*margin+.048*water;
      outgoingLight=totalDiffuse+totalSpecular*margin/(1.+2.8*totalSpecular)
        +min(irradiance,vec3(1.65))*reflection*contact;
      #include <opaque_fragment>
    `);
  };
  return material;
}

function surface(material,name){
  const positions=[],motion=[],squeeze=[],uv=[],attrs=[],faces=[];
  function vertex(open,shut,u,v,a,b,c,lower=0){
    const i=positions.length/3;
    positions.push(...open);
    for(let k=0;k<3;k++){
      const delta=shut[k]-open[k];
      motion.push(delta);
      squeeze.push(delta*lerp(.14,1,lower));
    }
    uv.push(u,v);attrs.push(a,b,c);
    return i;
  }
  function stitch(a,b,c,d,forward){
    if(forward)faces.push(a,b,c,c,b,d);
    else faces.push(a,c,b,c,d,b);
  }
  function attach(parent){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute(material.vertexColors?'color':'eyeRim',new T.Float32BufferAttribute(attrs,3));
    g.setIndex(faces);
    g.computeVertexNormals();
    g.morphTargetsRelative=true;
    g.morphAttributes.position=[motion,squeeze].map(a=>new T.Float32BufferAttribute(a,3));
    const mesh=new T.Mesh(g,material);
    mesh.name=name;
    mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  return {vertex,stitch,attach};
}

function outline(geometry,ids){
  const {position,uv}=geometry.attributes;
  const n=geometry.attributes.normal;
  const boundary=ids.map(i=>[position.getX(i),position.getY(i),position.getZ(i),
    uv.getX(i),uv.getY(i),n.getX(i),n.getY(i),n.getZ(i)]);
  const lengths=[0];
  for(let i=1;i<ids.length;i++){
    const [x,y,z]=boundary[i], [px,py,pz]=boundary[i-1];
    lengths.push(lengths[i-1]+Math.hypot(x-px,y-py,z-pz));
  }
  const knots=lengths.map(x=>x/lengths.at(-1));
  return {knots,at(u){
    const k=Math.max(1,knots.findIndex(x=>x>=u));
    const f=(u-knots[k-1])/(knots[k]-knots[k-1]);
    return boundary[k-1].map((x,l)=>lerp(x,boundary[k][l],f));
  }};
}

export function fitEyes(portrait,skin){
  const gaze=new T.Vector2();
  const direction=new T.Vector3(),inverse=new T.Quaternion();
  let preview=false,glanceX=0,glanceY=0;
  const fringe=surface(new T.MeshBasicMaterial({
    vertexColors:true,side:T.DoubleSide
  }),'Lashes');
  const shading=[];
  const lids=surface(skin,'Eyelids');
  const eyes=surface(cornea(gaze),'Corneas');
  for(const {sign,center,ring,temple} of sockets){
    const outer=ring.indexOf(temple);
    const top=outline(portrait.geometry,ring.slice(0,outer+1));
    const base=outline(portrait.geometry,[ring[0],...ring.slice(outer).reverse()]);
    // All source vertices are included on both arcs. Matching sample points
    // along the rim keep the waterline sealed at every stage of a blink.
    const steps=new Set([...top.knots,...base.knots]);
    for(let i=0;i<=40;i++)steps.add(i/40);
    const arc=[...steps].sort((a,b)=>a-b);
    const height=sign>0?1.646:1.642;
    const rim=8,bands=10;
    const point=(x,y,dz=0)=>[
      .288*(center+sign*x)+.024,.285*(height+y-1.18),
      .285*(1.923-.267*x-1.96*x*x-1.97*y*y+dz-.12)
    ];
    for(let i=0;i<arc.length;i++){
      const u=arc[i],s=.5-.5*Math.cos(Math.PI*u);
      const x=.531*(s-.5),arch=Math.pow(Math.sin(Math.PI*s),.763);
      const inner=Math.exp(-((s-.079)**2)/.0042)*T.MathUtils.smoothstep(s,0,.055);
      const tilt=.021*(s-.5)-.002-.012*inner;
      // The high point sits just inside the pupil. The lower edge
      // peaks farther towards the temple and turns up at the corner.
      const up=tilt+(.091+.0014*sign)*arch*(1.242-.487*s)-.014*inner;
      const down=tilt-.065*arch*(.785+.496*s)+.009*inner;
      const shut=tilt-.041*arch;
      // Layer sparse tapered lashes over the upper rim. Their curve
      // follows the closing lid and turns down as the eye shuts.
      if(s>.14&&s<.973){
        const len=(.046+.07*s)*(.79+.21*Math.sin(i*93+sign));
        const offset=.014+.01*s,axis=.24+.5*s+.095*Math.cos(i*18);
        function tip(y,closed,f,h){
          return point(x+h+f*len*axis,y+f*len*((closed?-.72:-.324)+f*.386),
            offset+len*(f-.15*f*f));
        }
        for(let j=0;j<=2;j++)for(let side=-1;side<=1;side+=2){
          const f=j/2,h=side*(.0074-.00698*f);
          const c=(.016+.007*Math.sin(i*52))*(1+.53*f);
          const k=fringe.vertex(tip(up,false,f,h),tip(shut,true,f,h),0,0,c,c*.57,c*.38);
          if(j&&side>0)fringe.stitch(k-3,k-2,k-1,k,true);
        }
      }
      for(let row=0;row<=bands;row++){
        const t=row/bands,y=lerp(down,up,t);
        const k=eyes.vertex(point(x,y),point(x,shut),sign*x,y-.005,2*s-1,2*t-1,sign,1-t);
        if(i&&row)eyes.stitch(k-bands-2,k-1,k-bands-1,k,sign>0);
      }
      for(const upper of [true,false]){
        const edge=(upper?top:base).at(u),y=upper?up:down;
        for(let row=0;row<=rim;row++){
          const f=[0,.2,.38,.57,.73,.87,.952,.988,1][row];
          const fold=(upper?[0,.006,-.017,.008,.028,.031,.024,.014,0]:
            [0,-.004,.005,.021,.03,.028,.025,.014,0])[row]*arch;
          function lid(target){
            const xyz=point(x,target);
            return xyz.map((q,j)=>lerp(edge[j],q,f)+(j===2?.285*fold:0));
          }
          const shade=upper?[1,.747,.415,.702,.89,.52,.227,.124,.106][row]:
            [1,.806,.888,.946,.955,.94,1.02,1.04,.8][row];
          const v=upper?.29:.312;
          const k=lids.vertex(lid(y),lid(shut),lerp(edge[3],.504+sign*(.059+.035*(s-.5)),f),
            lerp(edge[4],v,f),shade,shade*(1-(.096+.147*inner)*f),shade*(1-(.106+.165*inner)*f),upper?0:1);
          shading.push([edge,f,upper,row,arch]);
          if(i&&row)lids.stitch(k-2*(rim+1)-1,k-1,k-2*(rim+1),k,(sign<0)===upper);
        }
      }
    }
  }
  const meshes=[lids.attach(portrait),eyes.attach(portrait),fringe.attach(portrait)];
  const normals=meshes[0].geometry.attributes.normal;
  const normal=new T.Vector3();
  shading.forEach(([edge,f,upper,row,arch],i)=>{
    const w=1-T.MathUtils.smoothstep(f,.072,.905);
    const depth=meshes[0].geometry.attributes.position;
    const tilt=5.4*(depth.getX(i)-Math.sign(depth.getX(i))*.172);
    normal.x=tilt+.26*Math.sign(depth.getX(i));
    normal.y=(upper?[-.2,-.18,-.1,.20,.047,-.18,-.35,-.65,-.66]:
      [.05,.05,-.12,-.05,.15,.19,.46,.48,.61])[row]*arch;
    normal.z=.81;
    normal.lerp(new T.Vector3(...edge.slice(5)),w).normalize();
    normals.setXYZ(i,normal.x,normal.y,normal.z);
  });
  // During inspection the gaze meets the viewer near a frontal angle,
  // then returns to neutral before reaching an uncomfortable sideways stare.
  meshes[1].onBeforeRender=(renderer,scene,camera)=>{
    if(!preview)return;
    camera.getWorldDirection(direction).negate();
    direction.applyQuaternion(portrait.getWorldQuaternion(inverse).invert());
    const near=T.MathUtils.smoothstep(direction.z,.68,.986);
    gaze.set(.081*Math.tanh(direction.x*2.63)*near+glanceX,.009+.047*direction.y+glanceY);
  };
  return {
    pose(t,m,inspecting){
      preview=!!inspecting;
      const blink=T.MathUtils.clamp(m.blink,0,1);
      const warmth=Math.max(0,m.smile||0),focus=Math.max(0,m.pace||0);
      const squeeze=Math.min(.52,.067+.028*Math.sin(1.3*t)+.41*warmth+.16*focus)*(1-blink);
      for(const mesh of meshes){
        mesh.morphTargetInfluences[0]=blink;
        mesh.morphTargetInfluences[1]=squeeze;
      }
      // Tiny coordinated gaze shifts, with longer holds between them.
      // Leave a few hundredths of a unit for following a turn of the head.
      const phase=t*1.46+.58*Math.sin(t*.81);
      glanceX=.009*Math.tanh(6*Math.sin(phase))+.003*Math.sin(t*.89);
      glanceY=.0035*Math.tanh(6*Math.sin(.74*phase))+.0021*Math.sin(.83*t);
      gaze.set(glanceX+.032*(m.gaze||0),glanceY+.004);
    },
    dispose(){for(const mesh of meshes){mesh.geometry.dispose();mesh.material.dispose();}}
  };
}

