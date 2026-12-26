// ╭────────╮
// │ Cursor │
// ╰────────╯

(() => {
    // Skip touch-only devices, and pages where the cursor is already running.
    if (!matchMedia('(any-hover: hover) and (any-pointer: fine)').matches ||
        document.getElementById('shutter-cursor')) return;

    // ── Settings ──────────────────────────────────────────────────────────────
    const opts = document.currentScript?.dataset ?? {}; // data-* attributes of the script tag
    const SIZE = +opts.size || 28;                    // cursor diameter, px
    const STROKE = +opts.stroke || 1;                   // thickness of the ring and blade lines, px
    const SPEED = +opts.speed || 1;                     // animation speed multiplier
    const LINES = 'var(--primary)';                                // color of the ring and blade lines
    const FILL = 'var(--accent)';              // color of the blades
    const GROW = 1.2;                                   // scale over links and buttons
    const BLADES = 7;                                     // number of blades
    const OPEN = 0.354 * SIZE / 2;                      // centre-to-blade distance at rest, px
    const PIVOT = -2.13;                                 // angle of the first blade's hinge, radians
    const CLOSE = 110 / SPEED;                           // time to shut, ms
    const HOLD = 45 / SPEED;                            // time spent shut, ms
    const REOPEN = 240 / SPEED;                           // time to reopen, ms
    const TEXT = 'select, :read-write';                 // where the normal cursor stays
    const LINK = 'a[href], button, summary, label, input, [role=button]'; // where it grows

    const KEY = 'shutter-cursor';                      // sessionStorage key for the last position
    const FRESH = 10000;                                 // how long that position stays usable, ms

    // ── Geometry ──────────────────────────────────────────────────────────────
    const STEP = 2 * Math.PI / BLADES;                    // angle between neighbouring blades
    const RING = (SIZE - STROKE) / 2;                     // radius to the middle of the ring line
    const at = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`; // polar → "x y"
    const arcs = Array.from({ length: BLADES }, (_, i) => // each blade's fixed outer edge, hinge to hinge
        `M${at(RING, PIVOT + i * STEP)}A${RING} ${RING} 0 0 1 ${at(RING, PIVOT + (i + 1) * STEP)}L`);

    // ── Elements ──────────────────────────────────────────────────────────────
    const root = document.documentElement;                // <html>; its class switches the cursor on
    root.insertAdjacentHTML('beforeend', `<div id="shutter-cursor" popover="manual" aria-hidden="true"><style>
    #shutter-cursor { all: initial; position: fixed; top: ${-SIZE / 2}px; left: ${-SIZE / 2}px; display: block;
      z-index: 2147483647; pointer-events: none; visibility: hidden; will-change: transform }
    #shutter-cursor svg { display: block; overflow: visible; transition: transform .15s ease-out }
    #shutter-cursor.link svg { transform: scale(${GROW}) }
    .shutter-on #shutter-cursor { visibility: visible }
    .shutter-on, .shutter-on * { cursor: none !important }
    </style><svg width="${SIZE}" height="${SIZE}" viewBox="${-SIZE / 2} ${-SIZE / 2} ${SIZE} ${SIZE}">
    <path style="fill:${FILL};stroke:${LINES};stroke-width:${STROKE};stroke-linejoin:round"/></svg></div>`);
    const el = root.lastElementChild;                  // the cursor, moved with the pointer
    const path = el.querySelector('path');               // all blades, ring and lines in one shape
    const still = matchMedia('(prefers-reduced-motion: reduce)'); // visitor prefers no animation

    // ── State ─────────────────────────────────────────────────────────────────
    let gap;                                              // current centre-to-blade distance, px
    let frame;                                            // pending animation frame
    let shown = false;                                    // is the shutter replacing the normal cursor?
    let x, y;                                             // last pointer position, px
    let hovered;                                          // element under the pointer
    let layer;                                            // dialog or popover the cursor was last raised over

    // Draw the shutter. Blades swing on their hinges; their tips outline the see-through hole.
    const draw = distance => {
        gap = distance;
        const r = gap / Math.cos(STEP / 2);                 // centre-to-tip distance
        const a = PIVOT + Math.acos(gap / RING) + STEP / 2; // angle of the first tip
        path.setAttribute('d', arcs.map((arc, i) => `${arc}${at(r, a + i * STEP)}Z`).join(''));
    };

    // Shut, hold, reopen. A new click carries on from wherever the blades are.
    const snap = () => {
        if (still.matches) return;
        cancelAnimationFrame(frame);
        const from = gap;                                   // where this click starts from
        const shut = CLOSE * from / OPEN;                   // closing time left from there, ms
        let start;                                          // timestamp of the first frame
        const tick = now => {
            const t = now - (start ??= now);                  // time elapsed, ms
            const back = (t - shut - HOLD) / REOPEN;          // reopening progress; below 0 = not yet
            draw(t < shut ? from * (1 - (t / shut) ** 2)
                : back < 0 ? 0
                    : OPEN * (1 - (1 - Math.min(back, 1)) ** 3));
            if (back < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
    };

    // Move to the top layer, above open dialogs and popovers.
    const raise = () => { el.hidePopover?.(); el.showPopover?.(); };

    const show = on => { shown = on; root.classList.toggle('shutter-on', on); };
    const hide = () => { hovered = null; show(false); };

    // Follow the pointer; restyle only when it enters a different element.
    const track = ({ target, clientX, clientY, pointerType }) => {
        if (pointerType === 'touch') return hide();
        x = clientX; y = clientY;
        el.style.transform = `translate(${x}px,${y}px)`;
        if (target === hovered) return;
        hovered = target;
        const node = target.closest ? target : root;        // the target can be the document itself
        show(!node.closest(TEXT));
        el.classList.toggle('link', !!node.closest(LINK));
        const top = node.closest('dialog, [popover]');      // layer the pointer is in, if any
        if (top && top !== layer) raise();
        layer = top;
    };

    // Browsers don't say where the pointer is until it moves, so hand its position to the next page.
    const save = () => {
        try { if (hovered) sessionStorage[KEY] = JSON.stringify([x, y, Date.now()]); } catch { } // storage may be blocked
    };
    const restore = () => {
        try {
            const [clientX, clientY, time] = JSON.parse(sessionStorage[KEY]);
            sessionStorage.removeItem(KEY);
            const target = document.elementFromPoint(clientX, clientY);
            if (target && Date.now() - time < FRESH) track({ target, clientX, clientY });
        } catch { }                                          // nothing saved, or storage is blocked
    };

    // Sites that swap pages without reloading can wipe the cursor or its class: put them back.
    const repair = () => {
        if (!el.isConnected) { root.append(el); raise(); }
        if (shown && !root.classList.contains('shutter-on')) show(true);
    };

    draw(OPEN);
    raise();
    restore();
    new MutationObserver(repair).observe(root, { childList: true, attributeFilter: ['class'] });
    addEventListener('pagehide', save);
    addEventListener('pointermove', track, true);
    addEventListener('pointerover', track, true);
    addEventListener('pointerdown', e => { track(e); if (e.pointerType !== 'touch') snap(); }, true);
    root.addEventListener('pointerleave', hide);
})();


// ╭────────────╮
// │ Nav Scroll │
// ╰────────────╯

const nav = document.getElementById("nav")
window.addEventListener("scroll", () => {
    nav.classList.toggle("scrolled", window.scrollY > 16)
})

// ╭──────────────────╮
// │ Reveal on scroll │
// ╰──────────────────╯

const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
        if (e.isIntersecting) {
            e.target.classList.add('vis');
            io.unobserve(e.target);
        }
    });
}, { threshold: .1 });

document.querySelectorAll('.reveal').forEach(el => io.observe(el));

// ╭─────────────╮
// │ Mobile Menu │
// ╰─────────────╯

const menuBtn = document.getElementById("menu-btn")
const menu = document.getElementById("menu")
const desktopQuery = window.matchMedia("(min-width: 56.26em)")

function setMenu(open) {
    document.body.dataset.menu = open ? "open" : "closed"
    menuBtn.setAttribute("aria-expanded", String(open))
    menuBtn.textContent = open ? "Close" : "Menu"
}

menuBtn.addEventListener("click", () => setMenu(document.body.dataset.menu !== "open"))
menu.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false) })
document.addEventListener("keydown", e => { if (e.key === "Escape") setMenu(false) })
desktopQuery.addEventListener("change", e => { if (e.matches) setMenu(false) })
