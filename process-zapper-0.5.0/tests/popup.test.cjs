const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseHTML } = require('linkedom');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'popup.html'), 'utf8');

function makeBrowser(seed = {}) {
    const data = {
        settings: {
            idleMinutes: 5,
            bigTabMb: 150,
            suspendBigTabsSooner: true,
            lighterBackgroundTabs: true,
            loadWhatYouSeeFirst: true,
            preloadOnHover: true,
            dnsPrefetch: false,
            safeMode: true,
            formProtection: true,
            scrollRestore: true,
            conflictDetect: true,
            thirdPartyScripts: 'conservative',
            cookieBannerRemoval: true,
            pageCleanup: true,
            purgeAfterMinutes: 30,
            exemptDomains: [],
            alwaysSleepDomains: [],
            discardPinnedTabs: true,
            keepLogs: true,
            ...(seed.settings || {}),
        },
        tab_state: seed.tab_state || {},
        stats: seed.stats || {
            installedAt: 1,
            lastActiveAt: 1,
            activeMs: 0,
            suspendedCount: 0,
            estimatedBytesFreed: 0,
        },
        safe_mode: seed.safe_mode || {},
        logs: seed.logs || [],
    };
    const sent = [];
    return {
        data,
        sent,
        storage: {
            local: {
                async get(keys) {
                    if (keys == null) return { ...data };
                    if (typeof keys === 'string') return { [keys]: data[keys] };
                    if (Array.isArray(keys)) {
                        const out = {};
                        for (const key of keys) out[key] = data[key];
                        return out;
                    }
                    const out = {};
                    for (const [key, fallback] of Object.entries(keys)) {
                        out[key] = data[key] === undefined ? fallback : data[key];
                    }
                    return out;
                },
                async set(values) {
                    Object.assign(data, values);
                },
            },
        },
        runtime: {
            async sendMessage(message) {
                sent.push(message);
                return { ok: true };
            },
        },
        tabs: {
            async query(query) {
                if (query && query.active) {
                    return [{ id: 1, url: 'https://www.example.co.uk/page', active: true }];
                }
                return [
                    {
                        id: 1,
                        url: 'https://www.example.co.uk/page',
                        active: true,
                        pinned: false,
                        audible: false,
                        discarded: false,
                    },
                ];
            },
        },
    };
}

async function mount(seed) {
    const { window, document } = parseHTML(html);
    global.window = window;
    global.document = document;
    global.navigator = window.navigator;
    global.HTMLElement = window.HTMLElement;
    global.Node = window.Node;
    global.Event = window.Event;
    global.MouseEvent = window.MouseEvent;
    global.browser = makeBrowser(seed);
    global.__PZ_POPUP_NO_AUTO__ = true;
    delete require.cache[require.resolve('../popup.js')];
    require('../popup.js');
    await global.PZPopup.init();
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve));
    return { window, document, browser: global.browser };
}

function click(document, id) {
    const el = document.getElementById(id);
    assert.ok(el, `missing #${id}`);
    el.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true }));
}

function setValue(document, id, value) {
    const el = document.getElementById(id);
    assert.ok(el, `missing #${id}`);
    el.value = value;
}

test('popup renders Process Zapper, Keep Logs and the dark-red purge button', async () => {
    const { document } = await mount();
    assert.match(document.querySelector('h1').textContent, /Process Zapper/);
    const keep = document.getElementById('keep-logs');
    assert.equal(keep.textContent.trim(), 'Yes');
    assert.equal(keep.getAttribute('aria-checked'), 'true');
    const purge = document.getElementById('purge');
    assert.equal(purge.textContent.trim(), 'Purge logs');
    assert.ok(purge.classList.contains('purge'));
});

test('Keep Logs toggles Yes/No and persists the setting', async () => {
    const { document, browser } = await mount();
    click(document, 'keep-logs');
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve));
    let keep = document.getElementById('keep-logs');
    assert.equal(keep.textContent.trim(), 'No');
    assert.equal(keep.getAttribute('aria-checked'), 'false');
    assert.equal(browser.data.settings.keepLogs, false);
    click(document, 'keep-logs');
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve));
    keep = document.getElementById('keep-logs');
    assert.equal(keep.textContent.trim(), 'Yes');
    assert.equal(browser.data.settings.keepLogs, true);
});

test('both sleep lists have titles, info tooltips, add controls and remove-all', async () => {
    const { document } = await mount();
    for (const prefix of ['yes', 'no']) {
        assert.ok(document.getElementById(`${prefix}-sleep`), `missing #${prefix}-sleep section`);
        assert.ok(document.getElementById(`${prefix}-add-site`));
        assert.ok(document.getElementById(`${prefix}-input`));
        assert.ok(document.getElementById(`${prefix}-add`));
        assert.ok(document.getElementById(`${prefix}-panel`));
        assert.ok(document.getElementById(`${prefix}-list`));
        assert.ok(document.getElementById(`${prefix}-remove-all`));
        const info = document.querySelector(`#${prefix}-sleep .info`);
        assert.ok(info, `missing info icon for ${prefix}`);
        assert.ok(info.getAttribute('data-tip').length <= 100);
    }
    assert.match(document.getElementById('yes-sleep').textContent, /Yes Sleep/);
    assert.match(document.getElementById('no-sleep').textContent, /No Sleep/);
});

test('Add this site (TLD) sits right-aligned in each sleep-list title row', async () => {
    const { document } = await mount();
    for (const prefix of ['yes', 'no']) {
        const section = document.getElementById(`${prefix}-sleep`);
        const title = section.querySelector('.section-title');
        const addSite = document.getElementById(`${prefix}-add-site`);
        assert.ok(addSite.parentElement === title, `${prefix}-add-site should be in the title row`);
        assert.ok(addSite.classList.contains('title-action'));
        assert.ok(title.lastElementChild === addSite, `${prefix}-add-site should be rightmost`);
        assert.equal(section.querySelectorAll('.row').length, 1, `${prefix} should only keep the custom URL row`);
    }
});

test('custom URLs and Add this site (TLD) populate the right list', async () => {
    const { document, browser } = await mount();
    setValue(document, 'yes-input', 'https://Sub.Example.com/some/path');
    click(document, 'yes-add');
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(browser.data.settings.alwaysSleepDomains, ['sub.example.com']);
    assert.match(document.getElementById('yes-list').textContent, /sub\.example\.com/);
    assert.equal(document.getElementById('yes-count').textContent, '1');

    click(document, 'no-add-site');
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(browser.data.settings.exemptDomains, ['example.co.uk']);
    assert.match(document.getElementById('no-list').textContent, /example\.co\.uk/);
});

test('each list row has a remove button and remove all empties the list', async () => {
    const { document, browser } = await mount({
        settings: {
            alwaysSleepDomains: ['a.example', 'b.example'],
            exemptDomains: ['c.example'],
        },
    });
    const yesButtons = [...document.querySelectorAll('#yes-list button')];
    const removeButtons = yesButtons.filter((b) => b.textContent.trim() === 'remove');
    assert.equal(removeButtons.length, 2);
    removeButtons[0].dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true }));
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(browser.data.settings.alwaysSleepDomains, ['b.example']);

    click(document, 'no-remove-all');
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(browser.data.settings.exemptDomains, []);
});

test('show all is a details toggle with a scrollable list', async () => {
    const { document } = await mount({ settings: { alwaysSleepDomains: ['a.example'] } });
    const panel = document.getElementById('yes-panel');
    assert.equal(panel.tagName.toLowerCase(), 'details');
    assert.equal(panel.hasAttribute('open'), false);
    assert.match(panel.querySelector('summary').textContent, /show all/);
    assert.ok(document.getElementById('yes-list').classList.contains('scroll'));
});

test('purge sends purge-now and a cleared blocked list stays at zero until the tier changes', async () => {
    const { document, browser } = await mount({
        stats: {
            installedAt: 1,
            lastActiveAt: 1,
            activeMs: 0,
            suspendedCount: 4,
            estimatedBytesFreed: 100,
            blockedListCleared: true,
        },
    });
    assert.equal(document.getElementById('blocked-count').textContent, '0');
    click(document, 'purge');
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(browser.sent[0], { kind: 'purge-now' });

    const tier = document.getElementById('tier');
    tier.options[2].selected = true;
    tier.dispatchEvent(new window.Event('change', { bubbles: true }));
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve));
    assert.equal(browser.data.stats.blockedListCleared, false);
    assert.equal(document.getElementById('blocked-count').textContent, 'all');
});

test('every settings toggle has an info icon with a concise tooltip', async () => {
    const { document } = await mount();
    const toggles = [...document.querySelectorAll('.toggle')];
    assert.equal(toggles.length, 12);
    for (const toggle of toggles) {
        const info = toggle.querySelector('.info');
        assert.ok(info, `missing info icon in ${toggle.textContent.trim()}`);
        const tip = info.getAttribute('data-tip');
        assert.ok(tip && tip.length <= 100, `bad tooltip in ${toggle.textContent.trim()}`);
    }
});

test('popup CSS uses the requested palette', () => {
    const css = fs.readFileSync(path.join(ROOT, 'assets', 'popup.css'), 'utf8');
    assert.match(css, /--purge:\s*#A71D31/i);
    assert.match(css, /--deep:\s*#2C2B3C/i);
    assert.match(css, /--keep-on:\s*#2C2B3C/i);
    assert.match(css, /--cyan:\s*#1D839A/i);
    assert.doesNotMatch(css, /#780606/i);
    assert.doesNotMatch(css, /#03045[eE]/);
    assert.doesNotMatch(css, /#00b4d8/i);
});