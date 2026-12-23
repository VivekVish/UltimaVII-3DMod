// All dimensions are garment bind-pose coordinates. Keep the decoration
// in the same batch as its parent so taking off armour is one operation.
import * as T from 'three';

const {sin,cos,PI,abs,sign}=Math;
const bootblack=0x291910,cordovan=0x582817,chestnut=0x8d4629,saddle=0xab6840,
  oxblood=0x631e1d,linen=0xb88a56,brass=0xd4a65e,bronze=0x926b44;

// A pair of turned leather facings carries the tension of the lacing.
// The dull red undershirt shows where the two edges pull apart.
export function leatherPanels({strip,cord,add,stud},point,high,neck){
  const bottom=high-.022,span=neck-high-.086;
  const open=t=>.058+.015*cos(t*4.3);
  const edge=(t,k,v,d)=>point(k*(open(t)+v*.136),bottom+t*span,d-.012*(1-t)**25);
  strip(oxblood,11,6,.67,(u,v)=>[
    ...point((v-.5)*.155,bottom+span*u,.006),.53+.4*sin(PI*v)*(.8+.2*sin(u*36))
  ],false);
  for(const k of [-1,1]){
    strip(chestnut,14,4,.79,(t,v)=>[
      ...edge(t,k,v,.011+.006*sin(v*PI)),.53+.53*sin(v*PI)
    ]);
    // Two stiffening channels curve toward the armpit. Burnish the
    // edge and sink the join between the breast and waist sections.
    strip(cordovan,12,4,.98,(u,v)=>{
      const a=k*(.36+.21*u*u+.086*v);
      return [...point(a,bottom+u*(neck-bottom-.048),.003+.005*sin(v*PI)),.94+.18*cos(u*6)];
    });
    for(let j=0;j<4;j++){
      const t=.117+j*.216;
      stud(bronze,...point(k*(.407+.21*t*t),bottom+t*(neck-bottom-.048),.01),.0056);
    }
  }
  // The yoke overlaps the tops of the facings. Its point is low at
  // centre front and the outer edges run up to meet the shoulder straps.
  const seam=a=>bottom+span*.954+.038*abs(sin(a*1.39));
  strip(cordovan,32,6,1.87,(u,v)=>{
    const a=(u-.5)*2.14;
    const h=seam(a)+v*(neck-.014-seam(a));
    return [...point(a,h,.014+.008*cos(v*PI/2)-.017*v**6),.58+.55*sin(v*PI)+.08*cos(a*9)];
  });
  strip(saddle,34,3,1.97,(u,v)=>{
    const a=(u-.5)*2.14;
    return [...point(a,seam(a)-.004+.012*v,.015+.006*sin(v*PI)),.48+.86*v];
  },false);
  const pitch=.179;
  for(const k of [-1,1]){
    for(let i=0;i<5;i++){
      const t=.108+pitch*i;
      const [x,y,z]=edge(t,k,.48,.020);
      add(brass,new T.TorusGeometry(.0076,.0021,4,9).rotateY(.118*k).translate(x,y,z));
      add(bootblack,new T.CircleGeometry(.007,9).translate(x,y,z+.0005));
      if(i===4)continue;
      // Each crossing goes over one cord and under the next. Endpoints
      // enter the punched holes rather than resting on the brass rim.
      cord(linen,.0037,[[x,y,z],edge(t+.009,k,.32,.023),
        point(.004,t*span+bottom+pitch*span*.5,k<0?.019:.027),
        edge(t+pitch-.01,-k,.32,.023),edge(t+pitch,-k,.48,.018)]);
    }
  }
}

// A flapped tinder purse secured by two belt keepers. The gusset rests
// outside the shirt rather than hanging from a separate animated prop.
export function beltPurse({rings,strip,stud,cord},cut){
  const [y,w,f]=cut.chest;
  const x=.676*w,z=f-.018;
  const body=(c,rows)=>rings(c,x,z,rows.map(([h,r,d,l,dz])=>
    [y+h,r,d,l,-.009*h,dz]),.49,16,true);
  for(const k of [-1,1]){
    const u=x+.042*k;
    strip(cordovan,5,4,.34,(t,v)=>[
      u+.032*(v-.5),y-.063+.091*t,z-.025-.019*k+.026*sin(t*PI),.74+.45*sin(PI*t)
    ]);
  }
  body(0x6b361e,[[-.134,.045,.023,.47,-.003],[-.124,.077,.042,.69,0],
    [-.093,.081,.049,1.11,0],[-.076,.08,.047,.96,-.001],
    [-.047,.076,.044,.38,-.003],[-.023,.065,.026,.76,-.017],
    [-.019,.019,.008,.65,-.017]]);
  body(chestnut,[[-.085,.065,.023,.21,.027],[-.078,.079,.028,.94,.029],
    [-.07,.083,.029,1.06,.03],[-.039,.082,.028,.92,.025],
    [-.026,.078,.024,1.16,.016],[-.017,.068,.016,.91,-.001],
    [-.016,.054,.006,.84,-.007]]);
  strip(0x5a2814,12,4,.505,(t,v)=>[
    x+(t-.5)*.132,y-.077+.014*v,z+.061-.004*(2*t-1)**4,.97+.14*v
  ]);
  strip(cordovan,9,4,.32,(t,v)=>[
    x+(v-.5)*.036,y-.112+.087*t,z+.046+.022*sin(PI*t)-.009*t,.69+.29*t
  ]);
  stud(brass,x,y-.1,z+.055,.007);
  cord(bronze,.0038,[[-.021,-.074],[.021,-.074],[.018,-.058],[-.018,-.058]]
    .map(([u,h])=>[x+u,y+h,z+.065]),true);
}

// A leather belt follows the waist section, which is not a circle. Its
// tongue passes behind the pin and returns under a keeper to the left.
export function waistBelt({strip,cord,panel,stud},cut,power){
  const [y,w,f,b]=cut.chest;
  const curve=t=>sign(t)*abs(t)**power;
  const face=(a,h,d)=>[(w+d)*curve(sin(a)),y+h,(f+b+2*d)*.5*curve(cos(a))+(f-b)*.5];
  strip(0x65341e,52,4,5.6,(u,v)=>[
    ...face((u-.5)*PI*2,(v-.5)*.068,.007+.004*sin(PI*v)),.89+.13*sin(u*41)+.15*v
  ]);
  strip(chestnut,15,4,1.08,(u,v)=>{
    const a=.24-u*.84,tip=1-.37*Math.max(0,(u-.82)/.18);
    return [...face(a,(v-.5)*.053*tip,.014+.004*sin(PI*v)),.87+.16*v];
  });
  const z=f+.024;
  const corners=[[-.047,-.034],[.034,-.034],[.05,-.026],[.05,.026],
    [.034,.034],[-.047,.034],[-.05,.028],[-.05,-.028]];
  cord(brass,.0067,corners.map(([x,h])=>[x,y+h,z]),true);
  for(const x of [-.048,.048])panel(bronze,x,y,z+.001,.006,.02,.006);
  panel(brass,-.018,y,z+.005,.034,.004,.005);
  stud(brass,-.048,y,z+.005,.008);
  for(const a of [-.146,-.245,-.345]){
    stud(bronze,...face(a,0,.018),.006);
    stud(bootblack,...face(a,0,.022),.005);
  }
  for(const a of [-.455,.216]){
    strip(cordovan,5,4,.25,(u,v)=>[
      ...face(a+(v-.5)*.096,(u-.5)*.079,.013+.014*sin(u*PI)),.8+.34*sin(u*PI)
    ]);
  }
  for(const side of [-1,1])for(const h of [-.016,.016]){
    stud(brass,...face(side<0?-.68:.35,h,.012),.006);
  }
}

// A turned lip covers the join with the cowl. Leave a crescent under
// the brooch and run the two ends beneath the pack straps.
export function throat({strip},point,base,trim){
  const lip=(u,t)=>{
    const a=1.82*(u-.5);
    const h=.462+.057*abs(sin(a*1.42))**1.7;
    return point(a,h-.032+.032*t,.023-.012*abs(a)-.005*(1-t));
  };
  strip(base,28,4,1.84,(u,v)=>[...lip(u,v),.62+.48*sin(v*PI)]);
  strip(trim,28,3,1.8,(u,v)=>{
    const [x,y,z]=lip(u,.82+v*.27);
    return [x,y,z+.004*sin(v*PI),.48+.75*sin(PI*v)];
  },false);
}

// Belts over the chest hinge on a bronze frame under each clavicle.
// Fit the flanks to the same moving section as the armour and tuck the
// bottom behind the waist belt, even on shorter companion outfits.
export function packStrap({strip,cord,stud},point,k,neck,y,packOffset,bare){
  const top=neck-.04,span=top-y;
  const at=(t,v,d)=>{
    if(bare){
      // Without the plate the padded shirt recedes at the shoulder.
      // Wrap the end around the ribs and bury it under the sleeve.
      const x=.15+.058*t+.026*t**4+.054*(v-.5);
      const z=.082+.17*t-.15*t*t-.047*t**7-.018*(v-.5);
      return [k*x,top-span*t,z+d];
    }
    const a=.675+.234*t+.175*t*t+.246*(v-.5);
    return point(a*k,top-span*t,d);
  };
  strip(bootblack,17,2,1.1,(t,v)=>at(t,v*1.17-.085,.009-.01*t**8));
  strip(0x753b21,17,6,1.16,(t,v)=>[
    ...at(t,v,.014+.009*sin(PI*v)-.023*t**8+.01*(1-t)**14),.81+.19*cos(t*8)+.17*sin(v*PI)
  ]);
  // The over-shoulder section joins the chest webbing along its whole
  // width. Turn the hide over the shoulder into the back of the pack.
  const over=Array.from({length:7},(_,j)=>{
    const v=j/6,s=v-.5;
    const start=at(0,v,.024+.009*sin(PI*v));
    return new T.CatmullRomCurve3([start,
      [start[0]+.005*k,neck-.009,start[2]-.018],
      [k*((bare?.163:.206)+s*.05),neck+(bare?-.033:.018),.078-.028*s],
      [k*((bare?.161:.193)+s*.05),neck+(bare?-.016:.031),-.036],
      [k*(.161+s*.044),neck+(bare?-.014:.009),-.158],
      [k*(.133+s*.044),.452,-.299+packOffset],
      [k*(.101+s*.046),.283,-.313+packOffset]
    ].map(p=>new T.Vector3(...p)));
  });
  strip(0x753b21,20,6,1.86,(t,v)=>[
    ...over[Math.round(v*6)].getPoint(t).toArray(),.74+.34*sin(PI*v)
  ]);
  const frame=[[.26,-.06],[.26,1.06],[.28,1.11],[.384,1.11],[.406,1.06],
    [.406,-.06],[.384,-.11],[.28,-.11]];
  cord(brass,.0049,frame.map(([t,v])=>at(t,v,.03)),true);
  cord(bronze,.0049,[at(.344,.5,.027),at(.31,.5,.036),at(.258,.5,.033)]);
  for(const t of [.127,.213,.522,.76])stud(brass,...at(t,.5,.021),.0066);
  strip(bootblack,4,3,.18,(u,v)=>at(.43+v*.051,1.1*u-.05,.021+.007*sin(PI*u)),false);
}
