/* BAK Attendance – startup loader.
   Runs the newest app code: the version installed with the APK, or a newer one downloaded
   from the database (stored on the phone). If a downloaded version fails to start,
   the next launch falls back to the installed version automatically. */
(function () {
  var BUILT = Number(window.BAK_BUILD) || 0, b = null;
  try { b = JSON.parse(localStorage.getItem('bak_bundle') || 'null'); } catch (e) { b = null; }
  try {
    if (b && localStorage.getItem('bak_boot_pending') === '1') { localStorage.removeItem('bak_bundle'); localStorage.removeItem('bak_boot_pending'); b = null; }
  } catch (e) { }
  var use = !!(b && Number(b.version) > BUILT && b.files && typeof b.files['app.js'] === 'string');
  window.BAK_RUNNING = use ? Number(b.version) : BUILT;
  if (use) {
    try { localStorage.setItem('bak_boot_pending', '1'); } catch (e) { }
    if (typeof b.files['style.css'] === 'string') {
      var st = document.createElement('style'); st.textContent = b.files['style.css']; document.head.appendChild(st);
      var base = document.getElementById('basecss'); if (base) base.disabled = true;
    }
  }
  function load(name) {
    return new Promise(function (done) {
      var s = document.createElement('script');
      var text = use && typeof b.files[name] === 'string' ? b.files[name] : null;
      s.src = text != null ? URL.createObjectURL(new Blob([text], { type: 'text/javascript' })) : name;
      s.onload = done; s.onerror = done;
      document.body.appendChild(s);
    });
  }
  load('app.js').then(function () {
    if (use && !window.BAK_APP) { // downloaded version did not start: go back to the installed one now
      try { localStorage.removeItem('bak_bundle'); localStorage.removeItem('bak_boot_pending'); } catch (e) { }
      location.reload(); return;
    }
    return load('reports.js');
  });
})();
