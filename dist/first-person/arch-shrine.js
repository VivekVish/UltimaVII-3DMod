import * as THREE from './lib/three.module.min.js'
import {shrineColumn,shrineRail,shrineVault} from './arch-shrine-vault.js'
import {shrinePavement,barrierReflection} from './arch-shrine-pavement.js'

const half=Math.PI/2,turn=4*half
const bronze=0x996442,gold=0xe9bb70,slate=0x464351,azure=0x203254,star=0xffdb87

export const timeLordStatue=o=>o.shape===854 && o.frame===12 && o.x===2920 && o.y===2408 && o.z===5
export const shrineDais=o=>o.shape===718 && o.x===2920 && o.y===2408 && o.z===3

// Match the cell to the captive, one tile west of the barrier's native
// three-tile collision strip. Keep the placement independent of its frame.
export function timeBarrier(o) {
  return o.shape===1021 && o.x===2921 && o.y===2409 && o.z===5
}

let annulus,crown
function dial(b) {
  annulus??=new THREE.TorusGeometry(1,.006,5,80)
  const ring=b.primitive(annulus)
  // A star clock set into the underside of the vault. The sixty divisions
  // line up with their counterparts on the rim of the dais.
  b.cylinder('plaster',azure,0,2.412,0,8.54,.077,8.54)
  for(const r of [1.14,1.235,2.71,2.94,3.83,3.98])ring('brass',gold,0,2.372,0,r,r,r,0,half)
  b.cylinder('forged',slate,0,2.344,0,2.26,.066,2.26)
  for(const y of [.013,2.311]) {
    ring('flame',star,0,y,0,.993,.993,.993,0,half)
    ring('brass',gold,0,y,0,1.046,1.046,1.046,0,half)
  }
  if(!b.near)return
  for(let i=0;i<60;i++) {
    const a=i*turn/60,s=Math.sin(a),c=Math.cos(a),major=i%5===0
    b.block('brass',gold,s*2.826,2.365,c*2.826,major?.065:.026,.019,major?.202:.099,0,0,a)
    b.block('brass',gold,s*.91,.011,c*.91,.018,.014,major?.118:.048,0,0,a)
    if(!major)continue
    b.block('brass',gold,s*1.99,2.364,c*1.99,.032,.024,1.41,0,0,a)
    b.foliage('flame',star,s*3.33,2.347,c*3.33,.139,.101,.139)
    for(const sign of [-1,1]) {
      const t=a+sign*.132
      b.block('brass',bronze,Math.sin(t)*3.34,2.364,Math.cos(t)*3.34,.048,.022,1.209,0,0,a+sign*.851)
    }
  }
  for(let i=0;i<116;i++) {
    const a=i*2.39996,r=1.38+2.35*((i*41)%119)/119,k=i%9===0?.048:.022
    b.foliage('flame',i%3===0?star:0x89baff,r*Math.sin(a),2.367,r*Math.cos(a),k,k,r*.012)
  }
}

function dais(b) {
  // The statue stands at the south-east tile of its two-tile support.
  // Corbel the upper stones outward under the circular cell.
  b.shade(-.5,0,-.5,3.58,3.58)
  b.beam('stone',slate,-.5,.081,-.5,2,.17,2)
  b.beam('plaster',slate,-.41,.219,-.41,1.973,.111,1.973)
  b.block('brass',bronze,-.49,.177,-.49,2.01,.029,2.01)
  const rim=b.primitive(crown??=new THREE.CylinderGeometry(.5,.5,1,60))
  for(const [shift,y,h,d,tint,finish] of [
    [-.28,.31,.12,2.08,bronze,'brass'],[-.28,.319,.044,2.094,azure,'polished'],
    [-.215,.507,.319,1.822,azure,'polished'],[-.215,.401,.018,1.828,gold,'brass'],
    [-.215,.615,.018,1.828,gold,'brass'],
    [-.141,.699,.091,2.061,gold,'brass'],[-.095,.784,.104,2.213,slate,'forged'],
    [0,.908,.168,2.358,azure,'polished'],[0,.904,.023,2.374,gold,'brass'],
    [0,.962,.012,2.38,bronze,'brass'],[0,.989,.016,2.361,gold,'brass'],
    [0,.993,.014,2.291,azure,'polished']
  ])rim(finish,tint,shift,y,shift,d,h,d)
  if(b.near)for(let i=0;i<12;i++) {
    const a=(i+.5)*turn/12,s=Math.sin(a),c=Math.cos(a)
    b.block('brass',gold,s*.92-.215,.512,c*.92-.215,.157,.157,.04,half/2,0,a)
    b.rock('polished',0x68b8c4,s*.946-.215,.512,c*.946-.215,.137,.147,.079,half/2,0,a)
    for(const side of [-1,1]){
      const t=a+side*.173
      for(const k of [-1,1])b.block('brass',bronze,.914*Math.sin(t)-.215,.512+k*.052,
        .914*Math.cos(t)-.215,.202,.018,.023,side*k*.52,0,t)
    }
    for(let j=0;j<5;j++){
      const t=a+j*turn/60
      b.block('brass',gold,1.182*Math.sin(t),.851,1.182*Math.cos(t),j?.017:.046,.056,.017,0,0,t)
    }
  }
}

export function shrineProp(b,o,lights) {
  if(timeLordStatue(o))return true
  if(o.x<2913||o.x>2927||o.y<2401||o.y>2415)return false
  if(shrineRail(b,o))return true
  if(o.shape===1014&&o.x===2919&&o.y===2407&&o.z===2){
    shrineVault(b)
    b.origin(o.x-1.5,1,o.y-1.5)
    return false
  }
  if(timeBarrier(o)) {
    b.origin(o.x-1,o.z*.5,o.y-1)
    dial(b)
    lights.push(b.point(-.48,1.33,-.85))
  } else if(shrineDais(o)) {
    b.origin(o.x,o.z*.5,o.y)
    dais(b)
  } else if(o.shape===687&&o.z===1) {
    shrineColumn(b)
  } else return false
  return true
}

// The original 1021 frames have a golden cylinder and drifting blue and
// white stars. Keep the shell luminous at grazing angles and clear at the
// centre. A single transparent pass works without bloom or a depth copy.
let shell
export function createTimeBarrier(o) {
  if(!shell) {
    shell=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      side:THREE.DoubleSide,forceSinglePass:true,
      uniforms:{time:{value:0}},
      vertexShader:`
        varying vec2 st;
        varying vec3 n,eye;
        void main(){
          st=uv;
          n=normalMatrix*normal;
          vec4 p=modelViewMatrix*vec4(position,1.);
          eye=-p.xyz;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        uniform float time;
        varying vec2 st;
        varying vec3 n,eye;
        float hash(vec2 p){return fract(sin(dot(p,vec2(31.985,72.352)))*4152.21);}
        void main(){
          float a=st.x*6.2831853,v=st.y,t=time*.38;
          float rim=1.-abs(dot(normalize(n),normalize(eye)));
          float ends=min(v,1.-v);
          float curl=sin(a*3.+t+v*3.)*.09+sin(a*2.-2.*t+v*5.)*.06;
          float silk=.5+.5*cos(a*24.+curl*12.+t);
          float edge=.034+1.32*pow(rim,3.)+.71*exp(-ends*21.);
          float band=abs(ends-.048-.011*sin(5.*a+t));
          float light=edge*(.55+silk*.88)+.075*pow(silk,8.)+.6*exp(-band*391.);
          vec2 grid=vec2(st.x*22.,v*8.-t);
          vec2 cell=floor(grid);
          float r=hash(cell);
          vec2 p=fract(grid)-.5+.31*vec2(sin(62.*r+t),cos(77.*r));
          float dust=smoothstep(.58,.99,r)*smoothstep(0.,.08,ends);
          float glow=dust*(1.32*exp(-length(p)*20.)+exp(-length(p*vec2(1.,.23))*53.));
          vec3 col=vec3(1.,.49,.112)*light+vec3(.25,.64,1.)*glow*3.;
          float fringe=max(smoothstep(.025,.45,rim),1.-smoothstep(.02,.22,ends));
          float thread=.5+.5*cos(a*12.+2.*curl+1.9*sin(7.*v+t*.84)+t*.41);
          float veil=pow(thread,4.)*(.55+.42*sin(v*11.-t));
          if(gl_FrontFacing){
            gl_FragColor=vec4(col+vec3(.28,.34,.75)*veil*.15,.23+.77*fringe);
          }else{
            // An independently visible far side catches the figure in
            // blue light. The opaque robe occludes it through the cell.
            vec3 back=vec3(.071,.209,.644)*(.19+veil*.5+rim*.22)+vec3(.32,.61,1.)*glow;
            gl_FragColor=vec4(back,.41);
          }
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    })
    shell.onBeforeRender=()=>{shell.uniforms.time.value=performance.now()*.001}
  }
  const cell=new THREE.Mesh(new THREE.CylinderGeometry(.994,.994,2.3,80,1,true),shell)
  cell.name='Time barrier'
  cell.position.set(o.x-1,o.z*.5+1.162,o.y-1)
  cell.add(barrierReflection(shell.uniforms.time))
  return cell
}

// Place the horizon beyond the corners of the 16 by 16 floor. Sample the
// sky by view direction so the distant stars stay still as the player walks.
let stars
export function shrineSky(o) {
  if(!stars) {
    stars=new THREE.ShaderMaterial({
      side:THREE.BackSide,uniforms:{time:{value:0}},
      vertexShader:`
        varying vec3 ray;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          // Hide the flat black world beyond the edge of the island.
          // The lower hemisphere meets the ground beneath the platform.
          p.y=max(.118,p.y);
          ray=p.xyz-cameraPosition;
          gl_Position=projectionMatrix*viewMatrix*p;
          if(distance(cameraPosition,modelMatrix[3].xyz)>13.95)gl_Position=vec4(0.,0.,2.,1.);
        }`,
      fragmentShader:`
        varying vec3 ray;
        uniform float time;
        float hash(vec2 p){
          vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
          v+=dot(v,v.yzx+33.33);
          return fract((v.x+v.y)*v.z);
        }
        float mist(vec2 p){
          vec2 k=floor(p),f=smoothstep(vec2(0.),vec2(1.),fract(p));
          return mix(mix(hash(k),hash(k+vec2(1,0)),f.x),
                     mix(hash(k+vec2(0,1)),hash(k+vec2(1)),f.x),f.y);
        }
        float dust(vec2 p,float size,float threshold,float period){
          vec2 cell=floor(p);
          cell.x=mod(cell.x,period);
          float r=hash(cell);
          vec2 d=fract(p)-.5+.57*(vec2(hash(cell+13.),hash(cell+8.))-.5);
          float twinkle=.78+.22*sin(time*(.6+1.3*r)+cell.x*18.+cell.y);
          float a=length(d)/size,falloff=1.-smoothstep(.08,.213,length(d));
          return twinkle*smoothstep(threshold,1.,r)*falloff*(exp(-a*a)+.095*exp(-.51*a));
        }
        void main(){
          vec3 d=normalize(ray);
          vec2 uv=vec2(atan(d.x,d.z),asin(d.y))/6.2831853;
          vec2 p=vec2(d.x+d.z*.43,d.y-d.z*.12)*7.;
          float cloud=.54*mist(p)+.26*mist(2.25*p)+.14*mist(p*5.)+.06*mist(p*13.);
          float band=d.y+.054+.18*d.x+.089*d.z+.33*(cloud-.5);
          vec3 blue=mix(vec3(.064,.014,.139),vec3(.008,.098,.201),cloud);
          vec3 color=vec3(.002,.004,.019)+blue*exp(-abs(band)*13.)*(.11+cloud);
          // The cloud deck below the platform is lit from within.
          // Sparse, fine dust rides along its irregular blue shore.
          vec2 sheet=vec2(d.x*1.25+d.z*.63,d.y*2.5-.21*d.z)*6.;
          vec2 q=sheet+vec2(cloud*1.96+time*.0021,cloud*2.88);
          float wisp=.48*mist(q)+.32*mist(q*2.21)+.14*mist(q*5.)+.06*mist(q*12.);
          float edge=d.y+.132+.054*d.x-.084*d.z+.24*(wisp-.5)+.043*sin(d.x*8.-d.z*5.);
          float depth=exp(-abs(edge)*11.);
          float crest=exp(-abs(edge+.019*sin(52.*wisp))*39.);
          color+=mix(vec3(.117,.031,.153),vec3(.004,.293,.472),wisp)
            *(depth*1.05+crest*.64)*(.26+.87*wisp);
          color+=vec3(.016,.04,.11)*smoothstep(.03,.39,-d.y)*cloud;
          color+=vec3(.36,.39,.6)*dust(uv*811.,.104,.66,811.)*(.13+depth);
          color+=vec3(.44,.67,1.)*dust(uv*492.,.072,.85,492.);
          color+=vec3(1.,.89,.76)*dust(uv*174.,.043,.903,174.)*1.45;
          gl_FragColor=vec4(color,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    })
    stars.onBeforeRender=()=>{stars.uniforms.time.value=performance.now()*.001}
  }
  const sky=new THREE.Mesh(new THREE.SphereGeometry(14,48,20),stars)
  sky.name='Shrine of Spirituality sky'
  sky.position.set(o.x-.5,2.75,o.y-.5)
  sky.renderOrder=5
  sky.add(shrinePavement())
  return sky
}
