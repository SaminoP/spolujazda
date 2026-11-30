// Zdieľanie jazdy do Facebook skupiny: zloží text príspevku, skopíruje ho a otvorí skupinu.
// (Facebook už nedovoľuje aplikáciám pridávať príspevky do skupín, preto posledný krok – vloženie – spravíš ty.)
import { $, esc, todayISO } from './util.js';
import { openSheet, toast } from './ui.js';

export const FB_GROUP_URL = 'https://www.facebook.com/groups/187052082815/';
const DAYS = ['v nedeľu', 'v pondelok', 'v utorok', 'v stredu', 'vo štvrtok', 'v piatok', 'v sobotu'];
const PREF = 'pnbr.share';

const prefs = () => { try { return JSON.parse(localStorage.getItem(PREF)) || {}; } catch { return {}; } };
const savePrefs = p => { try { localStorage.setItem(PREF, JSON.stringify({ ...prefs(), ...p })); } catch { /* ignore */ } };

export function shareText({ date, time, dir, via, seats }) {
  const [y, m, d] = date.split('-').map(Number);
  const day = DAYS[new Date(y, m - 1, d).getDay()];
  const stops = dir === 'BP' ? ['Brno', via, 'PN'] : ['PN', via, 'Brno'];
  const route = stops.filter(Boolean).join(' - ');
  const free = seats ? ` (${seats})` : '';
  return `Čaute, ${day} (${d}.${m}.) mám voľné miesta${free} ${route}, odchod ${time}`.replace(/\s+,/g, ',').replace(/  +/g, ' ');
}

/** Otvorí okno na zloženie príspevku. `ride` je voliteľná jazda (predvyplní dátum a smer). */
export function openShare(ride) {
  const p = prefs();
  const st = { date: ride?.date || todayISO(), time: p.time || '19:00', dir: ride?.dir === 'BP' ? 'BP' : 'PB', via: p.via ?? 'NMnV', seats: '', text: '', edited: false };
  let root;
  const rebuild = () => { if (!st.edited) { st.text = shareText(st); const t = $('#shText', root); if (t) t.value = st.text; } };
  openSheet('Zdieľať jazdu na Facebook', body => {
    root = body;
    body.innerHTML = `
      <div class="grid2">
        <label class="lab"><span>Dátum</span><input class="field" id="shDate" type="date" value="${esc(st.date)}"></label>
        <label class="lab"><span>Odchod</span><input class="field" id="shTime" type="time" value="${esc(st.time)}"></label>
      </div>
      <div class="seg wide" role="group" aria-label="Smer" id="shDir">
        <button type="button" data-dir="PB" class="${st.dir === 'PB' ? 'on' : ''}">PN ➔ Brno</button>
        <button type="button" data-dir="BP" class="${st.dir === 'BP' ? 'on' : ''}">Brno ➔ PN</button>
      </div>
      <div class="grid2" style="margin-top:12px">
        <label class="lab"><span>Zastávka (voliteľné)</span><input class="field" id="shVia" value="${esc(st.via)}" placeholder="napr. NMnV" autocapitalize="none"></label>
        <label class="lab"><span>Voľné miesta (voliteľné)</span><input class="field" id="shSeats" value="" placeholder="napr. 3" inputmode="numeric"></label>
      </div>
      <label class="lab"><span>Text príspevku (môžeš upraviť)</span><textarea class="field" id="shText" rows="4"></textarea></label>
      ${navigator.share ? '<button type="button" class="btn ghost" id="shNative">↗ Zdieľať cez systém…</button>' : ''}
      <p class="muted">Text sa skopíruje a otvorí sa skupina. Tam ho už len vlož do nového príspevku.</p>`;
    $('#shText', body).value = shareText(st);
    const upd = () => { st.date = $('#shDate', body).value || st.date; st.time = $('#shTime', body).value || st.time; st.via = $('#shVia', body).value.trim(); st.seats = $('#shSeats', body).value.trim(); st.edited = false; rebuild(); };
    ['shDate', 'shTime', 'shVia', 'shSeats'].forEach(id => $('#' + id, body).addEventListener('input', upd));
    $('#shText', body).addEventListener('input', e => { st.edited = true; st.text = e.target.value; });
    $('#shDir', body).addEventListener('click', e => {
      const b = e.target.closest('[data-dir]');
      if (!b) return;
      st.dir = b.dataset.dir; st.edited = false;
      body.querySelectorAll('#shDir button').forEach(x => x.classList.toggle('on', x === b));
      rebuild();
    });
    $('#shNative', body)?.addEventListener('click', () => navigator.share({ text: $('#shText', body).value }).catch(() => {}));
  }, {
    saveLabel: '📋 Kopírovať a otvoriť skupinu',
    onSave() {
      const text = $('#shText', root).value;
      savePrefs({ time: st.time, via: st.via });
      const done = () => toast('Text skopírovaný – vlož ho do príspevku');
      (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(done, () => toast('Text skopíruj ručne z poľa', 'err'));
      window.open(FB_GROUP_URL, '_blank', 'noopener');
    },
  });
}
