import * as T from 'three';

const {sin,cos,exp,abs,PI}=Math;

// The pattern is cut in the tunic's bind pose so the lozenges bend with
// the knees and elbows instead of sliding over them during a stride.
export const motleyDye=`
  float x=tailorPos.x,y=tailorPos.y;
  float side=step(0.,x),upper=step(.054,y);
  float arm=smoothstep(.30,.32,abs(x)+.18*y)*smoothstep(-.067,-.045,y);
  float black=abs(upper-side);
  vec3 red=vec3(2.18,.094,.105),coal=vec3(.181,.201,.223);
  vec3 green=vec3(.084,1.28,.315),gold=vec3(3.6,2.23,.41);
  vec3 cloth=mix(mix(red,coal,black),mix(red,green,side),arm);
  // Wrap the lozenges around the curved side panels without stretching
  // the ones at the front over the rope belt and its knots.
  float around=.267*atan(abs(x),abs(tailorPos.z+.012)*1.55+.0001);
  float across=mix(abs(x),around,smoothstep(.113,.26,abs(x)));
  vec2 tile=vec2((across-.06)/.12,(y-.041)/.164);
  vec2 d=abs(fract(tile+.5)-.5);
  float aa=clamp(fwidth(tile.x)+fwidth(tile.y),.016,.36);
  float edge=abs(d.x+d.y-.5);
  float thread=(1.-smoothstep(.016,.016+aa,edge))*.035/(.035+aa);
  float diamond=1.-smoothstep(.136,.136+aa,d.x+d.y);
  cloth=mix(cloth,gold,(thread+diamond*.92)*(1.-arm)*(1.-.82*black));
  float braid=min(abs(x),min(abs(y+.337),abs(y+.314)));
  cloth=mix(cloth,gold,1.-smoothstep(.002,.005,braid));
  cloth=mix(cloth,vec3(1.93,1.07,.23),(1.-arm)*(1.-smoothstep(.027,.033,abs(y-.054))));
  cloth=mix(cloth,gold,arm*(1.-smoothstep(.006,.009,abs(y+.023))));
  if(y<-.354)cloth=mix(red,coal,side);
  if(y<-.52)cloth=mix(green,vec3(.43,.265,.178),smoothstep(-.92,-.85,y));
  if(abs(y+.54)<.007||abs(y+.597)<.004)cloth=gold;
  base=mix(cloth*lum,base,max(smoothstep(.556,.616,y),
    step(.345,abs(x))*(1.-smoothstep(-.063,-.04,y))));
`;

// Shape the cheek pads, nose and brow on a private copy of the bust.
// Leave the lip line intact for the articulated smile and speaking poses.
export function chucklesFace(g){
  const {position:p,color}=g.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),w=abs(x),y=p.getY(i),z=p.getZ(i);
    if(z<.14)continue;
    const front=T.MathUtils.smoothstep(z,.14,.42);
    const patch=(a,b,u,v)=>front*exp(-(((w-a)/u)**2+((y-b)/v)**2));
    const cheek=patch(.256,.013,.119,.121),nose=patch(0,-.037,.091,.103);
    const arch=patch(.217,.317,.1,.073),inner=patch(.086,.27,.091,.078);
    p.setXYZ(i,x+x*(.115*cheek+.33*nose),
      y+(.049+.021*Math.sign(x))*arch+.019*inner+.017*cheek,
      z+.045*cheek+.047*nose-.012*inner);
    const rose=.28*cheek+.23*nose;
    color.setXYZ(i,color.getX(i)*(1+rose),color.getY(i)*(1-.46*rose),color.getZ(i)*(1-.36*rose));
  }
}

// A row is a ring of coloured points. Join rows in order, wrapping the
// circumferential seam. Each fabric or metal assembly is one draw call.
function surface(segments){
  const points=[],colors=[],uv=[],indices=[];
  const tint=new T.Color();
  function row(index,at){
    for(let i=0;i<segments;i++){
      const [x,y,z,dye,light]=at(2*PI*i/segments),a=points.length/3;
      points.push(x,y,z);
      colors.push(...tint.setHex(dye).multiplyScalar(light).toArray());
      uv.push(x*1.4+z,y*1.4-z*.7);
      if(!index)continue;
      const b=i===segments-1?a+1-segments:a+1;
      indices.push(a-segments,b-segments,a,a,b-segments,b);
    }
  }
  function mesh(name,material,parent,extra){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    g.computeVertexNormals();
    const m=new T.Mesh(g,material);
    m.name=name;
    m.castShadow=m.receiveShadow=true;
    parent.add(m);
    extra.push(m);
    return m;
  }
  return {row,mesh};
}

const brass=new T.MeshStandardMaterial({vertexColors:true,metalness:.56,roughness:.31});
function bell(parent,extra,tip){
  const shell=surface(28);
  // Hollow split at the bottom, rolled edge at the equator and a
  // little connecting shank whose pivot is sewn to the tip of the cap.
  const profile=[[0,-.211],[.046,-.201],[.072,-.18],[.086,-.147],
    [.088,-.131],[.095,-.128],[.095,-.118],[.087,-.115],[.084,-.095],
    [.067,-.067],[.045,-.05],[.02,-.044],[.02,-.029],[.034,-.026],
    [.034,-.006],[.016,.01],[.001,.012]];
  profile.forEach(([r,y],i)=>shell.row(i,a=>{
    const slot=(i<4&&abs(sin(a))<.1)||(i===2&&abs(sin(a))<.25);
    return [r*sin(a),y,r*cos(a),slot?0x382116:0xffc053,i===4||i===7?.48:1];
  }));
  const m=shell.mesh('Jester bell',brass,parent,extra);
  m.position.copy(tip);
  return m;
}

export function jesterCap(portrait,trunk,fabric,extra){
  const hood=surface(72),tails=surface(32),ruff=surface(144);
  const gold=0xf8c44d,green=0x2e922e;
  const brim=[
    [.356,.422,.495,gold,.48],[.362,.513,.607,gold,.64],[.378,.548,.633,gold,1.2],
    [.39,.548,.633,gold,.65],[.418,.545,.633,gold,1.15],[.456,.546,.641,gold,.85],
    [.477,.559,.648,gold,1.3],[.489,.552,.64,gold,.48],[.502,.576,.656,green,.67],
    [.564,.592,.657,green,1.21],[.76,.564,.641,green,1],[.934,.471,.531,green,.82],
    [1.015,.32,.38,green,.72],[1.106,0,0,green,.62]];
  brim.forEach(([y,w,d,color,light],i)=>hood.row(i,a=>{
    const fold=sin(7*a+.58*y),pleat=i>7?.026*fold:.004*fold;
    return [(w+pleat)*sin(a),y+.069*(cos(a)-1)-.033*sin(a),
      (d+pleat)*cos(a)-.024,color,light*(1+fold*.1)];
  }));
  hood.mesh('Braided cap',fabric,portrait,extra);
  function point(path,radii){
    const line=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
    const n=32,{normals,binormals}=line.computeFrenetFrames(n,false);
    for(let i=0;i<=n;i++){
      const t=i/n,p=line.getPointAt(t),k=t*(radii.length-1);
      const j=Math.min(radii.length-2,Math.floor(k));
      const r=T.MathUtils.lerp(radii[j],radii[j+1],k-j);
      tails.row(i,a=>{
        const seam=abs(sin(a*2))<.1;
        const crease=.066*cos(a*4)+.024*sin(a*8+t*6)-.08*sin(t*31+a)*t;
        const radius=r*(1+crease);
        const pos=p.clone().addScaledVector(normals[i],cos(a)*radius)
          .addScaledVector(binormals[i],sin(a)*radius);
        return [pos.x,pos.y,pos.z,i>=n-1?gold:seam?0x78a039:green,
          (1+crease*2+.18*sin(2*a))*(.57+.5*Math.min(1,6*t))];
      });
    }
    return bell(portrait,extra,line.getPoint(1));
  }
  const bells=[
    point([[0,.623,-.041],[.323,.96,-.1],[.355,1.38,-.066],[-.141,1.605,.004],
      [-.664,1.567,.074],[-.92,1.407,.117]],[.404,.378,.277,.195,.122,.028]),
    point([[-.24,.666,.027],[-.521,.93,.064],[-.89,.929,.089],
      [-1.098,.683,.133],[-1.143,.376,.141]],[.299,.253,.18,.116,.024]),
    point([[.194,.684,.054],[.568,.728,.12],[.947,.526,.131],
      [1.068,.149,.128],[.99,-.123,.129]],[.278,.26,.204,.125,.027])
  ];
  tails.mesh('Three points',fabric,portrait,extra);
  const pleats=[[.078,.618,.31],[.117,.613,.52],[.142,.626,.85],
    [.152,.636,1.2],[.147,.642,1],[.112,.646,.92],[.073,.636,.35]];
  pleats.forEach(([r,h,light],i)=>ruff.row(i,a=>{
    const fold=sin(a*18),amount=(r-.073)*.16;
    return [r*sin(a),h+fold*amount-.019*cos(a),.005+r*cos(a),
      i===3?gold:0xbe992e,light*(1+.28*fold)];
  }));
  ruff.mesh('Pleated ruff',fabric,trunk,extra).position.copy(trunk.pivot).negate();
  return (t,step,speaking,awake)=>{
    for(let i=0;i<bells.length;i++){
      const swing=sin(t*7+i*1.7)*(.04*awake+.24*speaking+.19*abs(step));
      bells[i].rotation.set(.39*step+swing,.52*i,.1*step+swing);
    }
  };
}
