/* ===== Rock'n'Rolla — achievements system with Supabase sync ===== */
(function () {
    "use strict";

    var STORAGE_KEY = "rnr_achievements_v1"; // Гостевая коллекция (старый ключ сохраняем)
    var ACCOUNT_CACHE_PREFIX = "rnr_achievements_account_v1_";
    var db = window.supabaseClient || null;
    var activeUserId = null;
    var authReady = !db;
    var resolveReady;
    window.RNRAchievementsReady = new Promise(function (resolve) { resolveReady = resolve; });

    function emptyState() {
    return {
        unlocked: [],
        unlockedAt: {},
        quizAttempts: 0,
        visitedPages: [],
        viewedPhotos: 0
    };
}

    
function cleanState(saved) {
    var result = emptyState();

    if (saved && typeof saved === "object") {
        result.unlocked = Array.isArray(saved.unlocked)
            ? Array.from(new Set(saved.unlocked))
            : [];

        result.unlockedAt = saved.unlockedAt && typeof saved.unlockedAt === "object"
            ? saved.unlockedAt
            : {};

        result.quizAttempts = Number(saved.quizAttempts) || 0;

        result.visitedPages = Array.isArray(saved.visitedPages)
            ? Array.from(new Set(saved.visitedPages))
            : [];

        result.viewedPhotos = Number(saved.viewedPhotos) || 0;
    }

    return result;
}


    function readStorage(key) {
        try { return cleanState(JSON.parse(localStorage.getItem(key))); }
        catch (error) { console.warn("Не удалось прочитать достижения:", error); return emptyState(); }
    }

    var guestState = readStorage(STORAGE_KEY);
    var state = guestState;
    var lastSynced = "";
    var switching = false;

    function writeStorage(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); }
        catch (error) { console.warn("Не удалось сохранить достижения:", error); }
    }

    function accountCacheKey(userId) { return ACCOUNT_CACHE_PREFIX + userId; }

    function syncToSupabase() {
        if (!db || !activeUserId) return;
        var ids = Array.from(new Set(state.unlocked));
        var signature = activeUserId + ":" + ids.slice().sort().join(",");
        if (signature === lastSynced) return;
        lastSynced = signature;
        db.rpc("sync_player_achievements", { p_achievement_ids: ids })
            .then(function (result) {
                if (result.error) {
                    lastSynced = "";
                    console.error("Не удалось синхронизировать достижения:", result.error.message);
                }
            })
            .catch(function (error) {
                lastSynced = "";
                console.error("Ошибка синхронизации достижений:", error);
            });
    }

    function saveState() {
        if (activeUserId) {
            writeStorage(accountCacheKey(activeUserId), state);
            syncToSupabase();
        } else {
            guestState = state;
            writeStorage(STORAGE_KEY, guestState);
        }
    }

    async function activateUser(user) {
        var nextId = user && user.id ? user.id : null;
        if (switching || nextId === activeUserId) return;
        switching = true;
        var previousId = activeUserId;
        activeUserId = null;

        if (!nextId) {
            state = guestState = readStorage(STORAGE_KEY);
            lastSynced = "";
            switching = false;
            return;
        }

        try {
            // Сначала загружаем достижения, уже сохранённые на сервере.
            var response = await db.from("player_achievements")
                .select("achievement_id")
                .eq("user_id", nextId);
            if (response.error) throw response.error;

            var serverIds = (response.data || []).map(function (row) { return row.achievement_id; });
            var cached = readStorage(accountCacheKey(nextId));
            var guestIds = guestState.unlocked.slice();
            // Достижения, добавленные сервером (например, за место команды),
            // показываем игроку при следующей загрузке сайта.
            var newlyReceivedIds = serverIds.filter(function (id) {
                return !cached.unlocked.includes(id) && !guestIds.includes(id);
            });

            var mergedUnlocked = Array.from(
    new Set(serverIds.concat(cached.unlocked, guestIds))
);

state = {
    unlocked: mergedUnlocked,
    unlockedAt: Object.assign(
        {},
        cached.unlockedAt,
        guestState.unlockedAt
    ),
    quizAttempts: Math.max(cached.quizAttempts, guestState.quizAttempts),
    visitedPages: Array.from(new Set(cached.visitedPages.concat(guestState.visitedPages))),
    viewedPhotos: Math.max(cached.viewedPhotos, guestState.viewedPhotos)
};
            activeUserId = nextId;
            writeStorage(accountCacheKey(nextId), state);
            lastSynced = "";
            syncToSupabase(); // В том числе переносит гостевые достижения в аккаунт.

            if (newlyReceivedIds.length) {
                var notifyNewAchievements = function () {
                    newlyReceivedIds.forEach(function (id, index) {
                        var achievement = getAchievement(id);
                        if (achievement) {
                            setTimeout(function () { showNotification(achievement); }, index * 5000);
                        }
                    });
                };
                if (document.readyState === "loading") {
                    document.addEventListener("DOMContentLoaded", notifyNewAchievements, { once: true });
                } else {
                    setTimeout(notifyNewAchievements, 300);
                }
            }
        } catch (error) {
            console.error("Не удалось загрузить достижения аккаунта:", error);
            // При ошибке сети не перезаписываем серверную коллекцию и не теряем гостевую.
            activeUserId = nextId;
            state = readStorage(accountCacheKey(nextId));
        } finally {
            switching = false;
        }
    }

    if (db && db.auth) {
        db.auth.onAuthStateChange(function (event, session) {
            if (["SIGNED_IN", "SIGNED_OUT", "TOKEN_REFRESHED", "USER_UPDATED", "INITIAL_SESSION"].includes(event)) {
                setTimeout(function () { activateUser(session && session.user ? session.user : null); }, 0);
            }
        });
        db.auth.getSession().then(function (result) {
            return activateUser(result.data && result.data.session ? result.data.session.user : null);
        }).catch(function (error) {
            console.warn("Не удалось определить аккаунт для достижений:", error);
        }).finally(function () {
            authReady = true;
            resolveReady();
        });
    } else {
        resolveReady();
    }

    function getAchievement(id) {
        return (window.RNR_ACHIEVEMENTS || []).find(function (item) { return item.id === id; });
    }

    function showNotification(achievement) {
        var old = document.querySelector(".rnr-achievement-notification");
        if (old) old.remove();
        var notification = document.createElement("div");
notification.className = "rnr-achievement-notification";
notification.setAttribute("role", "link");
notification.setAttribute("tabindex", "0");
notification.setAttribute("aria-label", "Открыть коллекцию достижений");
notification.style.cursor = "pointer";
        var image = document.createElement("img"); image.src = achievement.image; image.alt = achievement.title;
        var content = document.createElement("div"); content.className = "rnr-achievement-notification-content";
        var label = document.createElement("span"); label.textContent = "ДОСТИЖЕНИЕ ПОЛУЧЕНО";
        var title = document.createElement("strong"); title.textContent = achievement.title;
        content.appendChild(label); content.appendChild(title);
        notification.appendChild(image); notification.appendChild(content); document.body.appendChild(notification);
        requestAnimationFrame(function () { notification.classList.add("show"); });
        var soundFiles = { common: "sounds/achievement-common.mp3", rare: "sounds/achievement-rare.mp3", legendary: "sounds/achievement-legendary.mp3" };
        var sound = new Audio(soundFiles[achievement.rarity] || soundFiles.common);
        sound.volume = 0.6; sound.play().catch(function () {});
        setTimeout(function () { notification.classList.remove("show"); setTimeout(function () { notification.remove(); }, 400); }, 4500);
    }

    function unlock(id) {
    if (state.unlocked.includes(id)) return false;

    var achievement = getAchievement(id);
    if (!achievement) return false;

    state.unlocked.push(id);

    if (!state.unlockedAt) {
        state.unlockedAt = {};
    }

    state.unlockedAt[id] = Date.now();

    saveState();
    showNotification(achievement);
    checkSecretHunter();

    return true;
}

    function checkSecretHunter() {
        var secretIds = (window.RNR_ACHIEVEMENTS || []).filter(function (item) {
            return item.secret === true && item.id !== "secret_hunter";
        }).map(function (item) { return item.id; });
        if (secretIds.length && secretIds.every(function (id) { return state.unlocked.includes(id); })) unlock("secret_hunter");
    }

    function awardQuizResult(correct, total) {
        state.quizAttempts++; saveState();
        if (state.quizAttempts >= 1) unlock("first_token");
        if (state.quizAttempts >= 3) unlock("repeat_player");
        if (total > 0 && correct === total) unlock("absolute_hearing");
        if (total > 0 && correct === 0) unlock("all_wrong");
    }

    function trackPage() {
        var today = new Date();
        if (today.getMonth() === 5 && today.getDate() === 25) unlock("rnr_birthday");
        var path = window.location.pathname.split("/").pop().toLowerCase();
        var pageMap = { "": "home", "index.html": "home", "news-public.html": "news", "news-detail.html": "news-detail", "all-time.html": "results", "gallery.html": "gallery" };
        var page = pageMap[path];
        if (!page) return;
        if (!state.visitedPages.includes(page)) { state.visitedPages.push(page); saveState(); }
        var requiredPages = ["home", "news", "results", "gallery"];
        if (requiredPages.every(function (item) { return state.visitedPages.includes(item); })) unlock("researcher");
        if (page === "news-detail") unlock("news_reader");
    }

    function trackPhoto() {
        state.viewedPhotos++; saveState();
        if (state.viewedPhotos >= 1) unlock("photographer");
    }
    function trackContacts() { unlock("connected"); }
    function getAchievements() {
    return (window.RNR_ACHIEVEMENTS || []).map(function (item) {
        return Object.assign({}, item, {
            unlocked: state.unlocked.includes(item.id),
            unlockedAt: state.unlockedAt ? state.unlockedAt[item.id] || null : null
        });
    });
}
    function getProgress() { return { unlocked: state.unlocked.length, total: (window.RNR_ACHIEVEMENTS || []).length }; }

    window.RNRAchievements = {
        unlock: unlock,
        awardQuizResult: awardQuizResult,
        trackPage: trackPage,
        trackPhoto: trackPhoto,
        trackContacts: trackContacts,
        getAchievements: getAchievements,
        getProgress: getProgress,
        sync: syncToSupabase
    };

    document.addEventListener("DOMContentLoaded", async function () {
        await window.RNRAchievementsReady;
        trackPage();
        var konamiCode = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
        var konamiPosition = 0;
        document.addEventListener("keydown", function (event) {
            if (event.target.matches("input, textarea, select") || event.target.isContentEditable) return;
            var pressedKey = event.key.toLowerCase();
            if (pressedKey === konamiCode[konamiPosition]) konamiPosition++;
            else konamiPosition = pressedKey === konamiCode[0] ? 1 : 0;
            if (konamiPosition === konamiCode.length) { unlock("konami_code"); konamiPosition = 0; }
        });
        var contactsButton = document.getElementById("contactsButton");
        if (contactsButton) contactsButton.addEventListener("click", trackContacts);
        var gallery = document.querySelector("main");
        if (gallery && window.location.pathname.toLowerCase().includes("gallery")) {
            gallery.addEventListener("click", function (event) {
                if (event.target && event.target.tagName === "IMG") trackPhoto();
            });
        }
    });

// Переход на страницу достижений при нажатии на уведомление
document.addEventListener("click", function (event) {
    var notification = event.target.closest(
        ".rnr-achievement-notification"
    );

    if (!notification) return;

    window.location.href = "my-achievements.html";
});

document.addEventListener("keydown", function (event) {
    var notification = event.target.closest(
        ".rnr-achievement-notification"
    );

    if (!notification) return;

    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        window.location.href = "my-achievements.html";
    }
});
})();
