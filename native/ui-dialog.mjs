// Paint the live control tree into one native overlay. The buttons retain
// their original handlers, access checks and game-specific keyboard logic.
const gold='#efca87',ivory='#fff0ce',muted='#c7c6b7';
const clean=s=>s.replace(/\s+/g,' ').trim();
const caption=el=>{
  if(el.matches('#saves [data-action="exit"]'))return 'Save and exit game';
  if(el.classList.contains('inv-slot'))return el.getAttribute('aria-label')||'';
  if(el.classList.contains('save-row'))return [...el.querySelectorAll('b,small')].map(item=>item.textContent).join('   ·   ');
  if(el.classList.contains('journal-row'))return [...el.children].map(item=>item.textContent).join('   ·   ');
  if(el.parentElement?.classList.contains('company-supplies'))return el.title.split(' · ').slice(0,2).join(' ');
  if(el.parentElement?.classList.contains('company-members')){
    const [name,hp,food]=el.children;
    return [...name.childNodes].map(n=>n.textContent).join('  ')+'    ·    '+hp.title+'    ·    '+(food.title||'—');
  }
  return clean(el.textContent)||el.getAttribute('aria-label')||el.title||'';
};

function paintChart({g,hit,text,diamond,box,scale},map,x,y,size){
  box(x-2,y-2,size+4,size+4);
  hit(map,x,y,size,size);
  const coordinate=(val)=>val.endsWith('%')?parseFloat(val)*size/100:(parseFloat(val)||0)/scale;
  g.save();
  g.beginPath();g.rect(x,y,size,size);g.clip();
  for(const el of map.querySelectorAll('canvas,button,#pin,#you,.cloth-fix,.cloth-pin')){
    if(el.closest('[hidden]'))continue;
    const left=x+coordinate(el.style.left),top=y+coordinate(el.style.top);
    if(el.tagName==='CANVAS'){
      const width=coordinate(el.style.width)||size;
      g.drawImage(el.nativeImage,left,top,width,width);
    }else if(el.tagName==='BUTTON'){
      const label=caption(el);
      if(!label||left<x||left>x+size||top<y||top>y+size)continue;
      const w=Math.min(123,13+label.length*6.8);
      box(left-w/2,top-10,w,20,'#271c15ca',null);
      text(label,left,top,13,ivory,w-4);
      hit(el,left-w/2,top-10,w,20);
    }else diamond(left,top,6,el.id==='you'||el.classList.contains('cloth-fix')?'#88ffff':'#ff7337');
  }
  g.restore();
}

export function paintDialog(ui){
  const {g,W,H,dialog:d,scale,scrollY,box,button,text,lines,hit}=ui;
  const w=Math.min(1130,W-68),x=(W-w)/2,top=28,bottom=H-top;
  const left=x+25,width=w-50,start=top+68,end=bottom-42;
  const heading=d.querySelector('h2')?.textContent.trim()||d.getAttribute('aria-label')||'Britannia';
  box(0,0,W,H,'#02090e88',null);
  box(x,top,w,bottom-top,'#08161bfa');
  box(x+6,top+6,w-12,bottom-top-12,null,'#a9885160');
  text(heading.toUpperCase(),left,top+35,24,gold,width-170,'left');
  text('Esc   Return',x+w-28,top+35,15,muted,150,'right');
  hit(d,x,top,w,bottom-top);
  let deepest=end;
  g.save();g.beginPath();g.rect(left,start,width,end-start);g.clip();
  function column(elements,l,size){
    let y=start-scrollY;
    function row(value,style='normal'){
      const heading=style==='heading',dt=style==='dt',font=heading?18:15;
      if(!value)return;
      if(heading)y+=5;
      for(const line of lines(value,size-10,font)){
        text(line,l+3,y+10,font,heading||dt?gold:ivory,size-6,'left',dt);
        y+=heading?25:21;
      }
      y+=dt?0:5;
    }
    function control(el){
      const label=el.closest('label');
      const title=label?clean([...label.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ')):'';
      const key=title||el.getAttribute('aria-label')||el.placeholder||'';
      if(el.type==='checkbox'||el.type==='radio'){
        button(el,l,y,size,32,(el.checked?'✓   ':'')+key,el.checked,start,end);
      }else if(el.type==='range'){
        const fraction=(Number(el.value)-Number(el.min))/(Number(el.max)-Number(el.min));
        text(key,l,y+12,15,ivory,size-47,'left');
        text(el.value,l+size,y+12,15,gold,40,'right');
        box(l,y+26,size,4,'#755d3b',null);
        box(l,y+26,size*fraction,4,gold,null);
        hit(el,l,y,size,33,start,end);
      }else if(el.tagName==='SELECT'){
        button(el,l,y,size,32,key+'   ·   '+(el.selectedOptions[0]?.textContent||el.value)+'   ›',false,start,end);
      }else{
        const active=document.activeElement===el;
        box(l,y,size,32,'#031015',active?gold:'#66553b');
        text(el.value+(active?'│':'')||key,l+9,y+16,15,active?gold:ivory,size-18,'left');
        hit(el,l,y,size,32,start,end);
      }
      y+=39;
    }
    function visit(el){
      if(!el||el.hidden||el.inert||el.nodeName==='svg'||el.nodeName==='SVG'||el.nodeName==='H2')return;
      if(el.nodeType===3)return row(clean(el.textContent));
      if(el.nodeType!==1)return;
      if(el.id==='save-question'&&el.textContent==='Return to the title screen?')return row('Save and exit the game?','heading');
      if(el.tagName==='IMG'){
        if(el.nativeImage){
          const w=Math.min(345,size),h=w*9/16;
          g.drawImage(el.nativeImage,l,y,w,h);
          y+=h+10;
        }
        return;
      }
      if(el.matches('.company-head'))return row('Travellers','heading');
      if(el.matches('.inv-hint'))return row('Ctrl-click to select items. Shift-click for a range.');
      if(el.matches('dl.inv-stats')){
        for(const dt of el.querySelectorAll('dt'))row(dt.textContent+'   '+(dt.nextElementSibling?.textContent??''));
        return;
      }
      if(el.matches('input,select,textarea'))return control(el);
      if(el.matches('label')&&el.querySelector('input,select,textarea'))return control(el.querySelector('input,select,textarea'));
      if(el.matches('button,[role=button]')){
        const label=caption(el),selected=el.classList.contains('selected')||el.getAttribute('aria-selected')==='true';
        button(el,l,y,size,32,label,selected,start,end);
        y+=38;return;
      }
      if(el.tagName==='CANVAS'){
        if(el.getAttribute('aria-hidden')==='true'||el.id==='world')return;
        const h=Math.min(220,size*el.height/el.width);
        const w=Math.min(size,h*el.width/el.height);
        g.drawImage(el.nativeImage,l+(size-w)/2,y,w,h);
        hit(el,l+(size-w)/2,y,w,h,start,end);
        y+=h+7;return;
      }
      if(!el.children.length||el.matches('p,dl>dt,dl>dd,h3,h4,strong,small,legend')){
        return row(clean(el.textContent),el.matches('h3,h4,legend')?'heading':el.tagName==='DT'?'dt':'normal');
      }
      const children=[...el.children].filter(child=>!child.hidden);
      if(children.length>1&&children.every(c=>c.tagName==='BUTTON')&&!el.matches('.save-rows,.journal-list,.company-members')){
        const count=Math.min(children.length,Math.max(1,Math.floor(size/124)));
        const col=(size+5)/count;
        children.forEach((b,i)=>{
          button(b,l+col*(i%count),y+38*Math.floor(i/count),col-5,32,caption(b),b.classList.contains('selected'),start,end);
        });
        y+=Math.ceil(children.length/count)*38;
        return;
      }
      for(const child of el.childNodes)visit(child);
    }
    for(const e of elements)visit(e);
    deepest=Math.max(deepest,y+scrollY);
  }
  const pick=selectors=>selectors.split(',').map(selector=>d.querySelector(selector));
  const split=(first,second,ratio=.5)=>{
    const a=(width-28)*ratio;
    column(pick(first),left,a);
    column(pick(second),left+a+28,width-a-28);
  };
  if(d.id==='atlas'||d.id==='clothMap'){
    const size=Math.min(width*.63,end-start);
    paintChart(ui,d.querySelector('#chart,.cloth-field'),left,start,size);
    column(pick('section'),left+size+25,width-size-25);
  }else if(d.id==='help')split('.guide','.options,.help-actions',.61);
  else if(d.id==='company')split('.company-left','.company-time',.61);
  else if(d.id==='journal')split('nav,.journal-index','.journal-page,footer',.4);
  else if(d.classList.contains('grimoire'))split('.circle-pages,.spell-index,.spell-help','.caster-level,.caster-mana,.spell-detail,.spell-actions');
  else if(d.id==='saves'&&d.querySelector('.save-check').hidden)split('.save-index','.save-detail,footer',.42);
  else if(d.classList.contains('loot-window'))split('.loot-source,.loot-status','.loot-player');
  else if(d.classList.contains('inventory'))split('.inv-party,.inv-pack,.inv-equipment','.inv-profile h3,.inv-mass,.inv-details,.inv-footer,.inv-stats',.55);
  else column([...d.children],left+width*.16,width*.68);
  g.restore();
  const max=deepest-end;
  if(max>0){
    text('Scroll   ·   PgUp / PgDn',left,bottom-24,14,muted,width,'left');
    box(left+width-120,bottom-25,120,3,'#664f2e',null);
    box(left+width-120+Math.min(1,scrollY/max)*98,bottom-27,22,7,gold,null);
  }
  return max;
}
