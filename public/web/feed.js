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
const feeds=document.querySelectorAll('[data-feed]')
async function update(){
  const response=await fetch('/api')
  if(!response.ok)throw Error('API')
  const state=await response.json()
  const cups=state.cups.filter(c=>!c.practice && !c.log.some(e=>e.label==='Práctica creada con pagos ficticios'))
  const active=cups.filter(c=>c.champ===null).sort((a,b)=>a.date.localeCompare(b.date))
  const past=cups.filter(c=>c.champ!==null).sort((a,b)=>b.date.localeCompare(a.date))
  const winners=past.filter(c=>c.teams[c.champ] && c.games.at(-1)?.score)
  for(const el of feeds){
    const key=el.dataset.feed
    const list={active,past,winners}[key]
    if(!list.length)continue
    el.className='competition-list'
    const shown=document.querySelector('.hero-section')?list.slice(0,4):list
    el.replaceChildren(...shown.map(c=>card(c,key==='winners')))
  }
}
if(feeds.length)update().catch(()=>{
  for(const el of feeds)el.textContent='No se pudieron cargar los datos. Recargá la página para reintentar.'
})
