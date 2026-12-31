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
  if(action==='coupon'){
    check(admin&&c.fee>0&&!c.games.length)
    const code=field(p.code,20).toUpperCase(),limit=number(p.limit,c.size),percent=number(p.percent,100)
    check(/^[A-Z0-9_-]{3,20}$/.test(code)&&limit&&percent,'Revisá código, porcentaje y cupos')
    c.coupons??=[]
    check(!c.coupons.some(x=>x.code===code),'Ya existe ese código')
    c.coupons.push({code,percent,limit,active:true})
    label='Cupón creado'
  }else if(action==='toggleCoupon'){
    const coupon=c.coupons?.[number(p.team)]
    check(admin&&coupon&&!c.games.length)
    coupon.active=!coupon.active
    label='Estado del cupón actualizado'
  }else if(action==='redeem'){
    const code=field(p.code,20).toUpperCase()
    const promo=c.coupons?.find(x=>x.code===code&&x.active)
    check(mine&&!mine.paid&&!mine.discount&&!c.games.length&&promo&&teams.filter(t=>t.coupon===code).length<promo.limit,'Cupón no disponible')
    mine.coupon=code
    mine.discount=Math.round(c.fee*promo.percent/100)
    check(mine.discount>0,'El descuento sería menor a un peso')
    mine.paid=mine.discount===c.fee
    label='Descuento aplicado'
  }else if(action==='reply'||action==='reopen'){
    const t=c.tickets[number(p.ticket)]
    check(t&&(admin||t.owner===user))
    check(action==='reply'?!t.response:admin&&t.response,'Estado del ticket incompatible')
    t.thread??=[]
    if(action==='reopen'){
      t.thread.push({actor:'Organización',text:t.response,time:t.closed||Date.now()})
      t.response=''
      label='Ticket reabierto'
    }else{
      t.thread.push({actor:admin?'Organización':t.actor,text:field(p.text,400),time:Date.now()})
      label='Ticket actualizado'
    }
  }else if(action==='rules'){
    check(admin&&!teams.length&&!c.games.length)
    check([0,30,60,90].includes(+p.seconds)&&[0,15,30,60].includes(+p.window))
    const maps=field(p.maps,200).split(',').map(x=>field(x,22))
    check(maps.length===7&&new Set(maps.map(m=>m.toLowerCase())).size===7,'Elegí 7 mapas distintos')
    Object.assign(c,{seconds:+p.seconds,window:+p.window,rules:field(p.rules,1500),maps,side:true})
    label='Reglamento publicado'
  } else if(action==='expense'){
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
    Object.assign(c,create(p),{maps:c.maps,version:c.version,log:c.log,auto:false})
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
      check(admin&&c.fee>(t.discount||0))
      t.paid=!t.paid
      if(!t.paid)t.ready=false
      label=(t.paid?'Pago registrado · ':'Pago revertido · ')+t.name
    }
    if(action==='ready'){
      check(t.paid,'Falta registrar el pago')
      const start=Date.parse(c.date+':00-03:00')
      check(admin||!c.window||Date.now()>=start-c.window*60000&&Date.now()<start,'Check-in fuera de horario')
      t.ready=!t.ready
      label=(t.ready?'Presente · ':'Check-in anulado · ')+t.name
    }
    if(action==='remove'){
      check(c.fee===(t.discount||0)||!t.paid,'Primero conciliá el pago y revertí el registro')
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
    for(const g of c.games)arm(c,g)
    label='Cuadro sorteado'
  } else if(action==='resolve'){
    const ticket=c.tickets[number(p.ticket)]
    check(admin&&ticket&&!ticket.response)
    ticket.closed=Date.now()
    ticket.response=field(p.text,400)
    label='Ticket resuelto · #'+(+p.ticket+1)
  } else {
    const id=number(p.game),g=c.games[id]
    check(g&&g.pair.every(x=>x!==null))
    const slot=g.pair.flatMap(i=>teams[i].ids||Array(5).fill(null)).indexOf(user)
    if(action==='present'){
      check(g.presence&&!g.paused&&!g.score&&!g.map&&!g.bans.length)
      check(slot>=0||admin&&c.practice)
      if(!admin&&g.presence[slot])return
      if(admin)g.presence.fill(true)
      else g.presence[slot]=true
      if(!g.presence.includes(false)&&!g.deadline)arm(c,g)
      c.log.unshift({time:Date.now(),label:'Partida '+(id+1)+' · Presentes '+g.presence.filter(Boolean).length+'/10'})
      return
    }
    const captain=g.pair.includes(teams.indexOf(mine))
    if(action==='requestPause'){
      check((captain||slot>=0)&&!g.paused&&!g.score&&g.pauseRequest==null)
      g.pauseRequest=slot>=0?g.pair[Math.floor(slot/5)]:teams.indexOf(mine)
      c.log.unshift({time:Date.now(),label:'Partida '+(id+1)+' · Pausa solicitada'})
      return
    }
    check(admin||captain)
    const actor=admin?'Organización':mine.name
    if(action==='chat'){
      g.chat.push({actor,text:field(p.text,300),time:Date.now()})
      return
    }
    if(action==='stats'){
      check(admin&&g.score&&!g.stats,'La partida debe estar cerrada y sin estadísticas')
      const rounds=g.score[0]+g.score[1]
      check(Array.isArray(p.rows)&&p.rows.length===10,'Se necesitan los diez titulares')
      g.stats=p.rows.map(r=>{
        const kills=number(r.kills,rounds*5)
        const extra={}
        for(const key of ['kast','multi','opening','clutches']){
          if(r[key]!=null&&r[key]!=='')extra[key]=number(r[key],rounds)
        }
        check((extra.multi||0)*2<=kills&&(extra.opening||0)<=kills,'Revisá las bajas y multikills')
        return {...extra,kills,deaths:number(r.deaths,rounds),hs:number(r.hs,kills),damage:number(r.damage,rounds*500),mvp:number(r.mvp,rounds)}
      })
      check(g.stats.reduce((sum,r)=>sum+r.mvp,0)<=rounds,'Más MVP que rondas')
      check(g.stats.reduce((sum,r)=>sum+(r.opening||0),0)<=rounds,'Más primeras bajas que rondas')
      g.statsSource='Carga manual'
      label='Estadísticas cargadas'
    }else if(action==='ticket'){
      const evidence=p.evidence?field(p.evidence,500):''
      check(!evidence||/^https:\/\/[^\s]+$/.test(evidence),'Usá un enlace HTTPS')
      c.tickets.push({opened:Date.now(),game:id,actor,owner:user,text:field(p.text,400),evidence,response:''})
      label='Ticket abierto'
    } else {
      check(!g.score)
      if(action==='connectWindow'||action==='live'){
        check(admin&&g.map&&(!c.side||g.side)&&!g.paused)
        if(action==='connectWindow'){
          check(g.address&&!g.live)
          g.connectUntil=Date.now()+300000
          label='Ingreso al servidor · 5 minutos'
        }else{
          g.live=!g.live
          delete g.connectUntil
          label=g.live?'En vivo':'En sala'
        }
      } else if(action==='address'){
        check(admin)
        const address=field(p.address,120)
        const [host,port]=address.split(':')
        check(/^[a-z0-9.-]+:[0-9]{1,5}$/i.test(address)&&host.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(x))&&+port>0&&+port<=65535,'Ingresá host:puerto, por ejemplo cs.ejemplo.com:27015')
        delete g.connectUntil
        g.address=address
        label='Servidor asignado'
      } else if(action==='clearAddress'){
        check(admin)
        delete g.connectUntil;delete g.address
        label='Servidor retirado'
      } else if(action==='simulateReady'){
        check(admin&&c.practice&&!g.presence&&!g.paused&&!g.bans.length&&!g.map)
        g.presence=Array(10).fill(false)
        delete g.deadline
        label='Prueba de asistencia'
      } else if(action==='pause'){
        delete g.pauseRequest
        check(admin)
        g.paused=!g.paused
        if(g.paused){g.remaining=Math.max(0,g.deadline-Date.now())||0;delete g.deadline}
        else if(g.remaining)g.deadline=Date.now()+g.remaining
        else arm(c,g)
        label=g.paused?'Partida pausada':'Partida reanudada'
      } else if(action==='side'){
        check(c.side&&g.map&&!g.side&&!g.paused&&['CT','T'].includes(p.side))
        check(admin||mine===teams[g.pair[0]])
        check(!g.deadline||Date.now()<g.deadline,'Turno vencido')
        g.side=p.side;delete g.deadline
        label=teams[g.pair[0]].name+' comienza '+p.side
      } else if(action==='ban'){
        check(!g.presence?.includes(false),'Faltan titulares')
        check(!g.deadline||Date.now()<g.deadline,'Turno vencido')
        check(!g.paused,'Partida pausada')
        const t=teams[g.pair[g.bans.length%2]]
        check((admin||mine===t)&&g.bans.length<6&&c.maps.includes(p.map)&&!g.bans.includes(p.map),'Mapa o turno inválido')
        g.bans.push(p.map)
        if(g.bans.length===6)g.map=c.maps.find(m=>!g.bans.includes(m))
        arm(c,g)
        label=actor+' · veto de '+p.map+' por '+t.name
      } else {
        check(!g.paused,'Partida pausada')
        check(g.map&&(!c.side||g.side)&&(action==='score'&&admin||action==='report'&&!admin&&!g.disputed))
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
            c.tickets.push({opened:Date.now(),game:id,actor:'Sistema',owner:'admin',text:'Marcadores distintos. Revisá las pruebas antes de cargar el resultado oficial.',response:''})
            c.log.unshift({time:Date.now(),label:'Partida '+(id+1)+' · Marcador en revisión'})
            return
          }
        }
        g.source=admin?'Organización':'Ambos capitanes'
        g.closed=Date.now()
        g.score=[a,b]
        delete g.address;delete g.pauseRequest;delete g.live
        g.winner=g.pair[a>b?0:1]
        const next=c.games[c.size/2+Math.floor(id/2)]
        if(next){next.pair[id%2]=g.winner;arm(c,next)}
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
  c.practice=true;c.side=true;c.seconds=60;c.rules='Práctica · el primer equipo elige lado. Los turnos vencidos se resuelven por sorteo.'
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

function arm(c,g,now=Date.now()){
  delete g.deadline
  if(!g.presence&&!g.map&&!g.bans.length&&g.pair.every(i=>c.teams[i]?.ids?.length===5))g.presence=Array(10).fill(false)
  if(g.presence?.includes(false))return
  if(c.seconds&&!g.pair.includes(null)&&!g.paused&&!g.score&&(!g.map||c.side&&!g.side))g.deadline=now+c.seconds*1000
}
export function advance(c,now=Date.now()){
  let changed=false
  c.games.forEach((g,i)=>{
    if(!g.deadline||g.deadline>now||g.paused||g.score)return
    if(!g.map){
      const left=c.maps.filter(m=>!g.bans.includes(m))
      g.bans.push(left.splice(randomInt(left.length),1)[0])
      if(left.length===1)g.map=left[0]
    }else g.side=randomInt(2)?'CT':'T'
    arm(c,g,now)
    c.log.unshift({time:now,label:'Partida '+(i+1)+' · Tiempo agotado · '+(g.side?'Lado '+g.side:'Veto de '+g.bans.at(-1))})
    changed=true
  })
  return changed
}

export function series(source,p){
  const count=number(p.count,12),days=number(p.days,28)
  check(count&&[7,14,28].includes(days),'Elegí de 1 a 12 fechas y una frecuencia válida')
  const first=create({...source,date:p.date,name:p.name})
  check(Date.parse(first.date+':00-03:00')>Date.now(),'Elegí una fecha futura')
  return Array.from({length:count},(_,i)=>{
    const date=new Date(Date.parse(first.date+'Z')+days*i*86400000).toISOString().slice(0,16)
    const cup=create({...first,date})
    for(const key of ['maps','side','seconds','window','rules'])if(source[key]!=null)cup[key]=source[key]
    cup.auto=p.auto==='on'
    return cup
  })
}
