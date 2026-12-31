window.teamLogo=function(club){
  if(!club?.picture)return ''
  return '<img class="team-logo" alt="" src="/picture/'+encodeURIComponent(club.id)+'?v='+encodeURIComponent(club.picture)+'">'
}
// Totales ponderados por rondas. El resultado del equipo no interviene.
window.individualRating=function({rounds,kills,deaths,damage,mvp}){
  if(!rounds)return null
  const unit=x=>Math.min(1,Math.max(0,x))
  return Math.round(100*(35*unit(kills/rounds)+35*unit(damage/(120*rounds))+
    20*unit(1-deaths/rounds)+10*unit(mvp/(0.2*rounds))))/100
}
window.weeklyBoard=function(cups,limit=Infinity,now=Date.now(),selected='',clubs=[]){
  const day=new Date(now-10800000)
  day.setUTCHours(0,0,0,0)
  day.setUTCDate(day.getUTCDate()-(day.getUTCDay()+6)%7)
  const historic=selected==='#historico'
  const start=historic?0:day.getTime()+10800000
  const ranks=[new Map(),new Map()]
  for(const cup of cups){
    const practice=cup.practice||cup.log?.some(e=>e.label==='Práctica creada con pagos ficticios')
    const table=ranks[practice?1:0]
    for(const game of cup.games){
      if(!game.score||!(game.closed>=start&&game.closed<=now))continue
      for(const side of game.pair){
        const team=cup.teams[side]
        team.players.forEach((name,k)=>{
          const id=team.ids?.[k]
          const key=id||cup.id+'-'+side+'-'+k
          const path=id?'perfil/'+cup.id+'/'+encodeURIComponent(id):'jugadores/'+cup.id+'/'+side+'/'+k
          const row=table.get(key)||{name,team:team.name,club:team.club,path,games:0,mvp:0,kills:0,deaths:0,rounds:0,damage:0}
          const stats=game.stats?.[game.pair.indexOf(side)*5+k]
          if(!stats)return
          row.games++
          row.rounds+=game.score[0]+game.score[1]
          for(const key of ['kills','deaths','damage','mvp'])row[key]+=stats[key]
          row.points=window.individualRating(row)
          table.set(key,row)
        })
      }
    }
  }
  const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const label=d=>new Date(d).toISOString().slice(5,10).split('-').reverse().join('/')
  let html='<div class="weekly"><small>CS2 · '+label(start)+' – '+label(start+6*86400000)+' · ART</small><h2>Jugadores de la semana</h2>'
  if(historic)html='<div class="weekly"><small>CS2 · Todas las fechas</small><h2>Ranking histórico</h2>'
  for(const [i,table] of ranks.entries()){
    if(!table.size||(i&&limit!==Infinity&&ranks[0].size))continue
    if(i)html+='<small>Práctica · datos simulados · fuera del ranking oficial</small>'
    const list=[...table.values()].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name))
    let place=1
    list.slice(0,limit).forEach((r,k)=>{
      const prev=list[k-1]
      if(prev&&prev.points!==r.points)place=k+1
      html+='<a href="/jugadores#'+r.path+'"><em>'+String(place).padStart(2,'0')+'</em><span>'+safe(r.name)+'<small>'+window.teamLogo(clubs.find(t=>t.id===r.club))+safe(r.team)+' · '+r.games+' PJ · '+(r.damage/r.rounds).toFixed(1)+' ADR</small></span><b>'+r.points.toFixed(2)+' / 100</b></a>'

    })
  }
  if(!ranks.some(t=>t.size))html+='<p>Todavía no hay estadísticas individuales esta semana.</p>'
  return html+(limit===Infinity?'<p>Rating por ronda sobre 100. Bajas (35), daño (35), supervivencia (20) y MVP (10). Los máximos se alcanzan con 1 baja, 120 de daño, 100 % de supervivencia y 1 MVP cada 5 rondas. </p>':'<a href="/jugadores">Ver ranking completo →</a>')+'</div>'
}

;(()=>{
if(!document.querySelector(".nav"))return
if(location.search==='?preview=1')document.addEventListener('click',e=>{
  const a=e.target.closest('a')
  if(a&&a.origin===location.origin&&a.pathname!=='/panel'&&!a.search)a.search='?preview=1'
},true)
if(location.search!=='?preview=1')window.addEventListener('storage',e=>{
  if(e.key==='ot-publication')location.reload()
})
const demo=location.search==='?demo=1'
if(demo){
  document.body.insertAdjacentHTML('afterbegin','<div class="preview-label">EXHIBICIÓN · Datos simulados · <a href="/inicio" id="leave-demo">Salir de la demo</a></div>')
  document.addEventListener('click',e=>{
    const link=e.target.closest('a')
    if(link&&link.id!=='leave-demo'&&link.origin===location.origin&&link.pathname!=='/panel'&&!link.search)link.search='?demo=1'
  },true)
}
const nav=document.querySelector('.nav')
const arena=document.getElementById('arena')
for(const [path,title] of [['/partidas','Partidas'],['/estadisticas','Estadísticas'],['/hall-of-fame','Hall of Fame']]){
  const a=document.createElement('a')
  a.href=path;a.textContent=title
  if(location.pathname.replace(/\/$/,'')===path){a.className='active';a.setAttribute('aria-current','page')}
  nav.insertBefore(a,nav.querySelector('[href="/legales"]'))
}
document.addEventListener('change',event=>{
  const key=event.target.dataset.duel
  if(!key)return
  const pair=Array.from(document.querySelectorAll('[data-duel]')).filter(x=>x.dataset.duel===key)
  if(pair.length===2)location.hash=key+'/'+pair.map(x=>x.value).join('/')
})
const toggle=document.querySelector('.menu-button')
toggle.addEventListener('click',()=>{
  toggle.setAttribute('aria-expanded',nav.classList.toggle('is-open'))
})
if(location.pathname==='/' && location.hash && !document.getElementById(location.hash.slice(1))){
  location.replace('/panel'+location.hash)
}
function card(cup,champion,clubs){
  const item=document.createElement('a')
  const team=cup.teams[cup.champ]
  item.href=!champion?'/torneos#copa/'+cup.id:team.club?'/equipos#club/'+team.club:'/equipos#plantel/'+cup.id+'/'+cup.champ
  item.className='competition'
  if(!champion)item.insertAdjacentHTML('afterbegin',cupImage(cup.id))
  const date=cup.date.slice(0,10).split('-').reverse().join('/')
  const status=cup.champ!==null?'Finalizado':cup.games.length?'En juego':'Inscripción'
  const title=champion?cup.teams[cup.champ].name:cup.name
  const details=champion?cup.name:cup.teams.length+' / '+cup.size+' equipos · $'+cup.prize.toLocaleString('es-AR')+' en premios'
  for(const [tag,text] of [['small',champion?'Campeón · CS2':status+' · CS2'],['h3',title],['p',details],['strong',date+' · '+cup.date.slice(11,16)+' ART ↗']]){
    const el=document.createElement(tag)
    el.textContent=text
    if(champion&&tag==='h3')el.insertAdjacentHTML('afterbegin',window.teamLogo(clubs.find(t=>t.id===team.club)))
    item.append(el)
  }
  return item
}
const homeHero=document.querySelector('.hero-section')
if(homeHero){
  document.body.classList.add('ot-home')
  // Conservar los textos personalizados y las claves del editor.
  const defaults=new Map([
    ['Built for competition.','Counter-Strike 2  /  5 vs. 5  /  Argentina'],
    ['Organizamos torneos de esports con produccion competitiva, identidad de marca y una experiencia clara para equipos, jugadores y comunidades.','Armá tu equipo, competí en torneos de CS2 y seguí cada cruce hasta la final.'],
    ['Ver torneos activos','Ver torneos'],['Ultimos campeones','Últimos campeones'],
    ['Proximos torneos','Próximos torneos'],['No hay torneos activos actualmente','Todavía no hay inscripciones abiertas'],
    ['Muy pronto vamos a anunciar nuevas competencias.','Las próximas fechas se publican acá.'],
    ['Quienes somos','Quiénes somos'],['Competencia con identidad Overtime.','Overtime Esports'],
    ['Creamos torneos donde la organizacion, los fixtures, la comunicacion y la puesta visual trabajan para que competir se sienta serio desde el primer contacto.','Organizamos torneos de Counter-Strike 2 en Argentina. Acompañamos a los equipos desde la inscripción hasta la final.'],
    ['Operacion preparada','Organización'],['Marca consistente','Cobertura'],
    ['Piezas alineadas al universo Overtime.','Resultados, estadísticas y transmisiones de finales.'],
    ['Ultimas publicaciones','Últimas publicaciones'],['Listos para abrir la proxima llave.','Hablá con Overtime']
  ])
  const walker=document.createTreeWalker(document.querySelector('main'),NodeFilter.SHOW_TEXT)
  while(walker.nextNode()){
    const node=walker.currentNode, key=node.data.trim()
    if(defaults.has(key)&&!node.parentElement.closest('.ot-partner,.ot-story'))node.data=node.data.replace(key,defaults.get(key))
  }
  const primary=homeHero.querySelector('.primary-button')
  if(primary&&primary.hash==='#torneos-activos'&&document.querySelector('.tournament-strip')?.hidden)primary.href='/torneos'
  const addLink=(parent,url,text)=>{
    if(!parent)return
    const a=document.createElement('a')
    a.href=url;a.textContent=text;a.className='home-link'
    parent.append(a)
  }
  addLink(document.querySelector('.ally-strip'),'/sponsorea','Sumá tu marca ↗')
  const grid=document.querySelector('.with-chart')
  if(grid&&!grid.closest('[hidden]')&&!document.querySelector('.ot-extra')?.hidden){
    const recent=document.querySelector('.ot-columns .recent'),teams=document.querySelector('.ot-columns .teams')
    if(recent)grid.firstElementChild.append(recent)
    if(teams)grid.querySelector('#weekly').after(teams)
    const aside=document.createElement('div')
    aside.className='home-ranks'
    grid.append(aside)
    aside.append(grid.querySelector('#weekly'))
    if(teams)aside.append(teams)
    addLink(recent?.querySelector('h2'),'/partidas','Ver partidas →')
    addLink(teams?.querySelector('h2'),'/equipos','Ver todos →')
  }
}

const catalogPage=location.pathname.replace(/\/$/,'')==='/torneos'
if(catalogPage)document.body.classList.add('ot-catalog')
const feeds=[...document.querySelectorAll('[data-feed]')].map(el=>({
  el,empty:el.cloneNode(true),previous:null
}))
const main=document.querySelector('main')
const original=main.firstElementChild
const detail=document.createElement('section')
detail.className='page-section'
detail.hidden=true
main.append(detail)
let lastRoute,latest,previousRecord
function display(data){
  const route=location.hash.slice(1)
  const html=publicRecords(data,route)
  if(previousRecord!==html){
    detail.innerHTML=html
    detail.hidden=!html
    original.hidden=!!html
    const [mode,type,left,right]=route.split('/')
    detail.querySelectorAll('[data-duel]').forEach((el,i)=>{
      if(el.dataset.duel===mode+'/'+type)el.value=i%2?right:left
    })
    previousRecord=html
  }
  if(!route.match(/^(oficial|practica)\//)&&lastRoute!==route&&lastRoute!==undefined&&route!=='contacto'&&route!=='anteriores'&&!document.getElementById(route))window.scrollTo(0,0)
  lastRoute=route
}
let pending=false
async function update(){
  if(pending || document.hidden)return
  pending=true
  try{
    const response=await fetch(demo?'/demo-data':'/api',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10000)})
    if(!response.ok)throw Error('API')
    latest=await response.json()
    display(latest)
    if(!arena)extraContent(latest)
    const {cups,clubs=[]}=latest
    const board=document.getElementById('weekly')
    if(board){
      const content=window.weeklyBoard(cups,board.dataset.full?Infinity:5,Date.now(),location.hash,clubs)
      if(board.dataset.snapshot!==content){
        board.innerHTML=content;board.dataset.snapshot=content
        board.querySelector('.player-summary')?.scrollIntoView({block:'center'})
      }
    }
    const active=cups.filter(c=>c.champ===null).sort((a,b)=>a.date.localeCompare(b.date))
    const past=cups.filter(c=>c.champ!==null).sort((a,b)=>b.date.localeCompare(a.date))
    const winners=past.filter(c=>c.teams[c.champ]).sort((a,b)=>(b.games.at(-1)?.closed||0)-(a.games.at(-1)?.closed||0))
    for(const feed of feeds){
      const {el,empty}=feed
      const key=el.dataset.feed
      const list={active,past,winners}[key]
      const shown=document.querySelector('.hero-section')?list.slice(0,4):list
      const nodes=shown.map(c=>catalogPage?cupTile(c,clubs):card(c,key==='winners',clubs))
      if(homeHero&&key==='active')nodes.forEach((node,i)=>{
        const cup=shown[i]
        const label=cup.games.length?'En juego':cup.teams.length>=cup.size?'Cupo completo':'Inscripción abierta'
        node.querySelector('small').textContent=label+(cup.practice?' · Práctica':' · CS2')
        const fee=cup.fee?'$'+cup.fee.toLocaleString('es-AR')+' por equipo':'Gratis'
        node.querySelector('p').append(' · '+fee)
      })
      const signature=nodes.map(n=>n.outerHTML).join('')
      if(signature===feed.previous)continue
      el.className=nodes.length?'competition-list':empty.className
      el.replaceChildren(...(nodes.length?nodes:empty.cloneNode(true).childNodes))
      feed.previous=signature
    }
    applyCaptions()
  }catch(error){
    console.error(error)
    if(arena)arena.textContent='No se pudieron cargar los datos. Reintentando…'
    const board=document.getElementById('weekly')
    if(board&&!board.dataset.snapshot)board.textContent='No se pudo cargar el ranking. Reintentando…'
    for(const {el,previous} of feeds){
      if(previous===null)el.textContent='No se pudieron cargar los datos. Reintentando…'
    }
  }finally{pending=false}
}
if(arena||feeds.length||document.getElementById('weekly')||location.pathname.startsWith('/equipos')){
  window.addEventListener('hashchange',()=>{if(latest)display(latest);update()})
  update()
  setInterval(update,5000)
  document.addEventListener('visibilitychange',update)
  window.addEventListener('focus',update)
}

})()
