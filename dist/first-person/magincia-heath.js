import * as T from 'three'
import {tileKey as key} from './roadbed.js'

const {sin,cos,hypot,PI}=Math,tau=2*PI

// Each line follows a different break in the pasture, using the two
// south-coast rocks (331), the margins of the 149 road and the top of
// the beach. Leave gaps at gates, field entrances and the crossroads.
const banks=[
  [[2152,2348],[2156,2340],[2155,2329],[2163,2311]],
  [[2165,2342],[2163,2337],[2165,2329],[2169,2324]],
  [[2183,2326],[2189,2331],[2190,2340]],
  [[2170,2320],[2167,2316],[2169,2309]],
  [[2183,2318],[2185,2312],[2182,2307]],
  [[2185,2298],[2183,2291],[2187,2289]],
  [[2161,2279],[2157,2270],[2160,2265]],
  [[2176,2270],[2179,2264],[2177,2256],[2184,2250]],
  [[2159,2253],[2155,2249],[2158,2243]],
  [[2163,2236],[2162,2231],[2158,2227]],
  [[2174,2219],[2176,2214],[2181,2206]],
  [[2179,2191],[2175,2187],[2178,2179]],
  [[2161,2186],[2159,2181],[2162,2176]],
  [[2183,2174],[2179,2168],[2183,2161],[2178,2157]],
  [[2155,2153],[2161,2151],[2162,2146]],
  [[2181,2151],[2174,2144],[2174,2139]],
  [[2174,2129],[2173,2124],[2174,2118]],
  [[2162,2121],[2157,2116],[2159,2111]],
  [[2177,2110],[2174,2106],[2176,2102]],
  [[2157,2097],[2162,2092],[2158,2084]],
  [[2177,2078],[2174,2073],[2178,2064],[2179,2055]],
  [[2158,2067],[2161,2061],[2157,2057]],
  [[2183,2044],[2189,2038],[2192,2032]]
]
// Chalk exposed on the dry, upper part of the two continuous sandbanks.
// No offshore rocks, no changes to the height of the walkable surface.
const reefs=[
  [[2138,2348],[2141,2342],[2139,2334],[2142,2321],[2147,2312],[2152,2309]],
  [[2150,2299],[2152,2291],[2146,2282],[2141,2273]],
  [[2191,2153],[2186,2149],[2180,2143],[2183,2139]],
  [[2178,2132],[2184,2126],[2181,2120]],
  [[2186,2113],[2180,2112],[2184,2104]]
]
const natural=t=>t==='grass'||t==='dirt'||t==='scrub'
export function maginciaHeath(state,tiles,roads,occupied,worn,compact,seed){
  const {x:cx,y:cz}=state
  if(state.dungeon||state.map||cx<2094||cx>2232||cz<1992||cz>2386)return
  const gorse=[],bells=[],ledge=[],tamarisk=[]
  const radius=compact?23:36
  // Keep the full footprint clear of the road and of solid objects.
  function fits(x,z,r,beach=false){
    if((x-cx)**2+(z-cz)**2>radius*radius)return false
    for(let i=Math.round(x-r);i<=Math.round(x+r);i++)
      for(let j=Math.round(z-r);j<=Math.round(z+r);j++){
        const k=key(i,j),t=tiles.get(k),lane=roads.get(k)
        if(occupied.has(k)||worn.has(k))return false
        if(beach?t!=='sand':!natural(t))return false
        if(lane&&(lane.road||hypot(lane.dx,lane.dz)<lane.width+.83))return false
      }
    return true
  }
  function stand(x,z,rnd,n,tint){
    for(let i=0;i<n;i++){
      const a=tau*rnd(),d=.14+1.03*rnd(),u=x+d*sin(a),v=z+d*cos(a)
      const h=.67+.51*rnd(),colour=rnd()<.78?tint:0xffeedc
      if(fits(u,v,.22))bells.push([u,v,a,h,h,h,colour])
    }
  }
  function drift(lines,beach){
    for(const points of lines)for(let i=1;i<points.length;i++){
      const [ax,az]=points[i-1],[bx,bz]=points[i]
      if(Math.abs(ax-cx)>radius+17||Math.abs(az-cz)>radius+17)continue
      const u=bx-ax,v=bz-az,len=hypot(u,v),yaw=Math.atan2(-v,u)
      const rnd=seed(ax+521,az-18)
      const count=Math.ceil(len/(compact?3.7:2.61))
      for(let j=0;j<count;j++){
        const f=(j+rnd())/count,dx=rnd()-.5
        const x=ax+f*u+dx*2.6,z=az+f*v+.85*(rnd()-.5)
        // Each site has its own random stream. An obstacle or a detail
        // cutoff at one site can't shift the rest of the bank.
        const sample=seed(ax+j*41,az-99)
        if(beach){
          for(let n=0;n<(compact?2:4);n++){
            const a=x+3.6*(sample()-.5),b=z+3.6*(sample()-.5)
            const w=n?.62+1.33*sample():1.93+.64*sample()
            const d=w*(.44+.27*sample()),h=.053+.085*w,t=yaw+.61*(sample()-.5)
            const tint=sample()<.48?0xe6d6bd:0xdbcab4
            if(fits(a,b,w*.6,true))ledge.push([a,b,t,w,h,d,tint])
          }
          continue
        }
        const s=.95+.66*sample(),a=.83*(sample()-.5)
        const bloom=sin(x*.38+z*.2)>.11
        const w=s*(1.04+.34*sample()),h=s*(.54+.42*sample())
        const clear=fits(x,z,.96*s)
        if(clear)gorse.push([x,z,a,w,h,s,bloom?0xfff4c9:0xd3e9c2])
        if(!compact&&sample()<.61){
          const xx=x+2.3*(sample()-.5),zz=z+2.9*(sample()-.5)
          if(clear&&fits(xx,zz,.53*s))gorse.push([xx,zz,a+.92,s*.82,s*.58,s*.8,0xffeed5])
        }
        if(sample()<(compact?.53:.77))stand(x+1.2,z+.6,sample,compact?2:3,bloom?0xff9aa3:0xb194ff)
      }
    }
  }
  drift(banks,false)
  drift(reefs,true)
  // Foxgloves rise behind the original stones. Keep the sightline
  // through the pair framing the north path open from both sides.
  for(const o of state.objects||[]){
    // Only the seaside tufts (314) and the stones beside the old lane
    // (331) shelter the taller salt bushes. Keep their branches on the
    // field side of the broad gap between road and buildings.
    if(!o.z&&(o.shape===314||o.shape===331)&&o.x>2152&&o.x<2190&&o.y>2047&&o.y<2344){
      const rnd=seed(o.x-431,o.y+732)
      const x=o.x+(o.x<2171?-3.27:3.27),z=o.y-.63
      const s=.81+.39*rnd()
      if(fits(x,z,1.64*s)&&tiles.get(key(Math.round(x),Math.round(z)))!=='dirt'){
        tamarisk.push([x,z,(rnd()-.5)*1.4,s,s*(.87+.28*rnd()),s,rnd()<.5?0xf5e5dc:0xd7ecdb])
      }
    }
    if(o.shape!==634||o.z||Math.abs(o.x-2176)>10||Math.abs(o.y-2335)>9)continue
    const a=Math.atan2(o.x-2176,o.y-2335)
    stand(o.x-.5+sin(a)*2.14,o.y-.5+cos(a)*2.14,seed(o.x-512,o.y),compact?2:4,0xffabdb)
  }
  // The turf wears thin just inside the standing stones. The centre
  // remains green and all eight original stones keep their own beds.
  if(hypot(cx-2176,cz-2335)<51){
    for(let z=2326;z<=2344;z++)for(let x=2167;x<=2185;x++){
      const k=key(x,z)
      if(worn.has(k)||occupied.has(k)||!natural(tiles.get(k)))continue
      const edge=Math.abs(hypot(x-2176,z-2335)-6.83)
      if(edge<1.25)worn.set(k,.07+.59*edge*edge)
    }
  }
  return {gorse,bells,ledge,tamarisk}
}

// The same fine shell fragments line the wheel grooves and the inside
// of the stone circle. Use the existing surface maps for colour and grit.
export const gateWear=`
  if(magincia && abs(p.x-2176.)<10. && abs(p.y+2335.)<10.){
    float radius=length(p-vec2(2176.,-2335.));
    float edge=abs(radius-6.83+.67*irregular);
    float foot=1.-smoothstep(.29,1.32,edge+.29*(grit-.5));
    vec3 shards=texture2D(seabed,p*.76).rgb;
    vec3 gravel=mix(mud*vec3(1.36,1.38,1.4),shards*vec3(1.04,.83,.61),.55+.32*irregular);
    gravel*=.74+.45*grit+.25*detail;
    mixSoil=mix(mixSoil,gravel,foot*.91);
  }`
export const chalkRoad=`
    if(magincia && p.y< -2016. && p.y> -2360. && abs(p.x-2172.)<40.){
      float coast=smoothstep(2016.,2074.,-p.y)*(1.-smoothstep(2336.,2360.,-p.y))*
        (1.-smoothstep(17.,40.,abs(p.x-2172.)));
      vec3 shard=texture2D(seabed,p*1.27).rgb;
      float mica=smoothstep(.2,.4,dot(shard,vec3(.22,.61,.17))+.36*irregular);
      float gritBed=coast*clamp(.18+.39*bank+.22*raised+.41*irregular,0.,.89);
      bed=mix(bed,shard*vec3(1.08,.93,.75),gritBed);
      bed*=1.+.39*gritBed+coast*(.33*mica-.07-.21*groove);
    }`

// Uneven wind ripples in the dry sand. Reuse the terrain wave atlas and
// fade the relief away before the water or the grass/sand transition.
export const maginciaSand=`
  if(magincia && p.x>2122. && p.x<2200. && p.y< -2096. && p.y> -2370.){
    float shore=smoothstep(.54,.98,region.g)*(1.-smoothstep(.0,.16,mask4.b));
    vec2 lee=mat2(.82,-.57,.57,.82)*p;
    vec4 dunes=texture2D(waves,lee*vec2(.05,.087));
    float scour=smoothstep(.26,.76,.55*dunes.b+.28*detail+.31*grit);
    float phase=lee.x*16.1+detail*8.5+dunes.b*6.5+sin(lee.y*3.7)*1.54;
    float ripples=shore*scour*(1.-smoothstep(.48,3.45,fwidth(phase)));
    float chalk=smoothstep(.32,.74,dunes.b+.44*(detail-.5)+.61*(grit-.5));
    vec3 light=mix(vec3(.74,.67,.58),vec3(1.13,1.20,1.34),chalk);
    sandColor*=mix(vec3(1.),light,shore)*(1.+.124*ripples*sin(phase));
    rutSlope+=ripples*vec2(.82,.57)*.16*cos(phase)+shore*.32*(dunes.rg-.5);
  }`

export function heathMesh(kind){
  const positions=[],colors=[],uv=[],indices=[]
  const color=new T.Color()
  function point(x,y,z,tint,light=1){
    color.set(tint).multiplyScalar(light)
    positions.push(x,y,z)
    colors.push(color.r,color.g,color.b)
    uv.push(x*.47+y*.32,z*.53+y*.23)
    return positions.length/3-1
  }
  const quad=(a,b,c,d)=>indices.push(a,b,c,b,d,c)
  function leaf(x,y,z,a,r,h,w,tint,shade){
    const u=cos(a),v=sin(a),x1=x+r*.56*u,z1=z+r*.56*v,y1=y+h*.66
    const k=point(x,y,z,tint,.36*shade)
    point(x1+w*v,y1,z1-w*u,tint,shade)
    point(x1-w*v,y1+.018,z1+w*u,tint,shade*.77)
    point(x+r*u,y+h,z+r*v,tint,1.32*shade)
    quad(k,k+1,k+2,k+3)
  }
  if(kind==='ledge'){
    // Hard seams flake out in flat shelves above a dark, undercut foot.
    const rim=[[-.52,-.18],[-.47,.23],[-.29,.48],[-.1,.42],[.24,.5],[.51,.12],[.47,-.37],
      [.25,-.48],[.1,-.31],[-.04,-.35],[-.07,-.47],[-.38,-.42]]
    const n=rim.length
    for(const [row,[y,s,c]] of [[-.32,.87,.26],[.27,.98,.57],[.41,.94,.47],
      [.48,1,.99],[.7,.96,.66],[.86,.84,1.3]].entries()){
      for(const [i,[x,z]] of rim.entries()){
        const h=y+.18*x+.11*sin(i*4.1)+.051*cos(i*7+row*1.3)
        const k=point(x*s+.045*y,h,z*s,0xfffaf0,c*(1+.16*sin(i*1.3)))
        if(row){
          const next=i===n-1?k-n+1:k+1
          quad(k-n,next-n,k,next)
        }
      }
    }
    const m=point(0,1,0,0xffffff,1.18)
    for(let i=0;i<n;i++)indices.push(m,5*n+i,5*n+(i+1)%n)
  }else if(kind==='bells'){
    // Tapering stem with a rosette, hooded corollas and darker mouths.
    const stem=t=>[.17*t*t,1.17*t,-.061*sin(PI*t)]
    for(let i=0;i<10;i++){
      const a=2.39996*i
      leaf(0,-.023,0,a,.21+.13*cos(i*4.23),.19+.17*sin(i*2.46),.067,0x8fa74d,.89)
    }
    for(let i=0;i<=7;i++){
      const [x,y,z]=stem(i/7),d=.013-.006*i/7
      const k=point(x-d,y,z,0x7d8c35)
      point(x+d,y,z+d,0xaab95a)
      point(x,y,z-d,0x9aa945)
      if(i)for(let j=0;j<3;j++)quad(k-3+j,k-3+(j+1)%3,k+j,k+(j+1)%3)
    }
    for(let i=0;i<11;i++){
      const a=2.4*i,t=.37+.059*i,[x,y,z]=stem(t),u=cos(a),v=sin(a),s=1.33-t*.81
      if(i<5)leaf(x,y,z,a+1.5,.145,.083,.037,0x8c9e4d,1)
      const base=positions.length/3,n=4
      for(const [j,[r,l,h,tint,light]] of [[.017,.013,.018,0xb6829b,.83],[.049,.094,.039,0xffcadc,1.45],
        [.052,.145,-.012,0xfff6f4,1.94]].entries()){
        for(let q=0;q<n;q++){
          const angle=q*tau/n,w=cos(angle)*r*s,b=sin(angle)*r*s
          const d=l*s+b*(j===2?.73:.26)
          const k=point(x+u*d+v*w,y+h*s+b*.73,z+v*d-u*w,tint,light*(.76+.3*sin(angle)))
          if(j){
            const next=q===n-1?k-n+1:k+1
            quad(k-n,next-n,k,next)
          }
        }
      }
      const center=point(x+.108*u*s,y+.012,z+.108*v*s,0x862957)
      for(let q=0;q<n;q++)indices.push(center,base+n*2+q,base+n*2+(q+1)%n)
    }
  }else if(kind==='tamarisk'){
    // Arching sprays of sea-pink flowers over bronze foliage. There is
    // no solid trunk. The outer whips bend towards the shore.
    for(let i=0;i<15;i++){
      const a=i*2.39996,r=.33+.66*(i%5)/4,h=2.17-.52*r+.26*sin(i*2.2)
      const u=cos(a),v=sin(a)
      const stem=t=>[u*(.076+r*t)+.71*t*t-.18,h*t+.23*sin(t*PI),v*(.08+r*t)]
      for(let j=0;j<=5;j++){
        const [x,y,z]=stem(j/5),d=.024-j*.003
        const k=point(x+d,y,z,0x8a6143)
        point(x-d,y,z+d,0x694d31)
        point(x-d,y,z-d,0x714c34)
        if(j)for(let n=0;n<3;n++)quad(k-3+n,k-3+(n+1)%3,k+n,k+(n+1)%3)
      }
      for(let j=0;j<8;j++){
        const t=.27+.1*j,[x,y,z]=stem(t),q=a+2.4*j
        const length=.28+.23*cos(i*.34+j),reach=.24+.29*t+.21*sin(q)
        const f=(j+2)*.1
        const base=point(x,y,z,0x535431)
        point(x+.009,y,z+.012,0x78693f)
        point(x+.8*length*cos(q)+.168*t,y+.8*reach+.024,z+.8*length*sin(q),0x89a051)
        indices.push(base,base+1,base+2)
        for(let k=0;k<5;k++){
          const c=k*.19,dx=x+c*length*cos(q)+.21*c*t,dz=z+c*length*sin(q)
          const py=y+reach*c+.04*sin(c*PI),gold=j>4&&k>2&&(i+j)%3===0
          const tint=gold?0xf9b9ae:k%2?0x79a057:0x4f7c4b
          leaf(dx,py,dz,q+.83,.19,.15,.046,tint,.68+.74*f)
          leaf(dx,py,dz,q-.92,.22,.15,.056,tint,.58+.71*f)
        }
      }
    }
  }else{
    // Bushes grow away from the prevailing wind. Dark leaf undersides
    // and a pale top edge keep the bent branches legible in shadow.
    for(let i=0;i<11;i++){
      const a=i*2.39996,r=.32+.29*sin(i*2.71),h=.94-.52*r+.11*cos(2.5*i)
      const u=r*cos(a),v=r*sin(a)
      const branch=t=>[u*t+.285*t*t-.09,h*t+.059*sin(t*PI),v*t]
      for(let j=0;j<=3;j++){
        const t=j/3,[x,y,z]=branch(t),w=.023-.013*t
        const k=point(x-w,y-.018,z-w,0x5f4d2d)
        point(x+w,y-.018,z+w,0x7f7439)
        if(j)quad(k-2,k-1,k,k+1)
      }
      for(let j=0;j<8;j++){
        const t=.22+j*.105,[x,y,z]=branch(t),q=j*2.41+a
        const light=.61+.81*t+.19*sin(i*4.12)
        leaf(x,y,z,q,.181+.056*cos(j*3.2),.19+.081*sin(q),.076,0x64823e,light)
        leaf(x,y,z,q+.75,.15,.15,.057,0x869c42,light)
        if(j>=6&&i%3!==1){
          const b=x+.151*cos(q),c=z+.151*sin(q)
          leaf(b,y+.122,c,q,.074,.062,.035,0xffad1d,1.52)
          leaf(b,y+.145,c,q+1.44,.051,.065,.044,0xffdc53,1.8)
        }
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
