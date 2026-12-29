// Use the same live selects, resolution readouts and actions as the WebGL dialog.
import {chrome,all,read,gold,ivory,system} from './ui-chrome.mjs';

export function paintDisplay(ui){
  const {W,H,dialog,hit}=ui;
  const {find,frame,radial,gradient,rect,label,caps,measure,wrap,hover,focus}=chrome(ui);
  const w=Math.min(550,W*.94)-18,x=(W-w)/2,cx=W/2;
  const pad=Math.min(34,w*.06),left=x+pad,span=w-2*pad,right=left+span;
  const fields=all(dialog,'label'),stacked=W<=420&&H>=420;
  const note=Math.min(15,Math.max(13,H*.03));
  const hints=wrap(read(find('#displayHint')),span,note);
  // Compress the spacing in short windows, keeping both actions visible.
  const row=stacked?78:56,lines=Math.max(2,hints.length);
  const total=96+row*fields.length+56+21*lines+76;
  const k=Math.min(1,(H-34)/total),h=total*k,y=(H-h)/2;
  const active=el=>hover(el)||focus(el);
  rect(0,0,W,H,'#030c12af');
  frame(x-9,y-9,w+18,h+18);
  radial(x,y,w,h,cx,y,w,h,'#1d3437','#0a1418');
  const title=read(find('h2')),size=Math.min(31,span*.092,32*k);
  const half=caps(title,cx,y+32*k,size,ivory,span-36,'center')/2+11;
  for(const side of [-1,1]){
    const a=cx+side*half,b=cx+side*span/2;
    rect(a,y+32*k,b-a,1,gradient(a,y,b,y,'#ceb375a1','#ceb37500'));
  }
  label(read(find('#displayOutput')),cx,y+64*k,note,gold,span,'center','',system);
  rect(left,y+86*k,span,1,'#b297604f');

  const fieldW=stacked?span:span*.52,fieldX=right-fieldW;
  const font=Math.max(13,Math.min(17,span*.054,18*k));
  let top=y+96*k;
  for(const field of fields){
    const select=field.querySelector('select');
    const choice=[...select.options].find(option=>option.value===select.value);
    const t=top+(stacked?26:8)*k,cy=t+20*k;
    label(read(field.querySelector('span')),left,stacked?top+12*k:cy,font,ivory,stacked?span:fieldX-left-8);
    rect(fieldX,t,fieldW,40*k,active(select)?'#273538':'#142225',active(select)?gold:'#947d51');
    label(read(choice),fieldX+10,cy,font-1,ivory,fieldW-39,'left','',system);
    label('⌄',right-16,cy-3,19,gold,16,'center','',system);
    hit(select,fieldX,t,fieldW,40*k);
    top+=row*k;
  }
  rect(left,top+10*k,span,1,'#b297604f');
  label(read(find('#displayReadout')),cx,top+34*k,font,gold,span,'center');
  const hintY=top+(61+(lines-hints.length)*10.5)*k;
  hints.forEach((s,i)=>label(s,cx,hintY+i*21*k,note,'#c0cecb',span,'center'));

  const defaults=find('#displayDefaults'),done=find('#displayBack');
  const foot=y+h-76*k,mid=foot+38*k,bh=44*k,bw=Math.min(144,span*.42);
  rect(x,foot,w,76*k,'#0b1215');
  rect(x,foot,w,1,'#b297604f');
  const tw=Math.min(span-bw-14,measure(read(defaults),font)+8);
  label(read(defaults),left,mid,font,active(defaults)?'white':gold,tw);
  rect(left,mid+font,tw,1,active(defaults)?gold:'#b2976080');
  hit(defaults,left,mid-bh/2,tw,bh);
  rect(right-bw,mid-bh/2,bw,bh,active(done)?'#594828':gradient(0,foot,0,foot+76*k,'#24322e','#0c171b'),gold);
  rect(right-bw+4,mid-bh/2+4,bw-8,bh-8,null,'#cfa66859');
  label(read(done).toUpperCase(),right-bw/2,mid,font-1,active(done)?'white':ivory,bw-14,'center','',undefined,2);
  hit(done,right-bw,mid-bh/2,bw,bh);
}
