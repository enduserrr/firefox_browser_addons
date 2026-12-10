(function (root) {
    'use strict';

    const core = root.PZCore || (typeof require === 'function' ? require('./core.js') : null);
    if (!core) throw new Error('Process Zapper: core.js is required');

    const KEYS = {
        settings: 'settings',
        tabState: 'tab_state',
        safeMode: 'safe_mode',
        stats: 'stats',
        logs: 'logs',
    };

    const BUILTIN_AWAKE = `docs.google.com,figma.com,miro.com,notion.so,linear.app,github.com,gitlab.com,bitbucket.org,zoom.us,meet.google.com,teams.microsoft.com,discord.com,slack.com,chatgpt.com,claude.ai,youtube.com,vimeo.com,twitch.tv,open.spotify.com,soundcloud.com,dropbox.com,drive.google.com,console.aws.amazon.com,console.cloud.google.com,portal.azure.com,vscode.dev,replit.com,codepen.io,trello.com,asana.com`.split(',');

    const BLOCKED_HOSTS = `analytics.tiktok.com,analytics.twitter.com,api.amplitude.com,api.segment.io,app.popt.in,bat.bing.com,browser.sentry-cdn.com,cdn.amplitude.com,cdn.attn.tv,cdn.cookielaw.org,cdn.heapanalytics.com,cdn.livechatinc.com,cdn.matomo.cloud,cdn.mixpanel.com,cdn.onesignal.com,cdn.pushcrew.com,cdn.ravenjs.com,cdn.segment.com,cdn.usefathom.com,clarity.ms,connect.facebook.net,google-analytics.com,googleadservices.com,googletagmanager.com,js.driftt.com,js.hs-analytics.net,js.hs-scripts.com,js.intercomcdn.com,js.sentry-cdn.com,matomo.cloud,plausible.io,px.ads.linkedin.com,sc-static.net,script.crazyegg.com,script.hotjar.com,sdk.fastly-insights.com,sdk.vercel-insights.com,snap.licdn.com,static.ads-twitter.com,static.cloudflareinsights.com,static.hotjar.com,static.klaviyo.com,static.leadpages.net,static.olark.com,umami.is,va.vercel-scripts.com,widget.intercom.io,widget.privy.com`.split(',');

    const LIST_KEYS = {
        yes: 'alwaysSleepDomains',
        no: 'exemptDomains',
    };

    const MB = 1048576;
    const DEFAULT_ACTIVITY = { domNodes: 0, iframes: 0, hasMedia: false, timerDensity: 0 };

    let settings = core.mergeSettings(null);
    let tabState = {};
    let stats = core.sanitizeStats(null);
    let disabledHosts = [];
    let excludedIds = [];
    let currentHost = '';
    let saveError = false;
    let initialized = false;

    const $ = (id) => document.getElementById(id);

    function isPlainObject(value) {
        return typeof value === 'object' && value !== null && !Array.isArray(value);
    }

    function sanitizeTabState(raw) {
        if (!isPlainObject(raw)) return {};
        const clean = {};
        for (const [id, entry] of Object.entries(raw)) {
            if (!isPlainObject(entry)) continue;
            if (typeof entry.url !== 'string') continue;
            if (typeof entry.lastActiveAt !== 'number' || !Number.isFinite(entry.lastActiveAt)) continue;
            const item = {
                url: entry.url,
                title: typeof entry.title === 'string' ? entry.title : '',
                lastActiveAt: entry.lastActiveAt,
            };
            if (entry.sleeping === true) item.sleeping = true;
            if (isPlainObject(entry.activity)) item.activity = { ...entry.activity };
            clean[id] = item;
        }
        return clean;
    }

    async function activeHost() {
        try {
            const tabs = await root.browser.tabs.query({ active: true, currentWindow: true });
            return core.normalizeHost(tabs[0]?.url || '');
        } catch {
            return '';
        }
    }

    async function load() {
        try {
            const data = await root.browser.storage.local.get([
                KEYS.settings,
                KEYS.tabState,
                KEYS.stats,
                KEYS.safeMode,
            ]);
            settings = core.mergeSettings(data[KEYS.settings]);
            tabState = sanitizeTabState(data[KEYS.tabState]);
            stats = core.sanitizeStats(data[KEYS.stats]);
            const safe = isPlainObject(data[KEYS.safeMode]) ? data[KEYS.safeMode] : {};
            const now = Date.now();
            disabledHosts = Object.keys(safe).filter(
                (host) => safe[host] && typeof safe[host].disabledUntil === 'number' && safe[host].disabledUntil > now,
            );
            const excluded = new Set();
            try {
                for (const tab of await root.browser.tabs.query({})) {
                    if (tab.id === undefined) continue;
                    if (tab.active === true || tab.audible === true || tab.discarded === true) {
                        excluded.add(String(tab.id));
                    }
                    if (!settings.discardPinnedTabs && tab.pinned === true) excluded.add(String(tab.id));
                }
            } catch {}
            excludedIds = [...excluded];
            currentHost = await activeHost();
        } catch (error) {
            console.warn('[process-zapper] could not read storage', error);
        }
    }

    function estimateBytes(activity) {
        const a = activity || DEFAULT_ACTIVITY;
        const bytes =
            12 * MB +
            (a.domNodes || 0) * 1536 +
            (a.iframes || 0) * 8 * MB +
            (a.hasMedia ? 40 * MB : 0) +
            (a.timerDensity || 0) * 0.3 * MB;
        return Math.round(Math.min(400 * MB, Math.max(5 * MB, bytes)));
    }

    function isBig(entry) {
        return estimateBytes(entry.activity) >= settings.bigTabMb * MB;
    }

    function isExcluded(url) {
        if (!/^https?:\/\//i.test(url) || url.includes('/suspended.html')) return true;
        const host = core.normalizeHost(url);
        if (!host) return true;
        if (core.hostMatches(host, BUILTIN_AWAKE)) return true;
        if (core.hostMatches(host, settings.exemptDomains)) return true;
        if (disabledHosts.includes(host)) return true;
        return false;
    }

    function idleThreshold(entry) {
        if (core.hostMatches(core.normalizeHost(entry.url), settings.alwaysSleepDomains)) return 0;
        const base = settings.idleMinutes * 6e4;
        return isBig(entry) ? base * 0.7 : base;
    }

    function idleCount(now) {
        let count = 0;
        const excluded = new Set(excludedIds);
        for (const [id, entry] of Object.entries(tabState)) {
            if (entry.sleeping === true || excluded.has(id)) continue;
            if (isExcluded(entry.url)) continue;
            if (now - entry.lastActiveAt >= idleThreshold(entry)) count += 1;
        }
        return count;
    }

    function listItem(title, detail) {
        const li = document.createElement('li');
        const titleEl = document.createElement('span');
        titleEl.className = 'item-title';
        titleEl.textContent = title;
        const detailEl = document.createElement('span');
        detailEl.className = 'item-detail';
        detailEl.textContent = detail;
        li.append(titleEl, detailEl);
        return li;
    }

    function emptyItem(text) {
        const li = document.createElement('li');
        li.className = 'empty';
        li.textContent = text;
        return li;
    }

    function renderKeepLogs() {
        const button = $('keep-logs');
        if (!button) return;
        const on = settings.keepLogs !== false;
        button.textContent = on ? 'Yes' : 'No';
        button.setAttribute('aria-checked', String(on));
        button.classList.toggle('is-on', on);
        button.classList.toggle('is-off', !on);
    }

    function setSelectValue(select, value) {
        if (!select) return;
        const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(select), 'value');
        if (descriptor?.set) {
            select.value = value;
            return;
        }
        for (const option of select.options || []) option.selected = option.value === value;
    }

    function renderSettings() {
        for (const radio of document.querySelectorAll('input[name="idle"]')) {
            radio.checked = Number(radio.value) === settings.idleMinutes;
        }
        const bigTab = $('big-tab');
        if (bigTab) bigTab.value = String(settings.bigTabMb);
        setSelectValue($('tier'), settings.thirdPartyScripts);
        for (const checkbox of document.querySelectorAll('input[type="checkbox"][data-key]')) {
            const key = checkbox.dataset.key;
            if (Object.prototype.hasOwnProperty.call(settings, key)) checkbox.checked = settings[key] === true;
        }
        renderKeepLogs();
    }

    function renderStats() {
        const entries = Object.values(tabState);
        const sleeping = entries.filter((entry) => entry.sleeping === true).length;
        const total = entries.length;
        const status = $('status');
        if (status) {
            status.textContent = `${sleeping} of ${total} tabs asleep${saveError ? ' · settings not saved' : ''}`;
        }
        const sleepNow = $('sleep-now');
        if (sleepNow) {
            const idle = idleCount(Date.now());
            sleepNow.textContent = `Sleep ${idle} idle tab${idle === 1 ? '' : 's'} now`;
        }
        const asleepCount = $('asleep-count');
        if (asleepCount) asleepCount.textContent = `${sleeping} tab${sleeping === 1 ? '' : 's'} slept`;

        const saved = $('saved');
        if (!saved) return;
        saved.textContent = '';
        if (stats.installedAt === 0) {
            saved.textContent = 'No savings recorded yet';
            return;
        }
        const activeMs = stats.activeMs + Math.max(0, Date.now() - stats.lastActiveAt);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'link inline';
        button.textContent = `${stats.suspendedCount} tab${stats.suspendedCount === 1 ? '' : 's'} slept`;
        button.addEventListener('click', () => void toggleAsleep());
        saved.append(
            `≈ ${core.formatBytes(stats.estimatedBytesFreed)} RAM freed (est.) · `,
            button,
            ` · active ${core.formatDuration(activeMs)}`,
        );
    }

    function renderAsleepList() {
        const list = $('asleep-list');
        if (!list) return;
        list.textContent = '';
        const asleep = Object.values(tabState).filter((entry) => entry.sleeping === true);
        asleep.sort((a, b) => (a.title || a.url).localeCompare(b.title || b.url));
        if (asleep.length === 0) {
            list.append(emptyItem('Nothing asleep right now.'));
            return;
        }
        for (const entry of asleep) {
            list.append(listItem(entry.title || core.normalizeHost(entry.url) || 'Untitled', entry.url));
        }
    }

    async function toggleAsleep() {
        const panel = $('asleep-panel');
        if (!panel) return;
        if (panel.open) {
            panel.open = false;
            return;
        }
        await load();
        render();
        panel.open = true;
        panel.scrollIntoView?.({ block: 'nearest' });
    }

    function renderDomainList(prefix) {
        const key = LIST_KEYS[prefix];
        const domains = settings[key] || [];
        const count = $(`${prefix}-count`);
        const list = $(`${prefix}-list`);
        if (count) count.textContent = String(domains.length);
        if (!list) return;
        list.textContent = '';
        if (domains.length === 0) {
            list.append(emptyItem('No domains yet.'));
            return;
        }
        for (const domain of domains) {
            const li = document.createElement('li');
            li.className = 'domain-row';
            const title = document.createElement('span');
            title.className = 'item-title';
            title.textContent = domain;
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'remove-item';
            remove.textContent = 'remove';
            remove.setAttribute('aria-label', `Remove ${domain}`);
            remove.addEventListener('click', () => {
                void saveSettings({ [key]: core.removeDomain(settings[key], domain) });
            });
            li.append(title, remove);
            list.append(li);
        }
    }

    function renderLists() {
        renderDomainList('yes');
        renderDomainList('no');
    }

    function renderBlocked() {
        const list = $('blocked-list');
        const count = $('blocked-count');
        if (!list || !count) return;
        list.textContent = '';
        if (stats.blockedListCleared) {
            count.textContent = '0';
            list.append(emptyItem('Cleared by Purge logs.'));
            return;
        }
        if (settings.thirdPartyScripts === 'off') {
            count.textContent = '0';
            list.append(emptyItem('Blocking is off.'));
            return;
        }
        if (settings.thirdPartyScripts === 'aggressive') {
            count.textContent = 'all';
            list.append(listItem('Every third-party script', 'except the auth/payment allowlist'));
            return;
        }
        const hosts = [...BLOCKED_HOSTS].sort();
        count.textContent = String(hosts.length);
        for (const host of hosts) list.append(listItem(host, 'script request blocked'));
    }

    function render() {
        renderSettings();
        renderStats();
        renderLists();
        renderBlocked();
        renderAsleepList();
    }

    async function saveSettings(patch) {
        const clean = core.sanitizeSettings(patch);
        if (Object.keys(clean).length === 0) {
            render();
            return true;
        }
        settings = { ...settings, ...clean };
        if (clean.keepLogs === false) {
            try {
                await root.browser.storage.local.set({ [KEYS.logs]: [] });
            } catch {}
        }
        if (clean.thirdPartyScripts !== undefined) {
            stats = { ...stats, blockedListCleared: false };
            try {
                await root.browser.storage.local.set({ [KEYS.stats]: stats });
            } catch {}
        }
        render();
        try {
            await root.browser.storage.local.set({ [KEYS.settings]: settings });
            saveError = false;
        } catch (error) {
            saveError = true;
            console.warn('[process-zapper] could not save settings', error);
        }
        render();
        return !saveError;
    }

    async function addCustom(prefix) {
        const input = $(`${prefix}-input`);
        if (!input) return;
        const host = core.normalizeHost(input.value);
        if (!host) return;
        const key = LIST_KEYS[prefix];
        await saveSettings({ [key]: core.addDomain(settings[key], host) });
        input.value = '';
    }

    async function addCurrentSite(prefix) {
        const domain = core.baseDomain(currentHost);
        if (!domain) return;
        const key = LIST_KEYS[prefix];
        await saveSettings({ [key]: core.addDomain(settings[key], domain) });
    }

    async function removeAll(prefix) {
        const key = LIST_KEYS[prefix];
        await saveSettings({ [key]: [] });
    }

    async function purge() {
        const button = $('purge');
        if (button) button.disabled = true;
        try {
            await root.browser.runtime.sendMessage({ kind: 'purge-now' });
        } catch (error) {
            console.warn('[process-zapper] purge failed', error);
        }
        await load();
        render();
        if (button) button.disabled = false;
    }

    async function sleepNow() {
        const button = $('sleep-now');
        if (button) button.disabled = true;
        try {
            await root.browser.runtime.sendMessage({ kind: 'sleep-now' });
        } catch (error) {
            console.warn('[process-zapper] sleep-now failed', error);
        }
        await load();
        render();
        if ($('asleep-panel')?.open) renderAsleepList();
        if (button) button.disabled = false;
    }

    function bind() {
        for (const radio of document.querySelectorAll('input[name="idle"]')) {
            radio.addEventListener('change', () => {
                if (radio.checked) void saveSettings({ idleMinutes: Number(radio.value) });
            });
        }
        $('big-tab')?.addEventListener('change', (event) => {
            void saveSettings({ bigTabMb: Number(event.target.value) });
        });
        $('tier')?.addEventListener('change', (event) => {
            void saveSettings({ thirdPartyScripts: event.target.value });
        });
        for (const checkbox of document.querySelectorAll('input[type="checkbox"][data-key]')) {
            checkbox.addEventListener('change', () => {
                void saveSettings({ [checkbox.dataset.key]: checkbox.checked });
            });
        }
        $('keep-logs')?.addEventListener('click', () => {
            void saveSettings({ keepLogs: settings.keepLogs === false });
        });
        $('purge')?.addEventListener('click', () => void purge());
        $('sleep-now')?.addEventListener('click', () => void sleepNow());
        for (const prefix of ['yes', 'no']) {
            $(`${prefix}-add`)?.addEventListener('click', () => void addCustom(prefix));
            $(`${prefix}-input`)?.addEventListener('keydown', (event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    void addCustom(prefix);
                }
            });
            $(`${prefix}-add-site`)?.addEventListener('click', () => void addCurrentSite(prefix));
            $(`${prefix}-remove-all`)?.addEventListener('click', () => void removeAll(prefix));
            const panel = $(`${prefix}-panel`);
            panel?.addEventListener('toggle', () => {
                if (panel.open) renderDomainList(prefix);
            });
        }
        $('asleep-panel')?.addEventListener('toggle', () => {
            if ($('asleep-panel').open) renderAsleepList();
        });
        document.addEventListener('click', (event) => {
            if (event.target?.classList?.contains('info')) {
                event.preventDefault();
                event.stopPropagation();
            }
        });
    }

    async function init() {
        if (initialized) return;
        initialized = true;
        bind();
        await load();
        render();
        const yesButton = $('yes-add-site');
        const noButton = $('no-add-site');
        const title = currentHost ? `Add ${core.baseDomain(currentHost)} (TLD)` : 'No active site';
        if (yesButton) {
            yesButton.title = title;
            yesButton.disabled = !currentHost;
        }
        if (noButton) {
            noButton.title = title;
            noButton.disabled = !currentHost;
        }
    }

    root.PZPopup = { init, load, render };

    if (!root.__PZ_POPUP_NO_AUTO__) {
        const start = () => {
            root.PZPopup.init().catch((error) => console.error('[process-zapper] popup failed', error));
        };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', start, { once: true });
        } else {
            start();
        }
    }
})(typeof globalThis !== 'undefined' ? globalThis : this);