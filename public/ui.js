const $=s=>document.querySelector(s)
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=v=>'$'+v.toLocaleString('es-AR')
const date=c=>c.date.slice(0,10).split('-').reverse().join('/')+' · '+c.date.slice(11)+' ART'
const time=t=>new Date(t).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})
const btn=(label,action,id='',style='')=>`<button class="${style}" data-do="${action}" data-id="${esc(id)}">${esc(label)}</button>`
const link=(label,url,style='btn')=>`<a class="${style}" href="#${url}">${esc(label)}</a>`
const panel=(title,body,club)=>`<section class="panel"><h3>${club?window.teamLogo?.(club)||'':''}${esc(title)}</h3>${body}</section>`
const section=t=>'<h2 class="section">'+esc(t)+'</h2>'
const row=(a,b)=>'<div class="spread item"><div>'+a+'</div><div class="actions">'+b+'</div></div>'
const tag=t=>'<span class="tag">'+esc(t)+'</span>'
const metrics=list=>'<div class="metrics">'+list.map(([a,b])=>'<div><small>'+a+'</small><b>'+esc(b)+'</b></div>').join('')+'</div>'
const input=(label,name,type='text',value='',max=32)=>`<label>${label}<input required name="${name}" type="${type}" maxlength="${max}" value="${esc(value)}"></label>`
const form=(action,fields,label,extra='')=>`<form data-action="${action}" ${extra}>${fields}<button class="primary">${label}</button></form>`
const modal=$('dialog')
let state,c,admin,user,page,index,tab,busy=false,serial=0,timer
function toast(text){
  clearTimeout(timer)
  $('#toast').textContent=text;$('#toast').hidden=false
  timer=setTimeout(()=>$('#toast').hidden=true,4500)
}
function popup(title,html){
  $('#form').innerHTML='<h2>'+esc(title)+'</h2>'+html+'<p class="error"></p>'
  if(!modal.open)modal.showModal()
  $('#form input')?.focus()
}
async function api(data){
  const r=await fetch('/api',data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
  const result=await r.json()
  if(!r.ok)throw Error(result.error)
  return result
}
async function refresh(poll=false){
  const request=++serial
  try{
    const next=await api()
    if(request!==serial)return
    if(next.revision!==8){
      $('#app').innerHTML=panel('Actualización disponible','Cerrá la consola anterior de Overtime y ejecutá Iniciar.cmd desde la carpeta actualizada. Después recargá esta página.')
      return
    }
    if(poll&&JSON.stringify(next)===JSON.stringify(state)&&!Array.from(document.querySelectorAll('[data-until]')).some(x=>Number(x.dataset.until)<=Date.now()))return
    if(poll&&next.user==='admin'&&document.querySelector('#cms'))return
    if(poll&&(modal.open||busy||document.activeElement.matches('input:not(#chat),select')))return
    const draft=$('#chat')?.value, typing=document.activeElement.id==='chat', caret=$('#chat')?.selectionStart
    const prior=poll&&state?JSON.stringify(feed()):''
    state=next;render()
    if(audioRoom&&alertsOn){
      const turns=state.cups.flatMap(o=>o.games.map((g,i)=>{
        if(g.score||g.paused||g.pair.includes(null)||!(g.slot>=0||g.chat))return ''
        const turn=g.presence?.includes(false)?(g.slot>=0&&!g.presence[g.slot]?'ready':''):!g.map?(o.teams[g.pair[g.bans.length%2]].mine?'ban'+g.bans.length:''):o.side&&!g.side?(o.teams[g.pair[0]].mine?'side':''):g.live?'live':g.address?'join':''
        return turn?o.id+'-'+i+'-'+turn:''
      })).filter(Boolean)
      if(turns.some(x=>!lastTurns.includes(x)))chime()
      lastTurns=turns
    }
    if(draft&&$('#chat'))$('#chat').value=draft
    if(typing&&$('#chat')){ $('#chat').focus({preventScroll:true});$('#chat').setSelectionRange(caret,caret) }
    if(poll&&!typing&&prior!==JSON.stringify(feed()))toast('Actividad nueva · revisá tus avisos')
  }catch{toast('Sin conexión al servidor local. Reintentando…')}
}
const status=c=>c.champ!==null?'Finalizado':c.games.length?'En juego':c.teams.length===c.size?'Cupo completo':'Inscripción abierta'
const namedTeam=t=>(window.teamLogo?.(state.clubs.find(x=>x.id===t?.club))||'')+esc(t?.name||'Por definir')
const team=i=>namedTeam(c.teams[i])
const ready=g=>!g.pair.includes(null)
function icon(name){
  const paths={
    inicio:'M3 10 12 3l9 7v11h-6v-7H9v7H3z',
    torneos:'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2v2q0 5 5 5m11-7h4v2q0 5-5 5M12 15v5m-5 1h10',
    cuadro:'M3 3h6v5H3zM3 16h6v5H3zM9 5h4v14H9m4-7h8m-3-3 3 3-3 3',
    partidas:'M2 6h20v13H2zM10 10l5 2.5-5 2.5zM8 3h8',
    ranking:'M3 21V11h6v10zm6 0V4h6v17zm6 0v-7h6v7z',
    jugadores:'M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8M4 21v-2q0-5 8-5t8 5v2z',
    equipos:'M9 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8M2 21v-2q0-4 7-4t7 4v2M16 4q6 4 0 8m2 3q4 1 4 6',
    avisos:'M4 17l2-4V9a6 6 0 1 1 12 0v4l2 4zM10 20q2 3 4 0M12 2v1',
    admin:'M3 5h18M3 12h18M3 19h18M8 2v6m8 1v6m-6 1v6',
    calendar:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4',
    target:'M12 1v6m0 10v6M1 12h6m10 0h6M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16',
    arrow:'M4 12h16m-6-6 6 6-6 6',exit:'M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5',
    ticket:'M2 5h20v4a3 3 0 0 0 0 6v4H2v-4a3 3 0 0 0 0-6zM15 6v2m0 3v2m0 3v2'
  }
  return '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="'+(paths[name]||paths.jugadores)+'"/></svg>'
}
function closeRail(){
  document.body.classList.remove('menu-open')
  $('#menu').setAttribute('aria-expanded','false')
}
document.addEventListener('change',e=>{if(e.target.id==='switchCup')location.hash=page+'/'+e.target.value})
$('#menu').onclick=()=>{
  const open=document.body.classList.toggle('menu-open')
  $('#menu').setAttribute('aria-expanded',String(open))
  if(open)$('#rail a').focus()
}
$('#shade').onclick=closeRail
$('#rail').onclick=e=>{if(e.target.closest('a'))closeRail()}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeRail()})
function shell(){
  const entries=[['inicio','Inicio'],['torneos','Torneos'],['partidas','Partidas'],['cuadro','Cuadro'],['equipos',admin?'Equipos':'Mi equipo'],...(person()?[['perfil','Mi perfil']]:[]),...(user?[['avisos','Avisos']]:[]),...(admin?[['admin','Administrar']]:[])]
  const active=page==='perfil'&&location.hash.split('/')[2]!==undefined&&location.hash.split('/')[2]!==user?'jugadores':({sala:'partidas',copa:'torneos',plantel:'equipos',club:'equipos',invitar:'equipos'})[page]||page
  const count=user?feed().length:0
  const live=state.cups.reduce((s,o)=>s+o.games.filter(g=>ready(g)&&!g.score).length,0)
  $('#nav').innerHTML=entries.map(([key,title])=>{
    const label=({inicio:'Competición',equipos:'Comunidad',admin:'Organización'})[key]
    const n=key==='partidas'?live:key==='avisos'?count:0
    return (label?'<small>'+label+'</small>':'')+'<a href="#'+key+'/'+c.id+'" '+(active===key?'class="active" aria-current="page"':'')+'>'+icon(key)+title+(n?'<em>'+n+'</em>':'')+'</a>'
  }).join('')
  $('#context').innerHTML=icon('target')+'<b>Counter-Strike 2</b><span> / </span>'+esc(entries.find(x=>x[0]===active)?.[1]||'Overtime')
  $('#account').innerHTML=(user?'<a class="bell" href="#avisos/'+c.id+'" aria-label="Avisos · '+count+'">'+icon('avisos')+(count?'<em>'+count+'</em>':'')+'</a><a class="who" href="#'+(person()?'perfil':admin?'admin':'avisos')+'/'+c.id+'">'+(person()?portrait(person()):'<img src="/icon.svg" alt="">')+'<b>'+esc(person()?.nick||user)+'</b></a><button data-do="logout" aria-label="Salir" title="Salir">'+icon('exit')+'</button>':btn('Ingresar','access','','primary'))
}
function featured(){
  const open=state.cups.filter(o=>status(o)==='Inscripción abierta').sort((a,b)=>a.date.localeCompare(b.date))
  const now=Date.now()
  return open.find(o=>Date.parse(o.date+':00-03:00')>=now)||open[0]||state.cups.find(o=>status(o)==='En juego')||state.cups[0]
}
function flag(text){
  const mode=['En juego','Veto','Eligiendo lado','En sala'].includes(text)?'live':text==='Inscripción abierta'?'open':'neutral'
  return '<span class="flag '+mode+'"><i></i>'+esc(text)+'</span>'
}
function gameState(g){
  return g.score?'Finalizada':g.paused?'Pausada':g.disputed?'En revisión':g.live?'En vivo':g.presence?.includes(false)?'Presentes '+g.presence.filter(Boolean).length+'/10':!g.map?'Veto':g.deadline&&!g.side?'Eligiendo lado':'En sala'
}
function symbol(t){
  if(!t)return '<span class="monogram empty">?</span>'
  const club=state.clubs.find(x=>x.id===t.club)
  if(club)return portrait(club)
  const initials=t.name.split(/\s+/).slice(0,2).map(x=>x[0]).join('')
  return '<span class="monogram tone'+(t.name.charCodeAt(0)%4)+'">'+esc(initials.toUpperCase())+'</span>'
}
function matchTeam(id){
  return '<div class="matchteam">'+symbol(c.teams[id])+'<h2>'+esc(c.teams[id].name)+'</h2></div>'
}
function rosters(g){
  return '<details class="lineup"><summary>Planteles · 5 contra 5</summary><div>'+g.pair.map(n=>'<section><b>'+team(n)+'</b>'+c.teams[n].players.map((x,i)=>link(x+(i?'':' · Capitán'),c.teams[n].ids?'perfil/'+c.id+'/'+c.teams[n].ids[i]:'jugadores/'+c.id+'/'+n+'/'+i,'playerlink')).join('')+'</section>').join('')+'</div></details>'
}
function fixtures(){
  return state.cups.flatMap(o=>o.games.flatMap((g,i)=>ready(g)?[{o,g,i}]:[]))
}
function matches(list){
  return '<div class="matchlist">'+list.map(({o,g,i})=>'<a class="fixture" href="#sala/'+o.id+'/'+i+'">'+mapPhoto(g.map)+'<small>'+esc(o.name)+' · #'+(i+1)+'</small><div>'+g.pair.map((n,j)=>'<span>'+symbol(o.teams[n])+esc(o.teams[n].name)+'<b>'+(g.score?.[j]??'–')+'</b></span>').join('')+'</div><div class="matchfoot">'+flag(gameState(g))+'<small>'+esc(g.map||'BO1')+'</small><b>'+(g.score?'Ver resultado':g.chat||g.slot>=0?'Entrar a sala':'Ver sala')+' →</b>'+'</div></a>').join('')+'</div>'
}
function matchCenter(){
  const all=fixtures(),mode=location.hash.split('/')[2]||'live'
  if(!admin){
    const own=all.filter(({g,o})=>g.pair.some(n=>o.teams[n].mine||o.teams[n].ids?.includes(user)))
    const list=own.filter(({g})=>mode==='end'?g.score:!g.score)
    return section('Mis partidas')+'<div class="actions tabs">'+link('Por jugar','partidas/'+c.id+'/live')+link('Finalizadas','partidas/'+c.id+'/end')+'</div>'+(list.length?matches(list):panel('Sin partidas en esta sección',link('Ver torneos','torneos/'+c.id)))
  }
  const mine=all.filter(({g,o})=>!g.score&&(g.slot>=0||g.pair.some(n=>o.teams[n].mine)))
  const list=all.filter(({g,o})=>mode==='end'?g.score:mode==='mine'?g.pair.some(n=>o.teams[n].mine):!g.score&&!g.pair.some(n=>o.teams[n].mine))
  return '<div class="cap">Centro de competición</div><h1>Partidas</h1>'+(mine.length&&mode==='live'?panel('Tu próxima partida',matches(mine)):'')+'<div class="actions tabs">'+[['live','Salas abiertas'],['end','Finalizadas'],...(user&&!admin?[['mine','Mis partidas']]:[])].map(([k,t])=>link(t,'partidas/'+c.id+'/'+k,'btn '+(mode===k?'primary':''))).join('')+'</div>'+
    (list.length?matches(list):mine.length&&mode==='live'?'':panel('Sin partidas en esta sección',link('Explorar torneos','torneos/'+c.id)))
}
function cards(list=state.cups){
  return '<div class="grid cups">'+list.map(o=>'<a class="event" href="#copa/'+o.id+'"><div class="poster art'+(o.id%3)+'">'+flag(status(o))+'<small>CS2 &nbsp; 5V5</small>'+icon(o.id%3===0?'target':o.id%3===1?'torneos':'cuadro')+'</div><div class="details"><h3>'+esc(o.name)+'</h3><small>'+icon('calendar')+date(o)+'</small><div class="entry"><b>'+icon('torneos')+money(o.prize)+'</b><span>'+icon('equipos')+o.teams.length+' / '+o.size+'</span></div><progress value="'+o.teams.length+'" max="'+o.size+'"></progress><div class="spread"><small>'+(o.fee?money(o.fee)+' por equipo':'Inscripción gratis')+'</small>'+icon('arrow')+'</div></div></a>').join('')+'</div>'
}
function catalog(){
  const mode=location.hash.split('/')[2]||'all'
  const list=state.cups.filter(o=>mode==='all'||(mode==='open'?!o.games.length:mode==='live'?o.games.length&&o.champ===null:o.champ!==null)).sort((a,b)=>Number(a.champ!==null)-Number(b.champ!==null)||(a.champ!==null?b.date.localeCompare(a.date):a.date.localeCompare(b.date)))
  return '<div class="cap">Counter-Strike 2 / Argentina</div><h1>Torneos</h1><div class="actions tabs">'+[['all','Todos'],['open','Próximos'],['live','En juego'],['end','Finalizados']].map(([k,t])=>link(t,'torneos/'+c.id+'/'+k,'btn '+(mode===k?'primary':''))).join('')+'</div>'+(list.length?cards(list):panel('Sin torneos en esta sección',link('Ver todos','torneos/'+c.id)))
}
function summary(){
  return metrics([['Equipos',c.teams.length+' / '+c.size],['Inscripción por equipo',money(c.fee)],['Premio',money(c.prize)],['Formato','5v5 · BO1']])
}
function home(){
  if(person())return profilePage()
  if(user&&!admin){
    const mine=state.cups.flatMap(o=>o.teams.flatMap((t,n)=>t.mine?[{o,n}]:[]))
    if(mine.length)return section('Mis equipos')+mine.map(({o,n})=>panel(o.teams[n].name,esc(o.name)+' · <a class="btn" href="/equipos#plantel/'+o.id+'/'+n+'">Estadísticas del equipo</a> '+link('Jugar','partidas/'+o.id))).join('')
  }
  const live=fixtures().filter(x=>!x.g.score)
  const recent=fixtures().filter(x=>x.g.score).sort((x,y)=>(y.g.closed||0)-(x.g.closed||0))
  const title=c.name==='Open Cup'?'<img src="/cup.svg" alt="Overtime Open Cup">':'<h1>'+esc(c.name)+'</h1>'
  const other=state.cups.filter(o=>o.id!==c.id)
  return '<section class="hero"><div class="heroBody">'+flag(status(c))+title+'<div class="when">'+icon('calendar')+date(c)+'</div><div class="actions">'+link('Ver torneo →','copa/'+c.id,'btn primary')+link('Ver cuadro','cuadro/'+c.id)+'</div></div><div class="quick">'+
  [['torneos','Premio',money(c.prize)],['ticket','Por equipo',c.fee?money(c.fee):'Gratis'],['equipos','Equipos',c.teams.length+' / '+c.size],['target','Formato','5v5 · BO1']].map(([k,t,v])=>'<div>'+icon(k)+'<span><small>'+t+'</small><b>'+v+'</b></span></div>').join('')+'</div></section>'+
  (live.length||recent.length?'<div class="spread blocktitle"><h2>'+(live.length?'Partidas en curso':'Últimos resultados')+'</h2>'+link('Ver todas →','partidas/'+c.id+'/'+(live.length?'live':'end'),'cap')+'</div>'+matches((live.length?live:recent).slice(0,3)):'')+
  (other.length?'<div class="spread blocktitle"><h2>Más torneos</h2>'+link('Ver todos →','torneos/'+c.id,'cap')+'</div>'+cards(other.slice(0,3)):section('Cómo competir')+'<div class="grid">'+[['01','Creá tu equipo','Reuní a cinco titulares.','equipos'],['02','Inscribite','Reservá el lugar desde la copa.','copa'],['03','Jugá el cruce','Consultá la sala desde el cuadro.','cuadro']].map(([n,t,d,k])=>'<a class="panel step" href="#'+k+'/'+c.id+'"><strong>'+n+'</strong><h3>'+t+'</h3><small>'+d+'</small></a>').join('')+'</div>')
}

function entryGuide(){
  const mine=c.teams.find(t=>t.mine),waiting=c.queue?.find(t=>t.mine)
  const full=c.teams.length>=c.size,t=squad(),captain=t?.captain===user
  const count=t?t.members.length-t.bench.length:0
  const assigned=c.teams.find(e=>e.ids?.includes(user)||e.club&&e.club===t?.id)
  let title,description,action='',step=person()&&(!captain||count!==5)?0:1
  if(mine){
    step=mine.ready?4:mine.paid?3:2
    title=mine.name+' · '+(mine.ready?'Asistencia confirmada':mine.paid?'Cupo reservado':'Pago pendiente')
    description=mine.ready?'Tu equipo está listo para el sorteo.':mine.paid?'Confirmá la asistencia del equipo antes del sorteo.':'El lugar está reservado. La organización debe registrar el pago de '+money(due(c,mine))+'. '+(mine.coupon?'Cupón aplicado: '+mine.coupon+'.':'')
    if(!mine.paid&&!mine.discount)action=btn('Usar cupón','redeem','','primary')
    if(mine.paid&&!mine.ready){
      const start=Date.parse(c.date+':00-03:00')
      if(c.window&&Date.now()<start-c.window*60000)description='El check-in abre '+c.window+' minutos antes del inicio.'
      else if(c.window&&Date.now()>=start)description='El check-in cerró. Contactá a la organización.'
      else action=btn('Hacer check-in','ready',c.teams.indexOf(mine),'primary')
    }
  }else if(waiting){
    title='Lista de espera · Puesto '+waiting.position
    description='Si se libera un lugar, el primer equipo de la lista entra automáticamente. No pagues todavía.'
  }else if(assigned){
    step=assigned.ready?4:2
    title=assigned.name+' · Equipo inscripto'
    description='El capitán gestiona la inscripción y el check-in.'
  }else if(full&&c.waitCount>=c.size){
    title='Lista de espera completa'
    description='No quedan lugares disponibles.'
  }else if(person()&&(!captain||count!==5)){
    title=!t?'Armá tu equipo':!captain?'Inscripción a cargo del capitán':count+' de 5 titulares'
    description=!t?'Creá un equipo o aceptá la invitación de tu capitán.':!captain?'Pedile al capitán que inscriba a los cinco titulares.':'Completá tu plantel para continuar con la inscripción.'
    action=link(t?'Ver mi equipo':'Crear equipo','equipos/'+c.id+'/volver','btn primary')
  }else{
    title=full?'Sumate a la lista de espera':t?t.name+' · Plantel completo':'Reservá tu lugar'
    description=full?'No se cobra por entrar en la lista. Si se libera un lugar, entra el primer equipo en espera.':'Revisá los cinco titulares antes de reservar. '+(c.fee?'El pago se registra por separado.':'La inscripción es gratuita.')
    action=btn(full?'Sumarme a la lista':'Inscribir equipo',full?'wait':'join','','primary')
  }
  const steps=['Plantel','Reserva',c.fee?'Pago':'Sin cargo','Check-in']
  return '<section class="entry-guide"><div class="entry-track">'+steps.map((s,i)=>'<span class="'+(i<step?'on':'')+'">'+(i<step?'✓ ':i+1+' · ')+s+'</span>').join('')+'</div><div class="entry-next"><div><h2>'+esc(title)+'</h2><p>'+esc(description)+'</p></div>'+action+'</div></section>'
}
function reviewEntry(action,t){
  const wait=action==='wait'
  const ids=[user,...t.members.filter(id=>id!==user&&!t.bench.includes(id))]
  const roster=ids.map((id,i)=>'<li><span>'+esc(person(id)?.nick)+'</span><small>'+(i?'Titular':'Capitán')+'</small></li>').join('')
  popup(wait?'Lista de espera':'Revisá tu inscripción',
    '<div class="entry-review"><strong>'+esc(c.name)+'</strong><p>'+date(c)+' · 5v5</p><h3>'+esc(t.name)+' · 5/5</h3><ol>'+roster+'</ol>'+
    '<div class="entry-total">Inscripción por equipo <b>'+(c.fee?money(c.fee)+' ARS':'Gratis')+'</b></div><p>'+
    (wait?'No reservás un cupo ni tenés que pagar todavía. Si se libera un lugar, los equipos entran por orden de llegada.':'El plantel queda fijo para esta copa. '+(c.fee?'Reservar no genera un cobro. La organización registra el pago por separado.':'Después de reservar, confirmá la asistencia.'))+'</p></div>'+
    form(action,'',wait?'Confirmar lista de espera':'Confirmar reserva')+btn('Volver','cancelEntry'))
}

function cup(){
  const open=!c.games.length
  const actions=link('Ver cuadro','cuadro/'+c.id,'btn '+(c.games.length?'primary':''))+link('Planteles','jugadores/'+c.id)+(admin?link('Panel','admin/'+c.id):'')+
    (admin&&open?(c.teams.length===c.size&&c.teams.every(t=>t.ready&&t.paid)?btn('Sortear e iniciar','start','','primary'):tag('Esperando check-in · '+c.teams.filter(t=>t.ready).length+'/'+c.size)):'')
  const list=c.teams.map((t,i)=>row('<b>'+team(i)+'</b> '+(t.mine?tag('Tu equipo'):'')+'<br><small>'+t.players.map(esc).join(' · ')+'</small>',
    tag(t.ready?'Presente':'Sin check-in')+(admin&&!t.ready&&t.ids&&Date.now()>=Date.parse(c.date+':00-03:00')?btn('Revisar ausencia','absence',t.ids[0]):'')+((admin||t.mine)&&c.fee?tag((due(c,t)===0?'Bonificado':t.paid?'Pago registrado':'Pago pendiente')+' · '+money(due(c,t)))+(t.coupon?tag(t.coupon):''):'')+
    (open&&(admin||t.mine)?(admin&&due(c,t)?btn(t.paid?'Revertir pago':'Registrar pago','pay',i):'')+(t.paid&&(admin||t.ready)?btn(t.ready?'Anular check-in':'Check-in','ready',i):'')+(!due(c,t)||!t.paid?btn('Dar de baja','remove',i):''):''))).join('')
  const amount=balance(c).income
  return `<section class="identity">${flag(status(c))}<h1>${esc(c.name)}</h1><p>${date(c)} · Counter-Strike 2</p><div class="actions">${actions}</div></section>`+summary()+(!admin&&open?entryGuide():'')+
    (admin?'<div class="tools actions">'+icon('admin')+(c.teams.length?'':btn('Editar torneo','edit')+btn('Configurar reglamento','rules'))+btn('Repetir torneo','series')+btn('Exportar CSV','csv')+btn('Eliminar torneo','deleteCup',c.id,'danger')+'</div>':'')+competition()+enrollment()+ (admin?finance(amount)+promos():'')+
    section('Equipos')+panel('Planteles · primer alias como capitán',list||'<p>Todavía no hay equipos inscriptos.</p>')+
    section('Reglas de juego')+panel('Eliminación directa · un mapa','<p>Al completar los pagos y el check-in, la organización sortea los cruces. Los capitanes vetan de a un mapa por turno. Empieza el primer equipo del cruce. Se juega el mapa restante con MR12 y prórrogas MR3.</p>'+c.maps.map(tag).join(' '))+
    tickets()+section('Actividad')+panel('Últimos movimientos',c.log.slice(0,20).map(e=>row(esc(e.label),time(e.time))).join('')||'Sin actividad')
}
function tickets(){
  const list=c.tickets.filter(t=>page!=='sala'||t.game===index)
  return list.length?section('Soporte')+list.map(t=>'<div class="case" id="case-'+t.id+'">'+panel('Ticket #'+(t.id+1)+' · Sala '+(t.game+1)+' · '+t.actor,'<p>'+esc(t.text)+'</p>'+(t.evidence?'<p>Evidencia · '+esc(t.evidence)+'</p>':'')+
    (t.thread||[]).map(m=>row(esc(m.actor)+' · '+esc(m.text),stamp(m.time))).join('')+
    (t.response?row('Resolución · '+esc(t.response),admin?btn('Reabrir','reopen',t.id):tag('Resuelto')):'<div class="actions">'+btn('Agregar mensaje','reply',t.id)+(admin?btn('Responder y cerrar','resolve',t.id):tag('Pendiente'))+'</div>'))).join(''):''
}
function heading(){
  const back=link('← '+c.name,'copa/'+c.id,'cap')
  if(!['jugadores','cuadro'].includes(page)||state.cups.length<2)return back
  return '<div class="spread cupnav">'+back+'<select id="switchCup" aria-label="Cambiar torneo">'+state.cups.map(o=>'<option value="'+o.id+'" '+(o.id===c.id?'selected':'')+'>'+esc(o.name)+' · '+date(o).slice(0,10)+'</option>').join('')+'</select></div>'
}
function bracket(){
  let body='',n=c.size/2,i=0
  while(n>=1){
    body+='<div class="round">'
    for(let j=0;j<n;j++,i++){
      const g=c.games[i],name=n===4?'Cuartos':n===2?'Semifinal':'Final'
      body+=`<a class="panel game ${g&&ready(g)?'playable':'waiting'}" ${g&&ready(g)?'href="#sala/'+c.id+'/'+i+'"':''}><div class="cap">${name} · 0${i+1}</div>`+
        (g?.pair||[null,null]).map((t,k)=>'<div class="spread '+(t!==null&&g.winner===t?'won':'')+'"><b>'+symbol(c.teams[t])+esc(c.teams[t]?.name||'Por definir')+'</b><strong>'+(g?.score?.[k]??'—')+'</strong></div>').join('')+
        '<small>'+(!g||!ready(g)?'En espera':g.paused?'En pausa':g.score?'Finalizada · '+esc(g.map):esc(g.map)||'Veto de mapas →')+'</small></a>'
    }
    body+='</div>';n/=2
  }
  return heading()+section('Cuadro de partidas')+(c.champ!==null?panel('Campeón',team(c.champ)):'')+'<div class="bracket">'+body+'</div>'
}
function scorePanel(g){
  if(!g.map||c.side&&!g.side||g.paused||g.score||!g.chat)return ''
  if(!admin&&g.disputed)return panel('En revisión','Los marcadores no coinciden. La organización recibió un ticket y debe confirmar el resultado.')
  if(!admin&&g.myReport)return panel('Marcador enviado',g.myReport.join(' – ')+' · Esperando al otro capitán.')
  const reports=admin&&g.reports?g.reports.map((v,k)=>row(team(g.pair[k]),v?v.join(' – '):'Pendiente')).join(''):''
  const notes=admin?'Tu carga define el resultado oficial.':'Respetá el orden de los equipos. Si los dos capitanes coinciden, el ganador avanza automáticamente.'
  return panel(admin?'Resultado manual':'Informar resultado',reports+'<p>'+notes+'</p>'+form(admin?'score':'report',input(team(g.pair[0]),'a','number')+input(team(g.pair[1]),'b','number'),admin?'Confirmar resultado':'Enviar marcador'))
}
function rosterCard(){
  const t=c.teams[index]
  if(!t)return clubsPage()
  const games=c.games.filter(g=>ready(g)&&g.pair.includes(index))
  return '<a class="cap" href="/ganadores">← Ganadores</a>'+
    '<section class="identity"><div class="row">'+symbol(t)+'<h1>'+esc(t.name)+'</h1></div>'+esc(c.name)+(index===c.champ?' · Campeón':'')+'</section>'+
    metrics([['Jugadas',games.filter(g=>g.score).length],['Victorias',games.filter(g=>g.winner===index).length]])+
    panel('Plantel',t.players.map((p,k)=>link(p,t.ids?.[k]?'perfil/'+c.id+'/'+t.ids[k]:'jugadores/'+c.id+'/'+index+'/'+k,'playerlink')).join(''))+
    section('Partidas')+matches(games.reverse().map(g=>({o:c,g,i:c.games.indexOf(g)})))
}
function gameGuide(g,turn,can){
  const waiting=g.presence?.includes(false)
  const steps=[...(g.presence?['Asistencia']:[]),'Veto de mapas',...(c.side?['Elegir lado']:[]),'Jugar y reportar','Resultado']
  const step=g.score?steps.length-1:waiting?0:!g.map?Number(!!g.presence):c.side&&!g.side?steps.length-3:steps.length-2
  let title,info
  if(g.score){
    title='Ganó '+team(g.winner)
    info=esc(g.map)+' · '+g.score.join(' – ')+' · '+link('Ver cuadro','cuadro/'+c.id)
  }else if(g.paused){
    title='Partida pausada'
    info=admin?'Reanudá la partida para continuar.':'Esperá a que la organización reanude la partida.'
  }else if(waiting){
    title=g.slot>=0&&!g.presence[g.slot]?'Confirmá que estás listo':'Esperando a los titulares'
    info='El veto comienza cuando los diez jugadores confirman su asistencia.'
  }else if(!g.map){
    title=can?(admin?'Veto de '+team(turn):'Tu turno de vetar'):'Turno de '+team(turn)
    info=(can?'Elegí el mapa que querés eliminar. ':'Esperá a que el capitán descarte un mapa. ')+'Se juega el último que quede.'
  }else if(c.side&&!g.side){
    title=admin||c.teams[g.pair[0]].mine?'Elegí el lado inicial':'Esperando a '+team(g.pair[0])
    info=esc(g.map)+' · '+team(g.pair[0])+' elige entre CT (defensa) y T (ataque).'
  }else if(g.disputed||(!admin&&g.myReport)){
    title=g.disputed?'Resultado en revisión':'Marcador enviado'
    info=g.disputed?'Los resultados difieren. La organización define el marcador.':'Falta la confirmación del rival.'
  }else{
    title='Mapa confirmado · '+esc(g.map)
    info=g.address?'Abrí Steam y conectate a la partida. Si te desconectás, volvé a usar el mismo botón.':g.chat||g.slot>=0?'Falta que la organización asigne el servidor.':'Esperando el resultado de los capitanes.'
  }
  return '<div class="gameguide"><ol>'+steps.map((s,k)=>'<li class="'+(k===step?'current':k<step?'done':'')+'">'+(k<step?'✓':k+1)+' · '+s+'</li>').join('')+'</ol><h2>'+title+'</h2><p>'+info+'</p></div>'
}

let audioRoom,alertsOn=false,lastTurns=[]
function chime(){
  const tone=audioRoom.createOscillator(),gain=audioRoom.createGain(),t=audioRoom.currentTime
  tone.frequency.value=780
  gain.gain.setValueAtTime(.1,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.35)
  tone.connect(gain).connect(audioRoom.destination);tone.start();tone.stop(t+.36)
}
function mapPhoto(name){
 const key=String(name).toLowerCase().replace(/^de_/,'').replace(/\s/g,'').replace(/^dustii$/,'dust2')
 if(!['mirage','inferno','ancient','nuke','anubis','dust2','train','cache','cobblestone'].includes(key))return ''
 return '<img class="mapShot" alt="" loading="lazy" src="/maps/'+key+(key==='train'?'.jpg':'.webp')+'">'
}
function lineups(g){
  return '<div class="duo">'+g.pair.map(n=>'<div>'+c.teams[n].players.map((name,k)=>{
    const id=c.teams[n].ids?.[k],p=id&&person(id)
    return '<a href="/jugadores#'+(id?'perfil/'+c.id+'/'+id:'jugadores/'+c.id+'/'+n+'/'+k)+'">'+(p?.picture?'<img src="/picture/'+id+'?v='+p.picture+'" alt="">':'<b>'+esc(name.slice(0,2).toUpperCase())+'</b>')+'<small>'+esc(name)+'</small></a>'
  }).join('')+'</div>').join('')+'</div>'
}
function roomTools(g){
  if(g.score)return ''
  const waiting=g.presence?.includes(false)
  let out='<div class="actions">'+btn(alertsOn?'Silenciar avisos':'Activar avisos sonoros','roomSounds')+'<a href="/partidas#partida/'+c.id+'/'+index+'">Ficha pública ↗</a></div>'
  if(g.connectUntil)out+=panel('Ingreso al servidor',g.connectUntil>Date.now()?countdown(g.connectUntil)+' · Tiempo recomendado para entrar':'Tiempo cumplido · la organización confirma el inicio')
  if(admin&&g.map&&(!c.side||g.side)&&!g.paused)out+='<div class="actions">'+(g.address&&!g.live?btn('Dar 5 min para entrar','connectWindow'):'')+btn(g.live?'Volver a sala':'Marcar en vivo','live')+'</div>'
  if(waiting){
    const lists=g.pair.map((n,j)=>'<section><b>'+team(n)+'</b>'+c.teams[n].players.map((x,i)=>{
      const k=j*5+i
      return row(esc(x)+(k===g.slot?' · Vos':''),g.presence[k]?'<strong class="online">✓ Listo</strong>':'Pendiente')
    }).join('')+'</section>').join('')
    out+=panel('Asistencia · '+g.presence.filter(Boolean).length+'/10','<div class="readygrid">'+lists+'</div>'+
      (g.paused?'':admin&&c.practice?btn('Simular 10 presentes','present','','primary'):g.slot>=0&&!g.presence[g.slot]?btn('Estoy listo','present','','primary'):''))
  }
  if(g.pauseRequest!=null)out+=panel('Pausa solicitada',team(g.pauseRequest)+' · Esperando a la organización')
  if(!admin&&!g.paused&&g.pauseRequest==null&&(g.slot>=0||g.chat))out+=btn('Solicitar pausa de sala','requestPause')
  if(admin&&c.practice&&!g.paused&&!g.presence&&!g.bans.length&&!g.map)out+=btn('Probar asistencia 5 vs. 5','simulateReady')
  if(g.address&&g.map&&(!c.side||g.side)&&!g.paused)out+=panel('Servidor · '+g.map,
    '<div class="actions"><a class="steamjoin" href="steam://connect/'+esc(g.address)+'">Conectar a CS2 ↗</a>'+btn('Copiar comando','copyConnect',g.address)+'</div><p>Consola de CS2 · <code>connect '+esc(g.address)+'</code></p>')
  if(admin)out+=btn(g.address?'Cambiar servidor':'Asignar servidor','setServer',g.address||'')+(g.address?btn('Retirar servidor','clearAddress'):'')
  return out
}
function room(){
  const g=c.games[index]
  if(!g||!ready(g))return bracket()
  const turn=g.pair[g.bans.length%2],can=admin||c.teams[turn].mine
  const maps=c.maps.filter(m=>!g.bans.includes(m))
  const bans=g.bans.map((m,k)=>row(team(g.pair[k%2]),'× '+esc(m))).join('')
  const chat=g.chat?panel('Chat privado de la sala','<div class="chat">'+g.chat.map(m=>'<b>'+esc(m.actor)+'</b> <time>'+time(m.time)+'</time><p>'+esc(m.text)+'</p>').join('')+'</div>'+
    form('chat','<input id="chat" name="text" placeholder="Mensaje a la sala" required maxlength="300">','Enviar','class="row"')+'<br>'+btn('Abrir ticket','ticket')):panel(g.slot>=0?'Chat de capitanes':'Sala pública','Solo los capitanes de este cruce y la organización pueden acceder al chat.')
  return heading()+'<div class="spread matchheading"><h2>Partida '+(index+1)+'</h2>'+flag(gameState(g))+'</div>'+
    (g.map?'<div class="selectedMap">'+mapPhoto(g.map)+'<small>MAPA CONFIRMADO</small><b>'+esc(g.map)+'</b></div>':'')+'<div class="panel versus">'+matchTeam(g.pair[0])+'<h2><strong>'+(g.score?.join(' : ')||'VS')+'</strong></h2>'+matchTeam(g.pair[1])+'</div>'+lineups(g)+gameGuide(g,turn,can)+roomTools(g)+rosters(g)+'<div class="columns"><div>'+
    (admin&&!g.score?'<div class="controls">'+btn(g.paused?'Reanudar partida':'Pausar partida','pause')+'</div>':'')+(g.presence?.includes(false)?'':panel(g.paused?'En pausa':g.map?'Mapa · '+g.map:'Veto de mapas · '+g.bans.length+'/6',(!g.paused&&!g.map?'<div class="spread turn"><b>Turno de '+team(turn)+'</b>'+(g.deadline?countdown(g.deadline):'')+'</div>'+(admin?'<p>Estás moderando el veto</p>':'')+'<div class="vetoGrid">'+maps.map(m=>'<div class="mapTile zone'+c.maps.indexOf(m)+'">'+mapPhoto(m)+'<b>'+esc(m)+'</b>'+(can?btn('×  Vetar','ban',m):'<small>Disponible</small>')+'</div>').join('')+'</div>':'')+bans))+
    sidePanel(g)+scorePanel(g)+
    (g.score?panel('Ganador',team(g.winner)+'<p>Confirmado por · '+esc(g.source||'Organización')+'</p>'):'')+'</div>'+chat+'</div>'+scoreboard(g)+tickets()+'<br>'+link('Volver al cuadro','cuadro/'+c.id)
}
function players(){
  const rows=c.teams.flatMap((t,i)=>{
    const games=c.games.filter(g=>g.score&&g.pair.includes(i))
    const won=games.filter(g=>g.winner===i).length
    return t.players.map((name,k)=>({name,i,k,won,total:games.length,games}))
  }).sort((a,b)=>b.won-a.won)
  const profile=rows.find(r=>r.i===index&&r.k===tab)
  if(profile){
    const r=profile
    return heading()+section(r.name)+tag(c.teams[r.i].name)+metrics([['Partidas',r.total],['Victorias',r.won],['Derrotas',r.total-r.won],['Efectividad',r.total?Math.round(100*r.won/r.total)+'%':'—']])+
    panel('Resultados del equipo',r.games.map(g=>row(team(g.pair[0])+' '+g.score.join(' – ')+' '+team(g.pair[1]),link(g.map,'sala/'+c.id+'/'+c.games.indexOf(g)))).join('')||'Sin resultados')+'<br>'+link('Ver planteles','jugadores/'+c.id)
  }
  return heading()+section('Jugadores de esta copa')+link('Ranking histórico →','ranking/'+c.id)+'<p>Resultados del plantel en esta copa. Consultá el ranking histórico para ver las estadísticas registradas.</p>'+panel('Por victorias',rows.map(r=>row(link(r.name,'jugadores/'+c.id+'/'+r.i+'/'+r.k)+' '+team(r.i),r.won+' victorias · '+r.total+' partidas')).join('')||'No hay planteles cargados.')
}
function accessPage(signup=false){
    const fields='<label>Correo electrónico<input type="email" name="email" required maxlength="120" autocomplete="username" placeholder="nombre@ejemplo.com"></label>'+
      '<label>Contraseña<input type="password" name="password" minlength="12" maxlength="128" required autocomplete="'+(signup?'new-password':'current-password')+'"></label>'+
      (signup?'<small>Usá entre 12 y 128 caracteres.</small><label>Repetir contraseña<input type="password" name="repeat" autocomplete="new-password" required></label>':'')

  $('#app').className='access-screen'
  $('#app').innerHTML='<section class="access-card"><a class="brand" href="/inicio"><img src="/icon.svg" alt=""><img src="/word.svg" alt="Overtime Esports"></a><h1>'+(signup?'Crear cuenta':'Ingresar')+'</h1>'+
    (page==='copa'&&c.id===Number(location.hash.split('/')[1])?'<p class="entry-context">'+esc(c.name)+' · '+date(c)+'<br>Accedé para continuar con tu equipo.</p>':'')+
    form(signup?'register':'login',fields,signup?'Crear cuenta':'Ingresar')+
    '<p class="error" role="alert"></p><div class="access-switch">'+(signup?'¿Ya tenés cuenta?':'¿No tenés cuenta?')+btn(signup?'Ingresar':'Crear cuenta',signup?'access':'signup')+'</div><a href="/inicio">← Volver al inicio</a></section>'
}
function render(){
  user=state.user;admin=user==='admin'
  const parts=location.hash.slice(1).split('/')
  page=parts[0]||'inicio';index=Number(parts[2]);tab=Number(parts[3])
  c=state.cups.find(o=>o.id===Number(parts[1]))||state.cups[0]
  if(page==='inicio')c=featured()
  if(!c)c={id:0,version:0,games:[],teams:[]}
  document.body?.classList.toggle('signed-out',!user)
  if(!user){
    $('#nav').innerHTML=$('#account').innerHTML=$('#context').innerHTML=''
    if(!$('#app').querySelector?.('form[data-action=register],form[data-action=login]'))accessPage()
    return
  }
  if(['copa','cuadro','sala','jugadores','plantel'].includes(page)&&Number(parts[1])&&Number(parts[1])!==c.id){
    shell()
    $('#app').innerHTML=panel('Torneo no disponible',link(admin?'Administrar torneos':'Ver torneos',(admin?'admin/':'torneos/')+c.id))
    return
  }
  if(!c.id&&['inicio','copa','cuadro','sala','jugadores','plantel'].includes(page))page=admin?'admin':person()?'perfil':'torneos'
  if(!admin){
    if(page==='sala'&&c.games[index]?.score&&!c.games[index].pair.some(n=>c.teams[n]?.mine||c.teams[n]?.ids?.includes(user)))return location.replace('/torneos#partida/'+c.id+'/'+index)
    if(page==='perfil'&&parts[2]&&parts[2]!==user)return location.replace('/jugadores#'+parts.join('/'))
    if(page==='club'&&parts[2]!==squad()?.id)return location.replace('/equipos#club/'+parts[2])
    if(page==='ranking')return location.replace(parts[2]==='club'?'/equipos':parts[2]==='hall'?'/ganadores':'/jugadores#historico')
    if(page==='jugadores')return location.replace(parts.length>=4?'/jugadores#'+parts.join('/'):'/torneos#copa/'+c.id)
    if(page==='plantel')return location.replace('/equipos#'+parts.join('/'))
  }
  shell()
  const views={inicio:home,plantel:rosterCard,torneos:catalog,partidas:matchCenter,copa:cup,cuadro:bracket,sala:room,jugadores:players,
    ranking:standings,club:clubHistory,perfil:profilePage,equipos:clubsPage,invitar:clubsPage,avisos:inbox,admin:()=>admin?office():home()}
  const keepLineup=$('.lineup')?.open&&$('#app').route===location.hash
  const position=$('.bracket')?.scrollLeft
  const same=$('#app').route===location.hash
  $('#app').route=location.hash
  $('#app').innerHTML=(Object.hasOwn(views,page)?views[page]:home)()
  if(keepLineup&&$('.lineup'))$('.lineup').open=true
  if(same&&position&&$('.bracket'))$('.bracket').scrollLeft=position
  $('#app').className='wrap view-'+page.replace(/[^a-z]/g,'')
  const box=$('.chat')
  if(box)box.scrollTop=box.scrollHeight
}
let payload
async function submit(action,values={}){
  if(busy)return
  busy=true
  try{
    const result=await api({id:c.id,version:c.version,game:index,...values,action})
    if(action==='backup'){popup('Copia verificada','<p>Se guardó en la carpeta de datos del servidor.</p><code>data/copias/'+esc(result.file)+'</code>');return}
    if(action==='chat'&&$('#chat')&&$('#chat').value===values.text)$('#chat').value=''
    modal.close()
    if(action==='login'||action==='register')$('#form').replaceChildren()
    await refresh()
    if(action==='deleteCup'){
      location.hash='admin/'+(state.cups[0]?.id||0)+'/calendar'
      toast('Torneo eliminado. Rankings actualizados.')
      return
    }
    if(action==='series'){location.hash='admin/'+c.id+'/calendar';toast(result.ids.length+(result.ids.length===1?' fecha creada':' fechas creadas'));return}
    if(action==='create'||action==='practice')location.hash='copa/'+result.id
    if(action==='start')location.hash='cuadro/'+c.id
    if(action==='score'||action==='report')window.scrollTo?.(0,0)
    if((action==='login'||action==='register')&&person()&&page==='inicio')location.hash='perfil/'+c.id
    if(action==='login'&&admin&&page!=='admin')location.hash='admin'
    if(action==='login'&&!admin&&!person()&&page!=='invitar'&&page!=='copa'&&feed().length)location.hash='avisos'
    if(action==='logout'&&page!=='invitar')location.hash='inicio'
    if(action==='accept')location.hash='equipos/'+c.id
    if(action!=='chat'&&!(page==='copa'&&['login','register'].includes(action)))toast(action==='join'?'Cupo reservado':action==='wait'?'Equipo en lista de espera':'Listo · cambios aplicados')
    if(action==='chat'&&$('#chat'))$('#chat').focus()
  }catch(e){
    if(action==='register'||action==='login')$('#app .error').textContent=e.message
    else if(modal.open)$('#form .error').textContent=e.message
    else {toast(e.message);busy=false;await refresh(true)}
  }finally{busy=false}
}
$('#close').onclick=()=>modal.close()
document.addEventListener('input',e=>{if(e.target.id==='searchPeople')$('#memberList').innerHTML=members(e.target.value)})

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]')
  if(!b)return
  const {do:a,id}=b.dataset
  payload={}
  if(['voidExpense','leaveQueue','schedule'].includes(a)&&!confirm(b.textContent+' · '+c.name+' ¿Confirmás?'))return
  if(a==='cancelEntry')return modal.close()
  if(a==='roomSounds'){
    audioRoom??=new AudioContext()
    audioRoom.resume()
    alertsOn=!alertsOn
    if(alertsOn)chime()
    b.textContent=alertsOn?'Silenciar avisos':'Activar avisos sonoros'
    return
  }
  if(a==='copyConnect')return navigator.clipboard?.writeText('connect '+id).then(()=>toast('Comando copiado')).catch(()=>toast('Copiá el comando de la sala'))
  if(a==='setServer')return popup('Servidor de la partida',form('address',input('Dirección y puerto','address','text',id,120)+'<small>Ejemplo · cs.ejemplo.com:27015. Solo para titulares y organización. El servidor debe estar encendido. Las pausas afectan únicamente a la sala web.</small>','Guardar servidor'))
  if(a==='monthly')return monthlyCSV(id)
  if(a==='series')return popup('Repetir torneo',form(a,input('Nombre de las nuevas copas','name','text',c.name,48)+input('Primera fecha · hora argentina','date','datetime-local')+input('Cantidad de fechas (1 a 12)','count','number',4)+choice('Intervalo en días','days',[7,14,28],7)+'<label class="checkline"><input type="checkbox" name="auto"> Programar los sorteos</label><small>Se publican copas independientes con el formato, reglas, precio y premio originales. No se copian pagos, equipos ni cupones. Las nuevas fechas cuentan para las métricas.</small>','Publicar fechas'))
  if(a==='coupon')return popup('Nuevo cupón',form(a,input('Código (3 a 20 letras o números)','code','text','',20)+input('Porcentaje de descuento','percent','number',10)+input('Cantidad de equipos','limit','number',1),'Crear cupón'))
  if(a==='redeem')return popup('Usar cupón',form(a,input('Código de descuento','code','text','',20)+'<small>Un solo código por inscripción. El descuento se fija al aplicarlo.</small>','Aplicar descuento'))
  if(a==='reopen')return submit(a,{ticket:id})
  if(a==='expense')return popup('Agregar gasto',form(a,input('Concepto','text','text','',64)+input('Importe en pesos','amount','number'),'Registrar gasto'))
  if(a==='payout')return popup('Confirmar entrega','<p>Registrá únicamente un premio ya entregado a '+team(c.champ)+' por '+money(c.prize)+'. No se transfiere dinero. El registro queda bloqueado.</p>'+form(a,input('Referencia interna sin datos bancarios','text','text','',64),'Ya entregué el premio'))
  if(a==='deleteCup'&&admin){
    const target=state.cups.find(o=>o.id===Number(id))
    if(!target)return
    payload={id:target.id,version:target.version}
    const results=target.games.filter(g=>g.score).length
    const stats=target.games.filter(g=>g.stats).length
    popup('Eliminar torneo','<h3>'+esc(target.name)+' · #'+target.id+'</h3><p>'+date(target)+' · '+target.teams.length+' equipos · '+results+' resultados · '+stats+' partidas con estadísticas</p>'+
      '<p>Se borrarán las inscripciones, partidas, estadísticas, chats, tickets y registros financieros de este torneo. Los rankings se recalcularán. Los perfiles y clubes se conservan.</p>'+
      '<p>No se puede deshacer. No se realizan reembolsos.</p>'+
      form('deleteCup',input('Escribí ELIMINAR '+target.id+' para confirmar','confirmation','text','',40),'Eliminar definitivamente')+
      '<br>'+btn('Cancelar','cancelDelete'))
    return
  }
  if(a==='cancelDelete')return modal.close()
  if(a==='backup'&&!confirm('Se guardará una copia completa de la base, incluidos chats y tickets, en el disco del servidor. ¿Continuar?'))return
  if(a==='csv'&&admin)return downloadReport()
  if(a==='practice'&&!confirm('Crear una copa nueva con 8 equipos y pagos ficticios. ¿Continuar?'))return
  if(a==='access'||a==='signup')return accessPage(a==='signup')
  if(a==='edit'){
    popup('Editar torneo',form(a,input('Nombre','name','text',c.name,48)+input('Fecha y hora argentina','date','datetime-local',c.date)+'<label>Equipos<select name="size"><option>8</option><option>4</option></select></label>'+input('Inscripción ARS','fee','number',c.fee)+input('Premio ARS','prize','number',c.prize),'Guardar cambios'))
    $('#form select').value=c.size;return
  }
  if(a==='create')return popup('Crear torneo',form(a,input('Nombre','name','text','Open Cup',48)+input('Fecha y hora argentina','date','datetime-local')+'<label>Equipos<select name="size"><option>8</option><option>4</option></select></label>'+input('Inscripción ARS','fee','number',25000)+input('Premio ARS','prize','number',150000),'Publicar localmente'))
  if(a==='absence')return popup('Ausencia · '+person(id).nick,'<p>Comprobá la ausencia antes de sancionar.</p>'+link('Ver historial','perfil/'+c.id+'/'+id)+form('penalty','<input type="hidden" name="person" value="'+esc(id)+'">'+choice('Días · 0 advertencia','days',[0,1,7,30],0)+input('Motivo','text','text','Ausencia en '+c.name+' · '+date(c),240),'Registrar'))
  if(a==='avatar')return popup('Foto de jugador',form(a,logoInput(true).replace('Logo del equipo','Foto pública · opcional')+'<p>Se mostrará en tu ficha pública. Podés quitarla cuando quieras.</p>','Guardar foto'))
  if(a==='removePhoto'&&confirm('¿Eliminar tu foto pública?'))return submit(a)
  if(a==='removePhoto')return
  if(a==='banner')return popup('Portada del equipo',form('teamBanner','<label>PNG o JPG horizontal<input type="file" name="photo" accept="image/png,image/jpeg" required></label>','Guardar portada')+btn('Quitar portada','noBanner'))
  if(a==='noBanner')return submit('teamBanner',{image:''})
  if(a==='stats')return statsForm()
  if(a==='profile'){
    const x=person()
    return popup('Tu perfil',form(a,input('Nickname','nick','text',x.nick,22)+optional('País · dos letras, por ejemplo AR','country',x.country||'',2)+badgeOptions('Avatar',x.icon)+optional('Descripción','bio',x.bio)+optional('SteamID64 sin verificar','steam',x.steam,17),'Guardar'))
  }
  if(a==='club')return popup('Nuevo equipo',form(a,input('Nombre','name')+input('Sigla','tag','text','',5)+logoInput(false),'Crear equipo'))
  if(a==='emblem')return popup('Logo del equipo',form(a,logoInput(true),'Guardar logo'))
  if(a==='clearLogo'){
    const field=$('#form input[type=file]')
    field.value=''
    field.dispatchEvent(new Event('change',{bubbles:true}))
    return
  }
  if(a==='copy'){
    const box=$('input[readonly]');box.select()
    navigator.clipboard?.writeText(box.value).then(()=>toast('Enlace copiado')).catch(()=>toast('Usá Ctrl+C'))
    return
  }
  if(a==='rules')return popup('Reglamento',form(a,input('Siete mapas separados por coma','maps','text',c.maps.join(', '),200)+choice('Segundos por turno · 0 sin límite','seconds',[0,30,60,90],c.seconds??60)+choice('Minutos previos de check-in · 0 libre','window',[0,15,30,60],c.window??30)+'<label>Reglas<textarea required name="rules" maxlength="1500">'+esc(c.rules||'Presentarse a horario. El primer equipo elige lado tras el veto. Las ausencias se revisan por organización.')+'</textarea></label>','Publicar reglas'))
  if(a==='penalty'){
    payload={person:id}
    return popup('Sanción · '+person(id).nick,form(a,choice('Días de suspensión · 0 advertencia','days',[0,1,7,30],0)+input('Motivo','text','text','',240),'Registrar'))
  }
  if(['captain','depart','bench','revoke','side'].includes(a)&&!confirm(b.textContent+' ¿Confirmás?'))return
  if(['join','wait'].includes(a)&&person()){
    const t=squad()
    if(!t||t.captain!==user||t.members.length-t.bench.length!==5)return popup('Plantel incompleto','<p>Solo un capitán con cinco titulares puede inscribir al equipo.</p>'+link('Gestionar equipo','equipos/'+c.id))
    return reviewEntry(a,t)
  }
  if(a==='join'||a==='wait')return popup(a==='wait'?'Lista de espera':'Inscribir equipo',form(a,input('Equipo','name')+Array.from({length:5},(_,i)=>input(i?'Jugador '+(i+1):'Capitán','player'+i,'text',i?'':user,22)).join(''),a==='wait'?'Anotarme sin pagar':'Reservar lugar'))
  if(a==='resolve'||a==='ticket'||a==='reply'){
    payload={ticket:id}
    return popup(b.textContent,form(a,input('Mensaje','text','text','',400)+(a==='ticket'?optional('Enlace HTTPS a evidencia','evidence','',500):''),'Enviar'))
  }
  if(['pay','remove','start','ban'].includes(a)&&!confirm(b.textContent+' · '+(a==='ban'?id:a==='start'?c.name:c.teams[id].name+(a==='pay'?' · '+money(due(c,c.teams[id])):''))+' ¿Confirmás?'))return
  if(a==='ready')return submit(a,{team:id,wasReady:c.teams[id].ready,teamName:c.teams[id].name})
  if(a==='ban')return submit(a,{map:id,turn:c.games[index].bans.length})
  submit(a,{team:id,map:id,person:id,side:id,key:id,invitation:id})
})
document.addEventListener('submit',async e=>{
  e.preventDefault()
  const a=e.target.dataset.action
  if(a==='club'){
    const {name,tag,photo}=e.target.elements
    const values={name:name.value,tag:tag.value,icon:'Escudo'}
    return photo.files.length?sendImage(a,photo.files[0],values):submit(a,values)
  }
  if(a==='teamBanner'){
    try{return submit(a,{image:await window.siteImage(e.target.elements.photo.files[0])})}
    catch(error){$('#form .error').textContent=error.message;return}
  }
  if(a==='avatar'||a==='emblem')return sendImage(a,e.target.elements.photo.files[0])
  if(a==='series'&&!confirm('¿Publicar todas las fechas en esta plataforma local?'))return
  if(a==='stats'){
    if(!confirm('¿Confirmás los datos de los diez titulares? La carga queda bloqueada.'))return
    const f=new FormData(e.target)
    return submit('stats',{rows:Array.from({length:10},(_,i)=>Object.fromEntries([...statKeys(),'kast','multi','opening','clutches'].map(k=>[k,f.get(k+i)])))})
  }
  if(a==='report'&&!confirm('Revisá el orden de los equipos. Solo podés enviar el marcador una vez. ¿Confirmás?'))return
  if(a==='score'&&!confirm('El resultado hará avanzar al ganador y quedará bloqueado. ¿Confirmás?'))return
  if(a==='register'||a==='login'){
    const {email,password,repeat}=Object.fromEntries(new FormData(e.target))
    if(a==='register'&&password!==repeat){$('#app .error').textContent='Las contraseñas no coinciden.';return}
    return submit(a,{email,password})
  }
  submit(a,{...payload,...Object.fromEntries(new FormData(e.target))})
})
window.addEventListener('hashchange',()=>{closeRail();modal.close();if(state)render();const target=location.hash.match(/^#sala\/\d+\/\d+\/ticket\/(\d+)$/);if(target&&$('#case-'+target[1]))$('#case-'+target[1]).scrollIntoView({block:'center'});else window.scrollTo(0,0)})
refresh()
setInterval(()=>{if(!document.hidden&&!busy&&!modal.open&&!document.activeElement.matches('input:not(#chat),select'))refresh(true)},4000)

function feed(){
  const alerts=[]
  for(const o of state.cups){
    const mine=o.teams.findIndex(t=>t.mine)
    const add=(title,desc,path='copa/'+o.id,html)=>alerts.push({title,desc:o.name+' · '+desc,path,html:html&&esc(o.name)+' · '+html})
    if(!o.games.length&&o.queue?.some(t=>t.mine))add('Lista de espera','Posición '+o.queue.find(t=>t.mine).position)
    if(admin&&o.champ!==null&&o.prize&&!o.payout)add('Premio pendiente de registro',money(o.prize))
    for(const t of o.tickets){
      if(!t.response||!admin)add(t.response?'Ticket respondido':'Ticket pendiente',t.actor+' · '+(t.response||t.thread?.at(-1)?.text||t.text),'sala/'+o.id+'/'+t.game+'/ticket/'+t.id)
    }
    if(!o.games.length){
      const due=o.teams.filter(t=>(admin||t.mine)&&!t.paid)
      if(due.length)add('Pago pendiente',due.map(t=>t.name).join(', '),undefined,due.map(namedTeam).join(', '))
      const missing=o.teams.filter(t=>(admin||t.mine)&&t.paid&&!t.ready)
      if(missing.length)add('Falta check-in',missing.map(t=>t.name).join(', '),undefined,missing.map(namedTeam).join(', '))
      if(admin&&o.teams.length===o.size&&o.teams.every(t=>t.ready))add(o.auto?'Sorteo programado':'Todo listo para sortear',o.auto?date(o):o.size+' equipos presentes')
    }
    o.games.forEach((g,i)=>{
      if(!ready(g)||g.score||(!admin&&!(g.slot>=0)&&!g.pair.includes(mine)))return
      const turn=g.pair[g.bans.length%2]
      const status=g.pauseRequest!=null?'Pausa solicitada':g.presence?.includes(false)?gameState(g):g.disputed?'Marcador en revisión':g.myReport?'Esperando al rival':g.paused?'Partida pausada':g.map&&o.side&&!g.side?'Elección de lado':g.map?'Mapa elegido · '+g.map:turn===mine?'Te toca vetar':'Veta '+o.teams[turn].name
      add(status,g.pair.map(x=>o.teams[x].name).join(' vs. '),'sala/'+o.id+'/'+i,g.pair.map(x=>namedTeam(o.teams[x])).join(' vs. '))
    })
    if(!admin&&mine>=0&&o.champ!==null)add(o.champ===mine?'¡Campeones!':'Copa finalizada','Ganador · '+o.teams[o.champ].name,'cuadro/'+o.id,'Ganador · '+namedTeam(o.teams[o.champ]))
  }
  for(const x of state.penalties)if(!admin&&!x.revoked)addPenalty(x)
  function addPenalty(x){alerts.push({title:x.until>Date.now()?'Suspensión':'Antecedente',desc:x.reason,path:'perfil/'+c.id})}
  return alerts
}
function inbox(){
  const list=feed()
  return panel('Avisos y tareas',list.map(a=>'<a class="notice" href="#'+esc(a.path)+'"><span>'+icon(a.path.includes('/ticket/')?'ticket':a.path.startsWith('sala')?'partidas':'avisos')+'</span><div><b>'+esc(a.title)+'</b><small>'+(a.html||esc(a.desc))+'</small></div>'+icon('arrow')+'</a>').join('')||'<p>No hay novedades pendientes.</p>')
}
function dashboard(){
  const cups=state.cups
  const games=cups.flatMap(o=>o.games).filter(g=>ready(g)&&!g.score)
  const unpaid=cups.flatMap(o=>o.teams).filter(t=>!t.paid)
  const tickets=cups.flatMap(o=>o.tickets).filter(t=>!t.response)
  return '<div class="cap">Organización / CS2</div><div class="spread"><h2>Administración</h2><div class="actions">'+btn('Crear torneo','create','','primary')+btn('Cargar copa de práctica','practice')+' '+btn('Crear copia','backup')+'</div></div>'+
  metrics([['Copas en juego',cups.filter(o=>o.games.length&&o.champ===null).length],['Salas abiertas',games.length],['Pagos pendientes',unpaid.length],['Tickets abiertos',tickets.length]])+
  '<div class="desk">'+inbox()+panel('Próximas copas',cups.filter(o=>!o.games.length).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4).map(o=>'<a class="agenda" href="#copa/'+o.id+'"><div class="spread"><b>'+esc(o.name)+'</b>'+icon('arrow')+'</div><small>'+date(o)+'</small><progress max="'+o.size+'" value="'+o.teams.length+'"></progress><small>'+o.teams.length+' de '+o.size+' equipos</small></a>').join('')||'<p>No hay fechas pendientes.</p>')+'</div>'+section('Gestionar torneos')+link('Gestionar o eliminar torneos →','admin/'+c.id+'/calendar')+(cups.length?cards():'<p>No hay torneos. Creá uno para empezar.</p>')
}
function report(o){
  const rows=[['Copa','Fecha ART','Equipo','Capitán','Check-in','Pago','Ingreso ARS','Descuento ARS','Cupón']]
  let total=0
  for(const t of o.teams){
    const amount=t.paid?due(o,t):0
    total+=amount
    rows.push([o.name,o.date,t.name,t.players[0],t.ready?'Sí':'No',!o.fee?'Gratis':t.paid?'Registrado':'Pendiente',amount,t.discount||0,t.coupon||''])
  }
  rows.push([],['Ingresos ARS','Premio previsto ARS','Saldo antes de gastos ARS'],[total,o.prize,total-o.prize],[],
    ['Partida','Equipo A','Equipo B','Mapa','Rondas A','Rondas B','Ganador','Estado'])
  const name=i=>o.teams[i]?.name||''
  o.games.forEach((g,i)=>rows.push([i+1,...g.pair.map(name),g.map||'',g.score?.[0]??'',g.score?.[1]??'',name(g.winner),
    g.score?'Finalizada':g.paused?'Pausada':!ready(g)?'En espera':g.map?'Mapa elegido':'Veto']))
  rows.push([],['Gasto','Importe ARS','Estado'])
  for(const cost of o.costs||[])rows.push([cost.text,cost.amount,cost.void?'Anulado':'Vigente'])
  rows.push([],['Gastos vigentes','Resultado tras premio y gastos','Premio entregado','Referencia'],[expenses(o),total-o.prize-expenses(o),o.payout?o.prize:0,o.payout?.note||''])
  return csvRows(rows)
}
function csvRows(rows){
  function cell(v){
    if(typeof v==='number')return String(v)
    const value=String(v).replace(/[\u0000-\u001f]/g,' ')
    const prefix=/^\s*[=+@-]/.test(value)?"'":''
    return '"'+prefix+value.replaceAll('"','""')+'"'
  }
  return '\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n')
}
function downloadReport(data=report(c),filename='Overtime-copa-'+c.id+'.csv'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}))
  a.download=filename
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}

function enrollment(){
  if(c.games.length)return ''
  const queue=c.queue||[]
  const waiting=queue.some(t=>t.mine)
  const full=c.teams.length===c.size
  const register=full&&!admin&&page!=='copa'&&!waiting&&!c.teams.some(t=>t.mine)&&c.waitCount<c.size
  const details=queue.map(t=>row('#'+t.position+' · '+esc(t.name),btn(t.mine?'Salir de la lista':'Quitar de la lista','leaveQueue',t.position-1))).join('')
  const schedule=admin||c.auto?panel('Inicio del torneo',
    '<p>'+date(c)+' · '+(c.auto?'Sorteo automático activado. El servidor espera hasta 30 minutos por los pagos y el check-in.':'Sorteo manual. Podés programarlo para la hora del torneo con todos los equipos confirmados.')+'</p>'+
    (admin?btn(c.auto?'Desactivar sorteo automático':'Programar sorteo','schedule'):'')):''
  const wait=full?panel('Lista de espera · '+c.waitCount+' / '+c.size,
    '<p>Si se libera un lugar antes del sorteo, entra el primer equipo de la lista. No pagues hasta tener un cupo.</p>'+details+
    (register?btn('Sumarme a la lista de espera',user?'wait':'access','','primary'):'')):''
  return schedule+wait
}
function expenses(o){
  return (o.costs||[]).reduce((sum,e)=>sum+(e.void?0:e.amount),0)
}
function finance(amount){
  const spent=expenses(c)
  const net=amount-spent-c.prize
  const costs=(c.costs||[]).map((e,i)=>row(esc(e.text)+' · '+money(e.amount),e.void?tag('Anulado'):btn('Anular gasto','voidExpense',i))).join('')
  const payout=!c.prize?'Sin premio en efectivo':c.payout?'Entregado a '+team(c.champ)+' · '+esc(c.payout.note):c.champ===null?'Pendiente de campeón':btn('Registrar premio entregado','payout')
  return panel('Caja del torneo · ARS',
    metrics([['Inscripciones cobradas',money(amount)],['Premio previsto',money(c.prize)],['Gastos registrados',money(spent)],['Saldo tras premio y gastos',money(net)]])+
    '<p>El saldo descuenta el premio una sola vez, incluso si todavía no lo entregaste. Estos registros no mueven dinero.</p>'+
    row('Premio · '+money(c.prize),payout)+row('Gastos',btn('Agregar gasto','expense'))+costs)
}

function person(id=user){return state.people.find(x=>x.id===id)}
function squad(id=user){return state.clubs.find(t=>t.members.includes(id))}
function portrait(x){
  return x.picture?'<img class="crest photo" alt="" src="/picture/'+x.id+'?v='+x.picture+'">':crest(x.icon)
}
function crest(icon){
  const paths={Fuego:'M12 2Q19 12 17 13L21 10Q24 23 12 23Q1 22 5 8L8 13Z',Estrella:'M12 1L15 9H23L17 14L19 22L12 17L5 22L7 14L1 9H9Z',Rayo:'M13 1L3 14H10L8 23L22 9H14L17 1Z',Escudo:'M12 1L22 5V12Q21 18 12 23Q3 18 2 12V5Z'}
  return '<svg class="crest" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[icon]+'"/></svg>'
}
function choice(label,name,values,selected){
  return '<label>'+label+'<select name="'+name+'">'+values.map(x=>'<option '+(x===selected?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>'
}
function badgeOptions(label,icon){return choice(label,'icon',['Fuego','Rayo','Estrella','Escudo'],icon)}
function optional(label,name,value='',max=200){
  return '<label>'+label+'<input name="'+name+'" maxlength="'+max+'" value="'+esc(value)+'"></label>'
}
function profilePage(){
  const me=person(location.hash.split('/')[2]||user)
  if(!me)return panel('Mi perfil','<p>Para guardar tu perfil ingresá con un correo. </p>'+(!user?btn('Ingresar','access'):btn('Salir','logout')))
  const own=user===me.id,t=squad(me.id)
  const matches=state.cups.filter(o=>o.teams.some(x=>x.ids?.includes(me.id)))
  const penalties=state.penalties.filter(x=>x.id===me.id)
  return '<section class="identity"><div class="row">'+portrait(me)+'<div><div class="cap">'+(window.teamLogo?.(t)||'')+esc(t?.name||'Agente libre')+'</div><h2>'+esc(me.nick)+'</h2></div></div><p>'+esc(me.bio)+'</p>'+
    '<div class="actions">'+(own?btn('Editar perfil','profile','','primary')+btn(me.picture?'Cambiar foto':'Subir foto','avatar')+(me.picture?btn('Quitar foto','removePhoto'):'')+'<a class="btn" href="/jugadores#perfil/0/'+me.id+'">Ver ficha pública ↗</a>'+link('Mi equipo','equipos/'+c.id):'')+
    (admin?btn('Aplicar sanción','penalty',me.id):'')+'</div>'+
    (own||admin?'<p>'+esc(me.email)+' · SteamID64 '+esc(me.steam||'pendiente')+' · Sin verificar</p>':'')+'</section>'+
    record('player',me.id)+section('Trayectoria')+panel(t?t.name:'Sin equipo',me.history.map(h=>row((window.teamLogo?.(state.clubs.find(x=>x.name===h.name))||'')+esc(h.name),stamp(h.since)+' — '+(h.until?stamp(h.until):'Actual'))).join('')||'Sin historial',t)+
    section('Participaciones')+panel('Planteles registrados',matches.map(o=>row(esc(o.name),link(status(o),'copa/'+o.id))).join('')||'Ninguna inscripción')+
    (own||admin?section('Disciplina')+panel('Historial privado',penalties.map(x=>row(esc(x.reason)+'<br><small>'+stamp(x.time)+' · '+(x.revoked?'Revocada':x.until===x.time?'Advertencia':(x.until>Date.now()?'Suspensión hasta ':'Finalizó ')+stamp(x.until))+'</small>',admin&&!x.revoked?btn('Revocar','revoke',x.key):'')).join('')||'Sin sanciones'):'')
}
function stamp(t){return new Date(t).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires',dateStyle:'short',timeStyle:'short'})}
function clubsPage(){
  const own=squad(),invite=location.hash.split('/')[2]
  let top=section(admin?'Equipos':'Mi equipo')
  if(location.hash.endsWith('/volver'))top+=link('← Volver a '+esc(c.name),'copa/'+c.id,'btn primary')
  if(own&&!admin)top+=record('club',own.id)
  if(page==='invitar'&&invite)top+=panel('Invitación de un solo uso',person()?btn('Aceptar invitación','accept',invite,'primary'):!user?btn('Ingresá con tu correo','access'):btn('Salir para ingresar con correo','logout'))
  if(person()&&!own)top+=btn('Crear equipo','club','','primary')
  if(!user)top+=btn('Ingresar para crear equipo','access')
  const cards=state.clubs.filter(t=>admin||t===own).sort((a,b)=>Number(b===own)-Number(a===own)).map(t=>{
    const captain=t.captain===user
    const members=t.members.map(id=>{
      const role=id===t.captain?'Capitán':t.bench.includes(id)?'Suplente':'Titular'
      const manage=captain&&id!==user?btn(role==='Titular'?'Al banco':'A titular','bench',id)+(role==='Titular'?btn('Dar capitanía','captain',id):'')+btn('Quitar','depart',id):id===user&&!captain?btn('Salir del equipo','depart',id):''
      return row(link(person(id).nick,'perfil/'+c.id+'/'+id)+' '+tag(role),manage)
    }).join('')
    const code=t.invite?.expires>Date.now()?t.invite.code:null
    const url=code?location.origin+'/#invitar/'+c.id+'/'+code:''
    return panel(t.name,link('Historial →','club/'+c.id+'/'+t.id,'cap')+'<div class="row">'+(t.picture?'':portrait(t))+tag(t.tag)+'<b>'+(t.members.length-t.bench.length)+'/5 titulares · '+t.bench.length+' suplentes</b></div>'+members+
    (captain?'<br>'+btn(t.picture?'Cambiar logo':'Subir logo','emblem')+' '+btn('Portada','banner')+' <a class="btn" href="/equipos#club/'+t.id+'">Ver ficha pública ↗</a>'+' '+btn(code?'Renovar invitación':'Generar invitación','invite')+(code?'<p>Válida por 24 horas para una persona en esta PC. Renovarla invalida el enlace anterior.</p><input readonly aria-label="Enlace" value="'+esc(url)+'">'+btn('Copiar enlace','copy'):''):'') ,t)
  }).join('')
  return top+'<div class="club-list">'+cards+'</div>'+(admin?section('Comunidad')+panel('Perfiles',state.people.map(p=>row(portrait(p)+' '+esc(p.nick),link('Ver perfil','perfil/'+c.id+'/'+p.id))).join('')||'Todavía no hay cuentas con correo.'):'')
}
function clockLabel(end){
  const sec=Math.max(0,Math.ceil((end-Date.now())/1000))
  return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
}
function countdown(end){return '<strong data-until="'+end+'">'+clockLabel(end)+'</strong>'}
setInterval(()=>document.querySelectorAll('[data-until]').forEach(el=>el.textContent=clockLabel(+el.dataset.until)),500)
function competition(){
  const start=Date.parse(c.date+':00-03:00'),open=start-c.window*60000
  const checkin=c.window&&!c.games.length?'<p>Check-in · '+(Date.now()<open?'Abre en '+countdown(open):Date.now()<start?'Cierra en '+countdown(start):'Cerrado · contactá a la organización')+'</p>':''
  return checkin+
    (c.rules?panel('Reglamento publicado','<p class="rules">'+esc(c.rules)+'</p>'+tag(c.seconds?c.seconds+' s por turno · sorteo al vencer':'Sin límite de veto')+' '+tag('El primer equipo elige lado')):'')
}
function sidePanel(g){
  if(!c.side||g.paused)return ''
  const clock=g.deadline?'<p>Turno restante · '+countdown(g.deadline)+'</p>':''
  if(!g.map)return ''
  if(g.side)return panel('Lados iniciales',row(team(g.pair[0]),tag(g.side))+row(team(g.pair[1]),tag(g.side==='CT'?'T':'CT')))
  return panel('Elige lado · '+c.teams[g.pair[0]].name,clock+(admin||c.teams[g.pair[0]].mine?btn('CT · Defender','side','CT','defend')+' '+btn('T · Atacar','side','T','attack'):'Esperando elección'),state.clubs.find(t=>t.id===c.teams[g.pair[0]].club))
}

function logoInput(required){
  return '<label>Logo del equipo'+(required?'':' · opcional')+'<input type="file" name="photo" accept="image/png,image/jpeg" '+(required?'required':'')+'></label><small>PNG o JPG de hasta 4 MB. Se guarda en 512 × 512 px sin recortar.</small><div class="logo-choice" hidden><canvas width="100" height="100"></canvas><button type="button" data-do="clearLogo">Quitar selección</button></div>'
}
document.addEventListener('change',async e=>{
  const field=e.target
  if(field.name!=='photo'||!$('#form .logo-choice'))return
  const file=field.files[0],box=$('#form .logo-choice')
  box.hidden=true
  $('#form .error').textContent=''
  if(!file)return
  try{
    if(file.size>4194304||!['image/png','image/jpeg'].includes(file.type))throw Error()
    const image=await createImageBitmap(file)
    const ctx=box.querySelector('canvas').getContext('2d'),k=100/Math.max(image.width,image.height)
    ctx.clearRect(0,0,100,100)
    ctx.drawImage(image,(100-image.width*k)/2,(100-image.height*k)/2,image.width*k,image.height*k)
    image.close()
    box.hidden=field.files[0]!==file
  }catch{field.value='';$('#form .error').textContent='Elegí un PNG o JPG válido de hasta 4 MB.'}
})
async function sendImage(action,file,values={}){
  try{
    if(!file||file.size>4194304||!['image/png','image/jpeg'].includes(file.type))throw Error()
    const img=await createImageBitmap(file)
    const canvas=document.createElement('canvas')
    const size=512
    canvas.width=canvas.height=size
    const k=size/Math.max(img.width,img.height)
    canvas.getContext('2d').drawImage(img,(size-img.width*k)/2,(size-img.height*k)/2,img.width*k,img.height*k)
    img.close()
    await submit(action,{...values,image:canvas.toDataURL('image/png').split(',')[1]})
  }catch{$('#form .error').textContent='Elegí un PNG o JPG válido de hasta 4 MB.'}
}

function statKeys(){return ['kills','deaths','hs','damage','mvp']}
function statLine(r){
  const ratio=(a,b,k=1)=>b?(a*k/b).toFixed(k===100?0:2):'—'
  return [['K/D',ratio(r.kills,r.deaths)],['ADR',ratio(r.damage,r.rounds)],['HS',r.kills?ratio(r.hs,r.kills,100)+'%':'—'],['MVP de ronda',r.mvp]]
}
function archive(){
  const player=new Map(),club=new Map(),champions=[]
  for(const o of state.cups){
    if(o.practice||o.log.some(e=>e.label==='Práctica creada con pagos ficticios'))continue
    const final=o.games.at(-1)
    if(o.champ!==null&&final?.score)champions.push({o,t:o.teams[o.champ],final})
    o.games.forEach((g,i)=>{
      if(!g.score)return
      g.pair.forEach((n,side)=>{
        const t=o.teams[n],won=n===g.winner
        function add(store,id,k){
          if(!id)return
          if(!store.has(id))store.set(id,{id,wins:0,points:0,history:[],titles:[],rounds:0,coverage:0,kills:0,deaths:0,damage:0,hs:0,mvp:0})
          const r=store.get(id)
          const title=won&&g===final&&o.champ===n
          if(title)r.titles.push(o)
          if(won)r.wins++
          const gain=k===undefined?(won?10:0)+(title?20:0):0
          r.points+=gain
          const stats=k===undefined?null:g.stats?.[side*5+k]
          if(stats){
            r.coverage++
            r.rounds+=g.score[0]+g.score[1]
            for(const key of statKeys())r[key]+=stats[key]
            r.points=window.individualRating(r)
          }
          r.history.push({o,i,g,won,gain,name:t.name,club:t.club,otherClub:o.teams[g.pair[1-side]].club,other:o.teams[g.pair[1-side]].name,score:[g.score[side],g.score[1-side]],stats})
        }
        add(club,t.club)
        t.ids?.forEach((id,k)=>add(player,id,k))
      })
    })
  }
  for(const store of [player,club])for(const r of store.values())r.history.sort((a,b)=>(b.g.closed||Date.parse(b.o.date+'-03:00'))-(a.g.closed||Date.parse(a.o.date+'-03:00'))||b.i-a.i)
  champions.sort((a,b)=>b.o.date.localeCompare(a.o.date))
  return {player,club,champions}
}
function ordered(store,individual=false){
  const compare=(a,b)=>individual?b.points-a.points:b.points-a.points||b.titles.length-a.titles.length||b.wins-a.wins||a.history.length-b.history.length
  const list=[...store.values()].filter(r=>!individual||r.rounds>0).sort((a,b)=>compare(a,b)||a.id.localeCompare(b.id))
  list.forEach((r,i)=>r.place=i&&compare(r,list[i-1])===0?list[i-1].place:i+1)
  return list
}
function standings(){
  const mode=location.hash.split('/')[2]||'player',data=archive()
  const tabs=[['player','Jugadores'],['club','Equipos'],['hall','Salón de campeones']].map(([k,v])=>link(v,'ranking/'+c.id+'/'+k,'btn '+(mode===k?'primary':''))).join('')
  const top='<section class="rankhead"><div class="cap">Overtime Esports / CS2</div><h1>Ranking histórico</h1><div class="actions">'+tabs+'</div></section>'
  if(mode==='hall')return top+section('Salón de campeones')+'<div class="grid">'+(data.champions.map(({o,t,final})=>{
    const champ=final.pair.indexOf(o.champ)
    return '<article class="card winner"><div class="cap">★ Campeón · '+esc(o.date.slice(0,10).split('-').reverse().join('/'))+'</div><h2>'+namedTeam(t)+'</h2><b>'+esc(o.name)+'</b><p>'+esc(t.players.join(' · '))+'</p>'+row(esc(final.map)+' · '+final.score[champ]+' – '+final.score[1-champ],link('Final →','sala/'+o.id+'/'+(o.games.length-1)))+'</article>'
  }).join('')||panel('El primer título está en juego','Al confirmar la primera final aparecerá el campeón.'))+'</div>'
  const teams=mode==='club'
  const rows=ordered(teams?data.club:data.player,!teams).map((r,i)=>{
    const x=teams?state.clubs.find(t=>t.id===r.id):person(r.id)
    if(!x)return ''
    return '<a class="rankrow" href="#'+(teams?'club':'perfil')+'/'+c.id+'/'+r.id+'"><strong>'+r.place+'</strong><span>'+portrait(x)+' '+esc(teams?x.name:x.nick)+'</span><span>'+(teams?r.history.length:r.coverage)+'</span><span>'+(teams?r.wins:(r.damage/r.rounds).toFixed(1))+'</span><span>'+(teams?r.titles.length:(r.kills/r.rounds).toFixed(2))+'</span><strong>'+(teams?r.points:r.points.toFixed(2))+'</strong></a>'
  }).join('')
  return top+section(teams?'Equipos':'Jugadores')+(teams?'<p>10 puntos por victoria y 20 extra por título.</p>':'<p>Rating individual por ronda. Solo incluye partidas oficiales con estadísticas y perfil permanente.</p>')+
    (rows?'<div class="panel ranks"><div class="rankrow cap"><span>#</span><span>Nombre</span><span>PJ</span><span>'+(teams?'PG':'ADR')+'</span><span>'+(teams?'Copas':'K/R')+'</span><span>'+(teams?'Pts':'Rating')+'</span></div>'+rows+'</div>':panel('Sin resultados todavía','Creá un equipo con cuentas de correo e inscribilo en una copa. El ranking individual se actualiza al cargar estadísticas.'))+
    (teams?'<p class="legend">PJ = partidas jugadas · PG = victorias. Desempate por títulos, victorias y menos partidas. Si persiste el empate, comparten puesto.</p>':'<p>PJ con estadísticas · ADR = daño por ronda · K/R = bajas por ronda.</p>')
}
function clubHistory(){
  const t=state.clubs.find(x=>x.id===location.hash.split('/')[2])
  if(!t)return clubsPage()
  return link('← Equipos','equipos/'+c.id,'cap')+'<section class="identity"><div class="row">'+portrait(t)+'<h2>'+esc(t.name)+'</h2>'+tag(t.tag)+'</div><div class="actions">'+t.members.map(id=>link(person(id).nick,'perfil/'+c.id+'/'+id)).join('')+'</div></section>'+record('club',t.id)
}
function record(type,id){
  const store=archive()[type],r=store.get(id)
  if(!r)return panel('Historial competitivo','Todavía no hay partidas cerradas que sumen puntos.')
  const badges=['Debut',...(r.wins?['Primera victoria']:[]),...(r.wins>=5?['5 victorias']:[]),...(r.titles.length?['★ Campeón']:[]),...(r.mvp>=5?['5 MVP de ronda']:[])]
  return metrics([['Puesto',type==='player'&&!r.rounds?'—':'#'+ordered(store,type==='player').find(x=>x.id===id).place],[type==='player'?'Rating':'Puntos',type==='player'&&!r.rounds?'—':r.points],['Victorias',r.wins+' / '+r.history.length],['Títulos',r.titles.length]])+
    '<div class="actions">'+badges.map(tag).join(' ')+'</div>'+
    (r.titles.length?section('Trofeos')+'<div class="grid">'+r.titles.map(o=>'<a class="card winner trophy" href="#cuadro/'+o.id+'">'+icon('torneos')+'<div><b>'+esc(o.name)+'</b><small>'+date(o)+'</small></div></a>').join('')+'</div>':'')+
    (type==='player'?section('Estadísticas individuales')+(r.coverage?metrics(statLine(r))+'<p>Datos de carga manual en '+r.coverage+' de '+r.history.length+' partidas. ADR y HS se calculan sobre los totales registrados.</p>':'<p>Sin datos individuales. Los resultados del equipo no se usan para estimar bajas.</p>'):'')+
    section('Últimas partidas')+panel('Historial',r.history.map(h=>row('<b>'+namedTeam(h)+' '+h.score.join(' – ')+' '+namedTeam({name:h.other,club:h.otherClub})+'</b><br><small>'+esc(h.o.name)+' · '+esc(h.g.map)+(type==='club'?' · +'+h.gain+' pts':'')+(h.stats?' · '+h.stats.kills+' bajas / '+h.stats.deaths+' muertes':'')+'</small>',link(h.won?'Victoria →':'Derrota →','sala/'+h.o.id+'/'+h.i))).join(''))
}
function scoreboard(g){
  if(!g.score)return ''
  if(!g.stats)return admin?section('Estadísticas')+btn('Cargar estadísticas','stats'):''
  return section(g.statsSource||'Estadísticas · carga manual')+g.pair.map((n,j)=>panel(c.teams[n].name,c.teams[n].players.map((name,k)=>{
    const s=g.stats[j*5+k],id=c.teams[n].ids?.[k]
    return row(id?link(name,'perfil/'+c.id+'/'+id):esc(name),s.kills+' / '+s.deaths+' · '+statLine({...s,rounds:g.score[0]+g.score[1]}).slice(1).map(x=>x.join(' ')).join(' · '))
  }).join(''),state.clubs.find(t=>t.id===c.teams[n].club))).join('')
}
function statsForm(){
  const g=c.games[index]
  const labels=['Bajas','Muertes','Bajas HS','Daño','MVP']
  const fields=g.pair.map((n,j)=>'<h3>'+team(n)+'</h3>'+c.teams[n].players.map((x,i)=>'<b>'+esc(x)+'</b><div class="statfields">'+statKeys().map((k,l)=>input(labels[l],k+(j*5+i),'number')).join('')+['kast','multi','opening','clutches'].map((k,l)=>input(['Rondas KAST','Rondas 2K+','Primeras bajas','Clutches ganados'][l],k+(j*5+i),'number').replace('required','')).join('')+'</div>').join('')).join('')
  popup('Estadísticas',form('stats','<p>Cargá totales por jugador, no porcentajes. Los cuatro últimos campos son opcionales.</p>'+fields,'Guardar datos'))
}

function due(o,t){return o.fee-(t.discount||0)}
function balance(o){
  const income=o.teams.reduce((s,t)=>s+(t.paid?due(o,t):0),0)
  const discount=o.teams.reduce((s,t)=>s+(t.discount||0),0)
  const pending=o.teams.reduce((s,t)=>s+(!t.paid?due(o,t):0),0)
  const cost=expenses(o),paid=o.payout?o.prize:0
  return {income,discount,pending,cost,paid,reserved:o.prize-paid,cash:income-paid-cost,net:income-o.prize-cost}
}
function promos(){
  if(!c.fee||c.games.length)return ''
  return panel('Cupones',btn('Nuevo cupón','coupon')+(c.coupons||[]).map((x,i)=>row('<b>'+esc(x.code)+'</b> · '+x.percent+'% · '+c.teams.filter(t=>t.coupon===x.code).length+'/'+x.limit+' usados',btn(x.active?'Desactivar':'Activar','toggleCoupon',i))).join('')+'<p>El capitán aplica el código después de reservar y antes de pagar. Desactivar conserva los descuentos otorgados.</p>')
}
function isPractice(o){return o.practice||o.log.some(x=>x.label==='Práctica creada con pagos ficticios')}
function totals(month){
  const real=state.cups.filter(o=>!isPractice(o)),list=real.filter(o=>o.date.startsWith(month))
  const ids=new Set(),past=new Set()
  for(const o of real)for(const t of o.teams){
    if(!t.club)continue
    if(o.date.startsWith(month))ids.add(t.club)
    if(o.date.slice(0,7)<month)past.add(t.club)
  }
  const result={list,clubs:ids.size,returning:[...ids].filter(id=>past.has(id)).length,entries:0,capacity:0,games:0}
  for(const k of Object.keys(balance({fee:0,prize:0,teams:[]})))result[k]=0
  for(const o of list){
    for(const [k,v] of Object.entries(balance(o)))result[k]+=v
    result.entries+=o.teams.length
    result.capacity+=o.size
    result.games+=o.games.filter(g=>g.score).length
  }
  return result
}
function monthlyCSV(month){
  const a=totals(month)
  const values=x=>[x.income,x.discount,x.pending,x.cost,x.paid,x.reserved,x.cash,x.net]
  const rows=[['Copa','Fecha ART','Inscripciones','Cobrado','Bonificado','Por cobrar','Gastos','Premios entregados','Premios pendientes','Saldo actual','Tras premios']]
  for(const o of a.list)rows.push([o.name,o.date,o.teams.length,...values(balance(o))])
  rows.push(['Total',month,a.entries,...values(a)])
  downloadReport(csvRows(rows),'Overtime-'+month+'.csv')
}
function monthPage(){
  const months=[...new Set([new Date(Date.now()-10800000).toISOString().slice(0,7),...state.cups.filter(o=>!isPractice(o)).map(o=>o.date.slice(0,7))])].sort().reverse()
  const m=months.find(x=>x===location.hash.split('/')[3])||months.find(x=>totals(x).entries)||months[0]
  const a=totals(m),prev=new Date(m+'-01T00:00Z')
  prev.setUTCMonth(prev.getUTCMonth()-1)
  const prior=prev.toISOString().slice(0,7),b=totals(prior)
  const labels=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']
  const label=x=>labels[Number(x.slice(5))-1]+' '+x.slice(0,4)
  return '<div class="spread"><h2>'+label(m)+'</h2>'+btn('Descargar CSV','monthly',m,'primary')+'</div><div class="actions months">'+months.map(x=>link(label(x),'admin/'+c.id+'/finance/'+x,'btn '+(x===m?'primary':''))).join('')+'</div>'+
    '<p>Agrupado por fecha del torneo en Argentina. Excluye prácticas. Los importes reflejan los registros actuales de esas copas, aunque se hayan cobrado otro mes.</p>'+
    metrics([['Cobrado',money(a.income)],['Gastos',money(a.cost)],['Premios entregados',money(a.paid)],['Saldo actual',money(a.cash)]])+
    panel('Resultado estimado',row('Saldo tras entregar todos los premios','<strong>'+money(a.net)+'</strong>')+row('Premios por entregar',money(a.reserved))+row('Descuentos otorgados',money(a.discount))+row('Inscripciones por cobrar',money(a.pending))+'<small>El saldo estimado descuenta todos los premios y gastos. No suma cobros pendientes.</small>')+
    section('Participación')+metrics([['Equipos inscriptos',a.entries+' / '+a.capacity],['Clubes únicos',a.clubs],['Clubes que volvieron',a.returning],['Partidas cerradas',a.games]])+
    panel('Comparación con '+label(prior),b.list.length?[['Inscripciones',a.entries,b.entries],['Clubes únicos',a.clubs,b.clubs],['Cobrado',a.income,b.income]].map(([k,v,w])=>row(k,(k==='Cobrado'?money(w)+' → '+money(v):w+' → '+v)+' · '+(w?((v-w)*100/w).toFixed(1)+'%':'sin base'))).join(''):'Sin torneos del mes anterior para comparar.')+
    '<p>Los clubes únicos y recurrentes se cuentan por identidad permanente. Las inscripciones incluyen alias.</p>'+
    panel('Detalle por torneo',a.list.map(o=>row(esc(o.name)+' · '+date(o),money(balance(o).net)+' '+link('Gestionar','copa/'+o.id))).join('')||'Todavía no hay torneos.')
}
function office(){
  const key=location.hash.split('/')[2]||'home'
  const tabs=[['home','Resumen'],['content','Contenido'],['finance','Finanzas'],['calendar','Calendario'],['users','Comunidad'],['support','Soporte'],['audit','Registro']]
  const top='<div class="actions office">'+tabs.map(([id,title])=>link(title,'admin/'+c.id+'/'+id,'btn '+(key===id?'primary':''))).join('')+'</div>'
  const cups=state.cups
  if(key==='content'){
    queueMicrotask(()=>window.openEditor?.())
    return top+'<section id="cms">Abriendo el editor…</section>'
  }
  if(key==='finance')return top+monthPage()
  if(key==='calendar')return top+section('Calendario')+'<p>Entrá a una copa y elegí Repetir torneo para generar nuevas fechas.</p>'+panel('Hora argentina',cups.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(o=>row('<b>'+esc(isPractice(o)?o.name.replace(/ · Práctica$/,''):o.name)+'</b> '+(isPractice(o)?tag('Práctica'):'')+'<br>'+date(o),tag(status(o))+link('Gestionar','copa/'+o.id)+btn('Eliminar torneo','deleteCup',o.id,'danger'))).join(''))
  if(key==='users'){
    return top+section('Comunidad')+'<input id="searchPeople" placeholder="Buscar por alias, correo o equipo" aria-label="Buscar miembros">'+
      metrics([['Perfiles',state.people.length],['Equipos',state.clubs.length],['Planteles completos',state.clubs.filter(t=>t.members.length-t.bench.length===5).length],['Suspendidos',new Set(state.penalties.filter(x=>!x.revoked&&x.until>Date.now()).map(x=>x.id)).size]])+
      '<div id="memberList">'+members('')+'</div>'
  }
  if(key==='support'){
    const all=cups.flatMap(o=>o.tickets.map(t=>({o,t})))
    return top+section('Soporte')+[false,true].map(done=>panel(done?'Resueltos':'Abiertos',all.filter(x=>!!x.t.response===done).map(({o,t})=>row('<b>'+esc(o.name)+' · #'+(t.id+1)+' · '+esc(t.actor)+'</b><p>'+esc(t.text)+'</p>',link('Ver ticket','sala/'+o.id+'/'+t.game+'/ticket/'+t.id))).join('')||'Sin tickets')).join('')
  }
  if(key==='audit'){
    const labels={sitePublish:'Publicación de contenido',deleteCup:'Torneo eliminado',stats:'Estadísticas',pay:'Pago',chat:'Mensaje',ready:'Check-in',remove:'Baja',series:'Serie',create:'Alta de torneo',practice:'Práctica',start:'Sorteo',penalty:'Sanción',revoke:'Revocación',backup:'Copia',rules:'Reglamento',reply:'Respuesta',reopen:'Reapertura',coupon:'Cupón',toggleCoupon:'Cambio de cupón',score:'Resultado',resolve:'Resolución',expense:'Gasto',voidExpense:'Anulación',payout:'Premio',edit:'Edición',pause:'Pausa',ban:'Veto',side:'Lado',schedule:'Programación',ticket:'Ticket',leaveQueue:'Lista de espera'}
    return top+section('Registro administrativo')+panel('Últimas 300 acciones de gestión',(state.audit||[]).map(x=>row('<b>'+esc(labels[x.action]||x.action)+'</b><br>'+esc(person(x.detail)?.nick||x.detail),stamp(x.time))).join('')||'Todavía no hay acciones registradas.')
  }
  return top+dashboard()
}
function members(query){
  return state.people.map(x=>({x,t:squad(x.id)})).filter(({x,t})=>[x.nick,x.email,t?.name,t?.tag].join(' ').toLowerCase().includes(query.toLowerCase().trim())).map(({x,t})=>row('<b>'+esc(x.nick)+'</b> · '+esc(x.email)+'<br>'+(window.teamLogo?.(t)||'')+esc(t?.name||'Sin equipo'),(state.penalties.some(p=>p.id===x.id&&!p.revoked&&p.until>Date.now())?tag('Suspendido'):'')+(t?link('Equipo','club/'+c.id+'/'+t.id):'')+link('Perfil y sanciones','perfil/'+c.id+'/'+x.id))).join('')||'Sin coincidencias.'
}
