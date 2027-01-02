const symbols={
  ship:'<path stroke="none" d="M11 2Q6 7 5 14h6zM13 4l7 10h-7zM2 16h20l-5 4H7z"/>',
  cart:'<path d="M3 6h14l-2 8H5zM16 11l6-2"/><circle cx="7" cy="18" r="2.3"/><circle cx="15" cy="18" r="2.3"/>',
  carpet:'<g transform="rotate(-25 12 12)"><path d="M2 7h20v10H2zM5 7v10M19 7v10"/><path d="m12 9 4 3-4 3-4-3z"/></g>'
};
const offsets=[[0,0],[0,-28],[0,28],[28,0],[-28,0],[26,-26],[-26,-26],[26,26],[-26,26]];
export function vehicleIcon(kind){
  return '<svg viewBox="0 0 24 24" aria-hidden="true">'+symbols[kind]+'</svg>';
}

// Both maps have clickable landmarks. If the vehicle would cover one, or
// the party is still on deck, leave a fine leader to its exact position.
export function vehiclePins(field,choose){
  let pins=[];
  return {
    refresh(points){
      for(const {button} of pins)button.remove();
      pins=points.map(point=>{
        const {name,kind}=point,button=document.createElement('button');
        button.type='button';
        button.className='vehicle '+kind;
        button.title=name;
        if(kind==='carpet'&&field.id==='chart')button.id='rugMarker';
        button.setAttribute('aria-label',kind==='carpet'?'Parked flying carpet':kind==='ship'?'Ship · '+name:name);
        button.innerHTML=vehicleIcon(kind);
        if(point.parked){
          button.dataset.parked=point.id;
          button.title=name+' · Empty';
          button.setAttribute('aria-label',button.getAttribute('aria-label')+' · Empty');
          // The map overlay lays out the caption after both player names
          // and landmarks. Its entire rectangle activates the same pin.
          const caption=document.createElement('span');
          caption.className='vehicle-caption';
          caption.setAttribute('aria-hidden','true');
          button.append(caption);
        }
        button.onclick=()=>choose(point);
        field.append(button);
        return {button,point};
      });
    },
    layout(project,landmarks,selected,hide=false){
      if(!pins.length)return;
      const {left,top,width,height}=field.getBoundingClientRect();
      const occupied=landmarks.filter(el=>!el.hidden).map(el=>el.getBoundingClientRect());
      for(const {button,point} of pins){
        const {x,y}=project(point);
        button.hidden=hide||x<0||y<0||x>1||y>1;
        if(button.hidden)continue;
        const cx=left+x*width,cy=top+y*height;
        const [dx,dy]=offsets.find(([u,v])=>{
          const a=cx+u,b=cy+v;
          return a>=left+13&&b>=top+13&&a<=left+width-13&&b<=top+height-13&&
            !occupied.some(r=>a>r.left-14&&a<r.right+14&&b>r.top-14&&b<r.bottom+14);
        })??[0,0];
        occupied.push({left:cx+dx-13,top:cy+dy-13,right:cx+dx+13,bottom:cy+dy+13});
        button.style.left=x*100+'%';
        button.style.top=y*100+'%';
        button.style.translate=dx+'px '+dy+'px';
        button.style.setProperty('--length',Math.hypot(dx,dy)+'px');
        button.style.setProperty('--angle',Math.atan2(-dy,-dx)+'rad');
        button.setAttribute('aria-pressed',String(point.x===selected?.x&&point.y===selected?.y));
      }
    }
  };
}
