// Plate coordinates are surface tiles, the same as the chart. All four
// vignettes sit in deep water, outside the lettering around the ports.
const ink='#1d3536', red='#993e2e', gold='#ce9950', flax='#ebcf90', ivory='#fbe7b2';
const turn=2*Math.PI;

function plate(c){
  function cut(path,fill,weight=1.7,color=ink){
    const p=new Path2D(path);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(weight){c.strokeStyle=color;c.lineWidth=weight;c.stroke(p);}
  }
  function line(path,weight=1.3,color=ink){cut(path,null,weight,color);}
  function ring(x,y,r,fill,weight=1.6,color=ink){
    c.beginPath();c.arc(x,y,r,0,turn);
    if(fill){c.fillStyle=fill;c.fill();}
    if(weight){c.strokeStyle=color;c.lineWidth=weight;c.stroke();}
  }
  function place(x,y,draw,angle=0,sx=1,sy=sx){
    c.save();
    c.translate(x,y);c.rotate(angle);c.scale(sx,sy);
    draw();
    c.restore();
  }
  function around(n,draw){
    for(let i=0;i<n;i++)place(0,0,()=>draw(i),i*turn/n);
  }
  return {c,cut,line,ring,place,around};
}

function windrose({c,cut,line,ring,around,place}){
  // The north point is a fleur. The remaining points and the ticked
  // limb are laid down in separate passes to keep all joins clean.
  around(16,i=>{
    line('M0 -111V-'+(i%2?166:i%4?194:185),1.2,'#142a2b80');
    if(i%2){
      cut('M0 -135l3 6 -3 6 -3 -6Z',flax,1.3);
      ring(0,-144,1.8,ink,0);
    }
  });
  ring(0,0,115,null,1.5);
  ring(0,0,111,flax,2.3);
  around(32,i=>{
    c.beginPath();c.arc(0,0,107,0,turn/32);
    c.lineWidth=4.2;c.strokeStyle=i%2?ink:red;c.stroke();
  });
  ring(0,0,104,null,1.3);
  around(128,i=>line('M0 -104v'+(i%4?3:8),i%4?1:1.8));
  ring(0,0,95,'#2a5658',2);
  ring(0,0,90,null,1.4,flax);
  around(16,i=>{
    const n=i%2?54:75;
    cut('M0 -'+n+'L10 -26 0 -9 -10 -26Z',gold,1.5);
    cut('M0 -'+n+'L10 -26 0 -9Z',red,0);
    line('M0 -'+n+'V-18',1.1);
    if(i%2){
      cut('M0 -84L5 -74 0 -64 -5 -74Z',flax,1.4);
      line('M0 -80v12',1.5,red);
    }
  });
  around(8,i=>{
    const length=i%2?138:116;
    cut('M0 -'+length+'L20 -24 0 0 -20 -24Z',ivory,2);
    cut('M0 -'+length+'L20 -24 0 0Z',i%2?'#315054':red,1.7);
    line('M4 -88L15 -27 8 -34',1.1,i%2?gold:flax);
    line('M-5 -83L-14 -29',1.5,gold);
    if(i%2)ring(0,-147,3.1,flax,1.5);
  });
  ring(0,0,23,gold,2.2);
  ring(0,0,18,ink,1.5);
  around(12,()=>cut('M0 -16L3 -6H-3Z',gold,.6));
  ring(0,0,8.5,red,1.6,ivory);
  ring(-2,-2,2.8,flax,0);
  around(4,i=>{
    if(!i)return;
    cut('M0 -156L16 -136 0 -116 -16 -136Z',flax,2);
    c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
    c.font='bold 19px Georgia, serif';
    // Keep the lettering upright even at the foot of the chart.
    place(0,-135,()=>c.fillText('NESW'[i],0,0),-i*turn/4);
  });
  for(const sign of [-1,1])place(0,0,()=>{
    cut('M2 -125C4 -135 11 -156 22 -150C33 -144 26 -130 16 -132Q26 -143 15 -140Q9 -136 6 -125Z',gold,2);
    line('M6 -131Q21 -159 25 -140',1.5,ivory);
  },0,sign,1);
  cut('M0 -180Q-13 -157 -7 -148L0 -119 7 -148Q13 -157 0 -180Z',flax,2);
  cut('M0 -175Q10 -157 5 -147L0 -128Z',red,0);
  cut('M-10 -128H10V-122H-10Z',gold,1.6);
  line('M-8 -126H7',1.3,ivory);
}

// Engraved foam. Each wake is broken into crests to let the linen show
// through between the dark cuts.
function wake({line,place},x,y,n,scale=1){
  for(let j=0;j<3;j++){
    for(let i=0;i<n-j;i++){
      place(x+(i+j*.5)*30*scale,y+(j*7+Math.sin(.7*i)*2)*scale,()=>{
        line('M-4 3Q2 3 7 -2Q14 4 28 2',2.6,ink);
        line('M1 0Q5 -1 7 -5Q12 1 21 0',1.5,ivory);
      },0,scale*(1-j*.03),scale);
    }
  }
}

function pennant({cut,line}){
  cut('M0 0Q-13 -9 -24 -4T-51 -6L-39 3 -52 9Q-39 14 -22 7Q-12 4 0 12Z',red,1.6);
  line('M-1 6Q-12 -2 -23 2T-41 5',1.5,flax);
}

function ship(a){
  const {cut,line,ring,place}=a;
  // Backstays are visible through the spaces between the sails.
  line('M-122 58L-80 -43 -43 65M-111 56L-10 -108 98 66M-8 -107L59 -70 132 28M66 -64L-29 69',1.7);
  line('M-105 53L-11 -96 89 66M56 -61L129 33M59 -65L23 67',1.2);
  for(const [x,y,s] of [[-10,-108,1],[58,-69,.69],[-80,-46,.6]]){
    line('M'+x+' '+y+'V65',5);
    line('M'+(x-1)+' '+y+'V53',1.4,gold);
    place(x,y,()=>pennant(a),0,s);
    ring(x,y-2,2.7,flax);
    cut('M'+(x-7)+' '+(y+16)+'h14l-3 7h-8Z',gold);
  }
  // Lateen mizzen and the fore and main courses.
  line('M-116 -27L-51 35',4);
  cut('M-113 -23Q-126 1 -112 31L-57 32Z',flax,2);
  line('M-110 -14Q-115 7 -102 28M-103 -6Q-103 16 -92 28M-94 4Q-93 17 -82 27',1.6,gold);
  function sail(x,y,s,sy,device){
    place(x,y,()=>{
      line('M-48 -2L45 1',4.5);
      line('M-47 -3L44 0',1.3,gold);
      cut('M-41 0Q-28 31 -43 57Q-3 48 39 60Q56 33 37 2Z',ivory,2.6);
      cut('M-40 1Q-29 31 -42 56Q-20 52 8 54Q-31 48 -32 18Z',gold,0);
      line('M-36 3Q-23 32 -34 52M-26 2Q-16 24 -21 51M-13 3Q-4 18 -7 51M22 3Q36 23 28 54M32 3Q46 25 38 51',1.6,'#9a673d');
      // Hatch under the yards, turning the cuts with the belly of the sail.
      for(let i=-35;i<=35;i+=4){
        const depth=5.8+2.6*Math.cos(i*.33);
        line('M'+i+' 2l'+.48*depth+' '+depth,1.15,'#734522aa');
      }
      for(let i=-32;i<41;i+=4){
        const height=52.4+.0016*(i+12)**2;
        line('M'+i+' '+height+'l4 '+(-4-3.8*Math.abs(Math.cos(i*.13))),1.1,'#632f1575');
      }
      line('M-35 47Q-32 33 -37 12M-31 46Q-28 39 -31 28',1.4);
      if(device){
        cut('M5 5L10 19 24 28 10 33 5 49 -1 33 -16 26 -1 20Z',red,1.6);
        cut('M5 17L11 27 5 36 0 26Z',flax,1.5);
      }
    },.035,s,sy);
  }
  sail(-10,-82,.72,.65,false);
  sail(59,-46,.56,.54,false);
  sail(58,-10,.67,.96,false);
  sail(-10,-38,1.03,1.32,true);
  line('M-79 32L-64 54M-39 33L-57 59M-25 33L-31 64M8 32L19 62M94 47L105 62',1.5);
  // Bowsprit, forecastle, raised gallery and dark clinker strakes.
  line('M64 70L134 26',5);
  line('M61 69L133 25',1.5,gold);
  cut('M-119 38L-70 42 -62 56Q2 71 64 57L71 48 106 45Q97 78 53 93L-86 93Q-98 82 -100 62L-116 58Z',red,2.7);
  cut('M-101 64Q-12 85 98 59Q78 90 49 93H-82Z',ink,1.5);
  line('M-116 57Q-15 83 101 54',4.8,flax);
  line('M-116 56Q-15 82 101 53M-108 62Q-16 86 97 57',1.6);
  line('M-91 73Q-20 92 85 69M-84 80Q-19 98 73 77',1.6,gold);
  line('M-123 37L-69 40M68 47L109 43',5);
  line('M-122 36L-70 39M69 46L108 42',1.7,gold);
  for(let i=0;i<4;i++){
    cut('M'+(i*10-112)+' '+(i+43)+'l6 1 1 9 -6 -1Z',flax,1.5);
  }
  for(let i=0;i<9;i++)ring(i*18-74,75-(i-4)**2*.34,1.9,gold,0);
  wake(a,-124,91,9,.95);
}

function sloop(a){
  const {cut,line,place}=a;
  line('M-59 29L-9 -69 67 27M-9 -69V33M-57 -37L35 -14',3.2);
  place(-10,-69,()=>pennant(a),-.12,.69);
  cut('M-55 -35Q-30 -3 -46 25Q-4 17 32 28Q49 5 31 -13Z',flax,2.5);
  line('M-49 -30Q-27 -7 -39 19M-34 -27Q-14 -6 -21 19M-11 -21Q9 0 3 18M13 -16Q32 5 23 22',1.9,gold);
  cut('M-2 -53Q12 -34 9 -25L29 -20Z',ivory);
  cut('M35 -16L65 19 43 23Q47 0 35 -16Z',ivory);
  line('M50 31L83 11',4);
  cut('M-72 20Q-20 43 73 24Q57 42 36 48H-50Z',ink,2.5);
  line('M-68 23Q-14 45 68 26',3.2,gold);
  line('M-61 32Q-3 50 56 35',1.6,red);
  wake(a,-85,46,6,.94);
}

function serpent(a){
  const {cut,line,ring,place}=a;
  function coil(x,y,s){
    place(x,y,()=>{
      cut('M-46 0L-52 -21 -38 -14 -36 -34 -25 -27 -22 -45 -11 -36 0 -51 10 -36 23 -44 26 -30 43 -33 38 -17 54 -18 47 2Z',red,2);
      cut('M-58 9Q-5 -85 62 10L34 10Q-4 -40 -36 10Z',gold,2.5);
      line('M-48 5Q-5 -63 52 6',2.2,flax);
      for(let i=-5;i<6;i++){
        place(i*8,-27+i*i*.99,()=>{
          line('M-5 -1Q0 7 5 -1M-1 6Q4 14 9 6',1.4);
        },Math.atan(.25*i));
      }
    },0,s);
  }
  coil(-29,23,.89);coil(66,25,.62);
  // Pale belly, dark paired etches on the neck and folded shoreward fin.
  cut('M-133 30L-163 5 -144 4 -176 -15 -148 -17 -164 -41 -131 -32 -139 -66 -112 -49 -103 -75 -96 -50Z',red,2.6);
  cut('M-137 35Q-158 -2 -136 -42Q-124 -66 -98 -54Q-135 -16 -97 32Z',gold,2.7);
  cut('M-104 -44Q-139 -18 -110 31L-93 32Q-121 -13 -99 -35Z',flax,2);
  for(let i=0;i<7;i++)place(-117+(i-2)**2*.53,i*8-24,()=>{
    line('M-3 2L9 -2M-15 -2Q-10 4 -14 8M-24 -3Q-18 3 -22 7',1.5);
  });
  cut('M-135 -5Q-149 5 -168 2L-155 15 -142 12 -146 22Q-127 10 -135 -5Z',red,2.1);
  line('M-159 7L-138 1M-151 12L-137 3',1.3,gold);
  // The crest and forked tongue are silhouette details visible at page scale.
  cut('M-119 -47L-157 -58Q-141 -39 -121 -37M-120 -38L-160 -39Q-139 -19 -120 -26',flax,2.3);
  cut('M-125 -36Q-118 -64 -98 -61L-89 -49Q-72 -38 -64 -47Q-52 -39 -60 -30Q-77 -23 -91 -34L-84 -18 -62 -15Q-94 -2 -103 -25L-120 -24Z',gold,2.4);
  cut('M-87 -32Q-76 -26 -63 -30L-61 -26 -76 -26 -69 -20 -83 -23Z',ink,1.3);
  line('M-80 -22Q-64 -19 -44 -29M-54 -25L-42 -25',2.1,red);
  cut('M-116 -51Q-103 -57 -93 -41Q-107 -38 -116 -51Z',ivory,1.9);
  ring(-102,-46,3.3,ink,0);ring(-65,-38,2,ink,0);
  line('M-128 -50L-110 -33M-125 -37L-116 -29M-99 -37Q-88 -42 -82 -36',1.6);
  cut('M103 30Q136 18 137 -15Q123 -19 112 -41Q141 -41 146 -23Q151 -44 174 -53Q173 -22 154 -13Q147 19 128 34Z',gold,2.6);
  cut('M145 -17Q140 -35 120 -37Q134 -27 145 -17M150 -16Q164 -26 169 -44Q154 -28 150 -16',red,1.4);
  line('M146 -7Q143 14 122 27M136 0L147 5M131 7L142 13M126 14L135 20',1.6);
  wake(a,-158,31,4,.84);
  wake(a,-80,35,8,.9);
  wake(a,69,30,4,.78);
}

export function paintOrnaments(ctx){
  const a=plate(ctx);
  ctx.save();
  ctx.scale(ctx.canvas.width/3072,ctx.canvas.height/3072);
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.globalAlpha*=.93;
  a.place(2812,606,()=>windrose(a),0,.92);
  a.place(247,2087,()=>ship(a),-.045);
  a.place(782,2880,()=>serpent(a));
  a.place(1380,1616,()=>sloop(a),.05);
  ctx.restore();
}
