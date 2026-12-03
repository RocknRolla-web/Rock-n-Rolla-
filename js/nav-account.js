// Кнопка аккаунта в главном меню Rock'n'Rolla
document.addEventListener('DOMContentLoaded', async () => {
    const link = document.getElementById('accountNavLink');
    const db = window.supabaseClient;
    if (!link) return;

    function renderAccountLink(user) {
        if (user) {
            link.textContent = 'МОЙ ПРОФИЛЬ';
            link.href = 'account.html';
            link.setAttribute('aria-label', 'Открыть мой профиль');
        } else {
            link.textContent = 'РЕГИСТРАЦИЯ';
            link.href = 'account.html?mode=register';
            link.setAttribute('aria-label', 'Зарегистрироваться');
        }
    }

    // Пока проверяется сессия, ссылка уже ведёт на регистрацию.
    renderAccountLink(null);
    if (!db || !db.auth) return;

    const { data, error } = await db.auth.getSession();
    if (!error) renderAccountLink(data?.session?.user || null);

    db.auth.onAuthStateChange((_event, session) => {
        renderAccountLink(session?.user || null);
    });
});
