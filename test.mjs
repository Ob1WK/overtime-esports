import {credentials} from './auth.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {app} from './server.mjs'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {runInNewContext} from 'node:vm'

test('Copa local completa con ocho capitanes y reinicio',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ot-test-'))
  const password='Clave local de pruebas 123'
  let s,url
  async function open(){
    s=app(join(dir,'test.sqlite'))
    s.listen(0,'127.0.0.1')
    await once(s,'listening')
    url='http://127.0.0.1:'+s.address().port
  }
  async function close(){s.close();await once(s,'close')}
  await open()
  t.after(async()=>{if(s.listening)await close();rmSync(dir,{recursive:true,force:true})})
  for(const path of ['/','/ui.js','/style.css','/icon.svg','/cup.svg','/word.svg','/arena.png'])assert.equal((await fetch(url+path)).status,200)
  const request=(cookie='',data)=>fetch(url+'/api',{headers:{cookie,origin:url,'Content-Type':'application/json'},method:data?'POST':'GET',body:data?JSON.stringify(data):undefined})
  const snapshot=async cookie=>(await request(cookie)).json()
  const cup=async cookie=>(await snapshot(cookie)).cups.at(-1)
  async function login(user){
    const email=user.includes('@')?user:user+'@example.test'
    const db=new DatabaseSync(join(dir,'test.sqlite'))
    const fresh=!db.prepare('SELECT 1 FROM credentials WHERE email=?').get(email)
    if(fresh&&!user.includes('@'))await credentials(db)({email,password},null,user)
    db.close()
    const data={action:fresh&&user.includes('@')?'register':'login',email,password}
    const r=await request('',data)
    assert.equal(r.status,200)
    return r.headers.get('set-cookie').split(';')[0]
  }
  assert.equal((await request('',{action:'code',user:'admin'})).status,400)
  const admin=await login('admin'),caps=[]
  async function post(cookie,action,data={},status=200){
    const r=await request(cookie,{action,id:1,version:(await cup(cookie)).version,...data})
    assert.equal(r.status,status,action+' '+await r.text())
  }
  await post(admin,'start',{},400)
  for(let i=0;i<8;i++){
    caps.push(await login('cap'+i))
    const data={name:'Team '+i}
    for(let j=0;j<5;j++)data['player'+j]='p'+i+j
    if(i===1)await post(caps[i],'join',{...data,player3:'p00'},400)
    await post(caps[i],'join',data)
    await post(caps[i],'pay',{team:i},400)
    await post(admin,'pay',{team:i})
    await post(caps[i],'ready',{team:i})
  }
  assert.equal((await request(caps[0],{action:'siteRead'})).status,400)
  assert.equal((await request(caps[0],{action:'sitePublish',rev:0,data:{}})).status,400)
  const reserve=await login('suplente')
  await post(reserve,'wait',{name:'Reserva',player0:'a',player1:'b',player2:'c',player3:'d',player4:'e'})
  assert.equal((await cup()).queue.length,0)
  assert.equal((await cup(reserve)).queue[0].position,1)
  await post(reserve,'leaveQueue',{team:0})
  await post(admin,'expense',{amount:12000,text:'Alquiler'})
  assert.equal((await cup(caps[0])).costs,undefined)
  await post(admin,'start')
  await post(admin,'start',{},400)
  const pair=(await cup()).games[0].pair
  const first=caps[pair[0]],other=caps.find((_,i)=>!pair.includes(i))
  await post(first,'pause',{game:0},400)
  await post(admin,'pause',{game:0})
  await post(first,'ban',{game:0,map:'Mirage'},400)
  await post(admin,'pause',{game:0})
  await post(first,'chat',{game:0,text:'<img onerror=x>'})
  assert.equal((await cup(other)).games[0].chat,undefined)
  assert.equal((await cup(admin)).games[0].chat.length,1)
  await post(first,'ticket',{game:0,text:'Ayuda'})
  assert.equal((await cup(other)).tickets.length,0)
  await post(other,'reply',{ticket:0,text:'Fuera'},400)
  await post(first,'reply',{ticket:0,text:'Detalles'})
  await post(admin,'reply',{ticket:0,text:'Revisando'})
  await post(admin,'resolve',{ticket:0,text:'Listo'})
  await post(first,'reopen',{ticket:0},400)
  await post(admin,'reopen',{ticket:0})
  assert.equal((await cup(first)).tickets[0].thread.length,3)
  await post(admin,'resolve',{ticket:0,text:'Verificado'})
  const ui=await (await fetch(url+'/ui.js')).text()
  async function render(cookie,hash){
    const nodes={},document={querySelector:k=>nodes[k]??={},addEventListener(){}}
    const context={document,window:{addEventListener(){}},setInterval(){},location:{hash},data:await snapshot(cookie)}
    runInNewContext(ui.replace('\nrefresh()','').replace(/^setInterval.*$/m,'')+'\nstate=data;render()',context)
    if(hash==='#admin'){
      const csv=runInNewContext("report({...c,name:'=1+1'})",context)
      assert(csv.includes('200000;150000;50000'))
      assert(csv.includes('12000;38000;0'))
      assert(csv.includes("'=1+1"))
    }
    if(hash==='#partidas/1/live')assert.equal(nodes['#app'].innerHTML.match(/class="fixture"/g)?.length,4)
    if(!cookie){assert(nodes['#app'].innerHTML.includes('Ingresar'));assert(!nodes['#app'].innerHTML.includes('id="chat"'));return}
    if(hash==='#sala/1/0'){
      assert(nodes['#app'].innerHTML.includes('Planteles · 5 contra 5'))
      if(!cookie){
        assert(nodes['#app'].innerHTML.includes('Sala pública'))
        assert(!nodes['#app'].innerHTML.includes('id="chat"'))
      }
    }
    assert(!nodes['#app'].innerHTML.includes('<img onerror'))
    assert(nodes['#app'].innerHTML.length>80)
  }
  for(const hash of ['','#torneos/1/all','#torneos/1/live','#partidas/1/live','#partidas/1/end','#admin/1/finance','#admin/1/support','#admin/1/calendar','#admin/1/users','#admin/1/audit','#avisos','#admin','#torneos','#copa/1','#cuadro/1','#jugadores/1','#jugadores/1/0/0','#sala/1/0'])await render(admin,hash)
  await render('','#sala/1/0')
  for(let game=0;game<7;game++){
    const c=await cup(),g=c.games[game]
    assert(g.pair.every(i=>Number.isInteger(i)))
    await post(caps[g.pair[1]],'ban',{game,map:c.maps[0]},400)
    for(let i=0;i<6;i++)await post(caps[g.pair[i%2]],'ban',{game,map:c.maps[i]})
    await post(first,'score',{game,a:13,b:8},400)
    await post(admin,'score',{game,a:13,b:12},400)
    const [left,right]=g.pair.map(i=>caps[i])
    await render(left,'#sala/1/'+game)
    await post(left,'report',{game,a:16,b:14})
    await post(left,'report',{game,a:16,b:14},400)
    assert.equal((await cup(right)).games[game].reports,undefined)
    assert.equal((await cup(right)).games[game].myReport,null)
    assert.equal((await cup()).games[game].score,null)
    if(game===1){
      await post(right,'report',{game,a:14,b:16})
      assert.equal((await cup()).games[game].disputed,true)
      await post(admin,'score',{game,a:16,b:14},400)
      await post(admin,'resolve',{ticket:1,text:'Verificado'})
      await post(admin,'score',{game,a:16,b:14})
    }else{
      await post(right,'report',{game,a:16,b:14})
      assert.equal((await cup()).games[game].source,'Ambos capitanes')
    }
    await post(admin,'score',{game,a:13,b:8},400)
  }
  await post(first,'backup',{},400)
  await post(admin,'backup')
  await post(admin,'payout',{text:'Registro de prueba'})
  await post(admin,'payout',{text:'Duplicado'},400)
  assert.equal((await cup(first)).payout,undefined)
  await render(admin,'#copa/1')
  const rows=Array.from({length:10},()=>({kills:12,deaths:15,hs:4,damage:1920,mvp:1}))
  await post(first,'stats',{game:0,rows},400)
  await post(admin,'stats',{game:0,rows:rows.slice(1)},400)
  await post(admin,'stats',{game:0,rows:rows.map(x=>({...x,hs:13}))},400)
  await post(admin,'stats',{game:0,rows})
  await post(admin,'stats',{game:0,rows},400)
  await render(admin,'#sala/1/0')
  await render(admin,'#ranking/1/hall')
  const end=await cup()
  assert.equal(end.champ,pair[0])
  await post(admin,'create',{name:'Segunda copa',fee:0,prize:0,size:4,date:'2027-04-01T12:00'})
  await post(admin,'edit',{id:2,version:0,name:'Copa ajustada',fee:100,prize:400,size:4,date:'2027-05-15T19:00'})
  assert.equal((await snapshot(admin)).cups[0].name,'Copa ajustada')
  await close();await open()
  assert.deepEqual(await cup(),end)
  assert.equal((await snapshot(admin)).user,null)
  assert.equal((await snapshot()).cups.length,2)
  const again=await login('admin')
  await post(again,'practice')
  const sample=(await snapshot(again)).cups[0]
  assert.equal(sample.teams.length,8)
  await post(again,'start',{id:sample.id,version:0})
  const lead=await login('lider@example.test')
  const me=(await snapshot(lead)).user
  await post(lead,'profile',{nick:'Lince',icon:'Rayo',steam:'76561198000000000',bio:'Hola'})
  await post(lead,'club',{name:'Los Linces',tag:'LNC',icon:'Escudo'})
  const members=[]
  for(let i=0;i<5;i++){
    const other=await login('socio'+i+'@example.test')
    members.push(other)
    await post(lead,'invite')
    const invitation=(await snapshot(lead)).clubs[0].invite.code
    assert.equal((await snapshot(other)).clubs[0].invite,undefined)
    await post(other,'accept',{invitation})
    await post(other,'accept',{invitation},400)
  }
  const publicData=await snapshot()
  assert.equal(publicData.people[0].email,undefined)
  assert.equal(publicData.people[0].steam,undefined)
  assert.equal(publicData.clubs[0].bench.length,1)
  const teamMember=(await snapshot(members[0])).user
  await post(lead,'bench',{person:teamMember})
  await post(lead,'bench',{person:(await snapshot(members[4])).user})
  await post(lead,'penalty',{person:me,days:1,text:'Test'},400)
  await post(again,'penalty',{person:me,days:1,text:'Test'})
  await post(lead,'join',{id:2,version:1},400)
  await post(again,'revoke',{key:(await snapshot(lead)).penalties[0].key})
  await post(lead,'join',{id:2,version:1,name:'Falso'})
  assert.equal((await snapshot(lead)).cups.find(x=>x.id===2).teams[0].name,'Los Linces')
  await render(lead,'#equipos/2')
  await render(lead,'#perfil/2')
  await post(members[0],'depart',{person:teamMember})
  assert((await snapshot(members[0])).people.find(x=>x.id===teamMember).history[0].until)
  const batch={id:2,version:2,name:'Serie',date:'2099-11-28T19:00',count:3,days:7}
  await post(lead,'series',batch,400)
  const before=(await snapshot()).cups.length
  await post(again,'series',batch)
  await post(again,'series',{...batch,date:'2099-11-21T19:00'},400)
  const after=await snapshot(again)
  assert.equal(after.cups.length,before+3)
  assert.equal(after.cups[0].date,'2099-12-12T19:00')
  assert.equal(after.cups[0].teams.length,0)
  assert.equal(after.audit[0].action,'series')
  assert.equal((await snapshot(lead)).audit,undefined)
  await post(again,'coupon',{id:after.cups[0].id,version:0,code:'TRIAL',percent:25,limit:1})
  assert.equal((await snapshot(lead)).cups[0].coupons,undefined)
  await close();await open()
  assert.equal((await snapshot()).clubs[0].members.length,5)
  const organizer=await login('admin')
  const player=await login('lider@example.test')
  const beforeRemoval=await snapshot(organizer)
  const remove=o=>({action:'deleteCup',id:o.id,version:o.version,confirmation:'ELIMINAR '+o.id})
  const target=beforeRemoval.cups.find(o=>o.games.some(g=>g.score))
  assert(target)
  const removal=remove(target)
  for(const [cookie,args] of [[player,removal],['',removal],[organizer,{...removal,confirmation:'ELIMINAR'}],[organizer,{...removal,version:-1}]]){
    assert.equal((await request(cookie,args)).status,400)
  }
  assert.deepEqual((await snapshot(organizer)).cups,beforeRemoval.cups)
  assert.equal((await request(organizer,removal)).status,200)
  const remaining=await snapshot(organizer)
  assert.deepEqual(remaining.cups,beforeRemoval.cups.filter(o=>o.id!==target.id))
  assert.equal(remaining.audit[0].action,'deleteCup')
  assert.deepEqual(remaining.clubs,beforeRemoval.clubs)
  assert.deepEqual(remaining.people,beforeRemoval.people)
  for(const o of remaining.cups)assert.equal((await request(organizer,remove(o))).status,200)
  await close();await open()
  assert.equal((await snapshot()).cups.length,0)
  const newCup=await (await request(await login('admin'),{action:'practice'})).json()
  assert(newCup.id>Math.max(...beforeRemoval.cups.map(o=>o.id)))
})


import {practice,scheduled,apply} from './engine.mjs'
test('Lista por orden, reservas sin pago y check-in obligatorio',()=>{
  const c=practice()
  function reserve(x){
    apply(c,{action:'wait',name:x,player0:x,player1:x+1,player2:x+2,player3:x+3,player4:x+4},x)
  }
  reserve('primero')
  reserve('segundo')
  assert.throws(()=>reserve('primero'))
  const admin=(action,team=0)=>apply(c,{action,team},'admin')
  assert.throws(()=>admin('remove'))
  admin('pay')
  admin('remove')
  assert.equal(c.teams[7].owner,'primero')
  assert.equal(c.teams[7].paid,false)
  assert.equal(c.queue[0].owner,'segundo')
  admin('schedule')
  const start=Date.parse(c.date+':00-03:00')
  assert.equal(scheduled(c,start),false)
  admin('pay',7)
  assert.equal(scheduled(c,start),false)
  admin('ready',7)
  assert.equal(scheduled(c,start-1),false)
  assert.equal(scheduled(c,start),true)
  assert.equal(scheduled(c,start+5000),false)
  assert.equal(c.games.length,7)
})
test('El sorteo vence y no elimina equipos',()=>{
  const c=practice()
  apply(c,{action:'schedule'},'admin')
  assert(scheduled(c,Date.parse(c.date+':00-03:00')+1800000))
  assert(!c.auto)
  assert.equal(c.games.length,0)
  assert.equal(c.teams.length,8)
})
test('Permisos y anulaciones de caja',()=>{
  const c=practice()
  const record={action:'expense',amount:1000,text:'Servidores'}
  assert.throws(()=>apply(c,record,'cap1'))
  assert.throws(()=>apply(c,{...record,amount:'-100'},'admin'))
  assert.throws(()=>apply(c,{action:'payout',text:'Temprano'},'admin'))
  apply(c,record,'admin')
  apply(c,{action:'voidExpense',team:0},'admin')
  assert(c.costs[0].void)
  assert.throws(()=>apply(c,{action:'voidExpense',team:0},'admin'))
})
import {DatabaseSync} from 'node:sqlite'
import {snapshot as backup,restore} from './backup.mjs'
test('La copia permite recuperar el torneo y nunca sobrescribe una base existente',t=>{
  const dir=mkdtempSync(join(tmpdir(),'ot-copy-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'original.sqlite')
  const db=new DatabaseSync(file)
  db.exec('CREATE TABLE cups (id INTEGER PRIMARY KEY,data TEXT NOT NULL)')
  const original=practice()
  db.prepare('INSERT INTO cups(data) VALUES(?)').run(JSON.stringify(original))
  const reader=new DatabaseSync(file,{readOnly:true})
  let copy
  try{copy=backup(reader,join(dir,'copias'))}finally{reader.close();db.close()}
  assert.throws(()=>restore(copy,file))
  const dest=join(dir,'restaurada.sqlite')
  assert.equal(restore(copy,dest),1)
  const recovered=new DatabaseSync(dest)
  try{assert.deepEqual(JSON.parse(recovered.prepare('SELECT data FROM cups').get().data),original)}finally{recovered.close()}
})

test('Al reiniciar en horario, el servidor sortea una sola vez',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ot-auto-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'copas.sqlite')
  const c=practice()
  c.auto=true
  c.date=new Date(Date.now()-3*3600000).toISOString().slice(0,16)
  const db=new DatabaseSync(file)
  db.exec('CREATE TABLE cups (id INTEGER PRIMARY KEY,data TEXT NOT NULL)')
  db.prepare('INSERT INTO cups(data) VALUES(?)').run(JSON.stringify(c))
  db.close()
  for(let i=0;i<2;i++){
    const s=app(file)
    s.listen(0,'127.0.0.1')
    await once(s,'listening')
    try{
      const state=await (await fetch('http://127.0.0.1:'+s.address().port+'/api')).json()
      assert.equal(state.revision,8)
      assert.equal(state.cups[0].games.length,7)
      assert.equal(state.cups[0].version,1)
    }finally{s.close();await once(s,'close')}
  }
})

import {advance,create} from './engine.mjs'
test('Reglamento, horario, veto y elección de lado',()=>{
  const c=create({name:'Test',size:4,fee:0,prize:0,date:'2099-01-01T20:00'})
  const rules={action:'rules',seconds:30,window:15,maps:c.maps.join(','),rules:'Prueba'}
  assert.throws(()=>apply(c,{...rules,maps:'A,A,C,D,E,F,G'},'admin'))
  apply(c,rules,'admin')
  c.teams=practice().teams.slice(0,4)
  assert.throws(()=>apply(c,{action:'ready',team:0},'cap1'))
  assert.throws(()=>apply(c,rules,'admin'))
  apply(c,{action:'start'},'admin')
  const g=c.games[0],pick=(side,user)=>apply(c,{action:'side',game:0,side},user)
  assert(g.deadline)
  apply(c,{action:'pause',game:0},'admin')
  advance(c,Date.now()+60000)
  assert.equal(g.bans.length,0)
  apply(c,{action:'pause',game:0},'admin')
  for(let i=0;i<6;i++)advance(c,g.deadline)
  assert.equal(new Set([...g.bans,g.map]).size,7)
  assert.throws(()=>apply(c,{action:'score',game:0,a:13,b:1},'admin'))
  assert.throws(()=>pick('CT',c.teams[g.pair[1]].owner))
  pick('CT',c.teams[g.pair[0]].owner)
  assert.equal(g.side,'CT')
  assert(!g.deadline)
  assert.throws(()=>apply(c,{action:'ticket',game:0,text:'Test',evidence:'file:///c:'},'admin'))
  apply(c,{action:'ticket',game:0,text:'Test',evidence:'https://example.test/video'},'admin')
  assert.equal(c.tickets[0].evidence,'https://example.test/video')
})

import {readFileSync} from 'node:fs'
test('Ranking histórico, estadísticas ponderadas y empates sin contar prácticas',()=>{
  const ui=readFileSync(new URL('public/ui.js',import.meta.url),'utf8')
  const teams=Array.from({length:4},(_,i)=>({club:'team'+i,ids:Array.from({length:5},(_,k)=>i+'-'+k)}))
  const game=(a,b,w,score,kills)=>({pair:[a,b],score,winner:w,stats:kills?Array.from({length:10},()=>({kills,deaths:10,hs:5,damage:1200,mvp:1})):undefined})
  const cup={date:'2027-01-01T20:00',teams,log:[],champ:0,games:[game(0,1,0,[13,7],10),game(2,3,2,[13,9]),game(0,2,0,[13,9],20)]}
  const window={}
  runInNewContext(readFileSync('public/web/feed.js','utf8'),{window,document:{querySelector:()=>null}})
  const ctx={window,state:{cups:[cup,{...cup,practice:true},{...cup,log:[{label:'Práctica creada con pagos ficticios'}]}]}}
  runInNewContext(ui.slice(ui.indexOf('function statKeys()')),ctx)
  const data=ctx.archive()
  assert.equal(data.champions.length,1)
  assert.equal(data.club.get('team0').points,40)
  assert.deepEqual(Array.from(ctx.ordered(data.club),x=>x.place),[1,2,3,3])
  const p=data.player.get('0-0')
  assert.equal(p.points,54.52)
  assert.equal(p.rounds,42)
  assert.deepEqual(Array.from(ctx.statLine(p),x=>x[1]),['1.50','57.14','33%',2])
  assert.equal(data.player.get('3-0').coverage,0)
  assert.equal(ctx.archive().player.get('0-0').points,54.52)
})

test('Cupones limitados, reversión de pago, cortesías y finanzas por mes',()=>{
  const c=practice()
  c.date='2027-01-08T19:30'
  c.practice=false;c.log=[]
  const run=(action,p={},user='admin')=>apply(c,{action,...p},user)
  const promo={code:'CLUB20',limit:1,percent:20}
  assert.throws(()=>run('coupon',promo,'cap1'))
  run('coupon',promo)
  assert.throws(()=>run('coupon',promo))
  assert.throws(()=>run('redeem',promo,'cap1'))
  run('pay',{team:0})
  run('pay',{team:1})
  run('redeem',{code:'club20'},'cap1')
  assert.throws(()=>run('redeem',promo,'cap2'))
  run('toggleCoupon',{team:0})
  run('pay',{team:0})
  run('coupon',{code:'FREE',limit:2,percent:100})
  run('redeem',{code:'FREE'},'cap2')
  assert.throws(()=>run('pay',{team:1}))
  assert(c.teams[1].paid)
  run('expense',{amount:4000,text:'Costo'})
  const ui=readFileSync(new URL('public/ui.js',import.meta.url),'utf8')
  const ctx={state:{cups:[c,{...c,practice:true},{...c,date:'2027-02-01T00:00'}]}}
  runInNewContext(ui.slice(ui.indexOf('function report(o)'),ui.indexOf('function stamp('))+ui.slice(ui.indexOf('function due(o,t)')),ctx)
  const totals=ctx.totals('2027-01')
  assert.equal(totals.income,170000)
  assert.equal(totals.discount,30000)
  assert.equal(totals.cash,166000)
  assert.equal(totals.net,16000)
  assert(ctx.report(c).includes('20000;5000;"CLUB20"'))
  c.payout={note:'Prueba'}
  assert.equal(ctx.balance(c).cash,16000)
  assert.equal(ctx.balance(c).net,16000)
})

test('Semana argentina, desempate individual y prácticas separadas',async()=>{
  const fs=await import('node:fs')
  const window={}
  runInNewContext(fs.readFileSync(new URL('public/web/feed.js',import.meta.url),'utf8'),{window,document:{querySelector:()=>null}})
  const now=Date.parse('2026-12-28T03:00:00Z')
  const stats=(kills)=>({kills,damage:900,deaths:10,mvp:1})
  const match={closed:now,score:[13,4],winner:0,pair:[0,1],stats:[stats(1),stats(9),null,null,null,stats(17)]}
  const cup={id:1,champ:0,teams:[{name:'Alpha',players:['Ana','Zoe']},{name:'Delta',players:['Luz']}],games:[{...match,closed:now-1},match]}
  const html=window.weeklyBoard([cup,{...cup,practice:true,id:2}],5,now)
  assert.ok(html.indexOf('Luz')<html.indexOf('Zoe')&&html.indexOf('Zoe')<html.indexOf('Ana'))
  assert.match(html,/1 PJ/)
  assert.doesNotMatch(html,/Práctica/)
  match.winner=1;cup.champ=1
  assert.equal(window.weeklyBoard([cup],5,now),html)
  assert.match(window.weeklyBoard([cup],5,now+7*86400000),/Todavía/)
  delete match.stats
  assert.match(window.weeklyBoard([cup],5,now),/Todavía/)
})
import {editorial} from './editorial.mjs'
import {example} from './demo.mjs'
test('Contenido editorial separado, con recuperación y enlaces validados',()=>{
  const db=new DatabaseSync(':memory:')
  try{
    const site=editorial(db)
    const {data,rev,schema}=site.manage({action:'siteRead'})
    const index=Object.keys(schema).find(id=>schema[id].text==='Adictos al')
    assert(index)
    data.copy[index]='Liga <script>alert(1)</script>'
    data.news=[{title:'Copa demo',text:'Prueba',url:'javascript:alert(1)'}]
    assert.throws(()=>site.manage({action:'siteDraft',rev,data}))
    data.news[0].url='/torneos'
    data.hidden=['stream-panel']
    site.manage({action:'siteDraft',rev,data})
    assert(!site.render('web/inicio.html').includes('Copa demo'))
    const preview=site.render('web/inicio.html',true)
    assert(preview.includes('Copa demo')&&preview.includes('Liga &lt;script&gt;'))
    assert(preview.includes('hidden class="content-panel stream-panel"'))
    assert.throws(()=>site.manage({action:'sitePublish',rev,data}))
    site.manage({action:'sitePublish',rev:1,data})
    assert(site.render('web/inicio.html').includes('Copa demo'))
    site.manage({action:'siteRevert',rev:2})
    assert(!site.render('web/inicio.html',true).includes('Copa demo'))
    assert(site.render('web/inicio.html').includes('Copa demo'))
  }finally{db.close()}
})
test('La exhibición contiene siete resultados y diez estadísticas por partida',()=>{
  const cup=example()
  assert(cup.practice&&cup.games.length===7&&cup.games.every(g=>g.stats.length===10&&g.score))
  assert.equal(new Set(cup.teams.flatMap(t=>t.players)).size,40)
})
test('Sponsors: alta, borrador, publicación, ocultar y recuperar espacios',()=>{
  const db=new DatabaseSync(':memory:')
  try{
    const site=editorial(db)
    const {data}=site.manage({action:'siteRead'})
    data.partners.push({title:'',text:'',url:'',visible:true})
    site.manage({action:'siteDraft',rev:0,data})
    assert.throws(()=>site.manage({action:'sitePublish',rev:1,data}))
    Object.assign(data.partners[0],{title:'Marca & Club',url:'sponsor.example.org/torneo'})
    site.manage({action:'siteDraft',rev:1,data})
    assert.match(site.render('web/inicio.html',true),/https:\/\/sponsor.example.org\/torneo/)
    assert.doesNotMatch(site.render('web/inicio.html'),/Marca &amp; Club/)
    site.manage({action:'sitePublish',rev:2,data})
    assert.match(site.render('web/inicio.html'),/Marca &amp; Club/)
    assert.doesNotMatch(site.render('web/inicio.html'),/class="ally-slot"/)
    data.partners[0].visible=false
    site.manage({action:'sitePublish',rev:3,data})
    assert.match(site.render('web/inicio.html'),/hidden class="ally-strip"/)
    data.partners=[]
    site.manage({action:'sitePublish',rev:4,data})
    assert.match(site.render('web/inicio.html'),/class="ally-slot"/)
  }finally{db.close()}
})

test('Sala 5v5 · asistencia, permisos y pausa',()=>{
  const c=practice()
  c.practice=false
  c.teams.forEach(t=>t.ids=[t.owner,...t.players.slice(1)])
  apply(c,{action:'start'},'admin')
  const g=c.games[0],ids=g.pair.flatMap(i=>c.teams[i].ids)
  const act=(action,user='admin',more={})=>apply(c,{action,game:0,...more},user)
  assert(!g.deadline)
  assert.throws(()=>act('present','outsider'))
  assert.throws(()=>act('present'))
  for(const id of ids.slice(0,9))act('present',id)
  act('present',ids[0])
  assert(!g.deadline)
  assert.throws(()=>act('ban',ids[0],{map:c.maps[0]}))
  act('present',ids[9])
  assert(g.deadline)
  assert.throws(()=>act('ban',ids[1],{map:c.maps[0]}))
  assert.throws(()=>act('address',ids[1],{address:'localhost:27015'}))
  assert.throws(()=>act('address','admin',{address:'localhost:27015;quit'}))
  act('address','admin',{address:'localhost:27015'})
  act('requestPause',ids[3])
  assert.equal(g.pauseRequest,g.pair[0])
  act('pause')
  assert(!g.deadline&&g.pauseRequest==null)
  act('pause')
  act('ban',ids[0],{map:c.maps[0]})
  assert.equal(g.bans.length,1)
})

test('Práctica · los totales avanzados coinciden con las rondas',()=>{
  for(const g of example().games){
    const rounds=g.score[0]+g.score[1]
    const sum=k=>g.stats.reduce((n,r)=>n+r[k],0)
    assert.equal(sum('opening'),rounds)
    assert.equal(sum('mvp'),rounds)
    assert.equal(sum('kills'),sum('deaths'))
    assert.equal(sum('damage'),100*sum('kills'))
    assert(g.stats.every(r=>r.kast<=rounds&&r.kast>=rounds-r.deaths&&r.multi*2<=r.kills))
  }
})

test('Accesos, reservas, check-ins y vetos simultáneos sin repetir acciones',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ot-parallel-')),file=join(dir,'qa.sqlite')
  const s=app(file),db=new DatabaseSync(file)
  t.after(async()=>{
    db.close()
    if(s.listening){s.close();await once(s,'close')}
    rmSync(dir,{recursive:true,force:true})
  })
  s.listen(0,'127.0.0.1')
  await once(s,'listening')
  const origin='http://127.0.0.1:'+s.address().port
  const post=(cookie,data)=>fetch(origin+'/api',{method:'POST',headers:{origin,cookie,'Content-Type':'application/json'},body:JSON.stringify(data)})
  const read=()=>JSON.parse(db.prepare('SELECT data FROM cups WHERE id=1').get().data)
  const save=c=>db.prepare('UPDATE cups SET data=? WHERE id=1').run(JSON.stringify(c))
  save(create({name:'QA',size:4,date:'2030-01-01T14:00',prize:0,fee:0}))
  const auth=credentials(db)
  const users=['admin','uno','dos','tres','cuatro','cinco']
  const cookies=await Promise.all(users.map(async user=>{
    const input={email:user+'@example.test',password:'Clave local de pruebas 123'}
    await auth(input,null,user)
    const r=await post('',{...input,action:'login'})
    assert.equal(r.status,200)
    return r.headers.get('set-cookie').split(';')[0]
  }))
  const send=async(user,action,version,fields={})=>{
    const r=await post(cookies[users.indexOf(user)],{id:1,version,action,...fields})
    await r.text()
    return r.status
  }
  const entry=user=>({name:user,...Object.fromEntries(Array.from({length:5},(_,i)=>['player'+i,user+i]))})
  assert.equal(await send('admin','edit',0,{...read(),name:'QA ajustada'}),200)
  assert.equal(await send('uno','join',0,entry('uno')),400)
  const joined=await Promise.all(users.slice(1).map(u=>send(u,'join',1,entry(u))))
  assert.deepEqual(joined.sort(),[200,200,200,200,400])
  const c=read()
  const ready=(team)=>send(c.teams[team].owner,'ready',c.version,{team,teamName:c.teams[team].name,wasReady:false})
  assert.deepEqual(await Promise.all([0,1,2,3].map(ready)),[200,200,200,200])
  assert.equal(await ready(0),400)
  assert.equal(await send('admin','start',read().version),200)
  const draw=read()
  const ban=game=>send(draw.teams[draw.games[game].pair[0]].owner,'ban',draw.version,{game,turn:0,map:draw.maps[0]})
  assert.deepEqual(await Promise.all([ban(0),ban(1)]),[200,200])
  assert.equal(await ban(0),400)
  const game=draw.games.findIndex(g=>g.pair.includes(0))
  assert.equal(await send(draw.teams[0].owner,'requestPause',draw.version,{game}),200)
  assert.equal(await send(draw.teams[0].owner,'requestPause',draw.version,{game}),400)
  assert.equal(read().games[game].pauseRequest,0)
})

test('Inscripción · plantel, reserva, espera, cupón y check-in',()=>{
  const ui=readFileSync(new URL('public/ui.js',import.meta.url),'utf8')
  const data={people:[{id:'cap'}],clubs:[{captain:'cap',members:['cap','a','b','c'],bench:[],name:'Sur'}]}
  const target={id:1,teams:[],queue:[],size:4,fee:25000,waitCount:0}
  const context={data,target,document:{querySelector:()=>({}),addEventListener(){}},window:{addEventListener(){}},setInterval(){}}
  runInNewContext(ui.replace('\nrefresh()','').replace(/^setInterval.*$/m,'')+"\nstate=data;c=target;user='cap'",context)
  const render=()=>runInNewContext('entryGuide()',context)
  assert.match(render(),/4 de 5 titulares/)
  assert.doesNotMatch(render(),/data-do="join"/)
  data.clubs[0].members.push('d')
  assert.match(render(),/data-do="join"/)
  target.teams=Array.from({length:4},()=>({name:'Otro'}))
  assert.match(render(),/data-do="wait"/)
  target.queue=[{mine:true,position:2}]
  assert.match(render(),/Puesto 2/)
  target.queue=[]
  target.teams[0]={mine:true,name:'Sur',paid:false}
  assert.match(render(),/data-do="redeem"/)
  target.teams[0].paid=true
  assert.match(render(),/data-do="ready"/)
  target.teams[0].ready=true
  assert.match(render(),/Asistencia confirmada/)
})
