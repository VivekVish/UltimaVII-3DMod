import * as T from 'three';
import {materials} from './arch-materials.js';
import {darkCore,chamber} from './infinity.js';

// A soft shaft in the air, with a wide waist at the curved glass. Draw
// one camera-facing strip per segment so the brightness is independent
// of the number of transparent faces seen edge-on.
function shaft(parent,incident){
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{tint:{value:new T.Color(0xffbe68)},strength:{value:0}},
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        vec4 p=modelViewMatrix*vec4(position.x,0.,0.,1.);
        vec3 along=modelViewMatrix[0].xyz;
        vec3 across=cross(along,p.xyz);
        p.xyz+=across/max(.0001,length(across))*position.y*mix(.035,.33,uv.x);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform vec3 tint;
      uniform float strength;
      void main(){
        float d=abs(st.y*2.-1.);
        float falloff=(1.-smoothstep(.0,1.,d))*(.75+.25*(1.-smoothstep(0.,.22,d)));
        gl_FragColor=vec4(tint,falloff*strength*(1.-st.x*.48));
        #include <colorspace_fragment>
      }`
  });
  mat.forceSinglePass=true;
  // Subdivide lengthwise to keep the feather centered as the cone widens.
  const geo=new T.PlaneGeometry(1,2,20);
  const mesh=new T.Mesh(geo,mat);
  const axis=new T.Vector3(1,0,0),delta=new T.Vector3();
  parent.add(mesh);
  return {fit(start,glass,color){
    delta.subVectors(glass,start);
    mesh.position.lerpVectors(start,glass,.5);
    mesh.scale.x=delta.length();
    mesh.quaternion.setFromUnitVectors(axis,delta.normalize());
    if(!incident)mat.uniforms.tint.value.copy(color);
  },pulse(p){mat.uniforms.strength.value=p*(incident?.19:.53);}};
}

function build(scene,side){
  const root=new T.Group(),sign=side==='west'?-1:1;
  const incoming=shaft(root,true),focused=shaft(root,false);
  const glow=new T.Sprite(new T.SpriteMaterial({map:materials().aura.map,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  const glass=glow.clone();
  glow.position.set(2215.5+sign*.91,1.46,1513.8);
  const spill=new T.Vector3(2215.5+sign*1.34,1.36,1514.43);
  spill.spellTint=new T.Color();
  root.add(glow,glass);
  scene.add(root);
  return {root,fit({torch,lens}){
    const color=glow.material.color.setHex(lens.frame===0?0x76ccff:0xd99eff);
    spill.spellTint.copy(color);
    glass.position.set(lens.x,1.115,lens.y);
    incoming.fit(new T.Vector3(torch-sign*.69,1.37,1514),glass.position,color);
    focused.fit(glow.position,glass.position,color);
  },update(time,lights){
    const p=.96+.04*Math.sin(9*time+sign)+.025*Math.sin(15*time);
    incoming.pulse(p);
    focused.pulse(p);
    glow.scale.setScalar(1.36*p);
    glass.scale.setScalar(.93*p);
    glow.material.opacity=.37*p;
    spill.spellPower=3.15*p;
    lights.push(spill);
  }};
}

// Survey full object lists only on scene changes. The live actor list
// includes the Core, but omits stationary lenses and wall torches.
export function coreBeams(scene){
  const rigs=[];
  return {
    survey(state){
      for(const rig of rigs)if(rig)rig.root.visible=false;
      if(state.map||!state.objects.some(darkCore))return;
      chamber(state.objects).sides.forEach((side,i)=>{
        if(!side.lens||!side.lit)return;
        const rig=rigs[i]??=build(scene,side.side);
        rig.fit(side);
        rig.root.visible=true;
      });
    },
    update(state,time,lights){
      if(!rigs.length)return;
      if(state.map||state.z>4||Math.abs(state.x-2216)>17||Math.abs(state.y-1514)>15||!state.objects.some(darkCore)){
        for(const rig of rigs)if(rig)rig.root.visible=false;
        return;
      }
      for(const rig of rigs)if(rig?.root.visible)rig.update(time,lights);
    }
  };
}
