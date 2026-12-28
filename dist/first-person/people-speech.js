import {BufferAttribute, Color, MeshStandardMaterial} from 'three';

const {min,max,abs,sin,cos}=Math;
function smooth(t) {
  t=min(1,max(0,t));
  return t*t*(3-2*t);
}

// Alternate stresses, soft vowels and full closures. The dialogue
// controller supplies the envelope, including its fade to a reading pause.
export function mouthOpening(t,speech) {
  const rhythm=t*21+.62*sin(t*8.2);
  return speech*smooth(.43+.38*sin(rhythm)+.16*cos(t*12.5)+.09*sin(t*33));
}

// Round and spread the corners on an independent beat. Keep smiles,
// frowns and scripted gestures in control of the expression.
export function speechCorners(t,open,smile){
  return smile+open*(1-min(1,abs(smile)))*(.21*cos(11.2*t+.9*sin(4.7*t))-.075);
}

// Inner UVs measure distance from the centre and between the lip edges.
// Keep the arch on the same mesh as the face: a second set of floating
// teeth can clip through the lips on narrow scans and during a smile.
export function mouthLining(elder,id,{missingTeeth,blackTooth}={}){
  const m=new MeshStandardMaterial({roughness:.79});
  if(missingTeeth)m.defines={...m.defines,MISSING_TEETH:1};
  if(blackTooth)m.defines={...m.defines,BLACK_TOOTH:1};
  m.onBeforeCompile=s=>{
    // Vary the enamel shade and the width of the incisors by actor,
    // without changing the edge shared by the inner and outer lips.
    s.uniforms.enamelAge={value:elder?1:.22+.22*sin(3.79*id)};
    s.uniforms.biteFit={value:cos(8.24*id)};
    s.vertexShader='varying vec4 oral;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      oral=vec4(uv,morphTargetInfluences[0],morphTargetInfluences[3]);`);
    s.fragmentShader='varying vec4 oral; uniform float enamelAge,biteFit;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float x=oral.x,y=oral.y;
        float side=abs(x);
        float arch=1.-smoothstep(.25,.846,side);
        // Wider central incisors, then the narrower laterals. Feather the
        // contact shadow to a single pixel when the camera pulls back.
        float course=abs(x+.017*biteFit)*(3.36+.28*biteFit)+side*side*1.51;
        float tooth=2.*fract(course)-1.;
        float edge=abs(tooth);
        float softness=clamp(fwidth(course),.012,.31);
        float gap=smoothstep(.74-softness,1.+softness,edge);
        float angle=.317+.041*biteFit-.035*smoothstep(.19,.29,side)+.014*sin(22.*x+biteFit);
        float bite=angle-.056*pow(edge,5.);
        #ifdef BLACK_TOOTH
          // Blacktooth draws his lips back over the upper row when he grins.
          bite+=.34*max(0.,oral.w);
        #endif
        float enamel=(1.-smoothstep(bite-.028,bite+.021,y))*
          smoothstep(.034,.158,y)*arch*smoothstep(.11,.61,oral.z);
        #ifdef MISSING_TEETH
          float slot=x<0.?1.5:.5;
          enamel*=smoothstep(.46-softness,.54+softness,abs(course-slot));
        #endif
        vec3 ivory=mix(vec3(.47,.394,.33),vec3(.344,.254,.178),enamelAge);
        ivory*=.39+.39*smoothstep(.055,.23,y)+.15*cos(1.86*tooth+.46);
        ivory*=1.-.31*gap-.5*side;
        #ifdef BLACK_TOOTH
          // Stain one central incisor, retaining the curved edge and glint.
          float incisor=1.-smoothstep(.5-softness,.5+softness,
            abs(sign(x+.017*biteFit)*course-.5));
          ivory=mix(ivory,ivory*vec3(.034,.038,.045),incisor);
        #endif
        ivory+=vec3(.079,.067,.051)*exp(-120.*(y-.22)*(y-.22)-14.*(tooth+.27)*(tooth+.27));
        // Light reaches the tongue tip first, leaving the central fold
        // and both corners in deep occlusion.
        float ridge=y-.759-.61*x*x+.103*oral.z-.14*oral.w;
        float tongue=exp(-37.*ridge*ridge-4.*x*x);
        float groove=.36*exp(-85.*x*x);
        float papillae=.043*sin(x*192.+cos(y*37.))*cos(y*97.);
        vec3 lining=mix(vec3(.006,.0006,.001),vec3(.126,.016,.023),
          tongue*arch*(.97-groove+papillae));
        float rim=1.-smoothstep(.0,.175,min(y,1.-y));
        lining=mix(lining,vec3(.152,.023,.021),rim*rim);
        // Reveal the inside of the cheek at the corners before the
        // opening narrows into the line between the lips.
        lining+=vec3(.068,.009,.006)*smoothstep(.42,.92,side);
        diffuseColor.rgb=mix(lining,ivory,enamel)*(.42+.58*arch);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=.52+.21*smoothstep(.22,.59,oral.y);
      `).replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        // Restrict reflected light to the front of the dental arch.
        float glaze=.09+.47*enamel;
        reflectedLight.directSpecular*=glaze;
        reflectedLight.indirectSpecular*=glaze;
      `);
  };
  return m;
}

// The source portraits have a single skin over the whole mouth. Split
// the triangles that cross the lip line, interpolating all attributes so
// the lips meet exactly at rest. A recessed, dark ribbon connects them
// as the lower jaw moves. Everything stays in the same indexed mesh.
export function articulateJaw(g,{lips,width,corner=0},detailed=false) {
  const p=g.attributes.position,index=g.index.array;
  const added=[],cuts=[],edges=new Map();
  const height=x=>lips+corner*min(1,x*x/(width*width));
  const offset=i=>p.getY(i)-height(p.getX(i));
  // Separate the skin and inner rims at each end. A thin band of enamel
  // sits in shadow below the upper lip and the tongue catches light below.
  const rows=detailed?[0,0,.068,.15,.265,.321,.435,.55,.69,.79,.9,1,1]:[0,0,.06,.15,.265,.295,.60,.79,1,1];
  const recess=[0,0,.22,.28,.29,.34,.71,.84,.65,.52,.43,.24,.24];
  const shade=[0,0x40191a,0x66403a,0x987263,0xb59380,0x291016,0x1d090d,
    0x60222a,0x340f14,0].map(c=>new Color(c).toArray());
  function cut(a,b) {
    if(a>b)[a,b]=[b,a];
    const key=a*p.count+b;
    if(edges.has(key))return edges.get(key);
    const start=p.count+added.length*rows.length;
    added.push({a,b,t:offset(a)/(offset(a)-offset(b))});
    edges.set(key,start);
    return start;
  }
  for(let i=0;i<index.length;i+=3) {
    const a=index[i],b=index[i+1],c=index[i+2];
    if(p.getZ(a)<.3||abs(p.getY(a)-lips)>.13||abs(p.getX(a))>width+.1||
        (offset(a)<0)===(offset(b)<0)&&(offset(a)<0)===(offset(c)<0))continue;
    // Rotate this triangle to start on the side with a single vertex.
    let j=0;
    if((offset(a)<0)===(offset(b)<0))j=2;
    else if((offset(a)<0)===(offset(c)<0))j=1;
    const tip=index[i+j],left=index[i+(j+1)%3],right=index[i+(j+2)%3];
    const l=cut(tip,left),r=cut(tip,right);
    const last=rows.length-1,near=offset(tip)<0?last:0,far=last-near;
    cuts.push({i,tip,left,right,l,r,near,far});
  }
  // Only the lip seam changes topology. Copy the untouched index ranges
  // directly, reserving space for two extra triangles at each cut and a
  // separate draw group for the lining. Keep the source triangle order.
  const count=index.length+6*cuts.length,lining=6*(rows.length-3)*cuts.length;
  const Index=p.count+added.length*rows.length>65535?Uint32Array:Uint16Array;
  const triangles=new Index(count+lining);
  let start=0,out=0,inside=count;
  for(const {i,tip,left,right,l,r,near,far} of cuts){
    triangles.set(index.subarray(start,i),out);
    out+=i-start;
    start=i+3;
    triangles.set([tip,l+near,r+near,l+far,left,right,l+far,right,r+far],out);
    out+=9;
    const step=near===0?1:-1;
    for(let k=near+step;k!==far-step;k+=step){
      triangles.set([l+k,l+k+step,r+k,r+k,l+k+step,r+k+step],inside);
      inside+=6;
    }
  }
  triangles.set(index.subarray(start),out);
  g.setIndex(new BufferAttribute(triangles,1));
  g.addGroup(0,count,0);
  g.addGroup(count,lining,1);
  for(const [key,attr] of Object.entries(g.attributes)) {
    const {itemSize:n,array}=attr;
    const data=new Float32Array(array.length+added.length*rows.length*n);
    data.set(array);
    let k=array.length;
    for(const {a,b,t} of added)for(let row=0;row<rows.length;row++)for(let j=0;j<n;j++) {
      const value=array[a*n+j]*(1-t)+array[b*n+j]*t;
      const inner=row>0&&row<rows.length-1;
      if(inner&&key==='uv'&&detailed){
        data[k++]=j===0?(p.getX(a)*(1-t)+p.getX(b)*t)/width:rows[row];
      } else if(inner&&key==='color'&&!detailed) {
        const x=p.getX(a)*(1-t)+p.getX(b)*t;
        data[k++]=shade[row][j]*smooth((width-abs(x))/(width*.86));
      } else if(inner&&key==='normal') {
        // The peaks of the outer lip have steep, conflicting normals.
        // The recessed surfaces face forward underneath them.
        const x=(p.getX(a)*(1-t)+p.getX(b)*t)/width;
        data[k++]=j===2?1:detailed&&j===0?.59*x:0;
      } else data[k++]=value;
    }
    g.setAttribute(key,new BufferAttribute(data,n));
  }
  const pos=g.attributes.position,jaw=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const seam=i>=p.count;
    if(seam&&abs(x)>=width) {
      // Past the lip corners the adjacent cheek triangle may be intact.
      // Keep the split edge straight in every pose to avoid pinholes.
      const {a,b,t}=added[Math.floor((i-p.count)/rows.length)];
      for(let j=0;j<3;j++)jaw[3*i+j]=jaw[3*a+j]*(1-t)+jaw[3*b+j]*t;
      continue;
    }
    const dy=seam?0:y-height(x);
    const lower=seam?rows[(i-p.count)%rows.length]:+(dy<0);
    const mask=smooth((z-.24)/.16)*smooth((y+.72)/.29);
    if(detailed){
      const side=abs(x)/width,arch=smooth(1-side*side);
      const front=mask*smooth((.103-dy)/.099)*smooth((.168+dy)/.162);
      const gap=width*.424*front*arch;
      const bow=.041*sin(side*5.78)**2+.017*x/width;
      const chin=smooth(-dy/.155);
      // Move the lower lip with the chin; roll the upper edge up over
      // the enamel. Both edges finish in exactly the same corner.
      const depth=seam?recess[(i-p.count)%rows.length]:.24*lower;
      const draw=front*smooth((1.48-side)/.67);
      jaw[3*i]=-.181*x*draw;
      jaw[3*i+1]=(.17+(1-lower)*bow-lower)*gap-.052*chin*mask*smooth((.41-abs(x))/.26)
        -.073*width*draw*side*side;
      jaw[3*i+2]=(.195-depth)*gap-.019*chin*mask;
      continue;
    }
    const aperture=width*.385*smooth((width-abs(x))/(width*.72))*smooth((.095-dy)/.08);
    const chin=smooth(-dy/.15);
    jaw[3*i+1]=mask*((.15-lower)*aperture*(1-chin)-.049*chin*smooth((.4-abs(x))/.26));
    jaw[3*i+2]=-mask*(.22*lower*aperture*(1-chin)+.014*chin+lower*(1-lower)*aperture);
  }
  return jaw;
}
