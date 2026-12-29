const $=s=>document.querySelector(s)
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=v=>'$'+v.toLocaleString('es-AR')
const date=c=>c.date.slice(0,10).split('-').reverse().join('/')+' · '+c.date.slice(11)+' ART'
const time=t=>new Date(t).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})
const btn=(label,action,id='',style='')=>`<button class="${style}" data-do="${action}" data-id="${esc(id)}">${esc(label)}</button>`
const link=(label,url,style='btn')=>`<a class="${style}" href="#${url}">${esc(label)}</a>`
const panel=(title,body)=>`<section class="panel"><h3>${esc(title)}</h3>${body}</section>`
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
    if(next.revision!==5){
      $('#app').innerHTML=panel('Actualización disponible','Cerrá la consola anterior de Overtime y ejecutá Iniciar.cmd desde la carpeta actualizada. Después recargá esta página.')
      return
    }
    if(poll&&JSON.stringify(next)===JSON.stringify(state)&&!Array.from(document.querySelectorAll('[data-until]')).some(x=>Number(x.dataset.until)<=Date.now()))return
    if(poll&&(modal.open||busy||document.activeElement.matches('input:not(#chat),select')))return
    const draft=$('#chat')?.value, typing=document.activeElement.id==='chat', caret=$('#chat')?.selectionStart
    state=next;render()
    if(draft&&$('#chat'))$('#chat').value=draft
    if(typing&&$('#chat')){ $('#chat').focus({preventScroll:true});$('#chat').setSelectionRange(caret,caret) }
    if(poll&&!typing&&!document.querySelector('[data-until]'))toast('Actividad nueva · revisá tus avisos')
  }catch{toast('Sin conexión al servidor local. Reintentando…')}
}
const status=c=>c.champ!==null?'Finalizado':c.games.length?'En juego':c.teams.length===c.size?'Cupo completo':'Inscripción abierta'
const team=i=>esc(c.teams[i]?.name||'Por definir')
const ready=g=>!g.pair.includes(null)
function cards(){
  return '<div class="grid">'+state.cups.map(o=>`<a class="card" href="#copa/${o.id}"><div class="spread">${tag(status(o))}<small>CS2 · 5v5</small></div><h3>${esc(o.name)}</h3><small>${date(o)}</small><div class="spread"><b>${money(o.prize)} en premios</b><strong>${o.teams.length}/${o.size} →</strong></div></a>`).join('')+'</div>'
}
function summary(){
  return metrics([['Equipos',c.teams.length+' / '+c.size],['Inscripción por equipo',money(c.fee)],['Premio',money(c.prize)],['Formato','5v5 · BO1']])
}
function home(){
  const open=state.cups.find(o=>status(o)==='Inscripción abierta')
  c=open||state.cups[0]
  return `<section class="hero"><div class="cap">Argentina &nbsp; / &nbsp; Counter-Strike 2</div>
  ${c.name==='Open Cup'?'<img src="/cup.svg" alt="Overtime Open Cup">':'<h1>'+esc(c.name)+'</h1>'}
  <b>${date(c)}</b><br><small>Eliminación directa &nbsp; · &nbsp; ${c.size} equipos</small>
  <div class="actions">${link('Ver torneo →','copa/'+c.id,'btn primary')}${link('Ver cuadro','cuadro/'+c.id)}</div></section>`+summary()+section('Torneos')+cards()
}
function cup(){
  const mine=c.teams.some(t=>t.mine),open=!c.games.length
  const actions=(admin?btn('Exportar CSV','csv'):'')+(admin&&!c.teams.length?btn('Editar torneo','edit'):'')+link('Cuadro','cuadro/'+c.id)+link('Jugadores','jugadores/'+c.id)+
    (admin&&open?(c.teams.length===c.size&&c.teams.every(t=>t.ready&&t.paid)?btn('Sortear e iniciar','start','','primary'):tag('Esperando check-in · '+c.teams.filter(t=>t.ready).length+'/'+c.size)):!admin&&!mine&&open&&c.teams.length<c.size?btn('Inscribir equipo',user?'join':'access','','primary'):'')
  const list=c.teams.map((t,i)=>row('<b>'+team(i)+'</b> '+(t.mine?tag('Tu equipo'):'')+'<br><small>'+t.players.map(esc).join(' · ')+'</small>',
    tag(t.ready?'Presente':'Sin check-in')+(admin&&!t.ready&&t.ids&&Date.now()>=Date.parse(c.date+':00-03:00')?btn('Revisar ausencia','absence',t.ids[0]):'')+((admin||t.mine)&&c.fee?tag(t.paid?'Pago registrado':'Pago pendiente'):'')+
    (open&&(admin||t.mine)?(admin&&c.fee?btn(t.paid?'Revertir pago':'Registrar pago','pay',i):'')+(t.paid?btn(t.ready?'Anular check-in':'Check-in','ready',i):'')+(!c.fee||!t.paid?btn('Dar de baja','remove',i):''):''))).join('')
  const amount=c.teams.filter(t=>t.paid).length*c.fee
  return `<div class="cap">${date(c)} · ${status(c)}</div><h1>${esc(c.name)}</h1><div class="actions">${actions}</div>`+summary()+
    competition()+enrollment()+ (admin?finance(amount):'')+
    section('Equipos')+panel('Planteles · primer alias como capitán',list||'<p>Todavía no hay equipos inscriptos.</p>')+
    section('Reglas de juego')+panel('Eliminación directa · un mapa','<p>Al completar los pagos y el check-in, la organización sortea los cruces. Los capitanes vetan de a un mapa por turno. Empieza el primer equipo del cruce. Se juega el mapa restante con MR12 y prórrogas MR3.</p>'+c.maps.map(tag).join(' '))+
    tickets()+section('Actividad')+panel('Últimos movimientos',c.log.slice(0,20).map(e=>row(esc(e.label),time(e.time))).join('')||'Sin actividad')
}
function tickets(){
  return c.tickets.length?section('Soporte')+c.tickets.map(t=>panel('Sala '+(t.game+1)+' · '+t.actor,'<p>'+esc(t.text)+'</p>'+(t.evidence?'<p>Evidencia · '+esc(t.evidence)+'</p>':'')+(t.response?'Respuesta · '+esc(t.response):admin?btn('Responder y cerrar','resolve',t.id):tag('Pendiente')))).join(''):''
}
function heading(){
  return link('← '+c.name,'copa/'+c.id,'cap')
}
function bracket(){
  let body='',n=c.size/2,i=0
  while(n>=1){
    body+='<div class="round">'
    for(let j=0;j<n;j++,i++){
      const g=c.games[i],name=n===4?'Cuartos':n===2?'Semifinal':'Final'
      body+=`<a class="panel game ${g&&ready(g)?'playable':'waiting'}" ${g&&ready(g)?'href="#sala/'+c.id+'/'+i+'"':''}><div class="cap">${name} · 0${i+1}</div>`+
        (g?.pair||[null,null]).map((t,k)=>'<div class="spread"><b>'+team(t)+'</b><strong>'+(g?.score?.[k]??'—')+'</strong></div>').join('')+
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
function room(){
  const g=c.games[index]
  if(!g||!ready(g))return bracket()
  const turn=g.pair[g.bans.length%2],can=admin||c.teams[turn].mine
  const maps=c.maps.filter(m=>!g.bans.includes(m))
  const bans=g.bans.map((m,k)=>row(team(g.pair[k%2]),'× '+esc(m))).join('')
  const chat=g.chat?panel('Chat privado de la sala','<div class="chat">'+g.chat.map(m=>'<b>'+esc(m.actor)+'</b> <time>'+time(m.time)+'</time><p>'+esc(m.text)+'</p>').join('')+'</div>'+
    form('chat','<input id="chat" name="text" placeholder="Mensaje a la sala" required maxlength="300">','Enviar','class="row"')+'<br>'+btn('Abrir ticket','ticket')):panel('Sala pública','Solo los capitanes de este cruce y la organización pueden acceder al chat.')
  return heading()+section('Partida '+(index+1))+
    '<div class="panel versus"><h2>'+team(g.pair[0])+'</h2><h2><strong>'+(g.score?.join(' : ')||'VS')+'</strong></h2><h2>'+team(g.pair[1])+'</h2></div><br><div class="columns"><div>'+
    (admin&&!g.score?'<div class="controls">'+btn(g.paused?'Reanudar partida':'Pausar partida','pause')+'</div>':'')+panel(g.paused?'En pausa':g.map?'Mapa · '+g.map:'Veto de mapas · '+g.bans.length+'/6',(!g.paused&&!g.map?'<p>Turno de '+team(turn)+(admin?' · intervención de organización':'')+'</p><div class="actions maps">'+maps.map(m=>can?btn(m,'ban',m):tag(m)).join('')+'</div>':'')+bans)+
    sidePanel(g)+scorePanel(g)+
    (g.score?panel('Ganador',team(g.winner)+'<p>Confirmado por · '+esc(g.source||'Organización')+'</p>'):'')+'</div>'+chat+'</div>'+tickets()+'<br>'+link('Volver al cuadro','cuadro/'+c.id)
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
    panel('Resultados del equipo',r.games.map(g=>row(team(g.pair[0])+' '+g.score.join(' – ')+' '+team(g.pair[1]),link(g.map,'sala/'+c.id+'/'+c.games.indexOf(g)))).join('')||'Sin resultados')+'<br>'+link('Ver jugadores','jugadores/'+c.id)
  }
  return heading()+section('Jugadores')+'<p>Resultados del plantel en esta copa. Las estadísticas individuales de CS2 todavía no están conectadas.</p>'+panel('Por victorias',rows.map(r=>row(link(r.name,'jugadores/'+c.id+'/'+r.i+'/'+r.k)+' '+team(r.i),r.won+' victorias · '+r.total+' partidas')).join('')||'No hay planteles cargados.')
}
function render(){
  user=state.user;admin=user==='admin'
  const parts=location.hash.slice(1).split('/')
  page=parts[0]||'inicio';index=Number(parts[2]);tab=Number(parts[3])
  c=state.cups.find(o=>o.id===Number(parts[1]))||state.cups[0]
  if(page==='inicio')c=state.cups.find(o=>status(o)==='Inscripción abierta')||state.cups[0]
  $('#nav').innerHTML=[['inicio','Inicio'],['torneos','Torneos'],['cuadro','Cuadro'],['jugadores','Jugadores'],['equipos','Equipos'],...(person()?[['perfil','Perfil']]:[]),...(user?[['avisos','Avisos · '+feed().length]]:[]),...(admin?[['admin','Administrar']]:[])].map(([url,t])=>link(t,url+'/'+c.id,page===url?'active':'')).join('')
  $('#account').innerHTML=user?btn((person()?.nick||user)+' · Salir','logout'):btn('Ingresar','access','','primary')
  const views={inicio:home,torneos:()=>section('Torneos')+cards(),copa:cup,cuadro:bracket,sala:room,jugadores:players,
    perfil:profilePage,equipos:clubsPage,invitar:clubsPage,avisos:inbox,admin:()=>admin?dashboard():home()}
  $('#app').innerHTML=(Object.hasOwn(views,page)?views[page]:home)()
  const box=$('.chat')
  if(box)box.scrollTop=box.scrollHeight
}
let loginName, payload
async function submit(action,values={}){
  if(busy)return
  busy=true
  try{
    const result=await api({id:c.id,version:c.version,game:index,...values,action})
    if(action==='backup'){popup('Copia verificada','<p>Se guardó en la carpeta de datos del servidor.</p><code>data/copias/'+esc(result.file)+'</code>');return}
    if(action==='code'){
      loginName=values.user
      popup('Código de acceso',result.mail?'<p>Revisá tu correo.</p>'+form('login',input('Código','code','text','',6),'Entrar'):'<p>Leé el código de seis dígitos en la consola local. Vence en 5 minutos.</p>'+form('login',input('Código','code','text','',6),'Entrar'))
      return
    }
    if(action==='chat'&&$('#chat')&&$('#chat').value===values.text)$('#chat').value=''
    modal.close()
    await refresh()
    if(action==='create'||action==='practice')location.hash='copa/'+result.id
    if(action==='start')location.hash='cuadro/'+c.id
    if(action==='score'||action==='report'&&c.games[index]?.score)location.hash='cuadro/'+c.id
    if(action==='login'&&person()&&page!=='invitar'&&!feed().length)location.hash='perfil/'+c.id
    if(action==='login'&&admin)location.hash='admin'
    if(action==='login'&&!admin&&page!=='invitar'&&feed().length)location.hash='avisos'
    if(action==='logout'&&page!=='invitar')location.hash='inicio'
    if(action==='accept')location.hash='equipos/'+c.id
    if(action!=='chat')toast('Listo · cambios aplicados')
    if(action==='chat'&&$('#chat'))$('#chat').focus()
  }catch(e){
    if(modal.open)$('#form .error').textContent=e.message
    else {toast(e.message);busy=false;await refresh(true)}
  }finally{busy=false}
}
$('#close').onclick=()=>modal.close()
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]')
  if(!b)return
  const {do:a,id}=b.dataset
  payload={}
  if(['voidExpense','leaveQueue','schedule'].includes(a)&&!confirm(b.textContent+' · '+c.name+' ¿Confirmás?'))return
  if(a==='expense')return popup('Agregar gasto',form(a,input('Concepto','text','text','',64)+input('Importe en pesos','amount','number'),'Registrar gasto'))
  if(a==='payout')return popup('Confirmar entrega','<p>Registrá únicamente un premio ya entregado a '+team(c.champ)+' por '+money(c.prize)+'. No se transfiere dinero. El registro queda bloqueado.</p>'+form(a,input('Referencia interna sin datos bancarios','text','text','',64),'Ya entregué el premio'))
  if(a==='backup'&&!confirm('Se guardará una copia completa de la base, incluidos chats y tickets, en el disco del servidor. ¿Continuar?'))return
  if(a==='csv'&&admin)return downloadReport()
  if(a==='practice'&&!confirm('Crear una copa nueva con 8 equipos y pagos ficticios. ¿Continuar?'))return
  if(a==='access')return popup('Ingresar o registrarte','<p>Usá un correo de prueba para tener perfil. Para practicar sin perfil ingresá un alias o admin. Por defecto el código aparece en la consola local.</p>'+form('code',input('Correo o alias local','user','text','',120),'Solicitar código'))
  if(a==='edit'){
    popup('Editar torneo',form(a,input('Nombre','name','text',c.name,48)+input('Fecha y hora argentina','date','datetime-local',c.date)+'<label>Equipos<select name="size"><option>8</option><option>4</option></select></label>'+input('Inscripción ARS','fee','number',c.fee)+input('Premio ARS','prize','number',c.prize),'Guardar cambios'))
    $('#form select').value=c.size;return
  }
  if(a==='create')return popup('Crear torneo',form(a,input('Nombre','name','text','Open Cup',48)+input('Fecha y hora argentina','date','datetime-local')+'<label>Equipos<select name="size"><option>8</option><option>4</option></select></label>'+input('Inscripción ARS','fee','number',25000)+input('Premio ARS','prize','number',150000),'Publicar localmente'))
  if(a==='absence')return popup('Ausencia · '+person(id).nick,'<p>Comprobá la ausencia antes de sancionar.</p>'+link('Ver historial','perfil/'+c.id+'/'+id)+form('penalty','<input type="hidden" name="person" value="'+esc(id)+'">'+choice('Días · 0 advertencia','days',[0,1,7,30],0)+input('Motivo','text','text','Ausencia en '+c.name+' · '+date(c),240),'Registrar'))
  if(a==='avatar'||a==='emblem')return popup(b.textContent,form(a,'<label>PNG o JPG · hasta 4 MB<input type="file" name="photo" required accept="image/png,image/jpeg"></label><p>Se ajusta a un cuadrado de 144 píxeles. La imagen será pública en la web local.</p>','Guardar imagen'))
  if(a==='profile'){
    const x=person()
    return popup('Tu perfil',form(a,input('Nickname','nick','text',x.nick,22)+badgeOptions('Avatar',x.icon)+optional('Descripción','bio',x.bio)+optional('SteamID64 sin verificar','steam',x.steam,17),'Guardar'))
  }
  if(a==='club')return popup('Nuevo equipo',form(a,input('Nombre','name')+input('Sigla','tag','text','',5)+badgeOptions('Emblema','Fuego'),'Crear'))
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
    if(!confirm('Inscribir a '+t.name+' con los cinco titulares actuales. El plantel quedará fijado para esta copa. ¿Confirmás?'))return
    return submit(a)
  }
  if(a==='join'||a==='wait')return popup(a==='wait'?'Lista de espera':'Inscribir equipo',form(a,input('Equipo','name')+Array.from({length:5},(_,i)=>input(i?'Jugador '+(i+1):'Capitán','player'+i,'text',i?'':user,22)).join(''),a==='wait'?'Anotarme sin pagar':'Reservar lugar'))
  if(a==='resolve'||a==='ticket'){
    payload={ticket:id}
    return popup(b.textContent,form(a,input('Mensaje','text','text','',400)+(a==='ticket'?optional('Enlace HTTPS a evidencia','evidence','',500):''),'Enviar'))
  }
  if(['pay','remove','start','ban'].includes(a)&&!confirm(b.textContent+' · '+(a==='ban'?'Vetar mapa':a==='start'?c.name:c.teams[id].name)+' ¿Confirmás?'))return
  submit(a,{team:id,map:id,person:id,side:id,key:id,invitation:id})
})
document.addEventListener('submit',e=>{
  e.preventDefault()
  const a=e.target.dataset.action
  if(a==='avatar'||a==='emblem')return sendImage(a,e.target.elements.photo.files[0])
  if(a==='report'&&!confirm('Revisá el orden de los equipos. Solo podés enviar el marcador una vez. ¿Confirmás?'))return
  if(a==='score'&&!confirm('El resultado hará avanzar al ganador y quedará bloqueado. ¿Confirmás?'))return
  submit(a,{...payload,user:loginName,...Object.fromEntries(new FormData(e.target))})
})
window.addEventListener('hashchange',()=>{modal.close();if(state)render();window.scrollTo(0,0)})
refresh()
setInterval(()=>{if(!document.hidden&&!busy&&!modal.open&&!document.activeElement.matches('input:not(#chat),select'))refresh(true)},4000)

function feed(){
  const alerts=[]
  for(const o of state.cups){
    const mine=o.teams.findIndex(t=>t.mine)
    const add=(title,desc,path='copa/'+o.id)=>alerts.push({title,desc:o.name+' · '+desc,path})
    if(!o.games.length&&o.queue?.some(t=>t.mine))add('Lista de espera','Posición '+o.queue.find(t=>t.mine).position)
    if(admin&&o.champ!==null&&o.prize&&!o.payout)add('Premio pendiente de registro',money(o.prize))
    for(const t of o.tickets){
      if(!t.response||!admin)add(t.response?'Ticket respondido':'Ticket pendiente',t.actor+' · '+(t.response||t.text),'sala/'+o.id+'/'+t.game)
    }
    if(!o.games.length){
      const due=o.teams.filter(t=>(admin||t.mine)&&!t.paid)
      if(due.length)add('Pago pendiente',due.map(t=>t.name).join(', '))
      const missing=o.teams.filter(t=>(admin||t.mine)&&t.paid&&!t.ready)
      if(missing.length)add('Falta check-in',missing.map(t=>t.name).join(', '))
      if(admin&&o.teams.length===o.size&&o.teams.every(t=>t.ready))add(o.auto?'Sorteo programado':'Todo listo para sortear',o.auto?date(o):o.size+' equipos presentes')
    }
    o.games.forEach((g,i)=>{
      if(!ready(g)||g.score||(!admin&&!g.pair.includes(mine)))return
      const turn=g.pair[g.bans.length%2]
      const status=g.disputed?'Marcador en revisión':g.myReport?'Esperando al rival':g.paused?'Partida pausada':g.map&&o.side&&!g.side?'Elección de lado':g.map?'Mapa elegido · '+g.map:turn===mine?'Te toca vetar':'Veta '+o.teams[turn].name
      add(status,g.pair.map(x=>o.teams[x].name).join(' vs. '),'sala/'+o.id+'/'+i)
    })
    if(!admin&&mine>=0&&o.champ!==null)add(o.champ===mine?'¡Campeones!':'Copa finalizada','Ganador · '+o.teams[o.champ].name,'cuadro/'+o.id)
  }
  for(const x of state.penalties)if(!admin&&!x.revoked)addPenalty(x)
  function addPenalty(x){alerts.push({title:x.until>Date.now()?'Suspensión':'Antecedente',desc:x.reason,path:'perfil/'+c.id})}
  return alerts
}
function inbox(){
  const list=feed()
  return panel('Avisos y tareas',list.map(a=>row('<b>'+esc(a.title)+'</b><br><small>'+esc(a.desc)+'</small>',link('Abrir →',a.path))).join('')||'<p>No hay novedades pendientes.</p>')
}
function dashboard(){
  const cups=state.cups
  const games=cups.flatMap(o=>o.games).filter(g=>ready(g)&&!g.score)
  const unpaid=cups.flatMap(o=>o.teams).filter(t=>!t.paid)
  const tickets=cups.flatMap(o=>o.tickets).filter(t=>!t.response)
  return '<div class="cap">Organización / CS2</div><div class="spread"><h2>Administración</h2><div class="actions">'+btn('Crear torneo','create','','primary')+btn('Cargar copa de práctica','practice')+' '+btn('Crear copia','backup')+'</div></div>'+
  metrics([['Copas en juego',cups.filter(o=>o.games.length&&o.champ===null).length],['Salas abiertas',games.length],['Pagos pendientes',unpaid.length],['Tickets abiertos',tickets.length]])+
  inbox()+section('Gestionar torneos')+cards()
}
function report(o){
  const rows=[['Copa','Fecha ART','Equipo','Capitán','Check-in','Pago','Ingreso ARS']]
  let total=0
  for(const t of o.teams){
    const amount=t.paid?o.fee:0
    total+=amount
    rows.push([o.name,o.date,t.name,t.players[0],t.ready?'Sí':'No',!o.fee?'Gratis':t.paid?'Registrado':'Pendiente',amount])
  }
  rows.push([],['Ingresos ARS','Premio previsto ARS','Saldo antes de gastos ARS'],[total,o.prize,total-o.prize],[],
    ['Partida','Equipo A','Equipo B','Mapa','Rondas A','Rondas B','Ganador','Estado'])
  const name=i=>o.teams[i]?.name||''
  o.games.forEach((g,i)=>rows.push([i+1,...g.pair.map(name),g.map||'',g.score?.[0]??'',g.score?.[1]??'',name(g.winner),
    g.score?'Finalizada':g.paused?'Pausada':!ready(g)?'En espera':g.map?'Mapa elegido':'Veto']))
  rows.push([],['Gasto','Importe ARS','Estado'])
  for(const cost of o.costs||[])rows.push([cost.text,cost.amount,cost.void?'Anulado':'Vigente'])
  rows.push([],['Gastos vigentes','Resultado tras premio y gastos','Premio entregado','Referencia'],[expenses(o),total-o.prize-expenses(o),o.payout?o.prize:0,o.payout?.note||''])
  function cell(v){
    if(typeof v==='number')return String(v)
    const value=String(v).replace(/[\u0000-\u001f]/g,' ')
    const prefix=/^\s*[=+@-]/.test(value)?"'":''
    return '"'+prefix+value.replaceAll('"','""')+'"'
  }
  return '\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n')
}
function downloadReport(){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([report(c)],{type:'text/csv;charset=utf-8'}))
  a.download='Overtime-copa-'+c.id+'.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}

function enrollment(){
  if(c.games.length)return ''
  const queue=c.queue||[]
  const waiting=queue.some(t=>t.mine)
  const full=c.teams.length===c.size
  const register=full&&!admin&&!waiting&&!c.teams.some(t=>t.mine)&&c.waitCount<c.size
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
  if(!me)return panel('Mi perfil','<p>Para guardar tu perfil ingresá con un correo. Los alias de práctica no crean perfiles.</p>'+(!user?btn('Ingresar','access'):btn('Salir','logout')))
  const own=user===me.id,t=squad(me.id)
  const matches=state.cups.filter(o=>o.teams.some(x=>x.ids?.includes(me.id)))
  const penalties=state.penalties.filter(x=>x.id===me.id)
  return '<div class="row">'+portrait(me)+'<h2>'+esc(me.nick)+'</h2></div><p>'+esc(me.bio)+'</p>'+
    '<div class="actions">'+(own?btn('Editar perfil','profile','','primary')+btn('Subir avatar','avatar')+link('Mi equipo','equipos/'+c.id):'')+
    (admin?btn('Aplicar sanción','penalty',me.id):'')+'</div>'+
    (own||admin?'<p>'+esc(me.email)+' · SteamID64 '+esc(me.steam||'pendiente')+' · Sin verificar</p>':'')+
    section('Trayectoria')+panel(t?t.name:'Sin equipo',me.history.map(h=>row(esc(h.name),stamp(h.since)+' — '+(h.until?stamp(h.until):'Actual'))).join('')||'Sin historial')+
    section('Copas disputadas o inscriptas')+panel('Planteles registrados',matches.map(o=>row(esc(o.name),link(status(o),'copa/'+o.id))).join('')||'Ninguna inscripción')+
    (own||admin?section('Disciplina')+panel('Historial privado',penalties.map(x=>row(esc(x.reason)+'<br><small>'+stamp(x.time)+' · '+(x.revoked?'Revocada':x.until===x.time?'Advertencia':(x.until>Date.now()?'Suspensión hasta ':'Finalizó ')+stamp(x.until))+'</small>',admin&&!x.revoked?btn('Revocar','revoke',x.key):'')).join('')||'Sin sanciones'):'')
}
function stamp(t){return new Date(t).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires',dateStyle:'short',timeStyle:'short'})}
function clubsPage(){
  const own=squad(),invite=location.hash.split('/')[2]
  let top=section('Equipos')
  if(page==='invitar'&&invite)top+=panel('Invitación de un solo uso',person()?btn('Aceptar invitación','accept',invite,'primary'):!user?btn('Ingresá con tu correo','access'):btn('Salir para ingresar con correo','logout'))
  if(person()&&!own)top+=btn('Crear equipo','club','','primary')
  if(!user)top+=btn('Ingresar para crear equipo','access')
  const cards=state.clubs.slice().sort((a,b)=>Number(b===own)-Number(a===own)).map(t=>{
    const captain=t.captain===user
    const members=t.members.map(id=>{
      const role=id===t.captain?'Capitán':t.bench.includes(id)?'Suplente':'Titular'
      const manage=captain&&id!==user?btn(role==='Titular'?'Al banco':'A titular','bench',id)+(role==='Titular'?btn('Dar capitanía','captain',id):'')+btn('Quitar','depart',id):id===user&&!captain?btn('Salir del equipo','depart',id):''
      return row(link(person(id).nick,'perfil/'+c.id+'/'+id)+' '+tag(role),manage)
    }).join('')
    const code=t.invite?.expires>Date.now()?t.invite.code:null
    const url=code?location.origin+'/#invitar/'+c.id+'/'+code:''
    return panel(t.name,'<div class="row">'+portrait(t)+tag(t.tag)+'<b>'+(t.members.length-t.bench.length)+'/5 titulares · '+t.bench.length+' suplentes</b></div>'+members+
    (captain?'<br>'+btn('Subir logo','emblem')+' '+btn(code?'Renovar invitación':'Generar invitación','invite')+(code?'<p>Válida por 24 horas para una persona en esta PC. Renovarla invalida el enlace anterior.</p><input readonly aria-label="Enlace" value="'+esc(url)+'">'+btn('Copiar enlace','copy'):''):''))
  }).join('')
  return top+'<br>'+cards+section('Comunidad')+panel('Perfiles',state.people.map(p=>row(portrait(p)+' '+esc(p.nick),link('Ver perfil','perfil/'+c.id+'/'+p.id))).join('')||'Todavía no hay cuentas con correo.')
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
  return (admin&&!c.teams.length?btn('Configurar reglamento','rules'):'')+checkin+
    (c.rules?panel('Reglamento publicado','<p class="rules">'+esc(c.rules)+'</p>'+tag(c.seconds?c.seconds+' s por turno · sorteo al vencer':'Sin límite de veto')+' '+tag('El primer equipo elige lado')):'')
}
function sidePanel(g){
  if(!c.side||g.paused)return ''
  const clock=g.deadline?'<p>Turno restante · '+countdown(g.deadline)+'</p>':''
  if(!g.map)return clock
  if(g.side)return panel('Lados iniciales',row(team(g.pair[0]),tag(g.side))+row(team(g.pair[1]),tag(g.side==='CT'?'T':'CT')))
  return panel('Elige lado · '+c.teams[g.pair[0]].name,clock+(admin||c.teams[g.pair[0]].mine?btn('CT','side','CT')+' '+btn('T','side','T'):'Esperando elección'))
}

async function sendImage(action,file){
  try{
    if(!file||file.size>4194304||!['image/png','image/jpeg'].includes(file.type))throw Error()
    const img=await createImageBitmap(file)
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=144
    const k=144/Math.max(img.width,img.height)
    canvas.getContext('2d').drawImage(img,(144-img.width*k)/2,(144-img.height*k)/2,img.width*k,img.height*k)
    img.close()
    await submit(action,{image:canvas.toDataURL('image/png').split(',')[1]})
  }catch{$('#form .error').textContent='Elegí un PNG o JPG válido de hasta 4 MB.'}
}
