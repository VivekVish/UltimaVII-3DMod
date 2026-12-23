// The black and gold carpet and the violet chair share an eightfold
// rosette. The carpet atlas uses two square repeats down the central pass.
export function courtBrocade(g,random,carpet) {
  const gold='#c59847',light='#ffe29b',bronze='#895533',teal='#376169'
  const ground=carpet?'#191824':'#55205e',edge=carpet?'#312a35':'#803965'
  function star(x,y,outer,inner,count,fill,stroke,w=1) {
    g.beginPath()
    for(let j=0;j<2*count;j++){
      const a=j*Math.PI/count,r=j%2?inner:outer
      g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)
    }
    g.closePath()
    if(fill){g.fillStyle=fill;g.fill()}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}
  }
  function palm(x,y,a,r) {
    g.save()
    g.translate(x,y)
    g.rotate(a)
    g.scale(r,r)
    g.fillStyle=bronze
    g.fill(new Path2D('M0 0 Q-27 -33 -23 -70 Q-5 -56 0 -28 Q5 -56 23 -70 Q27 -33 0 0'))
    g.fillStyle=gold
    g.fill(new Path2D('M0 -14 Q-18 -51 0 -96 Q18 -51 0 -14'))
    g.fillStyle=light
    g.fill(new Path2D('M0 -31 L-3 -64 L0 -85 L3 -64 Z'))
    g.restore()
  }
  g.fillStyle=ground
  g.fillRect(0,0,512,512)
  for(let x=0;x<=512;x+=32)for(let y=0;y<=512;y+=32){
    star(x,y,17,13,8,edge,ground)
    star(x,y,9,4,4,ground)
    star(x+16,y+16,5,3,4,(x+y)%64===0?bronze:edge)
  }
  g.translate(256,256)
  for(let i=0;i<4;i++){
    const along=carpet?i%2===1:true
    if(along){
      for(const [y,w,c] of [[0,3,ground],[3,5,bronze],[8,2,light],[11,27,ground],[38,5,gold],[45,2,light],[50,6,ground],[56,1,bronze]]){
        g.fillStyle=c
        g.fillRect(-256,y-256,512,w)
      }
      for(let j=-7.5;j<8;j++){
        star(j*32,-232,14,8,8,bronze,gold,1)
        star(j*32,-232,7,4,8,light)
      }
    }
    g.rotate(Math.PI/2)
  }
  for(const [outer,inner,c,d,w] of [[192,129,ground,bronze,2],[178,119,teal,gold,4],
    [166,112,ground,light,1.2],[118,100,edge,bronze,2],[99,87,ground,gold,3]]){
    star(0,0,outer,inner,8,c,d,w)
  }
  for(let i=0;i<8;i++){
    palm(0,-88,0,.672)
    g.rotate(Math.PI/4)
  }
  star(0,0,81,59,16,edge,bronze,4)
  star(0,0,62,38,8,gold,light,2)
  star(0,0,42,29,8,ground)
  star(0,0,19,13,8,light)
  for(let i=0;i<1024;i++){
    g.fillStyle=random()<.5?'#fff8e41a':'#2d130e30'
    g.fillRect(i/2-256,-256,.23,512)
    g.fillStyle=random()<.5?'#d5b46b19':'#03061631'
    g.fillRect(-256,i/2-256,512,.29)
  }
}

// Glazed tiles use the same star as the throne canopy. Four designs share
// one material. Leave a small gutter around each cut for the mip levels.
export const tileCuts={
  sun:[0,0,256,256],field:[256,0,256,256],
  vine:[0,256,512,128],braid:[0,384,512,128]
}

export function palaceTiles(g,random){
  const ink='#10182a',blue='#133755',sea='#17737a',jade='#70c3af'
  const gold='#e6b257',ochre='#a86332',cream='#ffe9b6',wine='#742837'
  function star(x,y,r,t,n,fill,line,w=1){
    g.beginPath()
    for(let i=0;i<n*2;i++){
      const a=i*Math.PI/n,d=i%2?t:r
      g.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d)
    }
    g.closePath()
    g.fillStyle=fill
    g.fill()
    if(line){g.lineWidth=w;g.strokeStyle=line;g.stroke()}
  }
  function tile(key,paint){
    const [x,y,w,h]=tileCuts[key]
    g.save()
    g.beginPath()
    g.rect(x,y,w,h)
    g.clip()
    g.translate(x+w/2,y+h/2)
    g.fillStyle=blue
    g.fillRect(-w/2,-h/2,w,h)
    paint()
    // Recess the rim in its bed of dark grout.
    for(const [size,c] of [[14,'#0c061c65'],[6,ochre],[3,ink]]){
      g.strokeStyle=c
      g.lineWidth=size
      g.strokeRect(-w/2,-h/2,w,h)
    }
    g.restore()
  }
  const bud=new Path2D('M0 -21 Q-7 -34 -16 -42 Q-22 -54 -9 -67 Q0 -76 0 -90 Q0 -76 9 -67 Q22 -54 16 -42 Q7 -34 0 -21Z')
  const leaf=new Path2D('M0 -76 Q-10 -64 -8 -48 Q-7 -43 0 -39 Q7 -43 8 -48 Q10 -64 0 -76Z')
  tile('sun',()=>{
    star(0,0,168,124,8,ink,sea,9)
    star(0,0,123,89,16,sea,gold,2)
    star(0,0,116,82,8,blue,cream,3)
    for(let i=0;i<8;i++){
      g.rotate(Math.PI/4)
      g.fillStyle=i%2?sea:wine
      g.strokeStyle=gold
      g.lineWidth=2
      g.fill(bud)
      g.stroke(bud)
      g.fillStyle=i%2?jade:gold
      g.fill(leaf)
      star(0,-99,7,4,4,cream)
      star(34,-78,13,6,6,ochre,gold)
      star(34,-78,5,3,4,cream)
    }
    star(0,0,43,24,8,gold,ink,3)
    star(0,0,32,18,8,ink,cream)
    star(0,0,15,9,8,cream)
  })
  tile('field',()=>{
    for(let x=-128;x<=128;x+=64)for(let y=-128;y<=128;y+=64){
      star(x,y,32,22,8,ink,jade,1.5)
      star(x,y,25,16,8,random()<.5?blue:sea,gold)
      star(x,y,12,5,4,cream)
      star(x+32,y+32,22,8,4,wine,gold)
    }
  })
  const tendril=new Path2D('M-64 21 Q-14 21 -8 -16 Q-2 -45 21 -37 C48 -29 31 -3 15 -15 Q29 -12 25 -22 C16 -36 2 -23 0 0 Q-12 36 -64 21Z')
  for(const key of ['vine','braid'])tile(key,()=>{
    for(const y of [-1,1])for(const [edge,width,c] of [[56,4,gold],[50,4,sea],[45,1,cream]]){
      g.fillStyle=c
      g.fillRect(-256,y*edge-width/2,512,width)
    }
    for(let x=-256;x<=256;x+=128){
      if(key==='vine'){
        g.save()
        g.translate(x+64,0)
        for(let i=0;i<2;i++){
          g.fillStyle=jade
          g.fill(tendril)
          g.rotate(Math.PI)
        }
        g.restore()
      }else{
        star(x+64,0,63,14,4,sea,gold,3)
        star(x+64,0,16,7,8,blue,cream)
      }
      star(x,0,45,27,8,ink,ochre,5)
      star(x,0,41,24,8,key==='vine'?wine:blue,cream,2)
      star(x,0,26,16,8,gold,ink,2)
      star(x,0,15,9,8,ink)
      star(x,0,7,5,4,cream)
    }
  })
  // Fine grout lines break up the large glazed fields without geometry.
  for(let i=0;i<512;i+=16){
    g.fillStyle='#110d2244'
    g.fillRect(0,i,512,.68)
    g.fillRect(i,0,.68,512)
  }
}
