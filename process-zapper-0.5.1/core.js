(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.PZCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const IDLE_CHOICES = [1, 2, 3, 5, 10];
    const TIERS = ['off', 'conservative', 'aggressive'];
    const BOOLEAN_KEYS = [
        'suspendBigTabsSooner',
        'lighterBackgroundTabs',
        'discardPinnedTabs',
        'loadWhatYouSeeFirst',
        'preloadOnHover',
        'dnsPrefetch',
        'safeMode',
        'formProtection',
        'scrollRestore',
        'conflictDetect',
        'cookieBannerRemoval',
        'pageCleanup',
        'keepLogs',
    ];

    const DEFAULT_SETTINGS = Object.freeze({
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
        keepLogs: false,
    });

    const DEFAULT_STATS = Object.freeze({
        installedAt: 0,
        lastActiveAt: 0,
        activeMs: 0,
        suspendedCount: 0,
        estimatedBytesFreed: 0,
        blockedListCleared: false,
    });

    const SETTING_TOOLTIPS = Object.freeze({
        suspendBigTabsSooner: 'Sleeps memory-heavy tabs earlier. Frees RAM sooner; big pages may reload more often.',
        discardPinnedTabs: 'Lets pinned tabs sleep too. Frees more RAM; pinned pages may reload when reopened.',
        lighterBackgroundTabs: 'Slows long timers in hidden tabs. Uses less CPU; some background updates may lag.',
        loadWhatYouSeeFirst: 'Delays off-screen images and frames. Pages feel lighter; some content loads as you scroll.',
        preloadOnHover: 'Fetches a link before you click. Opens faster; uses extra data and may warm unwanted pages.',
        dnsPrefetch: 'Resolves link domains early. Faster first visits; sends DNS lookups for links you may not open.',
        safeMode: 'Pauses features on sites that break. Avoids broken pages; some tabs stay unoptimized.',
        formProtection: 'Keeps tabs with unsent form data awake. Prevents lost text; uses more RAM.',
        scrollRestore: 'Returns to your old scroll spot after sleep. Easier reading; may jump on changing pages.',
        conflictDetect: 'Looks for rival suspender add-ons. Avoids conflicts; adds a small page check.',
        cookieBannerRemoval: 'Hides many cookie pop-ups. Cleaner pages; some consent choices may not register.',
        pageCleanup: 'Removes pop-ups and sticky clutter. Cleaner, lighter pages; may break some layouts.',
    });

    const LIST_TOOLTIPS = Object.freeze({
        yesSleep: 'Listed sites sleep as soon as they are idle. Saves RAM; pages may reload more often.',
        noSleep: 'Listed sites are never optimized. Keeps pages intact; uses more RAM and CPU.',
    });

    const MULTI_PART_SUFFIXES = new Set([
        'ac.uk', 'co.uk', 'gov.uk', 'me.uk', 'net.uk', 'org.uk', 'sch.uk',
        'com.au', 'net.au', 'org.au', 'edu.au', 'gov.au',
        'co.nz', 'net.nz', 'org.nz',
        'co.jp', 'ne.jp', 'or.jp',
        'co.in', 'net.in', 'org.in', 'firm.in', 'gen.in', 'ind.in',
        'com.br', 'net.br', 'org.br',
        'com.cn', 'net.cn', 'org.cn',
        'com.mx', 'com.tr', 'com.sg', 'com.hk', 'com.tw',
        'co.kr', 'or.kr', 'co.za', 'org.za',
        'com.ar', 'com.pl', 'com.ua', 'com.ru',
        'co.il', 'co.th', 'in.th', 'co.id', 'web.id', 'co.ve',
    ]);

    function isPlainObject(value) {
        return typeof value === 'object' && value !== null && !Array.isArray(value);
    }

    function normalizeHost(input) {
        let text = String(input ?? '').trim().toLowerCase();
        if (!text) return '';
        if (!/^[a-z][a-z0-9+.-]*:\/\//.test(text)) text = `http://${text}`;
        try {
            const url = new URL(text);
            if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
            return url.hostname.toLowerCase().replace(/\.$/, '');
        } catch {
            return '';
        }
    }

    function baseDomain(input) {
        const host = normalizeHost(input);
        if (!host) return '';
        if (host === 'localhost' || host.includes(':') || /^[\d.]+$/.test(host)) return host;
        const labels = host.split('.');
        if (labels.length <= 2) return host;
        const lastTwo = labels.slice(-2).join('.');
        if (MULTI_PART_SUFFIXES.has(lastTwo)) return labels.slice(-3).join('.');
        return lastTwo;
    }

    function sanitizeDomainList(value) {
        if (!Array.isArray(value)) return [];
        const seen = new Set();
        for (const item of value) {
            if (typeof item !== 'string') continue;
            const host = normalizeHost(item);
            if (host) seen.add(host);
        }
        return [...seen];
    }

    function normalizeIdle(value) {
        return IDLE_CHOICES.includes(value) ? value : DEFAULT_SETTINGS.idleMinutes;
    }

    function clampBigTab(value) {
        return Math.min(4000, Math.max(20, Math.round(value)));
    }

    function clampPurgeMinutes(value) {
        return Math.min(1440, Math.max(1, Math.trunc(value)));
    }

    function sanitizeSettings(raw) {
        if (!isPlainObject(raw)) return {};
        const clean = {};
        if (typeof raw.idleMinutes === 'number') clean.idleMinutes = normalizeIdle(raw.idleMinutes);
        if (typeof raw.bigTabMb === 'number' && Number.isFinite(raw.bigTabMb)) {
            clean.bigTabMb = clampBigTab(raw.bigTabMb);
        }
        for (const key of BOOLEAN_KEYS) {
            if (typeof raw[key] === 'boolean') clean[key] = raw[key];
        }
        if (typeof raw.thirdPartyScripts === 'string' && TIERS.includes(raw.thirdPartyScripts)) {
            clean.thirdPartyScripts = raw.thirdPartyScripts;
        }
        if (typeof raw.purgeAfterMinutes === 'number' && Number.isFinite(raw.purgeAfterMinutes)) {
            clean.purgeAfterMinutes = clampPurgeMinutes(raw.purgeAfterMinutes);
        }
        if (Array.isArray(raw.exemptDomains)) clean.exemptDomains = sanitizeDomainList(raw.exemptDomains);
        if (Array.isArray(raw.alwaysSleepDomains)) {
            clean.alwaysSleepDomains = sanitizeDomainList(raw.alwaysSleepDomains);
        }
        return clean;
    }

    function mergeSettings(raw) {
        const clean = sanitizeSettings(raw);
        return {
            ...DEFAULT_SETTINGS,
            ...clean,
            exemptDomains: [...(clean.exemptDomains || [])],
            alwaysSleepDomains: [...(clean.alwaysSleepDomains || [])],
        };
    }

    function hostMatches(host, list) {
        const normalized = normalizeHost(host);
        if (!normalized || !Array.isArray(list)) return false;
        for (const entry of list) {
            const domain = normalizeHost(entry);
            if (domain && (normalized === domain || normalized.endsWith(`.${domain}`))) return true;
        }
        return false;
    }

    function isYesSleep(url, settings) {
        return hostMatches(normalizeHost(url), settings?.alwaysSleepDomains || []);
    }

    function isNoSleep(url, settings) {
        return hostMatches(normalizeHost(url), settings?.exemptDomains || []);
    }

    function addDomain(list, input) {
        const host = normalizeHost(input);
        const current = Array.isArray(list) ? list : [];
        if (!host) return [...current];
        return [...new Set([...current, host])].sort();
    }

    function removeDomain(list, input) {
        const host = normalizeHost(input);
        const current = Array.isArray(list) ? list : [];
        if (!host) return [...current];
        return current.filter((entry) => entry !== host);
    }

    function formatBytes(bytes) {
        if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
        if (bytes < 1024) return `${Math.round(bytes)} B`;
        if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
        if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
        return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
    }

    function formatDuration(ms) {
        if (!Number.isFinite(ms) || ms < 6e4) return '<1m';
        const minutes = Math.floor(ms / 6e4);
        if (minutes < 60) return `${minutes}m`;
        const hours = Math.floor(minutes / 60);
        return hours < 24 ? `${hours}h ${minutes % 60}m` : `${Math.floor(hours / 24)}d ${hours % 24}h`;
    }

    function sanitizeStats(raw) {
        if (!isPlainObject(raw)) return { ...DEFAULT_STATS };
        const number = (value) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0);
        return {
            installedAt: number(raw.installedAt),
            lastActiveAt: number(raw.lastActiveAt),
            activeMs: number(raw.activeMs),
            suspendedCount: number(raw.suspendedCount),
            estimatedBytesFreed: number(raw.estimatedBytesFreed),
            blockedListCleared: raw.blockedListCleared === true,
        };
    }

    function resetStatsForPurge(stats, now) {
        return {
            ...sanitizeStats(stats),
            lastActiveAt: now,
            suspendedCount: 0,
            estimatedBytesFreed: 0,
            blockedListCleared: true,
        };
    }

    function appendLog(logs, entry, keepLogs, max = 500) {
        if (!keepLogs) return [];
        const current = Array.isArray(logs) ? logs : [];
        return [...current, entry].slice(-max);
    }

    return Object.freeze({
        IDLE_CHOICES,
        TIERS,
        BOOLEAN_KEYS,
        DEFAULT_SETTINGS,
        DEFAULT_STATS,
        SETTING_TOOLTIPS,
        LIST_TOOLTIPS,
        normalizeHost,
        baseDomain,
        sanitizeDomainList,
        sanitizeSettings,
        mergeSettings,
        hostMatches,
        isYesSleep,
        isNoSleep,
        addDomain,
        removeDomain,
        formatBytes,
        formatDuration,
        sanitizeStats,
        resetStatsForPurge,
        appendLog,
    });
});