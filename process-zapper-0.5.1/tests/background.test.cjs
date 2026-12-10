const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const BACKGROUND = path.join(__dirname, '..', 'background.js');

function makeStorage(seed = {}) {
    const data = { ...seed };
    const changeListeners = [];
    return {
        data,
        onChanged: {
            addListener(fn) {
                changeListeners.push(fn);
            },
        },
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
                const changes = {};
                for (const [key, value] of Object.entries(values)) {
                    changes[key] = { oldValue: data[key], newValue: value };
                    data[key] = value;
                }
                for (const fn of changeListeners) fn(changes, 'local');
            },
            async remove(keys) {
                const changes = {};
                for (const key of Array.isArray(keys) ? keys : [keys]) {
                    changes[key] = { oldValue: data[key], newValue: undefined };
                    delete data[key];
                }
                for (const fn of changeListeners) fn(changes, 'local');
            },
        },
        session: {
            async get() {
                return {};
            },
            async set() {},
            async setAccessLevel() {},
        },
    };
}

function makeBrowser(seed) {
    const storage = makeStorage(seed);
    const messageListeners = [];
    const noopEvent = () => ({ addListener() {} });
    return {
        storage,
        messageListeners,
        runtime: {
            id: 'process-zapper-test',
            onMessage: { addListener: (fn) => messageListeners.push(fn) },
            onInstalled: noopEvent(),
            onStartup: noopEvent(),
        },
        tabs: {
            async query() {
                return [];
            },
            async get() {
                return null;
            },
            async discard() {
                return true;
            },
            onActivated: noopEvent(),
            onRemoved: noopEvent(),
            onUpdated: noopEvent(),
        },
        alarms: {
            async create() {},
            async get() {
                return undefined;
            },
            async getAll() {
                return [];
            },
            onAlarm: noopEvent(),
        },
        webNavigation: { onErrorOccurred: noopEvent() },
        declarativeNetRequest: {
            async getDynamicRules() {
                return [];
            },
            async updateDynamicRules() {},
        },
    };
}

async function boot(seed) {
    const browser = makeBrowser(seed);
    const context = {
        browser,
        console,
        URL,
        Date,
        Math,
        Object,
        Array,
        Number,
        String,
        Boolean,
        JSON,
        Set,
        Map,
        Promise,
        Error,
        TypeError,
        parseInt,
        parseFloat,
        isNaN,
        isFinite,
        setTimeout,
        clearTimeout,
    };
    vm.createContext(context);
    vm.runInContext(fs.readFileSync(BACKGROUND, 'utf8'), context, { filename: 'background.js' });
    for (let i = 0; i < 8; i++) await new Promise((resolve) => setImmediate(resolve));
    return browser;
}

async function sendMessage(browser, message) {
    assert.equal(browser.messageListeners.length > 0, true, 'background registered a message listener');
    return browser.messageListeners[0](message, {});
}

const plain = (value) => JSON.parse(JSON.stringify(value));

const baseSettings = {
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
};

test('background defaults keep Keep Logs off (opt-in)', async () => {
    const browser = await boot({});
    assert.equal(browser.storage.data.settings.keepLogs, false);
});

test('purge-now clears logs, sleeping sites, counters and the blocked list view', async () => {
    const browser = await boot({
        settings: { ...baseSettings },
        logs: [{ ts: 1, level: 'warn', msg: 'old' }],
        stats: {
            installedAt: 100,
            lastActiveAt: 200,
            activeMs: 300,
            suspendedCount: 7,
            estimatedBytesFreed: 123456,
        },
        tab_state: {
            1: { url: 'https://a.example', title: 'A', lastActiveAt: 1, sleeping: true },
            2: { url: 'https://b.example', title: 'B', lastActiveAt: 2 },
        },
    });

    const reply = await sendMessage(browser, { kind: 'purge-now' });
    assert.equal(reply.ok, true);
    assert.deepEqual(plain(browser.storage.data.logs), []);
    assert.equal(browser.storage.data.stats.suspendedCount, 0);
    assert.equal(browser.storage.data.stats.estimatedBytesFreed, 0);
    assert.equal(browser.storage.data.stats.activeMs, 300);
    assert.equal(browser.storage.data.stats.installedAt, 100);
    assert.equal(browser.storage.data.stats.blockedListCleared, true);
    assert.equal('sleeping' in plain(browser.storage.data.tab_state)[1], false);
    assert.equal(browser.storage.data.tab_state[2].url, 'https://b.example');
});

test('Keep Logs off prevents new log entries and clears existing ones', async () => {
    const browser = await boot({
        settings: { ...baseSettings },
        logs: [{ ts: 1, level: 'warn', msg: 'old' }],
    });

    await browser.storage.local.set({ settings: { ...baseSettings, keepLogs: false } });
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(plain(browser.storage.data.logs), []);

    await sendMessage(browser, { kind: 'conflicts', domain: 'example.com', markers: ['other-suspender'] });
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(plain(browser.storage.data.logs), []);

    await browser.storage.local.set({ settings: { ...baseSettings, keepLogs: true } });
    await sendMessage(browser, { kind: 'conflicts', domain: 'example.com', markers: ['other-suspender'] });
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve));
    assert.equal(browser.storage.data.logs.length, 1);
    assert.match(browser.storage.data.logs[0].msg, /another tab suspender detected/);
});