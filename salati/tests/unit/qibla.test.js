// The Qibla direction and distance (web/qibla.js) against the adhan library's Qibla, and against known values.
global.window = {};
require(require('path').join(__dirname, '..', '..', 'web', 'qibla.js'));
const Q = window.SalatiQibla, adhan = require('adhan');
const PLACES = [['Oslo', 59.9139, 10.7522], ['London', 51.5074, -0.1278], ['New York', 40.7128, -74.006], ['Jakarta', -6.2088, 106.8456],
  ['Sydney', -33.8688, 151.2093], ['Cairo', 30.0444, 31.2357], ['Cape Town', -33.9249, 18.4241], ['Tromsø', 69.6492, 18.9553], ['Madinah', 24.4672, 39.6111]];
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
for (const [n, lat, lng] of PLACES) {
  const a = Q.bearing(lat, lng), r = adhan.Qibla(new adhan.Coordinates(lat, lng)), d = Math.abs(((a - r + 540) % 360) - 180);
  ok(d < 0.1, `${n}: Qibla ${a.toFixed(2)}° (adhan ${r.toFixed(2)}°)`);
}
// the Kaaba itself: no meaningful distance; Oslo is about 4,800 km away (great-circle)
ok(Q.distanceKm(21.4225, 39.8262) < 1, 'distance at the Kaaba is under 1 km');
const dOslo = Q.distanceKm(59.9139, 10.7522);
ok(dOslo > 4700 && dOslo < 4900, `Oslo to Makkah ${Math.round(dOslo)} km`);
// magnetic declination: Oslo about +4…+6° east in the 2020s, a plain number everywhere
const dec = Q.declination(59.9139, 10.7522, 2026.9);
ok(dec > 3 && dec < 8, `declination at Oslo ${dec.toFixed(1)}°`);
ok(PLACES.every(([, lat, lng]) => isFinite(Q.declination(lat, lng, 2026.9))), 'declination is a number everywhere');
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exitCode = fails ? 1 : 0;
