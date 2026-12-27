import * as T from 'three'
import {guardianGrain,grainNoise,mineralGrain,enamel,expressionLayout,skinRelief,innerLight} from './guardian-expression.js'

// Use the unscaled head frame for the bones, the jaw hinge, and the
// coordinates of the incandescent features. All volumes are added to
// the same field as the nape and throat before extracting any triangles.
const V=T.Vector3
export function headUniforms(art){
  const grain=new T.DataTexture(guardianGrain(),256,256)
  grain.magFilter=grain.minFilter=T.LinearFilter
  grain.wrapT=grain.wrapS=T.RepeatWrapping
  grain.needsUpdate=true
  const portrait=new T.DataTexture(art.layers[0],art.width,art.height,T.RedFormat)
  portrait.magFilter=portrait.minFilter=T.LinearFilter
  portrait.needsUpdate=true
  return {grain:{value:grain},portrait:{value:portrait},headSpace:{value:new T.Matrix4()},
    eyes:{value:new V()},mouth:{value:new T.Vector4()}}
}

export function sculptHead(sculpt,head,art,uniforms){
  const matrix=head.matrixWorld
  uniforms.headSpace.value.copy(matrix).invert()
  const at=(x,y,z)=>new V(x,y,z).applyMatrix4(matrix)
  const axis=(x,y,z)=>new V(x,y,z).applyQuaternion(head.quaternion)
  const row=(y,nominal)=>(art.profile[y+76]||nominal)*.008
  const temple=row(-32,107),cheek=row(-10,118),mandible=row(41,80)
  const open=uniforms.mouth.value.x/21
  // Positive roll raises the outer corner of the brow on the right.
  function volume(x,y,z,w,h,d,k,roll=0,pitch=0,cut=false){
    const c=Math.cos(roll),s=Math.sin(roll),a=Math.cos(pitch),b=Math.sin(pitch)
    sculpt(at(x,y,z),axis(w*c,w*s,0),axis(-h*s*a,h*c*a,h*b),
      axis(d*s*b,-d*c*b,d*a),k,cut)
  }

  // The frontal, parietal and occipital bones share a full cranial vault.
  volume(0,.241,-.742,temple*1.048,.915,.956,.16)
  volume(0,.388,-.398,temple*1.013,.722,.644,.205)
  volume(0,-.052,-.413,cheek*.896,.689,.598,.179)
  volume(0,-.176,-.117,.614,.344,.455,.109)
  const skull=at(0,.23,-.78)
  // Rotate the lower jaw down and back about the condyles, taking the
  // chin with it. The sides sweep up below the zygomatic arches.
  const angle=.224*open
  const hingeY=-.28,hingeZ=-.895
  const rotate=(y,z)=>[
    hingeY+(y-hingeY)*Math.cos(angle)-(z-hingeZ)*Math.sin(angle),
    hingeZ+(z-hingeZ)*Math.cos(angle)+(y-hingeY)*Math.sin(angle)
  ]
  const [chinY,chinZ]=rotate(-.702,-.061)
  const [jawY,jawZ]=rotate(-.59,-.208)
  const [sideY,sideZ]=rotate(-.606,-.371)
  volume(0,jawY,jawZ,mandible*1.017,.377,.509,.119,0,angle)
  volume(0,chinY,chinZ,mandible*.865,.277,.415,.085,0,angle)
  for(const side of [-1,1]){
    volume(side*(mandible-.144),-.318-.055*open,-.506,.231,.481,.291,.143,-side*.143,-.37+angle)
    volume(side*.402,sideY,sideZ,.244,.275,.473,.157,-side*.24,-.31+angle)
    volume(side*(cheek-.293),.075,-.223,.299,.223,.400,.169,side*.367,.1)
    volume(side*.819,-.223,.035,.212,.206,.249,.165,side*.295,0,true)
    volume(side*.676,.122,-.552,.213,.21,.446,.129)
    // Cut the recess before laying in the brow and the bridge.
    volume(side*.382,.348,.265,.327,.209,.245,.135,side*.26,0,true)
    volume(side*.382,.536,-.006,.438,.141,.353,.134,side*.331)
    volume(side*.136,.129,.307,.113,.088,.123,.111,side*.34)
  }
  volume(0,.271,.221,.139,.329,.231,.136,0,-.439)
  volume(0,.117,.417,.127,.102,.168,.083,0,-.39)
  // A shallow oral cavity between the muzzle and the articulated chin.
  volume(0,-.296-.106*open,.357-.064*open,.546,.061+.139*open,.099+.076*open,.072,0,.295*open,true)
  uniforms.jaw.value.copy(at(0,chinY,chinZ))
  uniforms.skull.value.copy(skull)
  return {skull,underEar:at(0,-.307,-.758)}
}

// The face shares the body's lighting and pigment. Only the fine creases,
// incandescent eyes and the inside of the mouth use portrait coordinates.
export const expression=`
uniform vec3 eyes;
uniform vec4 mouth;
uniform sampler2D grain,portrait;
uniform float t;
${grainNoise}
${mineralGrain}
${enamel}
// Carry the pores and fissures below the lip along with the rotating chin.
// Fine relief is included in the surface gradient before lighting the skin.
float headDetail(vec2 p, out float pigment){
${expressionLayout}
  vec2 uv=p;
  uv.y-=.57*jaw*smoothstep(18.,46.,y);
${skinRelief}
  float furrow=bell(vec2((a-23.-.81*y+.015*y*y)/3.8,(y-7.)/10.));
  float snarl=bell(vec2((a-25.-.81*y+.017*y*y)/2.,(y-8.)/10.));
  float bridge=bell(vec2((a-6.-.36*(-34.-y))/3.5,(y+36.)/8.));
  float nostril=bell(vec2((a-7.7)/2.6,(y+6.)/1.5));
  float chin=bell(vec2(a/4.,(uv.y-48.)/7.));
  pigment=1.08+.22*rough+.11*pores-.12*cell.x-.56*split-.24*micro-.39*fold-.25*crease-.32*furrow;
  return .023*(h+1.62*bridge-1.7*furrow+.86*snarl-1.73*nostril-.77*chin);
}
vec3 animateFeatures(vec3 base, vec3 N, vec2 p, float weight){
  if(weight<=0.)return base;
${expressionLayout}
  float lids=bump((eyeEdge+1.5)/1.15)*bump(o.x/14.);
  float lower=bump((floorY+3.6-o.y)*1.02)*bump(o.x/12.);
  float rim=bump((lip+1.)/1.24);
  vec2 st=(p+vec2(72.5,76.5))/vec2(144.,180.);
  float shade=texture2D(portrait,st).r;
  vec3 c=base*(.64+.59*sat(1.6*shade));
  c+=vec3(.26,.036,.017)*(lids+.7*rim*grin);
${innerLight}
  return mix(base,c,weight);
}`
