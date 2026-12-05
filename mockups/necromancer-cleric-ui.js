import { CLASS_CONCEPTS, INTEGRATION_BLUEPRINT, RESEARCH_COMPARISON } from './necromancer-cleric-data.js';
import { createCombatSandboxController, createTurntableController } from './necromancer-cleric-renderer.js';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function compassLabelForDeg(deg) {
  const norm = ((Math.round(deg) % 360) + 360) % 360;
  if (norm < 23 || norm >= 338) return 'LESTE (PERFIL DIR.)';
  if (norm < 68) return 'SUDESTE';
  if (norm < 113) return 'SUL (FRENTE)';
  if (norm < 158) return 'SUDOESTE';
  if (norm < 203) return 'OESTE (PERFIL ESQ.)';
  if (norm < 248) return 'NOROESTE';
  if (norm < 293) return 'NORTE (COSTAS)';
  return 'NORDESTE';
}

async function copyTextSafe(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch {
    return false;
  }
}

function initWorkbench() {
  const dom = {
    classSwitcher: document.getElementById('class-switcher'),
    ttCanvasesWrap: document.getElementById('tt-canvases-wrap'),
    ttStageA: document.getElementById('tt-stage-a'),
    ttStageB: document.getElementById('tt-stage-b'),
    ttLabelA: document.getElementById('tt-label-a'),
    ttLabelB: document.getElementById('tt-label-b'),
    ttCanvasA: document.getElementById('turntable-canvas'),
    ttCanvasB: document.getElementById('turntable-canvas-b'),
    ttDirBadge: document.getElementById('tt-dir-badge'),
    ttYawSlider: document.getElementById('tt-yaw-slider'),
    ttDegReadout: document.getElementById('tt-deg-readout'),
    btnTtSpin: document.getElementById('btn-tt-spin'),
    ttStanceButtons: document.getElementById('tt-stance-buttons'),
    ttRarityButtons: document.getElementById('tt-rarity-buttons'),
    ttAnimButtons: document.getElementById('tt-anim-buttons'),
    sbCompareHeroToggle: document.getElementById('sb-compare-hero-toggle'),
    sbCanvas: document.getElementById('sandbox-canvas'),
    sbSkillButtons: document.getElementById('sb-skill-buttons'),
    btnSbStance: document.getElementById('btn-sb-stance'),
    btnSbM5: document.getElementById('btn-sb-m5'),
    btnSbM10: document.getElementById('btn-sb-m10'),
    btnSbCompanion: document.getElementById('btn-sb-companion'),
    btnSbLine: document.getElementById('btn-sb-line'),
    btnSbAutoDemo: document.getElementById('btn-sb-autodemo'),
    btnSbReset: document.getElementById('btn-sb-reset'),
    telemHero: document.getElementById('telem-hero'),
    telemEnemies: document.getElementById('telem-enemies'),
    telemLog: document.getElementById('telem-log'),
    dossierTabs: document.getElementById('dossier-tabs'),
    dossierContent: document.getElementById('dossier-content'),
    btnCopyFullBlueprint: document.getElementById('btn-copy-full-blueprint'),
  };

  if (!dom.ttCanvasA || !dom.sbCanvas) return;

  const state = {
    mode: 'necromancer', // 'necromancer' | 'cleric' | 'compare'
    sandboxHero: 'necromancer',
    dossierTab: 'research', // 'research' | 'grimoire' | 'visuals' | 'blueprint'
    angleDeg: 45,
    autoSpin: false,
    autoDemo: false,
    showCompanion: true,
    rarity: 'common',
    animMode: 'idle',
    stances: {
      necromancer: 'scythe',
      cleric: 'censer',
    },
    masteries: {
      lv5: false,
      lv10: false,
    },
  };

  let turntableB = null;

  function syncAngleReadout(deg, sourceHero = null) {
    const snapped = ((Math.round(deg / 15) * 15) % 360 + 360) % 360;
    state.angleDeg = snapped;
    if (dom.ttYawSlider && Number(dom.ttYawSlider.value) !== snapped) {
      dom.ttYawSlider.value = String(snapped);
    }
    if (dom.ttDegReadout) {
      dom.ttDegReadout.textContent = `${snapped}°`;
    }
    if (dom.ttDirBadge) {
      dom.ttDirBadge.textContent = `${snapped}° · ${compassLabelForDeg(snapped)}`;
    }
    const dirBtns = document.querySelectorAll('[data-tt-dir]');
    for (const btn of dirBtns) {
      const targetDeg = ((Math.round(Number(btn.dataset.ttDir)) % 360) + 360) % 360;
      btn.classList.toggle('is-active', targetDeg === snapped);
    }
    if (sourceHero === 'a' && turntableB && state.mode === 'compare') {
      turntableB.setState({ angleDeg: snapped });
    } else if (sourceHero === 'b' && state.mode === 'compare') {
      turntableA.setState({ angleDeg: snapped });
    }
  }

  const turntableA = createTurntableController(dom.ttCanvasA, {
    heroId: state.mode === 'cleric' ? 'cleric' : 'necromancer',
    yaw: (state.angleDeg * Math.PI) / 180,
    stance: state.stances.necromancer,
    rarity: state.rarity,
    animMode: state.animMode,
    autoSpin: state.autoSpin,
    showCompanion: state.showCompanion,
    onRotate(st) {
      if (state.autoSpin) {
        state.autoSpin = false;
        updateSpinButton();
      }
      syncAngleReadout(st.angleDeg, 'a');
    },
  });

  if (dom.ttCanvasB) {
    turntableB = createTurntableController(dom.ttCanvasB, {
      heroId: 'cleric',
      yaw: (state.angleDeg * Math.PI) / 180,
      stance: state.stances.cleric,
      rarity: state.rarity,
      animMode: state.animMode,
      autoSpin: state.autoSpin,
      showCompanion: state.showCompanion,
      onRotate(st) {
        if (state.autoSpin) {
          state.autoSpin = false;
          updateSpinButton();
        }
        syncAngleReadout(st.angleDeg, 'b');
      },
    });
  }

  const sandbox = createCombatSandboxController(dom.sbCanvas, renderTelemetry);

  turntableA.start();
  turntableB?.start();
  sandbox.start();

  const spinPollTimer = setInterval(() => {
    if (!state.autoSpin) return;
    const st = turntableA.getState();
    syncAngleReadout(st.angleDeg, null);
  }, 140);

  function updateSpinButton() {
    if (!dom.btnTtSpin) return;
    dom.btnTtSpin.classList.toggle('is-active', state.autoSpin);
    dom.btnTtSpin.setAttribute('aria-pressed', state.autoSpin ? 'true' : 'false');
    dom.btnTtSpin.textContent = state.autoSpin ? 'Pausar Giro' : 'Auto-Girar';
  }

  function renderStanceButtons() {
    if (!dom.ttStanceButtons) return;
    if (state.mode === 'compare') {
      const nStances = CLASS_CONCEPTS.necromancer.stances;
      const cStances = CLASS_CONCEPTS.cleric.stances;
      dom.ttStanceButtons.innerHTML = [
        ...nStances.map(
          (st) =>
            `<button type="button" class="wb-btn wb-btn-sm${state.stances.necromancer === st.id ? ' is-active' : ''}" data-tt-stance-hero="necromancer" data-tt-stance="${escapeHtml(st.id)}">Necro: ${escapeHtml(st.id === 'scythe' ? 'Foice' : 'Cajado')}</button>`
        ),
        ...cStances.map(
          (st) =>
            `<button type="button" class="wb-btn wb-btn-sm${state.stances.cleric === st.id ? ' is-active' : ''}" data-tt-stance-hero="cleric" data-tt-stance="${escapeHtml(st.id)}">Clérigo: ${escapeHtml(st.id === 'censer' ? 'Turíbulo' : 'Arco')}</button>`
        ),
      ].join('');
    } else {
      const heroId = state.mode;
      const concept = CLASS_CONCEPTS[heroId];
      dom.ttStanceButtons.innerHTML = (concept?.stances || [])
        .map(
          (st) =>
            `<button type="button" class="wb-btn wb-btn-sm${state.stances[heroId] === st.id ? ' is-active' : ''}" data-tt-stance-hero="${heroId}" data-tt-stance="${escapeHtml(st.id)}">${escapeHtml(st.name)}</button>`
        )
        .join('');
    }
  }

  function renderSandboxSkills() {
    if (!dom.sbSkillButtons) return;
    const concept = CLASS_CONCEPTS[state.sandboxHero];
    const resLabel = concept?.resource?.label || 'SOUL';
    dom.sbSkillButtons.innerHTML = (concept?.skills || [])
      .map((sk) => {
        const costText = sk.cost > 0 ? `${sk.cost} ${resLabel}` : '+6 ' + resLabel;
        return `
          <button type="button" class="sb-skill-btn" data-sb-skill="${escapeHtml(sk.key)}" title="${escapeHtml(sk.mechanics)}">
            <div class="sb-skill-top">
              <span class="sb-skill-key">${escapeHtml(sk.key)}</span>
              <span class="sb-skill-cost">${escapeHtml(costText)}</span>
            </div>
            <span class="sb-skill-name">${escapeHtml(sk.name)}</span>
          </button>
        `;
      })
      .join('');
  }

  function syncTurntables() {
    if (state.mode === 'compare') {
      dom.ttCanvasesWrap?.classList.add('is-dual');
      dom.ttStageB?.classList.remove('is-hidden');
      if (dom.ttLabelA) dom.ttLabelA.textContent = 'NECROMANTE';
      if (dom.ttLabelB) dom.ttLabelB.textContent = 'CLÉRIGO';
      turntableA.setState({
        heroId: 'necromancer',
        angleDeg: state.angleDeg,
        stance: state.stances.necromancer,
        rarity: state.rarity,
        animMode: state.animMode,
        autoSpin: state.autoSpin,
        showCompanion: state.showCompanion,
      });
      turntableB?.setState({
        heroId: 'cleric',
        angleDeg: state.angleDeg,
        stance: state.stances.cleric,
        rarity: state.rarity,
        animMode: state.animMode,
        autoSpin: state.autoSpin,
        showCompanion: state.showCompanion,
      });
    } else {
      dom.ttCanvasesWrap?.classList.remove('is-dual');
      dom.ttStageB?.classList.add('is-hidden');
      const heroId = state.mode;
      if (dom.ttLabelA) dom.ttLabelA.textContent = heroId === 'cleric' ? 'CLÉRIGO' : 'NECROMANTE';
      turntableA.setState({
        heroId,
        angleDeg: state.angleDeg,
        stance: state.stances[heroId],
        rarity: state.rarity,
        animMode: state.animMode,
        autoSpin: state.autoSpin,
        showCompanion: state.showCompanion,
      });
    }
  }

  function renderTelemetry(snap) {
    if (!snap) return;
    if (dom.telemHero) {
      const hpPct = snap.maxHp > 0 ? Math.min(100, Math.max(0, (snap.hp / snap.maxHp) * 100)) : 0;
      const resPct = snap.maxResource > 0 ? Math.min(100, Math.max(0, (snap.resource / snap.maxResource) * 100)) : 0;
      const heroName = snap.heroId === 'cleric' ? 'CLÉRIGO' : 'NECROMANTE';
      const stanceText = String(snap.stance || '').toUpperCase().replace('_', ' ');
      dom.telemHero.innerHTML = `
        <div class="telem-row">
          <strong>${heroName} · ${escapeHtml(stanceText)}</strong>
          <span>Dano Total: <strong>${Math.round(snap.totalDamage || 0)}</strong> · FX: ${snap.activeFxCount || 0}</span>
        </div>
        <div class="telem-row">
          <span>HP</span>
          <div class="telem-bar-track"><div class="telem-bar-fill" style="width:${hpPct.toFixed(1)}%"></div></div>
          <span>${snap.hp}/${snap.maxHp}</span>
        </div>
        <div class="telem-row">
          <span>${escapeHtml(snap.resourceName || 'SOUL')}</span>
          <div class="telem-bar-track"><div class="telem-bar-fill telem-bar-res" style="width:${resPct.toFixed(1)}%"></div></div>
          <span>${snap.resource}/${snap.maxResource}</span>
        </div>
      `;
    }

    if (dom.telemEnemies) {
      const list = Array.isArray(snap.enemies) ? snap.enemies : [];
      dom.telemEnemies.innerHTML = `
        <div class="telem-enemy-list">
          ${list
            .map((e) => {
              const tags = [];
              if (e.isUndead) tags.push('UNDEAD');
              if (e.cursed) tags.push('HEX');
              if (e.blight > 0) tags.push(`BLG×${e.blight}`);
              if (e.poison > 0) tags.push(`PSN×${e.poison}`);
              if (e.searing > 0) tags.push(`SEA×${e.searing}`);
              return `
                <div class="telem-enemy-chip${e.hp <= 0 ? ' is-dead' : ''}">
                  <div class="telem-row">
                    <strong>${escapeHtml(e.name)}</strong>
                    <span>${Math.max(0, e.hp)}/${e.maxHp}</span>
                  </div>
                  <div class="telem-status-line">${escapeHtml(tags.join(' · ') || 'Sem status')}</div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }

    if (dom.telemLog) {
      const logs = Array.isArray(snap.log) ? snap.log.slice(-4).reverse() : [];
      dom.telemLog.innerHTML =
        logs.length > 0
          ? logs.map((entry) => `<span class="telem-log-entry">• ${escapeHtml(entry)}</span>`).join('')
          : `<span class="telem-log-entry">Mire no canvas e dispare [1]–[5] para acompanhar impactos, perfuração e DoTs.</span>`;
    }
  }

  function renderResearchTab() {
    const activeIds = state.mode === 'compare' ? ['necromancer', 'cleric'] : [state.mode];
    const refsHtml = (RESEARCH_COMPARISON.references || [])
      .map(
        (ref) => `
        <article class="dossier-card">
          <h3 class="dossier-h3">${escapeHtml(ref.game)}</h3>
          <p class="dossier-p"><strong>Necromante:</strong> ${escapeHtml(ref.necromancerTakeaway)}</p>
          <p class="dossier-p"><strong>Clérigo:</strong> ${escapeHtml(ref.clericTakeaway)}</p>
        </article>
      `
      )
      .join('');

    const matrixHtml = (RESEARCH_COMPARISON.roleMatrix || [])
      .map((row) => {
        const highlight = row.id === 'necromancer' || row.id === 'cleric';
        return `
          <tr${highlight ? ' style="background:rgba(226,190,110,0.09)"' : ''}>
            <td><strong>${escapeHtml(row.name)}</strong></td>
            <td>${escapeHtml(row.role)}</td>
            <td>${escapeHtml(row.armor)}</td>
            <td>${escapeHtml(row.range)}</td>
            <td>${escapeHtml(row.resource)}</td>
            <td>${escapeHtml(row.coreLoop)}</td>
            <td>${escapeHtml(row.overlapRisk)}</td>
          </tr>
        `;
      })
      .join('');

    const heroBlocks = activeIds
      .map((id) => {
        const c = CLASS_CONCEPTS[id];
        const statsHtml = (c.statCards || [])
          .map((s) => `<div class="stat-chip"><span>${escapeHtml(s.label)}</span><strong>${escapeHtml(s.value)}</strong></div>`)
          .join('');
        const loopHtml = (c.coreLoop || [])
          .map(
            (st) => `
            <div class="dossier-card">
              <div class="dossier-sub">PASSO ${escapeHtml(st.step)} · ${escapeHtml(st.title)}</div>
              <p class="dossier-p">${escapeHtml(st.detail)}</p>
            </div>
          `
          )
          .join('');
        return `
          <div class="dossier-card dossier-card-accent">
            <h3 class="dossier-h3">${escapeHtml(c.name)} (${escapeHtml(c.englishName)}) — ${escapeHtml(c.title)}</h3>
            <p class="dossier-p">${escapeHtml(c.tagline)}</p>
            <div class="stat-chips-row">${statsHtml}</div>
            <p class="dossier-p"><strong>Traço Passivo:</strong> ${escapeHtml(c.stats?.passiveTrait || '')}</p>
            <div class="dossier-grid-2">${loopHtml}</div>
          </div>
        `;
      })
      .join('');

    return `
      ${heroBlocks}
      <div>
        <h3 class="dossier-h3" style="margin-bottom:8px;">${escapeHtml(RESEARCH_COMPARISON.title || 'Pesquisa Comparativa de ARPGs')}</h3>
        <p class="dossier-p" style="margin-bottom:10px;">${escapeHtml(RESEARCH_COMPARISON.summary || '')}</p>
        <div class="dossier-grid-3">${refsHtml}</div>
      </div>
      <div>
        <h3 class="dossier-h3" style="margin-bottom:8px;">Matriz de Papéis das 6 Classes (Zero Sobreposição)</h3>
        <div class="compare-table-wrap">
          <table class="compare-table">
            <thead>
              <tr>
                <th>Classe</th>
                <th>Papel Tático</th>
                <th>Armadura</th>
                <th>Alcance</th>
                <th>Recurso</th>
                <th>Loop Central</th>
                <th>Risco de Sobreposição</th>
              </tr>
            </thead>
            <tbody>${matrixHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderGrimoireTab() {
    const activeIds = state.mode === 'compare' ? ['necromancer', 'cleric'] : [state.mode];
    return activeIds
      .map((id) => {
        const c = CLASS_CONCEPTS[id];
        const skillsHtml = (c.skills || [])
          .map(
            (sk) => `
            <article class="dossier-card">
              <div class="panel-head">
                <div>
                  <div class="dossier-sub">[${escapeHtml(sk.key)}] ${escapeHtml(sk.roleTag)}</div>
                  <h3 class="dossier-h3">${escapeHtml(sk.name)} (${escapeHtml(sk.nameEn)})</h3>
                </div>
                <button type="button" class="wb-btn wb-btn-sm wb-btn-accent" data-dossier-cast-hero="${escapeHtml(id)}" data-dossier-cast-key="${escapeHtml(sk.key)}">
                  Testar [${escapeHtml(sk.key)}]
                </button>
              </div>
              <p class="dossier-p"><strong>Dano / Efeito:</strong> ${escapeHtml(sk.damageFormula)} · <strong>Cast:</strong> ${escapeHtml(sk.castTime)} · <strong>CD:</strong> ${escapeHtml(sk.cooldown)}s</p>
              <p class="dossier-p">${escapeHtml(sk.mechanics)}</p>
              <p class="dossier-p"><strong>Sinergia:</strong> ${escapeHtml(sk.synergy)}</p>
              <div class="stat-chips-row">
                ${(sk.pixelfx || []).map((fx) => `<span class="stat-chip"><span>FX</span><strong>${escapeHtml(fx)}</strong></span>`).join('')}
              </div>
            </article>
          `
          )
          .join('');

        const renderMasteryBranch = (branch, tierKey) =>
          (branch?.choices || [])
            .map(
              (ch) => `
              <article class="dossier-card">
                <div class="dossier-sub">${escapeHtml(ch.tag)} · Skill [${escapeHtml(ch.replacesSkill)}]</div>
                <h3 class="dossier-h3">${escapeHtml(ch.name)}</h3>
                <p class="dossier-p">${escapeHtml(ch.desc)}</p>
                <div class="panel-head">
                  <div class="stat-chips-row">
                    ${(ch.pixelfx || []).map((fx) => `<span class="stat-chip"><span>FX</span><strong>${escapeHtml(fx)}</strong></span>`).join('')}
                  </div>
                  <button type="button" class="wb-btn wb-btn-sm" data-dossier-mastery="${escapeHtml(tierKey)}">Ativar Nv.${branch.level} no Sandbox</button>
                </div>
              </article>
            `
            )
            .join('');

        const stancesHtml = (c.stances || [])
          .map(
            (st) => `
            <article class="dossier-card">
              <div class="dossier-sub">${escapeHtml(st.tag)}</div>
              <h3 class="dossier-h3">${escapeHtml(st.name)}</h3>
              <p class="dossier-p">${escapeHtml(st.desc)}</p>
              <p class="dossier-p"><strong>Bônus:</strong> ${escapeHtml(st.bonus)}</p>
            </article>
          `
          )
          .join('');

        const comp = c.companion || {};
        return `
          <div class="dossier-card dossier-card-accent">
            <h3 class="dossier-h3">Grimório — ${escapeHtml(c.name)}</h3>
            <div class="dossier-grid-2">${stancesHtml}</div>
            <div class="dossier-grid-2" style="margin-top:6px;">${skillsHtml}</div>
            <h3 class="dossier-h3" style="margin-top:10px;">Maestrias (Nv. 5 &amp; Nv. 10) + Companheiro</h3>
            <div class="dossier-grid-2">
              ${renderMasteryBranch(c.masteries?.tier5, 'lv5')}
              ${renderMasteryBranch(c.masteries?.tier10, 'lv10')}
            </div>
            <article class="dossier-card" style="margin-top:6px;">
              <div class="dossier-sub">COMPANHEIRO · ${escapeHtml(comp.cadence || '')} · ${escapeHtml(comp.damage || '')}</div>
              <h3 class="dossier-h3">${escapeHtml(comp.name || '')} (${escapeHtml(comp.nameEn || '')})</h3>
              <p class="dossier-p">${escapeHtml(comp.effect || '')}</p>
            </article>
          </div>
        `;
      })
      .join('');
  }

  function renderVisualsTab() {
    const activeIds = state.mode === 'compare' ? ['necromancer', 'cleric'] : [state.mode];
    return activeIds
      .map((id) => {
        const c = CLASS_CONCEPTS[id];
        const swatchesHtml = (c.palettes?.swatches || [])
          .map(
            (sw) => `
            <button type="button" class="swatch-chip" data-copy-hex="${escapeHtml(sw.hex)}" title="Clique para copiar ${escapeHtml(sw.hex)}">
              <span class="swatch-box" style="background:${escapeHtml(sw.hex)}"></span>
              <span>${escapeHtml(sw.label)} <strong>${escapeHtml(sw.hex)}</strong></span>
            </button>
          `
          )
          .join('');

        const gearHtml = (c.gearPool || [])
          .map((it) => {
            const rarity = String(it.rarity || 'common').toLowerCase();
            return `
              <article class="dossier-card gear-rarity-${escapeHtml(rarity)}">
                <div class="panel-head">
                  <div>
                    <div class="dossier-sub">${escapeHtml(String(it.slot || '').toUpperCase())} · ${escapeHtml(rarity.toUpperCase())}</div>
                    <h3 class="dossier-h3">${escapeHtml(it.name)}</h3>
                  </div>
                  <button type="button" class="wb-btn wb-btn-sm" data-preview-rarity="${escapeHtml(rarity)}">Ver no Turntable</button>
                </div>
                <p class="dossier-p">${escapeHtml(it.desc)}</p>
              </article>
            `;
          })
          .join('');

        const anat = c.anatomy360 || {};
        return `
          <div class="dossier-card dossier-card-accent">
            <h3 class="dossier-h3">Paleta, Silhueta 360° e Arsenal — ${escapeHtml(c.name)}</h3>
            <div class="swatch-row">${swatchesHtml}</div>
            <div class="dossier-grid-3" style="margin-top:6px;">
              <div class="dossier-card"><div class="dossier-sub">SUL (FRENTE)</div><p class="dossier-p">${escapeHtml(anat.southFront || '')}</p></div>
              <div class="dossier-card"><div class="dossier-sub">NORTE (COSTAS)</div><p class="dossier-p">${escapeHtml(anat.northBack || '')}</p></div>
              <div class="dossier-card"><div class="dossier-sub">PERFIL (LESTE/OESTE)</div><p class="dossier-p">${escapeHtml(anat.profile || '')}</p></div>
            </div>
            <h3 class="dossier-h3" style="margin-top:8px;">Equipamentos Exclusivos (8 Relíquias)</h3>
            <div class="dossier-grid-2">${gearHtml}</div>
          </div>
        `;
      })
      .join('');
  }

  function renderBlueprintTab() {
    const activeIds = state.mode === 'compare' ? ['necromancer', 'cleric'] : [state.mode];
    const progBlocks = activeIds
      .map((id) => {
        const c = CLASS_CONCEPTS[id];
        return `
          <div class="dossier-card">
            <h3 class="dossier-h3">Progressão &amp; Áudio — ${escapeHtml(c.name)}</h3>
            <div class="dossier-grid-3">
              ${(c.progressionCurve || [])
                .map(
                  (p) => `<div class="dossier-card"><div class="dossier-sub">${escapeHtml(p.stage)}</div><p class="dossier-p">${escapeHtml(p.power)}</p></div>`
                )
                .join('')}
            </div>
            <div class="stat-chips-row" style="margin-top:4px;">
              ${(c.audioCues || [])
                .map((ac) => `<div class="stat-chip"><span>${escapeHtml(ac.cue)}</span><strong>${escapeHtml(ac.style)}</strong></div>`)
                .join('')}
            </div>
          </div>
        `;
      })
      .join('');

    const filesHtml = (INTEGRATION_BLUEPRINT.files || [])
      .map(
        (f, idx) => `
        <article class="code-card">
          <div class="code-card-head">
            <div>
              <span class="code-file-path">${escapeHtml(f.path)}</span>
              <span class="dossier-p" style="margin-left:8px;">— ${escapeHtml(f.purpose)}</span>
            </div>
            <button type="button" class="wb-btn wb-btn-sm" data-copy-snippet="${idx}">Copiar Snippet</button>
          </div>
          <pre class="code-pre"><code>${escapeHtml(f.snippet)}</code></pre>
        </article>
      `
      )
      .join('');

    return `
      ${progBlocks}
      <div class="dossier-card dossier-card-accent">
        <h3 class="dossier-h3">Mapa de Integração no Código Live</h3>
        <p class="dossier-p">${escapeHtml(INTEGRATION_BLUEPRINT.summary || '')}</p>
        ${filesHtml}
      </div>
    `;
  }

  function renderDossierContent() {
    if (!dom.dossierContent) return;
    if (state.dossierTab === 'research') {
      dom.dossierContent.innerHTML = renderResearchTab();
    } else if (state.dossierTab === 'grimoire') {
      dom.dossierContent.innerHTML = renderGrimoireTab();
    } else if (state.dossierTab === 'visuals') {
      dom.dossierContent.innerHTML = renderVisualsTab();
    } else {
      dom.dossierContent.innerHTML = renderBlueprintTab();
    }
  }

  function setMode(nextMode) {
    if (nextMode !== 'necromancer' && nextMode !== 'cleric' && nextMode !== 'compare') return;
    state.mode = nextMode;
    document.body.dataset.theme = nextMode;

    const btns = dom.classSwitcher?.querySelectorAll('[data-class-mode]') || [];
    for (const btn of btns) {
      const match = btn.dataset.classMode === nextMode;
      btn.classList.toggle('is-active', match);
      btn.setAttribute('aria-selected', match ? 'true' : 'false');
    }

    if (nextMode === 'compare') {
      dom.sbCompareHeroToggle?.classList.remove('is-hidden');
    } else {
      dom.sbCompareHeroToggle?.classList.add('is-hidden');
      state.sandboxHero = nextMode;
      sandbox.setHero(nextMode);
      sandbox.setStance(state.stances[nextMode]);
      sandbox.setRarity(state.rarity);
    }
    syncSandboxHeroToggleButtons();
    renderStanceButtons();
    renderSandboxSkills();
    syncTurntables();
    renderDossierContent();
    renderTelemetry(sandbox.getSnapshot());
  }

  function syncSandboxHeroToggleButtons() {
    const btns = dom.sbCompareHeroToggle?.querySelectorAll('[data-sb-hero]') || [];
    for (const btn of btns) {
      btn.classList.toggle('is-active', btn.dataset.sbHero === state.sandboxHero);
    }
  }

  function toggleActiveHeroStance() {
    const heroId = state.sandboxHero;
    const nextStance =
      heroId === 'necromancer'
        ? state.stances.necromancer === 'scythe'
          ? 'staff'
          : 'scythe'
        : state.stances.cleric === 'censer'
          ? 'holy_bow'
          : 'censer';
    state.stances[heroId] = nextStance;
    sandbox.setStance(nextStance);
    renderStanceButtons();
    syncTurntables();
  }

  // Event bindings
  dom.classSwitcher?.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-class-mode]');
    if (!btn) return;
    setMode(btn.dataset.classMode);
  });

  dom.sbCompareHeroToggle?.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-sb-hero]');
    if (!btn) return;
    const heroId = btn.dataset.sbHero;
    if (heroId !== 'necromancer' && heroId !== 'cleric') return;
    state.sandboxHero = heroId;
    sandbox.setHero(heroId);
    sandbox.setStance(state.stances[heroId]);
    sandbox.setRarity(state.rarity);
    syncSandboxHeroToggleButtons();
    renderSandboxSkills();
    renderTelemetry(sandbox.getSnapshot());
  });

  dom.ttYawSlider?.addEventListener('input', () => {
    state.autoSpin = false;
    updateSpinButton();
    syncAngleReadout(Number(dom.ttYawSlider.value), null);
    syncTurntables();
  });

  document.addEventListener('click', (e) => {
    const dirBtn = e.target.closest?.('[data-tt-dir]');
    if (dirBtn) {
      state.autoSpin = false;
      updateSpinButton();
      syncAngleReadout(Number(dirBtn.dataset.ttDir), null);
      syncTurntables();
    }
  });

  dom.btnTtSpin?.addEventListener('click', () => {
    state.autoSpin = !state.autoSpin;
    updateSpinButton();
    syncTurntables();
  });

  dom.ttStanceButtons?.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-tt-stance]');
    if (!btn) return;
    const heroId = btn.dataset.ttStanceHero || state.sandboxHero;
    const stanceId = btn.dataset.ttStance;
    if (!stanceId) return;
    state.stances[heroId] = stanceId;
    if (heroId === state.sandboxHero) {
      sandbox.setStance(stanceId);
    }
    renderStanceButtons();
    syncTurntables();
  });

  dom.ttRarityButtons?.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-tt-rarity]');
    if (!btn) return;
    state.rarity = btn.dataset.ttRarity || 'common';
    for (const el of dom.ttRarityButtons.querySelectorAll('[data-tt-rarity]')) {
      el.classList.toggle('is-active', el.dataset.ttRarity === state.rarity);
    }
    sandbox.setRarity(state.rarity);
    syncTurntables();
  });

  dom.ttAnimButtons?.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-tt-anim]');
    if (!btn) return;
    state.animMode = btn.dataset.ttAnim || 'idle';
    for (const el of dom.ttAnimButtons.querySelectorAll('[data-tt-anim]')) {
      el.classList.toggle('is-active', el.dataset.ttAnim === state.animMode);
    }
    syncTurntables();
  });

  dom.sbSkillButtons?.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-sb-skill]');
    if (!btn) return;
    const slot = Number(btn.dataset.sbSkill);
    if (!Number.isInteger(slot)) return;
    btn.classList.add('is-casting');
    setTimeout(() => btn.classList.remove('is-casting'), 260);
    sandbox.triggerSkill(slot);
  });

  dom.btnSbStance?.addEventListener('click', () => {
    toggleActiveHeroStance();
  });

  dom.btnSbM5?.addEventListener('click', () => {
    state.masteries.lv5 = !state.masteries.lv5;
    dom.btnSbM5.classList.toggle('is-active', state.masteries.lv5);
    dom.btnSbM5.setAttribute('aria-pressed', String(state.masteries.lv5));
    sandbox.setMastery('lv5', state.masteries.lv5);
  });

  dom.btnSbM10?.addEventListener('click', () => {
    state.masteries.lv10 = !state.masteries.lv10;
    dom.btnSbM10.classList.toggle('is-active', state.masteries.lv10);
    dom.btnSbM10.setAttribute('aria-pressed', String(state.masteries.lv10));
    sandbox.setMastery('lv10', state.masteries.lv10);
  });

  dom.btnSbCompanion?.addEventListener('click', () => {
    state.showCompanion = !state.showCompanion;
    dom.btnSbCompanion.classList.toggle('is-active', state.showCompanion);
    dom.btnSbCompanion.setAttribute('aria-pressed', String(state.showCompanion));
    syncTurntables();
  });

  dom.btnSbLine?.addEventListener('click', () => {
    sandbox.spawnLineup();
    renderTelemetry(sandbox.getSnapshot());
  });

  dom.btnSbAutoDemo?.addEventListener('click', () => {
    state.autoDemo = !state.autoDemo;
    dom.btnSbAutoDemo.classList.toggle('is-active', state.autoDemo);
    dom.btnSbAutoDemo.setAttribute('aria-pressed', String(state.autoDemo));
    dom.btnSbAutoDemo.textContent = state.autoDemo ? 'Auto-Demo ON' : 'Auto-Demo';
    sandbox.setAutoDemo(state.autoDemo);
  });

  dom.btnSbReset?.addEventListener('click', () => {
    sandbox.resetArena();
    renderTelemetry(sandbox.getSnapshot());
  });

  dom.dossierTabs?.addEventListener('click', (e) => {
    const tab = e.target.closest?.('[data-dossier-tab]');
    if (!tab) return;
    state.dossierTab = tab.dataset.dossierTab || 'research';
    for (const el of dom.dossierTabs.querySelectorAll('[data-dossier-tab]')) {
      const active = el.dataset.dossierTab === state.dossierTab;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-selected', String(active));
    }
    renderDossierContent();
  });

  dom.dossierContent?.addEventListener('click', async (e) => {
    const castBtn = e.target.closest?.('[data-dossier-cast-key]');
    if (castBtn) {
      const targetHero = castBtn.dataset.dossierCastHero;
      if (targetHero && targetHero !== state.sandboxHero) {
        state.sandboxHero = targetHero;
        sandbox.setHero(targetHero);
        sandbox.setStance(state.stances[targetHero]);
        syncSandboxHeroToggleButtons();
        renderSandboxSkills();
      }
      sandbox.triggerSkill(Number(castBtn.dataset.dossierCastKey));
      dom.sbCanvas.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    const mBtn = e.target.closest?.('[data-dossier-mastery]');
    if (mBtn) {
      const key = mBtn.dataset.dossierMastery;
      if (key === 'lv5') dom.btnSbM5?.click();
      else if (key === 'lv10') dom.btnSbM10?.click();
      return;
    }

    const rarBtn = e.target.closest?.('[data-preview-rarity]');
    if (rarBtn) {
      const r = rarBtn.dataset.previewRarity;
      state.rarity = r;
      for (const el of dom.ttRarityButtons?.querySelectorAll('[data-tt-rarity]') || []) {
        el.classList.toggle('is-active', el.dataset.ttRarity === r);
      }
      sandbox.setRarity(r);
      syncTurntables();
      return;
    }

    const hexBtn = e.target.closest?.('[data-copy-hex]');
    if (hexBtn) {
      const hexVal = hexBtn.dataset.copyHex;
      const ok = await copyTextSafe(hexVal);
      if (ok) {
        const orig = hexBtn.innerHTML;
        hexBtn.innerHTML = `<span class="swatch-box" style="background:${escapeHtml(hexVal)}"></span><span>Copiado ${escapeHtml(hexVal)}!</span>`;
        setTimeout(() => { hexBtn.innerHTML = orig; }, 1100);
      }
      return;
    }

    const snipBtn = e.target.closest?.('[data-copy-snippet]');
    if (snipBtn) {
      const idx = Number(snipBtn.dataset.copySnippet);
      const fileEntry = INTEGRATION_BLUEPRINT.files?.[idx];
      if (fileEntry) {
        const ok = await copyTextSafe(fileEntry.snippet);
        if (ok) {
          snipBtn.textContent = 'Copiado!';
          setTimeout(() => { snipBtn.textContent = 'Copiar Snippet'; }, 1200);
        }
      }
    }
  });

  dom.btnCopyFullBlueprint?.addEventListener('click', async () => {
    const fullText = [
      INTEGRATION_BLUEPRINT.summary,
      '',
      ...(INTEGRATION_BLUEPRINT.files || []).map(
        (f) => `=== ${f.path} (${f.purpose}) ===\n${f.snippet}`
      ),
    ].join('\n\n');
    const ok = await copyTextSafe(fullText);
    if (ok) {
      dom.btnCopyFullBlueprint.textContent = 'Blueprint Copiado!';
      setTimeout(() => { dom.btnCopyFullBlueprint.textContent = 'Copiar Blueprint Completo'; }, 1400);
    }
  });

  window.addEventListener('keydown', (e) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.key >= '1' && e.key <= '5') {
      const slot = Number(e.key);
      sandbox.triggerSkill(slot);
      const btn = dom.sbSkillButtons?.querySelector(`[data-sb-skill="${slot}"]`);
      if (btn) {
        btn.classList.add('is-casting');
        setTimeout(() => btn.classList.remove('is-casting'), 240);
      }
    } else if (e.key === 'x' || e.key === 'X') {
      toggleActiveHeroStance();
    }
  });

  window.addEventListener('beforeunload', () => {
    clearInterval(spinPollTimer);
    turntableA.destroy();
    turntableB?.destroy();
    sandbox.destroy();
  });

  // Initial sync
  syncAngleReadout(state.angleDeg, null);
  setMode('necromancer');
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWorkbench);
  } else {
    initWorkbench();
  }
}
