// The live shop dialog owns offers, selections, gold and checkout in both players.
import {chrome,all,read,clamp,gold,ivory,system} from './ui-chrome.mjs';
import {drawSpellGlyph} from './ui-books.mjs';

const rim='#b6915357',muted='#acb2ba';

export function paintShop(ui){
  const {W,H,dialog,hit,art}=ui;
  const {find,frame,backdrop,cover,rect,gradient,label,caps,hover,focus}=chrome(ui);
  const reagents=dialog.id==='reagentShop';
  const stock=find(reagents?'.reagent-stock':'.spell-stock'),totals=all(dialog,'output span');
  const message=read(find('.spell-requirement')),short=find('output').classList.contains('short');
  const w=Math.min(W*.95,reagents?960:1440)-18,x=(W-w)/2,gap=clamp(10,W*.014,24),left=x+gap,span=w-2*gap;
  const compact=H<=520||W<=590;
  const em=clamp(14,Math.min(W*.0132,H*.0232),18);
  const head=em*(compact?2.6:3.25),buttonH=em*(compact?2.15:2.35),buttonsH=buttonH+em*(compact?.8:1.15);
  const stacked=span<totals.length*210,line=em*1.35;
  const summaryH=line*((message?1:0)+(stacked?totals.length:1))+.85*em;
  const haggle=find('.reagent-haggle'),haggleH=haggle?buttonsH:0;
  const list=(reagents?reagentTable:spellGrid)(ui,{stock,x,w,left,span,em,gap});
  const view=Math.min(list.height,H*(compact?.97:.94)-18-head-buttonsH-summaryH-haggleH);
  const h=head+view+haggleH+summaryH+buttonsH,y=(H-h)/2,top=y+head,bottom=top+view+haggleH;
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
  list.paint(top,view);
  if(haggle){
    const width=Math.min(span,em*12);
    action(haggle,(W-width)/2,bottom-haggleH/2,width);
  }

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
  all(dialog,'footer button').forEach((el,i)=>action(el,start+i*(bw+gap),cy,bw,i===1&&!el.disabled));
  function action(el,bx,cy,bw,primary=false){
    const by=cy-buttonH/2,active=!el.disabled&&(hover(el)||focus(el));
    const fill=primary?gradient(0,by,0,by+buttonH,active?'#fff2ce':'#f0d39b','#c99754'):
      el.disabled?'#393e43':active?'#594828':'#0b1920';
    rect(bx,by,bw,buttonH,fill,active?ivory:el.disabled?'#616971':gold);
    if(primary)rect(bx+3,by+3,bw-6,buttonH-6,null,'#77502975');
    label(read(el),bx+bw/2,cy,em,primary?'#19150e':el.disabled?muted:ivory,bw-10,'center');
    hit(el,bx,by,bw,buttonH);
  }
}

// Register even the off-screen controls for keyboard traversal. Follow
// focus and viewport changes, leaving manual scrolling alone otherwise.
function followFocus(stock,w,view,row,locate){
  const active=document.activeElement;
  if(stock.lastActive===active&&stock.nativeRect?.width===w&&stock.nativeRect.height===view)return;
  stock.lastActive=active;
  const at=locate(active);
  if(at>=0)stock.scrollTop=clamp(at+row-view,stock.scrollTop,at);
}

function reagentTable(ui,{stock,x,w,left,span,em}){
  const {g,dialog}=ui;
  const {rect,gradient,label,hover,focus,measure,scroll}=chrome(ui);
  const rows=[...stock.children],headers=all(dialog,'.reagent-head span').map(read);
  const narrow=span<520,row=em*(narrow?5.1:3.35),head=narrow?0:em*2.1;
  const side=em*2.15,box=em*3.3,step=em*.3,controls=2*(side+step)+box;
  const right=left+span-6,owned=left+span*.41,price=left+span*.55;
  const quantity=narrow?right-controls/2:left+span*.75;
  const nameWidth=(narrow?quantity-controls/2:left+span*.34)-left-12;
  function paint(top,view){
    if(head){
      const columns=[left+6,owned,price,quantity,right];
      headers.forEach((text,i)=>label(text,columns[i],top+head/2,em*.94,gold,span*.15,
        i===0?'left':i===4?'right':'center'));
      rect(left,top+head-1,span,1,rim);
    }
    followFocus(stock,w,view-head,row,active=>rows.findIndex(el=>el.contains(active))*row);
    scroll(stock,x,top+head,w,view-head,rows.length*row,(t,clipHit)=>{
      rows.forEach((el,i)=>{
        const at=t+i*row,mid=at+row/2,cy=mid-(narrow?em*.68:0);
        const selected=el.classList.contains('selected'),invalid=el.classList.contains('invalid');
        const [less,more]=all(el,'button'),field=el.querySelector('input');
        const [name,count,unit,cost]=all(el,'span').map(read);
        if(selected)rect(left,at,span,row,gradient(left,at,right,at,'#2d6885cf','#3a637964'));
        if(selected||invalid)rect(left,at,2,row,invalid?'#ffac93':gold);
        rect(left,at+row-1,span,1,'#d7b4731f');
        const art=el.querySelector('canvas')?.nativeImage,s=art?(narrow?1.55:2)*em:0;
        const nameY=narrow?mid-em*1.27:mid;
        if(art)g.drawImage(art,left+6,nameY-s/2,s,s);
        const indent=art?s+6:0;
        label(name,left+6+indent,nameY,em*1.08,selected?'#ffe1a6':ivory,nameWidth-indent);
        if(narrow){
          label(headers[1]+' · '+count,left+6,mid+em*.24,em*.9,ivory,nameWidth,'left','',system);
          label(unit+' each',left+6,mid+em*1.48,em*.9,gold,nameWidth,'left','',system);
        }else{
          label(count,owned,mid,em,ivory,span*.12,'center','',system);
          label(unit,price,mid,em,gold,span*.13,'center','',system);
        }
        label(narrow?headers[4]+' · '+cost:cost,narrow?quantity:right,narrow?mid+em*1.45:mid,
          em,invalid?'#ffac93':selected?gold:muted,narrow?controls:span*.12,narrow?'center':'right','',system);
        const by=cy-side/2;
        for(const [btn,bx] of [[less,quantity-controls/2],[more,quantity+controls/2-side]]){
          const active=!btn.disabled&&(hover(btn)||focus(btn));
          rect(bx,by,side,side,active?'#594828':'#0b1920',btn.disabled?'#616971':active?ivory:gold);
          label(read(btn),bx+side/2,cy,em*1.36,btn.disabled?muted:ivory,side,'center','',system);
          clipHit(btn,bx,by,side,side);
        }
        const bx=quantity-box/2;
        rect(bx,by,box,side,'#040a0dba',invalid?'#ffac93':focus(field)?ivory:hover(field)?gold:'#a68d5e94');
        if(focus(field)){
          const width=Math.min(box-8,measure(field.value,em,'',system));
          if(field.nativeSelected&&width)rect(quantity-width/2-2,cy-em*.65,width+4,em*1.3,'#385983');
          else rect(quantity+width/2+1,cy-em*.65,1,em*1.3,ivory);
        }
        label(field.value,quantity,cy,em,ivory,box-8,'center','',system);
        clipHit(field,bx,by,box,side);
      });
    });
  }
  return {height:head+row*rows.length,paint};
}

function spellGrid(ui,{stock,x,w,left,span,em,gap}){
  const {g,W}=ui;
  const {rect,gradient,label,hover,focus,scroll}=chrome(ui);
  const columns=W>1120&&stock.children.length!==6?4:W>850?3:W>570?2:1;
  const cell=(span+gap)/columns-gap,row=em*2.7,chapter=em*2.02;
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
  function paint(top,view){
    const bottom=top+view;
    followFocus(stock,w,view,row,active=>{
      for(const {buttons,offset} of sections){
        const index=buttons.indexOf(active);
        if(index>=0)return offset+chapter+row*index;
      }
    });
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
  }
  return {height:content,paint};
}
