
/* Rock'n'Rolla virtual keyboard for secret achievements */
(function () {
    "use strict";

    if (document.getElementById("rnr-keyboard-toggle")) return;

    var style = document.createElement("style");

    style.textContent = `
        #rnr-keyboard-toggle {
            position: fixed;
            right: 18px;
            bottom: 18px;
            z-index: 99998;
            padding: 12px 16px;
            border: 1px solid #ED471C;
            border-radius: 10px;
            background: #151515;
            color: #F6CF66;
            font-weight: 700;
            cursor: pointer;
            box-shadow: 0 0 14px rgba(237,71,28,.3);
        }

        #rnr-keyboard-toggle:active {
            background: #8f2b12;
            color: #fff;
            border-color: #6d200d;
            transform: translateY(2px);
        }

        #rnr-virtual-keyboard {
            position: fixed;
            left: 50%;
            bottom: 72px;
            transform: translateX(-50%);
            z-index: 99999;
            width: min(94vw, 680px);
            max-height: 75vh;
            overflow-y: auto;
            padding: 13px;
            background: #151515;
            border: 1px solid #ED471C;
            border-radius: 14px;
            box-shadow: 0 0 25px rgba(237,71,28,.35);
            display: none;
        }

        #rnr-virtual-keyboard.open {
            display: block;
        }

        .rnr-keyboard-title {
            color: #F6CF66;
            text-align: center;
            font-weight: 700;
            margin-bottom: 10px;
        }

        .rnr-keyboard-row {
            display: flex;
            justify-content: center;
            gap: 5px;
            margin: 5px 0;
        }

        .rnr-key {
            flex: 1;
            min-width: 0;
            min-height: 42px;
            border: 1px solid #444;
            border-radius: 6px;
            background: #252525;
            color: #F6CF66;
            font-size: 15px;
            font-weight: 700;
            cursor: pointer;
            touch-action: manipulation;
        }

        .rnr-key:active {
            background: #8f2b12;
            color: #fff;
            border-color: #6d200d;
            transform: translateY(2px);
        }

        .rnr-key.wide {
            flex: 2;
        }

        .rnr-keyboard-close {
            width: 100%;
            margin-top: 9px;
            padding: 10px;
            background: #ED471C;
            color: #fff;
            border: 0;
            border-radius: 7px;
            font-weight: 700;
            cursor: pointer;
        }

        @media (min-width: 900px) {
            #rnr-keyboard-toggle {
                right: 22px;
                bottom: 22px;
            }
        }
    `;

    document.head.appendChild(style);

    var toggle = document.createElement("button");
    toggle.id = "rnr-keyboard-toggle";
    toggle.type = "button";
    toggle.textContent = "⌨ КЛАВИАТУРА";

    var keyboard = document.createElement("section");
    keyboard.id = "rnr-virtual-keyboard";
    keyboard.setAttribute(
        "aria-label",
        "Виртуальная клавиатура Rock’n’Rolla"
    );

    function keyButton(key, label, wide) {
        return '<button type="button" class="rnr-key' +
            (wide ? ' wide' : '') +
            '" data-key="' + key + '">' + label + '</button>';
    }

    function letterRow(row) {
        return '<div class="rnr-keyboard-row">' +
            row.split("").map(function (ch) {
                return keyButton(ch.toLowerCase(), ch, false);
            }).join("") +
            '</div>';
    }

    keyboard.innerHTML =
        '<div class="rnr-keyboard-title">ROCK\'N\'ROLLA KEYBOARD</div>' +
        '<div class="rnr-keyboard-row">' +
        "1234567890".split("").map(function (ch) {
            return keyButton(ch, ch, false);
        }).join("") +
        '</div>' +
        letterRow("QWERTYUIOP") +
        letterRow("ASDFGHJKL") +
        letterRow("ZXCVBNM") +
        '<div class="rnr-keyboard-row">' +
        keyButton(" ", "SPACE", true) +
        keyButton("Backspace", "⌫", true) +
        keyButton("Enter", "ENTER", true) +
        '</div>' +
        '<div class="rnr-keyboard-row">' +
        keyButton("ArrowUp", "↑", false) +
        '</div>' +
        '<div class="rnr-keyboard-row">' +
        keyButton("ArrowLeft", "←", false) +
        keyButton("ArrowDown", "↓", false) +
        keyButton("ArrowRight", "→", false) +
        '</div>' +
        '<button type="button" class="rnr-keyboard-close">ЗАКРЫТЬ</button>';

    document.body.appendChild(toggle);
    document.body.appendChild(keyboard);

    toggle.addEventListener("click", function () {
        keyboard.classList.toggle("open");
    });

    keyboard.addEventListener("click", function (event) {
        var button = event.target.closest("[data-key]");
        if (!button) return;

        var key = button.getAttribute("data-key");

        // Отправляем событие от нажатой кнопки.
        // Оно всплывает до document, где находятся обработчики комбинаций.
        button.dispatchEvent(new KeyboardEvent("keydown", {
            key: key,
            bubbles: true,
            cancelable: true
        }));

        button.dispatchEvent(new KeyboardEvent("keyup", {
            key: key,
            bubbles: true,
            cancelable: true
        }));
    });

    keyboard.querySelector(".rnr-keyboard-close")
        .addEventListener("click", function () {
            keyboard.classList.remove("open");
        });

})();
