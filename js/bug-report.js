
(() => {
    if (document.getElementById("rnr-bug-section")) return;

    const style = document.createElement("style");

    style.textContent = `
        #rnr-bug-section {
            padding: 45px 20px;
            text-align: center;
        }

        #rnr-bug-section .bug-inner {
            max-width: 720px;
            margin: auto;
            padding: 35px 25px;
            background: #151515;
            border: 1px solid #ED471C;
            border-radius: 12px;
            box-shadow: 0 0 25px #ED471C18;
        }

        #rnr-bug-section h2 {
            color: #F6CF66;
            font-family: 'Press Start 2P', monospace;
            font-size: clamp(12px, 2vw, 17px);
            line-height: 1.8;
        }

        #rnr-bug-section p {
            color: #ccc;
            font-family: Inter, sans-serif;
            line-height: 1.7;
            margin: 18px 0;
        }

        #rnr-bug-open {
            padding: 15px 22px;
            background: #ED471C;
            color: white;
            border: 1px solid #F6CF66;
            border-radius: 7px;
            font-family: 'Press Start 2P', monospace;
            font-size: 9px;
            line-height: 1.8;
            cursor: pointer;
        }

        #rnr-bug-open:hover {
            background: #c93815;
        }

        #rnr-bug-overlay {
            display: none;
            position: fixed;
            inset: 0;
            z-index: 99999;
            background: #000c;
            justify-content: center;
            align-items: center;
            padding: 15px;
        }

        #rnr-bug-modal {
            position: relative;
            width: 100%;
            max-width: 470px;
            max-height: 90vh;
            overflow-y: auto;
            box-sizing: border-box;
            padding: 28px;
            background: #171717;
            border: 1px solid #F6CF66;
            border-radius: 10px;
            color: white;
            font-family: Inter, sans-serif;
        }

        #rnr-bug-modal h2 {
            color: #F6CF66;
            font-size: 19px;
            margin-top: 0;
        }

        #rnr-bug-modal label {
            display: block;
            margin: 17px 0 7px;
            font-size: 13px;
            font-weight: bold;
        }

        #rnr-bug-modal input,
        #rnr-bug-modal select,
        #rnr-bug-modal textarea {
            display: block;
            width: 100%;
            box-sizing: border-box;
            padding: 12px;
            background: #242424;
            color: white;
            border: 1px solid #555;
            border-radius: 6px;
            font: inherit;
        }

        #rnr-bug-modal textarea {
            min-height: 110px;
            resize: vertical;
        }

        #rnr-bug-send {
            width: 100%;
            margin-top: 20px;
            padding: 14px;
            background: #ED471C;
            color: white;
            border: 0;
            border-radius: 6px;
            font-weight: bold;
            cursor: pointer;
        }

        #rnr-bug-send:disabled {
            opacity: .6;
        }

        #rnr-bug-close {
            position: absolute;
            right: 15px;
            top: 10px;
            background: none;
            color: white;
            border: 0;
            font-size: 27px;
            cursor: pointer;
        }

        #rnr-bug-status {
            margin-top: 12px;
            font-size: 13px;
            line-height: 1.5;
        }

        #rnr-bug-honeypot {
            position: absolute;
            left: -10000px;
        }
    `;

    document.head.appendChild(style);

    const footer = document.querySelector(".footer");
    if (!footer) {
        console.error("RNR Bug Report: футер не найден");
        return;
    }

    const section = document.createElement("section");
    section.id = "rnr-bug-section";

    section.innerHTML = `
        <div class="bug-inner">
            <h2>ОБНАРУЖЕНА ОШИБКА?</h2>

            <p>
                Нашёл неисправность на сайте?
                Расскажи нам о ней — мы постараемся исправить проблему.
            </p>

            <button type="button" id="rnr-bug-open">
                ⚠ СООБЩИТЬ ОБ ОШИБКЕ
            </button>
        </div>
    `;

    footer.parentNode.insertBefore(section, footer);

    const overlay = document.createElement("div");
    overlay.id = "rnr-bug-overlay";

    overlay.innerHTML = `
        <div id="rnr-bug-modal">
            <button type="button" id="rnr-bug-close">×</button>

            <h2>СООБЩИТЬ ОБ ОШИБКЕ</h2>

            <p>Расскажи, что произошло на сайте.</p>

            <form id="rnr-bug-form">
                <label for="rnr-bug-category">Категория</label>

                <select id="rnr-bug-category" required>
                    <option>Ошибка на странице</option>
                    <option>Не работает кнопка или ссылка</option>
                    <option>Проблема с регистрацией</option>
                    <option>Проблема с отображением</option>
                    <option>Другое</option>
                </select>

                <label for="rnr-bug-description">Описание проблемы</label>

                <textarea
                    id="rnr-bug-description"
                    minlength="10"
                    maxlength="1500"
                    placeholder="Опиши, что именно не работает..."
                    required
                ></textarea>

		<div class="bug-field">
    <label for="rnr-bug-image">
        СКРИНШОТ (НЕОБЯЗАТЕЛЬНО)
    </label>

    <input
        type="file"
        id="rnr-bug-image"
        accept="image/png,image/jpeg,image/webp"
    >

    <small>
        PNG, JPG или WebP. Максимум 5 МБ.
    </small>

    <div id="rnr-bug-image-preview"></div>
</div>

                <label for="rnr-bug-contact">
                    Контакт для связи (необязательно)
                </label>

                <input
                    id="rnr-bug-contact"
                    maxlength="120"
                    placeholder="Telegram или другой контакт"
                >

                <div id="rnr-bug-honeypot">
                    <input id="rnr-bug-website" autocomplete="off" tabindex="-1">
                </div>

                <button type="submit" id="rnr-bug-send">
                    ОТПРАВИТЬ ОТЧЁТ
                </button>

                <div id="rnr-bug-status"></div>
            </form>
        </div>
    `;

    document.body.appendChild(overlay);

    const openButton = document.getElementById("rnr-bug-open");
    const closeButton = document.getElementById("rnr-bug-close");
    const form = document.getElementById("rnr-bug-form");
    const sendButton = document.getElementById("rnr-bug-send");
    const status = document.getElementById("rnr-bug-status");

    function closeModal() {
        overlay.style.display = "none";
    }

    openButton.addEventListener("click", () => {
        overlay.style.display = "flex";
    });

    closeButton.addEventListener("click", closeModal);

    overlay.addEventListener("click", event => {
        if (event.target === overlay) closeModal();
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeModal();
    });

const imageInput = document.getElementById("rnr-bug-image");
const imagePreview = document.getElementById("rnr-bug-image-preview");

imageInput.addEventListener("change", () => {
    const file = imageInput.files[0];

    imagePreview.innerHTML = "";

    if (!file) return;

    const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
        alert("Можно прикрепить только PNG, JPG или WebP.");
        imageInput.value = "";
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        alert("Размер скриншота не должен превышать 5 МБ.");
        imageInput.value = "";
        return;
    }

    const preview = document.createElement("img");

    preview.src = URL.createObjectURL(file);

    preview.style.cssText = `
        max-width: 100%;
        max-height: 220px;
        margin-top: 12px;
        border-radius: 8px;
    `;

    imagePreview.appendChild(preview);
});

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const description =
            document.getElementById("rnr-bug-description").value.trim();

        if (description.length < 10) {
            status.textContent = "Опиши проблему подробнее.";
            status.style.color = "#ff7777";
            return;
        }

        const client = window.supabaseClient;

        if (!client || !client.functions) {
            status.textContent = "Ошибка подключения к серверу.";
            status.style.color = "#ff7777";
            console.error("Supabase client не найден");
            return;
        }

        sendButton.disabled = true;
        sendButton.textContent = "ОТПРАВКА...";
        status.textContent = "";

        const report = {
            category: document.getElementById("rnr-bug-category").value,
            description,
            contact: document.getElementById("rnr-bug-contact").value.trim(),
            pageUrl: location.href,
            userAgent: navigator.userAgent,
            website: document.getElementById("rnr-bug-website").value
        };

        try {
            const { data, error } = await client.functions.invoke(
                "bug-report",
                { body: report }
            );

            if (error || !data?.success) {
                throw new Error(data?.error || error?.message || "Ошибка отправки");
            }

            status.textContent = "✓ ОТЧЁТ УСПЕШНО ОТПРАВЛЕН!";
            status.style.color = "#7ee787";

            form.reset();

            setTimeout(closeModal, 2200);

        } catch (error) {
            console.error("RNR Bug Report:", error);

            status.textContent =
                "Не удалось отправить отчёт. Попробуй позже.";

            status.style.color = "#ff7777";

        } finally {
            sendButton.disabled = false;
            sendButton.textContent = "ОТПРАВИТЬ ОТЧЁТ";
        }
    });

    console.log("RNR Bug Report: блок успешно загружен");
})();
