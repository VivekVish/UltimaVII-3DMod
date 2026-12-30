// The live shop dialog owns offers, selections, gold and checkout in both players.
import {chrome,all,read,clamp,gold,ivory,system} from './ui-chrome.mjs';
import {drawSpellGlyph} from './ui-books.mjs';

export function paintSpellShop(ui){
  const {g,W,H,dialog,hit,art}=ui;
  const {find,frame,backdrop,cover,rect,gradient,label,caps,hover,focus,scroll}=chrome(ui);
  const stock=find('.spell-stock'),totals=all(dialog,'output span');
  const message=read(find('.spell-requirement')),short=find('output').classList.contains('short');
  const columns=W>1120&&stock.children.length!==6?4:W>850?3:W>570?2:1;
  const w=Math.min(W*.95,1440)-18,x=(W-w)/2,gap=clamp(10,W*.014,24),left=x+gap,span=w-2*gap;
  const cell=(span+gap)/columns-gap,compact=H<=520||W<=590;
  const em=clamp(14,Math.min(W*.0132,H*.0232),18),row=em*2.7,chapter=em*2.02;
  const head=em*(compact?2.6:3.25),buttonH=em*(compact?2.15:2.35),buttonsH=buttonH+em*(compact?.8:1.15);
  const stacked=span<totals.length*210,line=em*1.35;
  const summaryH=line*((message?1:0)+(stacked?totals.length:1))+.85*em;
  const sections=all(stock,'section').map(section=>({
    name:read(section.querySelector('h3')),buttons:all(section,'button')
  }));
  // Circles run across the page, with each new row starting beneath the
  // tallest circle above. Arrow keys move within or between these columns.
  let content=gap*.5;
  for(let i=0;i<sections.length;i+=columns){
    const band=sections.slice(i,i+columns);
    for(const section of band)section.offset=content;
    content+=chapter+Math.max(...band.map(s=>s.buttons.length))*row+gap;
  }
  const view=Math.min(content,H*(compact?.97:.94)-18-head-buttonsH-summaryH);
  const h=head+view+summaryH+buttonsH,y=(H-h)/2,top=y+head,bottom=top+view;
  const rim='#b6915357',muted='#acb2ba';
  backdrop();
  frame(x-9,y-9,w+18,h+18);
  cover(art?.wood,x,y,w,h);
  rect(x,y,w,h,gradient(x,y,x+w,y+h,'#162b38db',[.49,'#0a1220e8'],'#101c2de6'));
  rect(x,y,w,head,'#040a108a');
  const titleSize=em*(compact?1.4:1.72);
  const titleW=caps(read(find('h2')),W/2,y+head/2,titleSize,'#ffe4af',span-2*titleSize,'center');
  if(W>590)for(const dir of [-1,1])
    label('✧',W/2+dir*(titleW/2+titleSize),y+head/2,titleSize,gold,titleSize,'center','',system);
  rect(x,top-1,w,1,rim);

  // Happy DOM does not scroll focused elements into view. Follow focus
  // changes and window resizes, leaving manual scrolling alone otherwise.
  const active=document.activeElement;
  if(stock.lastActive!==active||stock.nativeRect?.width!==w||stock.nativeRect?.height!==view){
    stock.lastActive=active;
    for(const {buttons,offset} of sections){
      const index=buttons.indexOf(active);
      if(index<0)continue;
      const at=offset+chapter+row*index;
      stock.scrollTop=clamp(at+row-view,stock.scrollTop,at);
    }
  }
  // Register even the off-screen buttons for keyboard traversal. The scroll
  // region clips their pointer targets so a click never passes behind the bill.
  scroll(stock,x,top,w,view,content,(t,clipHit)=>{
    sections.forEach(({name,buttons,offset},column)=>{
      const l=left+(column%columns)*(cell+gap),start=t+offset+chapter;
      label(name,l+6,start-chapter*.55,em*1.15,gold,cell-12);
      rect(l,start-1,cell,1,rim);
      buttons.forEach((el,i)=>{
        const at=start+i*row,mid=at+row/2;
        clipHit(el,l,at,cell,row);
        if(at+row<=top||at>=bottom)return;
        const selected=el.getAttribute('aria-pressed')==='true',owned=el.disabled;
        const active=!owned&&(hover(el)||focus(el));
        if(selected||active)rect(l,at,cell,row,selected?gradient(l,at,l+cell,at,'#2d6885cf','#3a637964'):'#d1a56724');
        rect(l,at+row-1,cell,1,'#d7b4731f');
        if(selected)rect(l,at,2,row,gold);
        if(focus(el))rect(l,at,cell,row,null,ivory);
        const side=2*em;
        g.save();
        if(owned){g.filter='grayscale(1)';g.globalAlpha=.62;}
        drawSpellGlyph(g,el.querySelector('svg'),l+6,mid-side/2,side);
        g.restore();
        const textX=l+side+12,tickX=l+cell-8-em,priceX=owned?l+cell-8:tickX-8;
        const price=read(el.querySelector('small')),priceW=em*4.15;
        label(read(el.querySelector('span')),textX,mid,em,owned?muted:selected?'#ffe1a6':ivory,priceX-priceW-textX-4);
        label(price,priceX,mid,em*.86,owned?muted:gold,priceW,'right','',system);
        if(!owned){
          rect(tickX,mid-em/2,em,em,selected?gold:'#081019',selected||active?gold:'#b6915388');
          if(selected)label('✓',tickX+em/2,mid,em*.86,'#16130b',em,'center','bold',system);
        }
      });
    });
  });

  rect(x,bottom,w,summaryH,'#192e3b');
  rect(x,bottom,w,1,rim);
  let mid=bottom+.425*em+line/2;
  if(message){
    label(message,W/2,mid,em*.92,ivory,span,'center','',system);
    mid+=line;
  }
  const width=stacked?span:span/totals.length;
  totals.forEach((el,i)=>{
    const color=short&&i===totals.length-1?'#ffac93':i?ivory:gold;
    const tx=stacked?left:left+i*width;
    if(i&&!stacked)rect(tx,mid-line*.5,1,line,rim);
    label(read(el),tx+width/2,mid,em*.96,color,width-10,'center','',system);
    if(stacked)mid+=line;
  });
  const foot=bottom+summaryH,cy=foot+buttonsH/2;
  rect(x,foot,w,buttonsH,'#040a108a');
  rect(x,foot,w,1,rim);
  const bw=Math.min((span-gap)/2,em*8),hints=W>590;
  const start=hints?left+span-2*bw-gap:W/2-bw-gap/2;
  if(hints)label(find('.shop-keys').textContent,left,cy,em*.9,'#b0c1cd',start-left-em,'left','',system);
  all(dialog,'footer button').forEach((el,i)=>{
    const bx=start+i*(bw+gap),by=cy-buttonH/2;
    const active=!el.disabled&&(hover(el)||focus(el)),primary=i===1&&!el.disabled;
    const fill=primary?gradient(0,by,0,by+buttonH,active?'#fff2ce':'#f0d39b','#c99754'):
      el.disabled?'#393e43':active?'#594828':'#0b1920';
    rect(bx,by,bw,buttonH,fill,active?ivory:el.disabled?'#616971':gold);
    if(primary)rect(bx+3,by+3,bw-6,buttonH-6,null,'#77502975');
    label(read(el),bx+bw/2,cy,em,primary?'#19150e':el.disabled?muted:ivory,bw-10,'center');
    hit(el,bx,by,bw,buttonH);
  });
}
