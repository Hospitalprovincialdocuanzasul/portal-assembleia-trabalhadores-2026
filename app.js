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
  // ABA "MELHOR FUNCIONÁRIO DO ANO" — homenageados por serviço.
  (function setupMelhoresFuncionarios(){
    const tituloAba='MELHOR FUNCIONÁRIO DO ANO';
    const nomes = [
      ['Imagiologia','Maria Loa','Funcionária mais destacada do Serviço de Imagiologia.'],
      ['Hemoterapia','Rosa Gândara','Funcionária mais destacada do Serviço de Hemoterapia.'],
      ['Estomatologia','Adalberto L.S. Xavier','Funcionário mais destacado do Serviço de Estomatologia.'],
      ['Fisioterapia','Daniel Capembe','Funcionário mais destacado do Serviço de Fisioterapia.'],
      ['Tisiologia','Natália Fernandes','Funcionária mais destacada do Serviço de Tisiologia.'],
      ['UCI','Nelito Daniel','Funcionário mais destacado da Unidade de Cuidados Intensivos (UCI).'],
      ['Bloco Operatório','José António','Funcionário mais destacado do Bloco Operatório.'],
      ['Centro de Consultas Externas','Noêmia Lemos','Funcionária mais destacada do Centro de Consultas Externas.'],
      ['Medicina','Rosalina de Melos','Funcionária mais destacada do Serviço de Medicina.'],
      ['Ortopedia','Edmilson','Funcionário mais destacado do Serviço de Ortopedia.'],
      ['Serviço de Aprovisionamento e Armazém','Guilhermina José Bento','Funcionária mais destacada do Serviço de Aprovisionamento e Armazém.'],
      ['Farmácia','Alfredo Armando','Funcionário mais destacado do Serviço de Farmácia.'],
      ['Cirurgia','Edma Domingos','Funcionária mais destacada do Serviço de Cirurgia.'],
      ['Banco de Urgência de Traumatologia','Jeremias Ndjeke','Funcionário mais destacado do Banco de Urgência de Traumatologia.'],
      ['Recursos Humanos','Elias Alfredo Neto','Funcionário mais destacado do Serviço de Recursos Humanos.'],
      ['Estatística','Nelson Gouveia','Funcionário mais destacado do Serviço de Estatística.'],
      ['Serviços Gerais','Quartim Santos Armando','Funcionário mais destacado dos Serviços Gerais.'],
      ['ATM','Mário Campos','Funcionário mais destacado do ATM.']
    ];
    const medicas = ['Joana Matari', 'Dr. ADRIAN', 'Dr. Miguel Chacon'];

    function abrirLista(){
      const anterior=document.getElementById('melhoresFuncionariosModal');
      if(anterior)anterior.remove();

      const modal=document.createElement('div');
      modal.id='melhoresFuncionariosModal';
      modal.style.cssText='position:fixed;inset:0;z-index:100003;background:rgba(4,35,25,.78);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:12px;';
      const caixa=document.createElement('section');
      caixa.setAttribute('role','dialog');
      caixa.setAttribute('aria-modal','true');
      caixa.setAttribute('aria-labelledby','melhoresFuncionariosTitulo');
      caixa.style.cssText='box-sizing:border-box;width:min(100%,650px);max-height:92vh;overflow:auto;background:#f8fbf8;color:#23382d;border-radius:20px;padding:20px 16px 17px;box-shadow:0 18px 55px #0005;border-top:7px solid #087f4b;font-family:inherit;';

      const cabecalho=document.createElement('header');
      cabecalho.style.cssText='text-align:center;padding:4px 4px 17px;';
      const selo=document.createElement('div');
      selo.textContent='HOSPITAL PROVINCIAL DO CUANZA SUL 17 DE SETEMBRO';
      selo.style.cssText='font-size:10px;letter-spacing:1px;color:#a87327;font-weight:900;margin-bottom:9px;';
      const h=document.createElement('h2');
      h.id='melhoresFuncionariosTitulo';
      h.textContent='MELHOR FUNCIONÁRIO DO ANO';
      h.style.cssText='font-size:21px;line-height:1.25;margin:0;color:#087348;font-weight:900;';
      const sub=document.createElement('p');
      sub.textContent='Reconhecimento, mérito e dedicação ao serviço';
      sub.style.cssText='font-size:12px;color:#718078;margin:7px 0 0;';
      cabecalho.append(selo,h,sub);
      caixa.append(cabecalho);

      const grelha=document.createElement('div');
      grelha.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr));gap:9px;';
      nomes.forEach((pessoa,i)=>{
        const cartao=document.createElement('article');
        cartao.style.cssText='position:relative;overflow:hidden;padding:13px 13px 12px 16px;border-radius:12px;background:'+(i%2===0?'#edf6ed':'#fff')+';border:1px solid #dceadd;box-shadow:0 2px 7px rgba(20,75,45,.045);';
        const faixa=document.createElement('span');
        faixa.style.cssText='position:absolute;left:0;top:0;bottom:0;width:4px;background:'+(i%2===0?'#0a8550':'#c99a43')+';';
        const area=document.createElement('div');
        area.textContent=pessoa[0].toLocaleUpperCase('pt-PT');
        area.style.cssText='font-size:10px;letter-spacing:.7px;color:#8b6a31;font-weight:900;margin-bottom:6px;';
        const nome=document.createElement('div');
        nome.textContent=pessoa[1];
        nome.style.cssText='font-size:15px;line-height:1.3;color:#174d35;font-weight:850;margin-bottom:5px;';
        const frase=document.createElement('p');
        frase.textContent=pessoa[2];
        frase.style.cssText='font-size:11px;line-height:1.45;color:#63736a;margin:0;';
        cartao.append(faixa,area,nome,frase);
        grelha.append(cartao);
      });
      caixa.append(grelha);

      const destaque=document.createElement('section');
      destaque.style.cssText='margin-top:15px;padding:16px;border-radius:14px;background:linear-gradient(135deg,#075f3d,#0b8954);color:#fff;box-shadow:0 5px 15px rgba(7,95,61,.16);';
      const tituloMedicas=document.createElement('div');
      tituloMedicas.textContent='✦  MÉDICOS DO ANO  ✦';
      tituloMedicas.style.cssText='text-align:center;font-size:13px;letter-spacing:1px;font-weight:900;color:#ffe3a7;margin-bottom:10px;';
      const nomesMedicas=document.createElement('div');
      nomesMedicas.textContent=medicas.join('  •  ');
      nomesMedicas.style.cssText='text-align:center;font-size:16px;line-height:1.5;font-weight:850;';
      const fraseMedicas=document.createElement('p');
      fraseMedicas.textContent='Distinção atribuída pelo mérito e dedicação à prestação de cuidados de saúde.';
      fraseMedicas.style.cssText='text-align:center;font-size:11px;line-height:1.45;color:#e5f4eb;margin:7px 0 0;';
      destaque.append(tituloMedicas,nomesMedicas,fraseMedicas);
      caixa.append(destaque);

      const nota=document.createElement('p');
      nota.textContent='A todos os homenageados, o nosso reconhecimento pelo profissionalismo, compromisso e contributo para um hospital cada vez melhor.';
      nota.style.cssText='font-size:11px;line-height:1.55;text-align:center;color:#69796f;margin:15px 4px 13px;';
      caixa.append(nota);

      const fechar=document.createElement('button');
      fechar.type='button';
      fechar.textContent='Fechar';
      fechar.style.cssText='display:block;width:100%;border:0;border-radius:11px;padding:13px;background:#087f4b;color:#fff;font-size:14px;font-weight:850;cursor:pointer;';
      fechar.addEventListener('click',()=>modal.remove());
      modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
      caixa.append(fechar);
      modal.append(caixa);
      document.body.append(modal);
      fechar.focus();
    }

    function normalizar(txt){return (txt||'').replace(/\s+/g,' ').trim().toLocaleUpperCase('pt-PT');}
    function renomearAba(){
      document.querySelectorAll('nav button,nav a,.card,.nav-item,[role="button"]').forEach(el=>{
        const t=normalizar(el.innerText||el.textContent);
        if(t.includes('FUNCIONÁRIOS DO ANO')||t.includes('MELHOR FUNCIONÁRIO DO ANO')){
          if(el.children.length===0)el.textContent='Melhor funcionário do Ano';
          el.setAttribute('aria-label',tituloAba);
        }
      });
    }
    renomearAba();
    // A lista só fica disponível a partir de 18/12/2026, às 10h00 (hora de Angola).
    const liberarMelhoresEm = new Date('2026-12-18T10:00:00+01:00');

    function mostrarAvisoMelhores(){
      let modal=document.getElementById('melhoresFuncionariosAviso');
      if(modal){modal.remove();return;}
      modal=document.createElement('div');
      modal.id='melhoresFuncionariosAviso';
      modal.style.cssText='position:fixed;inset:0;z-index:100004;background:rgba(4,35,25,.78);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:18px;';
      const caixa=document.createElement('section');
      caixa.setAttribute('role','alertdialog');
      caixa.setAttribute('aria-modal','true');
      caixa.style.cssText='box-sizing:border-box;width:min(100%,430px);background:#fff;color:#23382d;border-radius:17px;padding:25px 20px;text-align:center;box-shadow:0 18px 55px #0005;border-top:6px solid #087f4b;font-family:inherit;';
      const h=document.createElement('h2');
      h.textContent='MELHOR FUNCIONÁRIO DO ANO';
      h.style.cssText='margin:0 0 12px;color:#087348;font-size:19px;font-weight:900;';
      const p=document.createElement('p');
      p.textContent='Esta área estará disponível a partir do dia 18 de Dezembro de 2026, às 10h00.';
      p.style.cssText='font-size:15px;line-height:1.6;margin:0 0 20px;color:#52645a;';
      const fechar=document.createElement('button');
      fechar.type='button';
      fechar.textContent='Entendido';
      fechar.style.cssText='border:0;border-radius:10px;padding:12px 25px;background:#087f4b;color:#fff;font-size:14px;font-weight:850;cursor:pointer;';
      fechar.addEventListener('click',()=>modal.remove());
      modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
      caixa.append(h,p,fechar);
      modal.append(caixa);
      document.body.append(modal);
      fechar.focus();
    }

    document.addEventListener('click',function(e){
      const alvo=e.target.closest('button,a,[role="button"],.card,.nav-item');
      if(!alvo)return;
      const texto=normalizar(alvo.innerText||alvo.textContent);
      if(texto.includes('FUNCIONÁRIOS DO ANO')||texto.includes('MELHOR FUNCIONÁRIO DO ANO')){
        e.preventDefault();
        e.stopPropagation();
        if(e.stopImmediatePropagation)e.stopImmediatePropagation();
        if(Date.now() < liberarMelhoresEm.getTime()){
          mostrarAvisoMelhores();
          return;
        }
        abrirLista();
      }
    },true);
    window.addEventListener('load',renomearAba);
  })();
