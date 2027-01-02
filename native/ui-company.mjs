// Reproduce party.css from the state and controls created by party.js.
// Use the game's own dial art, health and ration data, sprites and callbacks.
import {Path2D} from '@napi-rs/canvas';
import {chrome,clamp,system,gold,ivory,read} from './ui-chrome.mjs';

const edge='#daba7e42',muted='#c0ccbf',hp='#e4775f',wheat='#daba73';
const skew=-Math.tan(22*Math.PI/180);
const fraction=bar=>clamp(0,parseFloat(bar.style.getPropertyValue('--amount'))/100||0,1);

function meter({g,rect},bar,x,y,width,tone){
  g.save();g.translate(x,y-2.5);g.transform(1,0,skew,1,0,0);
  rect(-1,-1,width+2,7,'#d8c7a760');
  rect(0,0,width,5,'#0c1419db');
  rect(0,0,width*fraction(bar),5,tone);
  g.restore();
}

export function paintCompanyHud(ui){
  const {g,W,H,hit}=ui;
  const hud=document.getElementById('hud');
  const strip=hud.querySelector('.company-strip'),waiting=hud.querySelector('.time-lapse');
  const {rect,label,measure,gradient,key,hover}=chrome(ui);
  if(waiting&&!waiting.hidden){
    const title=waiting.textContent,w=Math.min(W,measure(title,22.4)+112);
    rect((W-w)/2,H*.3,w,50,gradient((W-w)/2,0,(W+w)/2,0,
      '#08141900',[.18,'#081419ca'],[.82,'#081419ca'],'#08141900'));
    label(title,W/2,H*.3+25,22.4,ivory,w-28,'center');
  }
  if(!strip||strip.hidden)return;
  const compact=H<=550,hotkey=strip.querySelector('button');
  const x=W*.03,y=H*.96-(compact?34:45),w=clamp(154,W*.16,240),size=compact?12:14;
  const inner=w-1.5*size,left=x+.6*size;
  const people=[...strip.firstElementChild.children].map(row=>({
    row,status:read(row.querySelector('small')),critical:row.classList.contains('critical')
  }));
  const natural=people.reduce((sum,p)=>sum+size*(p.status?3.6:2.35)+5,size*(hotkey.hidden?.5:2.25));
  const scale=Math.min(1,(y-10)/natural);
  const top=y-natural*scale;
  g.save();g.translate(0,top);g.scale(1,scale);
  rect(x,0,w,natural,gradient(x,0,x+w,0,'#02090ec4',[.68,'#040a12a1'],'#040a1200'));
  let t=.64*size;
  for(const {row,status,critical} of people){
    const tone=critical?'#ffb29b':ivory,cy=t+size*.6;
    const index=read(row.querySelector('kbd'));
    const start=index?key(index,left,cy)+left+4:left;
    const value=read(row.querySelector('span')),amount=measure(value,12,'',system);
    label(read(row.querySelector('strong')),start,cy,size*1.1,tone,inner-amount-5-(start-left));
    label(value,left+inner,cy,12,tone,amount+2,'right','',system);
    t+=1.65*size;
    if(status){
      label(status,left,t+size*.42,size*.85,'#ffda93',inner);
      t+=size*1.25;
    }
    meter({g,rect},row.querySelector('.company-meter'),left,t+2.5,inner,critical?'#ff6149':'#df7662');
    t+=5+size*.7;
  }
  if(!hotkey.hidden){
    const cy=t+size*.6,used=key(read(hotkey.querySelector('kbd')),left,cy);
    label(hotkey.lastChild.textContent.trim(),left+used+4,cy,.94*size,hover(hotkey)?'white':gold);
    hit(hotkey,left,top+(cy-12)*scale,used+50,24*scale);
  }
  g.restore();
}

function icon(ui,el,cx,cy,size){
  const {g,label}=ui;
  const canvas=el.querySelector('canvas');
  if(!canvas){
    label(read(el.querySelector('.inv-missing')),cx,cy,size/2,gold,size,'center');
    return;
  }
  const side=canvas.matches('.inv-model')?size:size*.85;
  const k=side/Math.max(canvas.width,canvas.height);
  g.save();g.imageSmoothingEnabled=canvas.matches('.inv-model');
  g.drawImage(canvas.nativeImage,cx-canvas.width*k/2,cy-canvas.height*k/2,canvas.width*k,canvas.height*k);
  g.restore();
}

function dial(ui,cx,cy,diameter){
  const {g,find,W,H,label}=ui;
  const color='#d2b272',base=H<=550?11:clamp(12,W*.0125,16);
  g.save();g.translate(cx,cy);g.scale(diameter/188,diameter/188);
  function draw(el){
    g.save();
    const attr=k=>el.getAttribute(k);
    const transform=el.style.transform||attr('transform');
    if(transform)g.rotate(Number(transform.match(/rotate\(([-+.\de]+)/)?.[1]||0)*Math.PI/180);
    if(el.classList.contains('day-then')){g.shadowBlur=6;g.shadowColor='#ffa744';}
    if(attr('fill'))g.fillStyle=attr('fill')==='none'?'transparent':attr('fill');
    if(attr('opacity'))g.globalAlpha*=Number(attr('opacity'));
    if(attr('stroke'))g.strokeStyle=attr('stroke')==='currentColor'?color:attr('stroke');
    if(attr('stroke-width'))g.lineWidth=Number(attr('stroke-width'));
    if(attr('d')||attr('r')){
      const shape=new Path2D(attr('d')||'');
      if(attr('r'))shape.arc(0,Number(attr('cy')),Number(attr('r')),0,2*Math.PI);
      g.fill(shape);g.stroke(shape);
    }
    for(const child of el.children)draw(child);
    g.restore();
  }
  draw(find('.day-ring'));
  g.restore();
  const inner=diameter*.66;
  label(read(find('.company-dial small')).toUpperCase(),cx,cy-base*1.9,base*.72,gold,inner,
    'center','',system,base*.08);
  label(read(find('.company-dial output')),cx,cy,base*2,ivory,inner,'center');
  label(read(find('.company-dial span')),cx,cy+base*1.9,base*.95,'#d2d8cb',inner,'center');
}

function gauge(ui,el,x,y,width){
  const {g,W,size,label,measure,stacked}=ui;
  const px=size*(W<=800?.8:.73);
  if(!el.classList.contains('company-stat')){
    label(read(el),x,y,size,ivory,width);
    return;
  }
  const tone=el.classList.contains('heart')?hp:wheat;
  const value=el.lastChild.textContent,valueW=measure(value,px,'500',system);
  if(W>800){
    const side=px*1.16;
    g.save();g.translate(x,y-side/2);g.scale(side/24,side/24);
    g.strokeStyle=tone;g.lineJoin='round';g.lineCap='round';g.lineWidth=1.45;
    g.stroke(new Path2D(el.querySelector('path').getAttribute('d')));
    g.restore();
    x+=side+px*.52;width-=side+px*.52;
  }
  if(!stacked&&width>valueW+px*1.25){
    meter(ui,el.querySelector('i'),x,y,width-valueW-px*.52,tone);
  }
  label(value,x+(stacked?0:width),y,px,ivory,width,stacked?'left':'right','500',system);
}

function people(ui,x,y,width,available,measureOnly=false){
  const {size:s,W,H,stacked,find,label,gradient,rect,key,scroll,hover,focus,wrap}=ui;
  const group=find('.company-members');
  const roster=[...group.children],gap=W<=800?.6*s:s;
  const pad=.65*s+1,unit=(width-4-2*gap-2*pad)/3.16;
  const first=x+2+pad,second=first+1.16*unit+gap,third=second+unit+gap;
  const heading=find('.company-head');
  if(!measureOnly)[...heading.children].forEach((el,i)=>label(read(el).toUpperCase(),[first,second,third][i],y+s*.5,
    s*.72,gold,unit,'left','',system,s*.08));
  y+=s*1.84;
  let extent=2;
  const rows=roster.map(el=>{
    const title=el.firstElementChild,code=read(title.querySelector('kbd'));
    const name=title.childNodes[1].textContent;
    const status=read(title.querySelector('small'));
    const lines=status?wrap(status,unit*1.16,s*.78,'',system):[];
    const body=(1.2+1.16*lines.length)*s;
    const h=body+2+s*(roster.length>=6?.98:1.72);
    const dy=extent;extent+=h;
    return {el,code,name,lines,body,h,dy};
  });
  extent+=2;
  const height=Math.min(extent,H*.38,available);
  if(measureOnly)return y+height;
  const focused=rows.find(row=>focus(row.el));
  if(focused&&group.lastFocus!==focused.el){
    if(focused.dy<group.scrollTop)group.scrollTop=focused.dy;
    else if(focused.dy+focused.h>group.scrollTop+height)group.scrollTop=focused.dy+focused.h-height;
  }
  group.lastFocus=focused?.el;
  scroll(group,x,y,width,height,extent,(top,region)=>{
    for(const {el,code,name,lines,body,h,dy} of rows){
      const on=el.getAttribute('aria-pressed')==='true',cy=top+dy+h/2,ty=cy-body/2;
      const bg=on?gradient(x,0,x+width,0,'#72562d4f','#a875310e'):hover(el)?'#b6a87218':null;
      rect(x+2,top+dy,width-4,h,bg,focus(el)?gold:on?'#cda35a96':null);
      if(!on)rect(x+2,top+dy+h-1,width-4,1,edge);
      const used=stacked?0:key(code,first,ty+s*.6)+s*.46;
      label(name,first+used,ty+s*.6,s,hover(el)?'white':ivory,unit*1.16-used);
      lines.forEach((line,i)=>label(line,first,ty+s*(1.98+i*1.16),.78*s,'#f59f7f',unit*1.16,'left','',system));
      gauge(ui,el.children[1],second,cy,unit);
      gauge(ui,el.children[2],third,cy,unit);
      region(el,x+2,top+dy,width-4,h);
    }
  });
  return y+height;
}


function supplies(ui,x,y,w,measureOnly=false){
  const {H,W,find,hit,hover,focus,label,rect,gradient,measure,wrap,scroll,size:s}=ui;
  const care=[...find('.company-care').children];
  const careH=2.08*s,px=.9*s;
  const follow=find('.company-follow');
  if(!follow.hidden){
    y+=s*.65;
    const buttons=[...follow.querySelectorAll('button')],hint=follow.firstElementChild;
    const font=buttons.length?'Georgia':system,size=buttons.length?s:s*.82;
    for(const line of wrap(read(hint),w,size,'',font)){
      if(!measureOnly)label(line,x,y+s*.6,size,gold,w,'left','',font);
      y+=s*1.2;
    }
    if(buttons.length){
      const gap=s*.4,width=(w-gap*(buttons.length-1))/buttons.length;
      y+=gap;
      if(!measureOnly)buttons.forEach((el,i)=>{
        const left=x+i*(width+gap),on=hover(el)||focus(el),color=el.style.getPropertyValue('--seat');
        rect(left,y,width,careH,on?'#284854':gradient(left,y,left,y+careH,'#1e3841','#0c2027'),on?color:edge);
        label(read(el),left+width/2,y+careH/2,px,color,width-s*.8,'center');
        hit(el,left,y,width,careH);
      });
      y+=careH;
    }
  }
  if(care.length){
    y+=s*.78;
    const gap=.65*s;
    const widths=care.map(el=>measure(read(el.firstElementChild),px)+
      measure(read(el.lastElementChild),.82*px,'',system)+2.4*px+2);
    const sum=widths.reduce((n,i)=>n+i,0);
    const factor=Math.min(1,(w-gap*(care.length-1))/sum);
    let left=x;
    if(!measureOnly)care.forEach((el,i)=>{
      const width=widths[i]*factor;
      const enabled=!el.disabled&&(hover(el)||focus(el));
      const ink=enabled?'#376754':gradient(left,y,left+width,y+careH,'#235045','#173131');
      ui.g.save();if(el.disabled)ui.g.globalAlpha=.48;
      rect(left,y,width,careH,ink,enabled?gold:'#cda35a88');
      const title=read(el.firstElementChild),detail=read(el.lastElementChild);
      const tp=measure(title,px)*factor;
      label(title,left+px*.8*factor,y+careH/2,px,ivory,tp+1);
      label(detail,left+tp+1.6*px*factor,y+careH/2,.82*px,gold,width-tp-2.4*px*factor,'left','',system);
      ui.g.restore();
      hit(el,left,y,width,careH);
      left+=width+gap;
    });
    y+=careH;
  }
  y+=s*(care.length?.8:1.4);
  if(!measureOnly)rect(x,y,w,1,edge);
  y+=s*(care.length?.7:1);
  if(!measureOnly){
    label(read(find('.supply-heading h3')),x,y+s*.7,s*1.19,ivory,W>800?w*.63:w);
    if(W>800)label(read(find('.supply-heading span')).toUpperCase(),x+w,y+s*.8,s*.72,gold,
      w*.37,'right','',system,s*.08);
  }
  y+=s*2.22;
  const grid=find('.company-supplies'),items=[...grid.children];
  const cols=Math.floor((w+1)/51),depth=items.length?Math.ceil(items.length/cols)*51-1:4;
  const height=Math.min(depth,H<=550?84:H*.18);
  if(!measureOnly){
    const index=items.indexOf(document.activeElement);
    if(index>=0&&grid.lastFocus!==items[index]){
      const dy=Math.floor(index/cols)*51;
      grid.scrollTop=clamp(dy+50-height,grid.scrollTop,dy);
    }
    grid.lastFocus=items[index];
    scroll(grid,x,y,w,height,depth,(top,region)=>{
      items.forEach((el,i)=>{
        const left=x+2+i%cols*51,t=top+2+Math.floor(i/cols)*51;
        const on=hover(el)||focus(el);
        rect(left,t,46,46,on?'#423826':gradient(left,t,left+46,t+46,'#193035','#070d11'),
          on?gold:'#c5af7959');
        icon(ui,el,left+23,t+23,40);
        for(const span of el.querySelectorAll('small')){
          const count=span.classList.contains('company-count'),text=read(span);
          const sw=measure(text,12,'',system)+6,sx=count?left:left+46-sw,sy=count?t:t+30;
          rect(sx,sy,sw,16,'#091317de');
          label(text,sx+sw/2,sy+8,12,count?ivory:'#ffe5a9',sw,'center','',system);
        }
        region(el,left,t,46,46);
      });
    });
  }
  y+=height+s*.54;
  const lines=wrap(read(find('.company-tip')),w,.82*s,'',system);
  if(!measureOnly)lines.forEach((line,i)=>label(line,x,y+(i+.5)*s*1.19,s*.82,muted,w,'left','',system));
  return y+lines.length*s*1.19;
}

function goldButton(ui,el,x,y,w){
  const {g,rect,gradient,label,measure,key,hover,focus,hit,size:s}=ui;
  const px=s*.8,h=px*2.9+2,title=el.lastChild.textContent.trim().toUpperCase();
  const on=!el.disabled&&(hover(el)||focus(el));
  const shortcut=read(el.querySelector('kbd'));
  const textW=measure(title,px)+title.length*px*.18;
  g.save();
  if(el.disabled)g.globalAlpha=.48;
  if(on)rect(x,y,w,h,'#c19043');
  rect(x,y,w,h,gradient(x,y,x,y+h,'#1e2826ab','#0c171bf2'),'#bb9455');
  rect(x+4,y+4,w-8,h-8,null,'#cfa66859');
  const used=shortcut?key(shortcut,x+Math.max(6,(w-textW-32)/2),y+h/2)+9:0;
  label(title,x+(w+used)/2,y+h/2,px,on?'white':'#ffecc2',w-used-13,'center','',undefined,px*.18);
  g.restore();hit(el,x,y,w,h);
  return h;
}

function rest(ui,x,y,w,measureOnly=false){
  const {g,W,H,stacked,find,size:s,hit,label,rect,wrap,measure}=ui;
  const compact=H<=550;
  const dialSize=stacked?Math.min(130,w*.45):compact?132:Math.min(w*.92,W*.22,H*.26);
  const gap=stacked?(w+s)/2:0,rw=w-gap,mid=x+gap+rw/2;
  if(!measureOnly)dial(ui,stacked?x+(w-gap)/2:mid,y+dialSize/2,dialSize);
  const top=y;
  y+=stacked?Math.max(0,(dialSize-s*5.7)/2):dialSize+.7*s;
  const hours=find('#company-hours'),begin=find('.company-time .gold');
  const trackY=y+1.2*s+16;
  if(!measureOnly){
    label(read(find('.company-time label')),mid,y+s*.6,s,gold,rw,'center');
    const value=(Number(hours.value)-Number(hours.min))/(Number(hours.max)-Number(hours.min));
    g.save();if(hours.disabled)g.globalAlpha=.48;
    g.lineWidth=8;g.lineCap='round';
    function track(tone,weight,extent){
      g.lineWidth=weight;g.strokeStyle=tone;
      g.beginPath();g.moveTo(x+gap+8,trackY);g.lineTo(x+gap+8+(rw-16)*extent,trackY);g.stroke();
    }
    track('#888',8,1);track('#444',6,1);track(gold,7,value);
    g.fillStyle=gold;g.beginPath();g.arc(x+gap+8+(rw-16)*value,trackY,7.5,0,Math.PI*2);g.fill();
    g.restore();
    if(!hours.disabled)hit(hours,x+gap,trackY-12,rw,24);
  }
  y=trackY+16+.36*s;
  if(!measureOnly)goldButton(ui,begin,x+gap,y,rw);
  y+=s*2.32+2;
  if(stacked)y=Math.max(y,top+dialSize);
  y+=s*.54;
  const lines=wrap(read(find('.company-time p')),w,s*.82,'',system);
  if(!measureOnly)lines.forEach((line,i)=>label(line,x+w/2,y+(i+.5)*s*1.19,s*.82,muted,w,'center','',system));
  y+=lines.length*s*1.19;
  const hats=find('.company-helmets');
  if(!hats.hidden){
    y+=s*.9;
    if(!measureOnly)rect(x,y,w,1,edge);
    y+=s*.7;
    const title=hats.querySelector('strong').firstChild.textContent,tally=read(hats.querySelector('small'));
    const block=Math.min(w-s*3.2,Math.max(measure(title,s*.94),measure(tally,s*.81,'',system)));
    const left=x+(w-block-s*3.2)/2;
    if(!measureOnly){
      icon(ui,hats,left+s*1.32,y+s*1.32,s*2.65);
      label(title,left+3.2*s,y+.7*s,s*.94,gold,block);
      label(tally,left+3.2*s,y+1.9*s,s*.81,'#b7d7d3',block,'left','',system);
    }
    y+=2.65*s;
    const equip=hats.querySelector('button');
    if(!equip.hidden){
      y+=.36*s;
      if(!measureOnly)goldButton(ui,equip,x,y,w);
      y+=s*2.32+2;
    }
  }
  return y;
}


export function paintCompany(ui){
  const {W,H,g,dialog}=ui;
  const s=clamp(14,W*.0145,18),compact=W<=800,stacked=W<=640;
  const width=compact?W*.97:Math.min(W*.92,890);
  const padX=s*(compact?1.15:2)+1,padY=s*(compact?1.15:1.6)+1;
  const inside=width-2*padX,headerH=s*3;
  const leftW=stacked?inside:inside*1.8/2.8-1.4*s,rightW=stacked?inside:inside/2.8-1.75*s-1;
  const sheet={...ui,...chrome(ui),stacked,size:s};
  const {rect,find,label,measure,key,hover}=sheet;
  const maximum=H-20-2*padY-headerH-s*1.4;
  const restH=rest(sheet,0,0,rightW,true),foodH=supplies(sheet,0,0,leftW,true);
  const rosterLimit=Math.max(s*3.4,maximum-foodH-s*1.84);
  const leftH=people(sheet,0,0,leftW,rosterLimit,true)+foodH;
  const body=stacked?leftH+s*2+restH:Math.max(leftH,restH);
  const full=body+2*padY+headerH+s*1.4;
  const height=Math.min(H-20,full),maxScroll=Math.max(0,full-height);
  const x=(W-width)/2,y=(H-height)/2,left=x+padX,right=x+width-padX,headY=y+padY;
  rect(0,0,W,H,'#030c12af');
  g.save();g.translate(x+width*.22,y);g.scale(width*1.1,height*1.2);
  const palette=g.createRadialGradient(0,0,0,0,0,1);
  palette.addColorStop(0,'#203738');palette.addColorStop(.67,'#0b181c');palette.addColorStop(1,'#071217');
  g.fillStyle=palette;g.fillRect(-.2,0,1/1.1,1/1.2);g.restore();
  rect(x,y,width,height,null,'#bb9455');
  rect(x+5,y+5,width-10,height-10,null,'#a788547a');
  ui.hit(dialog,x,y,width,height);
  const title=read(find('#company-title')),titleW=measure(title,s*1.65)+s*.2;
  const close=find('header button'),closeTitle=close.lastChild.textContent.trim();
  const closeX=right-measure(closeTitle,s*.8,'',system)-46;
  const cy=headY+s*.99;
  label(title,left,cy,s*1.65,ivory,titleW,'left','',undefined,s*.033);
  const locationX=left+titleW+(stacked?.5:1.3)*s;
  label(read(find('header span')),locationX,cy,s,gold,closeX-locationX-5);
  const used=key(read(close.querySelector('kbd')),closeX,cy);
  label(closeTitle,closeX+used+4,cy,.8*s,hover(close)?'white':ivory,right-closeX-used-4,'left','',system);
  ui.hit(close,closeX-4,headY,right-closeX+4,s*2);
  rect(left,headY+headerH,inside,1,edge);
  const clipTop=headY+headerH+1,clipBottom=y+height-8;
  const hit=(el,l,t,w,h,low=0,high=H)=>ui.hit(el,l,t,w,h,Math.max(low,clipTop),Math.min(high,clipBottom));
  const layer={...sheet,...chrome({...ui,hit}),hit};
  // Give the full sheet a scroll target of its own. Otherwise the nested
  // roster can consume every wheel event while Wait and Equip are clipped.
  const section=find('section'),view=clipBottom-clipTop;
  if(section.roster!==find('.company-members').firstElementChild){
    section.roster=find('.company-members').firstElementChild;
    section.scrollTop=0;
  }
  sheet.scroll(section,left-2,clipTop,x+width-left-5,view,view+maxScroll,top=>{
    const start=top+s*1.4;
    const bottom=people(layer,left,start,leftW,rosterLimit);
    supplies(layer,left,bottom,leftW);
    if(stacked){
      rect(left,start+leftH+s,inside,1,edge);
      rest(layer,left,start+leftH+2*s,rightW);
    }else{
      rect(left+inside*1.8/2.8,start,1,body,edge);
      rest(layer,right-rightW-s*.2,start,rightW);
    }
  });
  return 0;
}
