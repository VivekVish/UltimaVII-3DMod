// Drawing primitives shared by the native menus. Layout is in the same
// viewport pixels as the game stylesheets, including on a scaled HUD.
export const gold='#ebc783',ivory='#fff2d4',system='"Segoe UI", sans-serif';
export const clamp=(low,n,high)=>Math.max(low,Math.min(high,n));
export const read=el=>el&&!el.hidden?el.textContent.replace(/\s+/g,' ').trim():'';
export const all=(el,selector)=>[...el.querySelectorAll(selector)].filter(child=>!child.closest('[hidden]'));

export function chrome({g,W,H,dialog,hit,input}){
  const find=selector=>dialog.querySelector(selector);
  const hover=el=>input.isOver(el);
  const focus=el=>document.activeElement===el;
  function rect(x,y,w,h,fill,border){
    if(fill){g.fillStyle=fill;g.fillRect(x,y,w,h);}
    if(border){
      g.strokeStyle=border;g.lineWidth=1;
      g.strokeRect(Math.round(x)+.5,Math.round(y)+.5,Math.round(w)-1,Math.round(h)-1);
    }
  }
  function gradient(x,y,x2,y2,...colors){
    const fill=g.createLinearGradient(x,y,x2,y2);
    colors.forEach((color,i)=>Array.isArray(color)?fill.addColorStop(...color):fill.addColorStop(i/(colors.length-1),color));
    return fill;
  }
  function radial(x,y,w,h,cx,cy,rx,ry,...colors){
    g.save();
    g.translate(cx,cy);g.scale(rx,ry);
    const fill=g.createRadialGradient(0,0,0,0,0,1);
    colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color));
    rect((x-cx)/rx,(y-cy)/ry,w/rx,h/ry,fill);g.restore();
  }
  function backdrop(inner='#06111988',outer='#03070be0'){
    radial(0,0,W,H,W/2,H/2,W*.707,H*.707,inner,outer);
  }
  function frame(x,y,w,h,pad=8){
    hit(dialog,x,y,w,h);
    g.save();g.shadowBlur=64;g.shadowColor='#000a';g.shadowOffsetY=16;
    rect(x-3,y-3,w+6,h+6,'#100d0a','#af955fa1');
    g.restore();
    rect(x,y,w,h,gradient(x,y,x+w,y+h*.75,'#9f824c',[.2,'#3c3625'],[.54,'#141b1e'],[.83,'#6d5734'],'#d1b779'),'#bb9455');
    rect(x+4,y+4,w-8,h-8,null,'#151415');
    rect(x+pad,y+pad,w-2*pad,h-2*pad,'#0b1418','#ac8d5e');
  }
  function cover(img,x,y,w,h){
    if(!img?.width||!img.height||w<=0||h<=0)return;
    const s=Math.max(w/img.width,h/img.height);
    g.drawImage(img,(img.width-w/s)/2,(img.height-h/s)/2,w/s,h/s,x,y,w,h);
  }
  function font(px,style='',family='Georgia, serif'){
    g.font=style+' '+px+'px '+family;
  }
  function measure(text,px,style,family){
    font(px,style,family);
    return g.measureText(text).width;
  }
  function label(text,x,y,px,color=ivory,max=W,align='left',style='',family,space=0){
    if(text==null||text===''||max<=0)return;
    font(px,style,family);g.textAlign=align;g.fillStyle=color;
    if(space)g.letterSpacing=space+'px';
    g.fillText(String(text),x,y,max);
    if(space)g.letterSpacing='0px';
  }
  // Skia on Windows ignores the CSS small-caps font variant.
  function caps(str,x,y,size,color=gold,max=W,align='left',spacing=.055){
    let width=0;
    const parts=[];
    for(const part of str.match(/[a-z]+|[^a-z]+/g)??[]){
      const text=part.toUpperCase(),px=part===text?size:size*.79;
      const w=measure(text,px)+size*spacing*text.length;
      parts.push({text,px,w});
      width+=w;
    }
    if(max===0)return width;
    g.save();
    g.translate(x,y);g.scale(Math.min(1,max/Math.max(1,width)),1);
    let left=align==='center'?-width/2:align==='right'?-width:0;
    for(const {text,px,w} of parts){
      label(text,left,(size-px)*.35,px,color,w+2,'left','',undefined,size*spacing);
      left+=w;
    }
    g.restore();
    return Math.min(width,max);
  }
  function wrap(text,w,px,style,family){
    const lines=[];
    font(px,style,family);
    for(const section of text.split('\n')){
      let line='';
      for(const word of section.trim().split(/\s+/)){
        if(line&&g.measureText(line+' '+word).width>w){lines.push(line);line='';}
        line+=(line?' ':'')+word;
      }
      lines.push(line);
    }
    return lines;
  }
  function close(el,x,cy,size=26){
    if(!el||el.hidden)return;
    label('×',x,cy,size,hover(el)?'white':gold,42,'center','',system);
    hit(el,x-19,cy-19,38,38);
  }
  function key(name,x,cy){
    const w=measure(name,13,'',system)+14;
    rect(x,cy-12,w,24,'#081112ab','#ffffff77');
    label(name,x+w/2,cy-1,13,'#fffdf0',w-4,'center','',system);
    return w;
  }
  function field(el,x,y,w,h,px,light=false){
    const active=focus(el),value=el.value||'',ink=light?'#342317':ivory;
    rect(x,y,w,h,light?'#ffecb340':'#040a0d88',light?'#8e572462':'#a68d5e94');
    if(active)rect(x-2,y-2,w+4,h+4,null,light?'#284538':'#e9b967');
    g.save();g.beginPath();g.rect(x+5,y+1,w-10,h-2);g.clip();
    const l=x+px*.68,r=w-px*1.35,cy=y+h/2;
    const start=el.selectionStart??0,end=el.selectionEnd??start;
    if(el.tagName==='TEXTAREA'){
      const rows=wrap(value,r,px),lineH=px*1.45;
      const row=wrap(value.slice(0,end),r,px).length-1;
      const dy=active?Math.max(0,(row+1)*lineH-h+16):0;
      rows.forEach((s,i)=>label(s,l,y+8+lineH*(i+.5)-dy,px,ink,r));
      if(active)rect(l+measure(wrap(value.slice(0,end),r,px).at(-1),px),y+10+lineH*row-dy,1,px,ink);
    }else{
      const cursor=measure(value.slice(0,end),px),left=l-(active?Math.max(0,cursor-r):0);
      if(active){
        const a=measure(value.slice(0,start),px);
        rect(left+a,cy-px*.65,Math.max(1,cursor-a),px*1.3,start===end?ink:light?'#bd935677':'#4a6264');
      }
      label(value||el.placeholder,left,cy,px,value?ink:light?'#755b48':'#a5b0aa',1e5);
    }
    g.restore();
    hit(el,x,y,w,h);
  }
  // Register only the visible portions of scrolled controls for hit testing.
  function scroll(el,x,y,w,h,height,paint,color='#836d47'){
    el.dataset.nativeScroll='';
    el.nativeScale=1;
    el.nativeScrollMax=Math.max(0,height-h);
    const offset=el.scrollTop=clamp(0,el.scrollTop||0,el.nativeScrollMax);
    hit(el,x,y,w,h);
    g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
    paint(y-offset,(element,left,top,width,height)=>hit(element,left,top,width,height,y,y+h));
    if(el.nativeScrollMax>0){
      const thumb=Math.max(24,h*h/height);
      rect(x+w-6,y+offset/el.nativeScrollMax*(h-thumb),5,thumb,color);
      el.nativeThumb=thumb;
    }else{
      el.nativeThumb=0;
    }
    g.restore();
  }
  return {find,hover,focus,rect,gradient,radial,backdrop,frame,cover,measure,label,caps,wrap,close,key,field,scroll};
}
