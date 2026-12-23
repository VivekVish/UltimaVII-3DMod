// Line drawings for the map. Keep the heraldry fixed to the cloth and
// render the city names separately so they stay sharp while zooming.
const tower=(x,y,roof=false)=>`<g transform="translate(${x} ${y})">
  <path fill="#eed298" d="M-4 0h8l1 13H-5Z"/>
  <path fill="#af8556" stroke="none" d="M1 .5h3l1 12H1Z"/>
  <path d="M-4 2h8M-1 5v2M2 5v2"/>
  ${roof?'<path fill="#8d3324" d="M-6 0l6-9 6 9Z"/>':'<path fill="#ebce91" d="M-5 0v-3h2v2h2v-2h2v2h2v-2h2v3Z"/>'}
</g>`;

export function settlement(name){
  const royal=name==='Castle Britannia'||name==='Britain';
  const spire=name==='Moonglow'||name==='Skara Brae'||name==='Cove';
  const hamlet=name==='Paws'||name==='Emp Village'||name==='Yew';
  const house=(x,y)=>`<g transform="translate(${x} ${y})"><path fill="#eed298" d="M-6 0H6v9H-6Z"/>
    <path fill="#943a2b" d="M-8 0l6-7h6l5 7Z"/><path d="M-4 4h2m2 4V3h3v5"/></g>`;
  const building=hamlet?house(-6,20)+house(6,23):spire?tower(-6,17,true)+tower(6,17,true)+tower(0,10,true):
    tower(0,12,royal)+tower(-9,17,royal)+tower(9,17,royal)+
    '<path fill="#e4c087" d="M-6 30V19h12v11Z"/><path fill="#502818" d="M-3 30v-4a3 3 0 0 1 6 0v4Z"/>';
  return `<svg viewBox="-19 -5 38 42" aria-hidden="true"><g stroke="#442315" stroke-width="1.5" stroke-linejoin="round" fill="none">
    ${royal?'<path fill="#8d3324" d="M0 3v-7l9 2-9 2Z"/>':''}${building}
    <path d="M-16 31h32M-8 33h16" stroke-linecap="round"/></g></svg>`;
}

export const sextantInk=`<svg viewBox="0 0 116 88" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">
 <g transform="rotate(-13 58 44)">
 <path d="M55 12 9 56a72 72 0 0 0 96 1L60 12Zm1 6L18 55a65 65 0 0 0 78 0L59 18Z" fill="currentColor" fill-opacity=".24" fill-rule="evenodd"/>
 <path d="M13 56a68 68 0 0 0 88 0M30 41q28 20 55-1M29 43q28 21 57-1M41 49l-5 8 2 8M75 48l4 8-3 9M51 54l-6 13M68 54l3 13"/>
 ${Array.from({length:31},(_,i)=>`<path transform="rotate(${(i-15)*2.62} 57 6)" d="M57 67v${i%5===0?6:3}" stroke-width=".9"/>`).join('')}
 <path fill="#212320" d="m55 14 4-1 9 65-6 1Z"/><circle cx="57" cy="13" r="6" fill="#171d1a"/><circle cx="57" cy="13" r="3"/>
 <path d="M50 11h-9v6h10M32 31v-7h10v10H32ZM37 24v-5M67 27l1-5 21 2-1 6ZM88 22l6 1-1 9-6-1ZM95 25l12 1v4L94 29M73 29v6h6v-6M60 75l12-2 1 6-12 2Z" fill="#22231d"/>
 <path stroke-width=".7" d="M33 27h7M33 30h7M90 24l-1 6M70 25l16 1M12 54l34-32M70 21l32 35"/>
 </g></svg>`;

// Loom edge, coloured warp, stitch holes and a braided gold ribbon. Draw
// once and retain the small framing strip when the chart moves underneath.
export function edging(canvas){
  const n=canvas.width=canvas.height=1536,c=canvas.getContext('2d');
  let state=17;
  const rand=()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296;
  const line=(x,y,a,b,color,width)=>{
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  };
  for(let side=0;side<4;side++){
    c.save();c.translate(n*.5,n*.5);c.rotate(side*Math.PI/2);c.translate(-n*.5,-n*.5);
    c.beginPath();c.moveTo(0,0);c.lineTo(n,0);c.lineTo(n-46,46);c.lineTo(46,46);c.closePath();
    c.clip();
    c.fillStyle='#c7a167';c.fillRect(0,6,n,40);
    c.fillStyle='#6e2f22';c.fillRect(0,13,n,19);
    for(let i=0;i<n;i+=1.5){
      line(i,1+rand()*6,i+rand()*3-1,46,rand()<.4?'#e4c99a75':'#46251756',1.1);
    }
    for(const y of [8,12,15,29,33,38,44]){
      line(0,y,n,y,'#472510c0',1.8);
      line(0,y+1.7,n,y+1.7,'#ffe5a990',1.7);
    }
    for(let x=0;x<n;x+=24){
      for(const sign of [-1,1]){
        line(x,22+sign*6,x+12,22-sign*6,'#e9c887',2.9);
        line(x+12,22-sign*6,x+24,22+sign*6,'#d39d56',2.9);
      }
      line(x+2,35,x+15,35,'#ffdd9d',2);
    }
    for(let i=0;i<9000;i++){
      c.fillStyle=rand()<.5?'#63211242':'#ffe5a536';
      c.fillRect(rand()*n,rand()*39+6,rand()*2+1,1);
    }
    c.restore();
  }
}
