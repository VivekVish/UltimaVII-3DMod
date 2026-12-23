import * as T from 'three';
import {cropLine} from './avatar-mane.js';
import {surface} from './people-skin.js';
import {fitEyes} from './avatar-eyes.js';
import {sockets} from './avatar-sockets.js';

const {smoothstep}=T.MathUtils;
const bell=(d,w)=>Math.exp(-(d*d)/(w*w));

// Sculpt in the head's local space. Keep the hairline, eyelid
// attachments and the base of the neck in their fitted positions.
function sculpt(p){
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)/.288,y=p.getY(i)/.285+1.18,z=p.getZ(i)/.285+.12;
    const side=Math.abs(x),front=smoothstep(z,1.13,1.85);
    const ear=smoothstep(side,1.39,1.78)*bell(y-1.24,.599)*bell(z,.51);
    const orbit=smoothstep(side,.068,.22)*(1-smoothstep(side,.97,1.21))
      *smoothstep(y,1.274,1.49)*(1-smoothstep(y,1.83,2.016));
    const mask=smoothstep(z,-.19,.68)*(1-smoothstep(y,2.19,2.51))*smoothstep(y,-1.5,-.81)*(1-orbit);
    if(!mask&&!ear)continue;
    const cheek=bell(side-.992,.469)*bell(y-1.17,.322);
    const plane=bell(side-1.121,.492)*bell(y-.603,.461);
    const angle=bell(y-.006,.425)*smoothstep(side,.71,1.084)*bell(z-.806,.752);
    const jaw=bell(y+.216,.351)*bell(side-.753,.362);
    const chin=bell(y+.299,.318)*bell(side,.521)*front;
    const throat=bell(y+.758,.333)*bell(z-1.316,.624)*bell(x,.94);
    const bridge=bell(x,.208)*bell(y-1.782,.322)*front;
    const ridge=bell(x,.26)*bell(y-1.347,.187)*front;
    const neck=bell(y+.923,.657)*smoothstep(side,.427,.92)*bell(z-.295,.972);
    const tip=bell(x,.39)*bell(y-1.07,.22)*front;
    const brow=bell(y-2.036,.226)*bell(side-.585,.569)*front;
    const lips=bell(y-.448,.245)*bell(x,.648)*front;
    const width=.024*cheek-.047*plane+.071*angle-.006*jaw-.096*neck;
    const dx=Math.sign(x)*width+x*(.131*chin-.164*tip-.046*bridge-.025*ridge+.155*lips)+.019*tip+.016*ridge;
    const dy=.032*cheek+.005*angle+.008*jaw-.036*chin+.111*throat
      -.017*tip+(.054*side-.038)*brow+.014*lips+.185*(y-.44)*lips;
    const dz=.046*cheek-.064*plane+.055*angle+.035*jaw+.079*chin-.209*throat
      +.046*bridge-.024*ridge+.01*tip+.044*brow+.019*lips;
    p.setXYZ(i,p.getX(i)+.288*(mask*dx-.034*Math.sign(x)*ear),p.getY(i)+.285*mask*dy,p.getZ(i)+.285*(mask*dz-.048*ear));
  }
}

// The scan ends at the shoulders. Taper the neck inside the moving
// collar and keep the upper skull fixed at the hair and helmet anchors.
function shape(g){
  const p=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)+1/12,y=p.getY(i),z=p.getZ(i);
    const side=Math.abs(x),front=smoothstep(z,.35,1.57);
    uv.setY(i,1-uv.getY(i));
    const jaw=bell(y+.135,.512)*smoothstep(side,.19,.89)*smoothstep(z,-.62,.72);
    const chin=bell(y+.26,.35)*bell(x,.59)*front;
    const cheek=bell(y-1.12,.272)*bell(side-.89,.355)*front;
    const hollow=bell(y-.618,.43)*bell(side-.926,.32)*front;
    const nose=bell(x,.264)*bell(y-1.35,.55)*front;
    const tip=bell(y-1.078,.173)*bell(x,.309)*front;
    const lip=bell(y-.435,.259)*bell(x,.581)*front;
    const brow=bell(y-2.04,.207)*bell(side-.42,.53)*front;
    const arch=bell(y-2.074,.187)*bell(side-.743,.274)*front;
    const corner=bell(side-.45,.227)*bell(y-.43,.219)*front;
    const temple=bell(y-.07,.49)*smoothstep(side,.71,1.38)*smoothstep(z,-.36,.86);
    const fold=bell(side-.52+.43*(y-.68),.068)*bell(y-.7,.31)*front;
    const tuck=smoothstep(-y,.48,1.47);
    const width=x+Math.sign(x)*(-.067*temple+.054*cheek-.058*hollow+.195*lip*side+.017*corner)
      -.018*x*chin-.015*x*nose+.002*nose;
    const vertical=y-.026*jaw-.028*chin+.039*cheek-.026*tip
      -.019*brow+.021*arch+.049*corner+.052*lip*(y-.415)-.012*x*brow+.032*x*corner;
    const depth=z+.071*chin+.031*jaw+.055*cheek-.105*hollow
      +.029*nose-.042*tip-.018*lip+.044*brow-.028*corner-.026*fold;
    // Broaden the neck below the jaw and ease it back in under the
    // scarf. Leave the cut edge of the scan tucked inside the tunic.
    const base=1-smoothstep(-y,1.17,2.08);
    const nape=(1-smoothstep(z,-1.67,.61))*smoothstep(-y,-.54,.48);
    const flare=smoothstep(-y,.504,1.19)*base;
    const breadth=1-(.416-.134*base)*tuck+.207*flare;
    const throat=.036*base*tuck*smoothstep(z,0,.85)+.039*flare*smoothstep(z,0,.96);
    p.setXYZ(i,.288*width*breadth,.285*(vertical-1.18)-.092*tuck,
      .285*(depth-.12)*(1-.42*tuck)+.093*tuck+base*nape*(.076-.159*tuck)+throat);
  }
  // Smooth out the digitised ridges at the attachment of the two lids.
  for(const {ring} of sockets){
    let points=ring.map(i=>new T.Vector3().fromBufferAttribute(p,i));
    for(let j=0;j<4;j++)points=points.map((pt,i)=>{
      const prev=points[(i+ring.length-1)%ring.length],next=points[(i+1)%ring.length];
      return pt.clone().multiplyScalar(.46).addScaledVector(prev,.27).addScaledVector(next,.27);
    });
    points.forEach((v,i)=>p.setXYZ(ring[i],v.x,v.y,v.z));
  }
  // Blend the roots into the skin along the same contour as the short hair.
  const roots=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    const angle=Math.atan2(p.getX(i),p.getZ(i));
    const height=752+190*p.getY(i);
    roots[i]=height-cropLine(angle);
  }
  g.setAttribute('rootDepth',new T.BufferAttribute(roots,1));
  // Keep the lip seam, nostrils and other small shader details in
  // their original coordinates as the surface moves.
  const rest=p.clone();
  g.setAttribute('skinPoint',rest);
  sculpt(p);
  const kept=[],index=g.index.array;
  for(let i=0;i<index.length;i+=3){
    if(p.getY(index[i])+p.getY(index[i+1])+p.getY(index[i+2])>-3.10)
      kept.push(index[i],index[i+1],index[i+2]);
  }
  g.setIndex(kept);
  g.addGroup(0,kept.length,0);
  g.computeVertexNormals();
  g.computeBoundingSphere();

  // Leave the attachment loops still. The two poses can then be
  // combined with any blink without pulling the eye sockets apart.
  const tension=[],smile=[];
  for(let i=0;i<p.count;i++){
    const x=rest.getX(i)/.288,y=rest.getY(i)/.285+1.18,z=rest.getZ(i)/.285+.12;
    const front=smoothstep(z,1.27,1.88);
    const brow=bell(Math.abs(x)-.46,.43)*bell(y-2.01,.2)*smoothstep(y,1.829,2.056)*front;
    const cheek=bell(Math.abs(x)-.78,.37)*bell(y-1.02,.27)*(1-smoothstep(y,1.16,1.44))*front;
    const corner=bell(Math.abs(x)-.45,.237)*bell(y-.452,.22)*front;
    const ease=1+.26*x;
    const jaw=bell(y-.14,.46)*front;
    tension.push(-x*.019*brow,-.019*brow-.003*jaw+.005*cheek,.006*brow+.003*cheek);
    smile.push(.022*x*corner,.018*corner*ease+.009*cheek+.009*brow*ease,.006*cheek-.008*corner);
  }
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[tension,smile].map(values=>new T.Float32BufferAttribute(values,3));
}

function complexion(original,lids=false){
  const material=new T.MeshStandardMaterial({map:original.map,normalMap:original.normalMap,
    normalScale:new T.Vector2(.73,-.73),roughness:.67});
  material.onBeforeCompile=s=>{
    s.uniforms.skinGrain={value:surface()};
    s.uniforms.glossMask={value:original.roughnessMap};
    s.vertexShader='attribute float rootDepth; attribute vec3 skinPoint; varying float hairDepth; varying vec3 face;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      hairDepth=${lids?'-100.':'rootDepth'};
      face=${lids?'position':'skinPoint'}/vec3(.288,.285,.285)+vec3(0.,1.18,.12);
    `);
    s.fragmentShader='varying float hairDepth; varying vec3 face;uniform sampler2D glossMask,skinGrain;\n'+s.fragmentShader.replace(
      '#include <map_fragment>',`
        #include <map_fragment>
        float x=abs(face.x),y=face.y,z=face.z;
        // The two nasal openings in the scan differ slightly in height and width.
        float nostril=length(vec2(x-(face.x < 0. ? .189 : .152),(y-.944+.118*(x-.163))*1.72));
        float hole=(1.-smoothstep(.047,.114,nostril))*smoothstep(2.01,2.136,z)*(1.-smoothstep(2.272,2.36,z));
        float lip=1.-smoothstep(.12,.55,length(vec2(x,(y-.448)*2.84)));
        float socket=1.-smoothstep(.073,.535,length(vec2(x-.596,(y-1.75)*1.21)));
        // Reduce dark specks in the lower face only. A small mip bias
        // softens the baked hair while keeping the pore normal map.
        float clean=(1.-smoothstep(.46,1.017,y-.32*x))*smoothstep(-1.11,-.39,y)
          *smoothstep(.426,1.51,z)*(1.-lip)*(1.-hole);
        vec3 low=texture2D(map,vMapUv,2.3).rgb;
        diffuseColor.rgb=mix(diffuseColor.rgb,max(low,diffuseColor.rgb*.92),.7*clean);
        diffuseColor.rgb*=vec3(.798,.749,.702)*(1.-.846*hole)*(1.-.401*socket);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.49,.21))),.19*lip);

        vec4 grain=texture2D(skinGrain,vMapUv*9.9);
        // Fine breaks in the brow and a short pale old nick beneath the temple.
        float nick=abs(face.x-.803+.285*(y-1.947)+.012*grain.g+.0017*sin(y*71.));
        float mark=(1.-smoothstep(.004,.026,nick))*(1.-smoothstep(.03,.24,abs(y-1.98)))*smoothstep(1.5,1.9,z);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.37,.196,.124),.59*mark);
        // Keep the darker brow roots with a little warmth through the ends.
        float brow=smoothstep(1.83,1.976,y)*(1.-smoothstep(2.088,2.31,y))
          *smoothstep(.16,.47,x)*(1.-smoothstep(.92,1.19,x))*smoothstep(1.32,1.69,z);
        diffuseColor.rgb+=brow*(1.-smoothstep(.02,.177,diffuseColor.r))*vec3(.02,.012,.005);
        // Soft contact under the lids and beneath the lip where
        // ambient lighting would otherwise erase the surface folds.
        float rim=1.-smoothstep(.18,.337,abs(x-.607));
        float roll=y-1.485-1.23*pow2(x-.652)+.012*(grain.g-.5);
        float fold=exp(-1100.*roll*roll)*rim;
        float ridge=exp(-473.*pow2(roll+.048))*rim;
        diffuseColor.rgb*=1.-.226*fold+.081*ridge;
        float crease=abs(y-.443-.021*smoothstep(.04,.28,x)-.032*face.x);
        float lips=(1.-smoothstep(.426,.55,x))*smoothstep(1.65,1.98,z);
        float seam=(1.-smoothstep(.231,.29,z-2.002+.6*x*x))*lips;
        float corner=exp(-163.*(pow2(x-.46)+.81*pow2(y-.445)))*smoothstep(1.71,1.97,z);
        float line=seam*(1.-smoothstep(.001,.031,crease));
        diffuseColor.rgb*=(1.-.668*line)*(1.-.18*corner);
        float cheek=exp(-pow2((x-.536+.468*(y-.68))/.062)-pow2((y-.716)/.296))*smoothstep(1.48,1.9,z);
        diffuseColor.rgb*=1.-vec3(.08,.122,.128)*cheek;
        // Let the smaller folds disappear with distance.
        float detail=1.-smoothstep(.014,.054,fwidth(y));
        float side=smoothstep(.78,.97,x)*(1.-smoothstep(.93,1.27,x))*smoothstep(.94,1.4,z);
        float squint=abs(y-1.58+.18*(x-.91)+.033*sin(8.*x)+.01*grain.g);
        float outside=exp(-pow2(squint/.012))+.64*exp(-pow2((squint-.052)/.009));
        float forehead=exp(-pow2((y-2.376+.065*sin(3.35*x+.1)+.026*grain.g)/.013))
          +.68*exp(-pow2((y-2.484+.064*sin(3.2*x)+.02*grain.g)/.011));
        diffuseColor.rgb*=1.-detail*(.14*outside*side+.06*forehead*smoothstep(1.61,1.86,z));
        // Colour breaks where the cheek, tip of the nose and ears are thin.
        float flush=exp(-pow2((x-.88)/.4)-pow2((y-1.165)/.264))
          +.82*exp(-pow2(x/.287)-pow2((y-1.073)/.221));
        float ear=smoothstep(1.43,1.69,x)*(1.-smoothstep(.12,.8,z));
        diffuseColor.rgb*=1.+vec3(.048,-.019,-.038)*(flush+.98*ear);
        float patina=(grain.g-.5)*.213+(grain.r-.55)*.356;
        float tan=exp(-4.*pow2(y-1.14))*smoothstep(1.04,1.66,z);
        diffuseColor.rgb*=vec3(1.+patina,1.+patina-.047*tan,1.+patina-.06*tan)*(1.-.22*grain.b);
        // Keep the pores, but lift the cool cast the scan has around
        // the upper lip and chin. Preserve the lip seam and nostrils.
        float cool=smoothstep(.43,.74,diffuseColor.b/max(.001,diffuseColor.r));
        diffuseColor.rgb*=1.+(vec3(.115,.062,.005)+vec3(.284,.097,-.053)*cool)*clean;
        // Short hairs below the longer locks hug the scalp. Project
        // the fibre channel around the head, bending behind each ear.
        float azimuth=atan(max(.0001,x),z-.12);
        float comb=azimuth+.12*(y-1.72)*sin(azimuth);
        float tips=texture2D(skinGrain,vec2(1.53*comb,-.68*y)).a;
        float strands=texture2D(skinGrain,vec2(1.21*comb+.016*y,-.39*y)).a;
        float depth=hairDepth+7.*(grain.g-.5)+6.*tips;
        float roots=smoothstep(-5.,18.,depth);
        vec3 base=vec3(.138,.088,.046)*(.56+.36*grain.g+.82*tips+.63*strands);
        diffuseColor.rgb=mix(diffuseColor.rgb,base,roots);
        diffuseColor.rgb*=.69+.31*smoothstep(-1.52,-.31,y);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        // Hide the scan's skin relief at the nape under the short fibres.
        normal=normalize(mix(normal,nonPerturbedNormal,.95*roots));
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float specMask=texture2D(glossMask,vMapUv).r;
        roughnessFactor=clamp(.638-specMask*.216+.21*hole+.14*line+.12*(grain.r-.56),.44,.84);
      `).replace('#include <opaque_fragment>',`
        // A broad skin highlight, with very little reflected light
        // inside the lip seam and nostrils or along the eyelash roots.
        vec3 film=totalSpecular/(1.+3.8*totalSpecular);
        float mask=1.-max(max(hole,line),.52*socket);
        outgoingLight=totalDiffuse+(.85*mask)*film+totalEmissiveRadiance;
        #include <opaque_fragment>
      `);
  };
  return material;
}

// The source and terms for this head are listed in people/CREDITS.md.
export function travellerHead(source,original,spec,head){
  const g=source.clone();
  shape(g);
  const material=complexion(original);
  const portrait=new T.Mesh(g,[material]);
  portrait.name='Traveller';
  portrait.userData.hero=true;
  const lidSkin=complexion(original,true);
  lidSkin.vertexColors=true;
  const eyes=fitEyes(portrait,lidSkin);
  portrait.userData.pose=(time,m,speaking,context)=>{
    const breath=m.breath??0;
    const effort=Math.min(1,(m.pace??0)*.49+(context?.combat ? .4 : 0));
    portrait.morphTargetInfluences[0]=.086+effort+.065*breath+.078*Math.sin(1.35*time);
    portrait.morphTargetInfluences[1]=.225+.38*(m.smile??0)-.14*effort+.082*Math.sin(.84*time)+.058*breath;
    eyes.pose(time,m,context?.preview);
  };
  portrait.userData.dispose=eyes.dispose;
  portrait.castShadow=portrait.receiveShadow=true;
  portrait.scale.setScalar(spec.scale);
  portrait.position.set(0,spec.y+head.pivot.y-.634,spec.z).sub(head.pivot);
  head.add(portrait);
  return portrait;
}
