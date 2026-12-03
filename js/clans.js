(() => {
  'use strict';

  const db = window.supabaseClient;
  const $ = (id) => document.getElementById(id);
  const state = {
    user: null,
    clans: [],
    members: [],
    leaderboard: [],
    profiles: {},
    roleBadges: {},
    myMembership: null,
    myPending: [],
    selectedClanId: null,
    toastTimer: null
  };

  const knownError = (error) => {
    const message = error?.message || String(error || 'Неизвестная ошибка');
    return message.replace(/^Error:\s*/i, '');
  };

  const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));

  const shortId = (id) => id ? String(id).slice(0, 6).toUpperCase() : '------';

  function showToast(message, isError = false) {
    const toast = $('clans-toast');
    toast.textContent = message;
    toast.classList.toggle('is-error', isError);
    toast.classList.add('is-visible');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3400);
  }

  function setStatus(message, isError = false) {
    const el = $('clans-status');
    el.textContent = message;
    el.classList.toggle('is-error', isError);
    el.hidden = !message;
  }

  function openModal(html) {
    $('clan-modal-content').innerHTML = html;
    $('clan-modal').classList.add('is-open');
    $('clan-modal').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    $('clan-modal').classList.remove('is-open');
    $('clan-modal').setAttribute('aria-hidden', 'true');
    $('clan-modal-content').innerHTML = '';
    document.body.style.overflow = '';
    state.selectedClanId = null;
  }

function emblemMarkup(clan, large = false) {
    const value = clan.emblem_url || '';

    const label = escapeHTML(
        (clan.name || 'R').trim().charAt(0).toUpperCase() || 'R'
    );

    let content = `<span>${label}</span>`;

    if (value.startsWith('preset:')) {
        content = `<span class="clan-emblem-preset">${escapeHTML(value.slice(7))}</span>`;
    } else if (/^https?:\/\//i.test(value)) {
        content = `
            <img
                src="${escapeHTML(value)}"
                alt="Эмблема ${escapeHTML(clan.name)}"
                loading="lazy"
            >
        `;
    }

    return `
        <div class="clan-emblem${large ? ' clan-emblem-large' : ''}">
            ${content}
        </div>
    `;
}
// Готовые эмблемы команд
const clanAvatarPresets = [
    '🎸', '🎤', '🎧', '🎹',
    '🥁', '🎮', '👑', '🔥',
    '⚡', '🚀'
];

async function saveClanEmblem(clanId, value) {
    const { error } = await db.rpc('set_clan_emblem', {
        p_clan_id: clanId,
        p_emblem_url: value
    });

    if (error) {
        showToast(knownError(error), true);
        return false;
    }

    showToast('Эмблема команды обновлена.');

    await loadData();
    await openClan(clanId);

    return true;
}


// Выбор готовой эмблемы
async function handlePresetEmblem(value) {
    const clanId = state.selectedClanId;

    if (!clanId || !state.user) return;

    if (!clanAvatarPresets.includes(value)) return;

    await saveClanEmblem(clanId, 'preset:' + value);
}


// Сброс эмблемы
async function handleResetEmblem() {
    const clanId = state.selectedClanId;

    if (!clanId || !state.user) return;

    await saveClanEmblem(clanId, null);
}


// Загрузка изображения с компьютера
async function handleAvatarUpload(input) {
    const clanId = state.selectedClanId;
    const file = input.files?.[0];

    if (!clanId || !state.user || !file) return;

    if (!file.type.startsWith('image/')) {
        showToast('Выбери файл изображения.', true);
        input.value = '';
        return;
    }

    if (file.size > 8 * 1024 * 1024) {
        showToast('Размер изображения не должен превышать 8 МБ.', true);
        input.value = '';
        return;
    }

    const button = $('upload-clan-avatar-button');

    if (button) {
        button.disabled = true;
        button.textContent = 'ЗАГРУЖАЕМ...';
    }

    const originalName = file.name || 'avatar';
    let extension = originalName.includes('.')
        ? originalName.split('.').pop().toLowerCase()
        : 'img';

    extension = extension.replace(/[^a-z0-9]/g, '') || 'img';

    const filePath =
        `${clanId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

    const { error: uploadError } = await db.storage
        .from('clan-avatars')
        .upload(filePath, file, {
            cacheControl: '3600',
            contentType: file.type || 'application/octet-stream',
            upsert: false
        });

    if (uploadError) {
        if (button) {
            button.disabled = false;
            button.textContent = 'ЗАГРУЗИТЬ ИЗОБРАЖЕНИЕ';
        }

        input.value = '';
        return showToast('Ошибка загрузки: ' + knownError(uploadError), true);
    }

    const { data } = db.storage
        .from('clan-avatars')
        .getPublicUrl(filePath);

    const saved = await saveClanEmblem(clanId, data.publicUrl);

    if (!saved && button) {
        button.disabled = false;
        button.textContent = 'ЗАГРУЗИТЬ ИЗОБРАЖЕНИЕ';
    }

    input.value = '';
}

  function profileName(userId) {
    const profile = state.profiles[userId];
    return profile?.display_name?.trim() || `Игрок #${shortId(userId)}`;
  }

  function updateDashboard() {
    const createButton = $('create-clan-button');
    const loginButton = $('login-clan-button');
    if (!state.user) {
      $('my-clan-title').textContent = 'ПОКА БЕЗ КОМАНДЫ';
      $('my-clan-description').textContent = 'Войди в аккаунт, чтобы создать собственную команду или подать заявку в существующую команду.';
      createButton.hidden = true;
      loginButton.hidden = false;
      $('clans-account-link').textContent = 'ВОЙТИ / РЕГИСТРАЦИЯ';
      return;
    }
    loginButton.hidden = true;
    createButton.hidden = Boolean(state.myMembership);
    createButton.disabled = Boolean(state.myMembership);
    $('clans-account-link').textContent = 'МОЙ АККАУНТ';
    if (state.myMembership) {
      const clan = state.clans.find(item => item.id === state.myMembership.clan_id);
      $('my-clan-title').textContent = clan ? clan.name.toUpperCase() : 'ТЫ В КОМАНДЕ';
      $('my-clan-description').textContent = state.myMembership.role === 'captain'
        ? 'Ты капитан этой команды. Открой карточку команды, чтобы управлять заявками.'
        : 'Ты участник команды. Открой карточку своей команды, чтобы посмотреть состав.';
    } else if (state.myPending.length) {
      $('my-clan-title').textContent = 'ЗАЯВКА ОТПРАВЛЕНА';
      $('my-clan-description').textContent = 'Твоя заявка ожидает решения капитана. Пока можешь посмотреть другие команды.';
    } else {
      $('my-clan-title').textContent = 'ПОКА БЕЗ КОМАНДЫ';
      $('my-clan-description').textContent = 'Создай собственную команду или найди ту, с которой совпадает твой вайб.';
    }
  }

  function renderClans() {
    const search = $('clan-search').value.trim().toLowerCase();
    const sort = $('clan-sort').value;
    let list = state.clans.filter(clan => `${clan.name || ''} ${clan.description || ''}`.toLowerCase().includes(search));
    if (sort === 'members') list.sort((a, b) => (b.memberCount || 0) - (a.memberCount || 0));
    else if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    else list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    $('clans-total').textContent = state.clans.length;
    const grid = $('clans-grid');
    if (!list.length) {
      grid.innerHTML = `<div class="clans-empty">${state.clans.length ? 'ПО ТВОЕМУ ЗАПРОСУ НИЧЕГО НЕ НАЙДЕНО.' : 'ПОКА НЕТ НИ ОДНОЙ КОМАНДЫ.<br>СТАНЬ ПЕРВЫМ — СОЗДАЙ СВОЙ.'}</div>`;
      return;
    }

    grid.innerHTML = list.map(clan => {
      const isMine = state.myMembership?.clan_id === clan.id;
      const count = clan.memberCount || 0;
      return `
        <article class="clan-card" data-open-clan="${escapeHTML(clan.id)}" tabindex="0" role="button" aria-label="Открыть команду ${escapeHTML(clan.name)}">
          <div class="clan-card-top">
            ${emblemMarkup(clan)}
            <div class="clan-card-title">
              <h3>${escapeHTML(clan.name)}</h3>
              <span>${isMine ? 'ТВОЯ КОМАНДА' : (clan.is_open ? 'OPEN CREW' : 'INVITE ONLY')}</span>
            </div>
          </div>
          <p class="clan-card-description">${escapeHTML(clan.description || 'У этой команды пока нет описания.')}</p>
          <div class="clan-card-bottom">
            <span><b>${count}</b> / 8 УЧАСТНИКОВ</span>
            <span class="clan-card-open">ОТКРЫТЬ ↗</span>
          </div>
        </article>`;
    }).join('');
  }

  async function loadClanLeaderboard() {
    const status = $('clan-leaderboard-status');
    const container = $('clan-leaderboard');

    if (!status || !container) return;

    status.textContent = 'ЗАГРУЖАЕМ РЕЙТИНГ...';
    container.innerHTML = '';

    const { data, error } = await db
      .from('clan_leaderboard')
      .select('rank, clan_id, name, emblem_url, description, wins, second_places, third_places, games_played, rating_points')
      .order('rank', { ascending: true });

    if (error) {
      console.error('Ошибка загрузки рейтинга команд:', error);
      status.textContent = 'НЕ УДАЛОСЬ ЗАГРУЗИТЬ РЕЙТИНГ.';
      return;
    }

    state.leaderboard = data || [];
    status.textContent = '';

    if (!state.leaderboard.length) {
      container.innerHTML = `
        <div class="clan-leaderboard-empty">
          ПОКА НЕТ РЕЗУЛЬТАТОВ.<br>
          ПЕРВЫЕ МЕСТА ПОЯВЯТСЯ ЗДЕСЬ ПОСЛЕ ИГР!
        </div>
      `;
      return;
    }

    container.innerHTML = state.leaderboard.map(clan => {
      let emblem;

if (clan.emblem_url?.startsWith('preset:')) {
    emblem = `
        <div class="clan-leaderboard-emblem-placeholder">
            ${escapeHTML(clan.emblem_url.slice(7))}
        </div>
    `;
} else if (clan.emblem_url && /^https?:\/\//i.test(clan.emblem_url)) {
    emblem = `
        <img
            class="clan-leaderboard-emblem"
            src="${escapeHTML(clan.emblem_url)}"
            alt=""
            loading="lazy"
        >
    `;
} else {
    emblem = `<div class="clan-leaderboard-emblem-placeholder">★</div>`;
}

      return `
        <article class="clan-leaderboard-row">
          <div class="clan-leaderboard-rank">#${Number(clan.rank)}</div>

          <div class="clan-leaderboard-info">
            ${emblem}
            <div>
              <div class="clan-leaderboard-name">${escapeHTML(clan.name)}</div>
              <div class="clan-leaderboard-stats">
                <span>🥇 ${Number(clan.wins)}</span>
                <span>🥈 ${Number(clan.second_places)}</span>
                <span>🥉 ${Number(clan.third_places)}</span>
                <span>ИГР: ${Number(clan.games_played)}</span>
              </div>
            </div>
          </div>

          <div class="clan-leaderboard-points">
            <strong>${Number(clan.rating_points)}</strong>
            <span>БАЛЛОВ</span>
          </div>
        </article>
      `;
    }).join('');
  }

  async function loadProfiles(userIds) {
    const uniqueIds = [...new Set(userIds.filter(Boolean))].filter(id => !state.profiles[id]);
    if (!uniqueIds.length) return;
    const { data, error } = await db.from('profiles').select('user_id, display_name').in('user_id', uniqueIds);
    if (error) {
      console.warn('Не удалось загрузить имена участников команд:', error.message);
      return;
    }
    (data || []).forEach(profile => { state.profiles[profile.user_id] = profile; });

    console.log('ЗАГРУЖЕННЫЕ ПРОФИЛИ:', data);
console.log('ID ЗАПРОШЕННЫХ ИГРОКОВ:', uniqueIds);

    const { data: badges, error: badgeError } = await db.rpc(
      'get_public_role_badges',
      { p_user_ids: uniqueIds }
    );
    if (badgeError) {
      console.warn('Не удалось загрузить статусные теги:', badgeError.message);
    } else {
      (badges || []).forEach(item => { state.roleBadges[item.user_id] = item.role; });
    }
  }

  function roleBadgeHTML(userId) {
    const role = state.roleBadges[userId];
    if (!role) return '';
    const cls = role === 'owner' ? 'owner' : 'admin';
    const label = role === 'owner' ? '[OWNER]' : '[ADMIN]';
    return `<span class="rnr-role-badge ${cls}">${label}</span>`;
  }

  async function loadData() {
    if (!db) {
      setStatus('НЕ УДАЛОСЬ ПОДКЛЮЧИТЬ SUPABASE. ПРОВЕРЬ js/supabase.js.', true);
      return;
    }
    setStatus('ЗАГРУЖАЕМ КОМАНДЫ...');
    const { data: clans, error: clansError } = await db.from('clans')
      .select('id, name, description, emblem_url, captain_id, is_open, created_at')
      .order('created_at', { ascending: false });
    if (clansError) {
      setStatus('НЕ УДАЛОСЬ ЗАГРУЗИТЬ КОМАНДЫ: ' + knownError(clansError), true);
      return;
    }
    state.clans = clans || [];
    const clanIds = state.clans.map(clan => clan.id);
    state.members = [];
    if (clanIds.length) {
      const { data: members, error: membersError } = await db.from('clan_members')
  .select('clan_id, user_id, role, joined_at')
  .in('clan_id', clanIds)
  .is('left_at', null);
      if (membersError) console.warn('Не удалось загрузить составы:', membersError.message);
      else state.members = members || [];
    }
    state.clans.forEach(clan => { clan.memberCount = state.members.filter(member => member.clan_id === clan.id).length; });

    if (state.user) {
      const { data: membership, error: membershipError } = await db.from('clan_members')
  .select('clan_id, role, joined_at')
  .eq('user_id', state.user.id)
  .is('left_at', null)
  .maybeSingle();
      if (membershipError) console.warn('Не удалось проверить членство:', membershipError.message);
      state.myMembership = membership || null;
      const { data: pending, error: pendingError } = await db.from('clan_requests')
        .select('clan_id, status').eq('user_id', state.user.id).eq('status', 'pending');
      if (pendingError) console.warn('Не удалось проверить заявки:', pendingError.message);
      state.myPending = pending || [];
    } else {
      state.myMembership = null;
      state.myPending = [];
    }

    const userIds = [...state.members.map(member => member.user_id), ...state.clans.map(clan => clan.captain_id)];
    await loadProfiles(userIds);
     setStatus('');
    renderClans();
    updateDashboard();
    await loadClanLeaderboard();
  }

  function showCreateForm() {
    if (!state.user) {
      showToast('Сначала войди в аккаунт.', true);
      window.location.href = 'account.html';
      return;
    }
    if (state.myMembership) {
      showToast('Ты уже состоишь в команде.', true);
      return;
    }
    openModal(`
      <span class="clans-kicker">CREATE YOUR CREW</span>
      <h2 class="clans-modal-title" id="clan-modal-title">СОЗДАТЬ КОМАНДУ</h2>
      <p class="clans-modal-subtitle">Придумай название и коротко расскажи о своей команде. Создатель автоматически становится капитаном.</p>
      <form class="clans-form" id="create-clan-form">
        <label>НАЗВАНИЕ КОМАНДЫ <input name="name" type="text" minlength="3" maxlength="24" placeholder="Например, Vinyl Rebels" required></label>
        <span class="clans-form-hint">От 3 до 24 символов.</span>
        <label>ОПИСАНИЕ <textarea name="description" maxlength="300" placeholder="Кто вы и что вас объединяет?"></textarea></label>
        <span class="clans-form-hint">Необязательно. До 300 символов.</span>
        <button class="clans-button clans-button-primary" type="submit">СОЗДАТЬ КОМАНДУ</button>
      </form>`);
  }

  async function openClan(clanId) {
    const clan = state.clans.find(item => item.id === clanId);
    if (!clan) return;
    state.selectedClanId = clanId;
    const members = state.members.filter(member => member.clan_id === clanId).sort((a, b) => a.role === 'captain' ? -1 : b.role === 'captain' ? 1 : new Date(a.joined_at) - new Date(b.joined_at));
    const isCaptain = Boolean(state.user && clan.captain_id === state.user.id);
    const isMember = Boolean(state.myMembership?.clan_id === clanId);
    const hasOtherClan = Boolean(state.myMembership && state.myMembership.clan_id !== clanId);
    const pending = state.myPending.some(item => item.clan_id === clanId);

    let requests = [];
    if (isCaptain) {
      const { data, error } = await db.from('clan_requests').select('id, user_id, status, created_at')
        .eq('clan_id', clanId).eq('status', 'pending').order('created_at', { ascending: true });
      if (error) showToast('Не удалось загрузить заявки: ' + knownError(error), true);
      else requests = data || [];
      await loadProfiles(requests.map(item => item.user_id));
    }

    let results = [];
    const { data: resultData, error: resultError } = await db.from('clan_results')
      .select('event_title, place, points, played_at').eq('clan_id', clanId)
      .order('played_at', { ascending: false }).limit(8);
    if (!resultError) results = resultData || [];

    const membersHTML = members.length ? members.map(member => `
  <div class="clans-member">
    <a
      class="clans-member-profile"
      href="player.html?id=${encodeURIComponent(member.user_id)}"
      title="Открыть публичный профиль игрока"
    >
      ${escapeHTML(profileName(member.user_id))}
      ${roleBadgeHTML(member.user_id)}
      <small>${member.role === 'captain' ? 'Основатель команды' : 'Участник'}</small>
    </a>
    <span class="clans-role">${member.role === 'captain' ? 'КАПИТАН' : 'PLAYER'}</span>
  </div>
`).join('') : '<p class="clans-loading">Состав пока пуст.</p>';

const renameHTML = isCaptain ? `
    <div class="clans-detail-section">
        <h3>НАЗВАНИЕ КОМАНДЫ</h3>
        <p class="clans-form-hint">
            Ты можешь изменить название своей команды.
        </p>
        <button
            class="clans-button"
            id="rename-clan-button"
            type="button"
        >
            ИЗМЕНИТЬ НАЗВАНИЕ
        </button>
    </div>
` : '';

const avatarHTML = isCaptain ? `
    <div class="clans-detail-section">
        <h3>ЭМБЛЕМА КОМАНДЫ</h3>

        <p class="clans-form-hint">
            Загрузи собственное изображение или выбери готовую эмблему.
        </p>

        <div class="clan-avatar-presets">
            ${clanAvatarPresets.map(avatar => `
    <button
        type="button"
        class="clan-avatar-preset"
        data-clan-avatar-preset="${escapeHTML(avatar)}"
        aria-label="Выбрать эмблему ${escapeHTML(avatar)}"
    >${escapeHTML(avatar)}</button>
`).join('')}
        </div>

        <label class="clan-avatar-upload">
            <span>ИЗОБРАЖЕНИЕ С КОМПЬЮТЕРА</span>
            <input
                type="file"
                id="clan-avatar-file"
                accept="image/*"
            >
        </label>

        <button
            class="clans-button clans-button-primary"
            id="upload-clan-avatar-button"
            type="button"
        >
            ЗАГРУЗИТЬ ИЗОБРАЖЕНИЕ
        </button>

        <button
            class="clans-button"
            id="reset-clan-avatar-button"
            type="button"
        >
            СБРОСИТЬ ЭМБЛЕМУ
        </button>
    </div>
` : '';

const transferCandidates = members.filter(member => member.user_id !== state.user?.id);

const transferHTML = isCaptain ? `
  <div class="clans-detail-section">
    <h3>ПЕРЕДАТЬ КАПИТАНСТВО</h3>
    ${
      transferCandidates.length
        ? `
          <p class="clans-form-hint">Выбери участника, который станет новым капитаном. Ты останешься в команде обычным участником.</p>
          <select id="new-captain-select" class="clans-transfer-select">
            ${transferCandidates.map(member => `
              <option value="${escapeHTML(member.user_id)}">${escapeHTML(profileName(member.user_id))}</option>
            `).join('')}
          </select>
          <button class="clans-button" id="transfer-captain-button" type="button">ПЕРЕДАТЬ КАПИТАНСТВО</button>
        `
        : '<p class="clans-loading">В команде пока нет других участников.</p>'
    }
  </div>
` : '';

const deleteClanHTML = isCaptain ? `
  <div class="clans-detail-section clans-danger-zone">
    <h3>ОПАСНАЯ ЗОНА</h3>
    <p class="clans-form-hint">
      Удаление команды необратимо. Все участники будут исключены из неё.
    </p>
    <button
      class="clans-button clans-delete-button"
      id="delete-clan-button"
      type="button"
    >
      УДАЛИТЬ КОМАНДУ
    </button>
  </div>
` : '';

    const requestsHTML = requests.length ? requests.map(request => `
      <div class="clans-request"><span>${escapeHTML(profileName(request.user_id))}${roleBadgeHTML(request.user_id)}<small>Заявка от ${new Date(request.created_at).toLocaleDateString('ru-RU')}</small></span>
      <span class="clans-request-actions"><button class="clans-mini-button accept" data-request-action="accept" data-request-id="${escapeHTML(request.id)}">Принять</button><button class="clans-mini-button reject" data-request-action="reject" data-request-id="${escapeHTML(request.id)}">Отклонить</button></span></div>`).join('') : '<p class="clans-loading">Новых заявок пока нет.</p>';
    const resultsHTML = results.length ? results.map(result => `
      <div class="clans-result"><span>${escapeHTML(result.event_title)}<small>${new Date(result.played_at).toLocaleDateString('ru-RU')}</small></span><span class="clans-role">${Number(result.place)} МЕСТО · ${Number(result.points)} PTS</span></div>`).join('') : '<p class="clans-loading">Результаты появятся после игр и внесения данных администрацией.</p>';

    let actionHTML = '';
    if (!state.user) actionHTML = '<a class="clans-button clans-button-primary" href="account.html">ВОЙТИ, ЧТОБЫ ВСТУПИТЬ</a>';
    else if (isMember) actionHTML = state.myMembership.role === 'captain'
      ? '<span class="clans-form-hint">Ты капитан этой команды.</span>'
      : '<button class="clans-button" id="leave-clan-button" type="button">ПОКИНУТЬ КОМАНДУ</button>';
    else if (hasOtherClan) actionHTML = '<span class="clans-form-hint">Ты уже состоишь в другой команде.</span>';
    else if (pending) actionHTML = '<span class="clans-form-hint">ЗАЯВКА ОТПРАВЛЕНА — ОЖИДАЙ ОТВЕТА КАПИТАНА</span>';
    else if (clan.is_open) actionHTML = '<button class="clans-button clans-button-primary" id="join-clan-button" type="button">ОТПРАВИТЬ ЗАЯВКУ</button>';
    else actionHTML = '<span class="clans-form-hint">ЭТА КОМАНДА ЗАКРЫТА ДЛЯ ЗАЯВОК.</span>';

    openModal(`
      <div class="clans-detail-head">${emblemMarkup(clan, true)}<div><span class="clans-kicker">ROCK'N'ROLLA CREW</span><h2 class="clans-modal-title" id="clan-modal-title">${escapeHTML(clan.name)}</h2><p class="clans-modal-subtitle">${escapeHTML(clan.description || 'У этой команды пока нет описания.')}</p></div></div>
      <div class="clans-card-bottom clans-detail-meta"><span><b>${members.length}</b> / 8 УЧАСТНИКОВ</span><span>${clan.is_open ? 'ОТКРЫТЫЙ НАБОР' : 'ЗАКРЫТАЯ КОМАНДА'}</span></div>

${avatarHTML}
${renameHTML}

      <div class="clans-detail-section"><h3>СОСТАВ КОМАНДЫ</h3><div class="clans-member-list">${membersHTML}</div></div>
      ${transferHTML}
      ${deleteClanHTML}
      ${isCaptain ? `<div class="clans-detail-section"><h3>ЗАЯВКИ НА ВСТУПЛЕНИЕ (${requests.length})</h3><div class="clans-request-list">${requestsHTML}</div></div>` : ''}
      <div class="clans-detail-section"><h3>ИСТОРИЯ ВЫСТУПЛЕНИЙ</h3><div class="clans-result-list">${resultsHTML}</div></div>
      <div class="clans-modal-actions">${actionHTML}</div>`);
  }

  async function handleCreate(form) {
    if (!state.user) return showToast('Сначала войди в аккаунт.', true);
    const formData = new FormData(form);
    const name = String(formData.get('name') || '').trim();
    const description = String(formData.get('description') || '').trim();
    if (name.length < 3 || name.length > 24) return showToast('Название должно содержать от 3 до 24 символов.', true);
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'СОЗДАЁМ...';
    const { data, error } = await db.rpc('create_clan', { p_name: name, p_description: description });
    if (error) {
      button.disabled = false;
      button.textContent = 'СОЗДАТЬ КОМАНДУ';
      return showToast(knownError(error), true);
    }
    closeModal();
    showToast('Команды создана! Ты назначен капитаном.');
    await loadData();
    if (data) await openClan(data);
  }

  async function handleJoin() {
    const clanId = state.selectedClanId;
    if (!state.user || !clanId) return;
    const { error } = await db.rpc('request_to_join_clan', { p_clan_id: clanId });
    if (error) return showToast(knownError(error), true);
    showToast('Заявка отправлена капитану.');
    await loadData();
    await openClan(clanId);
  }

  async function handleRequest(requestId, accept) {
    const clanId = state.selectedClanId;
    const { error } = await db.rpc('respond_to_clan_request', { p_request_id: requestId, p_accept: accept });
    if (error) return showToast(knownError(error), true);
    showToast(accept ? 'Игрок принят в команду.' : 'Заявка отклонена.');
    await loadData();
    if (clanId) await openClan(clanId);
  }

  async function handleLeave() {
    if (!window.confirm('Точно покинуть эту команду?')) return;
    const { error } = await db.rpc('leave_clan');
    if (error) return showToast(knownError(error), true);
    closeModal();
    showToast('Ты покинул команду.');
    await loadData();
  }

  async function handleTransfer() {
  const clanId = state.selectedClanId;
  const select = $('new-captain-select');
  const newCaptainId = select?.value;

  if (!clanId || !newCaptainId) {
    return showToast('Выбери нового капитана.', true);
  }

  const newCaptainName = profileName(newCaptainId);

  if (!window.confirm(`Передать капитанство игроку ${newCaptainName}? Ты останешься участником команды.`)) {
    return;
  }

  const button = $('transfer-captain-button');
  if (button) {
    button.disabled = true;
    button.textContent = 'ПЕРЕДАЁМ...';
  }

  const { error } = await db.rpc('transfer_clan_captaincy', {
    p_new_captain_id: newCaptainId
  });

  if (error) {
    if (button) {
      button.disabled = false;
      button.textContent = 'ПЕРЕДАТЬ КАПИТАНСТВО';
    }
    return showToast(knownError(error), true);
  }

  showToast(`Капитанство передано игроку ${newCaptainName}.`);
  await loadData();
  await openClan(clanId);
}

async function handleRenameClan() {
    const clanId = state.selectedClanId;
    const clan = state.clans.find(item => item.id === clanId);

    if (!clan || !state.user || clan.captain_id !== state.user.id) {
        return showToast('Изменить название может только капитан.', true);
    }

    const newName = window.prompt(
        'Введи новое название команды (от 3 до 24 символов):',
        clan.name
    );

    if (newName === null) return;

    const name = newName.trim();

    if (name.length < 3 || name.length > 24) {
        return showToast('Название должно содержать от 3 до 24 символов.', true);
    }

    if (name === clan.name) return;

    const button = $('rename-clan-button');

    if (button) {
        button.disabled = true;
        button.textContent = 'СОХРАНЯЕМ...';
    }

    const { error } = await db.rpc('rename_clan', {
        p_clan_id: clanId,
        p_name: name
    });

    if (error) {
        if (button) {
            button.disabled = false;
            button.textContent = 'ИЗМЕНИТЬ НАЗВАНИЕ';
        }

        return showToast(knownError(error), true);
    }

    showToast('Название команды изменено!');
    await loadData();
    await openClan(clanId);
}

async function handleDeleteClan() {
  const clanId = state.selectedClanId;
  const clan = state.clans.find(item => item.id === clanId);

  if (!clanId || !clan) {
    return showToast('Не удалось найти команду.', true);
  }

  const confirmed = window.confirm(
    `Ты действительно хочешь удалить команду «${clan.name}»?\n\nВсе участники будут исключены. Это действие нельзя отменить.`
  );

  if (!confirmed) return;

  const button = $('delete-clan-button');

  if (button) {
    button.disabled = true;
    button.textContent = 'УДАЛЯЕМ...';
  }

  const { error } = await db.rpc('delete_clan', {
    p_clan_id: clanId
  });

  if (error) {
    if (button) {
      button.disabled = false;
      button.textContent = 'УДАЛИТЬ КОМАНДУ';
    }

    return showToast(knownError(error), true);
  }

  showToast('Команда успешно удалена.');

  closeModal();
  await loadData();
}

  

function bindEvents() {
    $('create-clan-button').addEventListener('click', showCreateForm);

    $('clan-search').addEventListener('input', renderClans);
    $('clan-sort').addEventListener('change', renderClans);

    $('clans-grid').addEventListener('click', event => {
        const card = event.target.closest('[data-open-clan]');
        if (card) openClan(card.dataset.openClan);
    });

    $('clans-grid').addEventListener('keydown', event => {
        if (
            (event.key === 'Enter' || event.key === ' ') &&
            event.target.matches('[data-open-clan]')
        ) {
            event.preventDefault();
            openClan(event.target.dataset.openClan);
        }
    });

    // Клики внутри карточки команды
    $('clan-modal').addEventListener('click', event => {
        if (event.target.closest('[data-close-modal]')) {
            closeModal();
            return;
        }

        const requestButton = event.target.closest('[data-request-action]');

        if (requestButton) {
            handleRequest(
                requestButton.dataset.requestId,
                requestButton.dataset.requestAction === 'accept'
            );
        }

        if (event.target.closest('#join-clan-button')) handleJoin();
        if (event.target.closest('#leave-clan-button')) handleLeave();
        if (event.target.closest('#transfer-captain-button')) handleTransfer();
        if (event.target.closest('#delete-clan-button')) handleDeleteClan();
	if (event.target.closest('#rename-clan-button')) handleRenameClan();

        // Выбор эмодзи
        const presetButton = event.target.closest('[data-clan-avatar-preset]');

        if (presetButton) {
            handlePresetEmblem(presetButton.dataset.clanAvatarPreset);
        }

        // Сброс эмблемы
        if (event.target.closest('#reset-clan-avatar-button')) {
            handleResetEmblem();
        }

        // Загрузка изображения
        if (event.target.closest('#upload-clan-avatar-button')) {
            $('clan-avatar-file')?.click();
        }
    });

    // Загрузка выбранного файла
    $('clan-modal-content').addEventListener('change', event => {
        if (event.target.id === 'clan-avatar-file') {
            handleAvatarUpload(event.target);
        }
    });

    // Создание команды
    $('clan-modal-content').addEventListener('submit', event => {
        if (event.target.id === 'create-clan-form') {
            event.preventDefault();
            handleCreate(event.target);
        }
    });

    // Закрытие модального окна клавишей Escape
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeModal();
    });
}



  async function init() {
    bindEvents();
    if (!db) {
      setStatus('SUPABASE НЕ ПОДКЛЮЧЁН. ПРОВЕРЬ ПОДКЛЮЧЕНИЕ js/supabase.js.', true);
      return;
    }
    const { data: { session } } = await db.auth.getSession();
    state.user = session?.user || null;
    await loadData();
// Автоматически открываем создание команды,
// если пользователь пришёл со страницы регистрации игры

const pageParams = new URLSearchParams(
    window.location.search
);

if (pageParams.get("create") === "1") {

    if (!state.user) {

        window.location.href = "account.html";

        return;

    }

    if (!state.myMembership) {

        showCreateForm();

    }

}
    db.auth.onAuthStateChange((_event, sessionNow) => {
      setTimeout(async () => {
        state.user = sessionNow?.user || null;
        await loadData();
      }, 0);
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
