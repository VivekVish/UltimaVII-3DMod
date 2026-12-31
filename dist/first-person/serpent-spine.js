import * as T from 'three';
import {tileKey as key} from './roadbed.js';

// The two spurs flanking the western pass and the head of the lake.
// All the relief is attached to original mountain objects. Keep the
// sculpted entrance tied to its lintel, also visible from underground.
export const onSpine=o=>o.x>=536&&o.x<=702&&o.y>=832&&o.y<=1087;
export const despise=o=>o.shape===931&&o.z===5&&o.x===634&&o.y===1040;

// Feed the extra faces into the existing shadow caster. A flake has
// a recessed foot, a stepped fracture and a tilted crown. A long edge
// running with the strata alternates with a short, jagged one.
export function spineRelief(rocks,compact,seed,{verts,uv,color,triangles},taper){
  const {cos,sin}=Math;
  function flake(rnd,x,z,base,w,d,h,yaw,lean,tilt,shade,small=false,peak=false){
    const u=cos(yaw),v=sin(yaw),n=small||compact?6:9;
    const rings=small?[[0,.82,.47],[.69,1,.93],[.93,.78,1.16]]:peak?
      [[0,1.05,.46],[.26,1.13,.73],[.48,.91,.69],[.58,.96,.98],[.81,.69,.92],[1,.1+.43*rnd(),1.06]]:
      [[0,.88,.45],[.13,.98,.77],[.69,.91,.64],[.74,1,.93],[.94,.93,.97],[1,.72,1.23]];
    const a0=rnd()*.67,phase=rnd()*6.28;
    for(let j=0;j<rings.length;j++){
      const [t,r,light]=rings[j];
      for(let i=0;i<n;i++){
        const a=a0+i*6.2831853/n;
        const radius=r*(.98+.11*sin(i*5+phase)+.05*sin(i*3+t*4+phase));
        const dx=w*(radius*cos(a)+t*lean),dz=d*radius*sin(a);
        const k=verts.length/3;
        const y=base+h*(t+tilt*dx/w+.043*cos(3*a+phase)+t*.052*sin(a*2));
        verts.push(x+dx*u-dz*v,y,z+dz*u+dx*v);
        uv.push((dx*.83+dz*.55)*.32,(y+dz*.78-dx*.25)*.29);
        const c=light*shade*(.84+.19*sin(phase+a*3));
        color.push(c,c*.99,c*.96);
        if(j){
          const q=i===n-1?k-n+1:k+1;
          triangles.push(k-n,k,q-n,q-n,k,q);
        }
      }
    }
    const top=verts.length/3-n;
    for(let i=1;i<n-1;i++)triangles.push(top,top+i+1,top+i);
    // Close the soffit, where projecting layers are visible from below.
    if(!small){
      const foot=top-(rings.length-1)*n;
      for(let i=1;i<n-1;i++)triangles.push(foot,foot+i,foot+i+1);
    }
  }
  // Fractured lintel and asymmetric buttresses. The overhang never
  // comes below the ceiling, and the jambs leave the four lanes open.
  function mouth(){
    const rnd=seed(634,1040);
    const start=verts.length;
    for(const args of [
      [630.8,1042.6,3.76,4.6,2.09,2.23,-.04,.14,-.28,.91],
      [633.7,1042.5,3.6,2.55,1.99,1.25,.28,.22,-.37,.84],
      [629.85,1043.16,3.34,2.74,1.44,.68,-.2,-.06,-.38,.78],
      [628.1,1042.15,2.88,1.87,1.7,4.26,.15,.49,.14,.79],
      [635.1,1041.9,3.09,2.37,1.94,5.18,-.45,.57,.11,.86],
      [628.14,1042.9,-.67,1.02,1.59,4.92,.16,.19,.041,.77],
      [634.84,1042.9,-.62,1.06,1.39,4.87,-.13,.1,-.19,.84],
      [627.16,1043.09,-.7,1.64,1.21,3.24,.39,-.12,.18,.84],
      [636.52,1042.3,-.71,1.23,1.54,4.09,.06,-.11,-.13,.65]
    ])flake(rnd,...args);
    // Both jambs end at tile 1043. The next row crosses the entrance.
    if(taper)for(let i=start+2;i<verts.length;i+=3)verts[i]=taper(verts[i],-Infinity,1043.5);
    for(const side of [-1,1]){
      // Chips under the arch, diminishing to flat shards on the shore.
      for(let i=0;i<(compact?48:130);i++){
        const d=rnd(),a=2.23+Math.pow(rnd(),1.44)*3.32;
        const x=631.5+side*a,z=1043.5+4.3*d*d;
        const w=Math.min(a-2.04,.044+Math.pow(rnd(),3)*(.67-.61*d));
        flake(rnd,x,z,-w*.22,w,w*(.45+rnd()*.51),w*(.51+rnd()*.74),
          rnd()*3,.07,-.11,.51+rnd()*.46,true);
      }
      for(let i=0;i<(compact?12:43);i++){
        const w=.032+.139*rnd();
        flake(rnd,631.5+side*(1.71+.41*rnd()),1043-6.6*rnd(),-w*.33,
          w,w*.83,w*.67,rnd()*3,.04,.11,.33+rnd()*.24,true);
      }
    }
  }
  for(const o of rocks){
    if(despise(o)){mouth();continue;}
    if(!onSpine(o)||o.w!==o.d)continue;
    const x=o.x-(o.w-1)/2,z=o.y-(o.d-1)/2;
    const rnd=seed(o.x-884,o.y+284);
    const turn=.23*sin(z*.1)+.33*cos(x*.42);
    if(o.z===5&&o.w===8){
      // Thin ribs form a serrated skyline. Cut back their undersides
      // above the gallery; no ridge foot can hang down into the cave.
      const h=7.36+2.83*sin(x*.14+z*.26)+4.43*rnd();
      for(let j=0;j<(compact?2:3);j++){
        const a=j*1.56+rnd()*.61;
        flake(rnd,x+2.43*cos(a),z+2.43*sin(a),5.12,
          2.51+1.83*rnd(),2.28+1.38*rnd(),h*(.62+.63*rnd()),turn+.16*rnd(),
          .22+.54*rnd(),.032+.037*rnd(),.71+.28*rnd(),false,true);
      }
    }else if(!o.z&&o.w===4){
      // The tilted slabs are separate from the main cliff mesh. Fit
      // their projecting edges to the same four blocked tiles across.
      const start=verts.length;
      for(let j=0;j<(compact?2:4);j++){
        const a=j*1.56+turn;
        const w=.78+.48*rnd(),h=3.78+4.05*rnd();
        flake(rnd,x+1.07*cos(a),z+1.07*sin(a),-.7,w,.84+.41*rnd(),h,
          turn+rnd()*.34,.12+.51*rnd(),.08+.127*rnd(),.59+.29*rnd());
      }
      if(taper)for(let i=start;i<verts.length;i+=3){
        verts[i]=taper(verts[i],x-2,x+2);
        verts[i+2]=taper(verts[i+2],z-2,z+2);
      }
    }
  }
}

let slate;
export function spineMaterial(stone,noise){
  if(slate)return slate;
  slate=stone.clone();
  slate.customProgramCacheKey=()=>'spine-slate';
  slate.onBeforeCompile=shader=>{
    shader.uniforms.faults={value:noise};
    shader.vertexShader='varying vec3 site,slope;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nsite=position;slope=normal;');
    shader.fragmentShader='varying vec3 site,slope; uniform sampler2D faults;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 flank=abs(site.xz-vec2(619.,959.));
        float spine=1.-smoothstep(.78,1.,max(flank.x/84.,flank.y/129.));
        float dampCliff=0.;
        // Weight each planar projection by the orientation of the face.
        // Shared world coordinates prevent smearing under the lintel.
        vec3 weights=slope*slope;
        weights*=weights;
        weights/=max(.0001,weights.x+weights.y+weights.z);
        vec3 slab=site*.28;
        if(spine>.001){
          // Two oblique projections keep the faults continuous between
          // adjoining faces, including beneath the projecting lip.
          vec2 facet=mat2(.794,.608,-.608,.794)*site.xz+site.y*vec2(.31,-.76);
          vec2 plane=site.xz+site.y*vec2(.75,.53);
          float mass=texture2D(faults,facet*.073).b;
          float grain=texture2D(faults,plane*.87).b;
          float cut=texture2D(faults,facet*.34+.045*mass).b;
          vec3 shale=texture2D(map,slab.zy).rgb*weights.x+texture2D(map,slab.xz).rgb*weights.y
             +texture2D(map,slab.xy).rgb*weights.z;
          float level=site.y+.16*site.x-.08*site.z+.57*mass+.18*cut+.058*grain;
          float joint=abs(sin(level*4.3+sin(level*.95)*1.64+1.77*cut+1.48*mass));
          float crack=(1.-smoothstep(.015,.18,joint))*smoothstep(.47,.78,grain+.31*cut);
          float quartz=smoothstep(.63,.82,.49*mass+.39*cut+.24*grain);
          float ochre=smoothstep(.52,.71,mass+.28*(grain-.5));
          float lichen=smoothstep(.58,.73,.57*cut+.61*mass-.14*grain)
            *(1.-smoothstep(2.4,7.6,site.y+1.7*grain))*(1.-smoothstep(1024.,1036.,site.z)
            *(1.-smoothstep(1036.,1043.,site.z)));
          float frost=smoothstep(13.,18.,site.y+3.*mass+2.*cut);
          vec3 bed=shale*vColor.rgb;
          bed=mix(bed,vec3(dot(bed,vec3(.29,.59,.12))),.58);
          bed*=mix(vec3(.58,.76,.95),vec3(1.28,.96,.71),ochre);
          bed*=.72+.45*cut+.15*sin(level*4.1)+.27*grain;
          bed*=1.+1.18*quartz-.71*crack;
          bed=mix(bed,bed*vec3(.65,.91,.42)+vec3(.017,.023,.006),lichen*.76);
          bed=mix(bed,bed*vec3(1.51,1.73,1.91)+.22,frost*smoothstep(.51,.86,mass+.28*grain));
          dampCliff=spine*(1.-smoothstep(.01,1.76,site.y+.93*(mass-.5)+.29*grain));
          bed*=1.-.53*dampCliff;
          diffuseColor.rgb=mix(diffuseColor.rgb,bed,spine);
        }
      `)
      .replace('#include <normal_fragment_maps>',`
        if(spine>.001){
          vec2 cleftX=texture2D(normalMap,slab.zy).xy*2.-1.;
          vec2 cleftY=texture2D(normalMap,slab.xz).xy*2.-1.;
          vec2 cleftZ=texture2D(normalMap,slab.xy).xy*2.-1.;
          vec3 detail=weights.x*vec3(0.,cleftX.yx)+weights.y*vec3(cleftY.x,0.,cleftY.y)
            +weights.z*vec3(cleftZ,0.);
          normal=normalize(normal+mat3(viewMatrix)*detail*.86*faceDirection);
        }else{
          #include <normal_fragment_maps>
        }
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.38,dampCliff);
      `);
  };
  return slate;
}

// Outdoor fog normally shows sky blue in the tunnel once the far wall
// falls out of the streamed terrain. Keep the recess in shadow from the
// lake, and lift that shadow well before passing through the threshold.
let gloom;
export function shadowMouth(cliffs){
  gloom??=new T.ShaderMaterial({
    transparent:true,depthWrite:true,
    vertexShader:`
      varying vec2 side;
      void main(){
        side=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 side;
      void main(){
        float shade=smoothstep(1043.,1049.,cameraPosition.z);
        float range=length(cameraPosition.xz-vec2(631.5,1039.94));
        shade*=1.-.5*smoothstep(21.,48.,range);
        float edge=smoothstep(.00,.13,min(side.x,1.-side.x))*smoothstep(.00,.12,side.y);
        if(shade*edge<.01)discard;
        gl_FragColor=vec4(.002,.003,.004,shade*edge*.995);
        #include <colorspace_fragment>
      }`
  });
  const haze=new T.Mesh(new T.PlaneGeometry(5.6,3.77),gloom);
  haze.name='Recess shadow';
  haze.renderOrder=12;
  haze.position.set(631.5,1.69,1039.94);
  haze.raycast=()=>{};
  cliffs.add(haze);
}

// The creek drains through the gap between the crags. Run the same
// crushed slate over the original mix of earth and rock above the lake.
export const slateFan=`
      if(abs(p.x-629.)<19.&&abs(p.y+1046.)<13.){
        vec2 bank=p-vec2(629.,-1046.);
        float fan=(1.-smoothstep(8.,18.,abs(bank.x)))*(1.-smoothstep(3.,10.,abs(bank.y)));
        vec2 slip=mat2(.78,.625,-.625,.78)*p;
        float layer=texture2D(waves,slip*vec2(.19,.48)).b;
        float facets=texture2D(waves,slip*.92).b;
        float cut=smoothstep(.43,.62,.39*detail+.47*grit+.21*facets);
        vec3 flint=texture2D(seabed,slip*.53).rgb;
        flint*=mix(vec3(.27,.33,.39),vec3(.72,.61,.45),cut);
        float trail=abs(p.x-631.5+1.84*irregular);
        float scuff=smoothstep(.37,2.1,trail);
        float bankShade=1.-.69*scuff*(1.-smoothstep(.23,1.94,-bank.y+2.25*irregular));
        flint*=bankShade*(.71+.41*layer+.28*grit);
        float film=smoothstep(.61,.78,.44*layer+.47*detail+.25*facets);
        diffuseColor.rgb=mix(diffuseColor.rgb,flint*(1.-.46*film),fan*(.69+.23*layer));
        sheen=max(sheen,film*fan*.81);
      }`;

// Ferns gather on damp ground at the base of the mountain and along the
// stream. Reuse the woodland batch. No new trees or additional colliders.
export function spineFerns(beds,state,tiles,roads,compact,seed){
  if(state.dungeon||state.map||state.x<496||state.x>738||state.y<790||state.y>1123)return;
  const reach=compact?17:32;
  function sprig(x,z,rnd,h){
    const k=key(Math.round(x),Math.round(z)),s=tiles.get(k);
    const yaw=rnd()*6.28,color=rnd()<.51?0x648347:0x829052;
    if(roads.get(k)?.road||!['grass','dirt','scrub','rock'].includes(s))return;
    if(Math.hypot(x-state.x,z-state.y)>reach)return;
    if(z>1034&&z<1054&&Math.abs(x-631.5)<2.48)return;
    beds.push({x,z,yaw,size:h,color});
  }
  for(const o of state.objects||[]){
    if(despise(o)){
      for(const [x,z] of [[626.4,1044.4],[628.6,1044.8],[634.8,1044.65],[637,1044.89],
        [637.66,1046.9],[638.4,1049.86],[622.8,1044.1],[620.2,1044.7],[614.5,1048.7]]){
        const rnd=seed(x*8,z*4);
        for(let i=0;i<(compact?4:9);i++)
          sprig(x+2.1*(rnd()-.5),z+1.42*(rnd()-.5),rnd,.53+.83*rnd());
      }
    }else if(onSpine(o)&&o.name==='mountain'&&!o.z&&o.w===4&&o.d===4){
      const rnd=seed(o.x+381,o.y+124);
      for(let i=0;i<(compact?6:13);i++){
        const a=rnd()*6.283,d=2.54+.97*rnd();
        const x=o.x-1.5+d*Math.sin(a),z=o.y-1.5+d*Math.cos(a);
        if(tiles.get(key(Math.round(x),Math.round(z)))==='grass')sprig(x,z,rnd,.45+.86*rnd());
      }
    }
  }
}
