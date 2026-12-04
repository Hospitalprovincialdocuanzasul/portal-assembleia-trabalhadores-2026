(function(){
  const cfg=window.PORTAL_CONFIG||{};
  const configured=cfg.supabaseUrl&&cfg.supabaseAnonKey&&!cfg.supabaseUrl.startsWith('COLOCAR_')&&!cfg.supabaseAnonKey.startsWith('COLOCAR_');
  const db=(configured&&window.supabase)?window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey):null;
  const feed=document.getElementById('feed'),feedStatus=document.getElementById('feedStatus');
  let postsTable='networking_posts', postsSchema='modern', selectedPhoto=null;
  const escDate=v=>{try{return new Date(v).toLocaleString('pt-PT',{dateStyle:'medium',timeStyle:'short'})}catch(_){return ''}};
  window.go=function(id,btn){document.querySelectorAll('.panel').forEach(p=>p.classList.remove('show'));if(id!=='inicio'){const p=document.getElementById(id);if(p)p.classList.add('show');document.querySelector('.wrap').scrollIntoView({behavior:'smooth'});}else document.querySelector('.hero').scrollIntoView({behavior:'smooth'});document.querySelectorAll('nav button').forEach(b=>b.classList.remove('active'));if(btn)btn.classList.add('active');document.querySelector('nav').classList.remove('open');};
  window.openNetworking=function(){const m=document.getElementById('networkingModal');m.classList.add('open');m.setAttribute('aria-hidden','false');document.body.classList.add('modal-open');loadPosts();};
  window.closeNetworking=function(){const m=document.getElementById('networkingModal');m.classList.remove('open');m.setAttribute('aria-hidden','true');document.body.classList.remove('modal-open');};
  document.getElementById('networkingModal').addEventListener('click',e=>{if(e.target.id==='networkingModal')closeNetworking();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeNetworking();});
  function safeEl(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
  async function findPostsTable(){
    // Select a table only when its complete column layout matches the portal.
    const candidates=[
      {table:'networking_posts',schema:'modern',columns:'id,author_name,title,content,photo_url,created_at'},
      {table:'network_posts',schema:'legacy',columns:'id,name,unit,message,created_at'}
    ];
    for(const c of candidates){
      const {error}=await db.from(c.table).select(c.columns).limit(1);
      if(!error){postsTable=c.table;postsSchema=c.schema;return true;}
    }
    return false;
  }
  function buildPost(p){
    const author=p.name||p.author_name||'Participante';
    const unit=p.unit||p.title||'';
    const message=p.message||p.content||'';
    const d=safeEl('article','post'),h=safeEl('div','post-head',author+(unit?' · '+unit:'')),dt=safeEl('span','post-date',' · '+escDate(p.created_at));h.append(dt);d.append(h);
    d.append(safeEl('p','post-body',message));
    if(p.photo_url){const img=safeEl('img','post-photo');img.src=p.photo_url;img.alt='Fotografia partilhada por '+author;img.loading='lazy';d.append(img);
      const actions=safeEl('div','post-actions'),view=safeEl('a','', 'Ver fotografia');view.href=p.photo_url;view.target='_blank';view.rel='noopener';
      const down=safeEl('button','','Descarregar fotografia');down.type='button';down.addEventListener('click',()=>downloadPhoto(p.photo_url));actions.append(view,down);d.append(actions);}
    const comments=safeEl('div','comments'),title=safeEl('b','','Comentários'),list=safeEl('div','comments-list');comments.append(title,list);
    const form=safeEl('form','comment-form'),name=safeEl('input');name.placeholder='O seu nome';name.maxLength=80;name.required=true;name.setAttribute('aria-label','Nome para comentário');
    const input=safeEl('input');input.placeholder='Escreva um comentário…';input.maxLength=500;input.required=true;input.setAttribute('aria-label','Comentário');
    const send=safeEl('button','','Comentar');send.type='submit';form.append(name,input,send);form.addEventListener('submit',async e=>{e.preventDefault();if(!db){alert('O mural ainda não está ligado ao Supabase.');return;}send.disabled=true;const {error}=await db.from('networking_comments').insert({post_id:String(p.id),name:name.value.trim(),comment:input.value.trim()});send.disabled=false;if(error){console.error(error);alert('Não foi possível guardar o comentário. Confirme a configuração SQL.');return;}input.value='';await loadComments(p.id,list);});
    comments.append(form);d.append(comments);loadComments(p.id,list);return d;
  }
  async function loadComments(postId,list){if(!db)return;const {data,error}=await db.from('networking_comments').select('name,comment,created_at').eq('post_id',String(postId)).order('created_at',{ascending:true}).limit(50);if(error){list.replaceChildren(safeEl('p','status','Comentários ainda não disponíveis.'));return;}list.replaceChildren();(data||[]).forEach(c=>{const item=safeEl('div','comment');item.append(safeEl('strong','',c.name+': '),document.createTextNode(c.comment));list.append(item);});if(!data||!data.length)list.append(safeEl('p','empty','Ainda sem comentários.')); }
  async function downloadPhoto(url){try{const r=await fetch(url);if(!r.ok)throw new Error('download');const blob=await r.blob(),a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download='fotografia-assembleia-2026';document.body.append(a);a.click();a.remove();URL.revokeObjectURL(u);}catch(e){window.open(url,'_blank','noopener');}}
  async function loadPosts(){if(!db){feedStatus.textContent='Configure o Supabase para activar o mural partilhado.';return;}feedStatus.textContent='A carregar publicações…';const ok=await findPostsTable();if(!ok){feedStatus.textContent='Tabela de publicações não encontrada. Verifique o SQL de Networking.';return;}const columns=postsSchema==='modern'?'id,author_name,title,content,photo_url,created_at':'id,name,unit,message,created_at';
    const {data,error}=await db.from(postsTable).select(columns).order('created_at',{ascending:false}).limit(100);if(error){feedStatus.textContent='Não foi possível carregar o mural. Verifique as políticas da base de dados.';console.error(error);return;}feed.replaceChildren();if(!data.length)feed.append(safeEl('p','empty','Ainda não há publicações. Seja o primeiro a participar.'));else data.forEach(p=>feed.append(buildPost(p)));feedStatus.textContent=data.length+' publicação(ões) recentes.';}
  const photoInput=document.getElementById('postPhoto'),preview=document.getElementById('photoPreview'),previewImage=document.getElementById('previewImage');
  photoInput.addEventListener('change',()=>{const f=photoInput.files[0];if(!f){selectedPhoto=null;preview.hidden=true;return;}if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5*1024*1024){alert('Escolha JPG, PNG ou WebP até 5 MB.');photoInput.value='';selectedPhoto=null;preview.hidden=true;return;}selectedPhoto=f;previewImage.onerror=()=>{previewImage.removeAttribute('src');};previewImage.src=URL.createObjectURL(f);preview.hidden=false;});
  document.getElementById('removePhoto').addEventListener('click',()=>{photoInput.value='';selectedPhoto=null;preview.hidden=true;previewImage.removeAttribute('src');});
  document.getElementById('postForm').addEventListener('submit',async e=>{e.preventDefault();const btn=document.getElementById('postSubmit');const item={name:document.getElementById('nome').value.trim(),unit:document.getElementById('unidade').value.trim()||null,message:document.getElementById('post').value.trim(),photo_url:null};if(!item.name||!item.message)return;if(!db){feedStatus.textContent='O mural ainda não está ligado ao Supabase. Configure a base de dados e o armazenamento.';return;}btn.disabled=true;btn.textContent='A publicar…';try{if(selectedPhoto){const ext=selectedPhoto.type==='image/png'?'png':selectedPhoto.type==='image/webp'?'webp':'jpg',filePath=Date.now()+'-'+Math.random().toString(36).slice(2)+'.'+ext;const {error:upErr}=await db.storage.from('networking-photos').upload(filePath,selectedPhoto,{contentType:selectedPhoto.type,upsert:false});if(upErr)throw upErr;item.photo_url=db.storage.from('networking-photos').getPublicUrl(filePath).data.publicUrl;}
    const row=postsSchema==='modern'
      ?{author_name:item.name,title:item.unit||'Participante',content:item.message,photo_url:item.photo_url}
      :item;
    const {error}=await db.from(postsTable).insert(row);if(error)throw error;e.target.reset();selectedPhoto=null;preview.hidden=true;previewImage.removeAttribute('src');await loadPosts();feedStatus.textContent='Publicação partilhada com sucesso.';
  }catch(error){console.error(error);feedStatus.textContent='Falha ao publicar. Execute o SQL de Networking e confirme o Storage.';}finally{btn.disabled=false;btn.textContent='Publicar';}});
  function setExternalLink(id,url){const el=document.getElementById(id);if(!el)return;if(url){el.href=url;el.setAttribute('aria-label',el.textContent.trim()+' — abre numa nova página');}else{el.href='#';el.addEventListener('click',e=>{e.preventDefault();alert('Este link ainda não foi configurado. Abra config.js e coloque o endereço correspondente.');});}}
  setExternalLink('navDrive',cfg.googleDriveAlbumUrl);setExternalLink('cardDrive',cfg.googleDriveAlbumUrl);setExternalLink('navForm',cfg.googleFormUrl);setExternalLink('cardForm',cfg.googleFormUrl);
  let installPrompt=null;const installBtn=document.getElementById('installBtn');window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;installBtn.style.display='inline-block';});installBtn.addEventListener('click',async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;installBtn.style.display='none';});window.addEventListener('appinstalled',()=>{installBtn.style.display='none';});
  if('serviceWorker' in navigator&&location.protocol!=='file:'){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(err=>console.warn('PWA indisponível:',err)));}
})();
