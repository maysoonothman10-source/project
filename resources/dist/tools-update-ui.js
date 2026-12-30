/* AegisDFIR - "Update all tools" control.
 * Uses the toolUpdates preload bridge (Get-ZimmermanTools.ps1).
 * No hardcoded drive letters: the destination is resolved at runtime and can
 * be picked per run, so the same bundle works on any machine.
 */
(function () {
  'use strict';

  var api = window.toolUpdates;
  if (!api) {
    console.warn('[AegisDFIR] toolUpdates bridge unavailable - update control disabled');
    return;
  }

  var JOB_ID = 'tools-update';
  var busy = false;
  var cancelled = false;
  var unsub = null;
  var destination = '';

  var root = document.createElement('div');
  root.id = 'aegis-tools-update';
  root.style.cssText =
    'position:fixed;right:16px;bottom:16px;z-index:2147483000;' +
    'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;' +
    'display:flex;flex-direction:column;align-items:flex-end;gap:8px;';

  function mkBtn(label, bg, border, small) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText =
      'background:' + bg + ';color:#ecfeff;border:1px solid ' + border + ';border-radius:6px;' +
      'padding:' + (small ? '4px 9px' : '8px 14px') + ';' +
      'font:600 ' + (small ? '11px' : '12px') + ' ui-monospace,Menlo,Consolas,monospace;cursor:pointer;' +
      'box-shadow:0 4px 14px rgba(0,0,0,.45);';
    return b;
  }

  var bar = document.createElement('div');
  bar.style.cssText = 'display:flex;gap:8px;align-items:center;';

  var btn = mkBtn('Update all tools', '#0e7490', '#22d3ee', false);
  var cancelBtn = mkBtn('Cancel', '#7f1d1d', '#f87171', false);
  cancelBtn.style.display = 'none';

  var panel = document.createElement('div');
  panel.style.cssText =
    'display:none;width:min(680px,86vw);max-height:40vh;background:#020617;' +
    'color:#cbd5e1;border:1px solid #1e293b;border-radius:8px;padding:8px 10px 10px;' +
    'box-shadow:0 8px 24px rgba(0,0,0,.6);';

  var head = document.createElement('div');
  head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px;';

  var title = document.createElement('span');
  title.textContent = 'Tools update';
  title.style.cssText = 'color:#67e8f9;font-weight:600;letter-spacing:.02em;';

  var closeBtn = mkBtn('\u00d7', '#1e293b', '#475569', true);
  closeBtn.title = 'Close';
  closeBtn.style.marginLeft = 'auto';

  var destRow = document.createElement('div');
  destRow.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:6px;color:#94a3b8;';
  var destLabel = document.createElement('span');
  destLabel.textContent = 'Destination: (bundle default)';
  destLabel.style.cssText = 'flex:1;word-break:break-all;';
  var pickBtn = mkBtn('Choose folder…', '#1e293b', '#475569', true);

  var log = document.createElement('div');
  log.style.cssText = 'max-height:28vh;overflow:auto;white-space:pre-wrap;word-break:break-word;';

  function line(text, color) {
    var d = document.createElement('div');
    d.textContent = text;
    if (color) d.style.color = color;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
  }

  function setBusy(on) {
    busy = on;
    btn.disabled = on;
    btn.style.opacity = on ? '0.65' : '1';
    btn.style.cursor = on ? 'progress' : 'pointer';
    btn.textContent = on ? 'Updating…' : 'Update all tools';
    cancelBtn.style.display = on ? '' : 'none';
    cancelBtn.disabled = false;
    cancelBtn.textContent = 'Cancel';
    pickBtn.disabled = on;
    pickBtn.style.opacity = on ? '0.6' : '1';
  }

  function finish(msg, color) {
    if (unsub) { try { unsub(); } catch (e) {} unsub = null; }
    if (msg) line(msg, color);
    setBusy(false);
  }

  closeBtn.addEventListener('click', function () {
    panel.style.display = 'none';
  });

  pickBtn.addEventListener('click', function () {
    if (busy) return;
    var picker = window.aegisDesktop && window.aegisDesktop.pickFolder;
    if (!picker) { line('Folder picker unavailable.', '#f87171'); return; }
    Promise.resolve(picker(destination || undefined)).then(function (dir) {
      if (!dir) return;
      destination = dir;
      destLabel.textContent = 'Destination: ' + dir;
      destLabel.style.color = '#a7f3d0';
    }).catch(function (e) {
      line('Could not pick folder: ' + (e && e.message ? e.message : e), '#f87171');
    });
  });

  btn.addEventListener('click', function () {
    if (busy) return;
    cancelled = false;
    panel.style.display = 'block';
    log.textContent = '';
    setBusy(true);
    line('Checking updater…', '#94a3b8');

    var payload = { id: JOB_ID };
    if (destination) payload.destination = destination;

    api.info({ destination: destination || undefined }).then(function (info) {
      line('Script     : ' + info.script);
      line('Destination: ' + info.destination + (info.defaultDestination && info.destination === info.defaultDestination ? '  (bundle default)' : ''));
      destLabel.textContent = 'Destination: ' + info.destination;
      if (!info.available) { finish('Updater script not found - cannot continue.', '#f87171'); return; }
      unsub = api.onEvent(function (e) {
        if (e && typeof e.log === 'string') line(e.log);
      });
      line('Starting download… (Cancel stops it)', '#67e8f9');
      return api.start(payload).then(function (r) {
        finish('Finished. Exit code ' + r.exitCode + '. Tools in ' + r.destination, '#4ade80');
      });
    }).catch(function (err) {
      var msg = err && err.message ? err.message : String(err);
      if (cancelled) finish('Cancelled - download stopped.', '#fbbf24');
      else finish('Update failed: ' + msg, '#f87171');
    });
  });

  cancelBtn.addEventListener('click', function () {
    if (!busy) return;
    cancelled = true;
    cancelBtn.disabled = true;
    cancelBtn.textContent = 'Cancelling…';
    line('', null);
    line('Cancel requested - stopping the updater…', '#fbbf24');
    try {
      api.cancel(JOB_ID).then(function (ok) {
        if (!ok) line('Nothing to cancel (job already finished).', '#94a3b8');
      });
    } catch (e) {
      line('Cancel failed: ' + e.message, '#f87171');
    }
  });

  head.appendChild(title);
  head.appendChild(closeBtn);
  destRow.appendChild(destLabel);
  destRow.appendChild(pickBtn);
  panel.appendChild(head);
  panel.appendChild(destRow);
  panel.appendChild(log);

  bar.appendChild(btn);
  bar.appendChild(cancelBtn);
  root.appendChild(panel);
  root.appendChild(bar);
  document.body.appendChild(root);
})();
