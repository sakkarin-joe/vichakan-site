/**
 * ============================================================================
 * js/theme.js — ระบบตกแต่งและจัดการธีมสี (12 สี, 10 ชุดสำเร็จรูป, 6 ลวดลาย)
 * ============================================================================
 */
window.ThemeEngine = (function () {
  const KEY = 'hr_sswk_look_v1';
  const DEFAULT_LOOK = {
    theme: 'red',
    pat: 'none',
    size: 'md',
    radius: 'md',
    mode: 'auto',
    slim: false
  };

  let memLook = null;

  function getLook() {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) return Object.assign({}, DEFAULT_LOOK, JSON.parse(raw));
    } catch (_) {}
    return Object.assign({}, DEFAULT_LOOK, memLook || {});
  }

  function saveLook(partial) {
    const next = Object.assign(getLook(), partial);
    memLook = next;
    try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch (_) {}
    applyLook(next);
    return next;
  }

  function resetLook() {
    memLook = Object.assign({}, DEFAULT_LOOK);
    try { window.localStorage.setItem(KEY, JSON.stringify(DEFAULT_LOOK)); } catch (_) {}
    applyLook(DEFAULT_LOOK);
    return Object.assign({}, DEFAULT_LOOK);
  }

  function applyPreset(presetId) {
    const p = (window.APP_CONFIG.presets || []).find((x) => x.id === presetId);
    if (!p) return getLook();
    return saveLook({ theme: p.th, pat: p.pat, size: p.size, radius: p.radius });
  }

  function applyLook(look) {
    const cfg = look || getLook();
    const th = (window.APP_CONFIG.themes && window.APP_CONFIG.themes[cfg.theme]) || window.APP_CONFIG.themes.red;
    const root = document.documentElement;

    // โหมดสว่าง / มืด / ตามเครื่อง
    if (cfg.mode === 'light' || cfg.mode === 'dark') {
      root.setAttribute('data-theme', cfg.mode);
    } else {
      root.removeAttribute('data-theme');
    }

    // ลวดลาย ขนาดตัวอักษร ความมนของมุม
    root.setAttribute('data-pat', cfg.pat || 'none');
    root.setAttribute('data-size', cfg.size || 'md');
    root.setAttribute('data-radius', cfg.radius || 'md');

    if (th.pastel) root.setAttribute('data-pastel', '1');
    else root.removeAttribute('data-pastel');

    // สร้าง CSS Variables สำหรับธีมที่เลือก
    const pastelSideLight = th.pastel
      ? `--brandbg:${th.dark};--brandbg2:${th.soft};--sidefg:#1C2B27;--sidefg-2:rgba(28,43,39,.84);--sidefg-3:rgba(28,43,39,.66);--sidefg-4:rgba(28,43,39,.52);--sideline:rgba(28,43,39,.12);--sidehov:rgba(28,43,39,.06);--sideon:rgba(255,255,255,.72);--sidegrp:rgba(28,43,39,.54);--patink:rgba(28,43,39,.12);--patink2:rgba(28,43,39,.05);`
      : `--brandbg:${th.dark};--brandbg2:${th.main};--sidefg:#fff;--sidefg-2:rgba(255,255,255,.82);--sidefg-3:rgba(255,255,255,.66);--sidefg-4:rgba(255,255,255,.55);--sideline:rgba(255,255,255,.12);--sidehov:rgba(255,255,255,.07);--sideon:rgba(255,255,255,.14);--sidegrp:rgba(255,255,255,.52);--patink:rgba(255,255,255,.14);--patink2:rgba(255,255,255,.055);`;

    const darkBlock = `--teal:${th.dm};--teal-d:${th.dd};--teal-l:${th.ds};--brandbg:#0D1512;--brandbg2:${th.ds};--sidefg:#fff;--sidefg-2:rgba(255,255,255,.82);--sidefg-3:rgba(255,255,255,.66);--sidefg-4:rgba(255,255,255,.55);--sideline:rgba(255,255,255,.12);--sidehov:rgba(255,255,255,.07);--sideon:rgba(255,255,255,.14);--sidegrp:rgba(255,255,255,.5);--patink:rgba(255,255,255,.14);--patink2:rgba(255,255,255,.055);`;

    const css = `:root{--teal:${th.main};--teal-d:${th.dark};--teal-l:${th.soft};${pastelSideLight}}` +
      `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${darkBlock}}}` +
      `:root[data-theme="dark"]{${darkBlock}}`;

    let tag = document.getElementById('themeVars');
    if (!tag) {
      tag = document.createElement('style');
      tag.id = 'themeVars';
      document.head.appendChild(tag);
    }
    tag.textContent = css;
  }

  return { getLook, saveLook, resetLook, applyPreset, applyLook, DEFAULT_LOOK };
})();
