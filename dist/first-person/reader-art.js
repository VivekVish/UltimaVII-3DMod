import {paintNarwhal} from './reader-narwhal.js';

// A small two-ink printer's device for title pages. Draw it once, then
// move the same illustration with the title when the reader is resized.
export function bookplate() {
  const stamp=document.createElement('canvas');
  stamp.setAttribute('aria-hidden','true');
  stamp.width=720;stamp.height=520;
  const c=stamp.getContext('2d'),ink='#273d36',red='#973c1c';
  c.scale(2,2);c.translate(180,118);
  const stroke=(d,color=ink,width=1.4)=>{
    c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(d));
  };
  const fill=(d,color=ink)=>{c.fillStyle=color;c.fill(new Path2D(d));};
  const ring=(r,width=1.4,color=ink)=>{
    c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.lineWidth=width;c.strokeStyle=color;c.stroke();
  };
  ring(101,2);ring(97,.9);ring(91);
  for(let i=0;i<96;i++) {
    stroke('M0 -97v'+(i%4?2:5),ink,i%4?.8:1.4);c.rotate(Math.PI/48);
  }
  c.save();
  c.beginPath();c.arc(0,0,91,0,2*Math.PI);c.clip();
  // Sun, mountains, keep and reflections in the lake.
  c.save();c.translate(28,-26);ring(16,2,red);ring(13,.8,red);
  for(let i=0;i<40;i++) {
    stroke('M0 -20v-'+(i%2?7:13+(i%3)*3),red,i%2?1:1.7);
    c.rotate(Math.PI/20);
  }
  c.restore();
  stroke('M-103 -21l22 -10 8 3 18 -9 37 41 22 2 12 -11 5 3 15 -10 5 3 18 -16 12 4 17 -16 10 10');
  fill('M-92 -19l10 -11 18 22 -16 -9 7 9z M50 -15l9 -9 22 24 -19 -14 15 16z M29 -7l8 -4 16 21 -16 -13z');
  stroke('M-95 -1Q-70 -17 -30 20M-87 7L-59 8M-85 11L-66 12M22 15L66 -1L89 3M44 12L79 6M57 13L84 10');
  fill('M-72 32l7 -9 8 3 6 -7 21 -8 21 3 13 11 14 1 13 7z');
  fill('M-48 19v-49h-3l10 -20 9 20h-3v46zM-33 16v-31h5v-10h9v30h7v12zM-25 -17v-28h-3l10 -22 9 22h-3v30zM-14 19v-34h-3l10 -19 9 19h-3v35z');
  stroke('M-18 -64v-15m0 1q7 -6 21 -1q-6 -1 -9 4q-7 -1 -12 1M-19 -23v30m-29 -36h13',ink,2);
  stroke('M-45 -27v33m5 -34v5m0 4v5m18 -28v30m5 -29v6m0 4v5M-11 -11v25m5 -24v6M-29 -10v14','#e7cb90',1.6);
  for(let i=0;i<18;i++) {
    const y=35+i*3.1;
    for(let j=0;j<4;j++){
      const x=-91+j*41+13*Math.sin(3*i+j);
      stroke('M'+x+' '+y+'h'+(14+22*Math.abs(Math.sin(i+j*4))),j===2&&i%2?red:ink,j===1?2:1);
    }
  }
  for(const [x,y,k] of [[-79,52,1.1],[-63,47,.63],[54,45,.9],[70,53,1.34],[39,44,.48],[88,55,.76]]) {
    c.save();c.translate(x,y);c.scale(k,k);
    fill('M-2 0v-12l-15 3 10 -12 -7 1 10 -13 -6 1 7 -10 -4 1 7 -19 8 20 -5 -2 9 13 -7 -3 10 15 -8 -4 12 13 -16 -4V0Z');
    c.restore();
  }
  c.restore();
  for(const s of [-1,1]) {
    c.save();c.scale(s,1);
    stroke('M104 0h55M106 5h28M71 81q35 -8 52 -45q5 -12 17 -12M84 76q28 -9 38 -24');
    fill('M114 53q13 -22 32 -15q-17 2 -32 15M110 59q15 -10 25 -4q-19 1 -25 4M102 65q20 -5 23 2q-18 -2 -23 -2M122 34q-3 -22 13 -20q-12 6 -13 20',ink);
    fill('M115 0l8 -6 9 6 -9 6zM143 0l6 -4 6 4 -6 4zM15 104q35 8 68 -9q-20 18 -68 9',red);
    c.restore();
  }
  fill('M0 96L7 108 0 121 -7 108Z',red);
  return stamp;
}

// Fold the upper corner at a slight angle to clear the floral rule.
// The opposite page mirrors this small overlay in CSS.
export function drawDogEar(canvas) {
  canvas.width=canvas.height=144;
  const c=canvas.getContext('2d');
  c.scale(2,2);
  // Shade the sheet below the crease without losing its paper grain.
  const shade=c.createLinearGradient(41,24,56,1);
  shade.addColorStop(0,'#492104cb');
  shade.addColorStop(.32,'#74390752');
  shade.addColorStop(1,'#ffda881a');
  c.fillStyle=shade;
  c.fill(new Path2D('M10 4 Q45 6 68 8 Q71 9 71 15 L70 44Z'));

  // The lifted tip falls back onto the page, casting a soft shadow.
  const fold=new Path2D('M10 4 Q30 27 39 58 Q52 48 70 44 Q38 25 10 4Z');
  const curl=c.createLinearGradient(35,58,52,32);
  curl.addColorStop(0,'#af7943');
  curl.addColorStop(.28,'#eac88cdb');
  curl.addColorStop(.68,'#fff2ccde');
  curl.addColorStop(.91,'#ffe6ac');
  curl.addColorStop(1,'#ce9653');
  c.fillStyle=curl;
  c.shadowColor='#482509bf';c.shadowBlur=9;c.shadowOffsetX=-4;c.shadowOffsetY=6;
  c.fill(fold);
  c.shadowColor='transparent';
  c.strokeStyle='#7c4b25';c.lineWidth=1;c.stroke(fold);
  c.strokeStyle='#fff7d1';c.lineWidth=1.5;
  c.stroke(new Path2D('M14 9 Q39 28 67 44'));
}

// Paint the leather, paper and metal at twice the layout resolution. Text
// stays in HTML and changing pages doesn't have to redraw these materials.
export function drawBinding(canvas,kind) {
  const narwhal=kind==='narwhal'||kind==='narwhal-wide';
  const book=kind==='book',scroll=narwhal||kind==='scroll'||kind==='motley'||kind==='silverleaf';
  const folded=kind==='folded';
  const w=book?1200:scroll||folded?660:600,h=folded?518:740;
  canvas.width=w*2;
  canvas.height=h*2;
  const c=canvas.getContext('2d');
  c.scale(2,2);
  let seed=802;
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  function ramp(x,y,X,Y,stops) {
    const g=c.createLinearGradient(x,y,X,Y);
    for(const [t,color] of stops)g.addColorStop(t,color);
    return g;
  }
  function path(d,fill,line,width=1) {
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(p);}
  }
  function disc(x,y,r,fill,line) {
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);
    if(fill){c.fillStyle=fill;c.fill();}
    if(line){c.lineWidth=1;c.strokeStyle=line;c.stroke();}
  }
  function mirror(x,y,sx,sy,draw) {
    c.save();c.translate(x,y);c.scale(sx,sy);draw();c.restore();
  }
  const brass=[[0,'#563719'],[.15,'#deb665'],[.25,'#ffdf8a'],[.46,'#926329'],[.66,'#f1ce81'],[.85,'#9a6120'],[1,'#422409']];
  const leather=[[0,'#160805'],[.008,'#81482a'],[.024,'#34150c'],[.15,'#74351c'],[.65,'#421c0f'],[.96,'#241007'],[.977,'#7b4626'],[1,'#190907']];
  // A small pen-and-ink floral rule above the text block.
  function ornament(x,y,width) {
    for(const s of [-1,1])mirror(x,y,s,1,()=>{
      path('M10 0 H'+width+' M49 3 H'+(width-8),null,'#81461d99',.86);
      path('M5 0 Q14 -16 31 -3 Q45 6 57 -4 M7 2 Q17 11 31 3 Q47 -6 57 3',null,'#7f3a20',1.18);
      path('M15 -6 Q23 -18 39 -8 Q24 -10 15 -6 M22 6 Q33 6 39 4 Q35 11 22 6','#466052');
      path('M63 0 q9 -7 19 0 q-10 6 -19 0 M11 0 q5 -5 12 0 q-7 5 -12 0','#803a23');
      disc(87,0,1.8,'#996321');
      mirror(width,0,1,1,()=>{
        path('M-16 0Q0 -1 0 16 Q0 1 12 0 Q0 -1 0 -9 Q-1 0 -16 0','#773d21');
        path('M-7 9 Q-24 23 -19 4 Q-18 17 -7 9','#465949');
      });
    });
    path('M'+x+' '+(y-11)+'l7 11 -7 11 -7 -11Z','#284841','#8d542a');
    disc(x,y,2.8,'#d5a046');
  }
  function corner() {
    const metal=ramp(0,0,39,39,brass);
    path('M1 9 Q1 1 9 1 L78 1 Q74 11 49 11 L24 18 18 24 11 49 Q11 74 1 78Z',metal,'#331904',1.4);
    path('M4 58 V10 Q4 4 10 4 H58 M8 33 Q10 10 33 8',null,'#482309',1.3);
    disc(11,11,5,'#311b0b','#bd894a');
    disc(10.5,10.5,3.8,metal);
    disc(9.6,9.5,1.6,'#ffe69f');
  }
  function binding() {
    const length=w-22;
    c.lineWidth=2;
    c.beginPath();c.roundRect(11,33,length,679,15);
    c.fillStyle=ramp(0,33,0,712,leather);c.fill();
    c.strokeStyle='#1e0c05';c.stroke();
    c.beginPath();c.roundRect(18,41,length-14,662,9);
    c.strokeStyle='#bf8749';c.lineWidth=1.2;c.stroke();
    c.beginPath();c.roundRect(23,45,length-24,653,7);
    c.setLineDash([3,4]);c.strokeStyle='#d6a96e99';c.stroke();c.setLineDash([]);
    for(const s of [-1,1])for(const t of [-1,1])
      mirror(s===1?11:w-11,t===1?33:710,s,t,corner);
    if(book) {
      path('M543 48 Q600 57 657 48 L657 711 Q600 733 543 711Z',ramp(543,0,657,0,leather),'#2b1609');
      // A woven silk bookmark, with narrow strands of gold picked into the hem.
      mirror(926,678,1,1,()=>{
        c.rotate(-.084);
        path('M0 0H33V60L17 44 0 60Z',ramp(0,0,33,0,[[0,'#420e05'],[.18,'#a92d14'],[.56,'#771c0d'],[.94,'#ae4123'],[1,'#501206']]),'#310600');
        path('M3 0V53M30 0V53M16.5 21L22 31 16.5 41 11 31Z',null,'#e4ab56',1);
        disc(16.5,31,2.3,'#ffc870');
      });
    }
  }
  // Draw each side from the gutter outwards. Separate leaves underneath
  // cast narrow shadows on the next sheet along the fore edge.
  function stack() {
    const width=book?550:260;
    for(let n=17;n>=0;n--) {
      const x=width+n*.92+random(),t=53+n*.42,b=672+n*1.14;
      const rise=book?48:17;
      const jitter=()=>random()*2;
      const d='M0 '+(t+12)+' C'+x*.26+' '+(t-rise)+' '+x*.6+' '+(t-16)+' '+x+' '+t+
        ' Q'+(x+2)+' '+(t+1)+' '+(x+2)+' '+(t+8)+
        ' C'+(x-3+jitter())+' 187 '+(x+4+jitter())+' 223 '+x+' 350 S'+(x-4+jitter())+' 563 '+(x+1)+' '+b+
        ' C'+x*.66+' '+(b-23)+' '+x*.35+' '+(b-35)+' 0 '+(b+12)+'Z';
      if(n) {
        const v=random()*45+132+(17-n)*2.7;
        path(d,'rgb('+v+','+(v*.78)+','+(v*.52)+')','#44200780',.92);
        continue;
      }
      const paper=book?
        [[0,'#51351b'],[.009,'#916a42'],[.03,'#c4a071'],[.075,'#dcc296'],[.16,'#f0d8a9'],[.36,'#f6e5bb'],[.72,'#ecd3a3'],[.91,'#e0be88'],[.985,'#c99d62'],[1,'#eccc8f']]:
        [[0,'#f5e3b7'],[.62,'#ecd4a4'],[.94,'#deb77b'],[1,'#be925e']];
      path(d,ramp(0,0,x,0,paper),'#5634169c',1.1);
      path(d,ramp(0,25,0,686,[[0,'#88460a55'],[.12,'#ffe19822'],[.35,'#fff3c31d'],[.77,'#b4761500'],[.96,'#80400630'],[1,'#7e410f83']]));
      // A few irregular spots near the edge, away from the print.
      for(let i=0;i<670;i++) {
        const r=.3+random()**4*2.5;
        disc(x-1-random()**3*66,60+random()*600,r,'#65350019');
      }
    }
  }
  function roll() {
    const curl=ramp(0,19,0,93,[[0,'#76421d'],[.08,'#dcb175'],[.21,'#ffedb8'],[.43,'#edd29d'],[.8,'#ac773c'],[.97,'#714320'],[1,'#48280f']]);
    path('M65 33C88 13 254 36 340 25S561 32 601 24Q622 55 612 86C482 78 428 94 300 86S130 87 53 86Z',curl,'#633912');
    path('M601 24Q630 46 612 86Q585 73 601 24Z','#955b26','#603416');
    path('M602 33Q619 52 612 78Q599 60 602 33Z','#4c290f','#dcaf67',2);
    path('M53 86Q35 57 65 33Q54 69 53 86Z','#c6965e','#693c16',1.3);
    path('M61 84Q216 80 327 87T612 84',null,'#4c280e77',2);
  }
  // A little illuminated cap on the court fool's scroll. Paint it before
  // the paper grain so the gilt and hatching take on the leaf's texture.
  function motley(){
    const ink='#542d20',red='#982e20',green='#27554b',gold='#d69b3c';
    const bell=(x,y)=>mirror(x,y,1,1,()=>{
      disc(0,0,9,gold,ink);
      disc(-3,-3,3,'#ffdc86');
      path('M-8 1 Q0 6 8 1 M0 3 L0 9',null,ink,1.5);
      disc(0,4,1.8,ink);
    });
    for(const s of [-1,1])mirror(330,220,s,1,()=>{
      path('M71 39 C116 53 108 -21 151 -13 C177 -8 161 21 145 10 C136 4 145 -6 151 1 M112 10 Q140 -42 177 -16 T210 -18',null,ink,1.35);
      path('M100 32 Q115 9 135 24 Q115 20 100 32 M171 -19 Q180 -44 196 -39 Q179 -31 171 -19',green,ink);
      path('M117 6 Q115 -16 106 -21 Q123 -20 117 6 M181 -13 Q198 5 206 -3 Q190 -4 181 -13',red,ink);
      path('M211 -15 l6 11 6 -11 -6 -12Z M71 -29 l4 8 4 -8 -4 -8Z',gold,ink);
      for(let i=0;i<7;i++)disc(129+i*8,34+6*Math.sin(i*.6),1.3,ink);
    });
    mirror(330,224,1,1,()=>{
      path('M-44 28 Q-68 -25 -94 5 Q-84 -66 -27 -27 L9 -7 L-3 31Z',green,ink,2);
      path('M-9 25 Q17 -57 55 -38 Q79 -30 92 8 Q60 -23 41 30Z',red,ink,2);
      path('M-29 27 Q-39 -45 0 -66 Q23 -63 33 -41 Q7 -51 6 -24 L21 24Z',red,ink,2);
      path('M-24 18 Q-29 -36 0 -60 Q-12 -19 16 20Z',green,ink,1.3);
      for(let i=0;i<8;i++){
        const x=48+i*3;
        path('M'+x+' '+(-34+i*1.8)+'l-12 16 M-'+x+' '+(-33+i*.72)+'l9 15',null,'#491e16a8',1);
      }
      path('M-48 20 Q0 9 48 20 L44 39 Q1 30 -44 39Z',gold,ink,2);
      for(let i=-3;i<=3;i++)mirror(i*13,24+i*i*.46,1,1,()=>{
        path('M-6 0L0 -8 6 0 0 8Z',i%2?red:green,ink);
        disc(-1,-2,1.5,'#ffdf8b');
      });
      bell(-94,8);bell(92,10);bell(34,-39);
    });
    ornament(330,287,164);
  }
  // The same green and gilt as the leaf impression on the physical
  // scroll. Fine ink branches leave the centre clear for selectable type.
  function silverleaf(){
    const ink='#385439',brown='#755024',gold='#af7629';
    for(const s of [-1,1])mirror(330,0,s,1,()=>{
      path('M9 201H226V118H116M9 205H230V114H124M226 201V598H52M230 205V602H61',null,brown+'94',.95);
      path('M219 209H233L226 222ZM219 589H233L226 577Z',ink,brown,.8);
      path('M60 163Q105 107 164 147T228 142M87 137Q120 82 176 136Q220 178 215 118',null,ink,1.65);
      path('M53 171Q103 124 156 167T230 145M15 201Q65 200 73 162',null,brown,1.2);
      for(let i=0;i<12;i++){
        const x=70+i*13,t=i*.433,y=150-19*Math.sin(t);
        c.save();c.translate(x,y);c.rotate(-.64*Math.cos(t));
        c.scale(1,i%2?-1:1);
        path('M0 0 Q2 -14 20 -17 Q17 -1 0 0Z',i%3?'#4b6745':'#8b8e52',ink,.8);
        path('M0 0L17 -14 M8 -7L8 -11 M11 -9L15 -9',null,'#eee1a5',.8);
        c.restore();
      }
      for(let i=0;i<13;i++)disc(16+i*17,203,1.45,gold);
      path('M51 599q41 -8 73 -1t94 -6M102 600q14 -22 33 -13q-2 12 -33 13',null,ink,1.35);
      for(let i=0;i<5;i++)disc(154+i*13,598,2.5,ink,gold);
      path('M5 599L19 568 35 571 26 584 44 586 14 629Z','#224937','#1b3923');
      path('M9 598L17 616 32 590',null,'#e9bd64',1.5);
    });
    disc(330,151,61,'#ac6b1c24',brown);
    disc(330,151,57,'#465638',gold);
    disc(330,151,53,ramp(330,98,330,204,[[0,'#132e28'],[1,'#487052']]),'#eed28d');
    const light='#efd59c';
    for(let i=0;i<48;i++)disc(330+55*Math.sin(i*Math.PI/24),151+55*Math.cos(i*Math.PI/24),1.1,light);
    path('M303 189 C333 180 327 176 328 155 L330 119 C335 136 331 170 338 177 L357 188 L336 184 L346 193 L329 185 L320 193 L323 184Z',light);
    for(const s of [-1,1])mirror(330,151,s*.86,.81,()=>{
      for(let i=0;i<4;i++){
        const y=18-i*12,x=39-i*i*2;
        path('M0 '+y+' Q'+x+' '+(y-12)+' '+x+' '+(y-29),null,light,2.1);
        for(let j=1;j<=3;j++){
          c.save();c.translate(x*(1-(1-j/3)**2),y-j*9);
          c.rotate(.08*j+.45*i);
          path('M0 0Q-9 -4 -4 -13Q3 -7 0 0',j===2?'#dcb86b':light);
          path('M0 0Q2 -8 10 -9Q9 -1 0 0',light);
          c.restore();
        }
      }
    });
    disc(330,597,34,'#512a178c');
    disc(330,594,33,ramp(310,570,346,621,[[0,'#65805c'],[.48,'#1d503a'],[1,'#12291f']]),'#263221');
    disc(330,594,26,null,'#bf9e57');disc(330,594,23,null,'#152a20');
    path('M318 606Q305 584 346 578Q346 607 318 606Z',light,'#263825',1.35);
    path('M312 613L341 583 M323 602L323 590 M329 597L338 597',null,'#40532a',1.7);
  }
  if(folded) {
    // A single unfolded sheet. Keep the creases under the text faint.
    const sheet='M29 26Q128 34 231 27L238 30Q332 34 417 26L583 27L628 68Q636 147 629 226L633 258L629 265Q634 370 625 493Q500 484 418 490L242 487L231 491Q93 486 35 492L30 383L35 381L31 380Q26 316 32 257Q38 180 29 26Z';
    path(sheet,ramp(29,0,632,0,[[0,'#ad753e'],[.04,'#ddb87d'],[.23,'#efdbab'],[.65,'#f9e5b7'],[.91,'#edd09a'],[1,'#c38d4f']]),'#674020');
    c.save();c.clip(new Path2D(sheet));
    c.fillStyle=ramp(0,25,0,492,[[0,'#8d4a1473'],[.10,'#ffedaf44'],[.45,'#fff9dc21'],[.97,'#a575321a'],[1,'#753a1383']]);
    c.fillRect(24,25,616,470);
    const crease=[[0,'#63351b00'],[.48,'#68441f22'],[.50,'#67300a3c'],[.54,'#fffee77c'],[.73,'#fffbe528'],[1,'#fefae100']];
    c.fillStyle=ramp(0,219,0,295,crease);c.fillRect(28,219,607,76);
    for(const x of [234,420]){
      c.fillStyle=ramp(x-21,0,x+21,0,crease);c.fillRect(x-21,23,42,475);
    }
    for(let i=0;i<570;i++){
      const x=i%2?31+random()**3*56:630-random()**3*61;
      disc(x,27+random()*464,.3+random()**4*2.4,'#69391223');
    }
    c.restore();
    path('M582 27Q587 53 578 79L628 68Z','#59260b59');
    path('M583 27Q588 48 582 70Q610 64 628 68Z',ramp(603,48,581,74,[[0,'#fdf2c9'],[.76,'#cf995d'],[1,'#8c4c23']]),'#915827');
    // Ends of the navy cord caught in the broken wax, below the writing.
    mirror(83,454,1,1,()=>{
      const thread='M-66 -12Q-52 -18 -42 -9T-5 2Q19 0 32 13T66 13';
      path(thread,null,'#201a1a8a',7);path(thread,null,'#2e3346',5);
      c.setLineDash([2,3]);path(thread,null,'#787591',3);c.setLineDash([]);
      const seal='M-21 -21Q-17 -29 -8 -26Q7 -33 17 -24Q26 -23 26 -12Q34 -4 27 9Q28 22 17 23Q5 34 -9 27Q-20 30 -24 16Q-35 9 -28 -6Q-31 -18 -21 -21Z';
      for(const s of [-1,1])mirror(s*2,0,1,1,()=>{
        c.clip(new Path2D('M0 -33L2 -11L-3 -6L3 6L-1 15L0 33H'+(36*s)+'V-33Z'));
        path(seal,ramp(0,-30,0,30,[[0,'#d85033'],[.37,'#98201b'],[.7,'#781612'],[1,'#44110e']]),'#601812',1.4);
        disc(0,0,22,'#5c100f','#d94f28');disc(0,0,19,'#94271d','#48110b');
        for(let i=0;i<6;i++){
          path('M0 0Q14 -8 16 0Q14 8 0 0Z','#701511','#c3422c');
          c.rotate(Math.PI/3);
        }
      });
      disc(29,-19,3,'#8e1713');disc(35,-17,1.4,'#76120d');
    });
  } else if(scroll) {
    path('M66 47L600 47Q581 198 604 354L600 466 604 467Q592 574 601 697L58 697Q73 580 59 435L63 430 59 429Q69 316 56 275Q70 179 66 47Z',
      ramp(53,0,608,0,[[0,'#9f622a'],[.052,'#dcb478'],[.25,'#edd4a4'],[.67,'#f4e1b4'],[.95,'#ddbc84'],[1,'#ae7537']]),'#653d14');
    c.fillStyle=ramp(0,78,0,665,[[0,'#663209c5'],[.07,'#ad631225'],[.2,'#ffce6a08'],[.8,'#ffc37d00'],[.94,'#79400333'],[1,'#592600bb']]);
    c.fillRect(65,78,530,587);
    roll();mirror(w,h,-1,-1,roll);
    if(narwhal)paintNarwhal(c,kind==='narwhal-wide');
    else if(kind==='silverleaf')silverleaf();
    else ornament(330,111,225);
    if(kind==='motley')motley();
  } else {
    binding();
    for(const s of [-1,1])mirror(w/2,0,s,1,stack);
    if(book) {
      path('M599 64 Q601 248 600 353 T600 685',null,'#38200bb5',2);
      ornament(318,94,214);ornament(882,94,214);
    } else ornament(300,94,211);
  }
  // Octaves of warm, mottled grain, fixed across opens and page turns.
  const noise=document.createElement('canvas');
  c.globalCompositeOperation='source-atop';
  for(const [size,opacity] of [[22,.058],[80,.045],[310,.055],[1300,.1]]) {
    noise.width=Math.round(size*w/h);noise.height=size;
    const g=noise.getContext('2d');
    const image=g.createImageData(noise.width,noise.height);
    const data=image.data;
    for(let i=0;i<data.length;i+=4) {
      const v=random()*255;
      data[i]=v+27;data[i+1]=v;data[i+2]=v*.8;data[i+3]=255;
    }
    g.putImageData(image,0,0);
    c.globalAlpha=opacity;
    c.drawImage(noise,0,0,w,h);
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
}
