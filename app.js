(function(){
  const cfg=window.PORTAL_CONFIG||{};
  const configured=cfg.supabaseUrl&&cfg.supabaseAnonKey&&!cfg.supabaseUrl.startsWith('COLOCAR_')&&!cfg.supabaseAnonKey.startsWith('COLOCAR_');
  const db=(configured&&window.supabase)?window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey):null;
  const feed=document.getElementById('feed'),feedStatus=document.getElementById('feedStatus');
  let postsTable='networking_posts',postsSchema='modern',selectedPhoto=null;
  const escDate=v=>{try{return new Date(v).toLocaleString('pt-PT',{dateStyle:'medium',timeStyle:'short'});}catch(_){return '';}};
  window.go=function(id,btn){document.querySelectorAll('.panel').forEach(p=>p.classList.remove('show'));if(id!=='inicio'){const p=document.getElementById(id);if(p)p.classList.add('show');document.querySelector('.wrap').scrollIntoView({behavior:'smooth'});}else document.querySelector('.hero').scrollIntoView({behavior:'smooth'});document.querySelectorAll('nav button').forEach(b=>b.classList.remove('active'));if(btn)btn.classList.add('active');document.querySelector('nav').classList.remove('open');};
  window.openNetworking=function(){const m=document.getElementById('networkingModal');m.classList.add('open');m.setAttribute('aria-hidden','false');document.body.classList.add('modal-open');loadPosts();};
  window.closeNetworking=function(){const m=document.getElementById('networkingModal');m.classList.remove('open');m.setAttribute('aria-hidden','true');document.body.classList.remove('modal-open');};
  document.getElementById('networkingModal').addEventListener('click',e=>{if(e.target.id==='networkingModal')closeNetworking();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeNetworking();});
  function safeEl(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
  async function findPostsTable(){
    const candidates=[
      {table:'networking_posts',schema:'modern',columns:'id,author_name,title,content,photo_url,created_at'},
      {table:'network_posts',schema:'legacy',columns:'id,name,unit,message,created_at'}
    ];
    for(const c of candidates){const {error}=await db.from(c.table).select(c.columns).limit(1);if(!error){postsTable=c.table;postsSchema=c.schema;return true;}}
    return false;
  }
  function buildPost(p){
    const author=p.name||p.author_name||'Participante',unit=p.unit||p.title||'',message=p.message||p.content||'';
    const d=safeEl('article','post'),h=safeEl('div','post-head',author+(unit?' · '+unit:'')),dt=safeEl('span','post-date',' · '+escDate(p.created_at));h.append(dt);d.append(h);d.append(safeEl('p','post-body',message));
    if(p.photo_url){const img=safeEl('img','post-photo');img.src=p.photo_url;img.alt='Fotografia partilhada por '+author;img.loading='lazy';d.append(img);const actions=safeEl('div','post-actions'),view=safeEl('a','','Ver fotografia');view.href=p.photo_url;view.target='_blank';view.rel='noopener';const down=safeEl('button','','Descarregar fotografia');down.type='button';down.addEventListener('click',()=>downloadPhoto(p.photo_url));actions.append(view,down);d.append(actions);}
    const comments=safeEl('div','comments'),title=safeEl('b','','Comentários'),list=safeEl('div','comments-list');comments.append(title,list);
    const form=safeEl('form','comment-form'),name=safeEl('input');name.placeholder='O seu nome';name.maxLength=80;name.required=true;name.setAttribute('aria-label','Nome para comentário');
    const input=safeEl('input');input.placeholder='Escreva um comentário…';input.maxLength=500;input.required=true;input.setAttribute('aria-label','Comentário');const send=safeEl('button','','Comentar');send.type='submit';form.append(name,input,send);
    form.addEventListener('submit',async e=>{e.preventDefault();if(!db){alert('O mural ainda não está ligado ao Supabase.');return;}send.disabled=true;const {error}=await db.from('networking_comments').insert({post_id:String(p.id),name:name.value.trim(),comment:input.value.trim()});send.disabled=false;if(error){console.error('Erro no comentário:',error);alert('Não foi possível guardar o comentário: '+error.message);return;}input.value='';await loadComments(p.id,list);});
    comments.append(form);d.append(comments);loadComments(p.id,list);return d;
  }
  async function loadComments(postId,list){if(!db)return;const {data,error}=await db.from('networking_comments').select('name,comment,created_at').eq('post_id',String(postId)).order('created_at',{ascending:true}).limit(50);if(error){list.replaceChildren(safeEl('p','status','Comentários ainda não disponíveis.'));return;}list.replaceChildren();(data||[]).forEach(c=>{const item=safeEl('div','comment');item.append(safeEl('strong','',c.name+': '),document.createTextNode(c.comment));list.append(item);});if(!data||!data.length)list.append(safeEl('p','empty','Ainda sem comentários.'));}
  async function downloadPhoto(url){try{const r=await fetch(url);if(!r.ok)throw new Error('download');const blob=await r.blob(),a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download='fotografia-assembleia-2026';document.body.append(a);a.click();a.remove();URL.revokeObjectURL(u);}catch(e){window.open(url,'_blank','noopener');}}
  async function loadPosts(){if(!db){feedStatus.textContent='Configure o Supabase para activar o mural partilhado.';return;}feedStatus.textContent='A carregar publicações…';const ok=await findPostsTable();if(!ok){feedStatus.textContent='Tabela não encontrada ou colunas incompatíveis. Verifique network_posts / networking_posts e as permissões SELECT.';return;}const columns=postsSchema==='modern'?'id,author_name,title,content,photo_url,created_at':'id,name,unit,message,created_at';const {data,error}=await db.from(postsTable).select(columns).order('created_at',{ascending:false}).limit(100);if(error){feedStatus.textContent='Erro ao carregar: '+error.message;console.error('Erro ao carregar publicações:',error);return;}feed.replaceChildren();if(!data.length)feed.append(safeEl('p','empty','Ainda não há publicações. Seja o primeiro a participar.'));else data.forEach(p=>feed.append(buildPost(p)));feedStatus.textContent=data.length+' publicação(ões) recentes.';}
  const photoInput=document.getElementById('postPhoto'),preview=document.getElementById('photoPreview'),previewImage=document.getElementById('previewImage');
  photoInput.addEventListener('change',()=>{const f=photoInput.files[0];if(!f){selectedPhoto=null;preview.hidden=true;return;}if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5*1024*1024){alert('Escolha JPG, PNG ou WebP até 5 MB.');photoInput.value='';selectedPhoto=null;preview.hidden=true;return;}selectedPhoto=f;previewImage.onerror=()=>{previewImage.removeAttribute('src');};previewImage.src=URL.createObjectURL(f);preview.hidden=false;});
  document.getElementById('removePhoto').addEventListener('click',()=>{photoInput.value='';selectedPhoto=null;preview.hidden=true;previewImage.removeAttribute('src');});
  document.getElementById('postForm').addEventListener('submit',async e=>{
    e.preventDefault();const btn=document.getElementById('postSubmit');const item={name:document.getElementById('nome').value.trim(),unit:document.getElementById('unidade').value.trim()||null,message:document.getElementById('post').value.trim(),photo_url:null};
    if(!item.name||!item.message)return;if(!db){feedStatus.textContent='O mural ainda não está ligado ao Supabase. Configure a base de dados e o armazenamento.';return;}
    btn.disabled=true;btn.textContent='A publicar…';
    try{
      if(selectedPhoto){const ext=selectedPhoto.type==='image/png'?'png':selectedPhoto.type==='image/webp'?'webp':'jpg',filePath=Date.now()+'-'+Math.random().toString(36).slice(2)+'.'+ext;const {error:upErr}=await db.storage.from('networking-photos').upload(filePath,selectedPhoto,{contentType:selectedPhoto.type,upsert:false});if(upErr)throw upErr;item.photo_url=db.storage.from('networking-photos').getPublicUrl(filePath).data.publicUrl;}
      const row=postsSchema==='modern'?{author_name:item.name,title:item.unit||'Participante',content:item.message,photo_url:item.photo_url}:{name:item.name,unit:item.unit,message:item.message};
      const {error}=await db.from(postsTable).insert(row);if(error)throw error;e.target.reset();selectedPhoto=null;preview.hidden=true;previewImage.removeAttribute('src');await loadPosts();feedStatus.textContent='Publicação partilhada com sucesso.';
    }catch(error){console.error('Erro ao publicar:',error);feedStatus.textContent='Erro ao publicar: '+(error.message||JSON.stringify(error));}
    finally{btn.disabled=false;btn.textContent='Publicar';}
  });
  function setExternalLink(id,url){const el=document.getElementById(id);if(!el)return;if(url){el.href=url;el.setAttribute('aria-label',el.textContent.trim()+' — abre numa nova página');}else{el.href='#';el.addEventListener('click',e=>{e.preventDefault();alert('Este link ainda não foi configurado. Abra config.js e coloque o endereço correspondente.');});}}
  setExternalLink('navDrive',cfg.googleDriveAlbumUrl);setExternalLink('cardDrive',cfg.googleDriveAlbumUrl);setExternalLink('navForm',cfg.googleFormUrl);setExternalLink('cardForm',cfg.googleFormUrl);
  let installPrompt=null;const installBtn=document.getElementById('installBtn');window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;installBtn.style.display='inline-block';});installBtn.addEventListener('click',async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;installBtn.style.display='none';});window.addEventListener('appinstalled',()=>{installBtn.style.display='none';});
  if('serviceWorker' in navigator&&location.protocol!=='file:'){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(err=>console.warn('PWA indisponível:',err)));}
  // Aba "FUNCIONÁRIOS DO ANO": conteúdo dinâmico conforme a data.
  (function setupFuncionariosAno(){
    const titulo='FUNCIONÁRIOS DO ANO';
    function mensagemAtual(){
      const partes=new Intl.DateTimeFormat('pt-PT',{timeZone:'Africa/Luanda',month:'numeric',day:'numeric'}).formatToParts(new Date());
      const mes=Number(partes.find(x=>x.type==='month').value);
      const dia=Number(partes.find(x=>x.type==='day').value);
      if(mes<12 || (mes===12 && dia<13)) return 'Decorre o período de selecção dos melhores funcionários de cada secção';
      if(mes===12 && dia<=18) return 'Amanhã, publicaremos os melhores funcionários';
      return 'Foram selecionados os melhores funcionários';
    }
    function abrirAviso(){
      let modal=document.getElementById('funcionariosAnoAviso');
      if(!modal){
        modal=document.createElement('div');modal.id='funcionariosAnoAviso';
        modal.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:18px;';
        const caixa=document.createElement('section');
        caixa.style.cssText='width:min(100%,480px);background:#fff;color:#222;border-radius:16px;padding:24px;box-shadow:0 12px 40px rgba(0,0,0,.25);font-family:inherit;text-align:center;';
        const h=document.createElement('h2');h.textContent=titulo;h.style.cssText='margin:0 0 14px;font-size:1.25rem;';
        const p=document.createElement('p');p.id='funcionariosAnoMensagem';p.style.cssText='font-size:1rem;line-height:1.6;margin:0 0 22px;';
        const fechar=document.createElement('button');fechar.type='button';fechar.textContent='Fechar';fechar.style.cssText='border:0;border-radius:8px;padding:10px 22px;background:#f47b20;color:#fff;font-weight:600;cursor:pointer;';
        fechar.addEventListener('click',()=>modal.remove());
        modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
        caixa.append(h,p,fechar);modal.append(caixa);document.body.append(modal);
      }
      document.getElementById('funcionariosAnoMensagem').textContent=mensagemAtual();
    }
    document.addEventListener('click',function(e){
      const clicavel=e.target.closest('button,a,[role="button"],.card,.nav-item');
      if(!clicavel)return;
      const texto=(clicavel.innerText||clicavel.textContent||'').replace(/\\s+/g,' ').trim().toLocaleUpperCase('pt-PT');
      if(texto.includes(titulo)){
        e.preventDefault();e.stopPropagation();if(e.stopImmediatePropagation)e.stopImmediatePropagation();abrirAviso();
      }
    },true);
  })();

  // Aba "VER GALERIA": o álbum abre a partir de 19 de Dezembro, às 14h (Angola).
  (function setupGaleriaAssembleia(){
    const liberarEm = new Date('2026-12-19T14:00:00+01:00');
    function albumLiberado(){ return Date.now() >= liberarEm.getTime(); }
    function mostrarAviso(){
      let modal=document.getElementById('galeriaAssembleiaAviso');
      if(!modal){
        modal=document.createElement('div');modal.id='galeriaAssembleiaAviso';
        modal.style.cssText='position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:18px;';
        const caixa=document.createElement('section');
        caixa.style.cssText='width:min(100%,480px);background:#fff;color:#222;border-radius:16px;padding:24px;box-shadow:0 12px 40px rgba(0,0,0,.25);font-family:inherit;text-align:center;';
        const h=document.createElement('h2');h.textContent='VER GALERIA';h.style.cssText='margin:0 0 14px;font-size:1.25rem;';
        const p=document.createElement('p');p.textContent='ALBUM DA ASSEMBLEIA AINDA INDISPONÍVEL; brevemente disponível 😇.';p.style.cssText='font-size:1rem;line-height:1.6;margin:0 0 22px;';
        const fechar=document.createElement('button');fechar.type='button';fechar.textContent='Fechar';fechar.style.cssText='border:0;border-radius:8px;padding:10px 22px;background:#f47b20;color:#fff;font-weight:600;cursor:pointer;';
        fechar.addEventListener('click',()=>modal.remove());
        modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
        caixa.append(h,p,fechar);modal.append(caixa);document.body.append(modal);
      }
    }
    document.addEventListener('click',function(e){
      const el=e.target.closest('a,button,[role="button"],.card,.nav-item');
      if(!el)return;
      const id=(el.id||'').toLowerCase();
      const texto=(el.innerText||el.textContent||'').replace(/\s+/g,' ').trim().toLocaleUpperCase('pt-PT');
      const galeria=id==='navdrive'||id==='carddrive'||texto.includes('VER GALERIA')||texto.includes('GALERIA');
      if(galeria&&!albumLiberado()){
        e.preventDefault();e.stopPropagation();if(e.stopImmediatePropagation)e.stopImmediatePropagation();
        mostrarAviso();
      }
      // Após 19/12/2026 às 14:00 (hora de Angola), o link configurado funciona normalmente.
    },true);
  })();

  // "Avaliar actividade" passa a "VER CONVIDADOS" e abre a lista a partir de 14/12/2026.
  (function setupListaConvidados(){
    const disponivelEm = new Date('2026-12-14T00:00:00+01:00').getTime();
    const convidadosAssembleia = [
      // 'Nome completo do convidado',
    ];
    function mostrarAvisoConvidados(){
      const modal=document.createElement('div');
      modal.id='avisoConvidadosDisponibilidade';
      modal.style.cssText='position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:18px;';
      const caixa=document.createElement('section');
      caixa.style.cssText='width:min(100%,480px);background:#fff;color:#222;border-radius:16px;padding:24px;font-family:inherit;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.25);';
      const titulo=document.createElement('h2');
      titulo.textContent='CONVIDADOS';
      titulo.style.cssText='margin:0 0 16px;font-size:1.35rem;';
      const mensagem=document.createElement('p');
      mensagem.textContent='A lista de convidados estará disponível a partir do dia 14 de Dezembro.';
      mensagem.style.cssText='font-size:1rem;line-height:1.6;margin:0 0 22px;';
      const fechar=document.createElement('button');
      fechar.type='button';fechar.textContent='Fechar';
      fechar.style.cssText='border:0;border-radius:8px;padding:10px 24px;background:#087f4b;color:#fff;font-weight:600;cursor:pointer;';
      fechar.addEventListener('click',()=>modal.remove());
      modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
      caixa.append(titulo,mensagem,fechar);modal.append(caixa);document.body.append(modal);
    }
    function prepararLinks(){
      ['navForm','cardForm'].forEach(id=>{
        const el=document.getElementById(id);
        if(!el)return;
        el.textContent='VER CONVIDADOS';
        el.removeAttribute('href');
        el.removeAttribute('target');
        el.removeAttribute('rel');
        el.setAttribute('role','button');
        el.setAttribute('aria-label','Ver convidados da Assembleia');
        el.style.cursor='pointer';
      });
    }
    function abrirLista(){
      let modal=document.getElementById('listaConvidadosAssembleia');
      if(modal)modal.remove();
      modal=document.createElement('div');modal.id='listaConvidadosAssembleia';
      modal.style.cssText='position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:18px;';
      const box=document.createElement('section');
      box.style.cssText='width:min(100%,520px);max-height:85vh;overflow:auto;background:#fff;color:#222;border-radius:16px;padding:22px;font-family:inherit;';
      const heading=document.createElement('h2');heading.textContent='LISTA DE CONVIDADOS';heading.style.cssText='margin:0 0 16px;text-align:center;';
      const list=document.createElement('ol');list.style.cssText='padding-left:24px;line-height:1.8;';
      if(convidadosAssembleia.length){
        convidadosAssembleia.forEach(nome=>{const li=document.createElement('li');li.textContent=nome;list.append(li);});
      }else{
        const empty=document.createElement('p');empty.textContent='A lista de convidados será disponibilizada aqui.';empty.style.textAlign='center';box.append(empty);
      }
      const close=document.createElement('button');close.type='button';close.textContent='Fechar';close.style.cssText='display:block;margin:18px auto 0;border:0;border-radius:8px;padding:10px 24px;background:#f47b20;color:#fff;font-weight:600;';
      close.addEventListener('click',()=>modal.remove());
      modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
      box.append(heading);if(convidadosAssembleia.length)box.append(list);box.append(close);modal.append(box);document.body.append(modal);
    }
    prepararLinks();
    document.addEventListener('click',function(e){
      const el=e.target.closest('#navForm,#cardForm');
      if(!el)return;
      e.preventDefault();e.stopPropagation();if(e.stopImmediatePropagation)e.stopImmediatePropagation();
      if(Date.now()<disponivelEm){
        mostrarAvisoConvidados();
      }else{
        abrirLista();
      }
    },true);
    window.addEventListener('DOMContentLoaded',prepararLinks);
  })();

  // ASSISTENTE IA — Assembleia de Trabalhadores 2026
  (function setupAssistenteAssembleia(){
    if(document.getElementById('assistenteAssembleia'))return;
    const style=document.createElement('style');
    style.textContent=`
      #assistenteAssembleia{position:fixed;right:16px;bottom:18px;z-index:99990;font-family:inherit}
      #assistenteAssembleia .ai-open{border:0;border-radius:50px;padding:13px 18px;background:#087f4b;color:#fff;font-weight:700;box-shadow:0 5px 20px #0003;cursor:pointer}
      #assistenteAssembleia .ai-window{display:none;position:fixed;right:12px;bottom:78px;width:min(calc(100vw - 24px),390px);height:min(72vh,570px);background:#fff;color:#222;border-radius:16px;box-shadow:0 12px 40px #0004;overflow:hidden;flex-direction:column;border:1px solid #ddd}
      #assistenteAssembleia .ai-window.open{display:flex}
      #assistenteAssembleia .ai-head{background:#087f4b;color:#fff;padding:13px 15px;display:flex;align-items:center;justify-content:space-between;font-weight:700}
      #assistenteAssembleia .ai-close{border:0;background:transparent;color:#fff;font-size:24px;cursor:pointer}
      #assistenteAssembleia .ai-messages{flex:1;overflow:auto;padding:12px;background:#f7f8f7}
      #assistenteAssembleia .ai-msg{padding:10px 12px;margin:8px 0;border-radius:12px;max-width:90%;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.45;font-size:14px}
      #assistenteAssembleia .ai-user{background:#dff3e8;margin-left:auto}
      #assistenteAssembleia .ai-bot{background:#fff;border:1px solid #e5e5e5;margin-right:auto}
      #assistenteAssembleia .ai-form{display:flex;gap:7px;padding:10px;border-top:1px solid #ddd;background:#fff}
      #assistenteAssembleia .ai-input{min-width:0;flex:1;border:1px solid #ccc;border-radius:10px;padding:11px;font:inherit}
      #assistenteAssembleia .ai-send{border:0;border-radius:10px;padding:0 14px;background:#f47b20;color:#fff;font-weight:700;cursor:pointer}
      #assistenteAssembleia .ai-send:disabled{opacity:.55}
      #assistenteAssembleia .ai-note{font-size:11px;color:#666;padding:0 10px 8px;background:#fff}
    `;
    document.head.append(style);
    const root=document.createElement('div');
    root.id='assistenteAssembleia';
    root.innerHTML=`
      <section class="ai-window" id="aiWindow" aria-label="Assistente virtual" aria-hidden="true">
        <header class="ai-head"><span>Assistente da Assembleia</span><button class="ai-close" id="aiClose" aria-label="Fechar">×</button></header>
        <div class="ai-messages" id="aiMessages" aria-live="polite">
          <div class="ai-msg ai-bot">Olá! Sou o assistente virtual do Portal da Assembleia de Trabalhadores 2026. Posso ajudar com dúvidas sobre o programa, convidados, actividades e funcionamento do portal.</div>
        </div>
        <form class="ai-form" id="aiForm">
          <input class="ai-input" id="aiInput" maxlength="4000" placeholder="Escreva a sua pergunta…" autocomplete="off" required>
          <button class="ai-send" id="aiSend" type="submit">Enviar</button>
        </form>
        <div class="ai-note">As respostas são geradas por IA. Confirme informações oficiais com a organização.</div>
      </section>
      <button class="ai-open" id="aiOpen" type="button">🤖 Assistente</button>`;
    document.body.append(root);
    const chat=root.querySelector('#aiWindow'),messages=root.querySelector('#aiMessages'),input=root.querySelector('#aiInput'),send=root.querySelector('#aiSend');
    function openChat(){chat.classList.add('open');chat.setAttribute('aria-hidden','false');input.focus();}
    function closeChat(){chat.classList.remove('open');chat.setAttribute('aria-hidden','true');}
    function addMessage(text,who){const b=document.createElement('div');b.className='ai-msg '+(who==='user'?'ai-user':'ai-bot');b.textContent=text;messages.append(b);messages.scrollTop=messages.scrollHeight;}
    root.querySelector('#aiOpen').addEventListener('click',openChat);
    root.querySelector('#aiClose').addEventListener('click',closeChat);
    root.querySelector('#aiForm').addEventListener('submit',async e=>{
      e.preventDefault();const message=input.value.trim();if(!message)return;
      addMessage(message,'user');input.value='';send.disabled=true;send.textContent='…';
      try{
        if(!db)throw new Error('Portal não configurado com Supabase.');
        const {data,error}=await db.functions.invoke('rapid-responder',{body:{message}});
        if(error)throw error;
        const answer=data&&(data.answer||data.reply||data.response||data.message);
        if(typeof answer!=='string'||!answer.trim())throw new Error('Resposta não reconhecida.');
        addMessage(answer.trim(),'bot');
      }catch(err){
        console.error('Erro no assistente IA:',err);
        addMessage('Não consegui responder neste momento. Verifique a função rapid-responder e o segredo GEMINI_API_KEY no Supabase.','bot');
      }finally{send.disabled=false;send.textContent='Enviar';input.focus();}
    });
  })();

})();
