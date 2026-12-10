const test = require('node:test');
const assert = require('node:assert/strict');

const core = require('../core.js');

const EXPECTED_SETTING_KEYS = [
    'suspendBigTabsSooner',
    'discardPinnedTabs',
    'lighterBackgroundTabs',
    'loadWhatYouSeeFirst',
    'preloadOnHover',
    'dnsPrefetch',
    'safeMode',
    'formProtection',
    'scrollRestore',
    'conflictDetect',
    'cookieBannerRemoval',
    'pageCleanup',
];

test('normalizeHost extracts a lowercase hostname from URLs and bare hosts', () => {
    assert.equal(core.normalizeHost('https://WWW.Example.COM/path?q=1'), 'www.example.com');
    assert.equal(core.normalizeHost('Example.com.'), 'example.com');
    assert.equal(core.normalizeHost('  example.com/some/path  '), 'example.com');
    assert.equal(core.normalizeHost('http://localhost:8080/x'), 'localhost');
    assert.equal(core.normalizeHost('not a url'), '');
    assert.equal(core.normalizeHost(''), '');
});

test('baseDomain returns the registrable site and respects common two-part suffixes', () => {
    assert.equal(core.baseDomain('https://www.example.com/a'), 'example.com');
    assert.equal(core.baseDomain('a.b.example.co.uk'), 'example.co.uk');
    assert.equal(core.baseDomain('localhost'), 'localhost');
    assert.equal(core.baseDomain('127.0.0.1'), '127.0.0.1');
});

test('sanitizeSettings keeps known values, drops unknown keys and clamps numbers', () => {
    const clean = core.sanitizeSettings({
        idleMinutes: 7,
        bigTabMb: 5000,
        keepLogs: false,
        suspendBigTabsSooner: false,
        thirdPartyScripts: 'aggressive',
        purgeAfterMinutes: 0,
        exemptDomains: ['B.com', 'a.com', 'a.com', ''],
        alwaysSleepDomains: ['Example.com'],
        unknownKey: 'nope',
    });
    assert.equal(clean.idleMinutes, 5);
    assert.equal(clean.bigTabMb, 4000);
    assert.equal(clean.keepLogs, false);
    assert.equal(clean.suspendBigTabsSooner, false);
    assert.equal(clean.thirdPartyScripts, 'aggressive');
    assert.equal(clean.purgeAfterMinutes, 1);
    assert.deepEqual(clean.exemptDomains, ['b.com', 'a.com']);
    assert.deepEqual(clean.alwaysSleepDomains, ['example.com']);
    assert.equal('unknownKey' in clean, false);
});

test('mergeSettings fills defaults for missing values', () => {
    const merged = core.mergeSettings({ keepLogs: false });
    assert.equal(merged.keepLogs, false);
    assert.equal(core.mergeSettings(null).keepLogs, false);
    assert.equal(core.mergeSettings({}).keepLogs, false);
    assert.equal(merged.idleMinutes, core.DEFAULT_SETTINGS.idleMinutes);
    assert.deepEqual(merged.exemptDomains, []);
    assert.deepEqual(merged.alwaysSleepDomains, []);
});

test('hostMatches matches exact hosts and subdomains only', () => {
    assert.equal(core.hostMatches('example.com', ['example.com']), true);
    assert.equal(core.hostMatches('www.example.com', ['example.com']), true);
    assert.equal(core.hostMatches('notexample.com', ['example.com']), false);
    assert.equal(core.hostMatches('example.com', []), false);
});

test('addDomain and removeDomain produce sorted unique lists', () => {
    let list = core.addDomain([], 'https://WWW.Example.com/path');
    list = core.addDomain(list, 'example.com');
    list = core.addDomain(list, 'a.example.com');
    assert.deepEqual(list, ['a.example.com', 'example.com', 'www.example.com']);
    assert.deepEqual(core.removeDomain(list, 'example.com'), ['a.example.com', 'www.example.com']);
    assert.deepEqual(core.addDomain(list, ''), list);
});

test('isYesSleep and isNoSleep read their own lists', () => {
    const settings = core.mergeSettings({
        alwaysSleepDomains: ['sleep.example'],
        exemptDomains: ['awake.example'],
    });
    assert.equal(core.isYesSleep('https://a.sleep.example/x', settings), true);
    assert.equal(core.isYesSleep('https://awake.example/', settings), false);
    assert.equal(core.isNoSleep('https://a.awake.example/', settings), true);
    assert.equal(core.isNoSleep('https://sleep.example/', settings), false);
});

test('formatBytes and formatDuration stay human readable', () => {
    assert.equal(core.formatBytes(0), '0 B');
    assert.equal(core.formatBytes(1536), '2 KB');
    assert.equal(core.formatBytes(5 * 1024 ** 3), '5.00 GB');
    assert.equal(core.formatDuration(30_000), '<1m');
    assert.equal(core.formatDuration(5 * 60_000), '5m');
    assert.equal(core.formatDuration(65 * 60_000), '1h 5m');
});

test('sanitizeStats defaults and clamps values', () => {
    assert.deepEqual(core.sanitizeStats(null), {
        installedAt: 0,
        lastActiveAt: 0,
        activeMs: 0,
        suspendedCount: 0,
        estimatedBytesFreed: 0,
        blockedListCleared: false,
    });
    const stats = core.sanitizeStats({
        installedAt: 10,
        lastActiveAt: 20,
        activeMs: 30,
        suspendedCount: 4,
        estimatedBytesFreed: 50,
        blockedListCleared: true,
    });
    assert.equal(stats.suspendedCount, 4);
    assert.equal(stats.blockedListCleared, true);
});

test('resetStatsForPurge clears counters but keeps active time', () => {
    const before = {
        installedAt: 100,
        lastActiveAt: 200,
        activeMs: 300,
        suspendedCount: 9,
        estimatedBytesFreed: 999,
        blockedListCleared: false,
    };
    const after = core.resetStatsForPurge(before, 400);
    assert.equal(after.installedAt, 100);
    assert.equal(after.activeMs, 300);
    assert.equal(after.lastActiveAt, 400);
    assert.equal(after.suspendedCount, 0);
    assert.equal(after.estimatedBytesFreed, 0);
    assert.equal(after.blockedListCleared, true);
});

test('appendLog caps history and keeps nothing when Keep Logs is off', () => {
    const entry = { ts: 1, level: 'warn', msg: 'x' };
    assert.deepEqual(core.appendLog([], entry, false), []);
    const many = Array.from({ length: 500 }, (_, i) => ({ ts: i, level: 'info', msg: String(i) }));
    const appended = core.appendLog(many, entry, true);
    assert.equal(appended.length, 500);
    assert.equal(appended[499], entry);
    assert.equal(appended[0].ts, 1);
});

test('every settings toggle has a concise tooltip', () => {
    for (const key of EXPECTED_SETTING_KEYS) {
        const tip = core.SETTING_TOOLTIPS[key];
        assert.equal(typeof tip, 'string', `missing tooltip for ${key}`);
        assert.ok(tip.length > 0, `empty tooltip for ${key}`);
        assert.ok(tip.length <= 100, `${key} tooltip is ${tip.length} chars`);
    }
    for (const key of ['yesSleep', 'noSleep']) {
        const tip = core.LIST_TOOLTIPS[key];
        assert.equal(typeof tip, 'string');
        assert.ok(tip.length > 0 && tip.length <= 100);
    }
});