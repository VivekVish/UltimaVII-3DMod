// Held implements use the gauntlet's origin and the same vertex paint as
// the existing arms. portable-gear lays these meshes flat for inspection.
const {PI,sin,cos}=Math;
const sides=[-1,1],Y=[0,1,0],Z=[0,0,1];

export function equipmentArt({paint,walnut,oak,suede,leather,seam,flax,bronze,brass,gilt,velvet,enamel,steel,edge,iron,ruby,aqua,ember}){
  const jade=paint(0x1b765c,.29,.27),ivory=paint(0xf1dfb3),onyx=paint(0x202533,.31,.38);
  const gold=paint(0xe8ac43,.34,.47),blue=paint(0x496983,.29,.42);

  // Each section carries its own left and right edge, so the fuller and
  // polished bevel can follow a wave, an asymmetric cutting edge or a leaf.
  function blade({vertex,index},rows,metal=steel,trim=edge,groove=metal){
    const cap=([y,l,r])=>[y,l,r,0];
    const closed=[cap(rows[0]),...rows,cap(rows.at(-1))];
    for(const face of sides){
      let prev;
      for(const [y,left,right,d] of closed){
        const corner=(u,v,tint,k)=>vertex(left+(right-left)*u,y,face*d*v,tint,k);
        const row=[corner(0,0,trim,1.32),corner(.16,.69,trim),corner(.17,.71,metal,.72),
          corner(.33,1,metal),corner(.35,.86,groove),corner(.65,.86,groove),
          corner(.67,1,metal,1.12),corner(.83,.71,metal),corner(.84,.69,trim),corner(1,0,trim,1.25)];
        if(prev)for(let j=0;j<row.length-1;j++){
          const a=prev[j],b=prev[j+1],c=row[j],d=row[j+1];
          if(face>0)index.push(a,b,c,c,b,d);
          else index.push(a,c,b,c,d,b);
        }
        prev=row;
      }
    }
  }

  function binding({axisY},y,r,tone=brass,h=.006){
    axisY(tone,[[y-h,r*.9],[y-h*.54,r],[y+h*.54,r],[y+h,r*.9]]);
  }

  // A long forged wave with a recessed blue channel and a fine gold nerve.
  // Both snakes curve around the grip, one towards the point, one away.
  function serpentine(b){
    const {sweep,axisY,oval}=b;
    const rows=[],inlay=[];
    for(let i=0;i<=76;i++){
      const t=i/76,y=.083+.66*t;
      const x=.031*sin(5.8*PI*t)*sin(PI*t)**.6;
      const taper=Math.min(1,(1-t)*7.4);
      const w=(.041-.014*t)*taper+.0001,d=.009*taper+.0001;
      rows.push([y,x-w,x+w,d]);
      if(t>.065&&t<.865)inlay.push([x+.004*sin(t*PI*11),y,d*.866,.00068,.0023*(1-.56*t)]);
    }
    blade(b,rows,steel,edge,blue);
    axisY(jade,[[-.118,.017],[-.095,.019],[-.03,.016],[.024,.017],[.07,.022]]);
    for(let j=0;j<2;j++){
      const wire=[];
      for(let i=0;i<=82;i++){
        const t=i/82,a=t*PI*10+j*PI,r=.016+.017*(t-.43)**2;
        wire.push([r*cos(a),-.105+.17*t,r*sin(a),.0018]);
      }
      sweep(j?gold:bronze,wire,5,Y);
    }
    for(const y of [-.106,-.096,.056,.065])binding(b,y,.022,gold,.004);
    axisY(bronze,[[-.165,.004],[-.151,.026],[-.13,.032],[-.116,.029],[-.099,.016]]);
    binding(b,-.132,.034,gold);
    for(const s of sides){
      sweep(gilt,inlay.map(([x,y,z,h,w])=>[x,y,s*z,h,w]),6,Z);
      const curl=(x,y,r)=>[s*x,.086+s*y,0,r*.87,r];
      sweep(gold,[curl(.005,0,.023),curl(.047,-.008,.018),curl(.084,.002,.013),
        curl(.11,.034,.01),curl(.131,.05,.013),curl(.151,.048,.012),curl(.168,.039,.003)],14,Z);
      for(const f of sides){
        oval(onyx,s*.142,.086+s*.052,f*.010,.006,.005,.002,7);
        oval(ruby,s*.143,.086+s*.052,f*.011,.004,.003,.002,7);
        sweep(jade,[[s*.024,.086-s*.003,f*.017,.004],[s*.051,.086-s*.007,f*.015,.004],
          [s*.082,.086,f*.011,.003],[s*.112,.086+s*.034,f*.008,.001]],7,Z);
      }
      oval(bronze,0,.086,s*.012,.042,.043,.012);
      oval(gilt,0,.086,s*.018,.038,.039,.011);
      oval(enamel,0,.086,s*.023,.03,.033,.009);
      oval(jade,0,.086,s*.03,.018,.026,.009,7);
      oval(gilt,0,.086,s*.038,.0025,.016,.003,6);
      oval(jade,0,-.132,s*.029,.016,.019,.008,8);
    }
  }

  function pole(b,s){
    const {axisY,sweep,oval}=b;
    const magic=s===548||s===562,scythe=s===562||s===618;
    const top=s===592?.66:s===624?.44:s===589||s===625?.45:.565;
    const butt=s===624?-.157:s===625?-.272:-.351;
    axisY(magic?onyx:oak,[[butt,.02],[butt+.044,.018],[-.096,.015],[.16,.016],[top,.019]]);
    axisY(leather,[[-.087,.018],[.072,.018]]);
    for(const y of [butt+.015,-.087,.072,top-.102,top-.078])binding(b,y,.021,magic?gold:bronze);
    axisY(magic?bronze:iron,[[top-.076,.022],[top-.036,.026],[top,.028],[top+.019,.021]]);
    const pin=(tone,x,y,z,r)=>{for(const f of sides)oval(tone,x,y,f*z,r,r,.005,8);};
    pin(magic?ruby:brass,0,top-.016,.025,magic?.017:.006);
    if(s===592||s===603){
      // Spear and halberd have a leaf-shaped head, a separate socket and a point.
      blade(b,[[top,-.019,.019,.01],[top+.056,-.044,.044,.012],
        [top+.102,-.036,.036,.01],[top+.215,-.001,.001,.0008]],steel,edge,iron);
      for(const f of sides)sweep(brass,[[0,top,f*.009,.004],[0,top+.055,f*.011,.003],
        [0,top+.161,f*.005,.0005]],7);
      if(s===603){
        blade(b,[[top-.216,-.16,-.158,.001],[top-.156,-.193,-.105,.007],
          [top-.082,-.206,.002,.013],[top-.032,-.196,.005,.012],
          [top+.053,-.163,-.095,.006],[top+.078,-.148,-.147,.001]],iron,steel);
        sweep(steel,[[0,top-.057,0,.02],[.078,top-.046,0,.016],[.147,top+.012,0,.001]],8,Z);
      }
    }else if(scythe){
      // Offset the cutting edge along the inside of the arc and trace
      // the back in brass. Both strips taper into the same fine point.
      const spine=[],cut=[],back=[];
      for(let i=0;i<=28;i++){
        const t=i/28,x=-.51*t,y=top-.02+.084*t-.32*t*t;
        const w=.042*(1-t*t)+.0007;
        spine.push([x,y,0,.011*(1-t)+.001,w]);
        cut.push([x,y-w,0,.004*(1-t)+.0006,w*.22]);
        back.push([x,y+w*.84,0,.004*(1-t)+.0005,w*.16]);
      }
      sweep(magic?onyx:iron,spine,10,Z);
      sweep(magic?aqua:edge,cut,7,Z);
      sweep(magic?gold:steel,back,7,Z);
      sweep(walnut,[[0,.153,0,.013],[.122,.168,0,.018],[.137,.186,0,.019]],10,Z);
      if(magic){
        oval(ivory,0,top+.019,0,.046,.048,.036);
        oval(ivory,0,top-.015,0,.031,.027,.034);
        for(const k of sides)pin(onyx,k*.017,top+.016,.034,.011);
        for(let j=-2;j<=2;j++)pin(iron,j*.008,top-.025,.033,.0027);
      }
    }else if(s===589||s===620){
      const fork=s===589,n=fork?1:4,span=fork?.103:.201;
      sweep(iron,[[-span,top,0,.012],[0,top-.014,0,.02],[span,top,0,.012]],10,Z);
      for(let i=-n;i<=n;i++){
        const x=span*i/n,h=top+(fork?.265:.115);
        sweep(steel,[[x,top-.014,0,.011],[x,top+.046,-.008,.01],
          [x*1.055,h-.044,.009,.008],[x*1.052,h,.028,.0015]],8);
      }
    }else if(s===625){
      blade(b,[[top-.012,-.093,.093,.009],[top+.016,-.102,.102,.013],
        [top+.197,-.087,.087,.016],[top+.233,-.061,.061,.013],[top+.259,-.001,.001,.002]],iron,steel);
      for(const k of sides)sweep(iron,[[0,butt+.004,0,.012],[k*.052,butt-.046,0,.01],
        [k*.055,butt-.093,0,.012]],9,Z);
      sweep(walnut,[[-.067,butt-.091,0,.015],[.067,butt-.091,0,.015]],10,Z);
    }else if(s===624){
      for(const k of sides)sweep(steel,[[0,top,0,.026],[k*.108,top-.016,0,.019],
        [k*.185,top-.05,0,.011],[k*.235,top-.102,0,.002]],10,Z);
    }else{
      // Broad hoe blade, bent shank, turned-over edge and rivets.
      sweep(iron,[[0,top,0,.022],[-.072,top+.026,0,.02],[-.142,top-.011,0,.014]],10,Z);
      blade(b,[[top-.145,-.242,-.074,.003],[top-.127,-.243,-.074,.011],
        [top-.019,-.179,-.098,.013],[top+.012,-.159,-.117,.006]],magic?ruby:iron,magic?gilt:steel);
      for(const k of sides)pin(brass,-.144+k*.022,top-.035,.012,.005);
      if(magic)for(let i=0;i<3;i++)binding(b,.203+i*.114,.019,gold,.017);
    }
  }

  function knives(b,s){
    const {sweep,axisY,oval}=b;
    if(s===698||s===994){
      for(const k of sides){
        const row=(x,y,w)=>[k*x,y,k*.006,w,.006];
        if(s===698){
          const loop=[];
          for(let i=0;i<=24;i++)loop.push(row(.034+.028*sin(PI*i/12),.058*cos(PI*i/12),.007));
          sweep(brass,loop,9,Z);
          sweep(steel,[row(.036,.055,.008),row(0,.096,.012),row(-.022,.15,.014),row(-.052,.271,.001)],8);
        }else sweep(iron,[row(.028,-.103,.009),row(.021,.025,.007),row(0,.154,.011),
          row(-.041,.224,.009),row(-.043,.277,.014),row(-.016,.31,.011)],9);
      }
      oval(brass,0,s===698?.097:.154,0,.013,.013,.017,10);
      return;
    }
    const cleaver=s===614;
    axisY(walnut,[[-.096,.014],[-.09,.019],[-.067,.015],[.057,.015],[.071,.019]]);
    for(const y of [-.064,.002,.047])oval(brass,0,y,0,.005,.005,.017,7);
    binding(b,.069,.021,bronze);
    blade(b,cleaver?[[.069,-.017,.019,.008],[.084,-.089,.019,.008],[.253,-.095,.019,.008],
      [.277,-.091,.012,.007],[.281,-.082,.003,.001]]:
      [[.069,-.015,.016,.006],[.082,-.026,.015,.006],[.188,-.024,.014,.006],
        [.238,-.011,.014,.004],[.279,.013,.014,.0003]]);
    if(cleaver)for(const f of sides)oval(onyx,-.005,.252,f*.007,.008,.008,.002,9);
  }

  function whip(b,s){
    const {axisY,sweep,oval}=b;
    const magic=s===549,core=[],thread=[];
    axisY(magic?enamel:walnut,[[-.116,.012],[-.105,.021],[-.03,.016],[.102,.018],[.14,.012]]);
    for(let j=0;j<10;j++)binding({axisY},-.085+.022*j,.019,j%3?suede:brass);
    for(let i=0;i<=84;i++){
      const t=i/84,a=PI*(1.04-2.24*t),r=.214-.124*t;
      const x=-r*cos(a)-.212,y=r*sin(a)+.16,w=.013-.01*t;
      core.push([x,y,0,w]);
      thread.push([x-w*cos(a)*sin(36*PI*t),y+w*sin(a)*sin(36*PI*t),w*cos(36*PI*t),w*.33]);
    }
    // The finisher uncoils this same mesh, including its braid and tip.
    const cord=sweep(magic?blue:leather,core,10,Z);
    const braid=sweep(magic?aqua:oak,thread,6,Z);
    const [x,y]=core.at(-1);
    const tip=oval(magic?aqua:brass,x,y,0,.008,.012,.007,8);
    b.whip={cord,braid,tip,sections:core.length};
  }

  function returning({sweep,oval},s){
    if(s===565){
      // Starburst, with twisted radial blades and a brass hub.
      for(let j=0;j<8;j++){
        const a=j*PI/4,x=cos(a),y=sin(a);
        const row=(r,o,w)=>[r*x-y*o,.065+r*y+x*o,0,.006,w];
        sweep(j%2?iron:steel,[row(.013,0,.019),row(.047,0,.025),row(.081,.013,.014),row(.114,.043,.001)],6,Z);
      }
      oval(gold,0,.065,0,.036,.036,.014,18);
      oval(ruby,0,.065,0,.02,.02,.018,9);
      return;
    }
    const magic=s===550;
    const arm=[[0,-.063,.007,.013],[0,-.05,.012,.025],[0,.028,.013,.028],[-.02,.115,.012,.034],
      [-.047,.148,.013,.04],[-.099,.163,.011,.032],[-.237,.149,.01,.028],[-.28,.149,.009,.025],[-.297,.142,.003,.008]];
    sweep(magic?blue:oak,arm.map(([x,y,d,w])=>[x,y,0,d,w]),14,Z);
    for(const k of sides)
      sweep(magic?aqua:flax,arm.map(([x,y,d,w])=>[x,y,k*d,.0025,w*.146]),8,Z);
    for(let i=0;i<3;i++){
      const x=-.206-.021*i;
      sweep(magic?gilt:walnut,[[x,.151,0,.011,.029],[x-.009,.15,0,.011,.029]],12,Z);
    }
    oval(brass,-.048,.145,0,.02,.02,.015);
    oval(magic?aqua:suede,-.048,.145,0,.013,.013,.018);
  }

  function ranged(b,s){
    const {axisY,sweep,oval}=b;
    if(s===474){
      for(const k of sides)sweep(k<0?suede:flax,[[k*.007,-.035,0,.005],
        [k*.031,.114,-.011,.005],[k*.028,.223,0,.005],[k*.019,.309,.034,.005]],7);
      oval(leather,0,.317,.034,.05,.063,.032);
      oval(oak,0,.318,.034,.051,.018,.034);
      return;
    }
    if(s===563){
      axisY(oak,[[-.154,.018],[-.126,.013],[.53,.012],[.56,.017]],16);
      for(const y of [-.141,-.109,.058,.076,.244,.446,.539])binding(b,y,.016,bronze);
      for(let i=0;i<4;i++)binding(b,.091+i*.012,.015,i%2?velvet:gilt);
      axisY(onyx,[[.56,.012],[.561,.012]]);
      // Three feathered darts strapped to the outside of the reed.
      for(let i=-1;i<=1;i++){
        const x=.019*cos(i),z=.019*sin(i);
        sweep(flax,[[x,.153,z,.002],[x,.295,z,.002]]);
        sweep(velvet,[[x,.145,z,.007],[x,.192,z,.002]],7);
        sweep(iron,[[x,.292,z,.004],[x,.313,z,.0004]],7);
      }
      binding(b,.211,.024,suede,.015);
      return;
    }
    // The walnut stock is offset from the long blued barrel. The hammer,
    // thumb plate and ramrod sit on opposite sides of the fore-end.
    sweep(walnut,[[.057,-.266,0,.052,.024],[.048,-.205,0,.052,.027],
      [0,-.036,0,.019,.017],[0,.02,0,.017,.017],[.001,.085,0,.035,.026],
      [.006,.168,0,.028,.022],[0,.444,0,.015,.014]],12);
    sweep(bronze,[[.056,-.274,0,.053,.026],[.056,-.259,0,.054,.026]]);
    const barrel=(tone,a,h,r,x=-.023)=>sweep(tone,[[x,a,0,r],[x,a+h,0,r]],12);
    barrel(iron,.064,.548,.017);
    barrel(onyx,.612,.001,.013);
    barrel(steel,.198,.269,.004,.017);
    for(const y of [.072,.172,.32,.421,.585])barrel(brass,y,.016,.019);
    for(const y of [.188,.395])sweep(bronze,[[-.008,y,0,.032,.021],[-.008,y+.016,0,.032,.021]]);
    sweep(brass,[[.014,.018,0,.005],[.052,.026,0,.005],[.06,.063,0,.005],[.03,.096,0,.005]],8,Z);
    sweep(iron,[[.023,.076,0,.005],[.05,.051,0,.003]],7,Z);
    oval(bronze,0,.099,.025,.025,.058,.007);
    sweep(steel,[[0,.09,.033,.008],[-.055,.063,.033,.008],[-.063,.091,.033,.011]],7,Z);
    oval(brass,0,.088,.033,.009,.009,.005);
  }

  function supplies({sweep,oval,axisY},s){
    if(s===703){
      // Turn the mould seam with the ball so the fine lip stays continuous.
      const half=Array.from({length:10},(_,j)=>{
        const a=.056+j*.168;
        return [.084*sin(a),.084*cos(a)];
      });
      axisY(iron,[...half.map(([y,r])=>[-y,r]).reverse(),
        [-.002,.084,.084,.66],[-.001,.085,.085,.76],[.001,.085,.085,1.14],[.002,.084,.084,.72],...half],32);
      oval(steel,0,.082,0,.011,.003,.011);
    }else if(s===581){
      // Rolled paper cartridges, with a tied neck and dark lead shot.
      for(let i=-1;i<=1;i++){
        const x=i*.036;
        sweep(ivory,[[x,-.06,0,.015],[x,.02,0,.017],[x,.031,0,.008],[x,.045,0,.013]],10);
        sweep(bronze,[[x,.024,0,.014],[x,.033,0,.013]],9);
        oval(iron,x,-.058,0,.014,.014,.014);
      }
      sweep(leather,[[0,-.019,0,.056,.023],[0,-.005,0,.056,.023]],14);
    }else if(s===947){
      sweep(onyx,[[0,-.082,0,.002],[.016,-.04,0,.012],[.014,.031,0,.021],[0,.052,0,.017]],10);
      for(const k of sides)for(let j=0;j<3;j++){
        const y=.026-.021*j;
        sweep(iron,[[.014+k*.013,y,0,.007],[.014+k*.031,y+.021,0,.0006]],6,Z);
      }
      oval(bronze,0,.061,0,.028,.021,.026);
      oval(gold,0,.076,0,.017,.015,.018);
    }else{
      const oil=s===782;
      if(oil){
        axisY(velvet,[[-.136,.038],[-.127,.051],[-.058,.062],[-.032,.046],[-.017,.019],[.049,.018]]);
        binding({axisY},.041,.021,brass);
        binding({axisY},-.083,.061,suede,.017);
        axisY(flax,[[.048,.015],[.085,.007]]);
      }else{
        axisY(oak,[[-.177,.019],[.177,.017],[.268,.028]]);
        axisY(seam,[[.191,.028],[.266,.05],[.311,.049]]);
        for(let i=0;i<7;i++)binding({axisY},.204+i*.015,.034+Math.min(i,4)*.005,i%2?suede:bronze,.008);
      }
      if(s!==595){
        const y=oil?.074:.306;
        sweep(ember,[[0,y,0,.028],[-.012,y+.041,0,.043],[.01,y+.111,0,.021],[-.015,y+.17,0,.001]]);
        oval(gilt,0,y+.03,0,.024,.046,.044);
      }
    }
  }

  function shield({sweep,oval,vertex,index},s){
    const kite=s===609;
    const rows=kite?[[-.347,.004],[-.26,.081],[-.136,.149],[0,.193],
      [.105,.207],[.226,.212],[.269,.194],[.286,.162]]:
      [[-.266,.006],[-.195,.103],[-.105,.164],[0,.194],[.143,.208],[.219,.209]];
    const depth=x=>-.135+.067*(x/.212)**2;
    for(const k of sides){
      // A bowed, quartered field, with its own leather backing and a rolled rim.
      for(let i=1;i<rows.length;i++)for(const f of sides){
        const color=f>0?leather:kite?k*rows[i][0]>0?ivory:onyx:steel;
        const row=([y,w])=>Array.from({length:9},(_,j)=>{
          const x=k*w*j/8;
          return vertex(x,y,depth(x)+f*.009,color);
        });
        const a=row(rows[i-1]),b=row(rows[i]);
        for(let j=0;j<8;j++){
          if(k===f)index.push(a[j],a[j+1],b[j],b[j],a[j+1],b[j+1]);
          else index.push(a[j],b[j],a[j+1],b[j],b[j+1],a[j+1]);
        }
      }
      sweep(brass,rows.map(([y,w])=>[k*w,y,depth(w),.012]),10,Z);
      for(const [y,w] of rows.slice(1,-1))
        oval(gilt,k*w*.92,y,depth(w*.92)-.011,.006,.006,.005,7);
    }
    const [y,w]=rows.at(-1);
    sweep(brass,Array.from({length:17},(_,j)=>{
      const x=w*(j/8-1);
      return [x,y,depth(x),.012];
    }),10,Y);
    sweep(walnut,[[0,-.119,-.129,.018],[0,-.073,0,.018],[0,.073,0,.018],[0,.119,-.129,.018]]);
    if(kite){
      oval(bronze,0,0,-.144,.063,.063,.017,20);
      oval(steel,0,0,-.155,.047,.047,.027,18);
    }else{
      const snake=[];
      for(let i=0;i<=32;i++){
        const t=i/32,x=.062*sin(2.6*PI*t);
        snake.push([x,-.157+.284*t,depth(x)-.01,.006,.004+.014*t]);
      }
      sweep(enamel,snake,10,Z);
      oval(enamel,.055,.132,-.142,.025,.021,.008);
      oval(gilt,.043,.135,-.15,.006,.006,.003);
    }
  }

  return (b,shape)=>{
    switch(shape){
      case 637:serpentine(b);break;
      case 545:case 609:shield(b,shape);break;
      case 548:case 562:case 589:case 592:case 603:case 618:case 620:
      case 624:case 625:case 626:pole(b,shape);break;
      case 614:case 615:case 698:case 994:knives(b,shape);break;
      case 549:case 622:whip(b,shape);break;
      case 550:case 565:case 605:returning(b,shape);break;
      case 278:case 474:case 563:ranged(b,shape);break;
      case 581:case 595:case 701:case 703:case 782:case 947:supplies(b,shape);break;
      default:return false;
    }
    return true;
  };
}
