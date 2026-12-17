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
      ['Banco de Urgência de Medicina','Isabel Valentim','Funcionária mais destacada do Banco de Urgência de Medicina.'],
      ['Banco de Urgência de Traumatologia','Jeremias Ndjeke','Funcionário mais destacado do Banco de Urgência de Traumatologia.'],
      ['Recursos Humanos','Elias Alfredo Neto','Funcionário mais destacado do Serviço de Recursos Humanos.'],
      ['Estatística','Nelson Gouveia','Funcionário mais destacado do Serviço de Estatística.'],
      ['Serviços Gerais','Quartim Santos Armando','Funcionário mais destacado dos Serviços Gerais.'],
      ['ATM','Mário Campos','Funcionário mais destacado do ATM.']
    ];
    const medicas = ['Joana Matari','Tu Thi Van'];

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
      tituloMedicas.textContent='✦  MÉDICAS DO ANO  ✦';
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
    document.addEventListener('click',function(e){
      const alvo=e.target.closest('button,a,[role="button"],.card,.nav-item');
      if(!alvo)return;
      const texto=normalizar(alvo.innerText||alvo.textContent);
      if(texto.includes('FUNCIONÁRIOS DO ANO')||texto.includes('MELHOR FUNCIONÁRIO DO ANO')){
        e.preventDefault();
        e.stopPropagation();
        if(e.stopImmediatePropagation)e.stopImmediatePropagation();
        abrirLista();
      }
    },true);
    window.addEventListener('load',renomearAba);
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

  // VER CONVIDADOS — lista pública, organizada por categorias.
  (function setupListaConvidados(){
    const gruposConvidados = [
      {
        titulo: 'ENTIDADES PROVINCIAIS E MUNICIPAIS',
        convidados: [
          { cargo: 'Director do Gabinete Provincial de Saúde do Cuanza Sul', nome: 'Dr. Nelson Camilo' },
          { cargo: 'Inspector Provincial de Saúde do Cuanza Sul', nome: 'Dr. Adilson Candieiro' },
          { cargo: 'Administradora Municipal do Sumbe', nome: 'Maria Sumano' }
        ]
      },
      {
        titulo: 'INSTITUIÇÕES',
        convidados: [
          { cargo: 'Director do INEMA Cuanza Sul', nome: 'Convidado institucional' },
          { cargo: 'Director do Instituto Técnico de Saúde', nome: 'Convidado institucional' }
        ]
      },
      {
        titulo: 'RESPONSÁVEIS DAS EMPRESAS',
        empresas: [
          'MADAST',
          'FRAPEMA',
          'TANEST',
          'HELDNES',
          'WFA',
          'LITORAL NORTE',
          'CAJUNDA',
          'JUDOLUCY',
          'SUL GLOBAL'
        ]
      }
    ];

    function prepararLinks(){
      ['navForm','cardForm'].forEach(id=>{
        const el=document.getElementById(id);
        if(!el)return;
        el.textContent='VER CONVIDADOS';
        el.removeAttribute('href');
        el.removeAttribute('target');
        el.removeAttribute('rel');
        el.setAttribute('role','button');
        el.setAttribute('aria-label','Ver lista de convidados');
        el.style.cursor='pointer';
      });
    }

    function abrirLista(){
      const anterior=document.getElementById('listaConvidadosAssembleia');
      if(anterior)anterior.remove();

      const modal=document.createElement('div');
      modal.id='listaConvidadosAssembleia';
      modal.style.cssText='position:fixed;inset:0;z-index:100001;background:rgba(5,35,27,.72);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;';

      const box=document.createElement('section');
      box.setAttribute('role','dialog');
      box.setAttribute('aria-modal','true');
      box.setAttribute('aria-labelledby','tituloListaConvidados');
      box.style.cssText='box-sizing:border-box;width:min(100%,560px);max-height:88vh;overflow:auto;background:#fff;color:#23352e;border-radius:20px;padding:22px 18px 18px;box-shadow:0 18px 55px rgba(0,0,0,.28);font-family:inherit;border-top:6px solid #087f4b;';

      const topo=document.createElement('div');
      topo.style.cssText='text-align:center;margin-bottom:20px;';
      const selo=document.createElement('div');
      selo.textContent='✦  ASSEMBLEIA DE TRABALHADORES 2026  ✦';
      selo.style.cssText='font-size:11px;letter-spacing:1.2px;font-weight:800;color:#c47a25;margin-bottom:8px;';
      const heading=document.createElement('h2');
      heading.id='tituloListaConvidados';
      heading.textContent='LISTA DE CONVIDADOS';
      heading.style.cssText='margin:0;color:#086b43;font-size:22px;line-height:1.25;font-weight:800;';
      const subtitulo=document.createElement('p');
      subtitulo.textContent='Hospital Provincial do Cuanza Sul 17 de Setembro';
      subtitulo.style.cssText='margin:7px 0 0;color:#718078;font-size:13px;';
      topo.append(selo,heading,subtitulo);
      box.append(topo);

      gruposConvidados.forEach((grupo,indice)=>{
        const bloco=document.createElement('div');
        bloco.style.cssText='margin:0 0 16px;';
        const titulo=document.createElement('h3');
        titulo.textContent=grupo.titulo;
        titulo.style.cssText='margin:0 0 9px;padding:9px 11px;border-radius:9px;background:#eaf5ef;color:#087348;font-size:12px;letter-spacing:.55px;font-weight:800;';
        bloco.append(titulo);

        if(grupo.convidados){
          grupo.convidados.forEach((pessoa,i)=>{
            const item=document.createElement('div');
            item.style.cssText='display:flex;gap:10px;align-items:flex-start;padding:10px 9px;border-bottom:1px solid #edf1ee;';
            const numero=document.createElement('span');
            numero.textContent=String(i+1).padStart(2,'0');
            numero.style.cssText='flex:0 0 29px;height:29px;display:grid;place-items:center;border-radius:50%;background:#fff3e5;color:#b66a1c;font-size:11px;font-weight:800;';
            const texto=document.createElement('div');
            texto.style.cssText='min-width:0;';
            const cargo=document.createElement('div');
            cargo.textContent=pessoa.cargo;
            cargo.style.cssText='font-size:12px;line-height:1.4;color:#718078;margin-bottom:3px;';
            const nome=document.createElement('div');
            nome.textContent=pessoa.nome;
            nome.style.cssText='font-size:14px;line-height:1.4;color:#253b31;font-weight:750;';
            texto.append(cargo,nome);
            item.append(numero,texto);
            bloco.append(item);
          });
        }

        if(grupo.empresas){
          const grelha=document.createElement('div');
          grelha.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;';
          grupo.empresas.forEach((empresa,i)=>{
            const chip=document.createElement('div');
            chip.textContent=empresa;
            chip.style.cssText='box-sizing:border-box;padding:12px 9px;border:1px solid #dcebe2;border-radius:10px;background:linear-gradient(135deg,#f7fbf8,#edf6f0);color:#176344;text-align:center;font-size:12px;font-weight:800;letter-spacing:.25px;';
            grelha.append(chip);
          });
          bloco.append(grelha);
        }
        box.append(bloco);
      });

      const nota=document.createElement('p');
      nota.textContent='A lista apresenta as entidades e os representantes convidados para a Assembleia.';
      nota.style.cssText='margin:4px 2px 14px;color:#7b8981;font-size:11px;line-height:1.5;text-align:center;';
      const fechar=document.createElement('button');
      fechar.type='button';
      fechar.textContent='Fechar lista';
      fechar.style.cssText='display:block;width:100%;border:0;border-radius:11px;padding:13px 18px;background:linear-gradient(135deg,#087f4b,#075b3a);color:#fff;font-size:14px;font-weight:800;letter-spacing:.3px;box-shadow:0 5px 14px rgba(8,127,75,.2);';
      fechar.addEventListener('click',()=>modal.remove());
      modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
      box.append(nota,fechar);
      modal.append(box);
      document.body.append(modal);
      fechar.focus();
    }

    prepararLinks();
    document.addEventListener('click',function(e){
      const el=e.target.closest('#navForm,#cardForm');
      if(!el)return;
      e.preventDefault();
      e.stopPropagation();
      if(e.stopImmediatePropagation)e.stopImmediatePropagation();
      abrirLista();
    },true);
    window.addEventListener('DOMContentLoaded',prepararLinks);
  })();

  // PROGRAMA OFICIAL — versão actualizada para 18 de Dezembro de 2026.
  (function setupProgramaAtualizado(){
    const blocosPrograma = [
      {
        titulo: 'PROGRAMA DA MANHÃ',
        icone: '▦',
        itens: [
          ['8h30 – 9h30','Concentração e acomodação dos trabalhadores','Protocolo'],
          ['9h30 – 9h55','Entrada dos membros do Conselho de Direcção do Hospital e convidados','Protocolo'],
          ['10h00 – 10h40','Sessão de abertura: Hino da República; apresentação da mesa de presidium; discurso de abertura','Mestre de sala; Exmo. Sr. Director Geral, Dr. Agostinho C. da Silva'],
          ['10h40 – 10h50','Momento cultural','Coral da Instituição'],
          ['10h50 – 11h00','Homenagem e entrega dos certificados aos reformados',''],
          ['10h50 – 11h00','Apresentação do relatório anual/2026','Chefe de Admissão e Estatística'],
          ['11h00 – 11h30','Apresentação do relatório do balanço do fundo social','Sr. Mário Campos'],
          ['11h30 – 11h35','Momento cultural (música)','Coral da Instituição'],
          ['11h35 – 12h55','Auscultação dos trabalhadores','Funcionários do Hospital'],
          ['12h40 – 12h50','Sessão de encerramento','Exmo. Sr. Director do Gabinete Provincial de Saúde ou representante'],
          ['12h50 – 13h00','Foto de família','Todos'],
          ['Intervalo','','']
        ]
      },
      {
        titulo: 'ALMOÇO DE CONFRATERNIZAÇÃO — CARAVELA',
        icone: '♧',
        itens: [
          ['14h10','Concentração e acomodação','Caravela'],
          ['14h10','Entoação do Hino Nacional','Todos'],
          ['14h10','Palavras de boas-vindas','Director Geral, Dr. Cardoso'],
          ['14h20','Homenagem aos funcionários mais destacados do ano e entrega de certificados','A seleccionar'],
          ['14h40','Homenagem aos chefes de secção e de departamentos','A seleccionar'],
          ['15h00','Almoço de confraternização','Todos']
        ]
      }
    ];

    function criarModal(){
      const antigo=document.getElementById('programaAssembleiaAtualizado');
      if(antigo)antigo.remove();
      const modal=document.createElement('div');
      modal.id='programaAssembleiaAtualizado';
      modal.style.cssText='position:fixed;inset:0;z-index:100002;background:rgba(5,35,27,.76);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:12px;';
      const caixa=document.createElement('section');
      caixa.setAttribute('role','dialog');caixa.setAttribute('aria-modal','true');caixa.setAttribute('aria-labelledby','programaTitulo');
      caixa.style.cssText='box-sizing:border-box;width:min(100%,760px);max-height:92vh;overflow:auto;background:#f8fbf8;color:#20382d;border-radius:18px;padding:18px 15px 16px;box-shadow:0 18px 55px #0005;border-top:6px solid #087f4b;font-family:inherit;';
      const topo=document.createElement('div');topo.style.cssText='text-align:center;padding:4px 4px 16px;';
      const marca=document.createElement('div');marca.textContent='HOSPITAL PROVINCIAL DO CUANZA SUL 17 DE SETEMBRO';marca.style.cssText='font-size:10px;letter-spacing:.8px;font-weight:800;color:#176b43;margin-bottom:8px;';
      const titulo=document.createElement('h2');titulo.id='programaTitulo';titulo.textContent='PROGRAMA DA ASSEMBLEIA DE TRABALHADORES';titulo.style.cssText='font-size:20px;line-height:1.25;margin:0;color:#087f4b;font-weight:900;';
      const data=document.createElement('p');data.textContent='18 DE DEZEMBRO DE 2026';data.style.cssText='margin:7px 0 0;color:#a66a20;font-size:12px;font-weight:800;letter-spacing:.7px;';
      topo.append(marca,titulo,data);caixa.append(topo);

      blocosPrograma.forEach((bloco,idx)=>{
        const sec=document.createElement('section');sec.style.cssText='margin:0 0 18px;';
        const h=document.createElement('h3');h.textContent=bloco.icone+'  '+bloco.titulo;h.style.cssText='margin:0 0 9px;padding:11px 12px;border-radius:10px;background:linear-gradient(110deg,#087f4b,#075b38);color:#fff;font-size:13px;line-height:1.35;font-weight:850;';
        sec.append(h);
        bloco.itens.forEach((item,i)=>{
          const linha=document.createElement('article');
          linha.style.cssText='display:grid;grid-template-columns:minmax(88px, .75fr) minmax(0,2fr);gap:8px;padding:11px 10px;margin:0 0 6px;border:1px solid #e1eee5;border-radius:10px;background:'+(i%2===0?'#edf7e7':'#fff')+';';
          const hora=document.createElement('div');hora.textContent=item[0];hora.style.cssText='font-size:12px;font-weight:900;color:#087348;line-height:1.45;';
          const detalhe=document.createElement('div');
          const actividade=document.createElement('div');actividade.textContent=item[1];actividade.style.cssText='font-size:13px;line-height:1.45;color:#263b30;font-weight:700;';
          detalhe.append(actividade);
          if(item[2]){const resp=document.createElement('div');resp.textContent='Responsável: '+item[2];resp.style.cssText='margin-top:5px;font-size:11px;line-height:1.4;color:#68786e;';detalhe.append(resp);}
          linha.append(hora,detalhe);sec.append(linha);
        });
        caixa.append(sec);
      });

      const local=document.createElement('div');local.style.cssText='padding:13px;border-radius:12px;background:#e5f2e9;border:1px solid #cfe4d5;margin:4px 0 14px;';
      const localTitle=document.createElement('div');localTitle.textContent='LOCAL';localTitle.style.cssText='font-size:11px;color:#087348;font-weight:900;letter-spacing:.8px;';
      const localText=document.createElement('div');localText.textContent='Espaço Caravela, Marginal do Sumbe';localText.style.cssText='margin-top:4px;font-size:14px;color:#233b2e;font-weight:800;';
      local.append(localTitle,localText);caixa.append(local);
      const nota=document.createElement('p');nota.textContent='Nota: o horário da sessão de encerramento (12h40–12h50) coincide parcialmente com a auscultação dos trabalhadores (11h35–12h55), conforme consta no programa recebido. Convém confirmar este horário com a organização.';nota.style.cssText='font-size:11px;line-height:1.5;color:#8a5b1b;background:#fff7e9;border:1px solid #f0dfbf;border-radius:9px;padding:10px;margin:0 0 13px;';
      caixa.append(nota);
      const fechar=document.createElement('button');fechar.type='button';fechar.textContent='Fechar programa';fechar.style.cssText='width:100%;border:0;border-radius:11px;padding:13px;background:#087f4b;color:#fff;font-size:14px;font-weight:850;';
      fechar.addEventListener('click',()=>modal.remove());modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
      caixa.append(fechar);modal.append(caixa);document.body.append(modal);fechar.focus();
    }

    document.addEventListener('click',function(e){
      const alvo=e.target.closest('button,a,[role="button"],.card,.nav-item');
      if(!alvo)return;
      const texto=(alvo.innerText||alvo.textContent||'').replace(/\s+/g,' ').trim().toLocaleUpperCase('pt-PT');
      if(texto.includes('PROGRAMA') && !texto.includes('ASSISTENTE')){
        e.preventDefault();e.stopPropagation();if(e.stopImmediatePropagation)e.stopImmediatePropagation();criarModal();
      }
    },true);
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
