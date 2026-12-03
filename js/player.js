document.addEventListener('DOMContentLoaded', async () => {
    const db = window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
    const root = document.getElementById('player-content');
    const userId = new URLSearchParams(window.location.search).get('id');
    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    if (!db) { root.innerHTML = '<div class="player-empty">Не удалось подключиться к серверу.</div>'; return; }
    if (!userId) { root.innerHTML = '<div class="player-empty">Не указан профиль игрока.</div>'; return; }
    const { data, error } = await db.rpc('get_public_player_profile', { p_user_id: userId });
    if (error) { root.innerHTML = '<div class="player-empty">Не удалось загрузить профиль: ' + escapeHtml(error.message) + '</div>'; return; }
    const profile = Array.isArray(data) ? data[0] : data;
    if (!profile) { root.innerHTML = '<div class="player-empty">Этот профиль закрыт или не существует.</div>'; return; }
// Загружаем описание публичного профиля
const { data: bioData, error: bioError } = await db.rpc(
    'get_public_player_bio',
    { p_user_id: userId }
);

if (bioError) {
    console.warn('Не удалось загрузить описание профиля:', bioError.message);
}

const bio = typeof bioData === 'string' ? bioData.trim() : '';

    const { data: roleBadges, error: roleBadgeError } = await db.rpc(
        'get_public_role_badges',
        { p_user_ids: [userId] }
    );
    if (roleBadgeError) console.warn('Не удалось загрузить статусный тег:', roleBadgeError.message);
    const visibleRole = roleBadges?.[0]?.role || null;
    const roleBadge = visibleRole
        ? `<span class="rnr-role-badge ${visibleRole === 'owner' ? 'owner' : 'admin'}">${visibleRole === 'owner' ? '[OWNER]' : '[ADMIN]'}</span>`
        : '';
    const catalog = window.RNR_ACHIEVEMENTS || [];
    const selected = new Set(profile.showcase_achievements || []);
    const achievements = catalog.filter(item => selected.has(item.id));
    const avatar = profile.show_avatar && profile.avatar_url
        ? `<img class="player-avatar" src="${escapeHtml(profile.avatar_url)}" alt="Фото игрока">`
        : `<div class="player-avatar" style="display:grid;place-items:center;color:#ff8a00;font-size:3rem">?</div>`;
    let html = `
    <div class="player-hero">
        ${avatar}
        <div>
            <h1 class="player-name">
                ${escapeHtml(profile.display_name || 'Игрок Rock’n’Rolla')}${roleBadge}
            </h1>
            <p class="player-label">Профиль игрока Rock'n'Rolla</p>
            ${bio ? `
                <p class="player-bio" style="
                    margin: 10px 0 0;
                    color: #ccc;
                    line-height: 1.6;
                    white-space: pre-wrap;
                    max-width: 600px;
                ">${escapeHtml(bio)}</p>
            ` : ''}
        </div>
    </div>
`;
    
    if (profile.show_achievements) {
        html += '<section class="player-section"><h2>ВИТРИНА ДОСТИЖЕНИЙ</h2>';
        if (achievements.length) {
            html += '<div class="account-achievements">' + achievements.map(item => `<div class="account-achievement"><img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}"><label>${escapeHtml(item.title)}</label></div>`).join('') + '</div>';
        } else html += '<p class="account-note">Игрок пока не добавил достижения в витрину.</p>';
        html += '</section>';
    }
    root.innerHTML = html;
});
