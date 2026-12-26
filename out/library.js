(() => {
    const list = document.querySelector('.lib-tabs');
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    if (!tabs.length) return;
    const bar = list.querySelector('.lib-tab-indicator');
    const current = () => tabs.find(t => t.ariaSelected === 'true');

    const moveBar = (t = current()) => {
        bar.style.left = t.offsetLeft + 'px';
        bar.style.width = t.offsetWidth + 'px';
    };

    const activate = tab => {
        for (const t of tabs) {
            const on = t === tab;
            t.ariaSelected = on;
            t.tabIndex = on ? 0 : -1;
            document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
        }
        moveBar(tab);
        tab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    };

    const go = tab => {
        tab.focus();
        document.startViewTransition ? document.startViewTransition(() => activate(tab)) : activate(tab);
    };

    list.addEventListener('click', e => { const t = e.target.closest('[role="tab"]'); if (t) go(t); });
    list.addEventListener('keydown', e => {
        const i = tabs.indexOf(e.target), n = tabs.length;
        const j = { ArrowRight: i + 1, ArrowLeft: i - 1 + n, Home: 0, End: n - 1 }[e.key];
        if (i < 0 || j === undefined) return;
        e.preventDefault();
        go(tabs[j % n]);
    });

    moveBar();
    addEventListener('resize', () => moveBar(), { passive: true });

    const modal = document.getElementById('lib-modal');
    const frame = modal.querySelector('.lib-modal-frame');
    const title = modal.querySelector('.lib-modal-title');
    let opener;

    document.getElementById('library').addEventListener('click', e => {
        const btn = e.target.closest('.lib-play');
        if (!btn) return;
        const item = btn.closest('.lib-item');
        const iframe = Object.assign(document.createElement('iframe'), {
            src: `https://www.youtube-nocookie.com/embed/${item.dataset.yt}?autoplay=1&rel=0`,
            allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
            allowFullscreen: true,
            title: title.textContent = item.querySelector('img').alt,
        });
        frame.replaceChildren(iframe);
        opener = btn;
        modal.showModal();
    });

    modal.addEventListener('click', e => {
        if (e.target === modal || e.target.closest('.lib-modal-close')) modal.close();
    });
    modal.addEventListener('close', () => { frame.replaceChildren(); opener?.focus(); });
})();
