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

const bugReportScript = document.createElement("script");
bugReportScript.src = "js/bug-report.js?v=2";
bugReportScript.async = true;
document.head.appendChild(bugReportScript);

