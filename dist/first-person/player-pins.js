import {vehicleLabel} from './vehicle-markers.js';

// The map and the Orb use the same colours for each seat in the room.
export const playerColors=['#ffd586','#8ce9cb','#c4bdff','#ffaba4'];
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const name=p=>(p.slot?'P'+(p.slot+1):'Host')+' · '+p.name;

// One moving marker per vehicle, even if every traveller is sitting
// aboard it. List its pilot first and keep each seat's own colour.
export function partyMarkers(players,vehicles,viewer,place){
  const riding=new Set(),markers=[];
  for(const vehicle of vehicles){
    const {crew,pilot}=vehicle;
    if(!crew?.length)continue;
    const rows=[];
    for(const p of crew){
      riding.add(p.slot);
      const steering=p.slot===pilot;
      const text=(steering?'Pilot':'Passenger')+' · '+name(p)+(p.slot===viewer?' (you)':'');
      const row={text,color:playerColors[p.slot]};
      if(steering)rows.unshift(row);
      else rows.push(row);
    }
    markers.push({...vehicle,slot:pilot,label:vehicleLabel(vehicle,vehicles),rows,place:place(vehicle)});
  }
  for(const p of players)if(!riding.has(p.slot))markers.push({...p,label:name(p),place:place(p)});
  return markers;
}

// Keep labels inside the sheet, even if all the players share a single
// pixel on the world map. The leader still ends at their exact position.
function labelBox(x,y,w,h,size,occupied){
  const gap=h+4;
  let best,score=Infinity;
  for(const row of [0,-1,1,-1.5,1.5,-2,2,-2.5,2.5,-3,3]){
    for(const offset of row?[13,-w-13,-w/2,36,-w-36]:[13,-w-13]){
      const l=clamp(x+offset,4,size-w-4),t=clamp(y-h/2+row*gap,4,size-h-4);
      const r=l+w,b=t+h;
      let cost=Math.hypot(x-clamp(x,l,r),y-clamp(y,t,b));
      for(const box of occupied){
        if(l<box.r+3&&r>box.l-3&&t<box.b+3&&b>box.t-3)cost+=box.penalty;
      }
      if(cost<score){best={l,t,r,b,penalty:10000};score=cost;}
    }
  }
  occupied.push(best);
  return best;
}

// A separate overlay means movement never rebuilds terrain, re-plans
// routes, reveals unexplored passage tiles or changes a player's own pins.
export function playerPins(field){
  const canvas=document.createElement('canvas');
  canvas.className='player-pins';
  canvas.setAttribute('role','img');
  canvas.hidden=true;
  field.append(canvas);
  return function draw(players,project,below=false){
    canvas.hidden=!players.length;
    if(canvas.hidden){canvas.removeAttribute('aria-label');canvas.paintPlayers=null;return;}
    canvas.setAttribute('aria-label',players.map(p=>[p.label,...(p.rows??[]).map(row=>row.text),p.place].join(' · ')).join(', '));
    // In DirectX the landmark hit boxes become available only during
    // the UI pass. Compose on that surface, after its other labels.
    if('nativeImage' in canvas){
      canvas.paintPlayers=(g,size)=>paint(g,size,players,project,below);
      return;
    }
    const size=field.clientWidth;
    if(!size)return;
    const resolution=Math.round(size*Math.min(2,window.devicePixelRatio||1));
    if(canvas.width!==resolution||canvas.height!==resolution)canvas.width=canvas.height=resolution;
    const g=canvas.getContext('2d');
    g.clearRect(0,0,resolution,resolution);
    g.save();
    g.scale(resolution/size,resolution/size);
    paint(g,size,players,project,below);
    g.restore();
  };
  function paint(g,size,players,project,below){
    const px=clamp(size*.022,12,18);
    const occupied=[];
    const bounds=field.getBoundingClientRect();
    for(const el of field.querySelectorAll('#you,#pin,.cloth-fix,.cloth-pin,button,button.board span')){
      if(el.closest('[hidden]'))continue;
      const r=el.getBoundingClientRect();
      if(!r.width)continue;
      occupied.push({l:r.left-bounds.left,r:r.right-bounds.left,t:r.top-bounds.top,b:r.bottom-bounds.top,
        self:el.matches('#you,.cloth-fix'),penalty:el.matches('#you,#pin,.cloth-fix,.cloth-pin')?400:80});
    }
    const marks=players.map(player=>{
      const p=project(player);
      const dx=(p.x-.5)*size,dy=(p.y-.5)*size;
      const ratio=Math.max(1,Math.abs(dx)/(size/2-11),Math.abs(dy)/(size/2-11));
      const x=size/2+dx/ratio,y=size/2+dy/ratio;
      const together=occupied.some(r=>r.self&&x>=r.l&&x<=r.r&&y>=r.t&&y<=r.b);
      occupied.push({l:x-8,t:y-8,r:x+8,b:y+8,penalty:500});
      return {player,x,y,dx,dy,together,edge:ratio>1,color:playerColors[player.slot]};
    });
    g.textAlign='center';g.textBaseline='middle';
    const title='bold '+px+'px Georgia,serif',detail=(px-1)+'px Georgia,serif';
    for(const mark of marks){
      const {player,x,y,edge,color}=mark;
      const sub=edge||player.map||!!player.dungeon!==below?player.place:'';
      g.font=title;
      const nameWidth=g.measureText(player.label).width;
      g.font=detail;
      const rows=player.rows?[...player.rows]:[];
      if(sub)rows.push({text:sub,color:'#fff4dc'});
      const width=Math.min(size*.56,Math.max(nameWidth,...rows.map(r=>g.measureText(r.text).width))+18);
      const height=px+9+rows.length*(px+2);
      const box=labelBox(x,y,width,height,size,occupied);
      Object.assign(mark,{box,rows,width,height});
      const endX=clamp(x,box.l,box.r),endY=clamp(y,box.t,box.b);
      const inset=mark.together?Math.min(1,10/Math.hypot(endX-x,endY-y)):0;
      g.beginPath();g.moveTo(x+(endX-x)*inset,y+(endY-y)*inset);g.lineTo(endX,endY);
      g.lineWidth=3;g.strokeStyle='#071419';g.stroke();
      g.lineWidth=1.25;g.strokeStyle=color;g.stroke();
    }
    for(const {x,y,dx,dy,edge,together,color,player} of marks){
      if(together)continue;
      g.save();g.translate(x,y);g.beginPath();
      if(edge){
        g.rotate(Math.atan2(dy,dx));
        g.moveTo(8,0);g.lineTo(-6,-7);g.lineTo(-3,0);g.lineTo(-6,7);g.closePath();
      }else if(player.rows){
        g.rotate(Math.PI/4);
        g.rect(-5,-5,10,10);
      }else g.arc(0,0,5,0,Math.PI*2);
      g.fillStyle=color;g.fill();g.lineWidth=2;g.strokeStyle='#061820';g.stroke();
      g.restore();
    }
    for(const {player,color,box:{l,t},rows,width,height} of marks){
      g.fillStyle='#071a21ef';g.fillRect(l,t,width,height);
      g.strokeStyle=color;g.lineWidth=1;g.strokeRect(l,t,width,height);
      g.fillStyle=color;g.font=title;
      g.fillText(player.label,l+width/2,t+(px+9)/2,width-12);
      g.font=detail;
      for(const [i,row] of rows.entries()){
        g.fillStyle=row.color;
        g.fillText(row.text,l+width/2,t+(px+9)/2+(i+1)*(px+2),width-12);
      }
    }
  }
}
