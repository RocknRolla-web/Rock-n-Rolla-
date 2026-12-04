// Получаем команду текущего пользователя
// Работает для капитана и обычного участника

async function getRegistrationTeam() {

    const { data: authData, error: authError } =
        await supabaseClient.auth.getUser();

    if (authError) throw authError;

    const user = authData?.user;

    if (!user) return null;


    // Проверяем членство пользователя

    const { data: membership, error: membershipError } =
        await supabaseClient
            .from("clan_members")
            .select("clan_id, role")
            .eq("user_id", user.id)
            .is("left_at", null)
            .maybeSingle();

    if (membershipError) throw membershipError;


    // Загружаем команду

    let clanQuery = supabaseClient
        .from("clans")
        .select("id, name, captain_id");

    if (membership?.clan_id) {

        clanQuery = clanQuery.eq("id", membership.clan_id);

    } else {

        // Запасной вариант для капитана

        clanQuery = clanQuery.eq("captain_id", user.id);

    }

    const { data: clan, error: clanError } =
        await clanQuery.maybeSingle();

    if (clanError) throw clanError;

    if (!clan) return null;


    // Загружаем состав команды

    const { data: members, error: membersError } =
        await supabaseClient
            .from("clan_members")
            .select("user_id, role, joined_at")
            .eq("clan_id", clan.id)
            .is("left_at", null)
            .order("joined_at", { ascending: true });

    if (membersError) throw membersError;


    const activeMembers = [...(members || [])];


    // Добавляем капитана, если его нет в списке участников

    if (!activeMembers.some(member =>
        member.user_id === clan.captain_id
    )) {
        activeMembers.unshift({
            user_id: clan.captain_id,
            role: "captain"
        });
    }


    // Загружаем профили участников

    const memberIds = [
        ...new Set(activeMembers.map(member => member.user_id))
    ];

    const { data: profiles, error: profilesError } =
        await supabaseClient
            .from("profiles")
            .select("user_id, display_name")
            .in("user_id", memberIds);

    if (profilesError) throw profilesError;


    const profileMap = {};

    (profiles || []).forEach(profile => {
        profileMap[profile.user_id] =
            profile.display_name || "Игрок";
    });


    const submitterName =
        profileMap[user.id] ||
        user.user_metadata?.display_name ||
        user.email ||
        "Участник команды";


    // Возвращаем данные команды

    return {

        id: clan.id,

        name: clan.name,

        captain_id: clan.captain_id,

        captain_name:
            profileMap[clan.captain_id] || "Капитан",

        submitted_by_id: user.id,

        submitted_by_name: submitterName,

        members: activeMembers.map(member => ({
            user_id: member.user_id,
            name: profileMap[member.user_id] || "Игрок"
        }))

    };
}


// Стили окна регистрации

function addRegistrationStyles() {
    if (document.getElementById("registration-styles")) return;

    const style = document.createElement("style");
    style.id = "registration-styles";

    style.textContent = `
        .registration-overlay {
            position: fixed;
            inset: 0;
            z-index: 99999;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(0, 0, 0, .88);
            backdrop-filter: blur(8px);
        }

        .registration-modal {
            width: 100%;
            max-width: 520px;
            max-height: 90vh;
            overflow-y: auto;
            padding: 28px;
            background: #111;
            color: #fff;
            border: 2px solid #ffb000;
            box-shadow: 0 0 30px rgba(255, 176, 0, .2);
            font-family: inherit;
        }

        .registration-modal h2 {
            margin: 0 0 12px;
            color: #ffb000;
            font-size: 22px;
        }

        .registration-modal p {
            color: #ccc;
            line-height: 1.5;
        }

        .registration-team-name {
            margin: 18px 0;
            padding: 14px;
            border: 1px solid #444;
            color: #ffb000;
            font-weight: bold;
        }

        .registration-members {
            margin: 12px 0 20px;
            padding: 0;
            list-style: none;
        }

        .registration-members li {
            padding: 9px 12px;
            margin-bottom: 6px;
            background: #1d1d1d;
            border-left: 3px solid #ffb000;
        }

        .registration-modal label {
            display: block;
            margin: 18px 0 8px;
            color: #ffb000;
            font-size: 12px;
        }

        .registration-modal textarea,
        .registration-modal input {
            box-sizing: border-box;
            width: 100%;
            min-height: 90px;
            padding: 12px;
            resize: vertical;
            background: #080808;
            color: #fff;
            border: 1px solid #555;
            font: inherit;
        }

        .registration-actions {
            display: flex;
            gap: 10px;
            margin-top: 20px;
        }

        .registration-actions button {
            flex: 1;
            min-width: 0;
            padding: 13px 10px;
            border: 1px solid #ffb000;
            cursor: pointer;
            font: inherit;
            font-weight: bold;
        }

        .registration-submit {
            background: #ffb000;
            color: #000;
        }

        .registration-close {
            background: transparent;
            color: #ffb000;
        }

        .registration-actions button:disabled {
            opacity: .5;
            cursor: not-allowed;
        }

        .registration-message {
            margin-top: 15px;
            line-height: 1.5;
        }

        .registration-message.success {
            color: #7dff9b;
        }

        .registration-message.error {
            color: #ff7777;
        }

        @media (max-width: 480px) {
            .registration-modal {
                padding: 20px;
            }

            .registration-modal h2 {
                font-size: 18px;
            }

            .registration-actions {
                flex-direction: column;
            }
        }
    `;

    document.head.appendChild(style);
}


// Окно для пользователя без команды

function openNoTeamModal() {

    addRegistrationStyles();

    document.querySelector(".registration-overlay")?.remove();

    const overlay = document.createElement("div");
    overlay.className = "registration-overlay";

    const modal = document.createElement("div");
    modal.className = "registration-modal";


    const title = document.createElement("h2");

    title.textContent = "ТЫ ПОКА НЕ В КОМАНДЕ";


    const description = document.createElement("p");

    description.textContent =
        "Для регистрации на игру нужно состоять в команде. Ты можешь создать собственную команду или найти существующую и отправить заявку на вступление.";


    const actions = document.createElement("div");

    actions.className = "registration-actions";


    // Создание команды

    const createButton = document.createElement("button");

    createButton.className = "registration-submit";

    createButton.type = "button";

    createButton.textContent = "СОЗДАТЬ КОМАНДУ";

    createButton.addEventListener("click", () => {

        window.location.href = "clans.html?create=1";

    });


    // Поиск существующей команды

    const findButton = document.createElement("button");

    findButton.className = "registration-close";

    findButton.type = "button";

    findButton.textContent = "НАЙТИ КОМАНДУ";

    findButton.addEventListener("click", () => {

        window.location.href = "clans.html";

    });


    // Закрытие окна

    const closeButton = document.createElement("button");

    closeButton.className = "registration-close";

    closeButton.type = "button";

    closeButton.textContent = "ЗАКРЫТЬ";


    function closeModal() {

        overlay.remove();

        document.body.style.overflow = "";

    }

    closeButton.addEventListener("click", closeModal);


    actions.append(
        createButton,
        findButton,
        closeButton
    );

    modal.append(
        title,
        description,
        actions
    );

    overlay.appendChild(modal);

    document.body.appendChild(overlay);


    overlay.addEventListener("click", event => {

        if (event.target === overlay) {
            closeModal();
        }

    });

    document.body.style.overflow = "hidden";

}


// Открываем окно регистрации

function openRegistrationModal(event, team) {
    addRegistrationStyles();

    document.querySelector(".registration-overlay")?.remove();

    const overlay = document.createElement("div");
    overlay.className = "registration-overlay";

    const modal = document.createElement("div");
    modal.className = "registration-modal";

    const title = document.createElement("h2");
    title.textContent = "РЕГИСТРАЦИЯ НА ИГРУ";

    const subtitle = document.createElement("p");
    subtitle.textContent = event.title || "Мероприятие";

    const teamName = document.createElement("div");
    teamName.className = "registration-team-name";
    teamName.textContent = "КОМАНДА: " + team.name;

    const membersTitle = document.createElement("p");
    membersTitle.textContent = "СОСТАВ КОМАНДЫ:";

    const membersList = document.createElement("ul");
    membersList.className = "registration-members";

    team.members.forEach(member => {
        const li = document.createElement("li");
        li.textContent = member.name;
        membersList.appendChild(li);
    });


    // Обязательный контакт для связи

    const contactLabel = document.createElement("label");
    contactLabel.textContent =
        "АКТУАЛЬНЫЙ КОНТАКТ ДЛЯ СВЯЗИ (ДЛЯ ПОДТВЕРЖДЕНИЯ УЧАСТИЯ) *";

    const contactInput = document.createElement("input");
    contactInput.type = "text";
    contactInput.maxLength = 200;
    contactInput.required = true;
    contactInput.placeholder = "Telegram: @username или номер телефона";
    contactInput.autocomplete = "off";

    contactLabel.appendChild(contactInput);


    const label = document.createElement("label");
    label.textContent = "КОММЕНТАРИЙ К ЗАЯВКЕ (НЕОБЯЗАТЕЛЬНО)";

    const textarea = document.createElement("textarea");
    textarea.maxLength = 500;
    textarea.placeholder =
        "Например, пожелания или дополнительная информация...";

    label.appendChild(textarea);


    const message = document.createElement("div");
    message.className = "registration-message";

    const actions = document.createElement("div");
    actions.className = "registration-actions";

    const submit = document.createElement("button");
    submit.className = "registration-submit";
    submit.textContent = "ОТПРАВИТЬ ЗАЯВКУ";

    const close = document.createElement("button");
    close.className = "registration-close";
    close.textContent = "ЗАКРЫТЬ";


    actions.append(submit, close);

    modal.append(
        title,
        subtitle,
        teamName,
        membersTitle,
        membersList,
        contactLabel,
        label,
        actions,
        message
    );

    overlay.appendChild(modal);
    document.body.appendChild(overlay);


    function closeModal() {
        overlay.remove();
        document.body.style.overflow = "";
    }

    close.addEventListener("click", closeModal);

    overlay.addEventListener("click", e => {
        if (e.target === overlay) closeModal();
    });

    document.body.style.overflow = "hidden";


    submit.addEventListener("click", async () => {

        const contact = contactInput.value.trim();

        if (!contact) {
            message.className = "registration-message error";
            message.textContent = "Укажи актуальный контакт для связи.";
            contactInput.focus();
            return;
        }

        submit.disabled = true;
        close.disabled = true;
        submit.textContent = "ОТПРАВЛЯЕМ...";
        message.textContent = "";

        let error = null;
        let notificationWarning = false;

        try {

            const { data: authData, error: authError } =
                await supabaseClient.auth.getUser();

            if (authError) throw authError;

            if (
                !authData?.user ||
                authData.user.id !== team.submitted_by_id
            ) {
                throw new Error(
                    "Не удалось подтвердить аккаунт. Обнови страницу и попробуй снова."
                );
            }


            const registration = {

                event_id: event.id,

                clan_id: team.id,

                clan_name: team.name,

                // Настоящий капитан команды
                captain_id: team.captain_id,

                captain_name: team.captain_name,

                // Кто фактически отправил заявку
                submitted_by: authData.user.id,

                submitted_by_name: team.submitted_by_name,

                contact: contact,

                team_members: team.members.map(member => ({
                    user_id: member.user_id,
                    display_name: member.name
                })),

                status: "pending",

                comment: textarea.value.trim() || null

            };


            // Сохраняем заявку и получаем её ID

            const { data: insertedRegistration, error: insertError } =
                await supabaseClient
                    .from("event_registrations")
                    .insert(registration)
                    .select("id")
                    .single();

            if (insertError) throw insertError;


            // Уведомляем администрацию в Telegram.
            // Ошибка уведомления не отменяет уже сохранённую заявку.

            try {

                const { data: notifyData, error: notifyError } =
                    await supabaseClient.functions.invoke("game-bot-notify", {
                        body: {
                            registration_id: insertedRegistration.id
                        }
                    });

                if (notifyError || !notifyData?.success) {

                    console.error(
                        "Ошибка отправки заявки в Telegram:",
                        notifyError || notifyData
                    );

                    notificationWarning = true;
                }

            } catch (notifyError) {

                console.error(
                    "Не удалось вызвать game-bot-notify:",
                    notifyError
                );

                notificationWarning = true;
            }

        } catch (submitError) {

            error = submitError;

        }


        console.log("Результат регистрации:", error);

        if (error) {

            message.className = "registration-message error";

            message.textContent =
                error.message || "Не удалось отправить заявку.";

            submit.disabled = false;
            close.disabled = false;

            submit.textContent = "ПОПРОБОВАТЬ СНОВА";

            return;
        }


        message.className = "registration-message success";

        message.textContent = notificationWarning
            ? "ЗАЯВКА СОХРАНЕНА, НО УВЕДОМЛЕНИЕ АДМИНИСТРАЦИИ НЕ ОТПРАВЛЕНО. Сообщи об этом администрации."
            : "ЗАЯВКА УСПЕШНО ОТПРАВЛЕНА! Ожидай подтверждения от администрации.";

        submit.textContent = "ЗАЯВКА ОТПРАВЛЕНА";

    });

}



// Загрузка публичных мероприятий

async function loadPublicEvents() {
    const container = document.getElementById("gamesGrid");

    if (!container) return;

    try {

        const { data: allEvents, error } = await supabaseClient
            .from("events")
            .select("*")
            .eq("is_published", true)
            .order("event_date", { ascending: true });

        if (error) throw error;


        // Получаем только агрегированное количество принятых команд по каждой игре.
        // Представление отдаёт только event_id и число команд, без личных данных заявок.

        const confirmedTeamsByEvent = new Map();
        let confirmedCountsAvailable = false;

        const { data: registrationCounts, error: countsError } =
            await supabaseClient
                .from("public_event_registration_counts")
                .select("event_id, confirmed_teams");

        if (countsError) {

            // Не ломаем карточки мероприятий, если представление ещё не создано
            // или публичному API пока не выданы права на чтение.

            console.warn(
                "Не удалось загрузить счётчики принятых команд:",
                countsError
            );

        } else {

            confirmedCountsAvailable = true;

            (registrationCounts || []).forEach(item => {
                confirmedTeamsByEvent.set(
                    item.event_id,
                    Number(item.confirmed_teams) || 0
                );
            });

        }


        const now = new Date();


        // Оставляем прошедшие игры до полуночи следующего дня по Минску

        const events = (allEvents || []).filter(event => {

            const date = new Date(event.event_date);

            const parts = new Intl.DateTimeFormat("en-GB", {
                timeZone: "Europe/Minsk",
                year: "numeric",
                month: "2-digit",
                day: "2-digit"
            }).formatToParts(date);

            const year = Number(
                parts.find(p => p.type === "year").value
            );

            const month = Number(
                parts.find(p => p.type === "month").value
            );

            const day = Number(
                parts.find(p => p.type === "day").value
            );

            const nextMidnight =
                Date.UTC(year, month - 1, day + 1) -
                3 * 60 * 60 * 1000;

            return now.getTime() < nextMidnight;

        });


        container.innerHTML = "";

        if (events.length === 0) {

            container.innerHTML =
                "<p>ПОКА НЕТ БЛИЖАЙШИХ ИГР. СЛЕДИТЕ ЗА ОБНОВЛЕНИЯМИ!</p>";

            return;
        }


        events.forEach(event => {

            const date = new Date(event.event_date);

            const formattedDate = new Intl.DateTimeFormat("ru-RU", {
                weekday: "short",
                day: "numeric",
                month: "long",
                timeZone: "Europe/Minsk"
            }).format(date).toUpperCase();

            const formattedTime = new Intl.DateTimeFormat("ru-RU", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Europe/Minsk"
            }).format(date);


            const card = document.createElement("article");
            card.className = "game-card";

            const thumb = document.createElement("div");
            thumb.className = "thumb";

            const img = document.createElement("img");
            img.src = event.cover_image_url || "images/game1.jpg";
            img.alt = event.title || "Мероприятие";
            img.loading = "lazy";

            thumb.appendChild(img);


            const body = document.createElement("div");
            body.className = "game-body";

            const tag = document.createElement("span");
            tag.className = "tag";

            const title = document.createElement("h3");
            title.textContent = event.title || "Новое мероприятие";

            const description = document.createElement("p");
            description.textContent = event.description || "";

            const meta = document.createElement("ul");
            meta.className = "meta";


            function addMeta(label, value) {

                if (!value) return;

                const li = document.createElement("li");
                const b = document.createElement("b");
                const span = document.createElement("span");

                b.textContent = label;
                span.textContent = value;

                li.append(b, span);

                meta.appendChild(li);
            }


            addMeta("ДАТА", formattedDate);
            addMeta("МЕСТО", event.location);
            addMeta("ВРЕМЯ", formattedTime);


            if (confirmedCountsAvailable) {

                const acceptedTeams =
                    confirmedTeamsByEvent.get(event.id) || 0;

                addMeta(
                    "ПРИНЯТО КОМАНД",
                    String(acceptedTeams)
                );

            }


            body.append(tag, title);

            if (event.description) {
                body.appendChild(description);
            }

            body.appendChild(meta);


            // Кнопка регистрации команды

            const registerButton = document.createElement("button");

            registerButton.className = "btn btn-primary";

            registerButton.textContent = "ЗАРЕГИСТРИРОВАТЬ КОМАНДУ";


            registerButton.addEventListener("click", async () => {

                registerButton.disabled = true;

                registerButton.textContent = "ЗАГРУЖАЕМ КОМАНДУ...";

                try {

                    const { data: { user }, error: authError } =
                        await supabaseClient.auth.getUser();

                    if (authError || !user) {

                        window.location.href = "account.html";

                        return;
                    }


                    const team = await getRegistrationTeam();

                    if (!team) {

                        openNoTeamModal();

                        return;

                    }


                    openRegistrationModal(event, team);

                } catch (error) {

                    console.error(
                        "Ошибка открытия регистрации:",
                        error
                    );

                    alert("Не удалось загрузить данные команды.");

                } finally {

                    registerButton.disabled = false;

                    registerButton.textContent =
                        "ЗАРЕГИСТРИРОВАТЬ КОМАНДУ";

                }

            });


            body.appendChild(registerButton);

            card.append(thumb, body);

            container.appendChild(card);

        });

    } catch (error) {

        console.error("Ошибка загрузки мероприятий:", error);

        container.innerHTML =
            "<p>НЕ УДАЛОСЬ ЗАГРУЗИТЬ МЕРОПРИЯТИЯ.</p>";

    }
}


document.addEventListener("DOMContentLoaded", loadPublicEvents);



// Загрузка Зала славы

async function loadPublicFame() {
    const container = document.getElementById("fameGrid");

    if (!container) return;

    try {

        const { data, error } = await supabaseClient
            .from("hall_of_fame")
            .select("*")
            .eq("is_published", true)
            .order("display_order", { ascending: true })
            .limit(4);

        if (error) throw error;


        container.replaceChildren();

        if (!data || data.length === 0) {

            container.textContent =
                "ПОКА НЕТ ОПУБЛИКОВАННЫХ ПОБЕДИТЕЛЕЙ.";

            return;
        }


        data.forEach((winner, index) => {

            const card = document.createElement("article");
            card.className = "fame-card";

            const rank = document.createElement("div");
            rank.className = "rank";

            rank.textContent =
                "#" + String(index + 1).padStart(2, "0");


            const thumb = document.createElement("div");
            thumb.className = "thumb square";

            const img = document.createElement("img");

            img.src = winner.photo_url || "images/winner1.jpg";

            img.alt = winner.winner_name || "Победитель";

            img.loading = "lazy";

            thumb.appendChild(img);


            const title = document.createElement("h3");

            title.textContent =
                winner.winner_name ||
                winner.title ||
                "ПОБЕДИТЕЛЬ";


            const score = document.createElement("p");

            score.className = "score";

            score.textContent =
                "HIGH SCORE • " + (winner.score ?? 0) + " PTS";


            card.append(rank, thumb, title, score);


            if (winner.description) {

                const description = document.createElement("p");

                description.textContent = winner.description;

                card.appendChild(description);

            }


            container.appendChild(card);

        });

    } catch (error) {

        console.error("Ошибка загрузки Hall of Fame:", error);

        container.textContent =
            "НЕ УДАЛОСЬ ЗАГРУЗИТЬ ПОБЕДИТЕЛЕЙ.";

    }
}


document.addEventListener("DOMContentLoaded", loadPublicFame);
