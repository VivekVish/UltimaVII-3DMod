// Native lifts are half a world unit. Match the model and reticle to
// the visible surface without changing the object's lift in the game.
export function tableSetting(o,objects) {
  const {shape,x,y,z}=o;
  if(!objects||o.actor||o.d!==1||o.h!==1)return;
  // Lord British's five-tile musket is stored one lift inside the Royal
  // Museum pedestal. Centre it on the slab and undo portableGear's -.62
  // turn so the barrel runs along the long edge.
  if(shape===278&&o.frame===0&&o.w===5&&x===925&&y===1324&&z===1){
    const stand=objects.find(p=>p.shape===898&&p.x===924&&p.y===y&&p.z===0&&p.h===2);
    if(stand)return {base:stand.h*.5,dx:stand.x-(stand.w-1)/2-x,yaw:.62-Math.PI/2,
      width:1.28,depth:.32,height:.16};
  }
  if(o.w!==1)return;
  // The plain plate's ceramic surface is .04 + .051/2 above its base.
  // Raised bread plates and the western study have their own supports.
  if(shape===377&&z>0&&objects.some(p=>p.shape===717&&p.frame===0&&p.x===x&&p.y===y&&p.z===z-1&&p.h===1)){
    const base=(z-1)*.5+.062;
    // A diner can add another portion at the very same lift. Turn the
    // longer sides along the plate and leave each portion its own target.
    const food=objects.filter(p=>p.shape===377&&p.x===x&&p.y===y&&p.z===z&&p.h===1);
    if(food.length>1){
      const index=food.filter(p=>p.frame<o.frame||p.frame===o.frame&&p.id<o.id).length;
      const width=.66/food.length,dx=(index-(food.length-1)/2)*width;
      return {base,dx,yaw:dx<0?-Math.PI/2:Math.PI/2,width,depth:.51,height:.26};
    }
    return {base,width:.53,height:.29};
  }
  if(shape===717&&o.frame===0){
    const portions=objects.filter(p=>p.shape===377&&p.x===x&&p.y===y&&p.z===z+1&&p.h===1).length;
    if(portions)return {base:z*.5,width:portions>1?.76:.51,height:.066};
  }
  // The Friendly Knave's bottles and the Bunk and Stool's open book
  // have an empty lift above their counters. Preserve genuine stacks.
  const book=shape===642&&o.frame===0&&o.quality===113&&x===284&&y===2591;
  if(z===3&&(shape===616||book)){
    const under=p=>x<=p.x&&x>p.x-p.w&&y<=p.y&&y>p.y-p.d;
    if(objects.some(p=>p.shape===847&&p.frame===(book?8:1)&&p.z===0&&p.h===2&&under(p))&&
       !objects.some(p=>p.z<=2&&p.z+p.h>2&&under(p)))
      return book?{base:1,width:.87,depth:.72,height:.15}:{base:1-.012,width:.32,height:.45};
  }
}

// Black Gate shape 377. The origin is the supporting tile or tabletop.
// Always use the frame, since different loaves and cheeses share a name.
export function provision(b,frame) {
  const f=frame&31, {ball,box,cylinder,rock,cone,shade}=b;
  const pastry=0xc57530, crust=0x9c4920, honey=0xefae56, cream=0xffe4a3;
  const brown=0x763b23, red=0x9f3823, meat=0xc97552, rind=0xffbd43;
  const stem=0x836033, green=0x568334, lime=0x9cab42, half=Math.PI/2;
  const oval=(...args)=>ball('plaster',...args);
  const round=(...args)=>cylinder('plaster',...args);
  const slice=(...args)=>box('plaster',...args);
  function wheel(color,width,height) {
    round(color,0,height/2,0,width,height,width);
    round(color,0,height+.006,0,width*.91,.016,width*.91);
  }
  function bone(x,y,z,tilt) {
    cylinder('plaster',cream,x,y,z,.035,.18,.035,tilt);
    for(const i of [-1,1])oval(cream,x-.083*Math.sin(tilt),y+.083*Math.cos(tilt),z+i*.014,.043,.041,.036);
  }
  function leaf(x,y,z,t) {
    ball('iron',green,x,y,z,.149,.024,.067,t,.11);
  }
  if(f===0||f===1) {
    const long=f===1;
    oval(crust,0,.088,0,long?.602:.454,.175,long?.193:.321);
    for(let n=0;n<(long?5:3);n++){
      const x=long?(n-2)*.106:(n-1)*.126;
      oval(pastry+0x111100,x,.11,0,long?.176:.198,long?.153:.183,long?.194:.323-Math.abs(x)*.45);
      oval(cream,x,.181-Math.abs(x)*.07,0,.032,.034,long?.107:.16,0,0,.42);
    }
  } else if(f===2||f===6) {
    for(const [x,z] of [[-.086,-.06],[.086,-.06],[0,.076]]){
      if(f===2){
        oval(pastry,x,.077,z,.178,.153,.176);
        oval(honey,x,.103,z,.164,.136,.167);
        oval(cream,x,.166,z,.012,.018,.071,.2,.19,.4);
      }else{
        oval(honey,x,.044,z,.178,.086,.166);
        oval(0x9b2426,x,.08,z,.101,.028,.093);
        for(let j=0;j<3;j++)slice(cream,x+(j-1)*.032,.098,z,.012,.01,.104,0,0,.2);
      }
    }
  } else if(f<=5) {
    wheel(f===3?brown:pastry,.412,f===5?.099:.195);
    if(f===5) {
      round(0x872631,0,.109,0,.339,.011,.339);
      for(let n=-2;n<=2;n++)for(const t of [0,half])
        slice(honey,t?n*.056:0,t?.13:.12,t?0:n*.056,.026,.014,.329-Math.abs(n)*.032,0,0,t);
    } else {
      if(f===4){
        round(cream,0,.218,0,.398,.04,.398);
        round(cream,0,.095,0,.417,.021,.417);
      }
      for(let n=0;n<10;n++){
        const t=n*Math.PI/5;
        ball('polished',f===3&&n%2?lime:0xb71f25,.139*Math.cos(t),f===3?.214:.241,.139*Math.sin(t),.045,.04,.045);
      }
    }
  } else if(f===7) {
    for(const j of [-1,1])for(let i=-1;i<2;i++){
      const x=i*.126,z=j*(.052+.047*i*i);
      ball('polished',i?0xac4022:0xc6542e,x,.054,z,.161,.093,.093,0,0,-j*i*.57);
      for(const end of [-1,1])oval(brown,x+end*.064,.054,z+end*j*i*.042,.029,.043,.046);
    }
  } else if(f===8||f===11) {
    oval(f===8?brown:red,-.052,.125,0,.345,.238,.259);
    oval(meat,.069,.113,0,.226,.167,.201);
    if(f===11)oval(cream,-.148,.185,0,.183,.101,.221);
    bone(.171,.137,0,-1.2);
  } else if(f===9) {
    oval(0x743221,-.062,.098,-.016,.328,.203,.292);
    for(let i=0;i<3;i++)oval(0x9e4825,-.15+.09*i,.114,-.015,.135,.188,.276);
    for(const [x,y,z,tilt] of [[.074,.103,-.013,-.20],[.155,.057,.038,-.98]]) {
      oval(0x8e3a22,x,y,z,.06,.187,.27,tilt);
      oval(0xf1bf85,x+.009,y+.008,z,.048,.165,.255,tilt);
      oval(0xbd5d46,x+.014,y+.01,z,.043,.136,.231,tilt);
    }
  } else if(f===10){
    oval(0xba5d2a,-.032,.126,0,.382,.262,.295);
    for(const i of [-1,1]){
      oval(pastry,.078,.089,i*.132,.219,.176,.139,-.08);
      oval(honey,-.12,.14,i*.121,.156,.099,.098,.34);
      bone(.193,.143,i*.136,-1.08);
    }
  } else if(f===12||f===13) {
    const wide=f===13;
    ball('polished',wide?0x9a865a:0x659287,-.026,.062,0,.433,.111,wide?.285:.161);
    for(const i of [-1,1]){
      oval(wide?0x947442:0xc05e47,.194,.047,i*.045,.165,.044,.067,0,0,-i*.57);
      oval(0xffe7b1,-.165,.086,i*.039,.035,.042,.035);
      oval(0x1f221d,-.168,.1,i*.047,.023,.019,.021);
    }
    for(let i=0;i<6;i++)oval(0x3d5855,-.09+.035*i,.113,Math.sin(i*3.9)*.024,.017,.014,.021);
  } else if(f===14||f===15) {
    for(let i=0;i<3;i++){
      const z=(i-1)*.101;
      if(f===15)rock('wood',i===0?brown:0x813923,.02*i,.044,z,.341,.067,.092,0,0,.09);
      else{
        oval(red,.024*i,.059,z,.284,.121,.163);
        oval(meat,.024*i,.081,z,.274,.092,.151);
        oval(cream,.04*i-.088,.11,z,.049,.042,.052);
      }
    }
  } else if(f===16) {
    for(let i=0;i<5;i++)ball('polished',0xc6271a,.046*Math.sin(i*1.257),.134,.046*Math.cos(i*1.257),.205,.264,.205);
    cylinder('wood',brown,.011,.263,0,.017,.104,.017,-.29);
    leaf(-.043,.29,0,-.23);
  } else if(f===17) {
    for(let n=-1;n<=1;n++)for(let i=-1;i<=1;i++){
      const y=.064+.038*i*i,z=n*.066;
      oval(n?0xeeba2b:0xffdc4b,i*.112,y,z,.178,.082,.071,i*.54);
      if(i)oval(stem,i*.183,y+.044,z,.032,.031,.055);
    }
  } else if(f===18||f===22) {
    for(let i=-1;i<=1;i++){
      const z=i*.098;
      if(f===18)cone('plaster',0xe9691f,.023,.052,z,.105,.347,.111,-1.72);
      else round(0xe3e1ae,.01,.045,z,.072,.299,.072,half);
      for(let j=-1;j<2;j++)leaf(-.19,.087+j*.025,z+.014*j,-.35-.25*j);
    }
  } else if(f===19) {
    for(let n=0;n<4;n++)for(let i=0;i<=n;i++){
      const x=.128-.082*n,z=(i-.5*n)*.082;
      ball('polished',i%2?0x624185:0x47225f,x,.052,z,.106,.104,.109);
      if(i<n)ball('polished',(n+i)%2?0x734588:0x57296f,x+.023,.122,z+.042,.104,.103,.104);
    }
    cylinder('wood',stem,-.147,.119,0,.019,.181,.019,1.12);
    leaf(-.108,.181,-.037,.14);
  } else if(f===20||f===21){
    const size=f===20?.47:.29;
    for(let i=0;i<9;i++)oval(i%2?0xef8021:0xd85d10,size*.27*Math.cos(i*.698),size*.39,size*.27*Math.sin(i*.698),size*.48,size*.78,size*.48);
    cylinder('wood',0x71692c,0,size*.813,0,size*.113,size*.27,size*.104,.23);
  } else if(f===23) {
    for(let i=-2;i<=2;i++){
      oval(i%2?red:brown,i*.069,.074,0,.096,.148,.299);
      oval(cream,i*.069,.062,.119,.038,.048,.189);
    }
  } else if(f===24) {
    oval(0xffedd1,0,.074,0,.141,.145,.207,0,.16,.57);
  } else if(f===25) {
    slice(0xffdc74,0,.052,0,.239,.105,.165);
    slice(0xffe99f,-.061,.116,0,.107,.025,.167);
  } else if(f===26||f===28) {
    const color=f===28?0xa8b44e:rind;
    wheel(color,.383,.151);
    round(f===28?green:0xe58d28,0,.067,0,.39,.029,.39);
    for(let i=0;i<5;i++)oval(f===28?green:0xd38731,.112*Math.cos(i*2.6),.163,.098*Math.sin(i*2.6),.036,.011,.036);
  } else if(f===27) {
    for(let i=0;i<11;i++)slice(i===0?0xd78224:rind,i*.027-.14,.073,0,.029,.146,.265-i*.023);
    for(const [x,y] of [[-.05,.08],[-.107,.036],[.003,.102]])oval(0xc47723,x,y,.071-x*.43,.036,.036,.018,0,0,.41);
  } else if(f===29) {
    for(let i=-1;i<=1;i++)rock('plaster',i?0xba824c:0xd59961,i*.106,.074,i?.06:-.063,.169,.145,.205,0,0,i*.24);
  } else if(f===30) {
    round(cream,0,.02,0,.448,.039,.448);
    oval(0xb15920,.012,.091,-.059,.346,.112,.142);
    for(let i=0;i<9;i++)slice(i%2?rind:honey,Math.sin(i*4)*.08,.063+i*.008,.062,.21,.027,.032,0,0,Math.cos(i*3)*.61);
  } else {
    round(brown,0,.056,0,.304,.111,.304);
    oval(0xbec88c,0,.117,0,.283,.053,.283);
    for(let i=-2;i<=2;i++)leaf(.039*i,.145,.064*Math.sin(i),i*.12);
  }
  shade(0,0,0,.57,.469);
}
