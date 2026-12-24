(function () {
    const tablist   = document.querySelector('.lib-tabs');
    if (!tablist.querySelector('[role="tab"]')) return;
    const tabs      = [...tablist.querySelectorAll('[role="tab"]')];
    const indicator = tablist.querySelector('.lib-tab-indicator');
    const panels    = [...document.querySelectorAll('#library [role="tabpanel"]')];

    function moveIndicator(tab) {
        const listRect = tablist.getBoundingClientRect();
        const tabRect  = tab.getBoundingClientRect();
        indicator.style.left  = (tabRect.left - listRect.left + tablist.scrollLeft) + 'px';
        indicator.style.width = tabRect.width + 'px';
    }

    function activate(tab) {
        tabs.forEach(t => {
            t.setAttribute('aria-selected', 'false');
            t.setAttribute('tabindex', '-1');
        });
        panels.forEach(p => { p.hidden = true; });

        tab.setAttribute('aria-selected', 'true');
        tab.setAttribute('tabindex', '0');
        document.getElementById(tab.getAttribute('aria-controls')).hidden = false;
        moveIndicator(tab);

        tab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }

    function switchTab(tab) {
        if (document.startViewTransition) {
            document.startViewTransition(() => activate(tab));
        } else {
            activate(tab);
        }
    }

    tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => { tab.focus(); switchTab(tab); });
        tab.addEventListener('keydown', e => {
            const map = {
                ArrowRight: (i + 1) % tabs.length,
                ArrowLeft:  (i - 1 + tabs.length) % tabs.length,
                Home: 0,
                End:  tabs.length - 1,
            };
            if (!(e.key in map)) return;
            e.preventDefault();
            const next = tabs[map[e.key]];
            next.focus();
            switchTab(next);
        });
    });

    moveIndicator(tabs.find(t => t.getAttribute('aria-selected') === 'true'));
    window.addEventListener('resize', () => {
        moveIndicator(tabs.find(t => t.getAttribute('aria-selected') === 'true'));
    }, { passive: true });

    const modal = document.getElementById('lib-modal');
    const frame = modal.querySelector('.lib-modal-frame');
    const title = modal.querySelector('.lib-modal-title');
    const cursorEls = ['cur', 'ring'].map(id => document.getElementById(id));
    const cursorHome = cursorEls[0].parentNode;
    let opener = null;

    document.querySelectorAll('#library .lib-play').forEach(btn => {
        btn.addEventListener('click', () => {
            const item = btn.closest('.lib-item');
            const iframe = document.createElement('iframe');
            iframe.src = 'https://www.youtube-nocookie.com/embed/' + item.dataset.yt + '?autoplay=1&rel=0';
            iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
            iframe.allowFullscreen = true;
            iframe.title = item.querySelector('img').alt;
            title.textContent = iframe.title;
            frame.replaceChildren(iframe);
            opener = btn;
            modal.showModal();
            // modal is in the top layer, above the page cursor; move cursor inside it
            modal.append(...cursorEls);
        });
    });

    // cross-origin iframe swallows mouse events and shows its own cursor: hide ours over it
    const showCursor = v => cursorEls.forEach(el => { el.style.visibility = v; });
    frame.addEventListener('mouseenter', () => showCursor('hidden'));
    frame.addEventListener('mouseleave', () => showCursor(''));

    modal.querySelector('.lib-modal-close').addEventListener('click', () => modal.close());
    modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });
    modal.addEventListener('close', () => {
        frame.replaceChildren();
        cursorHome.append(...cursorEls);
        showCursor('');
        if (opener) opener.focus();
    });
})();
