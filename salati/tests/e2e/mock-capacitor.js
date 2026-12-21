// Stand-in for capacitor.js: fake native platform with in-memory plugins that log every call.
(() => {
  const st = JSON.parse(sessionStorage.getItem('mockState') || '{"files":{},"pending":[]}');
  const persist = () => sessionStorage.setItem('mockState', JSON.stringify(st));
  const log = window.__log = [];
  const listeners = window.__listeners = {};
  const cfg = window.__cfg = Object.assign({ exact: 'denied', display: 'prompt' }, JSON.parse(sessionStorage.getItem('mockCfg') || '{}'));
  const P = {
    Filesystem: {
      async writeFile(o) { log.push(['writeFile', o.path, o.directory]); st.files[o.directory + '/' + o.path] = o.data; persist(); return { uri: 'file:///' + o.directory + '/' + o.path }; },
      async readFile(o) { const d = st.files[o.directory + '/' + o.path]; if (d == null) throw new Error('File does not exist'); return { data: d }; },
    },
    LocalNotifications: {
      async checkPermissions() { return { display: cfg.display }; },
      async requestPermissions() { cfg.display = cfg.grant || 'granted'; return { display: cfg.display }; },
      async checkExactNotificationSetting() { return { exact_alarm: cfg.exact }; },
      async changeExactNotificationSetting() { log.push(['changeExact']); cfg.exact = 'granted'; return { exact_alarm: 'granted' }; },
      async createChannel(c) { log.push(['createChannel', c.id, c.name]); },
      async registerActionTypes(t) { log.push(['registerActionTypes', t.types[0].id, t.types[0].actions.map(x => x.title).join('|')]); },
      async getPending() { return { notifications: st.pending.map(n => ({ id: n.id })) }; },
      async cancel(o) { const ids = new Set(o.notifications.map(n => n.id)); st.pending = st.pending.filter(n => !ids.has(n.id)); persist(); log.push(['cancel', o.notifications.length]); },
      async schedule(o) { log.push(['schedule', o.notifications.length]); for (const n of o.notifications) st.pending.push({ ...n, schedule: { at: new Date(n.schedule.at).toISOString(), allowWhileIdle: n.schedule.allowWhileIdle } }); persist(); return { notifications: o.notifications.map(n => ({ id: n.id })) }; },
      async addListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); return { remove() {} }; },
    },
    App: {
      async addListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); return { remove() {} }; },
      async minimizeApp() { log.push(['minimize']); },
    },
    SalatiWidget: { async update(o) { log.push(['widget', o.data]); st.widget = o.data; persist(); return {}; }, async takeLog() { const l = st.widgetLog || '[]'; st.widgetLog = '[]'; persist(); log.push(['takeLog', l]); return { log: l }; } },
    Share: { async share(o) { log.push(['share', o.files && o.files[0]]); return {}; } },
    Geolocation: {
      async checkPermissions() { return { location: 'prompt', coarseLocation: 'prompt' }; },
      async requestPermissions(o) { log.push(['geoRequest', JSON.stringify(o)]); return { location: 'denied', coarseLocation: 'granted' }; },
      async getCurrentPosition(o) { log.push(['geoGet', o.enableHighAccuracy]); return { coords: { latitude: 59.91391, longitude: 10.75224 } }; },
    },
  };
  window.__mockState = st;
  window.__fire = (ev, data) => (listeners[ev] || []).forEach(f => f(data));
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android' };
  window.capacitorExports = { registerPlugin: n => P[n], SystemBars: { setStyle: async o => log.push(['systemBars', o.style, o.bar]) } };
})();
