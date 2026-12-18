// 系統設定為「減少動態效果」時，所有動畫改為靜態呈現
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// 從 CSS 變數讀取配色，與網站主題一致
const rootStyles = getComputedStyle(document.documentElement);
function cssColor(name, fallback) {
    const hex = (rootStyles.getPropertyValue(name).trim() || fallback).replace("#", "");
    const n = parseInt(hex, 16);
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}
const RGB_PRIMARY = cssColor("--primary", "#174B4B");
const RGB_SECONDARY = cssColor("--secondary", "#527D78");


/* ========== 1. 背景粒子連線 ========== */
(() => {
    const canvas = document.getElementById("background");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    // 參數調整區
    const DENSITY = 14000;    // 每多少平方像素一顆粒子（越小越多）
    const MAX_COUNT = 110;    // 粒子數量上限，避免大螢幕過度運算
    const LINK_DIST = 130;    // 粒子之間連線的最大距離（px）
    const MOUSE_DIST = 180;   // 滑鼠與粒子連線的最大距離（px）
    const SPEED = 0.25;       // 漂移速度

    const mouse = { x: null, y: null };
    let particles = [];
    let width = 0;
    let height = 0;

    // 依視窗大小重建粒子，並依裝置像素比設定畫布解析度避免模糊
    function resize() {
        const dpr = window.devicePixelRatio || 1;
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = width + "px";
        canvas.style.height = height + "px";
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const count = Math.min(MAX_COUNT, Math.floor((width * height) / DENSITY));
        particles = Array.from({ length: count }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * SPEED * 2,
            vy: (Math.random() - 0.5) * SPEED * 2,
            r: 1.2 + Math.random() * 1.3
        }));
        if (reduceMotion) draw();
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);

        // 粒子之間的連線：距離越近線越明顯
        ctx.lineWidth = 1;
        for (let i = 0; i < particles.length; i++) {
            const a = particles[i];
            for (let j = i + 1; j < particles.length; j++) {
                const b = particles[j];
                const dist = Math.hypot(a.x - b.x, a.y - b.y);
                if (dist < LINK_DIST) {
                    ctx.strokeStyle = `rgba(${RGB_SECONDARY}, ${(1 - dist / LINK_DIST) * 0.35})`;
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                    ctx.stroke();
                }
            }
        }

        // 滑鼠與附近粒子的連線（主色），附近粒子同時轉為主色
        for (const p of particles) {
            let color = `rgba(${RGB_SECONDARY}, 0.55)`;
            if (mouse.x !== null) {
                const dist = Math.hypot(p.x - mouse.x, p.y - mouse.y);
                if (dist < MOUSE_DIST) {
                    const strength = 1 - dist / MOUSE_DIST;
                    ctx.strokeStyle = `rgba(${RGB_PRIMARY}, ${strength * 0.6})`;
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(mouse.x, mouse.y);
                    ctx.stroke();
                    color = `rgba(${RGB_PRIMARY}, ${0.55 + strength * 0.4})`;
                }
            }
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 移動粒子，超出邊界時從另一側回來
    function update() {
        for (const p of particles) {
            p.x += p.vx;
            p.y += p.vy;
            if (p.x < -10) p.x = width + 10;
            else if (p.x > width + 10) p.x = -10;
            if (p.y < -10) p.y = height + 10;
            else if (p.y > height + 10) p.y = -10;
        }
    }

    function animate() {
        update();
        draw();
        requestAnimationFrame(animate);
    }

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", event => {
        if (event.pointerType !== "mouse") return; // 觸控不觸發連線
        mouse.x = event.clientX;
        mouse.y = event.clientY;
    });
    document.documentElement.addEventListener("pointerleave", () => {
        mouse.x = null;
        mouse.y = null;
    });

    resize();
    if (!reduceMotion) animate();
})();


/* ========== 2. 名字解碼效果 ========== */
(() => {
    const target = document.querySelector("[data-scramble]");
    if (!target || reduceMotion) return;

    const finalText = target.textContent;
    const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*<>/";
    const DURATION = 40;  // 最晚的字在第幾個影格解出（約 60 影格 = 1 秒）
    let frameId = null;

    function scramble() {
        cancelAnimationFrame(frameId); // 重複觸發時先停止上一輪，避免多輪疊加
        // 每個字各自隨機決定解出的影格，空白不參與
        const queue = [...finalText].map(char => ({
            char,
            end: char === " " ? 0 : Math.floor(Math.random() * DURATION) + 8
        }));
        let frame = 0;

        const tick = () => {
            let done = true;
            target.textContent = queue.map(item => {
                if (frame >= item.end) return item.char;
                done = false;
                return CHARS[Math.floor(Math.random() * CHARS.length)];
            }).join("");
            frame++;
            if (!done) frameId = requestAnimationFrame(tick);
        };
        tick();
    }

    scramble();
    target.addEventListener("mouseenter", scramble);
})();


/* ========== 3. 捲動進場 ========== */
(() => {
    const targets = document.querySelectorAll(
        ".section-head, .work, .skills-grid li, .timeline li, .cert-card"
    );
    if (reduceMotion || !("IntersectionObserver" in window)) return;

    // 動畫結束後移除進場用 class，避免影響卡片原本的 hover 效果
    const cleanup = event => {
        if (event.propertyName !== "opacity") return;
        const el = event.currentTarget;
        el.classList.remove("reveal", "is-visible");
        el.style.removeProperty("--reveal-delay");
        el.removeEventListener("transitionend", cleanup);
    };

    const observer = new IntersectionObserver(entries => {
        // 同一批進入畫面的元素依序錯開出現
        entries.filter(entry => entry.isIntersecting).forEach((entry, index) => {
            const el = entry.target;
            el.style.setProperty("--reveal-delay", `${index * 90}ms`);
            el.addEventListener("transitionend", cleanup);
            el.classList.add("is-visible");
            observer.unobserve(el);
        });
    }, { threshold: 0.12 });

    targets.forEach(el => {
        el.classList.add("reveal");
        observer.observe(el);
    });
})();


/* ========== 4. 截圖放大燈箱 ========== */
(() => {
    const dialog = document.querySelector(".lightbox");
    if (!dialog || typeof dialog.showModal !== "function") return;
    const image = dialog.querySelector("img");
    let lastTrigger = null;

    function open(trigger) {
        const source = trigger.querySelector("img");
        if (!source) return;
        lastTrigger = trigger;
        image.src = source.currentSrc || source.src;
        image.alt = source.alt;
        dialog.showModal();
        document.documentElement.classList.add("lightbox-open"); // 鎖定背景捲動
    }

    // 點擊或按 Enter / 空白鍵開啟
    document.querySelectorAll("[data-lightbox]").forEach(trigger => {
        trigger.addEventListener("click", () => open(trigger));
        trigger.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                open(trigger);
            }
        });
    });

    // 點遮罩、圖片或關閉鈕都關閉；Esc 由 dialog 原生處理
    dialog.addEventListener("click", () => dialog.close());

    // 關閉後解除捲動鎖定，並把焦點還給原本的卡片
    dialog.addEventListener("close", () => {
        document.documentElement.classList.remove("lightbox-open");
        image.removeAttribute("src");
        if (lastTrigger) lastTrigger.focus();
    });
})();
