window.siteImage=async file=>{
  if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8388608)throw Error('Usá un PNG, JPG o WebP de hasta 8 MB.')
  const bitmap=await createImageBitmap(file)
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  const scale=Math.min(1,1800/bitmap.width,1200/bitmap.height)
  canvas.width=Math.max(1,Math.round(bitmap.width*scale))
  canvas.height=Math.max(1,Math.round(bitmap.height*scale))
  ctx.fillStyle='#101115';ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close()
  for(const quality of [.91,.78,.6,.45]){
    const data=canvas.toDataURL('image/jpeg',quality).split(',')[1]
    if(data.length<1500000)return data
  }
  throw Error('Imagen demasiado grande. Elegí una más pequeña.')
}
window.openEditor=async()=>{
  const root=document.querySelector('#cms')
  if(!root)return
  let tab='home',dirty=false,model,working=false
  const groups={home:'Portada',brand:'Identidad',partners:'Sponsors',news:'Novedades',covers:'Torneos',links:'Enlaces',common:'Menú y pie',captions:'Fichas y rankings',moderation:'Fotos y logos',inicio:'Textos de inicio',torneos:'Página de torneos',ganadores:'Ganadores',jugadores:'Jugadores',equipos:'Equipos',legales:'Legales',sponsor:'Media kit',settings:'Mantenimiento'}
  const blocks={'match-strip':'Partidas abiertas','stream-panel':'Transmisión','archive-panel':'Archivo de torneos','champion-panel':'Campeones','hero-section':'Banner principal','ally-strip':'Sponsors','tournament-strip':'Torneos y ranking','dashboard-grid':'Información y comunidad','about-panel':'Quiénes somos','social-panel':'Instagram','contact-mini':'Contacto',recent:'Últimas partidas',teams:'Mejores equipos',news:'Novedades'}
  const button=(id,label,cls='')=>'<button type="button" class="'+cls+'" data-cms="'+id+'">'+esc(label)+'</button>'
  const row=(label,path,value,long=false)=>'<label>'+esc(label)+(long?'<textarea rows="4" data-field="'+path+'">'+esc(value)+'</textarea>':'<input data-field="'+path+'" value="'+esc(value)+'">')+'</label>'
  const toggle=(label,path,v)=>'<label class="cms-check"><input type="checkbox" data-field="'+path+'" '+(v?'checked':'')+'>'+esc(label)+'</label>'
  const image=(label,path,id)=>'<div class="cms-pic">'+(id?'<img alt="" src="/media/'+id+'">':'')+'<label>'+esc(label)+'<input type="file" data-upload="'+path+'" accept="image/png,image/jpeg,image/webp"></label>'+(id?button('clear:'+path,'Quitar'):'')+'</div>'
  function assign(path,value){
    const keys=path.split('.'),last=keys.pop()
    const obj=keys.reduce((o,k)=>o[k],model.data)
    obj[last]=value
    dirty=true
  }
  function content(){
    const d=model.data,text=(k,l)=>row(l,k,d[k])
    if(tab==='home')return '<label>Torneo destacado<select data-field="featured"><option value="">Sin destacar</option>'+state.cups.map(c=>'<option value="'+c.id+'" '+(String(c.id)===d.featured?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></label>'+image('Banner principal · horizontal','cover',d.cover)+'<h3>Secciones visibles</h3><div class="cms-toggles">'+Object.entries(blocks).map(([k,v])=>toggle(v,'show.'+k,!d.hidden.includes(k))).join('')+'</div>'+text('latest','Título de resultados')+text('topTeams','Título de equipos')+'<h3>Mensaje y botones</h3>'+copy('inicio',true)
    if(tab==='brand')return text('brand','Nombre del sitio')+image('Isotipo','logo',d.logo)+image('Marca horizontal','word',d.word)+image('Ícono del navegador','favicon',d.favicon)
    if(tab==='moderation'){
      const visuals=[...state.people.map(p=>({...p,name:p.nick})),...state.clubs]
      const cards=visuals.flatMap(t=>['picture','banner'].filter(k=>t[k]).map(k=>{
        const src=k==='picture'?'/picture/'+t.id+'?v='+t.picture:'/media/'+t.banner
        return '<div class="cms-pic"><img src="'+src+'" alt=""><b>'+esc(t.name)+'</b>'+button('moderate:'+t.id+','+k+','+t[k],'Retirar','danger')+'</div>'
      }))
      return '<p>Moderación de imágenes públicas. Las retiradas se aplican de inmediato y quedan registradas.</p>'+(cards.join('')||'<p>Aún no se cargaron fotos, logos o portadas de equipo.</p>')
    }
    if(tab==='settings')return toggle('Mostrar aviso de mantenimiento en las páginas públicas','maintenance',d.maintenance)+row('Mensaje','notice',d.notice,true)+'<p>El acceso al panel y la API siguen funcionando.</p>'
    if(tab==='covers')return state.cups.map(o=>image('#'+o.id+' · '+o.name,'covers.'+o.id,d.covers[o.id])).join('')||'<p>Creá una copa en Resumen para asignarle una portada.</p>'
    if(tab==='partners'||tab==='news'){
      const news=tab==='news'
      return (news?text('newsTitle','Título de la sección'):toggle('Reemplazar los espacios de ejemplo con mis sponsors','customPartners',d.customPartners))+
        d[tab].map((item,i)=>{
          const prefix=tab+'.'+i+'.'
          return '<article><div class="actions"><b>#'+(i+1)+'</b>'+button('up:'+i,'↑ Subir')+button('down:'+i,'↓ Bajar')+button('delete:'+i,'Eliminar','danger')+'</div>'+
            toggle('Visible',prefix+'visible',item.visible)+row(news?'Título':'Marca',prefix+'title',item.title)+row(news?'Noticia':'Descripción opcional',prefix+'text',item.text,news)+row('Enlace opcional',prefix+'url',item.url)+image(news?'Imagen':'Logo',prefix+'image',item.image)+'</article>'
        }).join('')+button('add',news?'Agregar novedad':'Agregar sponsor','primary')
    }
    return copy(tab)
  }
  function copy(group,short=false){
    const entries=Object.entries(model.schema).filter(([,x])=>x.page===group)
    return (short?entries.slice(1,8):entries).map(([id,x])=>row(x.text.slice(0,68),x.type+'.'+id,model.data[x.type][id]??x.text,x.text.length>80)).join('')||'<p>Los resultados y perfiles se generan a partir de los datos de competición.</p>'
  }
  function status(message){
    root.querySelector('[role=status]').textContent=message||(dirty?'Cambios sin guardar':model.draft?'Borrador guardado':'Versión publicada')
  }
  function draw(message){
    root.innerHTML='<div class="cms-head"><div><h2>Contenido web</h2><small role="status"></small></div><div class="actions">'+button('save','Guardar borrador')+button('preview','Vista previa ↗')+button('publish','Publicar','primary')+'</div></div>'+
      '<p><a class="btn" href="/inicio?demo=1" target="_blank" rel="noopener">Ver ejemplo con datos ficticios ↗</a></p><div class="cms-grid"><div class="cms-tabs">'+Object.entries(groups).map(([k,v])=>button('tab:'+k,v,k===tab?'selected':'')).join('')+'</div>'+
      '<div class="cms-edit"><h2>'+groups[tab]+'</h2>'+content()+'<p>Imágenes JPG, PNG o WebP de hasta 8 MB. Usá enlaces https:// o rutas del sitio.</p><div class="actions">'+button('discard','Descartar borrador')+(model.previous?button('restore','Recuperar versión anterior'):'')+'</div></div></div>'
    status(message)
  }
  root.oninput=e=>{
    const path=e.target.dataset.field
    if(!path)return
    if(path.startsWith('show.')){
      const k=path.slice(5)
      model.data.hidden=model.data.hidden.filter(v=>v!==k)
      if(!e.target.checked)model.data.hidden.push(k)
      dirty=true
    }else assign(path,e.target.type==='checkbox'?e.target.checked:e.target.value)
    status()
  }
  async function run(fn){
    if(working)return
    working=true
    root.inert=true
    try{await fn()}catch(error){status(error.message);toast(error.message)}
    finally{working=false;root.inert=false}
  }
  root.onchange=e=>{
    if(e.target.matches('select[data-field]'))root.oninput(e)
    const path=e.target.dataset.upload
    if(!path||!e.target.files.length)return
    run(async()=>{
      status('Procesando imagen…')
      const image=await window.siteImage(e.target.files[0])
      const {id}=await api({action:'siteUpload',image})
      assign(path,id);draw()
    })
  }
  root.onclick=e=>{
    const cmd=e.target.closest('[data-cms]')?.dataset.cms
    if(!cmd)return
    const [action,arg]=cmd.split(':'),d=model.data
    if(action==='tab'){tab=arg;draw();root.scrollIntoView({block:'start'});return}
    if(action==='moderate'){
      if(!confirm('¿Retirar esta imagen de la web ahora?'))return
      const [id,field,version]=arg.split(',')
      return run(async()=>{
        await api({action:'moderateImage',id,field,version})
        const x=[...state.people,...state.clubs].find(t=>t.id===id)
        delete x[field]
        draw('Imagen retirada')
      })
    }
    if(action==='clear'){assign(arg,'');draw();return}
    if(action==='add'){
      d[tab].push({title:'',text:'',url:'',visible:true})
      if(tab==='partners')d.customPartners=true
      dirty=true;draw();root.querySelector('article:last-of-type input:not([type=checkbox])')?.focus();return
    }
    if(['delete','up','down'].includes(action)){
      const i=Number(arg),j=i+(action==='up'?-1:1)
      if(action==='delete'){if(!confirm('¿Quitar este elemento del borrador?'))return;d[tab].splice(i,1)}
      else if(d[tab][j])[d[tab][i],d[tab][j]]=[d[tab][j],d[tab][i]]
      dirty=true;draw();return
    }
    if(action==='publish'&&!confirm('¿Publicar estos cambios en la web local?'))return
    if(['discard','restore'].includes(action)&&!confirm('¿Reemplazar el borrador actual?'))return
    const preview=action==='preview'?window.open('about:blank','_blank'):null
    run(async()=>{
      try{
        const code={discard:'siteDiscard',restore:'siteRevert',publish:'sitePublish'}[action]||'siteDraft'
        await api({action:code,rev:model.rev,data:d})
        dirty=false
        model=await api({action:'siteRead'})
        draw(action==='publish'?'Cambios publicados':undefined)
        if(preview){
          const path=tab==='sponsor'?'/sponsorea/':model.pages[tab]?'/'+tab:'/inicio'
          preview.opener=null;preview.location.href=path+'?preview=1'
        }
      }catch(error){preview?.close();throw error}
    })
  }
  try{model=await api({action:'siteRead'});draw()}catch(error){root.textContent=error.message}
}
