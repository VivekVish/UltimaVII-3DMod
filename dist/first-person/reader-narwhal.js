// Owen's working drawing. Keep the rulings unnumbered, so the dimensions
// on the parchment come exclusively from the original, selectable text.
export function paintNarwhal(c,wide){
  const ink='#18354a',rust='#8c3822',rule='#803b2687',pale='#42493066',wash='#304c6442';
  function pen(d,width=1.2,color=ink,fill){
    const shape=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(shape);}
    c.lineWidth=width;c.strokeStyle=color;c.stroke(shape);
  }
  function place(x,y,k,draw){
    c.save();c.translate(x,y);c.scale(k,k);draw();c.restore();
  }
  function tick(x,y){
    pen('M'+x+' '+y+'m-5 0h10m-5 -5v10m-3 -2l6 4',.92,rule);
  }
  function compass(){
    for(const r of [30,34,40]){
      c.beginPath();c.arc(0,0,r,0,2*Math.PI);
      c.lineWidth=r===34?1.8:.9;c.strokeStyle=r===40?rust:ink;c.stroke();
    }
    for(let i=0;i<32;i++){
      pen('M0 -40v'+(i%4?3:6),1,rust);
      if(i%4===0){
        const r=i%8?29:48;
        pen('M0 -'+r+'L7 -7H-7Z',1,ink,'#eddaa0');
        pen('M0 -'+r+'V-7H-7Z',.8,ink,ink);
      }
      c.rotate(Math.PI/16);
    }
    pen('M0 -8A8 8 0 1 1 -.1 -8Z',1,ink,rust);
    pen('M0 -2A2 2 0 1 1 -.1 -2Z',.7,ink,'#ffdc8c');
  }
  function profile(){
    // Pricked station marks, keel and waterline.
    for(const x of [38,87,184,282,354]){
      pen('M'+x+' 55V289',.72,pale);tick(x,279);
    }
    pen('M0 203H418M6 236H409M19 279H375',1,rule);
    pen('M1 240H386M15 264H362',.8,pale);
    // Stays, shrouds, ratlines and pennants.
    pen('M32 166L87 94 184 31 282 65 400 144M87 98L192 207M184 31L312 189M282 64L232 200',1);
    pen('M32 166Q65 136 83 99M87 104Q147 74 181 34M186 36Q246 63 281 70M284 66Q355 124 389 144',.9,rust);
    for(const [x,top,deck] of [[87,89,184],[184,26,206],[282,56,202]]){
      const h=deck-top;
      pen('M'+x+' '+top+'v'+h,2.8,ink);
      pen('M'+(x+1)+' '+top+'v'+h,1,'#dfbb76');
      place(x,top,1,()=>{
        pen('M0 2Q-10 -2 -24 6T-56 7L-45 13 -53 19Q-36 21 -23 14T0 13Z',1,rust,rust);
        pen('M-36 13Q-6 2 -3 7',1,'#efc978');
      });
      for(const d of [-27,-18,-10,13,20])pen('M'+x+' '+(top+18)+'L'+(x+d)+' '+deck,.95);
      for(let y=deck-5;y>top+48;y-=6){
        const k=(y-top-18)/(h-18);
        pen('M'+(x-27*k)+' '+y+'q'+(9*k)+' 1 '+(17*k)+' 0',.9);
      }
    }
    // Slack canvas on the yards. The curved seams follow the belly
    // of each sail, with a thin ink wash tucked into the trailing edge.
    function sail(){
      pen('M-65 -2L69 2',3);
      pen('M-51 -1Q-43 42 -61 77Q3 65 61 80Q44 41 52 2Z',1.9,ink,'#f4dfa9eb');
      pen('M-51 0Q-43 42 -61 77L-50 70Q-39 32 -51 0M51 4Q38 45 46 66L60 79Q45 37 51 4',.65,pale,wash);
      for(let i=-4;i<=4;i++){
        const x=i*10.5;
        pen('M'+x+' 2Q'+(x+12)+' 38 '+(x+1.7*i)+' '+(71+i*i*.22),.86,ink+'a8');
      }
      for(let i=0;i<9;i++)pen('M'+(-57+i*3)+' 74l6 -'+(17-i*1.67),.86,ink);
      pen('M-51 5L50 8M-56 72Q6 60 55 75',1.1,rust);
    }
    pen('M21 92L125 145M30 97Q37 140 21 154L114 139Z',2,ink,'#e9cc91dc');
    pen('M39 102Q42 127 30 150L109 138M33 140L87 128M35 124L67 118',1.2,rust);
    place(282,91,.55,sail);place(282,139,.69,sail);
    place(184,59,.7,sail);place(184,123,.89,sail);
    pen('M309 194L415 138',3.4);
    pen('M333 186L398 147 340 211Z',1.2,ink,wash);
    pen('M344 184L346 205M352 179L353 199M361 174L362 192M370 168L371 184',1.1);
    // Stern galleries, planking, rail and rudder.
    const hull='M24 159L103 171 116 195Q186 213 291 192L300 179 359 169Q351 251 286 263L124 262Q84 258 50 229Z';
    pen('M49 213L33 251 49 261 60 232',1.9,ink,'#a56b34a0');
    pen(hull,2.6,ink,'#bd834e40');
    c.save();c.clip(new Path2D(hull));
    pen('M23 190Q161 252 368 194V268H23Z',1,ink,'#23435b60');
    for(let i=0;i<13;i++)pen('M22 '+(168+6*i)+'Q216 '+(236+5.2*i)+' 362 '+(177+6*i),1,i===7?rust:ink+'b5');
    for(let i=0;i<67;i++){
      const x=38+5*i;
      pen('M'+x+' '+(232+19*Math.sin(i*.051))+'l-19 23',1.4,ink);
    }
    pen('M22 190Q161 252 368 194',5.5,ink);
    pen('M21 198Q161 258 368 202',2.5,'#f2c17a');
    pen('M23 166L108 180 115 194 27 181Z',1.7,ink,ink);
    for(let i=0;i<6;i++)pen('M'+(36+i*12)+' '+(172+i*2)+'l3 8',5,'#f7cf7e');
    c.restore();
    pen('M23 152L109 164 120 187Q193 207 286 184L298 171 358 162M128 266H285',2);
    for(let i=0;i<13;i++)pen('M'+(124+i*13)+' '+(188+8*Math.sin(i*.265)-.3*i)+'v8',1.4);
    for(let i=0;i<7;i++)pen('M'+(34+i*11)+' '+(154+i*1.5)+'v7M'+(301+i*9)+' '+(171-i*1.5)+'v7',1.4);
    pen('M18 237H392M39 273H354M31 281L38 277M348 281L355 277',1.1,rust);
  }
  function sections(){
    // Rib moulds seen end-on, with the centreline and building marks.
    pen('M-87 0H87M0 -16V98M-89 46H93M-78 83H80',1,rule);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      for(let i=0;i<7;i++){
        const x=68-i*7;
        pen('M'+x+' 0C'+(x+14)+' 54 '+(x-9)+' 61 0 83',i?1.1:2,ink,i?null:wash);
      }
      pen('M0 7H72M0 28H74M0 67H41',1,rust);
      c.restore();
    }
    pen('M-4 83H4V91H-4Z',1,ink,ink);
  }
  c.save();
  c.lineCap='round';c.lineJoin='round';
  if(wide){
    // The parchment is stretched to the width of an unfolded plan.
    c.scale(660/1110,1);
    place(135,122,.95,profile);
    place(234,468,1.05,sections);
    place(433,511,1.15,compass);
    pen('M126 119H987M123 616H985M547 104V628',1,rule);
    pen('M126 123H532M565 123H983M126 612H532M565 612H983M552 118V614',.8,pale);
    for(const x of [135,547,974])for(const y of [119,616])tick(x,y);
  }else{
    place(210,98,.56,profile);
    place(148,178,.83,compass);
    place(511,151,.64,sections);
    pen('M97 258H561M97 615H561',1,rule);
    for(const x of [103,557])for(const y of [258,615])tick(x,y);
  }
  c.restore();
}
