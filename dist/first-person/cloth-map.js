import {vehiclePins} from './vehicle-pins.js';
import {playerPins} from './player-pins.js';
import {route,towns} from './atlas.js';
import {edging,settlement,sextantInk} from './cloth-ink.js';

const span=3072;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const same=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;

// Black Gate's sextant truncates each offset toward zero. In particular,
// the ten-tile cells at the observatory straddle both sides of zero.
export function sextantReading({x,y}){
  const lon=Math.trunc((x-933)/10),lat=Math.trunc((y-1134)/10);
  return Math.abs(lat)+'° '+(lat<0?'N':'S')+'   '+Math.abs(lon)+'° '+(lon<0?'W':'E');
}

export function courseReading(from,to){
  if(!from||!to)return '';
  const info=route(from,to);
  if(!info)return '';
  if(info.arrived)return 'Here';
  const compass=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  const heading=(360+info.bearing*180/Math.PI)%360;
  return info.distance+' tiles · '+String(Math.round(heading)%360).padStart(3,'0')+'° '+compass[Math.round(heading/22.5)%16];
}

// A normalised viewport keeps a point fixed under the wheel through
// zoom and makes click-to-tile independent of resolution and DPI.
export function chartView(){
  let left=0,top=0,zoom=1;
  function move(x,y){
    left=clamp(x,1-zoom,0);top=clamp(y,1-zoom,0);
  }
  return {
    get left(){return left;},get top(){return top;},get zoom(){return zoom;},
    move,
    project(p){return {x:left+p.x/span*zoom,y:top+p.y/span*zoom};},
    point(x,y){
      const tile=n=>clamp(Math.round(n/zoom*span),0,span-1);
      return {x:tile(x-left),y:tile(y-top),name:'Waypoint'};
    },
    magnify(factor,x=.5,y=.5){
      const prev=zoom;zoom=clamp(zoom*factor,1,8);
      move(x-(x-left)*zoom/prev,y-(y-top)*zoom/prev);
    },
    center(p,level){
      zoom=clamp(level,1,8);
      move(.5-p.x/span*zoom,.5-p.y/span*zoom);
    }
  };
}

export function createClothMap(finish,rustle){
  const dialog=document.createElement('dialog');
  dialog.id='clothMap';
  dialog.setAttribute('aria-label','Cloth map of Britannia');
  dialog.innerHTML=`
    <div class="linen">
      <div class="cloth-field" role="group" aria-label="Map of Britannia">
        <canvas class="cloth-terrain"></canvas>
        <svg class="cloth-course" viewBox="0 0 1000 1000" aria-hidden="true"><line/></svg>
        <div class="cloth-townships"></div>
        <div class="cloth-pin" aria-hidden="true"></div>
        <div class="cloth-fix" role="img" aria-label="Your position"></div>
        <span class="cloth-loading">Unfolding the map…</span>
      </div>
      <canvas class="cloth-hem" aria-hidden="true"></canvas>
    </div>
    <section class="cloth-legend">
      <header><small>Cloth map</small><h2>Britannia</h2></header>
      <div class="cloth-reading">${sextantInk}
        <div><small>Sextant</small><p></p></div>
        <button type="button" data-act="locate">Find me</button>
      </div>
      <div class="cloth-mark" aria-live="polite">
        <small>Destination</small><strong></strong><p></p>
        <button type="button" data-act="atlas">View in atlas <kbd>M</kbd></button>
        <button type="button" data-act="mark"></button>
      </div>
      <div class="cloth-scale">
        <div>
          <button type="button" data-act="out" aria-label="Zoom out">−</button>
          <button type="button" data-act="fit" aria-label="Fit whole map" title="Fit whole map · Home">100%</button>
          <button type="button" data-act="in" aria-label="Zoom in">+</button>
        </div>
        <p>Scroll to zoom · Drag to pan</p>
      </div>
      <button class="gold" type="button" data-act="close" autofocus>Close <kbd>Esc</kbd></button>
    </section>`;
  document.body.append(dialog);
  const get=s=>dialog.querySelector(s),button=key=>get('[data-act="'+key+'"]');
  const field=get('.cloth-field'),canvas=get('.cloth-terrain'),marker=get('.cloth-pin');
  const course=get('.cloth-course line');
  const you=get('.cloth-fix'),controls=get('.cloth-mark'),view=chartView();
  const transport=vehiclePins(field,choose);
  const drawPlayers=playerPins(field);
  let players=[],unwatch;
  let sent=false,drag,selected,here,atlas,base,painted=false,stitched=false;
  const destination=()=>here?atlas.destination:atlas.manual;
  const labels=towns.map(t=>{
    const button=document.createElement('button');
    button.type='button';
    button.className=t.side===1?'east':'west';
    button.innerHTML=settlement(t.name)+'<span></span>';
    button.querySelector('span').textContent=t.name;
    button.onclick=()=>choose(t);
    get('.cloth-townships').append(button);
    return button;
  });
  function place(el,p,border=0){
    if(!p){el.hidden=true;return;}
    const {x,y}=view.project(p);
    el.hidden=x<0||x>1||y<0||y>1;
    if(el.hidden)return;
    el.style.left=x*100+'%';el.style.top=y*100+'%';
    if(border)el.classList.toggle('west',x>1-border||x>border&&p.side<0);
  }
  function layout(){
    canvas.style.width=view.zoom*100+'%';
    canvas.style.left=view.left*100+'%';canvas.style.top=view.top*100+'%';
    place(you,here);place(marker,selected);
    course.style.display=here&&selected?'':'none';
    if(here&&selected){
      const from=view.project(here),to=view.project(selected);
      for(const [key,value] of Object.entries({x1:from.x,y1:from.y,x2:to.x,y2:to.y}))
        course.setAttribute(key,value*1000);
    }
    marker.classList.toggle('set',same(destination(),selected));
    labels.forEach((el,i)=>{
      const town=towns[i];
      place(el,town,.12+town.name.length*.011);
      el.setAttribute('aria-pressed',String(same(town,selected)));
    });
    button('fit').textContent=Math.round(view.zoom*100)+'%';
    button('out').disabled=view.zoom<=1;
    button('in').disabled=view.zoom>=8;
    transport.layout(view.project,[you,marker,...labels],selected);
    drawPlayers(players,view.project);
  }
  new ResizeObserver(()=>{if(dialog.open)layout();}).observe(field);
  function choose(point){
    selected=point;
    const marked=same(destination(),point);
    controls.querySelector('strong').textContent=point?.parked?point.name+' · Empty':point?.name??'No marker';
    controls.querySelector('p').textContent=courseReading(here,point)||
      (!point?'Choose a town or a point on the map.':marked?'Marked on the map.':'Mark this point on the map.');
    button('atlas').hidden=!marked;
    button('mark').hidden=!point;
    button('mark').textContent=marked?'Clear marker':'Set waypoint';
    layout();
  }
  button('mark').onclick=()=>{
    if(!selected)return;
    const next=same(destination(),selected)?null:selected;
    atlas.markSurface(next);
    choose(next);
  };
  function zoom(factor,x,y){view.magnify(factor,x,y);layout();}
  button('in').onclick=()=>zoom(1.6);
  button('out').onclick=()=>zoom(1/1.6);
  button('fit').onclick=()=>zoom(1/view.zoom);
  button('locate').onclick=()=>{if(here){view.center(here,Math.max(3,view.zoom));layout();}};
  const local=e=>{
    const r=field.getBoundingClientRect();
    return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];
  };
  field.onwheel=e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-140,140)*.0028),...local(e));
  };
  field.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||e.target.closest('button'))return;
    const [x,y]=local(e);
    drag={x,y,left:view.left,top:view.top,pointer:e.pointerId};
    field.setPointerCapture(e.pointerId);
  };
  field.onpointermove=e=>{
    if(drag?.pointer!==e.pointerId)return;
    const [x,y]=local(e),dx=x-drag.x,dy=y-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)*field.clientWidth<5)return;
    field.classList.add('moving');drag.moved=true;
    view.move(drag.left+dx,drag.top+dy);layout();
  };
  function drop(){drag=null;field.classList.remove('moving');}
  field.onpointercancel=field.onlostpointercapture=drop;
  field.onpointerup=e=>{
    if(drag?.pointer!==e.pointerId)return;
    if(!drag.moved)choose(view.point(...local(e)));
    drop();
  };
  function done(action){
    if(sent||!dialog.open)return;
    sent=true;finish(action);
  }
  button('atlas').onclick=()=>done('atlas');
  dialog.oncancel=e=>{e.preventDefault();done();};
  button('close').onclick=()=>done();
  window.addEventListener('keydown',e=>{
    if(!dialog.open||e.ctrlKey||e.metaKey||e.altKey)return;
    e.stopImmediatePropagation();
    if(e.code==='Tab'||e.code==='Enter'&&e.target.closest('button'))return;
    e.preventDefault();
    if(sent)return;
    if(e.code.startsWith('Arrow')){
      const dx=Number(e.code==='ArrowLeft')-Number(e.code==='ArrowRight');
      const dy=Number(e.code==='ArrowUp')-Number(e.code==='ArrowDown');
      view.move(view.left+dx*.12,view.top+dy*.12);layout();
    }else if(!e.repeat){
      if(['Equal','NumpadAdd'].includes(e.code))zoom(1.6);
      else if(['Minus','NumpadSubtract'].includes(e.code))zoom(1/1.6);
      else if(e.code==='Home')button('fit').click();
      else if(e.code==='F5')done('save');
      else if(e.code==='KeyM')done('atlas');
      else if(e.code==='KeyJ')done('local');
      else if(['Space','Escape','Enter','KeyE'].includes(e.code))done();
    }
  },true);
  function paint(){
    if(painted)return;
    canvas.width=canvas.height=base.width;
    canvas.getContext('2d',{alpha:false}).drawImage(base,0,0);
    get('.cloth-loading').hidden=true;
    painted=true;
  }
  return {
    get open(){return dialog.open;},
    show(map,x,y,sextant){
      atlas=map;sent=false;
      here=sextant&&x>=0&&y>=0?{x,y}:null;
      const reading=get('.cloth-reading p');
      reading.textContent=here?sextantReading(here):sextant?'Step outside to get a reading.':'Carry a sextant to see your position outdoors.';
      button('locate').hidden=!here;
      if(!stitched){edging(get('.cloth-hem'));stitched=true;}
      base=atlas.plate();
      if(base.hasAttribute('aria-busy'))base.addEventListener('charted',paint,{once:true});
      else paint();
      view.magnify(1/view.zoom);
      transport.refresh(atlas.vehiclePoints());
      choose(destination());
      dialog.showModal();
      unwatch?.();
      unwatch=atlas.watchPlayers?.((next,aboard,changed)=>{
        players=next;
        if(changed){
          const points=atlas.vehiclePoints();
          transport.refresh(points);
          if(selected?.parked)selected=points.find(p=>p.parked&&p.id===selected.id)??destination();
        }
        if(here&&aboard&&!same(here,aboard)){
          here={x:aboard.x,y:aboard.y};
          reading.textContent=sextantReading(here);
          choose(selected);
        }else if(changed)choose(selected);
        else drawPlayers(players,view.project);
      });
      rustle();
    },
    dismiss(){unwatch?.();players=[];drop();dialog.close();}
  };
}
