document.addEventListener('DOMContentLoaded', async () => {
    const db = window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
    const $ = (id) => document.getElementById(id);
    if (!db) { $('account-message').textContent = 'Ошибка подключения Supabase.'; return; }

    const authSection = $('auth-section');
    const userSection = $('user-section');
    const authMessage = $('account-message');
    const userMessage = $('account-message-user');
    let currentUser = null;
    let currentSettings = null;
    let unlockedAchievements = [];
    let currentRole = null;

    const message = (target, text, error = false) => {
        target.textContent = text || '';
        target.style.color = error ? '#ff6262' : '#ffbd45';
    };

    function switchTab(register) {
        $('login-form').classList.toggle('account-hidden', register);
        $('register-form').classList.toggle('account-hidden', !register);
        $('login-tab').classList.toggle('active', !register);
        $('register-tab').classList.toggle('active', register);
        message(authMessage, '');
    }
    $('login-tab').addEventListener('click', () => switchTab(false));
    $('register-tab').addEventListener('click', () => switchTab(true));
    if (new URLSearchParams(window.location.search).get('mode') === 'register') {
        switchTab(true);
    }

    $('register-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const name = $('register-name').value.trim();
        const email = $('register-email').value.trim();
        const password = $('register-password').value;
        message(authMessage, 'Создаём аккаунт...');
        const { data, error } = await db.auth.signUp({
            email, password,
            options: {
                data: { display_name: name },
                emailRedirectTo: new URL('account.html', window.location.href).href
            }
        });
        if (error) return message(authMessage, error.message, true);
        $('register-form').reset();
        if (data.session) await updateAccount();
        else message(authMessage, 'Аккаунт создан! Проверь почту и подтверди регистрацию.');
    });

    
$('login-form').addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = $('login-email').value.trim();
    const password = $('login-password').value;

    message(authMessage, 'Выполняем вход...');

    const { error } = await db.auth.signInWithPassword({
        email,
        password
    });

    if (error) {
        const { data: banData, error: banError } =
            await db.functions.invoke('get-ban-reason', {
                body: { email }
            });

        if (!banError && banData?.banned) {
            authMessage.innerHTML = '';

            const title = document.createElement('strong');
            title.textContent = 'АККАУНТ ЗАБЛОКИРОВАН';

            const reason = document.createElement('p');
            reason.textContent = 'Причина: ' + banData.reason;

            const help = document.createElement('p');
            help.textContent =
                'Если вы считаете блокировку ошибочной, обратитесь к администрации Rock’n’Rolla.';

            authMessage.append(title, reason, help);
            authMessage.style.color = '#ff6262';

            return;
        }

        return message(
            authMessage,
            error.message,
            true
        );
    }

    $('login-form').reset();
    await updateAccount();
});


    async function ensureSettings(user) {
        const { error } = await db.from('player_settings').upsert({ user_id: user.id }, { onConflict: 'user_id', ignoreDuplicates: true });
        if (error) throw error;
        const { data, error: readError } = await db.from('player_settings').select('*').eq('user_id', user.id).single();
        if (readError) throw readError;
        currentSettings = data;
    }

   

    async function loadAchievements() {
        const { data, error } = await db.from('player_achievements').select('achievement_id,unlocked_at').eq('user_id', currentUser.id).order('unlocked_at', { ascending: false });
        if (error) throw error;
        unlockedAchievements = data || [];
        const unlockedIds = new Set(unlockedAchievements.map(x => x.achievement_id));
        const showcase = new Set(currentSettings.showcase_achievements || []);
        const catalog = window.RNR_ACHIEVEMENTS || [];
        const list = $('achievement-list');
        list.innerHTML = '';
        const earned = catalog.filter(item => unlockedIds.has(item.id));
        if (!earned.length) {
            list.innerHTML = '<p class="account-note">Пока нет достижений, сохранённых в аккаунте. Текущая коллекция браузера будет подключена к профилю следующим этапом.</p>';
            return;
        }
        earned.forEach(item => {
            const card = document.createElement('div');
            card.className = 'account-achievement';
            const img = document.createElement('img'); img.src = item.image; img.alt = item.title;
            const label = document.createElement('label'); label.textContent = item.title;
            const check = document.createElement('input'); check.type = 'checkbox'; check.value = item.id; check.checked = showcase.has(item.id); check.setAttribute('aria-label', 'Показывать достижение ' + item.title);
            card.append(img, label, check); list.appendChild(card);
        });
    }

    function renderAvatar(url) {
        if (url) { $('account-avatar').src = url; $('account-avatar').classList.remove('account-hidden'); $('account-avatar-placeholder').classList.add('account-hidden'); }
        else { $('account-avatar').classList.add('account-hidden'); $('account-avatar-placeholder').classList.remove('account-hidden'); }
    }

    async function updateAccount() {
        if (window.RNRAchievementsReady) await window.RNRAchievementsReady;
        const { data: { user }, error } = await db.auth.getUser();
        if (error || !user) {
            currentUser = null; currentSettings = null;
            authSection.classList.remove('account-hidden'); userSection.classList.add('account-hidden');
            $('my-public-link-top').classList.add('account-hidden');
            return;
        }
        currentUser = user;
        try {
            await ensureSettings(user);
            const { data: profile, error: profileError } = await db.from('profiles').select('display_name, role').eq('user_id', user.id).maybeSingle();
            if (profileError) throw profileError;
            currentRole = profile?.role || null;
            $('role-badge-setting').classList.toggle('account-hidden', !['owner', 'admin'].includes(currentRole));
            $('setting-role-badge').checked = currentSettings.show_role_badge !== false;
            $('user-display-name').textContent = profile?.display_name || user.user_metadata?.display_name || 'Игрок';
            $('user-email').textContent = user.email || '';
            renderAvatar(currentSettings.avatar_url);
	    $('profile-bio').value = currentSettings.bio || '';
$('bio-counter').textContent = $('profile-bio').value.length;
            $('setting-public').checked = currentSettings.is_public;
            $('setting-avatar').checked = currentSettings.show_avatar;
            $('setting-stats').checked = currentSettings.show_stats;
            $('setting-achievements').checked = currentSettings.show_achievements;
            const publicUrl = new URL('player.html?id=' + encodeURIComponent(user.id), window.location.href).href;
            $('my-public-link').href = publicUrl;
            $('my-public-link-top').href = publicUrl;
            $('public-profile-url').href = publicUrl;
            $('public-profile-url').textContent = publicUrl;
            $('public-profile-url').classList.toggle('account-hidden', !currentSettings.is_public);
            $('my-public-link-top').classList.remove('account-hidden');
            await loadAchievements();
            authSection.classList.add('account-hidden'); userSection.classList.remove('account-hidden');
            message(userMessage, '');
        } catch (err) {
            message(userMessage, 'Не удалось загрузить профиль: ' + (err.message || err), true);
            authSection.classList.add('account-hidden'); userSection.classList.remove('account-hidden');
        }
    }

    $('avatar-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!currentUser) return;
        const file = $('avatar-file').files[0];
        if (!file) return message(userMessage, 'Сначала выбери фотографию.', true);
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return message(userMessage, 'Разрешены только JPG, PNG и WebP.', true);
        if (file.size > 5 * 1024 * 1024) return message(userMessage, 'Файл больше 5 МБ.', true);
        message(userMessage, 'Загружаем фотографию...');
        const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
        const path = `${currentUser.id}/avatar-${Date.now()}.${ext}`;
        const { error: uploadError } = await db.storage.from('player-avatars').upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) return message(userMessage, uploadError.message, true);
        const { data: urlData } = db.storage.from('player-avatars').getPublicUrl(path);
        const oldUrl = currentSettings.avatar_url;
        const { error: saveError } = await db.from('player_settings').update({ avatar_url: urlData.publicUrl, updated_at: new Date().toISOString() }).eq('user_id', currentUser.id);
        if (saveError) return message(userMessage, 'Фото загружено, но не удалось сохранить ссылку: ' + saveError.message, true);
        currentSettings.avatar_url = urlData.publicUrl;
        renderAvatar(urlData.publicUrl); $('avatar-file').value = '';
        // Старый файл удаляем только если он принадлежит папке этого пользователя.
        if (oldUrl) {
            try {
                const marker = '/player-avatars/'; const index = oldUrl.indexOf(marker);
                if (index >= 0) {
                    const oldPath = decodeURIComponent(oldUrl.slice(index + marker.length).split('?')[0]);
                    if (oldPath.startsWith(currentUser.id + '/')) await db.storage.from('player-avatars').remove([oldPath]);
                }
            } catch (_) {}
        }
        message(userMessage, 'Фотография профиля обновлена!');
    });

    $('save-settings').addEventListener('click', async () => {
        if (!currentUser) return;
        const values = {
            is_public: $('setting-public').checked,
            show_avatar: $('setting-avatar').checked,
            show_stats: $('setting-stats').checked,
            show_achievements: $('setting-achievements').checked,
            show_role_badge: ['owner', 'admin'].includes(currentRole)
                ? $('setting-role-badge').checked
                : currentSettings.show_role_badge,
            updated_at: new Date().toISOString()
        };
        message(userMessage, 'Сохраняем настройки...');
        const { error } = await db.from('player_settings').update(values).eq('user_id', currentUser.id);
        if (error) return message(userMessage, error.message, true);
        Object.assign(currentSettings, values);
        const publicUrl = $('my-public-link').href;
        $('public-profile-url').classList.toggle('account-hidden', !values.is_public);
        message(userMessage, 'Настройки приватности сохранены.');
    });

    $('save-showcase').addEventListener('click', async () => {
        if (!currentUser) return;
        const selected = Array.from($('achievement-list').querySelectorAll('input[type=checkbox]:checked')).map(x => x.value);
        const earned = new Set(unlockedAchievements.map(x => x.achievement_id));
        if (selected.some(id => !earned.has(id))) return message(userMessage, 'Можно выбрать только полученные достижения.', true);
        const { error } = await db.from('player_settings').update({ showcase_achievements: selected, updated_at: new Date().toISOString() }).eq('user_id', currentUser.id);
        if (error) return message(userMessage, error.message, true);
        currentSettings.showcase_achievements = selected;
        message(userMessage, 'Витрина достижений сохранена!');
    });

// Счётчик символов описания профиля
$('profile-bio').addEventListener('input', () => {
    $('bio-counter').textContent = $('profile-bio').value.length;
});

// Сохранение описания профиля
$('save-bio').addEventListener('click', async () => {
    if (!currentUser) return;

    const bio = $('profile-bio').value.trim();

    if (bio.length > 300) {
        return message(userMessage, 'Описание не должно превышать 300 символов.', true);
    }

    const button = $('save-bio');
    button.disabled = true;
    button.textContent = 'СОХРАНЯЕМ...';

    message(userMessage, 'Сохраняем описание...');

    const { error } = await db
        .from('player_settings')
        .update({
            bio: bio,
            updated_at: new Date().toISOString()
        })
        .eq('user_id', currentUser.id);

    button.disabled = false;
    button.textContent = 'СОХРАНИТЬ ОПИСАНИЕ';

    if (error) {
        return message(userMessage, 'Не удалось сохранить описание: ' + error.message, true);
    }

    currentSettings.bio = bio;
    message(userMessage, 'Описание профиля сохранено!');
});

    $('logout-button').addEventListener('click', async () => {
        const { error } = await db.auth.signOut();
        if (error) return message(userMessage, error.message, true);
        userSection.classList.add('account-hidden'); authSection.classList.remove('account-hidden');
        switchTab(false); message(authMessage, 'Ты вышел из аккаунта.');
    });

    await updateAccount();
    db.auth.onAuthStateChange((event) => { if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED') setTimeout(updateAccount, 0); });
});
