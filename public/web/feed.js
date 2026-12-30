const nav=document.querySelector('.nav')
const toggle=document.querySelector('.menu-button')
toggle.addEventListener('click',()=>{
  toggle.setAttribute('aria-expanded',nav.classList.toggle('is-open'))
})
if(location.pathname==='/' && location.hash && !document.getElementById(location.hash.slice(1))){
  location.replace('/panel'+location.hash)
}
function card(cup,champion){
  const item=document.createElement('a')
  item.href='/panel#copa/'+cup.id
  item.className='competition'
  const date=cup.date.slice(0,10).split('-').reverse().join('/')
  const status=cup.champ!==null?'Finalizado':cup.games.length?'En juego':'Inscripción'
  const title=champion?cup.teams[cup.champ].name:cup.name
  const details=champion?cup.name:cup.teams.length+' / '+cup.size+' equipos · $'+cup.prize.toLocaleString('es-AR')+' en premios'
  for(const [tag,text] of [['small',champion?'Campeón · CS2':status+' · CS2'],['h3',title],['p',details],['strong',date+' · '+cup.date.slice(11,16)+' ART ↗']]){
    const el=document.createElement(tag)
    el.textContent=text
    item.append(el)
  }
  return item
}
const feeds=[...document.querySelectorAll('[data-feed]')].map(el=>({
  el,empty:el.cloneNode(true),previous:null
}))
let pending=false
async function update(){
  if(pending || document.hidden)return
  pending=true
  try{
    const response=await fetch('/api',{cache:'no-store',signal:AbortSignal.timeout(10000)})
    if(!response.ok)throw Error('API')
    const {cups}=await response.json()
    const active=cups.filter(c=>c.champ===null).sort((a,b)=>a.date.localeCompare(b.date))
    const past=cups.filter(c=>c.champ!==null).sort((a,b)=>b.date.localeCompare(a.date))
    const winners=past.filter(c=>c.teams[c.champ])
    for(const feed of feeds){
      const {el,empty}=feed
      const key=el.dataset.feed
      const list={active,past,winners}[key]
      const shown=document.querySelector('.hero-section')?list.slice(0,4):list
      const nodes=shown.map(c=>card(c,key==='winners'))
      const signature=nodes.map(n=>n.outerHTML).join('')
      if(signature===feed.previous)continue
      el.className=nodes.length?'competition-list':empty.className
      el.replaceChildren(...(nodes.length?nodes:empty.cloneNode(true).childNodes))
      feed.previous=signature
    }
  }catch{
    for(const {el,previous} of feeds){
      if(previous===null)el.textContent='No se pudieron cargar los datos. Reintentando…'
    }
  }finally{pending=false}
}
if(feeds.length){
  update()
  setInterval(update,5000)
  document.addEventListener('visibilitychange',update)
  window.addEventListener('focus',update)
}
