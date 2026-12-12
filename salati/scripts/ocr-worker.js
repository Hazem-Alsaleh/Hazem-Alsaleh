/* صلاتي: text-recognition worker for reading a mosque timetable photo.
   It is Tesseract.js's own worker; the only change is where the English model comes from:
   a script file (lang/eng.traineddata.js, the gzipped model in base64) instead of a .gz download,
   so any host that serves scripts can serve it, and it works offline once cached.
   Copied to web/vendor/ocr/ by scripts/vendor.js: it must sit beside the engine's .wasm file. */
(() => {
  const real = self.fetch.bind(self);
  let model = null;
  self.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (!/\/eng\.traineddata(\.gz)?$/.test(url)) return real(input, init);
    if (!model) {
      importScripts('lang/eng.traineddata.js');
      const s = atob(self.SALATI_OCR_ENG);
      self.SALATI_OCR_ENG = null;
      model = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) model[i] = s.charCodeAt(i);
    }
    return Promise.resolve(new Response(model.slice()));
  };
})();
importScripts('worker.min.js');
