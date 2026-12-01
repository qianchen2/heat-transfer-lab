const fs = require('fs'); let src = fs.readFileSync('i18n.js', 'utf8');
for (const f of fs.readdirSync('lang')) src += fs.readFileSync('lang/' + f, 'utf8');
const I18N = new Function(src + '; return I18N;')();
const en = I18N.en; let bad = 0, pendingN = 0;
// keys listed in i18n_pending.json are English-only until the final build: missing there is expected, not a problem
const PENDING = { added: [], changed: [] };     // (the final build: every key must be translated)
function walk(a, b, path, lang) {
  for (const k of Object.keys(a)) {
    const p = path + k;
    if (!(k in b)) { if (PENDING.added.includes(p)) { pendingN++; continue; } console.log(lang, 'MISSING', p); bad++; continue; }
    if (typeof a[k] === 'function') { if (typeof b[k] !== 'function') { console.log(lang, 'NOT FN', p); bad++; } else { const out = b[k](k === 'stoveOn' ? 'X3' : 3); if (!/3/.test(out)) { console.log(lang, 'FN no number', p, out); bad++; } } }
    else if (Array.isArray(a[k])) { if (!Array.isArray(b[k]) || b[k].length !== a[k].length) { console.log(lang, 'ARRAY', p); bad++; } }
    else if (typeof a[k] === 'object') walk(a[k], b[k], p + '.', lang);
    else if (typeof b[k] !== 'string' || !b[k].trim()) { console.log(lang, 'EMPTY', p); bad++; }
  }
  for (const k of Object.keys(b)) if (!(k in a)) { console.log(lang, 'EXTRA', path + k); bad++; }
}
for (const l of ['fr', 'es', 'ar', 'zh', 'pa', 'tl', 'uk']) { if (!I18N[l]) { console.log('NO LANG', l); bad++; continue; } walk(en, I18N[l], '', l); }
// science words keep the English word in brackets
for (const l of ['fr', 'es', 'ar', 'zh', 'pa', 'tl', 'uk']) for (const [k, v] of [['cuSub', I18N[l].cuSub]]) if (!/particles/.test(v)) { console.log(l, 'no (particles) in', k); bad++; }
const count = o => Object.values(o).reduce((n, v) => n + (typeof v === 'object' && !Array.isArray(v) ? count(v) : 1), 0);
console.log('keys per language:', count(en), bad ? `${bad} PROBLEMS` : 'ALL LANGUAGES COMPLETE' + (pendingN || PENDING.changed.length ? ` (apart from ${PENDING.added.length} new and ${PENDING.changed.length} changed English-only keys waiting for the final build)` : ''));
