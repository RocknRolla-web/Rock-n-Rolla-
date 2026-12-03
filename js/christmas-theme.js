
(async function () {
    "use strict";

    const { data, error } = await supabaseClient
        .from("site_settings")
        .select("active_theme, effects_enabled")
        .eq("id", 1)
        .single();

    if (error) {
        console.error("Не удалось загрузить тему:", error.message);
        return;
    }

    const isChristmas = data.active_theme === "christmas";

    document.body.classList.toggle("christmas-theme", isChristmas);

    if (!isChristmas || !data.effects_enabled) {
        return;
    }

    // ===== ГИРЛЯНДА =====

    const header = document.querySelector(".header");

    if (header && !document.getElementById("christmasGarland")) {
        const garland = document.createElement("div");
        garland.id = "christmasGarland";
        garland.setAttribute("aria-hidden", "true");

        let bulbs = "";

        const bulbCount = window.innerWidth < 600 ? 15 : 25;

        for (let i = 0; i < bulbCount; i++) {
            const position = (i / (bulbCount - 1)) * 100;
            const centerDistance = (position - 50) / 50;
            const top = 3 + (1 - centerDistance * centerDistance) * 13;

            bulbs += `
                <span
                    class="garland-bulb"
                    style="left:${position}%;top:${top}px"
                ></span>
            `;
        }

        garland.innerHTML = `
            <svg viewBox="0 0 100 34" preserveAspectRatio="none">
                <path
                    class="garland-wire"
                    d="M0 2 Q50 42 100 2"
                />
            </svg>
            ${bulbs}
        `;

        header.appendChild(garland);
    }

    // При включённом уменьшении анимации оставляем гирлянду,
    // но не запускаем снегопад.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
    }

    // ===== СНЕГОПАД =====

    if (document.getElementById("christmasSnow")) return;

    const canvas = document.createElement("canvas");
    canvas.id = "christmasSnow";
    document.body.appendChild(canvas);

    const ctx = canvas.getContext("2d");

    let width = 0;
    let height = 0;
    let animationId = null;

    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        width = window.innerWidth;
        height = window.innerHeight;

        canvas.width = width * dpr;
        canvas.height = height * dpr;

        canvas.style.width = width + "px";
        canvas.style.height = height + "px";

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    window.addEventListener("resize", resize);
    resize();

    const flakes = Array.from({ length: 55 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 1.2 + 0.5,
        speed: Math.random() * 0.65 + 0.3,
        drift: Math.random() * 0.35 - 0.175,
        opacity: Math.random() * 0.4 + 0.25,
        phase: Math.random() * Math.PI * 2
    }));

    let frame = 0;

    function animate() {
        ctx.clearRect(0, 0, width, height);

        frame++;

        for (const flake of flakes) {
            flake.phase += 0.008;

            const movement = Math.sin(flake.phase) * 0.25;

            ctx.beginPath();
            ctx.arc(
                flake.x,
                flake.y,
                flake.radius,
                0,
                Math.PI * 2
            );

            ctx.fillStyle = `rgba(235, 244, 255, ${flake.opacity})`;
            ctx.fill();

            flake.y += flake.speed;
            flake.x += flake.drift + movement;

            if (flake.y > height + 5) {
                flake.y = -5;
                flake.x = Math.random() * width;
            }

            if (flake.x > width + 5) flake.x = -5;
            if (flake.x < -5) flake.x = width + 5;
        }

        animationId = requestAnimationFrame(animate);
    }

    animate();

    document.addEventListener("visibilitychange", function () {
        if (document.hidden) {
            cancelAnimationFrame(animationId);
        } else {
            cancelAnimationFrame(animationId);
            animate();
        }
    });
})();
