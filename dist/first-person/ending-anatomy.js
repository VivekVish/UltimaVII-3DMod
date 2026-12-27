import * as T from 'three'
import {mineral} from './ending-hall.js'
import {rise} from './ending-timeline.js'

// The light falls away inside the Gate. A cool moving edge traces the
// surface where the outstretched arm and fingers emerge into the hall.
export function createSkin() {
  return new T.ShaderMaterial({
    uniforms:{grain:{value:mineral(3303)},time:{value:0}},
    vertexShader:`
      varying vec3 world,N;
      varying vec2 st;
      void main() {
        st=uv;
        world=(modelMatrix*vec4(position,1.)).xyz;
        N=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform float time;
      varying vec3 world,N;
      varying vec2 st;
      float sat(float x){return clamp(x,0.,1.);}
      void main() {
        vec3 V=normalize(cameraPosition-world);
        vec3 nv=normalize(N);
        vec2 uv=st*vec2(2.,1.);
        float r=texture2D(grain,uv).r;
        float fleck=texture2D(grain,uv*3.1).r;
        float vein=exp(-48.*abs(r-.49));
        float detail=.015*r+.005*fleck-.0027*vein;
        vec3 p=world+nv*detail;
        vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
        vec3 n=normalize(nv+.45*(normal-nv));
        vec3 key=normalize(vec3(-.68+.14*sin(time*.61),.84,.32));
        float sun=sat(dot(n,key)*.86+.14);
        float shine=pow(sat(dot(n,normalize(V+key))),24.);
        float edge=pow(1.-sat(dot(n,V)),3.);
        float moon=sat(dot(n,normalize(vec3(.86,.70,-.5))));
        float flame=pow(sat(dot(n,normalize(vec3(.93,.42,.26)))),4.);
        float stone=.24+.95*r+.16*(fleck-.55)-.19*vein;
        vec3 c=vec3(.74,.051,.022)*(.12+sun*.86)*stone;
        c+=vec3(.74,.16,.061)*(.33*shine+.18*flame)*stone;
        c+=vec3(.22,.25,.68)*(.73*pow(moon,2.2)+.37*edge)*stone;
        float border=world.z-.117+.15*(r-.68);
        float exposed=smoothstep(-.07,.57,border);
        c=mix(vec3(.019,.017,.054),c,exposed);
        c+=vec3(.086,.121,.39)*exp(-14.*abs(border))*(.39+fleck);
        gl_FragColor=vec4(c,1.);
      }`
  })
}

// A grid with a circular cross section. Vertices are shared across the
// elbow and shoulder, so moving the wrist doesn't split the silhouette.
function rings(n,m) {
  const geometry=new T.BufferGeometry()
  const uv=[],indices=[]
  for(let y=0;y<=m;y++)for(let x=0;x<=n;x++){
    uv.push(x/n,y/m)
    const a=y*(n+1)+x, b=a+n+1
    if(y<m&&x<n)indices.push(a,a+1,b,b,a+1,b+1)
  }
  geometry.setIndex(indices)
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('position',new T.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3))
  return geometry
}

const bell=x=>Math.exp(-x*x)
export function trunkGeometry() {
  // Height, rib cage width, depth and curvature of the spine.
  const profile=[
    [-3.47,.04,.05,-.94],[-3.12,.75,.72,-.83],[-2.13,1.01,.79,-.64],
    [-1.44,1.04,.83,-.42],[-1.01,1.21,.89,-.29],[-.57,1.44,.96,-.19],
    [-.18,1.59,.95,-.15],[.29,1.84,.89,-.12],[.6,1.79,.73,-.15],
    [.81,1.37,.56,-.15],[.97,.79,.48,-.15],[1.01,.5,.42,-.15],[1.04,.02,.02,-.15]
  ]
  const curve=new T.CatmullRomCurve3(profile.map(([y,x,z])=>new T.Vector3(x,y,z)))
  const n=192,m=164,g=rings(n,m),p=g.attributes.position
  for(let j=0;j<=m;j++){
    const u=j/m,k=u*(profile.length-1),i=Math.min(Math.floor(k),profile.length-2)
    const {x:w,y,z:d}=curve.getPoint(u)
    const spine=T.MathUtils.lerp(profile[i][3],profile[i+1][3],k-i)
    for(let a=0;a<=n;a++){
      const angle=(a/n-.5)*2*Math.PI,front=Math.cos(angle)
      const x=w*Math.sin(angle), r=Math.abs(x)
      const chest=y-.13*r+.12
      const mass=Math.exp(-(((r-.75)/.87)**4)-((chest/.58)**4))
      const channel=bell(r/.086)
      const pec=mass*(.32-.15*channel)-.074*bell((chest+.56)/.07)*bell((r-.71)/.78)
      const collar=.094*bell((y-.58-.14*r)/.10)*bell((r-.72)/.59)
      let abs=0
      for(let b=0;b<4;b++)abs+=.14*bell((r-.38)/.36)*bell((y+.8+b*.44-.08*r)/.24)
      const ribs=.053*bell((r-.94)/.26)*bell((y+.95)/.62)*Math.cos(y*16-10*r)
      const z=spine+d*front+(pec+abs+collar+ribs)*rise(.02,.68,front)
      p.setXYZ(j*(n+1)+a,x,y,z)
    }
  }
  g.computeVertexNormals()
  return g
}

// Broaden the neck into the shoulders and pull two tendons down from
// under the jaw to the collarbones.
export function neckGeometry(){
  const n=72,m=48,g=rings(n,m),p=g.attributes.position
  for(let j=0;j<=m;j++){
    const y=j/m
    const k=1+.89*bell(y/.26)+.11*bell((y-.9)/.3)
    for(let i=0;i<=n;i++){
      const a=(i/n-.5)*Math.PI*2
      const tendon=bell((Math.abs(a)-.12-y*1.36)/.16)
      const z=(.91+.36*bell(y/.26)+.085*tendon)*Math.cos(a)
      p.setXYZ(j*(n+1)+i,k*Math.sin(a),2*y-1,z)
    }
  }
  g.computeVertexNormals()
  return g
}

export function armGeometry(){
  const n=44,m=80,g=rings(n,m),p=g.attributes.position
  p.setUsage(T.DynamicDrawUsage)
  const axis=new T.Vector3(),across=new T.Vector3(),out=new T.Vector3()
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  function update(shoulder,elbow,wrist){
    const upper=a.subVectors(elbow,shoulder).normalize()
    const lower=b.subVectors(wrist,elbow).normalize()
    out.crossVectors(upper,lower)
    if(out.lengthSq()<.00001)out.set(1,0,0)
    out.normalize()
    for(let j=0;j<=m;j++){
      const u=j/m
      const blend=rise(.38,.62,u)
      axis.lerpVectors(upper,lower,blend).normalize()
      across.crossVectors(axis,out).normalize()
      // Round the inside of the bend over a short quadratic arc.
      const bend=Math.min(1,Math.max(0,(u-.38)/.24))
      c.copy(elbow).lerp(shoulder,Math.max(1-2*u,0))
      if(u>.5)c.lerpVectors(elbow,wrist,2*u-1)
      if(u>.38&&u<.62)c.copy(elbow).multiplyScalar(1-.24*((1-bend)**2+bend*bend))
        .addScaledVector(shoulder,.24*(1-bend)**2).addScaledVector(wrist,.24*bend*bend)
      const radius=.34+.196*bell((u-.14)/.136)+.16*bell((u-.29)/.12)
        +.127*bell((u-.645)/.133)-.116*rise(.67,.97,u)
      for(let i=0;i<=n;i++){
        const theta=i/n*2*Math.PI
        const r=radius*(.52+.48*rise(0,.13,u))+.077*bell((u-.27)/.18)*Math.cos(3*theta+u*3)
          +.039*bell((u-.73)/.22)*Math.cos(5*theta-u*5)
        const x=Math.sin(theta)*r,z=Math.cos(theta)*r
        p.setXYZ(j*(n+1)+i,c.x+across.x*x+out.x*z,c.y+across.y*x+out.y*z,c.z+across.z*x+out.z*z)
      }
    }
    p.needsUpdate=true
    g.computeVertexNormals()
    g.computeBoundingSphere()
  }
  return {geometry:g,update}
}
