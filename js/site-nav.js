
/* Единая навигация Rock'n'Rolla */
(() => {
    const links = [
        ["ГЛАВНАЯ", "index.html#home"],
        ["БЛИЖАЙШИЕ ИГРЫ", "index.html#games"],
        ["ПРОБНАЯ ИГРА", "index.html#quiz"],
        ["О НАС", "index.html#about"],
        ["НОВОСТИ", "news-public.html"],
        ["РЕЗУЛЬТАТЫ ПОСЛЕДНЕЙ ИГРЫ", "all-time.html"],
        ["ГАЛЕРЕЯ", "gallery.html"],
        ["КОМАНДЫ", "clans.html"],
        ["ДОСТИЖЕНИЯ", "my-achievements.html"]
    ];

    const headerInner = document.querySelector(".header-inner");

    if (headerInner) {
        const oldNav = headerInner.querySelector(".nav");
        const oldButton = headerInner.querySelector(".burger, .menu-toggle");

        // Скрываем старые элементы напрямую: у их CSS-селекторов
        // выше специфичность, чем у класса rnr-old-navigation-hidden.
        if (oldNav) oldNav.style.setProperty("display", "none", "important");
        if (oldButton) oldButton.style.setProperty("display", "none", "important");
    }

    // Общий контейнер двух кнопок
    const actions = document.createElement("div");
    actions.className = "rnr-header-actions";

    // Кнопка аккаунта
    const account = document.getElementById("accountNavLink");

    if (account) {
        account.classList.add("rnr-account-button");
        actions.appendChild(account);

        // Оформляем ссылку прямо из JavaScript. Это не зависит от того,
        // успел ли мобильный Safari применить внешний CSS-файл.
        const applyAccountStyle = () => {
            const isMobile = window.matchMedia && window.matchMedia("(max-width: 600px)").matches;
            const styles = {
                "display": "inline-flex",
                "align-items": "center",
                "justify-content": "center",
                "box-sizing": "border-box",
                "min-width": isMobile ? "0" : "145px",
                "min-height": isMobile ? "40px" : "44px",
                "padding": isMobile ? "0 9px" : "0 12px",
                "margin": "0",
                "background": "#ED471C",
                "background-color": "#ED471C",
                "color": "#FFFFFF",
                "-webkit-text-fill-color": "#FFFFFF",
                "border": "1px solid #ED471C",
                "border-radius": "9px",
                "font-family": "'Press Start 2P', monospace",
                "font-size": isMobile ? "7px" : "8px",
                "font-weight": "400",
                "line-height": "1.6",
                "text-align": "center",
                "text-decoration": "none",
                "text-transform": "uppercase",
                "white-space": "nowrap",
                "-webkit-appearance": "none",
                "appearance": "none",
                "opacity": "1",
                "cursor": "pointer",
                "box-shadow": "0 0 14px rgba(237, 71, 28, .25)"
            };

            Object.entries(styles).forEach(([property, value]) => {
                account.style.setProperty(property, value, "important");
            });
        };

        applyAccountStyle();
        window.addEventListener("resize", applyAccountStyle);

        account.addEventListener("mouseenter", () => {
            account.style.setProperty("background", "#ED471C", "important");
            account.style.setProperty("background-color", "#ED471C", "important");
            account.style.setProperty("color", "#FFFFFF", "important");
            account.style.setProperty("-webkit-text-fill-color", "#FFFFFF", "important");
            account.style.setProperty("border-color", "#ED471C", "important");
        });

        account.addEventListener("mouseleave", applyAccountStyle);
    } else {
        const accountLink = document.createElement("a");
        accountLink.href = "account.html?mode=register";
        accountLink.textContent = "ВОЙТИ";
        accountLink.className = "rnr-account-button";
        actions.appendChild(accountLink);
    }

    // Кнопка разделов
    const button = document.createElement("button");
    button.type = "button";
    button.className = "rnr-global-menu-button";
    button.innerHTML = `
        <span>РАЗДЕЛЫ</span>
        <span class="rnr-global-menu-arrow">▼</span>
    `;

    const panel = document.createElement("nav");
    panel.className = "rnr-global-menu-panel";
    panel.setAttribute("aria-label", "Разделы сайта");

    links.forEach(([label, href]) => {
        const link = document.createElement("a");
        link.href = href;
        link.textContent = label;
        panel.appendChild(link);
    });

    const contact = document.createElement("button");
    contact.type = "button";
    contact.className = "rnr-global-menu-contact";
    contact.textContent = "КОНТАКТЫ";

    contact.addEventListener("click", () => {
        closeMenu();

        const original = document.getElementById("contactsButton");
        if (original) original.click();
        else window.open("https://t.me/rnr_quiz", "_blank");
    });

    panel.appendChild(contact);

    function closeMenu() {
        panel.classList.remove("open");
        button.setAttribute("aria-expanded", "false");
    }

    button.addEventListener("click", () => {
        const opened = panel.classList.toggle("open");
        button.setAttribute("aria-expanded", String(opened));
    });

    panel.addEventListener("click", event => {
        if (event.target.closest("a")) closeMenu();
    });

    document.addEventListener("click", event => {
        if (!actions.contains(event.target) && !panel.contains(event.target)) {
            closeMenu();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeMenu();
    });

    actions.appendChild(button);

    const host = document.createElement("div");
    host.className = "rnr-global-menu-host";
    host.appendChild(actions);

    document.body.appendChild(panel);

    if (headerInner) {
        // Этот класс уже предусмотрен в style.css для адаптивной шапки.
        host.classList.add("in-header");
        headerInner.appendChild(host);
    } else {
        host.classList.add("floating");
        document.body.appendChild(host);
    }
})();
