var background = (function() {
    var e = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;

    function t(e) {
        return e == null || typeof e == `function` ? {
            main: e
        } : e
    }
    var n = `docs.google.com,figma.com,miro.com,notion.so,linear.app,github.com,gitlab.com,bitbucket.org,zoom.us,meet.google.com,teams.microsoft.com,discord.com,slack.com,chatgpt.com,claude.ai,youtube.com,vimeo.com,twitch.tv,open.spotify.com,soundcloud.com,dropbox.com,drive.google.com,console.aws.amazon.com,console.cloud.google.com,portal.azure.com,vscode.dev,replit.com,codepen.io,trello.com,asana.com`.split(`,`),
        r = n;

    function i(e, t) {
        let n = e.trim().toLowerCase();
        if (!n) return !1;
        for (let e of t) {
            let t = e.trim().toLowerCase();
            if (t && (n === t || n.endsWith(`.${t}`))) return !0
        }
        return !1
    }

    function a(e, t = []) {
        return i(e, [...r, ...t])
    }

    function o(e) {
        let t;
        try {
            t = new URL(e)
        } catch {
            return !1
        }
        return t.protocol === `http:` || t.protocol === `https:`
    }

    function s(e) {
        try {
            return new URL(e).hostname.toLowerCase()
        } catch {
            return ``
        }
    }
    var c = {
            settings: `settings`,
            tabState: `tab_state`,
            safeMode: `safe_mode`,
            formState: `form_state`,
            scrollState: `scroll_state`,
            logs: `logs`,
            stats: `stats`
        },
        l = 6e4,
        u = (e, t) => e - Math.max(0, t) * l,
        d = (e, t) => e.ts < t,
        f = (e, t, n) => {
            let r = u(t, n);
            return e.filter(e => !d(e, r))
        },
        p = 864e5,
        m = 2;

    function h(e) {
        return e.loadFailed && e.domEmpty
    }

    function g(e) {
        return e.toLowerCase()
    }

    function _(e, t, n) {
        let r = g(t);
        if (r === ``) return e;
        let i = e[r];
        if (i === void 0) return {
            ...e,
            [r]: {
                strikes: 1,
                disabledUntil: 0
            }
        };
        let a = i.strikes + 1,
            o = a >= m ? n + p : i.disabledUntil;
        return {
            ...e,
            [r]: {
                strikes: a,
                disabledUntil: o
            }
        }
    }

    function v(e, t, n) {
        let r = e[g(t)];
        return r !== void 0 && r.disabledUntil > n
    }
    var ee = [1, 2, 3, 5, 10],
        te = 5,
        y = {
            idleMinutes: 5,
            bigTabMb: 150,
            suspendBigTabsSooner: !0,
            lighterBackgroundTabs: !0,
            loadWhatYouSeeFirst: !0,
            preloadOnHover: !0,
            dnsPrefetch: !1,
            safeMode: !0,
            formProtection: !0,
            scrollRestore: !0,
            conflictDetect: !0,
            thirdPartyScripts: `conservative`,
            cookieBannerRemoval: !0,
            pageCleanup: !0,
            purgeAfterMinutes: 30,
            exemptDomains: [],
            alwaysSleepDomains: [],
            discardPinnedTabs: !0,
            keepLogs: !1
        },
        ne = e => ee.includes(e) ? e : te,
        re = 1,
        ie = 1440,
        ae = 20,
        oe = 4e3,
        se = e => Math.min(oe, Math.max(ae, Math.round(e))),
        ce = [`suspendBigTabsSooner`, `lighterBackgroundTabs`, `discardPinnedTabs`, `loadWhatYouSeeFirst`, `preloadOnHover`, `dnsPrefetch`, `safeMode`, `formProtection`, `scrollRestore`, `conflictDetect`, `cookieBannerRemoval`, `pageCleanup`, `keepLogs`],
        le = [`off`, `conservative`, `aggressive`],
        ue = e => typeof e == `string` && le.includes(e),
        de = e => Math.min(ie, Math.max(re, Math.trunc(e))),
        fe = e => {
            let t = new Set;
            for (let n of e) {
                if (typeof n != `string`) continue;
                let e = n.trim().toLowerCase();
                e !== `` && t.add(e)
            }
            return [...t]
        },
        pe = e => {
            let t = {};
            typeof e.idleMinutes == `number` && (t.idleMinutes = ne(e.idleMinutes));
            let n = e.bigTabMb;
            typeof n == `number` && Number.isFinite(n) && (t.bigTabMb = se(n));
            for (let n of ce) {
                let r = e[n];
                typeof r == `boolean` && (t[n] = r)
            }
            let r = e.thirdPartyScripts;
            ue(r) && (t.thirdPartyScripts = r);
            let i = e.purgeAfterMinutes;
            typeof i == `number` && Number.isFinite(i) && (t.purgeAfterMinutes = de(i));
            let a = e.exemptDomains;
            Array.isArray(a) && (t.exemptDomains = fe(a));
            let o = e.alwaysSleepDomains;
            return Array.isArray(o) && (t.alwaysSleepDomains = fe(o)), t
        },
        me = () => ({
            ...y,
            exemptDomains: [...y.exemptDomains]
        }),
        he = e => typeof e == `object` && !!e && !Array.isArray(e),
        b = e => {
            let t = me();
            return he(e) ? {
                ...t,
                ...pe(e)
            } : t
        },
        x = 1048576,
        ge = 12 * x,
        _e = 1536,
        ve = 8 * x,
        ye = 40 * x,
        be = .3 * x,
        xe = 5 * x,
        Se = 400 * x,
        Ce = {
            installedAt: 0,
            lastActiveAt: 0,
            activeMs: 0,
            suspendedCount: 0,
            estimatedBytesFreed: 0,
            blockedListCleared: !1
        };

    function S(e) {
        return {
            installedAt: e,
            lastActiveAt: e,
            activeMs: 0,
            suspendedCount: 0,
            estimatedBytesFreed: 0,
            blockedListCleared: !1
        }
    }

    function we(e, t) {
        let n = Math.max(0, t - e.lastActiveAt);
        return {
            ...e,
            activeMs: e.activeMs + n,
            lastActiveAt: t
        }
    }

    function Te(e, t) {
        return t - e.lastActiveAt > 6e5 ? {
            ...e,
            lastActiveAt: t
        } : e
    }

    function C(e) {
        let t = ge + e.domNodes * _e + e.iframes * ve + (e.hasMedia ? ye : 0) + e.timerDensity * be;
        return Math.round(Math.min(Se, Math.max(xe, t)))
    }

    function Ee(e, t) {
        return {
            ...e,
            suspendedCount: e.suspendedCount + 1,
            estimatedBytesFreed: e.estimatedBytesFreed + C(t)
        }
    }

    function De(e, t) {
        if (e.pinned || e.audible) return 0;
        let n = e.now - e.lastActiveAt;
        if (n < t.idleThresholdMs) return 0;
        let r = e.domNodes / 500 + e.iframes * 2 + (e.hasMedia ? 3 : 0) + e.timerDensity,
            i = t.bigTabBias > 1 ? r * t.bigTabBias : r;
        return Math.min(t.maxWeight, i) * (n / 6e4)
    }
    var Oe = `/suspended.html`;

    function ke(e, t, n) {
        if (!o(e) || e.includes(Oe)) return !1;
        let r = s(e);
        return r === `` || a(r, t.exemptDomains) ? !1 : !n.includes(r)
    }
    var Ae = 6e4,
        w = .7,
        je = {
            domNodes: 0,
            iframes: 0,
            hasMedia: !1,
            timerDensity: 0
        };

    function Me(e) {
        return C(e.activity ?? je)
    }

    function Ne(e, t) {
        return Me(e) >= t.bigTabMb * 1024 * 1024
    }

    function Pe(e, t) {
        return i(s(e.url), t.alwaysSleepDomains ?? [])
    }

    function Fe(e, t) {
        if (Pe(e, t)) return 0;
        let n = t.idleMinutes * Ae;
        return Ne(e, t) ? n * w : n
    }

    function Ie(e, t, n) {
        let r = 0,
            i = 0,
            a = new Set(n.excludeIds ?? []);
        for (let [o, s] of Object.entries(e)) s.sleeping === !0 ? r += 1 : a.has(o) || n.isExcluded?.(s) !== !0 && t - s.lastActiveAt >= Fe(s, n) && (i += 1);
        return {
            total: Object.keys(e).length,
            sleeping: r,
            idleNow: i
        }
    }
    var T = `/suspended.html`,
        E = {
            domNodes: 0,
            iframes: 0,
            hasMedia: !1,
            timerDensity: 0
        },
        D = e => String(e);

    function O(e) {
        let t = {
            lastActiveAt: e.lastActiveAt,
            url: e.url,
            title: e.title
        };
        return e.sleeping === !0 && (t.sleeping = !0), e.activity !== void 0 && (t.activity = {
            ...e.activity
        }), t
    }

    function k(e) {
        return {
            lastActiveAt: e,
            url: ``,
            title: ``
        }
    }

    function A(e, t, n) {
        let r = {};
        for (let [i, a] of Object.entries(e)) {
            let e = Number(i);
            n !== void 0 && Number.isInteger(e) && n.has(e) ? r[i] = O(a) : t - a.lastActiveAt > 216e5 || (r[i] = O(a))
        }
        return r
    }

    function Le(e, t, n) {
        let r = D(t),
            i = e[r],
            a = i === void 0 ? k(n) : O(i);
        return delete a.sleeping, {
            ...e,
            [r]: {
                ...a,
                lastActiveAt: n
            }
        }
    }

    function j(e, t, n) {
        let r = D(t),
            i = e[r];
        if (i === void 0) return e;
        let a = O(i);
        return n ? a.sleeping = !0 : delete a.sleeping, {
            ...e,
            [r]: a
        }
    }

    function M(e, t, n, r) {
        let i = D(t);
        if (n.url !== void 0 && (!o(n.url) || n.url.includes(T))) return e;
        let a = e[i],
            s = a === void 0 ? k(r) : O(a);
        return n.url !== void 0 && (s.url = n.url), n.title !== void 0 && (s.title = n.title), n.lastActiveAt !== void 0 && (s.lastActiveAt = a === void 0 ? n.lastActiveAt > 0 ? n.lastActiveAt : s.lastActiveAt : Math.max(s.lastActiveAt, n.lastActiveAt)), {
            ...e,
            [i]: s
        }
    }

    function Re(e, t) {
        let n = {};
        for (let r of e) {
            let {
                id: e,
                url: i
            } = r;
            if (typeof e != `number` || !Number.isInteger(e) || typeof i != `string` || !o(i) || i.includes(T)) continue;
            let a = typeof r.lastAccessed == `number` && Number.isFinite(r.lastAccessed) && r.lastAccessed > 0 ? r.lastAccessed : t,
                s = {
                    url: i,
                    title: r.title ?? ``,
                    lastActiveAt: a
                };
            r.discarded === !0 && (s.sleeping = !0), n[D(e)] = s
        }
        return n
    }

    function ze(e, t) {
        let n = e;
        for (let e of t) {
            let t = e.id;
            if (typeof t != `number` || !Number.isInteger(t)) continue;
            let r = n[D(t)];
            r !== void 0 && r.sleeping === !0 != (e.discarded === !0) && (n = j(n, t, e.discarded === !0))
        }
        return n
    }

    function Be(e, t) {
        let n = D(t);
        if (!(n in e)) return {
            ...e
        };
        let r = {
            ...e
        };
        return delete r[n], r
    }

    function Ve(e, t, n) {
        let r = D(t),
            i = e[r];
        if (i === void 0) return e;
        let a = O(i);
        return a.activity = {
            ...a.activity ?? E,
            ...n
        }, {
            ...e,
            [r]: a
        }
    }

    function He(e, t, n, r) {
        let i = e[D(t)];
        if (i === void 0) return null;
        let a = i.activity ?? E;
        return {
            tabId: t,
            lastActiveAt: i.lastActiveAt,
            now: n,
            domNodes: a.domNodes,
            iframes: a.iframes,
            hasMedia: a.hasMedia,
            timerDensity: a.timerDensity,
            pinned: r.pinned,
            audible: r.audible
        }
    }

    function Ue(e, t, n, r) {
        let a = [],
            c = n.bigTabMb * 1024 * 1024;
        for (let l of Object.keys(e)) {
            let u = Number(l);
            if (!Number.isInteger(u)) continue;
            let d = e[l];
            if (d === void 0 || d.sleeping === !0) continue;
            let {
                url: f
            } = d;
            if (!o(f) || f.includes(T) || r(f)) continue;
            let p = i(s(f), n.alwaysSleepDomains),
                m = C(d.activity ?? E) >= c,
                h = p ? 0 : m ? n.idleThresholdMs * w : n.idleThresholdMs;
            if (t - d.lastActiveAt < h) continue;
            let g = He(e, u, t, {
                pinned: !1,
                audible: !1
            });
            g !== null && a.push({
                tabId: u,
                score: De(g, n),
                big: p || m
            })
        }
        return a.sort((e, t) => Number(t.big) - Number(e.big) || t.score - e.score || e.tabId - t.tabId), a.map(e => e.tabId)
    }
    var We = `/suspended.html`;

    function Ge(e) {
        return typeof e == `object` && e && !Array.isArray(e) ? e : null
    }
    async function Ke(t) {
        if (!t) return !1;
        try {
            let n = Ge((await e.storage.session.get(c.formState))[c.formState]);
            if (n === null) return !1;
            let r = n[t];
            return typeof r?.dirty == `number` && r.dirty > 0
        } catch {
            return !0
        }
    }
    async function logsAllowed() {
        try {
            let t = await e.storage.local.get(c.settings);
            return b(t[c.settings]).keepLogs !== !1
        } catch {
            return !0
        }
    }
    async function qe(t) {
        if (!await logsAllowed()) return;
        try {
            let n = await e.storage.local.get(`logs`),
                r = Array.isArray(n.logs) ? n.logs : [];
            r.push({
                ts: Date.now(),
                level: `warn`,
                msg: t
            }), await e.storage.local.set({
                logs: r.slice(-300)
            })
        } catch {}
    }
    async function Je(t, n) {
        if (!n || !o(n) || n.includes(We) || await Ke(n)) return !1;
        try {
            return await e.tabs.discard(t), !0
        } catch (e) {
            return await qe(`discard tab ${t} failed: ${String(e)}`), !1
        }
    }
    var N = `sweep`,
        Ye = `purge`,
        Xe = 5,
        Ze = 60,
        Qe = 25,
        $e = 20,
        et = 1.5,
        tt = {
            domNodes: 0,
            iframes: 0,
            hasMedia: !1,
            timerDensity: 0
        };

    function P(e) {
        let t = I(e);
        if (t === null) return {
            ...Ce
        };
        let n = (e, t) => typeof e == `number` && Number.isFinite(e) && e >= 0 ? e : t;
        return {
            installedAt: n(t.installedAt, 0),
            lastActiveAt: n(t.lastActiveAt, 0),
            activeMs: n(t.activeMs, 0),
            suspendedCount: n(t.suspendedCount, 0),
            estimatedBytesFreed: n(t.estimatedBytesFreed, 0),
            blockedListCleared: t.blockedListCleared === !0
        }
    }
    async function nt() {
        let t = (await e.storage.local.get(c.stats))[c.stats];
        if (t === void 0) {
            await e.storage.local.set({
                [c.stats]: S(Date.now())
            });
            return
        }
        let n = P(t),
            r = Te(n, Date.now());
        r !== n && await e.storage.local.set({
            [c.stats]: r
        })
    }
    async function F() {
        let t = (await e.storage.local.get(c.stats))[c.stats];
        return t === void 0 ? S(Date.now()) : P(t)
    }
    async function rt(t) {
        await e.storage.local.set({
            [c.stats]: t
        })
    }

    function I(e) {
        return typeof e == `object` && e && !Array.isArray(e) ? e : null
    }

    function L(e) {
        let t = I(e);
        return t === null ? {} : t
    }

    function it(e) {
        let t = I(e);
        return t === null ? {} : t
    }

    function R(e) {
        return Array.isArray(e) ? e.filter(e => I(e) !== null && typeof e.ts == `number` && typeof e.msg == `string`) : []
    }
    async function z(t, n) {
        if (!await logsAllowed()) return;
        let r = [...R((await e.storage.local.get(c.logs))[c.logs]), {
            ts: Date.now(),
            level: t,
            msg: n
        }].slice(-500);
        await e.storage.local.set({
            [c.logs]: r
        })
    }

    function at(e) {
        return {
            idleThresholdMs: e.idleMinutes * 6e4,
            maxWeight: $e,
            bigTabBias: e.suspendBigTabsSooner ? et : 1,
            bigTabMb: e.bigTabMb,
            alwaysSleepDomains: e.alwaysSleepDomains ?? []
        }
    }
    var ot = 1;

    function B(t = ot) {
        try {
            e.alarms.create(N, {
                when: Date.now() + t * 6e4
            })
        } catch {}
    }

    function st(e, t) {
        ct(e, t)
    }
    async function ct(t, n) {
        try {
            if (await e.alarms.get(t) !== void 0) return;
            await e.alarms.create(t, {
                periodInMinutes: n
            })
        } catch {}
    }

    function lt() {
        ut(), st(Ye, Xe)
    }
    async function ut() {
        try {
            if (await e.alarms.get(N) != null) return;
            B()
        } catch {
            B()
        }
    }
    var V = Promise.resolve();

    function H(t) {
        let n = V.then(async () => {
            let n = t(L((await e.storage.local.get(c.tabState))[c.tabState]));
            await e.storage.local.set({
                [c.tabState]: n
            })
        });
        return V = n.catch(() => void 0), n
    }
    async function U() {
        try {
            let t = Date.now();
            await rt(we(await F(), t));
            let n = await e.storage.local.get([c.settings, c.tabState, c.safeMode]),
                r = b(n[c.settings]),
                i = L(n[c.tabState]),
                o = new Map;
            for (let t of await e.tabs.query({})) t.id !== void 0 && o.set(t.id, {
                pinned: t.pinned === !0,
                audible: t.audible === !0,
                active: t.active === !0,
                discarded: t.discarded === !0,
                url: t.url ?? ``,
                title: t.title ?? ``
            });
            let l = new Set(o.keys()),
                u = A(i, t, l);
            Object.keys(u).length !== Object.keys(i).length && await H(e => A(e, t, l));
            let d = it(n[c.safeMode]),
                f = new Set(Object.keys(d).filter(e => v(d, e, t))),
                p = Ue(u, t, at(r), e => {
                    let t = s(e);
                    return t === `` || a(t, r.exemptDomains) || f.has(t)
                }),
                m = 0,
                h = 0;
            for (let e of p) {
                if (m >= Ze || h >= Qe) break;
                let t = o.get(e),
                    n = t?.pinned === !0 && !r.discardPinnedTabs;
                if (t === void 0 || n || t.audible || t.active || t.discarded) continue;
                let i = u[String(e)];
                i !== void 0 && (m += 1, await Je(e, t.url || i.url) && (await H(t => j(t, e, !0)), await rt(Ee(await F(), i.activity ?? tt)), h += 1))
            }
            return h
        } catch (e) {
            return await z(`warn`, `sweep failed: ${String(e)}`), 0
        } finally {
            B()
        }
    }
    async function W() {
        try {
            let t = await e.storage.local.get([c.logs, c.settings]),
                n = R(t[c.logs]),
                r = b(t[c.settings]),
                i = f(n, Date.now(), r.purgeAfterMinutes);
            i.length !== n.length && await e.storage.local.set({
                [c.logs]: i
            })
        } catch {}
    }
    async function purgeAll() {
        try {
            let t = Date.now(),
                n = await e.storage.local.get([c.stats, c.tabState]),
                r = L(n[c.tabState]),
                i = {};
            for (let [key, value] of Object.entries(r)) {
                if (typeof value != `object` || value === null) continue;
                let copy = O(value);
                delete copy.sleeping, i[key] = copy
            }
            let a = P(n[c.stats]);
            await e.storage.local.set({
                [c.logs]: [],
                [c.stats]: {
                    ...a,
                    lastActiveAt: t,
                    suspendedCount: 0,
                    estimatedBytesFreed: 0,
                    blockedListCleared: !0
                },
                [c.tabState]: i
            })
        } catch (e) {
            await qe(`purge failed: ${String(e)}`)
        }
    }
    var dt = 1e3,
        G = [`script`];

    function K(e) {
        let t = new Set;
        for (let n of e) {
            if (typeof n != `string`) continue;
            let e = n.trim().toLowerCase();
            e !== `` && t.add(e)
        }
        return [...t].sort().slice(0, dt)
    }

    function ft(e, t) {
        if (e === `off`) return [];
        if (e === `aggressive`) return [{
            id: 1,
            priority: 1,
            action: {
                type: `block`
            },
            condition: {
                urlFilter: `*`,
                resourceTypes: G,
                domainType: `thirdParty`
            }
        }];
        let n = K(t);
        return n.length === 0 ? [] : [{
            id: 1,
            priority: 1,
            action: {
                type: `block`
            },
            condition: {
                requestDomains: n,
                resourceTypes: G
            }
        }]
    }

    function pt(e, t) {
        return K(e).map((e, n) => ({
            id: t + n,
            priority: 2,
            action: {
                type: `allow`
            },
            condition: {
                requestDomains: [e],
                resourceTypes: G
            }
        }))
    }

    function mt(e, t) {
        let n = K(e);
        return n.filter(e => !n.some(t => t !== e && e.endsWith(`.${t}`))).map((e, n) => ({
            id: t + n,
            priority: 3,
            action: {
                type: `allow`
            },
            condition: {
                initiatorDomains: [e],
                resourceTypes: G
            }
        }))
    }
    var ht = [`appleid.apple.com`, `cdn.plaid.com`, `challenges.cloudflare.com`, `js.stripe.com`, `paypal.com`, `www.google.com`, `www.gstatic.com`, `www.paypalobjects.com`],
        gt = `analytics.tiktok.com,analytics.twitter.com,api.amplitude.com,api.segment.io,app.popt.in,bat.bing.com,browser.sentry-cdn.com,cdn.amplitude.com,cdn.attn.tv,cdn.cookielaw.org,cdn.heapanalytics.com,cdn.livechatinc.com,cdn.matomo.cloud,cdn.mixpanel.com,cdn.onesignal.com,cdn.pushcrew.com,cdn.ravenjs.com,cdn.segment.com,cdn.usefathom.com,clarity.ms,connect.facebook.net,google-analytics.com,googleadservices.com,googletagmanager.com,js.driftt.com,js.hs-analytics.net,js.hs-scripts.com,js.intercomcdn.com,js.sentry-cdn.com,matomo.cloud,plausible.io,px.ads.linkedin.com,sc-static.net,script.crazyegg.com,script.hotjar.com,sdk.fastly-insights.com,sdk.vercel-insights.com,snap.licdn.com,static.ads-twitter.com,static.cloudflareinsights.com,static.hotjar.com,static.klaviyo.com,static.leadpages.net,static.olark.com,umami.is,va.vercel-scripts.com,widget.intercom.io,widget.privy.com`.split(`,`),
        _t = 1e3,
        vt = 5e3;
    async function q(t) {
        try {
            let r = await e.declarativeNetRequest.getDynamicRules(),
                i = [...pt(ht, _t), ...ft(t.thirdPartyScripts, gt), ...mt([...n, ...t.exemptDomains], vt)];
            await e.declarativeNetRequest.updateDynamicRules({
                removeRuleIds: r.map(e => e.id),
                addRules: i
            })
        } catch {}
    }

    function J(e) {
        return typeof e == `object` && e && !Array.isArray(e) ? e : null
    }

    function yt(e) {
        let t = J(e);
        return t === null ? {} : t
    }

    function Y(e) {
        let t = J(e);
        return t === null ? {} : t
    }

    function X(e) {
        return e.then(() => void 0).catch(() => void 0)
    }
    async function bt(e, t) {
        let n = t.tab?.id ?? e.tabId;
        if (n === void 0 || !Number.isInteger(n)) return;
        let r = t.tab?.url ?? ``,
            i = t.tab?.title ?? ``,
            a = Date.now();
        await H(t => Ve(t[String(n)] === void 0 ? M(t, n, {
            url: r,
            title: i,
            lastActiveAt: a
        }, a) : t, n, {
            domNodes: e.domNodes,
            iframes: e.iframes,
            hasMedia: e.hasMedia,
            timerDensity: e.timerDensity
        }))
    }
    async function xt(t, n) {
        let r = n.tab?.url;
        if (!r || J(t.snapshot) === null) return;
        let i = {
            ...J((await e.storage.session.get(c.formState))[c.formState]) ?? {}
        };
        i[r] = {
            fields: t.snapshot.fields ?? {},
            inputs: t.snapshot.inputs ?? 0,
            dirty: t.snapshot.dirty ?? 0,
            ts: Date.now()
        }, await e.storage.session.set({
            [c.formState]: i
        })
    }
    async function St(t) {
        let n = (t.domain ?? ``).trim().toLowerCase();
        if (!n || !h(t)) return;
        let r = Y((await e.storage.local.get(c.safeMode))[c.safeMode]),
            i = _(r, n, Date.now());
        i !== r && (await e.storage.local.set({
            [c.safeMode]: i
        }), await z(`warn`, `breakage on ${n}: page failed to render`))
    }
    async function Ct(e) {
        let t = (e.domain ?? ``).trim().toLowerCase() || `unknown page`,
            n = (e.markers ?? []).filter(e => typeof e == `string` && e !== ``);
        n.length !== 0 && await z(`info`, `another tab suspender detected on ${t}: ${n.join(`, `)}`)
    }
    async function wt() {
        let t = Date.now(),
            n = await e.storage.local.get([c.settings, c.tabState, c.safeMode]),
            r = b(n[c.settings]),
            i = yt(n[c.tabState]),
            a = Y(n[c.safeMode]),
            o = Object.keys(a).filter(e => v(a, e, t)),
            s = [];
        try {
            for (let t of await e.tabs.query({})) t.id !== void 0 && (t.active === !0 || t.audible === !0 || t.discarded === !0 || t.pinned === !0 && !r.discardPinnedTabs) && s.push(String(t.id))
        } catch {}
        let l = Ie(i, t, {
                idleMinutes: r.idleMinutes,
                bigTabMb: r.bigTabMb,
                alwaysSleepDomains: r.alwaysSleepDomains,
                excludeIds: s,
                isExcluded: e => !ke(e.url, r, o)
            }),
            u = [];
        try {
            u = (await e.alarms.getAll()).map(e => `${e.name}@${e.periodInMinutes??`once`}`)
        } catch {
            u = [`unavailable`]
        }
        return {
            ok: !0,
            tabCount: l.total,
            sleepingCount: l.sleeping,
            idleNow: l.idleNow,
            trackedTabs: Object.keys(i).length,
            idleMinutes: r.idleMinutes,
            alarms: u
        }
    }

    function Tt(e, t) {
        let n = J(e);
        if (n === null || typeof n.kind != `string`) return;
        let r = e;
        switch (r.kind) {
            case `activity`:
                return X(bt(r, t));
            case `form-dirty`:
                return X(xt(r, t));
            case `breakage`:
                return X(St(r));
            case `conflicts`:
                return X(Ct(r));
            case `sleep-now`:
                return U().then(e => ({
                    ok: !0,
                    suspended: e
                }), () => ({
                    ok: !0,
                    suspended: -1
                }));
            case `get-status`:
                return wt().catch(() => ({
                    ok: !0,
                    tabCount: 0,
                    sleepingCount: 0
                }));
            case `purge-now`:
                return purgeAll().then(() => ({
                    ok: !0
                }), () => ({
                    ok: !0
                }));
            default:
                return
        }
    }

    function Et() {
        e.runtime.onMessage.addListener((e, t) => {
            try {
                return Tt(e, t)
            } catch {
                return
            }
        })
    }

    function Dt(e) {
        return typeof e == `object` && e && !Array.isArray(e) ? e : null
    }

    function Ot(e) {
        let t = Dt(e);
        return t === null ? {} : t
    }

    function Z(e) {
        e().catch(() => void 0)
    }
    async function kt(e) {
        await H(t => Le(t, e, Date.now()))
    }
    async function At(e) {
        await H(t => Be(t, e))
    }
    async function jt(e, t, n, r) {
        let i = typeof r == `number` && r > 0 ? r : void 0;
        await H(r => M(r, e, {
            url: t,
            title: n,
            lastActiveAt: i
        }, Date.now()))
    }
    async function Mt() {
        try {
            let t = await e.tabs.query({}),
                n = Re(t, Date.now());
            await H(e => ze({
                ...n,
                ...e
            }, t))
        } catch {}
    }

    function Nt(e, t) {
        if (typeof e != `string` || e === ``) return !1;
        let n = e => e.split(`#`)[0] ?? e;
        return n(e) === n(t)
    }
    async function Pt(t, n, r, i) {
        if (n !== 0 || !r || r.includes(`/favicon.ico`) || r.startsWith(`data:`) || r.startsWith(`about:`)) return;
        let a = await e.tabs.get(t).catch(() => null);
        if (a === null || !Nt(a.url, r)) return;
        let o = s(r);
        if (!o) return;
        let l = Date.now(),
            u = Ot((await e.storage.local.get(c.safeMode))[c.safeMode]),
            d = _(u, o, l);
        d !== u && (await e.storage.local.set({
            [c.safeMode]: d
        }), await z(`warn`, `navigation failed on ${o} (tab ${t}, ${r}, ${i??`no error code`})`))
    }

    function Ft() {
        e.tabs.onActivated.addListener(e => {
            Z(() => kt(e.tabId))
        }), e.tabs.onRemoved.addListener(e => {
            Z(() => At(e))
        }), e.tabs.onUpdated.addListener((e, t, n) => {
            t.status === `complete` && Z(() => jt(e, n.url ?? t.url ?? ``, n.title ?? ``, n.lastAccessed))
        }), e.webNavigation.onErrorOccurred.addListener(e => {
            Z(() => Pt(e.tabId, e.frameId, e.url, e.error))
        })
    }
    async function It() {
        let t = (await e.storage.local.get(c.settings))[c.settings];
        return t === void 0 ? (await e.storage.local.set({
            [c.settings]: y
        }), b(y)) : b(t)
    }
    async function Q() {
        try {
            await e.storage.session.setAccessLevel?.({
                accessLevel: `TRUSTED_AND_UNTRUSTED_CONTEXTS`
            })
        } catch {}
        try {
            let e = await It();
            lt(), await nt(), await Mt(), await q(e)
        } catch {}
    }
    var Lt = t(() => {
            e.runtime.onInstalled.addListener(t => {
                (async () => {
                    if (t.reason === `install` || t.reason === `update`) try {
                        await e.storage.local.remove(c.safeMode)
                    } catch {}
                    await Q()
                })()
            }), e.runtime.onStartup.addListener(() => {
                Q()
            }), e.storage.onChanged.addListener((t, n) => {
                if (n !== `local` || t[c.settings] === void 0) return;
                let r = b(t[c.settings].newValue),
                    i = b(t[c.settings].oldValue);
                q(r), r.keepLogs === !1 && e.storage.local.set({
                    [c.logs]: []
                }).catch(() => void 0), r.thirdPartyScripts !== i.thirdPartyScripts && (async () => {
                    try {
                        let t = P((await e.storage.local.get(c.stats))[c.stats]);
                        t.blockedListCleared === !0 && await e.storage.local.set({
                            [c.stats]: {
                                ...t,
                                blockedListCleared: !1
                            }
                        })
                    } catch {}
                })()
            }), e.alarms.onAlarm.addListener(e => {
                e.name === `sweep` ? U().catch(() => void 0) : e.name === `purge` && W().catch(() => void 0)
            }), Ft(), Et(), Q()
        }),
        Rt = {
            debug: (...e) => ([...e], void 0),
            log: (...e) => ([...e], void 0),
            warn: (...e) => ([...e], void 0),
            error: (...e) => ([...e], void 0)
        },
        $;
    try {
        $ = Lt.main(), $ instanceof Promise && console.warn(`The background's main() function return a promise, but it must be synchronous`)
    } catch (e) {
        throw Rt.error(`The background crashed on startup!`), e
    }
    return $
})();