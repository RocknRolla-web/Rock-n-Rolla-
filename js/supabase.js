console.log("ЗАГРУЖЕН НОВЫЙ SUPABASE.JS");

(() => {
    const SUPABASE_URL = "https://wtrvratukpvzvmaqzgyv.supabase.co";
    const SUPABASE_KEY = "sb_publishable_tGWlK720kTiuplk2SadyzQ_n3RnEpvf";

    if (!window.supabase) {
        console.error("Supabase: библиотека не загружена!");
        return;
    }

    window.supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_KEY
    );

    console.log("Supabase подключён:", !!window.supabaseClient);
})();

// Загружаем форму ошибок только на главной странице
const currentPath = window.location.pathname;

const isMainPage =
    currentPath === "/" ||
    currentPath.endsWith("/Rock-n-Rolla-/") ||
    currentPath.endsWith("/Rock-n-Rolla-/index.html");

if (isMainPage) {
    const bugReportScript = document.createElement("script");
    bugReportScript.src = "js/bug-report.js?v=5";
    bugReportScript.async = true;
    document.head.appendChild(bugReportScript);
}
