// ==UserScript==
// @name         kooba-helper
// @namespace    kooba-helper@goobergoblin
// @description  For a better kooba<=>abook experience. Adds search links, Copy title, NZBLNK and NZBDonkey text to the search string in release posts you have thanked, and a named NZB download on NZBKing and Easynews.
// @author       Shrek, rhymesagainsthumanity, goobergoblin, nomadx, pushr (original creator)
// @version      2026.12.26.2
// @license      MIT
// @updateURL    https://raw.githubusercontent.com/Nomadcxx/kooba-helper/master/kooba-helper.meta.js
// @downloadURL  https://raw.githubusercontent.com/Nomadcxx/kooba-helper/master/kooba-helper.user.js
// @supportURL   https://abook.link/d/43249
// @match        https://abook.link/*
// @match        https://nzbking.com/search/*
// @match        https://www.nzbking.com/search/*
// @match        https://members.easynews.com/3.0/search*
// @run-at       document-end
// @grant        none
// @noframes
// ==/UserScript==

(function () {
    'use strict';

    // NZBKing and Easynews match the words separately unless the search string is in quotes.
    const quoted = (q) => encodeURIComponent('"' + q + '"');
    // The first one is the default and is drawn as a button. Those with handoff get the title and password after the #,
    // which browsers keep to themselves, for the download panel below.
    const INDEXERS = [
        { name: 'NZBKing', url: (q) => 'https://nzbking.com/search/?q=' + quoted(q), handoff: true },
        { name: 'Easynews', url: (q) => 'https://members.easynews.com/3.0/search?gps=' + quoted(q), handoff: true },
        { name: 'NZBIndex', url: (q) => 'https://nzbindex.com/search?q=' + encodeURIComponent(q) },
        { name: 'Binsearch', url: (q) => 'https://www.binsearch.info/search?q=' + encodeURIComponent(q) },
    ];

    // Older posts put the site name in front of the subject: "abook.link - x7Gq...", "abook.ws ~ HLGLZ-2DD2S (2000)".
    function cleanSearch(code) {
        return code
            .replace(/(?:abook|kooba)\.*(?:to|link|ws)*\s*(?:-|\||~)*\s*/gi, '')
            .replace(/['"]+/g, '')
            .replace(/\\&+/g, ' ')
            .trim();
    }

    // The text just before a code block names it: "Search:", "Code:" or "Password:".
    function labelOf(pre) {
        for (let node = pre.previousSibling, steps = 0; node && steps < 3; node = node.previousSibling, steps++) {
            const text = node.textContent.trim();
            if (text) return text.toLowerCase();
        }
        return '';
    }

    function readGate(body) {
        let searchPre = null;
        let password = '';
        for (const code of body.querySelectorAll('pre > code')) {
            const text = code.textContent.trim();
            if (labelOf(code.parentElement).includes('password') || text.toLowerCase().includes('password')) {
                password = password || text;
            } else if (!searchPre && text && !text.includes('\n')) {
                searchPre = code.parentElement;
            }
        }
        if (!password) {
            // PostBot-era posts write "Password: Spatterlight" as plain text.
            for (const p of body.querySelectorAll('p')) {
                const match = p.textContent.trim().match(/^password\s*:\s*(\S.*)$/i);
                if (match) {
                    password = match[1].trim();
                    break;
                }
            }
        }
        return searchPre && { searchPre, search: cleanSearch(searchPre.textContent), password };
    }

    function discussionTitle() {
        const discussion = window.flarum?.core?.app?.current?.get?.('discussion');
        const title = discussion && typeof discussion.title === 'function' ? discussion.title() : document.title.replace(/\s+-\s+abook\.link$/i, '');
        return title.replace(/\[spot\]/gi, '').trim();
    }

    function el(tag, attrs, ...children) {
        const node = document.createElement(tag);
        Object.assign(node, attrs);
        node.append(...children);
        return node;
    }

    function copyButton(label, text) {
        const button = el('button', { type: 'button', className: 'abook-btn ghost sm', textContent: label, title: 'Copy "' + text + '"' });
        button.addEventListener('click', () => {
            const report = (message) => {
                button.textContent = message;
                setTimeout(() => { button.textContent = label; }, 1500);
            };
            navigator.clipboard.writeText(text).then(() => report('Copied'), () => report('Copy failed'));
        });
        return button;
    }

    // NZBLNK handlers decode with decodeURIComponent, so spaces must be %20, not +.
    function nzblnk(title, search, password) {
        const params = { t: title, h: search };
        if (password) params.p = password;
        return 'nzblnk:?' + Object.entries(params).map(([key, value]) => key + '=' + encodeURIComponent(value)).join('&');
    }

    // Links that leave the page. The release goes along to the indexers that have a download panel.
    function outLink(href, textContent, className = '') {
        return el('a', { href, textContent, className, target: '_blank', rel: 'noreferrer noopener' });
    }

    function indexerLink({ name, url, handoff }, release, className) {
        return outLink(url(release.search) + (handoff ? '#kooba=' + encodeURIComponent(JSON.stringify(release)) : ''), name, className);
    }

    // NZBDonkey reads the selected text from the right click menu. The box stays open or shut the way you left it.
    function donkeyBox({ title, search, password }) {
        const text = el('div', { className: 'kooba-donkey-text', tabIndex: 0 },
            el('div', { textContent: title }),
            el('div', { textContent: 'Header: ' + search }),
            ...(password ? [el('div', { textContent: 'Password: ' + password })] : []));
        for (const type of ['click', 'focus', 'contextmenu']) {
            text.addEventListener(type, () => window.getSelection().selectAllChildren(text));
        }
        const box = el('details', { className: 'kooba-donkey', open: localStorage.getItem('koobaDonkey') === 'open' },
            el('summary', { textContent: 'NZBDonkey text' }),
            el('div', { className: 'kooba-note' }, 'Right click the text and choose Get NZB file. Needs the ',
                outLink('https://tensai75.github.io/NZBDonkey/', 'NZBDonkey extension'), '.'),
            text);
        box.addEventListener('toggle', () => localStorage.setItem('koobaDonkey', box.open ? 'open' : 'shut'));
        return box;
    }

    function addHelper(body) {
        const gate = readGate(body);
        if (!gate) return;
        const release = { title: discussionTitle(), search: gate.search, password: gate.password };
        const helper = el('div', { className: 'kooba-helper' },
            el('div', { className: 'kooba-row' }, el('span', { className: 'kooba-label', textContent: 'Find on' }),
                ...INDEXERS.map((indexer, i) => indexerLink(indexer, release, i ? '' : 'abook-btn sm kooba-default'))),
            el('div', { className: 'kooba-note' }, 'To download, ', outLink('https://nzbking.com/signin.html', 'sign in to NZBKing'),
                ' first. ', outLink('https://nzbking.com/register.html', 'Joining is free'), '. Easynews needs a paid account.'),
            el('div', { className: 'kooba-row' }, copyButton('Copy title', release.title),
                el('a', { href: nzblnk(release.title, release.search, release.password), textContent: 'Open NZBLNK',
                    title: 'Opens NZBDonkey or nzb-monkey-go if you have one installed' })),
            donkeyBox(release));
        // Keep the forum's own Copy string button under its code block.
        const copyString = gate.searchPre.nextElementSibling;
        (copyString && copyString.classList.contains('abook-copy-btn') ? copyString : gate.searchPre).after(helper);
    }

    function scan() {
        for (const body of document.querySelectorAll('.abook-gate-open .abook-gate-body')) {
            if (!body.querySelector('.kooba-helper')) addHelper(body);
        }
    }

    // --- On NZBKing and Easynews: a panel that downloads the release you came from abook.link for ---

    const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

    // The title and password arrive after the #. Take them out of the address bar, and keep them for this tab so they
    // survive the reload after signing in.
    function takeHandoff(searchParam) {
        try {
            if (location.hash.startsWith('#kooba=')) {
                const sent = location.hash.slice(7);
                history.replaceState(history.state, '', location.pathname + location.search);
                sessionStorage.setItem('kooba', decodeURIComponent(sent));
            }
            const { title, search, password } = JSON.parse(sessionStorage.getItem('kooba'));
            const query = new URLSearchParams(location.search).get(searchParam) || '';
            return plain(search) && plain(query) === plain(search) ? { title: String(title), search, password: String(password || '') } : null;
        } catch (e) {
            return null;
        }
    }

    // Some script managers run this outside the page, where fetch needs the full address.
    const siteFetch = (path, options) => fetch(location.origin + path, { credentials: 'include', ...options });

    // Downloaders read the password from the NZB's own header, so it works whatever characters it has.
    function withPassword(bytes, password) {
        const start = new TextDecoder('latin1').decode(bytes.subarray(0, 4096));
        const tag = start.match(/<nzb\b[^>]*>/i);
        if (!tag) return null;
        if (!password) return new Blob([bytes], { type: 'application/x-nzb' });
        const escaped = Array.from(password, (c) => (/[A-Za-z0-9]/.test(c) ? c : '&#' + c.codePointAt(0) + ';')).join('');
        const meta = '<meta type="password">' + escaped + '</meta>';
        const head = start.match(/<head\b[^>]*>/i);
        const at = head ? head.index + head[0].length : tag.index + tag[0].length;
        return new Blob([bytes.subarray(0, at), head ? meta : '\n<head>' + meta + '</head>', bytes.subarray(at)], { type: 'application/x-nzb' });
    }

    async function saveNzb(site, request, wanted) {
        const response = await request();
        if (response.status === 401) throw new Error('Your ' + site + ' sign-in has ended. Sign in again, then reload this page.');
        if (response.status === 429) throw new Error(site + ' says you have made too many requests. Wait a bit and try again.');
        if (!response.ok) throw new Error(site + ' answered with error ' + response.status + '.');
        const nzb = withPassword(new Uint8Array(await response.arrayBuffer()), wanted.password);
        if (!nzb) throw new Error(site + ' did not send an NZB. Check that you are signed in.');
        const url = URL.createObjectURL(nzb);
        const link = el('a', { href: url, download: wanted.title.replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_').slice(0, 180) + '.nzb' });
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    }

    // site is the INDEXERS name of the page we are on.
    function showPanel(site, wanted) {
        const status = el('div', { className: 'kooba-status' });
        status.setAttribute('role', 'status');
        const actions = el('div', { className: 'kooba-actions' });
        const close = el('button', { type: 'button', className: 'kooba-close', textContent: '\u00d7', title: 'Close' });
        close.setAttribute('aria-label', 'Close kooba-helper');
        const panel = el('section', { id: 'kooba-panel' },
            el('div', { className: 'kooba-top' }, el('span', { textContent: 'kooba-helper' }), close),
            el('strong', { textContent: wanted.title }), status, actions);
        panel.setAttribute('aria-label', 'kooba-helper');
        close.addEventListener('click', () => panel.remove());
        // NZBKing's own sign-in dialog and the panel would overlap on a phone.
        document.head.append(el('style', { textContent: `
            #kooba-panel { position: fixed; right: 16px; bottom: 16px; z-index: 1001; box-sizing: border-box; width: 340px; max-width: calc(100vw - 32px);
                padding: 8px 16px 16px; border: 1px solid #3b4650; border-radius: 8px; background: #182028; color: #eef3f7;
                font: 14px/1.45 system-ui, sans-serif; box-shadow: 0 6px 24px rgba(0, 0, 0, .4); text-align: left; overflow-wrap: anywhere; }
            body:has(#accountModal[style*="block"]) #kooba-panel { display: none; }
            #kooba-panel .kooba-top { display: flex; align-items: center; justify-content: space-between; color: #c8d3dc; font-size: 12px; }
            #kooba-panel strong { display: block; margin-bottom: 6px; color: inherit; font-weight: 600; }
            #kooba-panel .kooba-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; margin-top: 12px; }
            #kooba-panel .kooba-actions:empty { display: none; }
            #kooba-panel .kooba-actions button { min-height: 40px; padding: 8px 14px; border: 0; border-radius: 5px; background: #7cc7ee; color: #11171d;
                font: 600 14px/1.3 system-ui, sans-serif; text-transform: none; cursor: pointer; }
            #kooba-panel .kooba-actions button:hover { background: #a5daf5; }
            #kooba-panel .kooba-actions button:disabled { opacity: .6; cursor: default; }
            #kooba-panel .kooba-actions a { padding: 6px 0; color: #7cc7ee; text-decoration: underline; }
            #kooba-panel .kooba-close { width: 40px; height: 40px; margin-right: -12px; padding: 0; border: 0; background: none; color: inherit; font: 22px/1 system-ui, sans-serif; cursor: pointer; }
            #kooba-panel :focus-visible { outline: 2px solid #eef3f7; outline-offset: 2px; }
        ` }));
        document.body.append(panel);
        const say = (text) => { status.textContent = text; };
        const addButton = (label, run) => {
            const button = el('button', { type: 'button', textContent: label });
            button.addEventListener('click', run);
            actions.append(button);
        };
        const offer = (label, request) => addButton(label, async ({ currentTarget: button }) => {
            button.disabled = true;
            say('Getting the NZB…');
            try {
                await saveNzb(site, request, wanted);
                say(wanted.password ? 'NZB saved with its password inside. Open it in SABnzbd or NZBGet.' : 'NZB saved. The post gave no password.');
            } catch (e) {
                say(e.message);
            }
            button.disabled = false;
        });
        const tryOthers = (reason) => {
            say(reason + ' Try another:');
            actions.append(...INDEXERS.filter(({ name }) => name !== site).map((indexer) => indexerLink(indexer, wanted)));
        };
        return { say, addButton, offer, tryOthers };
    }

    function onNzbking() {
        const wanted = takeHandoff('q');
        if (!wanted) return;
        const panel = showPanel('NZBKing', wanted);
        // The maintenance page has no search box.
        if (!document.querySelector('.searchdiv')) {
            panel.tryOthers('NZBKing is not taking searches right now.');
            return;
        }
        const matches = [];
        for (const row of document.querySelectorAll('.search-results .search-subject')) {
            const id = [...row.querySelectorAll('div[id]')].map((div) => div.id).find((value) => /^[0-9a-f]{24}$/.test(value));
            const size = row.textContent.match(/size:\s*([\d.]+\s*[KMGT]?B)/i);
            if (id && plain(row.textContent).includes(plain(wanted.search))) matches.push({ id, size: size ? size[1] : '' });
        }
        if (!matches.length) {
            panel.tryOthers('NZBKing has no match for this release.');
            return;
        }
        const signIn = document.getElementById('signin');
        if (signIn) {
            panel.say('NZBKing has this release. Sign in to download it. Joining is free.');
            panel.addButton('Sign in', () => signIn.click());
            panel.addButton('Register', () => document.getElementById('register').click());
            return;
        }
        panel.say(matches.length > 1 ? 'NZBKing has ' + matches.length + ' posts of this release.' : 'NZBKing has this release.');
        for (const { id, size } of matches.slice(0, 5)) {
            panel.offer('Download NZB' + (size ? ' (' + size + ')' : ''), () => siteFetch('/nzb:' + id + '/'));
        }
    }

    async function easynewsFiles(search) {
        const files = [];
        for (let page = 1, pages = 1; page <= pages; page++) {
            const response = await siteFetch('/3.0/api/search?gps=' + quoted(search) + '&pno=' + page);
            if (!response.ok) throw new Error('Easynews answered with error ' + response.status + '.');
            const result = await response.json();
            pages = result.numPages || 1;
            if (pages > 20) throw new Error('Too many matches to pick out this release. Choose the files from the list.');
            files.push(...(result.data || []));
        }
        return files.filter((file) => plain(file.subject).includes(plain(search)));
    }

    // The same request as Easynews' own NZB button.
    function easynewsNzb(files, name) {
        const base64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/=/g, '');
        const form = new URLSearchParams({ Name: name });
        files.forEach((file, i) => form.append('Files[' + i + '&sig=' + file.sig + ']',
            file.hash + file.id + '|' + base64(file.fn) + ':' + base64(file.extension)));
        return siteFetch('/3.0/api/dl-nzb', { method: 'POST', body: form });
    }

    async function onEasynews() {
        const wanted = takeHandoff('gps');
        if (!wanted) return;
        const panel = showPanel('Easynews', wanted);
        panel.say('Looking for the files…');
        try {
            const files = await easynewsFiles(wanted.search);
            if (!files.length) {
                panel.tryOthers('Easynews has no match for this release.');
                return;
            }
            const megabytes = Math.round(files.reduce((sum, file) => sum + (file.size || 0), 0) / 1048576);
            panel.say('Easynews has this release: ' + files.length + ' files, ' + megabytes + ' MB.');
            panel.offer('Download NZB', () => easynewsNzb(files, wanted.search));
        } catch (e) {
            panel.say(e.message);
        }
    }

    if (/(^|\.)nzbking\.com$/.test(location.hostname)) {
        onNzbking();
        return;
    }
    if (location.hostname === 'members.easynews.com') {
        onEasynews();
        return;
    }

    document.head.append(el('style', { textContent: `
        .kooba-helper { margin: var(--space-2, 8px) 0 var(--space-4, 16px); font-size: var(--text-sm, 0.875rem); }
        .kooba-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; margin-top: var(--space-2, 8px); }
        .kooba-row a { display: inline-flex; align-items: center; min-height: 32px; border-bottom: 0 !important; }
        .kooba-row a.kooba-default, .kooba-row a.kooba-default:hover { color: var(--button-primary-color, #11171d) !important; text-decoration: none; }
        .kooba-note { margin-top: 4px; color: var(--color-ink-2, inherit); }
        .kooba-label { color: var(--color-ink-2, inherit); font-weight: 600; }
        .kooba-donkey { margin-top: var(--space-2, 8px); }
        .kooba-donkey summary { width: fit-content; padding: 6px 0; color: var(--color-ink-2, inherit); font-weight: 600; cursor: pointer; }
        .kooba-donkey-text { margin-top: 6px; padding: var(--space-2, 8px) var(--space-3, 12px); border: 1px dashed var(--color-rule, currentColor);
            border-radius: var(--radius-sm, 4px); font-family: var(--font-mono, monospace); font-size: 0.75rem; color: var(--color-ink-2, inherit);
            cursor: pointer; overflow-wrap: anywhere; }
        @media (pointer: coarse) { .kooba-row a, .kooba-row button, .kooba-donkey summary { min-height: 44px; box-sizing: border-box; } .kooba-donkey summary { padding: 12px 0; } }
    ` }));

    // The forum swaps pages without reloading and unlocks a post in place after Say thanks.
    let queued = false;
    new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; scan(); });
    }).observe(document.body, { childList: true, subtree: true });
    scan();
})();
