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
  const codes={}
  let s,url
  async function open(){
    s=app(join(dir,'test.sqlite'),line=>{
      const [,name,code]=line.split(' · ');codes[name]=code
    })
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
    await request('',{action:'code',user})
    const data={action:'login',user,code:codes[user]}
    const r=await request('',data)
    assert.equal(r.status,200)
    assert.equal((await request('',data)).status,400)
    return r.headers.get('set-cookie').split(';')[0]
  }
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
  await post(admin,'resolve',{ticket:0,text:'Listo'})
  const ui=await (await fetch(url+'/ui.js')).text()
  async function render(cookie,hash){
    const nodes={},document={querySelector:k=>nodes[k]??={},addEventListener(){}}
    const context={document,window:{addEventListener(){}},setInterval(){},location:{hash},data:await snapshot(cookie)}
    runInNewContext(ui.replace('\nrefresh()','').replace(/^setInterval.*$/m,'')+'\nstate=data;render()',context)
    if(hash==='#admin'){
      const csv=runInNewContext("report({...c,name:'=1+1'})",context)
      assert(csv.includes('200000;150000;50000'))
      assert(csv.includes("'=1+1"))
    }
    assert(!nodes['#app'].innerHTML.includes('<img onerror'))
    assert(nodes['#app'].innerHTML.length>80)
  }
  for(const hash of ['','#avisos','#admin','#torneos','#copa/1','#cuadro/1','#jugadores/1','#jugadores/1/0/0','#sala/1/0'])await render(admin,hash)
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
})

