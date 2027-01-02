// Render the same controls the browser uses, including selected text and
// password masking. Fit the entire dialog on short windows before hit testing.
import {chrome,clamp,read,all,gold,ivory,system} from './ui-chrome.mjs';

export function paintMultiplayer(ui){
  const {g,W,H,dialog}=ui;
  const compact=H<575,w=clamp(320,W*.94,556),pad=clamp(18,W*.04,38),inside=w-pad*2;
  const vertical=compact?16:30,gap=compact?8:16,header=compact?32:48,bh=compact?34:44;
  const px=compact?14:16,line=px*1.4;
  const {find,wrap,measure}=chrome(ui);
  const rows=all(dialog,'[role=group],label,li,p,#multiplayerTravel,#multiplayerRegroup').map(el=>{
    if(el.id==='multiplayerAdventure'){
      const choices=all(el,'button').map(button=>{
        const detail=read(button.querySelector('small'));
        return {button,detail,h:(compact?28:36)+(detail?17:0)};
      });
      return {el,choices,h:choices.reduce((total,row)=>total+row.h+4,0)-4};
    }
    if(el.matches('p')){
      // Split a long unbroken invitation before word wrapping.
      const text=read(el).replace(/\S+/g,word=>{
        if(measure(word,px)<=inside)return word;
        let start=0,parts=[];
        for(let i=1;i<word.length;i++)if(measure(word.slice(start,i+1),px)>inside){
          parts.push(word.slice(start,i));start=i;
        }
        return [...parts,word.slice(start)].join(' ');
      });
      const lines=wrap(text,inside,px);
      return {el,lines,h:lines.length*line};
    }
    const h=el.matches('li')?compact?18:24:el.matches('.check')?compact?20:24:compact?30:40;
    return {el,h};
  });
  const h=vertical*2+header+rows.reduce((n,r)=>n+r.h+gap,0)+2*gap+bh+1;
  const scale=Math.min(1,H*.95/h,W*.96/w),x=(W-w*scale)/2,y=(H-h*scale)/2;
  const hit=(el,l,t,width,height)=>ui.hit(el,x+l*scale,y+t*scale,width*scale,height*scale);
  const {backdrop,rect,gradient,radial,label,field,hover,focus,caps}=chrome({...ui,hit});
  backdrop();
  g.save();
  g.translate(x,y);g.scale(scale,scale);
  hit(dialog,0,0,w,h);
  radial(0,0,w,h,w*.15,0,w,h,'#1e3538','#09161c');
  rect(0,0,w,h,null,'#bb9455');
  rect(5,5,w-10,h-10,null,'#a788547a');
  caps(read(find('h2')),pad,vertical+header*.35,compact?22:30,ivory,inside-104);
  label(read(find('header span')),w-pad,vertical+header*.35,14,gold,100,'right','',system);
  let top=vertical+header;
  rect(pad,top,inside,1,'#bfa56b52');
  function button(el,left,width,height){
    const active=hover(el)||focus(el),selected=el.getAttribute('aria-pressed')==='true';
    const primary=el.matches('.gold'),tab=el.hasAttribute('aria-pressed');
    const color=el.disabled?'#979e99':active?'white':el.id==='multiplayerLeave'?'#ffc2a4':selected?gold:ivory;
    if(primary||tab){
      const fill=active?'#594828':selected?'#423524':gradient(left,top,left,top+height,'#182a2c','#0c171b');
      rect(left,top,width,height,fill,active||primary||selected?gold:'#bfa56b52');
      if(primary)rect(left+4,top+4,width-8,height-8,null,'#cfa66859');
    }
    if(focus(el))rect(left-2,top-2,width+4,height+4,null,gold);
    const cx=left+width/2,cy=top+height/2;
    if(tab)caps(read(el),cx,cy,18,color,width-12,'center');
    else if(primary)label(read(el).toUpperCase(),cx,cy,14,color,width-14,'center','',undefined,1.7);
    else label(read(el),cx,cy,16,color,width-8,'center');
    hit(el,left,top,width,height);
  }
  function adventure({button,detail,h},y){
    const selected=button.getAttribute('aria-pressed')==='true',active=!button.disabled&&(hover(button)||focus(button));
    const color=button.disabled?'#929d99':active?'white':selected?gold:ivory;
    const fill=active?'#594828':selected?'#423524':'#0c191e';
    rect(pad,y,inside,h,fill,active||selected?gold:'#bfa56b52');
    if(focus(button))rect(pad-2,y-2,inside+4,h+4,null,gold);
    const mid=y+h/2;
    g.beginPath();g.arc(pad+18,mid,6,0,Math.PI*2);
    g.strokeStyle=color;g.stroke();
    if(selected){
      g.beginPath();g.arc(pad+18,mid,3.5,0,Math.PI*2);
      g.fillStyle=color;g.fill();
    }
    const width=inside-46;
    label(read(button.firstElementChild),pad+36,mid-(detail?8:0),compact?15:17,color,width);
    if(detail){
      let caption=detail;
      if(measure(caption,13,'',system)>width){
        caption='';
        for(const ch of detail){
          if(measure(caption+ch+'…',13,'',system)>width)break;
          caption+=ch;
        }
        caption+='…';
      }
      label(caption,pad+36,mid+10,13,ivory,width,'left','',system);
    }
    hit(button,pad,y,inside,h);
  }
  for(const {el,h,lines,choices} of rows){
    top+=gap;
    const mid=top+h/2;
    if(lines){
      const color=el.id==='multiplayerFeedback'?'#ffd29e':el.id==='multiplayerHint'?'#cdcccc':gold;
      lines.forEach((s,i)=>label(s,pad,top+(i+.5)*line,px,color,inside));
    }else if(choices){
      let y=top;
      for(const row of choices){adventure(row,y);y+=row.h+4;}
    }else if(el.matches('button')){
      rect(pad,top,inside,h,'#122930','#bfa56b52');
      button(el,pad,inside,h);
    }else if(el.matches('[role=group]')){
      const width=(inside-8)/2;
      button(el.children[0],pad,width,h);
      button(el.children[1],pad+width+8,width,h);
    }else if(el.matches('li')){
      const role=read(el.lastElementChild),textSpace=Math.min(inside*.47,measure(role,14,'',system));
      label(read(el.firstElementChild),pad,mid,17,ivory,inside-textSpace-12);
      label(role,w-pad,mid,14,gold,textSpace,'right','',system);
      rect(pad,top+h+gap*.5,inside,1,'#bfa56b36');
    }else{
      const input=el.querySelector('input');
      if(input.type==='checkbox'){
        const side=15;
        rect(pad,mid-side/2,side,side,input.checked?gold:'#040a0d88',hover(input)?ivory:gold);
        if(input.checked)label('✓',pad+side/2,mid,14,'#241c0e',side,'center','bold',system);
        label(read(el),pad+25,mid,compact?14:15,ivory,inside-25,'left','',system);
        if(focus(input))rect(pad-4,top-2,inside+8,h+4,null,gold);
        hit(input,pad,top,inside,h);
      }else{
        const caption=Math.min(158,inside*.36);
        label(read(el),pad,mid,px,gold,caption-8);
        field(input,pad+caption,top,inside-caption,h,compact?15:17);
      }
    }
    top+=h;
  }
  rect(pad,top+gap,inside,1,'#bfa56b52');
  top+=2*gap+1;
  const back=find('#multiplayerBack'),connect=find('#multiplayerConnect');
  const left=connect.hidden?find('#multiplayerLeave'):back,right=connect.hidden?back:connect;
  const primary=Math.min(inside*.58,Math.max(115,measure(read(right).toUpperCase(),14)+68));
  button(left,pad,Math.min(inside-primary-10,measure(read(left),16)+16),bh);
  button(right,w-pad-primary,primary,bh);
  g.restore();
  return 0;
}
