import {chrome,all,read,clamp,gold,ivory,system} from './ui-chrome.mjs';

// At most four occupied seats. Keep the whole manifest and the selected
// traveller's commands visible, including in the small window layout.
export function paintCrew(ui){
  const {W,H,dialog,hit}=ui;
  const {find,rect,frame,gradient,backdrop,label,caps,hover,focus,wrap,measure}=chrome(ui);
  const rows=all(dialog,'[role=group] button'),buttons=all(dialog,'footer button');
  const compact=W<500||H<440;
  const em=compact?14:clamp(15,H*.023,20),gap=compact?5:9,pad=compact?9:19;
  const w=Math.min(W-34,680),x=(W-w)/2,left=x+pad,span=w-pad*2;
  const lines=wrap(read(find('p')),span,em*.89,'',system);
  const title=em*(compact?2.5:3),hint=em*1.32*Math.max(span<410?3:2,lines.length)+gap*2;
  const foot=em*(compact?3.35:3.85),fixed=title+hint+foot;
  const rowH=Math.min(em*(compact?3.5:4.15),(H-34-fixed)/Math.max(1,rows.length));
  const h=fixed+rows.length*rowH,y=(H-h)/2,top=y+title,bottom=y+h-foot;
  const rule='#ba985e63';
  backdrop();
  frame(x-8,y-8,w+16,h+16);
  rect(x+1,y+1,w-2,h-2,gradient(x,y,x+w,y+h,'#1b333a','#08141c'));
  hit(find('header'),x,y,w,title);
  caps(read(find('h2')),left,y+title/2,em*1.52,'#ffe7b5',span*.69);
  label(read(find('header small')),left+span,y+title/2,em*.85,gold,span*.3,'right','',system);
  rect(left,top,span,1,rule);
  const seat=em*(compact?3.1:4),right=left+span-gap*1.5;
  rows.forEach((button,i)=>{
    const ty=top+i*rowH+gap,height=rowH-gap;
    const active=button.getAttribute('aria-pressed')==='true';
    const color=button.dataset.color;
    const upper=ty+height*.29,lower=ty+height*.72;
    rect(left,ty,span,height,active?gradient(left,ty,right,ty,'#2e6377ac','#28465870'):
      hover(button)?'#ac8b4821':'#06111870',focus(button)?ivory:active?gold:rule);
    const modeW=Math.min(span*.43,em*14.5),nameW=right-left-seat-modeW;
    label(read(button.querySelector('span')),left+seat*.5,ty+height/2,em*.82,color,seat-7,'center','bold',system);
    label(read(button.querySelector('b')),left+seat,upper,em,ivory,nameW-gap);
    label(read(button.querySelector('small')),left+seat,lower,em*.85,'#bfd0d3',nameW-gap,'left','',system);
    label(read(button.querySelector('strong')),right,upper,em,gold,modeW,'right');
    label(read(button.querySelector('em')),right,lower,em*.85,color,modeW,'right','',system);
    hit(button,left,ty,span,height);
  });
  lines.forEach((text,i)=>label(text,W/2,bottom-hint/2+(i+.5-lines.length/2)*em*1.32,
    em*.89,'#d8dfd9',span,'center','',system));
  hit(find('footer'),x,bottom,w,foot);
  rect(left,bottom,span,1,rule);
  const widths=buttons.map(b=>measure(read(b),em)+em*(compact?1.25:2.4));
  const scale=Math.min(1,(span-gap*(buttons.length-1))/widths.reduce((a,b)=>a+b));
  let end=left+span;
  for(let i=buttons.length-1;i>=0;i--){
    const b=buttons[i],bw=widths[i]*scale,bh=foot*.65,bx=i?end-bw:left,by=bottom+(foot-bh)/2;
    const primary=b.classList.contains('crew-primary'),hot=hover(b)||focus(b);
    rect(bx,by,bw,bh,primary?gradient(bx,by,bx,by+bh,hot?'#ffedc6':'#f0d39b','#c99754'):
      hot?'#594828':'#08141c',hot?ivory:gold);
    if(primary)rect(bx+3,by+3,bw-6,bh-6,null,'#77502975');
    label(read(b),bx+bw/2,by+bh/2,em,primary?'#1b130b':ivory,bw-10,'center');
    hit(b,bx,by,bw,bh);
    end-=bw+gap;
  }
}
