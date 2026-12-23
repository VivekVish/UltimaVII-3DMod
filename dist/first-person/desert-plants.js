import * as T from 'three';

const {sin,cos,PI}=Math, tau=2*PI;

// The two cactus shapes have quite different silhouettes at each frame.
// Build each once, sharing the same instanced draw for all its map copies.
export function cactusModel(shape,frame){
  const f=frame&31, p=[], c=[], index=[], tint=new T.Color();
  function point(x,y,z,color,l=1){
    tint.setHex(color);
    p.push(x,y,z);
    c.push(l*tint.r,l*tint.g,l*tint.b);
  }
  // A folded, tapered blade. The dry outer leaves of a yucca droop while
  // new growth stands up. Use the same cross section for small petals.
  function blade(x,y,z,a,length,rise,w,bow,color,light){
    const start=p.length/3,dx=cos(a),dz=sin(a);
    for(const [t,width] of [[0,.38],[.43,1],[.79,.56]]){
      const r=t*length;
      for(const k of [-1,0,1]){
        const side=k*width*w, br=light*(.38+t)*(k<0?.82:k>0?1.19:1);
        point(x+r*dx-side*dz,y+rise*t+sin(PI*t)*bow-Math.abs(side)*.45,
          z+r*dz+side*dx,color,br);
      }
    }
    point(x+length*dx,y+rise,z+length*dz,color,1.36*light);
    for(const j of [start,start+1,start+3,start+4])
      index.push(j,j+1,j+3,j+1,j+4,j+3);
    index.push(start+6,start+7,start+9,start+7,start+8,start+9);
  }
  function flower(x,y,z,r,color){
    for(let i=0;i<7;i++)blade(x,y,z,i*tau/7,r,.68*r,r*.41,-r*.17,color,1);
    for(let i=0;i<3;i++)blade(x,y,z,i*tau/3,r*.24,r*.86,r*.24,0,0xffc646,1.14);
  }
  // Section coordinates are [distance along bearing, height, radius].
  // Carry the ribs up through a bend and put the spines on the high ribs.
  function stem(x,y,z,a,sections,color,ribs=10,flat=1,spines=true){
    const n=ribs*2,dx=cos(a),dz=sin(a),start=p.length/3;
    const thorns=[];
    for(let j=0;j<sections.length;j++){
      const [at,h,w]=sections[j];
      const prev=sections[j-1]||sections[j],next=sections[j+1]||sections[j];
      const slope=Math.atan2(next[0]-prev[0],next[1]-prev[1]);
      const light=.37+.8*Math.min(1,(h+y)*1.23)+.29*j/sections.length;
      for(let i=0;i<n;i++){
        const b=i*tau/n, r=w*(i%2?.87:1);
        const l=cos(b)*r,side=sin(b)*r*flat,along=at+l*cos(slope);
        const px=x+dx*along-dz*side,pz=z+dz*along+dx*side,py=y+h-l*sin(slope);
        point(px,py,pz,color,light*(i%2?.54:1.24)*(.94+.15*sin(i*3.8+j*.75)));
        if(j){
          const k=start+j*n+i,m=start+j*n+(i+1)%n;
          index.push(k,m,m-n,k,m-n,k-n);
        }
        if(spines&&!(i%2)&&w>.059&&py>.08){
          const angle=a+b;
          thorns.push([px,py,pz,angle,Math.min(.031,w*.18)*(.89+.23*sin(j*2.39+i*1.43))]);
        }
      }
    }
    // Close the crown without doubling vertices at a zero-radius pole.
    const end=start+(sections.length-1)*n;
    for(let i=1;i<n-1;i++)index.push(end,end+i+1,end+i);
    for(const [px,py,pz,angle,r] of thorns){
      const dx=cos(angle)*r,dz=sin(angle)*r,j=p.length/3;
      point(px-dz*.35,py,pz+dx*.35,0xc49758);
      point(px+dz*.35,py,pz-dx*.35,0xc49758);
      point(px+dx,py+.8*r,pz+dz,0xffefb9);
      point(px+dx,py-.5*r,pz+dz,0xf1cf99);
      index.push(j,j+1,j+2,j+1,j,j+3);
    }
  }
  function crown(x,y,z,r,agave=false){
    if(!agave)stem(x,y,z,0,[[0,-.16,r*.106],[0,0,r*.155],
      [0,r*.22,r*.063],[0,r*.3,r*.011]],0x71763a,6,1,false);
    for(let i=0;i<66;i++){
      const a=i*2.39996,level=i/66,old=!agave&&i<15;
      const pitch=agave?level*1.35:level*2.59-1.13;
      const span=r*(.78+.18*sin(a*3.87)+.08*cos(a*1.8));
      const shade=old?0x977245:agave?0x7f995c:i%2?0x81934d:0x5e783d;
      blade(x,y+level*r*.25,z,a,Math.max(.025,span*cos(pitch)),span*sin(pitch),
        r*(agave?.086:.039),span*(old?.06:.148),shade,.69+.45*level);
    }
  }
  function trunk(top){
    const sections=[[0,-.08,.17]];
    const n=Math.ceil(top/.087);
    for(let j=1;j<=n;j++){
      const t=j/n, h=t*top, x=.056*sin(6.45*t)+.028*t;
      const r=.111+.017*cos(t*5.9)+.013*cos(t*12.8);
      sections.push([x,h-.023,r+.011],[x,h,r]);
      // Raised overlapping scales are the bases of old fallen leaves.
      // A slow spiral keeps their broken outlines out of horizontal rows.
      for(let k=0;k<5;k++){
        const a=k*tau/5+.81*j,dx=cos(a),dz=sin(a),i=p.length/3;
        const w=.066+.012*sin(1.7*a);
        const color=[0x735037,0x8c6040,0x966942,0x855532][(k+3*j)%4];
        point(x+r*.69*dx,h-.13,r*.69*dz,color,.58);
        point(x+r*.93*dx-w*dz,h-.03,r*.93*dz+w*dx,color,.82);
        point(x+r*.93*dx+w*dz,h-.03,r*.93*dz-w*dx,color,.72);
        point(x+(r+.025)*dx,h-.011,(r+.025)*dz,color,1.25);
        point(x+r*.93*dx,h+.06,r*.93*dz,color,1.39);
        index.push(i,i+1,i+3,i,i+3,i+2,i+1,i+4,i+3,i+3,i+4,i+2);
      }
    }
    stem(0,0,0,0,sections,0x684631,6,1,false);
  }
  function barrel(x,z,h,r,blooms){
    const sections=[];
    for(let j=0;j<=9;j++){
      const b=(j/9-.5)*PI;
      sections.push([.03*j/9,h*(.4+.6*sin(b)),r*(.04+.96*cos(b))]);
    }
    stem(x,0,z,x,sections,0x69833b,13);
    for(let i=0;i<blooms;i++){
      const a=i*2.4,d=r*(.32+.24*sin(i*1.78));
      flower(x+d*cos(a),h*(1-.29*(d/r)**2),z+d*sin(a),.067,0xffcf23);
    }
  }
  if(shape===817){
    if(f===1){
      // A mass of flattened, jointed prickly pear pads.
      for(let j=0;j<7;j++){
        const a=j*2.4,r=.22+.039*sin(j),h=.36+.096*cos(j*1.4);
        const x=cos(a)*r,z=sin(a)*r;
        stem(x,-.052,z,a,[[0,0,.056],[.034,.12,.139],[.135,h,.151],[.16,h+.12,.093],[.18,h+.14,.01]],
          0x748943,7,.44);
        for(const side of [-1,1]){
          const b=a+side*1.03,px=x+.12*cos(a),pz=z+.12*sin(a);
          const top=.4+.072*sin(j+side);
          stem(px,h,pz,b,[[0,0,.043],[.04,.11,.098],[.122,top*.64,.131],
            [.147,top-.048,.095],[.16,top,.012]],0x859c4e,6,.42);
          if((j+side)%3)flower(px+.16*cos(b),h+top,pz+.16*sin(b),.058,0xffbe29);
        }
      }
    }else{
      barrel(0,0,f===4?.86:f===0?.77:.91,f===2?.42:f===4?.46:.54,f===2||f===3?6:0);
      if(f===2)for(let i=0;i<5;i++){
        const a=i*2.4;
        barrel(.55*cos(a),.55*sin(a),.52+.17*sin(a),.25+.05*cos(a),i%3);
      }
    }
  }else if(f===4||f===5){
    const fork=f===5,top=fork?2.07:2.51;
    trunk(top);
    crown(.061,top,0,fork?.91:1.05);
    if(fork)for(const a of [.7,4.06]){
      const h=a>1?2.49:1.7;
      stem(0,0,0,a,[[0,.85,.115],[.32,1.21,.102],[.56,1.34,.098],
        [.68,h-.21,.092],[.7,h,.122]],0x885b34,6,1,false);
      crown(.7*cos(a),h,.7*sin(a),.77);
    }
  }else if(f===0){
    crown(0,.083,0,.99,true);
    stem(0,0,0,0,[[0,0,.086],[.046,1.1,.069],[.145,2.31,.05],[.175,3.04,.023]],0x8e9b44,5,1,false);
    for(let j=0;j<36;j++){
      const t=j/36,a=j*2.4,r=.04+.18*sin(PI*t);
      blade(.14,2.16+.86*t,0,a,r,.16,.048,.059,0xffefb0,1.32);
    }
  }else{
    const bloom=f===1,h=f===2?3.48:f===3?2.8:3.13;
    const trunk=[[0,-.08,.16]];
    for(let j=0;j<15;j++)trunk.push([.045*sin(j*.29),.18+j*(h-.41)/14,.18+.029*sin(j*.2)]);
    trunk.push([-.04,h-.1,.164],[-.04,h-.03,.099],[-.04,h,.017]);
    stem(0,0,0,0,trunk,0x608451,14);
    if(bloom)flower(-.04,h,0,.11,0xee2734);
    for(let j=0;j<(f===3?4:3);j++){
      const a=j*2.39+.41,base=.66+.37*j+.18*sin(f+j),r=.48+.19*cos(f+2*j);
      const top=base+.87+.34*(1+sin(j+f*2.7));
      const arm=[[.06,base,.123],[r*.65,base+.07,.133],[r*.91,base+.2,.119]];
      for(let i=0;i<7;i++)arm.push([r+.033*i/7,base+.32+i*(top-base-.44)/6,.132-.003*i]);
      arm.push([r+.033,top-.046,.088],[r+.033,top,.019]);
      stem(0,0,0,a,arm,0x75934d,9);
      if(bloom||f===3&&j===1)flower((r+.033)*cos(a),top,(r+.033)*sin(a),.095,bloom?0xd52333:0xffef97);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
