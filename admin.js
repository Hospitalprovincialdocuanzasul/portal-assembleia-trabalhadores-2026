(() => {
  const cfg = window.PORTAL_CONFIG || {};
  const client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const ADMIN = 'antoniobaptistamorais@gmail.com';
  const $ = id => document.getElementById(id);
  const status = msg => $('status').textContent = msg;

  const fields = {
    direction_message: 'messageText',
    programme_text: 'programmeText',
    employees_json: 'employeesText',
    retirees_json: 'retireesText'
  };

  function showSession(user) {
    const ok = !!user && (user.email || '').toLowerCase() === ADMIN;
    $('loginBox').classList.toggle('hidden', ok);
    $('dashboard').classList.toggle('hidden', !ok);
    if (ok) $('who').textContent = 'Sessão iniciada: ' + user.email;
    return ok;
  }

  async function sessionCheck() {
    const { data } = await client.auth.getSession();
    if (!showSession(data.session?.user)) {
      if (data.session) await client.auth.signOut();
      return;
    }
    await loadContent();
  }

  $('loginBtn').addEventListener('click', async () => {
    const email = $('email').value.trim().toLowerCase();
    const password = $('password').value;

    if (email !== ADMIN) {
      status('Este e-mail não está autorizado.');
      return;
    }

    const { data, error } = await client.auth.signInWithPassword({ email, password });

    if (error) {
      status('Não foi possível entrar: ' + error.message);
      return;
    }

    if (!showSession(data.user)) {
      await client.auth.signOut();
      status('Conta sem autorização administrativa.');
      return;
    }

    $('password').value = '';
    status('Sessão iniciada. A carregar conteúdos…');
    await loadContent();
  });

  $('logoutBtn').addEventListener('click', async () => {
    await client.auth.signOut();
    showSession(null);
    status('Sessão terminada.');
  });

  async function loadContent() {
    const { data, error } = await client
      .from('portal_content')
      .select('content_key,content_value');

    if (error) {
      status('Erro ao ler conteúdos. Confirme se executou o SQL de instalação. ' + error.message);
      return;
    }

    for (const row of data || []) {
      const id = fields[row.content_key];
      if (!id) continue;
      const value = row.content_value?.text ?? '';
      $(id).value = value;
    }

    status('Conteúdos carregados. Edite e guarde cada secção.');
  }

  document.querySelectorAll('[data-save]').forEach(btn =>
    btn.addEventListener('click', async () => {
      const key = btn.dataset.save;
      const id = fields[key];
      const text = $(id).value;

      if (key.endsWith('_json')) {
        try {
          JSON.parse(text);
        } catch (e) {
          status('JSON inválido: ' + e.message);
          return;
        }
      }

      btn.disabled = true;

      const { error } = await client.from('portal_content').upsert({
        content_key: key,
        content_value: { text },
        updated_at: new Date().toISOString()
      }, { onConflict: 'content_key' });

      btn.disabled = false;

      status(error
        ? 'Erro ao guardar: ' + error.message
        : 'Guardado com sucesso: ' + key);
    })
  );

  $('reloadBtn').addEventListener('click', loadContent);
  $('loadPostsBtn').addEventListener('click', loadPosts);

  async function loadPosts() {
    const host = $('postsList');
    host.textContent = 'A carregar…';

    let table = 'networking_posts';
    let schema = 'modern';

    let result = await client.from(table)
      .select('id,author_name,title,content,created_at')
      .order('created_at', { ascending: false })
      .limit(100);

    if (result.error) {
      table = 'network_posts';
      schema = 'legacy';

      result = await client.from(table)
        .select('id,name,unit,message,created_at')
        .order('created_at', { ascending: false })
        .limit(100);
    }

    if (result.error) {
      host.textContent = 'Não foi possível consultar o mural: ' + result.error.message;
      return;
    }

    host.replaceChildren();

    if (!result.data.length) {
      host.textContent = 'Não existem publicações.';
      return;
    }

    result.data.forEach(post => {
      const box = document.createElement('article');
      box.className = 'post';

      const name = schema === 'modern' ? post.author_name : post.name;
      const body = schema === 'modern' ? post.content : post.message;

      const title = document.createElement('strong');
      title.textContent = (name || 'Participante') + ' · ' +
        (schema === 'modern' ? (post.title || '') : (post.unit || ''));

      const p = document.createElement('p');
      p.textContent = body || '';

      const date = document.createElement('div');
      date.className = 'tag';
      date.textContent = post.created_at
        ? new Date(post.created_at).toLocaleString('pt-PT')
        : '';

      const del = document.createElement('button');
      del.className = 'danger';
      del.textContent = 'Eliminar publicação';

      del.addEventListener('click', async () => {
        if (!confirm('Eliminar definitivamente esta publicação?')) return;

        const { error } = await client.from(table)
          .delete()
          .eq('id', post.id);

        if (error) {
          status('Não foi possível eliminar: ' + error.message);
          return;
        }

        box.remove();
        status('Publicação eliminada.');
      });

      box.append(title, date, p, del);
      host.append(box);
    });
  }

  sessionCheck();
})();
