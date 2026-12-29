import {randomInt} from 'node:crypto'
export function check(condition, message='Acción no permitida') {
  if (!condition) throw new Error(message)
}
export function field(value,max=32) {
  check(typeof value==='string' && value.trim().length && value.length<=max,'Revisá el texto ingresado')
  return value.trim().normalize('NFC')
}
function number(v,max=100000000) {
  check(/^\d+$/.test(String(v)) && +v<=max,'Número fuera del rango permitido')
  return +v
}
export function create(p) {
  const size=number(p.size)
  check([4,8].includes(size),'Elegí 4 u 8 equipos')
  const date=field(p.date)
  check(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(date)&&Number.isFinite(Date.parse(date+'Z'))&&new Date(date+'Z').toISOString().slice(0,16)===date,'Fecha inválida')
  return {name:field(p.name,48),date,size,fee:number(p.fee),prize:number(p.prize),
    teams:[],games:[],tickets:[],log:[],version:0,champ:null,
    maps:['Mirage','Inferno','Dust II','Ancient','Nuke','Anubis','Train']}
}
export function apply(c,p,user) {
  const admin=user==='admin', action=p.action
  const teams=c.teams, mine=teams.find(t=>t.owner===user)
  let label=''
  const queue=c.queue??=[]
  const costs=c.costs??=[]
  if(action==='expense'){
    check(admin)
    const amount=number(p.amount)
    check(amount>0,'El importe debe ser positivo')
    costs.push({amount,text:field(p.text,64),time:Date.now()})
    label='Gasto registrado'
  } else if(action==='voidExpense'){
    const cost=costs[number(p.team)]
    check(admin&&cost&&!cost.void)
    cost.void=Date.now()
    label='Gasto anulado'
  } else if(action==='payout'){
    check(admin&&c.champ!==null&&c.prize&&!c.payout&&!c.tickets.some(t=>!t.response),'Revisá el campeón y los tickets abiertos')
    c.payout={time:Date.now(),note:field(p.text,64)}
    label='Premio registrado como entregado'
  } else if(action==='schedule'){
    check(admin&&!c.games.length)
    check(c.auto||Date.parse(c.date+':00-03:00')>Date.now(),'Elegí una fecha futura')
    c.auto=!c.auto
    label=c.auto?'Sorteo programado':'Sorteo automático desactivado'
  } else if(action==='leaveQueue'){
    const i=number(p.team)
    check(!c.games.length&&queue[i]&&(admin||queue[i].owner===user))
    queue.splice(i,1)
    label='Baja de la lista de espera'
  } else if(action==='edit'){
    check(admin&&!teams.length&&!c.games.length,'Solo podés editar antes de recibir inscripciones')
    Object.assign(c,create(p),{version:c.version,log:c.log,auto:false})
    label='Torneo actualizado'
  } else if(action==='join'||action==='wait'){
    const all=teams.concat(queue)
    check(!mine&&!admin&&!queue.some(t=>t.owner===user)&&!c.games.length&&(action==='wait'?teams.length===c.size&&queue.length<c.size:teams.length<c.size),'Inscripción no disponible')
    const name=field(p.name), players=Array.from({length:5},(_,i)=>field(p['player'+i],22))
    const unique=a=>new Set(a.map(v=>v.toLowerCase())).size===a.length
    check(unique([...all.map(t=>t.name),name]),'Nombre de equipo ocupado')
    check(unique([...all.flatMap(t=>t.players),...players]),'Hay un alias repetido en la copa')
    const entry={name,players,owner:user,paid:!c.fee,ready:false}
    if(action==='wait'){
      queue.push(entry)
      label='Nueva solicitud en espera'
    }else{
      teams.push(entry)
      label='Nuevo equipo · '+name
    }
  } else if(['pay','ready','remove'].includes(action)){
    const t=teams[number(p.team)]
    check(!c.games.length&&t&&(admin||t===mine))
    if(action==='pay'){
      check(admin&&c.fee)
      t.paid=!t.paid
      if(!t.paid)t.ready=false
      label=(t.paid?'Pago registrado · ':'Pago revertido · ')+t.name
    }
    if(action==='ready'){
      check(t.paid,'Falta registrar el pago')
      t.ready=!t.ready
      label=(t.ready?'Presente · ':'Check-in anulado · ')+t.name
    }
    if(action==='remove'){
      check(!c.fee||!t.paid,'Primero conciliá el pago y revertí el registro')
      teams.splice(+p.team,1)
      label='Baja · '+t.name
      if(queue.length){teams.push(queue.shift());label+=' · Entra '+teams.at(-1).name}
    }
  } else if(action==='start'){
    check(admin&&!c.games.length&&teams.length===c.size&&teams.every(t=>t.ready&&t.paid),'Faltan equipos, pagos o check-ins')
    c.auto=false
    const seeds=teams.map((_,i)=>i)
    for(let i=seeds.length-1;i>0;i--){
      const j=randomInt(i+1); [seeds[i],seeds[j]]=[seeds[j],seeds[i]]
    }
    for(let i=0;i<c.size-1;i++){
      c.games.push({pair:i<c.size/2?seeds.slice(2*i,2*i+2):[null,null],bans:[],chat:[],score:null,winner:null})
    }
    label='Cuadro sorteado'
  } else if(action==='resolve'){
    const ticket=c.tickets[number(p.ticket)]
    check(admin&&ticket&&!ticket.response)
    ticket.response=field(p.text,400)
    label='Ticket resuelto · #'+(+p.ticket+1)
  } else {
    const id=number(p.game),g=c.games[id]
    check(g&&g.pair.every(x=>x!==null)&&(admin||g.pair.includes(teams.indexOf(mine))))
    const actor=admin?'Organización':mine.name
    if(action==='chat'){
      g.chat.push({actor,text:field(p.text,300),time:Date.now()})
      return
    }
    if(action==='ticket'){
      c.tickets.push({game:id,actor,owner:user,text:field(p.text,400),response:''})
      label='Ticket abierto'
    } else {
      check(!g.score)
      if(action==='pause'){
        check(admin)
        g.paused=!g.paused
        label=g.paused?'Partida pausada':'Partida reanudada'
      } else if(action==='ban'){
        check(!g.paused,'Partida pausada')
        const t=teams[g.pair[g.bans.length%2]]
        check((admin||mine===t)&&g.bans.length<6&&c.maps.includes(p.map)&&!g.bans.includes(p.map),'Mapa o turno inválido')
        g.bans.push(p.map)
        if(g.bans.length===6)g.map=c.maps.find(m=>!g.bans.includes(m))
        label=actor+' · veto de '+p.map+' por '+t.name
      } else {
        check(!g.paused,'Partida pausada')
        check(g.map&&(action==='score'&&admin||action==='report'&&!admin&&!g.disputed))
        check(!c.tickets.some(t=>t.game===id&&!t.response),'Resolvé los tickets de la sala primero')
        const a=number(p.a,100),b=number(p.b,100),hi=Math.max(a,b),lo=Math.min(a,b)
        check(hi===13&&lo<=11||hi>=16&&(hi-16)%3===0&&lo>=hi-4&&lo<=hi-2,'Resultado incompatible con MR12 y prórrogas MR3')
        if(action==='report'){
          const side=g.pair.indexOf(teams.indexOf(mine))
          g.reports??=[null,null]
          check(!g.reports[side],'Ya informaste el marcador')
          g.reports[side]=[a,b]
          const rival=g.reports[1-side]
          if(!rival){
            c.log.unshift({time:Date.now(),label:'Partida '+(id+1)+' · '+actor+' informó el resultado'})
            return
          }
          if(rival[0]!==a||rival[1]!==b){
            g.disputed=true
            c.tickets.push({game:id,actor:'Sistema',owner:'admin',text:'Marcadores distintos. Revisá las pruebas antes de cargar el resultado oficial.',response:''})
            c.log.unshift({time:Date.now(),label:'Partida '+(id+1)+' · Marcador en revisión'})
            return
          }
        }
        g.source=admin?'Organización':'Ambos capitanes'
        g.score=[a,b]
        g.winner=g.pair[a>b?0:1]
        const next=c.games[c.size/2+Math.floor(id/2)]
        if(next)next.pair[id%2]=g.winner
        else c.champ=g.winner
        label=teams[g.winner].name+' ganó '+hi+'–'+lo
      }
    }
    label='Partida '+(id+1)+' · '+label
  }
  c.log.unshift({time:Date.now(),label})
}
export function practice(){
  const date=new Date(Date.now()+86400000-3*3600000).toISOString().slice(0,16)
  const c=create({name:'Open Cup · Práctica',size:8,fee:25000,prize:150000,date})
  const names=['Río Sur','Distrito Sur','Delta Five','Faro Club','Austral','Origen','Barrio Norte','Pampa']
  names.forEach((name,i)=>{
    const owner='cap'+(i+1)
    const players=Array.from({length:5},(_,j)=>owner+'_'+(j+1))
    c.teams.push({name,owner,players,paid:true,ready:true})
  })
  c.log.push({time:Date.now(),label:'Práctica creada con pagos ficticios'})
  return c
}

export function scheduled(c,now=Date.now()){
  if(!c.auto||c.games.length)return false
  const delay=now-Date.parse(c.date+':00-03:00')
  if(delay<0)return false
  if(delay>=30*60000){
    c.auto=false
    c.log.unshift({time:now,label:'Sorteo automático vencido · se requiere inicio manual'})
    return true
  }
  if(c.teams.length!==c.size||!c.teams.every(t=>t.ready&&t.paid))return false
  apply(c,{action:'start'},'admin')
  return true
}
