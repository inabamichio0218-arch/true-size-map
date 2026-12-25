const $ = selector => document.querySelector(selector)
const ctx = $('canvas').getContext('2d')
const range = $('input')
const title = $('h1')
const question = title.innerHTML
const projection = d3.geoMercator().rotate([-37,0]).scale(1920/(2*Math.PI)).translate([960,830])
const path = d3.geoPath(projection,ctx)

// Cache the fixed geography at the maximum camera resolution.
const background = document.createElement('canvas')
background.width = 2880
background.height = 1620
const base = background.getContext('2d')
base.scale(1.5,1.5)
base.fillStyle = '#D8F2FA'
base.fillRect(0,0,1920,1080)
const trace = d3.geoPath(projection,base)
function paint(shape,fill,stroke,width){
  base.beginPath()
  trace(shape)
  if(fill){base.fillStyle=fill; base.fill()}
  base.strokeStyle=stroke
  base.lineWidth=width
  base.stroke()
}
paint(atlas.world,'#B7DCC8','#487e70',.85)
paint(atlas.africa,'#F4C542','#946A09',2)
paint(atlas.russia,'#20B8D2','#006B80',2)
paint(d3.geoGraticule().step([15,15])(),null,'#164e6d38',1)
paint({type:'LineString',coordinates:Array.from({length:37},(_,i)=>[i*10-180,0])},null,'#16577577',1.7)

// Express every vertex in a frame centered on Siberia, then move that frame.
function rotateShape(shape,rotate){
  return {type:'MultiPolygon',coordinates:shape.coordinates.map(poly=>
    poly.map(ring=>ring.map(point=>rotate(point))))}
}
const local = rotateShape(atlas.russia,d3.geoRotation([-96,-62]))
function positionAt(p){
  return rotateShape(local,d3.geoRotation([-(96-78*p),-(62-53*p)]).invert)
}
function ease(t){
  const x=Math.max(0,Math.min(1,t))
  return x*x*(3-2*x)
}
function label(text,x,y,size){
  ctx.font='bold '+size+'px "Noto Sans CJK JP",sans-serif'
  ctx.textAlign='center'
  ctx.lineJoin='round'
  ctx.strokeStyle='#102e50'
  ctx.lineWidth=7
  ctx.strokeText(text,x,y)
  ctx.fillStyle='white'
  ctx.fillText(text,x,y)
}
function draw(time){
  const p=ease((time-2)/7)
  const zoom=ease((time-5)/4)
  const scale=1+.48*zoom
  ctx.save()
  ctx.translate(960+150*zoom,540-220*zoom)
  ctx.scale(scale,scale)
  ctx.translate(-960,-540)
  ctx.drawImage(background,0,0,1920,1080)
  if(p>0){
    ctx.beginPath()
    path(atlas.russia)
    ctx.fillStyle='rgba(216,242,250,'+(.68*ease(p*5))+')'
    ctx.fill()
    ctx.beginPath()
    path(positionAt(p))
    ctx.lineJoin='round'
    ctx.strokeStyle='white'
    ctx.lineWidth=5
    ctx.stroke()
    ctx.fillStyle='#20B8D2'
    ctx.fill()
    ctx.strokeStyle='#00566C'
    ctx.lineWidth=1.6
    ctx.stroke()
  }
  const [x,y]=projection([96-78*p,62-53*p])
  label('ロシア',x,y+10,44-18*p)
  label('アフリカ',870,916,36-10*zoom)
  ctx.restore()
  const answer=time>=12
  if(answer!==title.parentElement.classList.contains('answer')){
    title.parentElement.classList.toggle('answer',answer)
    title.innerHTML=answer?'<b>アフリカ</b>は<br><span>ロシア</span>の約<strong>1.8</strong>倍！':question
  }
  range.value=time
  $('output').textContent='0:'+String(Math.floor(time)).padStart(2,'0')+' / 0:16'
}
let time=0, start, frame, playing=false
function tick(){
  time=Math.min(16,(performance.now()-start)/1000)
  draw(time)
  if(time>=16) run(false)
  else frame=requestAnimationFrame(tick)
}
function run(on){
  cancelAnimationFrame(frame)
  playing=on
  $('#play').textContent=on?'Ⅱ 一時停止':'▶ 再生'
  if(on){
    if(time>=16) time=0
    start=performance.now()-time*1000
    tick()
  }
}
$('#play').onclick=()=>run(!playing)
$('#reset').onclick=()=>{time=0;run(true)}
range.oninput=()=>{
  time=range.valueAsNumber
  start=performance.now()-time*1000
  draw(time)
}
function record(){
  document.activeElement.blur()
  $('main').classList.toggle('recording')
}
$('#record').onclick=record
$('canvas').onclick=()=>{if($('.recording')) record()}
document.onkeydown=e=>{
  if(e.repeat)return
  if(e.code==='KeyH'||(e.code==='Escape'&&$('.recording')))record()
  if(e.code==='Space'){e.preventDefault();run(!playing)}
  if(e.code==='KeyR')$('#reset').click()
}
draw(0)

// Run verifyAreas() in the browser console to reproduce the area check.
function verifyAreas(){
  const area = shape => d3.geoArea(shape)*6371**2
  const russia = area(atlas.russia)
  const africa = area(atlas.africa)
  let maxError = 0
  for(let i=0;i<=100;i++){
    maxError=Math.max(maxError,Math.abs(area(positionAt(i/100))-russia))
  }
  if(maxError>0.001 || (africa/russia).toFixed(1)!=='1.8') throw Error('面積の検証に失敗')
  return {russia,africa,ratio:africa/russia,maxError}
}
