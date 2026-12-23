// The brass survey marks on the two wall reliefs are repeated on the
// paving. Keep the four cuts on one sheet so the entire passage batches.
export const cuts={
  flags:[0,0,256,256],seal:[256,0,256,256],
  braid:[0,256,64,256],recess:[64,256,192,256],coffer:[256,256,256,256]
}

export function deceitTiles(g,random){
  const tau=Math.PI*2
  const gilt='#ddab66',umber='#573e30',green='#46736d',silver='#d1c5aa',slate='#35383b'
  g.lineJoin='round'
  function path(points,close=true){
    g.beginPath()
    for(const [x,y] of points)g.lineTo(x,y)
    if(close)g.closePath()
  }
  function circle(radius){
    g.beginPath()
    g.arc(0,0,radius,0,tau)
  }
  function fill(color){
    g.fillStyle=color
    g.fill()
  }
  // A shadowed channel and a worn, narrow lip, including on curved cuts.
  function line(width,color=gilt){
    for(const [w,c] of [[width+2.8,'#1c1918bc'],[width+1,umber],[width,color],[width*.31,'#fff4c36b']]){
      g.lineWidth=w
      g.strokeStyle=c
      g.stroke()
    }
  }
  function repeat(n,draw){
    g.save()
    for(let i=0;i<n;i++){
      draw(i)
      g.rotate(tau/n)
    }
    g.restore()
  }
  function age(w,h){
    // Water staining, pits, and chips in the inlay, under the fine grain.
    for(let i=0;i<w*h/90;i++){
      const x=random()*w,y=random()*h,r=.15+random()**5*8
      g.fillStyle=['#473b3240','#262e3047','#70857057','#e1cb972e'][i%4]
      g.beginPath()
      g.ellipse(x,y,r,r*.58,random()*tau,0,tau)
      g.fill()
    }
    for(let i=0;i<w*h/7000;i++){
      let x=random()*w,y=random()*h,a=random()*tau
      const points=[[x,y]]
      for(let j=0;j<14;j++){
        a+=(random()-.5)*1.4
        x+=Math.sin(a)*(random()*7+1)
        y+=Math.cos(a)*(random()*7+1)
        points.push([x,y])
      }
      g.translate(.75,.36)
      path(points,false)
      g.strokeStyle='#f5e3bf5c'
      g.lineWidth=1.35
      g.stroke()
      g.translate(-.75,-.36)
      path(points,false)
      g.strokeStyle='#27231dad'
      g.lineWidth=.48+random()*.88
      g.stroke()
    }
  }
  function paint(key,base,draw){
    const [x,y,w,h]=cuts[key]
    g.save()
    g.translate(x,y)
    g.beginPath()
    g.rect(0,0,w,h)
    fill(base)
    g.clip()
    g.save()
    g.translate(w/2,h/2)
    draw()
    g.restore()
    age(w,h)
    g.restore()
  }
  paint('flags','#302c2b',()=>{
    g.translate(-128,-128)
    const rows=[0,67,119,168,256]
    const tones=['#a49e8f','#a9a89f','#948675','#ac9983','#888375','#b0a797','#777870']
    for(let j=0;j<4;j++){
      let l=0
      while(l<256){
        const t=rows[j]+.58,b=rows[j+1]-.58
        let r=l+49+random()*52
        if(r>209)r=256
        path([[l+1,t+4],[l+4,t],[r-3,t+.32],[r-.5,t+3],[r-1,b-1],
          [r-4,b],[l+1+random()*8,b],[l+.5,b-random()*9]])
        fill(tones[Math.floor(random()*tones.length)])
        g.strokeStyle='#47382f93'
        g.lineWidth=2
        g.stroke()
        path([[l+1,t+5],[l+5,t+1],[r-4,t+1]],false)
        g.strokeStyle='#e2d9be9e'
        g.lineWidth=1.15
        g.stroke()
        l=r
      }
    }
  })
  paint('braid',green,()=>{
    for(const s of [-1,1]){
      for(const x of [20,27]){
        path([[s*x,-128],[s*x,128]],false)
        line(x===20?3:1,x===20?gilt:silver)
      }
      const lace=[]
      for(let i=-4;i<4;i++)lace.push([0,i*32],[s*13,i*32+16])
      lace.push([0,128])
      path(lace,false)
      line(2.5,silver)
    }
    for(let y=-112;y<=112;y+=32){
      path([[0,y-5],[4,y],[0,y+5],[-4,y]])
      fill(gilt)
    }
  })
  paint('seal','#888578',()=>{
    for(const s of [-1,1])for(const t of [-1,1]){
      path([[s*123,t*123],[s*63,t*123],[s*101,t*101],[s*123,t*63]])
      fill(green)
      line(2)
    }
    circle(119)
    fill('#4e5a57')
    line(5,silver)
    circle(98)
    fill('#a6987d')
    line(3)
    circle(88)
    fill('#393d3e')
    line(2,silver)
    repeat(72,i=>{
      path([[0,-113],[0,i%3?-108:-102]],false)
      line(i%3?1.2:3,i%3?gilt:silver)
    })
    repeat(3,()=>{
      path([[-68,39],[0,-79],[0,0]])
      fill('#527775')
      line(4)
      path([[-55,24],[-6,-56],[-6,-4]])
      line(1.6,silver)
    })
    repeat(3,()=>{
      path([[0,9],[15,29],[0,23],[-15,29]])
      fill(green)
      line(2)
    })
    circle(7)
    fill(silver)
    line(2)
    // Split along the courses the mosaic was originally bedded in.
    for(const n of [-62,3,67]){
      path([[-128,n],[128,n]],false)
      g.strokeStyle='#25232797'
      g.lineWidth=1.6
      g.stroke()
    }
  })
  paint('coffer',slate,()=>{
    repeat(4,()=>{
      path([[-121,-121],[121,-121],[94,-94],[-94,-94]])
      fill('#867361')
      line(4,silver)
      path([[-79,-84],[79,-84],[0,-55]])
      fill(green)
      line(3)
      path([[0,-118],[14,-106],[0,-96],[-14,-106]])
      fill(green)
      line(2)
    })
    repeat(8,()=>{
      path([[0,0],[-12,-29],[0,-71],[12,-29]])
      fill('#857760')
      line(3,silver)
    })
    circle(19)
    fill(green)
    line(4)
  })
  paint('recess','#443e3d',()=>{
    for(const s of [-1,1]){
      path([[s*86,125],[s*86,-66],[0,-122],[s*67,-59],[s*67,125]])
      fill(green)
      line(3)
      for(let i=0;i<7;i++){
        const y=-51+i*26
        path([[s*10,y+18],[s*55,y],[s*55,y+9],[s*10,y+25]])
        fill('#857966')
        line(1.2,silver)
      }
    }
  })
}
