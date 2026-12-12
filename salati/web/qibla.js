/* صلاتي · Salati: Qibla direction and magnetic declination, computed on the device.
   Declination uses the World Magnetic Model WMM2025 (NOAA/BGS, public domain), valid 2025–2030;
   a phone compass points to magnetic north, so the declination turns it to true north. */
(() => {
const KAABA = {lat: 21.422487, lng: 39.826206};
const RD = Math.PI / 180;
const G = [0,-29351.8,-1410.8,-2556.6,2951.1,1649.3,1361,-2404.1,1243.8,453.6,895,799.5,55.7,-281.1,12.1,-233.2,368.9,187.2,-138.7,-142,20.9,64.4,63.8,76.9,-115.7,-40.9,14.9,-60.7,79.5,-77,-8.8,59.3,15.8,2.5,-11.1,14.2,23.2,10.8,-17.5,2,-21.7,16.9,15,-16.8,0.9,4.6,7.8,3,-0.2,-2.5,-13.1,2.4,8.6,-8.7,-12.9,-1.3,-6.4,0.2,2,-1,-0.6,-0.9,1.5,0.9,-2.7,-3.9,2.9,-1.5,-2.5,2.4,-0.6,-0.1,-0.6,-0.1,1.1,-1,-0.2,2.6,-2,-0.2,0.3,1.2,-1.3,0.6,0.6,0.5,-0.1,-0.4,-0.2,-1.3,-0.7];
const H = [0,0,4545.4,0,-3133.6,-815.1,0,-56.6,237.5,-549.5,0,278.6,-133.9,212,-375.6,0,45.4,220.2,-122.9,43,106.1,0,-18.4,16.8,48.8,-59.8,10.9,72.7,0,-48.9,-14.4,-1,23.4,-7.4,-25.1,-2.3,0,7.1,-12.6,11.4,-9.7,12.7,0.7,-5.2,3.9,0,-24.8,12.2,8.3,-3.3,-5.2,7.2,-0.6,0.8,10,0,3.3,0,2.4,5.3,-9.1,0.4,-4.2,-3.8,0.9,-9.1,0,0,2.9,-0.6,0.2,0.5,-0.3,-1.2,-1.7,-2.9,-1.8,-2.3,0,-1.3,0.7,1,-1.4,0,0.6,-0.1,0.8,0.1,-1,0.1,0.2];
const GD = [0,12,9.7,-11.6,-5.2,-8,-1.3,-4.2,0.4,-15.6,-1.6,-2.4,-6,5.6,-7,0.6,1.4,0,0.6,2.2,0.9,-0.2,-0.4,0.9,1.2,-0.9,0.3,0.9,0,-0.1,-0.1,0.5,-0.1,-0.8,-0.8,0.8,-0.1,0.2,0,0.5,-0.1,0.3,0.2,0,0.2,0,-0.1,0.1,0.3,-0.3,0,0.3,-0.1,0.1,-0.1,0.1,0,0.1,0.1,0,-0.3,0,-0.1,-0.1,0,0,0,0,0,0,0,-0.1,0,0,-0.1,-0.1,-0.1,-0.1,0,0,0,0,0,0,0.1,0,0,0,-0.1,0,-0.1];
const HD = [0,0,-21.5,0,-27.7,-12.1,0,4,-0.3,-4.1,0,-1.1,4.1,1.6,-4.4,0,-0.5,2.2,0.4,1.7,1.9,0,0.3,-1.6,-0.4,0.9,0.7,0.9,0,0.6,0.5,-0.8,0,-1,0.6,-0.2,0,-0.2,0.5,-0.4,0.4,-0.5,-0.6,0.3,0.2,0,-0.3,0.3,-0.3,0.3,0.2,-0.1,-0.2,0.4,0.1,0,0,0,-0.2,0.1,-0.1,0.1,0,-0.1,0.2,0,0,0,0.1,0,0.1,0,0,0.1,0,0,0,0,0,0,0,-0.1,0.1,0,0,0,0,0,0,0,-0.1];
const EPOCH = 2025, NMAX = 12;
const idx = (n, m) => n * (n + 1) / 2 + m;

// Initial great-circle bearing from the place to the Kaaba, degrees clockwise from true north.
function bearing(lat, lng){
  const p1 = lat * RD, p2 = KAABA.lat * RD, dl = (KAABA.lng - lng) * RD;
  const y = Math.sin(dl) * Math.cos(p2), x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) / RD + 360) % 360;
}
function distanceKm(lat, lng){
  const p1 = lat * RD, p2 = KAABA.lat * RD, dp = p2 - p1, dl = (KAABA.lng - lng) * RD;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(a)));
}

// Magnetic declination (degrees, east positive) at sea level for a decimal year.
function declination(lat, lng, year){
  const t = Math.min(Math.max(year, EPOCH), EPOCH + 5) - EPOCH;
  // geodetic -> geocentric spherical (WGS84)
  const A = 6378.137, F = 1 / 298.257223563, E2 = F * (2 - F), RE = 6371.2;
  const sp = Math.sin(lat * RD), cp = Math.cos(lat * RD);
  const Rc = A / Math.sqrt(1 - E2 * sp * sp);
  const p = Rc * cp, z = Rc * (1 - E2) * sp, r = Math.hypot(p, z);
  const latc = Math.asin(z / r);
  const x = Math.sin(latc), s = Math.cos(latc);          // cos(colatitude), sin(colatitude)
  // Schmidt semi-normalised Legendre functions and their derivatives with respect to colatitude
  const P = [], D = [];
  P[idx(0, 0)] = 1; D[idx(0, 0)] = 0;
  P[idx(1, 0)] = x; D[idx(1, 0)] = -s;
  P[idx(1, 1)] = s; D[idx(1, 1)] = x;
  for (let n = 2; n <= NMAX; n++) {
    const k = Math.sqrt((2 * n - 1) / (2 * n));
    P[idx(n, n)] = k * s * P[idx(n - 1, n - 1)];
    D[idx(n, n)] = k * (s * D[idx(n - 1, n - 1)] + x * P[idx(n - 1, n - 1)]);
    for (let m = 0; m < n; m++) {
      const a = Math.sqrt((n + m) * (n - m)), b = m <= n - 2 ? Math.sqrt((n - 1 + m) * (n - 1 - m)) : 0;
      const p2 = m <= n - 2 ? P[idx(n - 2, m)] : 0, d2 = m <= n - 2 ? D[idx(n - 2, m)] : 0;
      P[idx(n, m)] = ((2 * n - 1) * x * P[idx(n - 1, m)] - b * p2) / a;
      D[idx(n, m)] = ((2 * n - 1) * (x * D[idx(n - 1, m)] - s * P[idx(n - 1, m)]) - b * d2) / a;
    }
  }
  let X = 0, Y = 0, Z = 0;
  const lam = lng * RD;
  for (let n = 1; n <= NMAX; n++) {
    const f = Math.pow(RE / r, n + 2);
    for (let m = 0; m <= n; m++) {
      const i = idx(n, m), g = G[i] + t * GD[i], h = H[i] + t * HD[i];
      const cm = Math.cos(m * lam), sm = Math.sin(m * lam);
      X += f * (g * cm + h * sm) * D[i];
      Y += f * m * (g * sm - h * cm) * P[i];
      Z -= f * (n + 1) * (g * cm + h * sm) * P[i];
    }
  }
  Y /= s || 1e-9;
  const psi = latc - lat * RD;                             // rotate back to geodetic
  const Xg = X * Math.cos(psi) - Z * Math.sin(psi);
  return Math.atan2(Y, Xg) / RD;
}
const decimalYear = d => { const y = d.getUTCFullYear(), a = Date.UTC(y, 0, 1), b = Date.UTC(y + 1, 0, 1); return y + (d.getTime() - a) / (b - a); };

window.SalatiQibla = {bearing, distanceKm, declination, decimalYear, KAABA};
})();
