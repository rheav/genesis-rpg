# Genesis RPG — plano de modularização (05/12/2026)

> Feito por 18 agentes: 8 planejadores (um por grupo de arquivos), 1 mapa de dependências, 8 revisores que tentaram quebrar cada plano, 1 consolidador.
> Só move código, sem mudar comportamento. Cada passo = 1 commit, testado antes do próximo.
> As ferramentas já validadas (codemods, goldens, inventários) foram copiadas para [ferramentas/](ferramentas/) — o passo 2 as leva para `scripts/dev/`.

## Por que dividir

Medido hoje (05/12, 09:19): 43,4 mil linhas em 22 arquivos. Nove passam de 1.300 linhas: `skills.js` 6357, `hud.js` 5543, `renderer.js` 5221, `monsters.js` 4150, `styles.css` 4017, `overworld.js` 2204, `main.js` 1888, `inventory.js` 1814 e `heroes.js` 1695. O pior não é o tamanho, é que tudo está dentro de funções gigantes que guardam estado em variáveis internas:
- `createHUD`: 3491 linhas e 48 `let`
- `boot()`: cerca de 1830 linhas e 30 `let`
- `updatePlayerAction`: 2486 linhas
- `manager.update`: 936 linhas
- `createPlayer`: 1056 linhas
- `render()`: 745 linhas

Nenhuma alteração cabe numa leitura, e um erro num ramo só aparece quando aquele ramo roda. O projeto também não tem git nem testes, e o build checa a sintaxe só de 1 a cada 64 arquivos (medido por 4 revisores). Além disso, outra sessão estava editando `main.js`, `hud.js`, `inventory.js` e outros arquivos entre 08:41 e 09:03.

## Forma-alvo

**Uma regra para tudo:** cada arquivo grande vira uma **fachada** no mesmo caminho e com os mesmos exports. A implementação vai para a **pasta irmã de mesmo nome**: `skills.js` + `skills/`, `monsters.js` + `monsters/`, `renderer.js` + `renderer/`, `organicSprites.js` + `organicSprites/`, `heroes.js` + `heroes/`, `inventory.js` + `inventory/`, `overworld.js` + `overworld/`, `dungeons.js` + `dungeons/`, `sceneManager.js` + `sceneManager/`, `hud.js` + `hud/`.
- O que sai da `boot()` vai para `src/app/`.
- Tabelas de conteúdo (heróis, itens, upgrades, maestrias, quests, lojas, encantos, modelos visuais) vão para `src/data/`.
- O CSS vai para `src/styles/`, puxado por `@import`.
- Nenhum chamador muda. `assets.js` (`import.meta.url`) e os `import()` dinâmicos da `hud.js` ficam onde estão.

**Resultado:** cerca de 185 arquivos novos, quase todos entre 50 e 560 linhas. O maior arquivo continua sendo o núcleo da `hud.js`, com cerca de 650 linhas.

Renomeei algumas pastas dos planos originais para seguir a regra fachada+pasta (é só o nome da pasta, a profundidade dos imports não muda):
- `render/` → `renderer/`
- `organic/` → `organicSprites/`
- `scene/` → `sceneManager/`
- `hero/` → `heroes/`
- `dungeon/` → `dungeons/`
- `skills/heroes/` → `skills/classes/`
- `data/heroes.js` → `data/heroClasses.js`

## Ordem

- **Fase 0 (passos 1-5):** rede de segurança. Git com a tag `v1.0.0`, ferramentas no próprio repositório, build endurecido, `npm run smoke` e goldens com baseline gravado no `v1.0.0`.
- **Fase 1 (6-21):** dados e funções-folha puras, só mudança de lugar. Fecha com a tag `v1.0.1`.
- **Fase 2 (22-51):** funções de topo e extrações mecânicas (o corpo da função não muda). Fecha com a tag `v1.0.2`.
- **Fase 3 (52-85):** estado guardado dentro de funções vira objeto explícito (`st`, `W`, `S`, `app`, painéis da HUD). Fecha com a tag `v1.0.3`.

`hud.js` e `main.js` ficam por último porque são os arquivos que outra sessão está editando. Tudo o que muda comportamento ficou separado em `later_refactors`.

## Verificação em todo passo

**GATE** = `npm run check` mais `npm run smoke`, os dois iguais ao baseline.
- **`npm run check`:**
  - `node --check` em cada arquivo, um por vez;
  - ESLint com `no-undef`, `no-import-assign` e `no-const-assign` (é o que pega import esquecido em código que os goldens não executam);
  - link de todos os módulos no Node, para pegar export nomeado que falta;
  - chaves de cada fachada iguais às do `v1.0.0`;
  - maiúsculas e minúsculas dos caminhos de import;
  - ciclos de import, contando os `import()`;
  - verbatim: corpo de cada declaração movida igual ao do `v1.0.0`;
  - todos os goldens: skills, monsters ×2, renderer, world+extra, scene, data, hud e css;
  - build.
- **`npm run smoke`:** sobe o jogo num navegador headless próprio, numa porta própria e numa sessão nova a cada execução. Roda os 6 heróis, todas as skills e todos os menus, e falha com qualquer erro de console. Uma sessão nova é necessária porque o `serve.mjs` manda cache de 300 s.

**Como cada passo é cortado:**
- O corte é feito por script, a partir de um snapshot com sha conferido. Se o sha mudou, regenerar as faixas pelo nome dos símbolos; nunca cortar à mão por número de linha velho.
- Um passo é um commit, com `git add` só dos caminhos daquele passo. Para voltar atrás, `git restore --source=HEAD -- <caminhos>`.
- Os passos são executados em sequência, por um único agente.

## O que os revisores mudaram nos planos

- **Verificação:** o golden não basta, porque cobre só 79% de `skills.js` e o mesmo vale para `monsters.js` e `renderer.js`. Entra o ESLint `no-undef` em todo passo.
- **Goldens corrigidos:** o de skills não registrava os FX; o de monsters ganhou uma variante sem `cursed`; o de world ganhou `snapshot-extra` e uma versão com assets carregados; o de scene ganhou casos de `interact`; o de data ganhou a seção 6.
- **Fachadas** precisam de `import` além do `export … from` enquanto ainda usam os nomes movidos.
- **Passos mal descritos, agora corrigidos:**
  - `drawKiteShield` vai para o código legado do renderer;
  - os painéis da HUD retornam o que a `hud.js` chama, e o ctx da HUD só recebe funções declaradas com `function`;
  - no `main.js`, `app.hud` e `app.combatCtx` passam a existir já no B3, os wrappers mantêm a aridade original e `restoreMode` vale para 5 cópias, não 6;
  - `transition` sai antes do W;
  - os builders de `tileEntities` só devolvem objetos;
  - `CSS 6` foi dividido em 3 passos e ganhou `hud-frame.css` e `modal-chrome.css`.

## Esforço

Cerca de **75 horas**: 85 passos/commits, mais a fase 0, que leva cerca de 10 h. Isso dá umas duas semanas de trabalho focado. Os codemods e dry-runs já validados no scratchpad cortam boa parte desse tempo, desde que sejam copiados para `scripts/dev/` no passo 2. Um reboot apaga o scratchpad.

Não reexecutei nenhum golden, smoke ou build nesta consolidação. Só conferi o estado atual: contagem de linhas, `build.mjs`, `serve.mjs`, `package.json` 1.0.0, ausência de git e as datas de modificação.

## Antes de começar (pré-condições)

1. Congelar edições concorrentes: medido que outra sessão editou main.js (09:03), hud.js (08:55), inventory.js (08:51) e outros 8 arquivos (08:41-08:44) durante a análise. Durante a divisão de cada área, nenhuma outra sessão ou agente edita src/, index.html ou styles.css. O refactor roda em sequência, num único agente.
2. git init com .gitignore (dist/, .DS_Store, node_modules/; o dist/ tem 5,1 MB gerados), commit 'chore: checkpoint before modularization' e tag anotada v1.0.0, a versão atual do package.json, com mensagem 'Genesis RPG 1.0.0 — baseline antes da modularização'. Antes do commit, npm run build verde.
3. Ferramentas duráveis: copiar golden/codemods/inventários do scratchpad (que um reboot apaga) para scripts/dev/ e trocar as dependências emprestadas de outros projetos (acorn/espree/ESLint de /Users/rheavictor/Code/jullias-place/node_modules, typescript de /Users/rheavictor/Code/study/remotion-hooks) por devDependencies eslint, globals e acorn. Criar npm run check.
4. Endurecer o build: node --check arquivo a arquivo (hoje `node --check a.js b.js` só valida a.js, então 1 arquivo em cada lote de 64) e checagem de existência dos @import do styles.css no projeto e no dist/.
5. Smoke headless scriptado (npm run smoke): build → `PORT=<livre> node scripts/serve.mjs`, encerrado pelo PID (nunca pkill) → agent-browser com `unset AGENT_BROWSER_AUTO_CONNECT` e AGENT_BROWSER_SESSION único, sessão nova a cada rodada por causa do cache de 300 s, `agent-browser close` no fim → roda com cada um dos 6 heróis, usa todas as skills e abre todos os menus → falha em qualquer erro de console, pageerror ou 404. Nunca usar o Chrome compartilhado da porta 9222, para não sobrescrever os saves do dono.
6. Goldens corrigidos pelos revisores com baseline gravado no v1.0.0: skills (snapshot de FX consertado + cenário sword_shield), monsters (golden e golden2 sem 'cursed'), renderer, world (snapshot + snapshot-extra + hash com assets carregados no browser), scene (+ casos de interact, timeout, force, forcedSpot), data (golden2 com seção 6), hud (verify-move, unresolved e contract regenerados do hud.js atual) e css (exact, reorder-check, cooc).
7. Regra de corte: cada passo é gerado por script a partir de um snapshot com sha conferido. Se o sha do arquivo de origem mudou, regenerar o inventário e cortar pelo nome dos símbolos, nunca por faixa de linha antiga. Um passo vira um commit, com `git add` só dos caminhos do passo. Para desfazer, `git restore --source=HEAD -- <caminhos>`, nunca reset --hard com outra pessoa editando.

## Estrutura-alvo

```
genesis-rpg/
├─ index.html — markup estático; ids e data-* são o contrato com src/ui/hud/domRefs.js (~1400; opcional depois: −566 linhas de semente morta)
├─ styles.css — fachada: 21 @import na ordem da cascata + 1 comentário (~25)
├─ package.json — version, scripts build/start/check/smoke, devDependencies eslint/globals/acorn
├─ eslint.config.js — globals de browser; no-undef, no-import-assign, no-const-assign, no-dupe-keys = erro (~30)
├─ .gitignore — dist/, .DS_Store, node_modules/
├─ CLAUDE.md — regras do projeto para humanos e IAs (project_rules)
├─ scripts/
│  ├─ build.mjs — + node --check arquivo a arquivo, + checagem de existência dos @import do CSS
│  ├─ serve.mjs — inalterado (PORT por env)
│  └─ dev/ — ferramentas, nunca copiadas para dist/
│     ├─ check.mjs — gate único: sintaxe, ESLint, link no Node, chaves das fachadas, caixa dos caminhos, ciclos, verbatim, goldens, build (~250)
│     ├─ smoke.mjs — build + serve em porta própria + agent-browser headless isolado + roteiro completo (~300)
│     ├─ cycles.mjs, keys.mjs, verbatim.mjs, appKeys.mjs, ctxShape.mjs — checagens específicas
│     ├─ golden/ — skills, monsters (+golden2 sem cursed), renderer, world (+extra, +assets), scene, data (golden2), hud (verify-move, contract), css (exact, reorder-check, cooc)
│     │  └─ baselines/*.json — gravados no v1.0.0
│     └─ codemods/ — split/apply/to-state-object/inventários copiados do scratchpad
└─ src/
   ├─ main.js — imports, boot() curto (serviços, S, app, fábricas, hud, listeners, título, loop), entrada (~170)
   ├─ app/ — o que era a closure de boot()
   │  ├─ platform.js — viewport, fullscreen, listeners de window, dispose (~85)
   │  ├─ persistence.js — snapshot de campanha, recordes, autosave, resolveBootTorment (~110)
   │  ├─ presenter.js — estado do HUD por frame, quest guide, zona, renderCurrentFrame (~215)
   │  ├─ modes.js — máquina de modos (title/select/playing/menu/mouse/map/inventory/npc/stash), áudio por modo, onEscapeCapture (~260)
   │  ├─ modalState.js — builders puros dos payloads de inventário/NPC/baú (~75)
   │  ├─ drafts.js — fila de drafts de upgrade e maestria, escolha de carta (~100)
   │  ├─ sceneTransitions.js — transições com FX, respawn de zona, fast travel, stepTransition (~120)
   │  ├─ combatCtx.js — fábrica do contrato combatCtx, mesmo formato (~150)
   │  ├─ inputActions.js — input → ações de sistema, ações rápidas, fila de combate, captura de gamepad (~150)
   │  ├─ heroSession.js — entrar/trocar/continuar com herói, visual, Boss Rush pelo título (~215)
   │  ├─ shopActions.js — equipar, vender, ferreiro, alquimista, quest, baú da conta (~140)
   │  ├─ hudCallbacks.js — objeto de callbacks passado a createHUD, mesma ordem de chaves (~130)
   │  └─ gameLoop.js — tick por modo, mundo pausado, morte/revive, colisão jogador×mundo, start() (~270)
   ├─ data/ — tabelas de conteúdo, sem lógica
   │  ├─ visualModels.js — HERO_VISUAL_MODELS, VALID_VISUAL_MODEL_IDS, ORGANIC_MODEL_IDS/META, CLASS_MODEL_DESCRIPTIONS, ORGANIC_HERO_IDS (~90)
   │  ├─ organicClassPresets.js — CLASS_PRESETS, paletas e traços por classe × modelo (~282)
   │  ├─ heroClasses.js — HEROES, as 6 classes (~371)
   │  ├─ upgradePool.js — UPGRADE_POOL (com apply) + UPGRADE_BY_ID (~251)
   │  ├─ masteryBranches.js — MASTERY_BRANCHES + MASTERY_BY_ID (~382)
   │  ├─ items.js — slots, raridades, limites, custos, FARM_MATERIALS, RARITY_META (~47)
   │  ├─ gearPool.js — GEAR_POOL (51 itens via buildTemplate) + TEMPLATE_BY_ID (~531)
   │  ├─ shopOffers.js — BLACKSMITH_OFFERS, ALCHEMIST_OFFERS (~81)
   │  ├─ questChain.js — VANE_COORDS, QUEST_CHAIN (~66)
   │  └─ enchantElements.js — ENCHANT_ELEMENTS (~48)
   ├─ engine/
   │  ├─ camera.js — inalterado (193)
   │  ├─ assets.js — inalterado; NUNCA mover (MODULE_ROOT_URL depende da profundidade) (706)
   │  ├─ arena.js — WORLD_BOUNDS + BIOMES, se o legado morto for apagado (~195) [alt. B: arena/biomes.js, biomeRender.js, biomeProps.js]
   │  ├─ organicSprites.js — fachada: direção/anim, renderOrganicHero, preview + PREVIEW_BG_CACHE (~126)
   │  ├─ organicSprites/
   │  │  ├─ grid.js — MAT, GRID_POOL, primitivas de pixel (~73)
   │  │  ├─ props.js — armas e itens de mão (~263)
   │  │  ├─ headgear.js — headgear e cabelo (~212)
   │  │  ├─ heroBuilder.js — herói em camadas (~346)
   │  │  └─ blit.js — downscale, skin, dither, contorno, COMPACT_POOL (~162)
   │  ├─ renderer.js — fachada: re-export blitPosed/drawMinimap, collectSceneLists, createRenderer orquestrador (~139)
   │  └─ renderer/
   │     ├─ palette.js — cores hex→uint32, GEAR, PIL_THEMES, DESTR, WEATHER_COL… (~317)
   │     ├─ spriteTables.js — sets de sprite-id, fps, glifos (~87)
   │     ├─ pixel.js — putPixel, luz, glow, blend, skin/tint (~94)
   │     ├─ sprites.js — sprites de entidade e sombras (~242)
   │     ├─ fxEntry.js — desenho de FX + rotFramePool (~149)
   │     ├─ overlays.js — barras HP/postura, texto flutuante, transição (~198)
   │     ├─ environment.js — fundo, noite, tint, clima (~237)
   │     ├─ minimap.js — drawMinimap + minimapTerrainCanvas (~277)
   │     ├─ groundMarks.js — telegraph, mira, veneno, sprint (~290)
   │     ├─ interactables.js — anel, [E], badge NPC, beacon, pickup especial (~279)
   │     ├─ worldObjects.js — pilares, destrutíveis, baú, santuário + caches (~300)
   │     ├─ companion.js — desenho do companheiro (~128)
   │     ├─ posedSprite.js — blitPosed + PAL_CACHE (~182)
   │     ├─ gear/ — gearCore ~105, npcGear 79, handWeapon 343, legacyHeroParts ~285 (com drawKiteShield), legacyHeroFrontA 344, legacyHeroFrontB 224, backAttachments 156, frontAttachments 144
   │     └─ passes/ — groundPass 248, drawList 150, drawItems 296, postPass 74
   ├─ game/
   │  ├─ skills.js — fachada: 39 nomes (37 + STAND, READY) em export { } from explícitos (~14)
   │  ├─ skills/
   │  │  ├─ palettes.js — STEEL_HEX, VOID_PAL, PLAGUE_PAL, createPaletteMap, PALETTE_MAPS (~277)
   │  │  ├─ world.js — seed() (dono único), getCombatWorld, yaw, limites, spawnWorldFx, texto flutuante (~185)
   │  │  ├─ actors.js — atores pixelfx, cleanPose, DEFENSE_POSES, HURT_POSE_TRACK (~183)
   │  │  ├─ aim.js — mira e ângulos (~145)
   │  │  ├─ status.js — status de monstro (~135)
   │  │  ├─ damage.js — applyDamageToMonster + triggerChainArc juntos, hit-box (~514)
   │  │  ├─ projectiles.js — spawnMageProjectile (~187)
   │  │  ├─ defense.js — guarda, parry, reflexo, enterGuardStance (~562)
   │  │  ├─ mobility.js — sprint, tryStartBlink (~166)
   │  │  ├─ companion.js — lógica do companheiro (~229)
   │  │  ├─ actions.js — startPlayerAction e updatePlayerAction (roteamento) (~216)
   │  │  └─ classes/ — knight 413, knightMasteries 358, mage 270, mageMasteries 343, ranger 327, rangerMasteries 307, paladinEffects 204, paladin 467, necromancer 558, cleric 511 (start + update de cada skill juntos)
   │  ├─ monsters.js — fachada: createMonsterManager, getBiomeForWave, ELITE_AFFIXES, applyEliteAffix, applyTormentScaling (~5)
   │  ├─ monsters/
   │  │  ├─ ids.js — contadores de id + mSeed, via take*() (~9)
   │  │  ├─ steering.js 121, poses.js 59, statuses.js 181, bossPalettes.js 92, elites.js 111, pickups.js 241
   │  │  ├─ factories/ — critters 203, humanoids 217, bosses 159
   │  │  ├─ ai/ — monsterAI 361 (leash/aggro/attackState + despacho), behaviours 466, attacks 285, bossPatterns 223
   │  │  └─ manager/ — createMonsterManager 154 (estado + ordem das fases), sceneSpawns 330, waveDirector 365, destructibles 100, projectiles 169, monsterTick 227, monsterDeath 222
   │  ├─ heroes.js — fachada + createPlayer (estado do player, const st, wrappers de 1 linha) (~305)
   │  ├─ heroes/ — poses 193, playerStance 85, playerLoadout 135, playerSave 126, playerHud 139, playerUpdate 379
   │  ├─ upgrades.js — lógica de upgrades, maestria, XP + upgradeSeed (~435)
   │  ├─ inventory.js — fachada: 40 nomes em export { } from explícitos (~20)
   │  ├─ inventory/ — gearNormalize 37 (folha, usada por data/gearPool), materials 37, gearItems 202 (dono de invSeed/itemUidSeq/nextSeed), shops 239, quests 283, forge 197, stash 65
   │  └─ storage.js 625, audio.js 355, music.js 440, input.js 501, gamepad.js 277 — inalterados
   ├─ world/
   │  ├─ overworld.js — fachada: re-exports + createOverworld (clock, fillBackground, update, API da cena) (~290)
   │  ├─ overworld/
   │  │  ├─ constants.js 25, regions.js 120, palette.js 45, terrain.js 210, waterOverlays.js 285, tileGrid.js 140, background.js 190
   │  │  └─ content/ — index 55 (ordem dos pushes), propSpec 25, decor 245, campfires 100, landmarks 145, chests 212, npcs 95, encounters 90 (tabelas mutáveis = factories)
   │  ├─ dungeons.js — fachada: re-exports + createDungeonScene (setup, st, literal da cena) (~260)
   │  ├─ dungeons/ — constants 15, defs 236, background 100, layout ~150, tileEntities 240, doors 100, ambientFx 50, runtime 185
   │  ├─ shared/ — gridCollision.js: resolveCirclePush/resolveRectPush (~40; o createGridCollision fica para depois)
   │  ├─ sceneManager.js — fachada: W = createWorldState(), update(), mesma API pública (~170)
   │  └─ sceneManager/ — sceneShared ~150 (constantes, fxSeed, pushWorldFx, dist2D, facing de NPC), worldState ~120 (estado W + torment/progressão), chestActions 95, travel 190, interactions ~280 (busca de interagível, interact, fogueiras), dynamicEvents 140, mapData 200, worldPersistence 210
   ├─ ui/
   │  ├─ hud.js — createHUD núcleo: estado central, ensureExternalUiModules (import() dinâmicos), roteador único de teclado, updateState orquestrador, delegators, destroy (~600-650)
   │  └─ hud/
   │     ├─ format.js 48, portraits.js 164, heroCatalog.js 334, heroMeta.js 295, bindsConfig.js 102 — dados e utilitários puros
   │     ├─ selectMarkup.js 153, hudMarkup.js 159, itemMarkup.js 410, npcMarkup.js 397 — renderizadores puros de HTML
   │     ├─ domRefs.js — queryHudDom(), os 179 seletores (~185)
   │     ├─ mapCanvas.js — terreno do minimapa e do mapa-múndi (~245)
   │     ├─ screens/ — upgradePanel 90, stashPanel 130, inventoryPanel 140, npcPanel 300, worldMapPanel 150, controlsPanel 470, menuPanel 105, titleScreen 150, heroSelect 430
   │     └─ update/ — heroPanel 250, topCenter 300, bottomBar 190 (seções do updateState por região da tela)
   └─ styles/ — ordem = cascata: base 117, hud-frame 63, hud-vitals 389, hud-targets 393, hud-env-pills 64, hud-top-right 181, hud-action-bar 409, modals 55, title 132, modal-chrome ~70, hero-select ~504, hero-select-models 169, upgrade-dock 225, binds 338, map 199, boss-rush-torment 76, inventory 213, stash 66, pause-menu 63, npc 265, focus 16
```

## Passos (85, ~74.5 h)

| # | Risco | Horas | Passo | Arquivos |
|---|---|---|---|---|
| 1 | baixo | 0.25 | Congelar a árvore, git init e baseline v1.0.0 | .gitignore (novo); projeto inteiro |
| 2 | baixo | 2 | Ferramentas duráveis, ESLint e `npm run check` | package.json (scripts check/smoke + devDependencies eslint, globals, acorn); eslint.config.js; scripts/dev/** (novos); CLAUDE.md (rascunho) |
| 3 | baixo | 0.5 | Endurecer o build (só ferramenta, jogo intocado) | scripts/build.mjs |
| 4 | médio | 4 | Smoke test headless `npm run smoke` | scripts/dev/smoke.mjs; scripts/dev/golden/baselines/smoke.json |
| 5 | médio | 3 | Goldens consertados com baseline gravado no v1.0.0 | scripts/dev/golden/*.mjs; scripts/dev/golden/baselines/*.json; scripts/dev/check.mjs |
| 6 | baixo | 0.75 | CSS: cortes contíguos para src/styles/ (sem reordenar) | styles.css; src/styles/{base,hud-frame,hud-vitals,hud-targets,hud-top-right,hud-action-bar,modals,title,hero-select,hero-select-models,upgrade-dock,binds,map}.css |
| 7 | baixo | 0.5 | Dados: modelos visuais e presets orgânicos → src/data/ | src/data/visualModels.js; src/data/organicClassPresets.js; src/engine/organicSprites.js; src/game/heroes.js |
| 8 | baixo | 0.5 | Dados: cartas de upgrade e árvores de maestria | src/data/upgradePool.js; src/data/masteryBranches.js; src/game/upgrades.js |
| 9 | baixo | 1 | Dados: itens, GEAR_POOL, lojas, quests e encantos | src/data/{items,gearPool,shopOffers,questChain,enchantElements}.js; src/game/inventory/gearNormalize.js; src/game/inventory.js |
| 10 | baixo | 0.5 | Dados: classes de herói e poses procedurais | src/data/heroClasses.js; src/game/heroes/poses.js; src/game/heroes.js |
| 11 | baixo | 0.75 | Mundo: constantes, regiões, paletas e DUNGEON_DEFS | src/world/overworld/{constants,regions,palette}.js; src/world/dungeons/{constants,defs,background}.js; src/world/overworld.js; src/world/dungeons.js |
| 12 | baixo | 0.5 | Arena: legado morto (decisão do dono antes do passo) | src/engine/arena.js; scripts/dev/golden/world.mjs |
| 13 | baixo | 0.75 | Skills: fundação (paletas, mundo/seed, atores, mira) | src/game/skills/{palettes,world,actors,aim}.js; src/game/skills.js |
| 14 | baixo | 0.75 | Renderer: paleta, tabelas de sprite e primitivas de pixel | src/engine/renderer/{palette,spriteTables,pixel}.js; src/engine/renderer.js |
| 15 | baixo | 0.25 | Monsters: contadores em ids.js (a única edição não-mover desta fase) | src/game/monsters/ids.js; src/game/monsters.js |
| 16 | baixo | 0.5 | Monsters: folhas (steering, poses, statuses, bossPalettes) | src/game/monsters/{steering,poses,statuses,bossPalettes}.js; src/game/monsters.js |
| 17 | baixo | 0.75 | sceneManager: constantes, utilitários, facing de NPC e busca de interagível | src/world/sceneManager/sceneShared.js; src/world/sceneManager/interactions.js; src/world/sceneManager.js |
| 18 | baixo | 0.25 | sceneManager: remover o estado morto `transition` | src/world/sceneManager.js |
| 19 | baixo | 0.75 | HUD fase A: 9 módulos puros de dados e markup | src/ui/hud/{format,portraits,heroCatalog,heroMeta,bindsConfig,selectMarkup,hudMarkup,itemMarkup,npcMarkup}.js; src/ui/hud.js |
| 20 | baixo | 0.25 | HUD: domRefs.js | src/ui/hud/domRefs.js; src/ui/hud.js |
| 21 | baixo | 1.25 | main.js: funções puras com wrappers de mesmo nome e aridade + fecho da fase 1 | src/app/{modalState,gameLoop,presenter,heroSession,drafts,persistence}.js (criados só com as funções puras); src/main.js; package.json |
| 22 | baixo | 1 | organicSprites: renderer orgânico em 5 módulos | src/engine/organicSprites/{grid,props,headgear,heroBuilder,blit}.js; src/engine/organicSprites.js |
| 23 | médio | 1.5 | inventory.js vira fachada: materiais, itens, lojas, quests, forja e baú | src/game/inventory/{materials,gearItems,shops,quests,forge,stash}.js; src/game/inventory.js |
| 24 | baixo | 1 | Renderer: folhas de desenho (sprites, FX, overlays, ambiente, minimapa) | src/engine/renderer/{sprites,fxEntry,overlays,environment,minimap}.js; src/engine/renderer.js |
| 25 | baixo | 0.75 | Renderer: marcas no chão, interativos e objetos de mundo | src/engine/renderer/{groundMarks,interactables,worldObjects}.js; src/engine/renderer.js |
| 26 | baixo | 1 | Renderer: equipamento, ator posado e companheiro | src/engine/renderer/gear/{gearCore,npcGear,handWeapon,legacyHeroParts,legacyHeroFrontA,legacyHeroFrontB,backAttachments,frontAttachments}.js; src/engine/renderer/{posedSprite,companion}.js; src/engine/renderer.js |
| 27 | médio | 0.75 | Skills: núcleo de combate (status, dano, projéteis) | src/game/skills/{status,damage,projectiles}.js; src/game/skills.js |
| 28 | médio | 0.75 | Skills: defesa, mobilidade e companheiro | src/game/skills/{defense,mobility,companion}.js; src/game/skills.js |
| 29 | médio | 0.75 | Skills: Knight (classes/knight.js e knightMasteries.js) | src/game/skills/classes/{knight,knightMasteries}.js; src/game/skills.js |
| 30 | médio | 0.75 | Skills: Mage (classes/mage.js e mageMasteries.js) | src/game/skills/classes/{mage,mageMasteries}.js; src/game/skills.js |
| 31 | médio | 0.75 | Skills: Ranger (classes/ranger.js e rangerMasteries.js) | src/game/skills/classes/{ranger,rangerMasteries}.js; src/game/skills.js |
| 32 | médio | 0.75 | Skills: Paladin (classes/paladinEffects.js e paladin.js) | src/game/skills/classes/{paladinEffects,paladin}.js; src/game/skills.js |
| 33 | médio | 0.75 | Skills: Necromancer (classes/necromancer.js) | src/game/skills/classes/necromancer.js; src/game/skills.js |
| 34 | médio | 0.75 | Skills: Cleric (classes/cleric.js) | src/game/skills/classes/cleric.js; src/game/skills.js |
| 35 | médio | 0.5 | Skills: extrair tryStartBlink e enterGuardStance dentro do próprio skills.js | src/game/skills.js |
| 36 | médio | 0.75 | Skills: actions.js e fachada de 14 linhas | src/game/skills/{actions,mobility,defense}.js; src/game/skills.js; mockups/necromancer-cleric-data.js (só texto) |
| 37 | baixo | 0.5 | Monsters: fábricas de inimigos | src/game/monsters/factories/{critters,humanoids,bosses}.js; src/game/monsters.js |
| 38 | baixo | 0.5 | Monsters: elites e pickups | src/game/monsters/{elites,pickups}.js; src/game/monsters.js |
| 39 | médio | 0.75 | Monsters: ataques, padrões de boss, IA inteira e helpers do diretor | src/game/monsters/ai/{attacks,bossPatterns,monsterAI}.js; src/game/monsters/manager/waveDirector.js (só os helpers); src/game/monsters.js |
| 40 | baixo | 0.75 | Overworld: geração do mapa (terreno, água, tile grid) | src/world/overworld/{terrain,waterOverlays,tileGrid}.js; src/world/overworld.js |
| 41 | médio | 0.75 | Overworld: bake do fundo e foam da costa | src/world/overworld/background.js; src/world/overworld.js |
| 42 | baixo | 0.5 | Overworld conteúdo 4a: buildOverworldContent inteiro + propSpec | src/world/overworld/content/{index,propSpec}.js; src/world/overworld.js |
| 43 | médio | 0.5 | Overworld conteúdo 4b: tabelas como factories (baús, NPCs, encontros) | src/world/overworld/content/{chests,npcs,encounters,index}.js |
| 44 | médio | 0.75 | Overworld conteúdo 4c: blocos que fazem push (decor, fogueiras, marcos) | src/world/overworld/content/{decor,campfires,landmarks,index}.js |
| 45 | baixo | 0.5 | Mundo: resolveCirclePush/resolveRectPush compartilhados | src/world/shared/gridCollision.js; src/world/overworld.js; src/world/dungeons.js |
| 46 | médio | 1 | Dungeons: parse e loop de tiles, portas, FX de ambiente | src/world/dungeons/{layout,doors,ambientFx}.js; src/world/dungeons.js |
| 47 | médio | 0.75 | Dungeons: builders por caractere do layout (tileEntities.js) | src/world/dungeons/{tileEntities,layout}.js |
| 48 | médio | 1 | Dungeons: runtime (update e ações de puzzle) | src/world/dungeons/runtime.js; src/world/dungeons.js |
| 49 | médio | 0.25 | CSS 6a: env pills e variante Mastery para os arquivos donos | src/styles/{hud-env-pills,upgrade-dock}.css; styles.css |
| 50 | médio | 0.5 | CSS 6b: modal-chrome.css e boss-rush-torment.css | src/styles/{modal-chrome,boss-rush-torment,hero-select,hero-select-models,binds}.css; styles.css |
| 51 | médio | 0.75 | CSS 6c: fachada pura de 21 @import + fecho da fase 2 | src/styles/{inventory,stash,pause-menu,npc,focus}.css; styles.css; package.json |
| 52 | médio | 1.5 | createPlayer fase A: métodos sem closure viram funções | src/game/heroes/{playerStance,playerLoadout,playerSave,playerHud}.js; src/game/heroes.js |
| 53 | médio | 1.5 | createPlayer fase B: `const st` e playerUpdate.js | src/game/heroes/playerUpdate.js; src/game/heroes.js |
| 54 | médio | 0.75 | Monsters manager: pickups e destrutíveis | src/game/monsters/{pickups}.js; src/game/monsters/manager/destructibles.js; src/game/monsters.js |
| 55 | médio | 0.5 | Monsters manager: spawns por cena e hazards do mundo | src/game/monsters/manager/sceneSpawns.js; src/game/monsters.js |
| 56 | alto | 0.5 | Monsters manager: diretor de waves | src/game/monsters/manager/waveDirector.js; src/game/monsters.js |
| 57 | alto | 0.75 | Monsters manager: projéteis, tick por monstro e morte | src/game/monsters/manager/{projectiles,monsterTick,monsterDeath}.js; src/game/monsters.js |
| 58 | médio | 0.5 | Monsters: createMonsterManager.js e fachada de 5 linhas | src/game/monsters/manager/createMonsterManager.js; src/game/monsters.js |
| 59 | médio | 0.75 | Monsters: ramos da IA por família (behaviours.js) | src/game/monsters/ai/{behaviours,monsterAI}.js |
| 60 | alto | 1.5 | Renderer: render() em 4 passes | src/engine/renderer/passes/{groundPass,drawList,drawItems,postPass}.js; src/engine/renderer.js |
| 61 | médio | 0.5 | HUD: mapCanvas.js e computeCollectionSig | src/ui/hud/mapCanvas.js; src/ui/hud/itemMarkup.js; src/ui/hud.js |
| 62 | médio | 0.25 | HUD C0: estado compartilhado em `shared` | src/ui/hud.js |
| 63 | médio | 1 | HUD: painéis de upgrade e de menu | src/ui/hud/screens/{upgradePanel,menuPanel}.js; src/ui/hud.js |
| 64 | médio | 1 | HUD: painéis de stash e inventário | src/ui/hud/screens/{stashPanel,inventoryPanel}.js; src/ui/hud.js |
| 65 | médio | 1 | HUD: painel do NPC | src/ui/hud/screens/npcPanel.js; src/ui/hud.js |
| 66 | médio | 1.5 | HUD: mapa-múndi e tela de título | src/ui/hud/screens/{worldMapPanel,titleScreen}.js; src/ui/hud.js |
| 67 | alto | 1.5 | HUD: painel de controles (mouse/Xbox) | src/ui/hud/screens/controlsPanel.js; src/ui/hud.js |
| 68 | alto | 2 | HUD: updateState em seções por região da tela | src/ui/hud/update/{heroPanel,topCenter,bottomBar}.js; src/ui/hud.js |
| 69 | alto | 1.5 | HUD: seleção de herói (heroSelect.js) | src/ui/hud/screens/heroSelect.js; src/ui/hud.js |
| 70 | médio | 0.5 | sceneManager A3: objeto de estado W no próprio arquivo | src/world/sceneManager.js |
| 71 | médio | 1 | sceneManager A4: worldState (+progressão) e ações de baú | src/world/sceneManager/{worldState,chestActions}.js; src/world/sceneManager.js |
| 72 | médio | 1 | sceneManager A5: viagem e interações | src/world/sceneManager/{travel,interactions}.js; src/world/sceneManager.js |
| 73 | médio | 0.75 | sceneManager A6: eventos dinâmicos e dados de mapa | src/world/sceneManager/{dynamicEvents,mapData}.js; src/world/sceneManager.js |
| 74 | médio | 0.75 | sceneManager A7: persistência e fachada de ~170 linhas | src/world/sceneManager/worldPersistence.js; src/world/sceneManager.js |
| 75 | alto | 1 | main.js B2: objeto de estado S | src/main.js |
| 76 | médio | 0.75 | main.js B3: objeto app e platform.js | src/app/platform.js; src/main.js; scripts/dev/appKeys.mjs |
| 77 | médio | 0.75 | main.js B4: persistência e apresentação | src/app/{persistence,presenter}.js; src/main.js |
| 78 | alto | 1 | main.js B5: máquina de modos | src/app/modes.js; src/main.js |
| 79 | médio | 1 | main.js B6: drafts e transições de cena | src/app/{drafts,sceneTransitions}.js; src/main.js |
| 80 | alto | 0.75 | main.js B7: combatCtx.js | src/app/combatCtx.js; src/main.js; scripts/dev/ctxShape.mjs |
| 81 | médio | 0.75 | main.js B8: ações de input | src/app/inputActions.js; src/main.js |
| 82 | alto | 1 | main.js B9: sessão do herói | src/app/heroSession.js; src/main.js |
| 83 | médio | 1 | main.js B10: ações de loja e callbacks da HUD | src/app/{shopActions,hudCallbacks}.js; src/main.js |
| 84 | alto | 1 | main.js B11: gameLoop.js e boot de ~170 linhas | src/app/gameLoop.js; src/main.js |
| 85 | baixo | 1 | Fechamento: docs, tamanhos e tag v1.0.3 | CLAUDE.md; mockups/necromancer-cleric-data.js (só texto); package.json |

### Detalhe de cada passo

#### 1. Congelar a árvore, git init e baseline v1.0.0
- **Arquivos:** .gitignore (novo); projeto inteiro
- **O que fazer:** Confirmar com o dono que não há trabalho de feature em andamento, porque os arquivos mudaram entre 08:41 e 09:03. Criar .gitignore com dist/, .DS_Store e node_modules/. Depois: `git init`, `git add -A`, commit `chore: checkpoint before modularization` e tag anotada `v1.0.0` (package.json já está em 1.0.0) com a mensagem 'Genesis RPG 1.0.0 — baseline antes da modularização'. Rodar `npm run build` antes do commit, sabendo que hoje ele valida pouco.
- **Como verificar:** `git status` limpo; `git ls-files dist | wc -l` = 0; `git show v1.0.0:package.json` mostra 1.0.0; build verde; sha256 de src/**, index.html e styles.css iguais em duas medições com 10 min de intervalo.
- **Risco:** baixo · **Horas:** 0.25

#### 2. Ferramentas duráveis, ESLint e `npm run check`
- **Arquivos:** package.json (scripts check/smoke + devDependencies eslint, globals, acorn); eslint.config.js; scripts/dev/** (novos); CLAUDE.md (rascunho)
- **O que fazer:** Copiar do scratchpad /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/ para scripts/dev/: - os goldens; - cycles.mjs, keys.mjs, verbatim.mjs, undef/perfn (substituídos pelo ESLint), contract.mjs, verify-move.mjs e unresolved.mjs; - os codemods (split.mjs, splitB/C.cjs, apply.mjs, gen*.mjs, dryrun-phaseA.mjs, to-state-object.mjs) e os inventários. Apontar os imports deles para o acorn local. Criar check.mjs, que roda em sequência: 1. node --check, um arquivo por vez; 2. ESLint em src/ (globals de browser, módulo ES2022) com no-undef, no-import-assign, no-const-assign e no-dupe-keys como erro, no-unused-vars como aviso; 3. link-check: importa no Node todo módulo de src/ (main.js com stub de document), compara as chaves de cada fachada com as do v1.0.0 (via `git show`) e confere maiúsculas/minúsculas dos caminhos importados; 4. ciclos, contando os import(), e a regra 'nada em x/ importa ../x.js'; 5. verbatim: toda declaração que existe em v1.0.0 tem corpo igual, ignorando espaços e comentários. Cada passo declara suas exceções. Em seguida, os goldens (passo 5) e o build. Criar CLAUDE.md com as regras do projeto marcadas como 'estado-alvo'. scripts/ não vai para o dist/.
- **Como verificar:** `npm run check` verde duas vezes no v1.0.0. Numa cópia no scratchpad, cada um destes faz o check falhar: import nomeado inexistente, identificador sem import num ramo não executado (o caso TEXT_OUTLINE_OFFSETS do renderer), ciclo, caminho com caixa errada, export removido de uma fachada.
- **Risco:** baixo · **Horas:** 2

#### 3. Endurecer o build (só ferramenta, jogo intocado)
- **Arquivos:** scripts/build.mjs
- **O que fazer:** Trocar o `spawnSync(node, ['--check', ...batch])` por uma chamada por arquivo (são cerca de 314). Hoje só o primeiro de cada lote de 64 é verificado; os outros viram argv. Acrescentar: ler os `@import url(...)` do styles.css e conferir com existsSync que cada destino existe no projeto e em dist/. Isso é obrigatório antes de dividir o CSS: um @import com nome errado apaga o estilo de uma tela e só aparece como 404.
- **Como verificar:** Numa cópia: um .js com erro de sintaxe e um @import quebrado fazem o build falhar. No projeto: `diff -r` do dist/ antes e depois vazio. Tempo de build anotado.
- **Risco:** baixo · **Horas:** 0.5

#### 4. Smoke test headless `npm run smoke`
- **Arquivos:** scripts/dev/smoke.mjs; scripts/dev/golden/baselines/smoke.json
- **O que fazer:** Partir de main-scene/smoke.sh, smoke-deep.sh e styles-css/dump.js. Preparação: - npm run build; - `PORT=<porta livre> node scripts/serve.mjs` em background, encerrado pelo PID; - agent-browser headless com `unset AGENT_BROWSER_AUTO_CONNECT; export AGENT_BROWSER_SESSION=genesis-smoke-<pid>`, sessão nova a cada rodada e `agent-browser close` no fim, mesmo se der erro; - viewport de desktop; - localStorage semeado só nessa sessão: save para CONTINUE, ouro, XP perto do próximo nível e itens no baú. Roteiro: - título; - NEW RUN com cada um dos 6 heróis (modelos 1 e 2): teclas 1-5, ataque, guarda (2) contra arqueiro, blink, sprint (V), stance (X), poção (Q); - inventário (I) equipando e vendendo; - mapa (M) com fast travel; - ESC → menu → controles nas abas mouse e Xbox → voltar; - NPC ferreiro nas abas forja, encantar e fundir; alquimista comprando; quest do comandante; baú guardando e tirando; - level-up escolhendo carta; - dungeon: placas, alavanca, boss gate, saída; - Tab para trocar de herói no meio da run; - CONTINUE RUN. Asserções: - zero erro de console, pageerror, 404 ou módulo que falhou; - os módulos novos de cada passo aparecem em performance.getEntriesByType('resource'); - canvases de #select-model-cards e #hero-portrait-canvas com pixels pintados; - `(await import('/src/engine/renderer.js')).drawMinimap` é uma função; - digest de estilo computado (dump.js) no título, na seleção, no HUD e nos modais abertos com conteúdo. O log normalizado (sem t e runTimeSec) é comparado com o baseline por diff.
- **Como verificar:** Duas rodadas no v1.0.0 dão log idêntico. Numa cópia, um throw num update de skill e um @import quebrado fazem o smoke falhar. `agent-browser session list` não mostra sessão sobrando e nenhum processo serve.mjs fica de pé.
- **Risco:** médio · **Horas:** 4

#### 5. Goldens consertados com baseline gravado no v1.0.0
- **Arquivos:** scripts/dev/golden/*.mjs; scripts/dev/golden/baselines/*.json; scripts/dev/check.mjs
- **O que fazer:** Aplicar as correções dos revisores e gravar os baselines a partir do v1.0.0: - **skills:** tirar os snap() internos e pré-mapear fxList para [tag, meta.name, options.seed]; acrescentar o cenário do paladino com weaponStance 'sword_shield' (ramo paladin-sunblade). - **monsters:** golden.mjs e golden2.mjs sem 'cursed'. O bug de `ps.fx.stop?.()` interrompe o laço em metade dos cenários de dungeon e arena5. - **renderer:** golden.mjs (836397fc…). - **world:** snapshot.mjs + snapshot-extra.mjs ($ref, objetos compartilhados entre chamadas, pós-puzzle com 150 frames). Mais um hash com assets: na sessão do smoke, loadAllAssets() e SHA-1 de ensureBgBuffer() e de uma fatia de fillBackground depois de update(0.5), no overworld e nas 4 dungeons. - **scene:** scene-golden.mjs com interact em npc, stash, boss_shrine, exit e entrada de dungeon; timeout de evento; getActiveCampfireAt; getWorldMapData; setTormentLevel(…, true); spawnDynamicEvent(ctx, forcedSpot). - **data:** golden2.mjs com a seção 6: fogueira, mira por cursor, triggerAction sem input, golpe em guarda, morte. - **hud:** verify-move, unresolved e contract regenerados do hud.js atual (5543 linhas, md5 01f381ad…), não do snapshot de 5540. - **css:** exact.mjs, que compara a concatenação esperada das partes com o styles.css do v1.0.0. Plugar tudo no check.
- **Como verificar:** Cada golden roda duas vezes com resultado idêntico. Cada um pega uma mutação: knockback 105→106, campfireHealTimer 1.2→1.3, remover separateMonsters, seed de um FX, campfires como const de módulo, espinho copiado em groundOverlays. Baselines commitados.
- **Risco:** médio · **Horas:** 3

#### 6. CSS: cortes contíguos para src/styles/ (sem reordenar)
- **Arquivos:** styles.css; src/styles/{base,hud-frame,hud-vitals,hud-targets,hud-top-right,hud-action-bar,modals,title,hero-select,hero-select-models,upgrade-dock,binds,map}.css
- **O que fazer:** Gerar com split.mjs a partir de `git show v1.0.0:styles.css` (sha256 72f6eff1…; o script aborta se o hash não bater). Cortes contíguos, cada faixa vira um arquivo: - 1-118 base - 119-181 hud-frame: .hud-overlay, temas --hero-accent, .hud-panel - 182-570 hud-vitals - 571-963 hud-targets - 964-1145 hud-top-right - 1146-1555 hud-action-bar - 1556-1611 modals - 1612-1744 title - 1745-2271 hero-select - 2272-2468 hero-select-models - 2469-2656 upgrade-dock - 2657-3013 binds - 3014-3213 map O styles.css fica com 13 @import no topo e as linhas 3214-4017 abaixo, o que é válido e mantém a cascata idêntica. O split.mjs escreve um cabeçalho por parte ('também usado por …') e descarta o banner fora de lugar das linhas 1556-1558. Referências ao JS são feitas por símbolo (slotDom.cdFill.style.setProperty('--cd-pct', …)), nunca por número de linha.
- **Como verificar:** GATE. exact.mjs: partes + resto == original, ignorando comentários. Build lista 13 arquivos em dist/src/styles. Smoke: digest igual, ruleCount 544 (540 regras + 4 keyframes), NEW RUN dourado e BOSS RUSH vinho como hoje.
- **Risco:** baixo · **Horas:** 0.75

#### 7. Dados: modelos visuais e presets orgânicos → src/data/
- **Arquivos:** src/data/visualModels.js; src/data/organicClassPresets.js; src/engine/organicSprites.js; src/game/heroes.js
- **O que fazer:** Passo 1 do plano de dados, corrigido. Mover byte a byte HERO_VISUAL_MODELS, VALID_VISUAL_MODEL_IDS (passa a ser exportado), ORGANIC_MODEL_IDS, ORGANIC_MODEL_META, CLASS_MODEL_DESCRIPTIONS, ORGANIC_HERO_IDS e CLASS_PRESETS. - organicSprites.js passa a importar localmente CLASS_PRESETS, ORGANIC_MODEL_META e ORGANIC_HERO_IDS, porque drawOrganicHeroToGrid ainda está nele até o passo 22. Sem isso dá ReferenceError (testado). Ele reexporta os 4 nomes. - heroes.js importa e reexporta HERO_VISUAL_MODELS. Rodar apply.mjs a partir do snapshot com md5 conferido, nunca de projeto para projeto, e religar as fachadas. No protótipo, o passo N=1 não religava.
- **Como verificar:** GATE: data golden2 com exports, data e sprites idênticos. Smoke: 3 cards de modelo desenhados e retrato pintado. O import() da hud engole erro, por isso a asserção visual é obrigatória.
- **Risco:** baixo · **Horas:** 0.5

#### 8. Dados: cartas de upgrade e árvores de maestria
- **Arquivos:** src/data/upgradePool.js; src/data/masteryBranches.js; src/game/upgrades.js
- **O que fazer:** Mover UPGRADE_POOL + UPGRADE_BY_ID e MASTERY_BRANCHES + MASTERY_BY_ID colando byte a byte, sem reformatar: o golden faz hash do código-fonte dos apply(). upgrades.js importa e faz `export { UPGRADE_POOL, UPGRADE_BY_ID, MASTERY_BRANCHES, MASTERY_BY_ID }`. A lógica e o upgradeSeed/nextSeed continuam em upgrades.js.
- **Como verificar:** GATE: data:upg.* e player:* idênticos. Smoke: subir de nível e escolher carta.
- **Risco:** baixo · **Horas:** 0.5

#### 9. Dados: itens, GEAR_POOL, lojas, quests e encantos
- **Arquivos:** src/data/{items,gearPool,shopOffers,questChain,enchantElements}.js; src/game/inventory/gearNormalize.js; src/game/inventory.js
- **O que fazer:** O GEAR_POOL tem 51 itens, não 52, montados na importação por buildTemplate. buildTemplate, normalizeBonuses e normalizeVisuals vão para o módulo folha gearNormalize.js, que só importa data/items.js. Isso evita o ciclo gearPool↔gearItems e o TDZ em RARITY_META. inventory.js importa TEMPLATE_BY_ID, GEAR_POOL, VANE_COORDS, normalizeBonuses e normalizeVisuals, porque createItemFromTemplate e as quests ainda estão nele, e reexporta os nomes públicos de dados.
- **Como verificar:** GATE: data:inv.* e 'inventory' idênticos. grep: nenhum `buildTemplate` declarado em src/game/inventory.js. Smoke: inventário, ferreiro, alquimista e quest.
- **Risco:** baixo · **Horas:** 1

#### 10. Dados: classes de herói e poses procedurais
- **Arquivos:** src/data/heroClasses.js; src/game/heroes/poses.js; src/game/heroes.js
- **O que fazer:** HEROES vai para src/data/heroClasses.js; o nome evita ter dois heroes.js. computeIdlePose e computeWalkPose vão para src/game/heroes/poses.js, importando STAND e READY de '../../../vendor/pixelfx/src/core/index.js'. heroes.js importa e reexporta HEROES.
- **Como verificar:** GATE: data:heroes.HEROES e player:* idênticos (as poses rodam em todo frame). Smoke.
- **Risco:** baixo · **Horas:** 0.5

#### 11. Mundo: constantes, regiões, paletas e DUNGEON_DEFS
- **Arquivos:** src/world/overworld/{constants,regions,palette}.js; src/world/dungeons/{constants,defs,background}.js; src/world/overworld.js; src/world/dungeons.js
- **O que fazer:** Juntos os passos 1 e 6 do plano de world. - As fachadas usam `import` + `export { } from`, porque export-from não cria binding local e createOverworld/createDungeonScene ainda usam esses nomes. - A fachada do overworld continua importando FALLBACK_COLORS, resolveRegionIdAt, clamp, isAssetsLoaded e SOLID_*. - A fachada da dungeon mantém createFx e portalMod (exitPortal) e importa u32 de background.js. - O import morto getSprite de dungeons sai. - Os módulos importam hex/PAL direto de '../../../vendor/pixelfx/src/core/index.js'. - Nenhum createFx no topo de módulo.
- **Como verificar:** GATE: snapshot, snapshot-extra, exports e hash com assets das 4 dungeons idênticos. sceneManager.js intocado. grep sem import de '../overworld.js' ou '../dungeons.js' dentro das pastas. Smoke entra numa dungeon.
- **Risco:** baixo · **Horas:** 0.75

#### 12. Arena: legado morto (decisão do dono antes do passo)
- **Arquivos:** src/engine/arena.js; scripts/dev/golden/world.mjs
- **O que fazer:** Perguntar antes. Se o dono aprovar, mover BIOMES vira trabalho jogado fora. - **Aprovado:** apagar createArena, renderBiomeBuffer, buildRowTable, BAYER, createBiomePillars, createBiomeProps, WORLD_WIDTH e os imports de camera.js e de FX. Medido: zero importadores; ctx.arena aponta para a cena ativa. arena.js fica com WORLD_BOUNDS + BIOMES, cerca de 195 linhas. - **Não aprovado (alternativa B):** só mover, para src/engine/arena/{biomes,biomeRender,biomeProps}.js. Exceção declarada no verbatim e no keys.
- **Como verificar:** grep sem createArena, renderBiomeBuffer, createBiomeProps, createBiomePillars nem WORLD_WIDTH em src/. Diff esperado do golden: só ar.exports sem createArena e WORLD_WIDTH, e a linha ar.createArena removida do snapshot (sem isso dá TypeError). GATE. Smoke com uma skill que usa getWorldBounds.
- **Risco:** baixo · **Horas:** 0.5

#### 13. Skills: fundação (paletas, mundo/seed, atores, mira)
- **Arquivos:** src/game/skills/{palettes,world,actors,aim}.js; src/game/skills.js
- **O que fazer:** Passo 1 do plano de skills. - seed() e o nextSeed vivem só em world.js; nunca duplicar. - O JSDoc 'Build a Map<uint32, uint32>…' sobe para cima de createPaletteMap. - skills.js importa de volta o que ainda usa e reexporta explicitamente; nunca `export *`. - split.mjs só roda se o sha do skills.js bater com o snapshot do plano; senão, regenerar as faixas por nome.
- **Como verificar:** GATE: golden de skills (FX com seed), golden de monsters (BOSS_PALETTES chama createPaletteMap na importação), keys = 39 nomes (37 + STAND e READY), verbatim e 0 ciclos. Smoke.
- **Risco:** baixo · **Horas:** 0.75

#### 14. Renderer: paleta, tabelas de sprite e primitivas de pixel
- **Arquivos:** src/engine/renderer/{palette,spriteTables,pixel}.js; src/engine/renderer.js
- **O que fazer:** Passos 1 e 2 do plano do renderer. A pasta passa a ser renderer/, pela regra fachada+pasta; a profundidade dos imports não muda. Antes do corte, conferir o md5 1608af96… do renderer.js. Só mover e acrescentar export; renderer.js importa os nomes que ainda usa.
- **Como verificar:** GATE: GOLDEN 836397fc… e EXPORTS blitPosed, createRenderer, drawMinimap; ESLint zerado. Smoke: combate com cores de HP e telegraph.
- **Risco:** baixo · **Horas:** 0.75

#### 15. Monsters: contadores em ids.js (a única edição não-mover desta fase)
- **Arquivos:** src/game/monsters/ids.js; src/game/monsters.js
- **O que fazer:** nextMonsterId, nextDestructibleId, nextPickupId, nextFxSeed e mSeed vão para ids.js, com `takeMonsterId/takePickupId/takeDestructibleId = () => nextX++` (mesma semântica de pós-incremento). Um binding importado não aceita atribuição, por isso as funções. Trocar os 12 `nextXId++`: 10 fábricas, createPickupEntry e spawnWave. Conferir o sha1 8556f854… antes. Exceção declarada no verbatim.
- **Como verificar:** GATE: monsters golden e golden2 idênticos. `grep -rnE 'next(Monster|Pickup|Destructible)Id' src` só encontra ids.js.
- **Risco:** baixo · **Horas:** 0.25

#### 16. Monsters: folhas (steering, poses, statuses, bossPalettes)
- **Arquivos:** src/game/monsters/{steering,poses,statuses,bossPalettes}.js; src/game/monsters.js
- **O que fazer:** Passo 2 do plano de monsters. bossPalettes.js chama createPaletteMap de '../skills.js' (a fachada) na importação, sem ciclo. monsters.js importa de volta.
- **Como verificar:** GATE (golden e golden2). Smoke.
- **Risco:** baixo · **Horas:** 0.5

#### 17. sceneManager: constantes, utilitários, facing de NPC e busca de interagível
- **Arquivos:** src/world/sceneManager/sceneShared.js; src/world/sceneManager/interactions.js; src/world/sceneManager.js
- **O que fazer:** Passo A1 do plano, com as fusões do revisor. - sceneShared.js recebe: MAIN_DUNGEON_IDS, TOTAL_DUNGEONS, DYNAMIC_EVENT_INTERVAL, DYNAMIC_EVENT_DURATION e DYNAMIC_EVENT_SPOTS; fxSeed/nextFxSeed (dono único); pushWorldFx; dist2D; YAW_STEP, snapYaw e shortestAngleDiff; e updateNpcFacing(scene, player, dt), extraído do bloco de facing do update. - interactions.js nasce com findNearbyInteractable(scene, wx, wz). getNearbyInteractable(wx, wz) vira wrapper que passa activeScene.
- **Como verificar:** GATE: scene-golden idêntico, incluindo as seeds de FX. Smoke.
- **Risco:** baixo · **Horas:** 0.75

#### 18. sceneManager: remover o estado morto `transition`
- **Arquivos:** src/world/sceneManager.js
- **O que fazer:** Este passo é obrigatório antes do W (o A2 do plano era opcional). Remover o `let transition`, os 2 resets e o get/set da API. Ninguém lê esse estado, e o W foi definido sem ele. Exceção declarada no verbatim.
- **Como verificar:** `grep -rnE "\.transition\b|'transition'" src index.html` sem nenhum leitor fora do sceneManager. GATE: scene-golden idêntico. Smoke.
- **Risco:** baixo · **Horas:** 0.25

#### 19. HUD fase A: 9 módulos puros de dados e markup
- **Arquivos:** src/ui/hud/{format,portraits,heroCatalog,heroMeta,bindsConfig,selectMarkup,hudMarkup,itemMarkup,npcMarkup}.js; src/ui/hud.js
- **O que fazer:** Os passos A1 a A3 do plano viram um só, como o revisor propôs. Regenerar com dryrun-phaseA.mjs a partir do hud.js atual (5543 linhas, md5 01f381ad…). NUNCA copiar hud-index/dryrun/: ele desfaria 3 mudanças, o biomeHint, o tooltip de materiais e a quest em status 'ready'. As 74 declarações saem byte a byte, com 'export'. createHUD tem que ficar byte-idêntico. ensureExternalUiModules e os 5 import() ficam em hud.js.
- **Como verificar:** GATE. verify-move imprime 'OK: 74 decls moved byte-identical'. Diff do corpo de createHUD vazio. Smoke: seleção com 6 cards, retratos, inventário, mapa, NPC, stash e controles.
- **Risco:** baixo · **Horas:** 0.75

#### 20. HUD: domRefs.js
- **Arquivos:** src/ui/hud/domRefs.js; src/ui/hud.js
- **O que fazer:** O literal dom vira `export function queryHudDom() { return {...}; }`. Tem que ser função, nunca const de topo: um getElementById na importação quebraria o link no Node. Em hud.js: `const dom = queryHudDom();`.
- **Como verificar:** GATE. Diff do literal idêntico. Script confirma que os 179 seletores existem no index.html. createHUD idêntico ao anterior, fora essa linha. Smoke abre e fecha todos os overlays.
- **Risco:** baixo · **Horas:** 0.25

#### 21. main.js: funções puras com wrappers de mesmo nome e aridade + fecho da fase 1
- **Arquivos:** src/app/{modalState,gameLoop,presenter,heroSession,drafts,persistence}.js (criados só com as funções puras); src/main.js; package.json
- **O que fazer:** Passo B1 do plano, corrigido. O que vai para onde: - modalState.js: buildInventoryModalState(player); buildNpcModalState(player, npc, clearedDungeons), com o chamador passando activeNpc explicitamente (era o fallback da linha 592); buildStashModalState(player, accountStash). - gameLoop.js: separateCircle e separatePlayerFromWorld(player, camera, monsterManager, sceneManager). - presenter.js: resolveDayPhase, buildQuestGuideState(player, sceneManager) e buildZoneInfo(aliveEnemies, player, sceneManager, monsterManager). - heroSession.js: STANCE_CONFIG_BY_HERO e resolveHeroStance. - drafts.js: buildDraftHeaderOpts(draftInfo, player). - persistence.js: resolveBootTorment(records, initialSave). No boot ficam wrappers com o nome e a aridade antigos, por exemplo `const buildStashModalState = () => buildStashModalStateOf(player, accountStash)`. Assim nenhum chamador muda; o ESLint não pega aridade errada. Fecho da fase 1: depois do commit, checagem ao vivo completa, bump do package.json para 1.0.1, commit e tag anotada v1.0.1.
- **Como verificar:** GATE. Smoke: modais de NPC e baú e quest guide. A versão no commit da tag é 1.0.1.
- **Risco:** baixo · **Horas:** 1.25

#### 22. organicSprites: renderer orgânico em 5 módulos
- **Arquivos:** src/engine/organicSprites/{grid,props,headgear,heroBuilder,blit}.js; src/engine/organicSprites.js
- **O que fazer:** Passo 2 do plano de dados. - GRID_POOL vai para grid.js, COMPACT_POOL para blit.js e PREVIEW_BG_CACHE fica na fachada. - A fachada importa createFrame, composite e hex (core); ORGANIC_MODEL_META e ORGANIC_HERO_IDS; getWorkGrid; drawOrganicHeroToGrid; blitGridScaled. - O vendor fica a '../../../vendor/…'; copiar a linha de import do original quebra o caminho. - O import morto clearFrame sai.
- **Como verificar:** GATE: sprites:renderOrganicHero (6 heróis × 3 modelos × 8 direções × 5 animModes) e preview iguais bit a bit. Smoke: trocar de modelo na seleção e andar, guardar e castar.
- **Risco:** baixo · **Horas:** 1

#### 23. inventory.js vira fachada: materiais, itens, lojas, quests, forja e baú
- **Arquivos:** src/game/inventory/{materials,gearItems,shops,quests,forge,stash}.js; src/game/inventory.js
- **O que fazer:** Passo 5 do plano de dados. - invSeed, itemUidSeq e nextSeed existem só em gearItems.js. nextSeed é exportado e shops/forge o importam, para a sequência de seeds e uids não mudar. - inventory.js fica só com listas explícitas `export { … } from`, 40 nomes. Nunca `export *`, que vazaria nextSeed e TEMPLATE_BY_ID e esconderia nomes duplicados. - quests.js importa grantPlayerXp de '../upgrades.js'.
- **Como verificar:** GATE: golden 'inventory' (40 loots, ferreiro e alquimista em todas as ofertas, encantar com todos os elementos, fundir, baú, 4 quests) e exports:inv com 40 nomes. `grep -rn 'invSeed\|itemUidSeq' src` só encontra gearItems.js. Smoke.
- **Risco:** médio · **Horas:** 1.5

#### 24. Renderer: folhas de desenho (sprites, FX, overlays, ambiente, minimapa)
- **Arquivos:** src/engine/renderer/{sprites,fxEntry,overlays,environment,minimap}.js; src/engine/renderer.js
- **O que fazer:** Passo 3 do plano do renderer. rotFramePool vai junto com getRotFrame para fxEntry.js, e minimapTerrainCanvas junto com drawMinimap para minimap.js: quem escreve a variável leva a variável. A fachada faz o import interno e `export { drawMinimap } from './renderer/minimap.js'`. A hud lê esse nome por import() e, se ele sumir, cai calada no renderMapCanvas.
- **Como verificar:** GATE: GOLDEN e EXPORTS iguais. Smoke: drawMinimap é função e /src/engine/renderer/minimap.js aparece entre os recursos. Manual: números de dano, chuva numa região, transição ao entrar em dungeon.
- **Risco:** baixo · **Horas:** 1

#### 25. Renderer: marcas no chão, interativos e objetos de mundo
- **Arquivos:** src/engine/renderer/{groundMarks,interactables,worldObjects}.js; src/engine/renderer.js
- **O que fazer:** Passo 4 do plano do renderer. PILLAR_CACHE e DESTR_CACHE vão para worldObjects.js, junto com quem os preenche.
- **Como verificar:** GATE. Manual: telegraph de monstro, cursor de mira, prompt [E] perto de NPC, beacon de evento, poça de veneno, destrutível com barra, stash e santuário do boss rush.
- **Risco:** baixo · **Horas:** 0.75

#### 26. Renderer: equipamento, ator posado e companheiro
- **Arquivos:** src/engine/renderer/gear/{gearCore,npcGear,handWeapon,legacyHeroParts,legacyHeroFrontA,legacyHeroFrontB,backAttachments,frontAttachments}.js; src/engine/renderer/{posedSprite,companion}.js; src/engine/renderer.js
- **O que fazer:** Passo 5 do plano do renderer, corrigido: drawKiteShield vai para gear/legacyHeroParts.js, porque as 6 chamadas estão em ramos de herói. gearCore.js fica só com código vivo. Os ramos dos 6 heróis ficam isolados em legacyHero*.js. Eles são inalcançáveis: blitPosed desvia os heróis para renderOrganicHero antes, e ORGANIC_HERO_IDS nunca muda. O ramo do knight em handWeapon continua vivo, porque npc_commander o usa. A fachada faz `export { blitPosed } from './renderer/posedSprite.js'`.
- **Como verificar:** GATE: o golden exercita npc_blacksmith, npc_alchemist, npc_commander, axe e staff em 4 yaws, com enrage. Smoke com os 6 heróis. Manual: NPCs do hub, monstros com axe e staff, companheiro.
- **Risco:** baixo · **Horas:** 1

#### 27. Skills: núcleo de combate (status, dano, projéteis)
- **Arquivos:** src/game/skills/{status,damage,projectiles}.js; src/game/skills.js
- **O que fazer:** Passo 2 do plano de skills. applyDamageToMonster e triggerChainArc ficam juntos em damage.js, porque se chamam mutuamente. projectiles.js recebe spawnMageProjectile.
- **Como verificar:** GATE com ESLint obrigatório: o golden cobre cerca de 79% de skills.js e não percebeu spawnScorchedPool tirado do import. Smoke: knight acerta com dano e crit, mage dispara bolt e fireball.
- **Risco:** médio · **Horas:** 0.75

#### 28. Skills: defesa, mobilidade e companheiro
- **Arquivos:** src/game/skills/{defense,mobility,companion}.js; src/game/skills.js
- **O que fazer:** Passo 3 do plano de skills. setPlayerSprint vai para mobility.js. O tryStartBlink só é extraído no passo 35.
- **Como verificar:** GATE: cenários ':parry' do golden. Smoke: knight e paladino seguram a guarda contra arqueiro e refletem a flecha; o companheiro segue o herói.
- **Risco:** médio · **Horas:** 0.75

#### 29. Skills: Knight (classes/knight.js e knightMasteries.js)
- **Arquivos:** src/game/skills/classes/{knight,knightMasteries}.js; src/game/skills.js
- **O que fazer:** Os 8 start* vão para os arquivos da classe. Cada ramo de updatePlayerAction vira `export function updateX(player, dt, ctx, act)` com o corpo literal, e no dispatcher fica `if (act.id === '…') return updateX(player, dt, ctx, act);`. Pré-condição: branches.mjs confirma que todos os ramos terminam em return e nenhum atribui act.id. A pasta se chama classes/ para não confundir com src/game/heroes.js. Os outros heróis continuam inline.
- **Como verificar:** GATE: knight:* e as maestrias holy-smite, seismic-tremor, storm-dash e blood-cleave; verbatim dos corpos. Smoke: knight com 1, 3, 4, 5 e uma maestria.
- **Risco:** médio · **Horas:** 0.75

#### 30. Skills: Mage (classes/mage.js e mageMasteries.js)
- **Arquivos:** src/game/skills/classes/{mage,mageMasteries}.js; src/game/skills.js
- **O que fazer:** Mesmo procedimento do passo 29, para arcane-bolt, fireball, frost-nova e lightning-call, e para as maestrias fire-tornado, meteor-call, blizzard-vortex e shatter-lance.
- **Como verificar:** GATE (mage:*). Smoke com o mage.
- **Risco:** médio · **Horas:** 0.75

#### 31. Skills: Ranger (classes/ranger.js e rangerMasteries.js)
- **Arquivos:** src/game/skills/classes/{ranger,rangerMasteries}.js; src/game/skills.js
- **O que fazer:** Mesmo procedimento, para quick-shot, dagger-flurry, arrow-volley e starfall-barrage, e para as maestrias venom-rain, piercing-nova, shadow-reap e frost-fangs.
- **Como verificar:** GATE (ranger:*). Smoke com o ranger.
- **Risco:** médio · **Horas:** 0.75

#### 32. Skills: Paladin (classes/paladinEffects.js e paladin.js)
- **Arquivos:** src/game/skills/classes/{paladinEffects,paladin}.js; src/game/skills.js
- **O que fazer:** spawnConsecrationZone e spawnBlessedHammers vão para paladinEffects.js. Os 6 start* e os 7 ramos de update, de paladin-sunblade até archangel-descent, vão para paladin.js.
- **Como verificar:** GATE (paladin:*, incluindo o novo cenário sword_shield do sunblade, orbiting-hammers, radiant-hammers, cathedral-judgment e archangel-descent). Smoke com o paladino nas duas stances.
- **Risco:** médio · **Horas:** 0.75

#### 33. Skills: Necromancer (classes/necromancer.js)
- **Arquivos:** src/game/skills/classes/necromancer.js; src/game/skills.js
- **O que fazer:** Os 6 start* e os 6 ramos. Os ramos com dois ids, hex-sigil|hex-detonation e soul-harvest|lich-reaper-form, mantêm o teste com ||. O único `this` está num método de objeto (orbit skulls) e vai junto, sem mudança.
- **Como verificar:** GATE (necromancer:*). Smoke com o necromante.
- **Risco:** médio · **Horas:** 0.75

#### 34. Skills: Cleric (classes/cleric.js)
- **Arquivos:** src/game/skills/classes/cleric.js; src/game/skills.js
- **O que fazer:** Os 6 start* e os 6 ramos, de radiant-bolt até cathedral-halo-storm.
- **Como verificar:** GATE (cleric:*). Smoke com o clérigo.
- **Risco:** médio · **Horas:** 0.75

#### 35. Skills: extrair tryStartBlink e enterGuardStance dentro do próprio skills.js
- **Arquivos:** src/game/skills.js
- **O que fazer:** Passo 10a: a única reestruturação de skills, feita sem trocar de arquivo. - O bloco de blink vira `tryStartBlink(player, input, ctx)` com o corpo literal mais `return false;`. O bloco só tem um `return true`. - O bloco de guarda vira `enterGuardStance(player, ctx)`. - No dispatcher: `if (tryStartBlink(player, input, ctx)) return true; return enterGuardStance(player, ctx);`. Exceção declarada no verbatim.
- **Como verificar:** GATE. Smoke: blink e guarda com os 6 heróis.
- **Risco:** médio · **Horas:** 0.5

#### 36. Skills: actions.js e fachada de 14 linhas
- **Arquivos:** src/game/skills/{actions,mobility,defense}.js; src/game/skills.js; mockups/necromancer-cleric-data.js (só texto)
- **O que fazer:** Passo 10b, só mudança de lugar. - startPlayerAction e updatePlayerAction vão para actions.js; tryStartBlink para mobility.js; enterGuardStance para defense.js. - skills.js fica só com `export { } from` explícitos dos 39 nomes. - arcaneOrbMod, import morto, é descartado e isso fica registrado. São 64 namespaces *Mod, não 66. - Regra: nada em skills/** importa '../skills.js'; o núcleo nunca importa classes/. - Atualizar no mockup o caminho citado para o Solar Piercer.
- **Como verificar:** GATE: keys com as mesmas 39 chaves; heroes.js e monsters.js linkam no Node; 0 ciclos. Smoke completo com os 6 heróis.
- **Risco:** médio · **Horas:** 0.75

#### 37. Monsters: fábricas de inimigos
- **Arquivos:** src/game/monsters/factories/{critters,humanoids,bosses}.js; src/game/monsters.js
- **O que fazer:** Passo 3 do plano de monsters. makeDummy, makeSkull, makeSlime e makeGhost vão para critters.js; makeSkeleton, makeCultist, makeArcher e makeSummoner para humanoids.js; makeMimic e makeBoss para bosses.js (a tabela specs fica dentro de makeBoss). Todas usam takeMonsterId e mSeed de ../ids.js.
- **Como verificar:** GATE (golden e golden2). Smoke: no overworld, o dummy e os inimigos do camp aparecem.
- **Risco:** baixo · **Horas:** 0.5

#### 38. Monsters: elites e pickups
- **Arquivos:** src/game/monsters/{elites,pickups}.js; src/game/monsters.js
- **O que fazer:** Passo 4 do plano de monsters, corrigido. A fachada passa a ter `import { applyEliteAffix, applyTormentScaling } from './monsters/elites.js'`, porque o manager ainda as usa, além de `export { ELITE_AFFIXES, applyEliteAffix, applyTormentScaling } from './monsters/elites.js'`.
- **Como verificar:** GATE: golden cobre o overworld em torment 2 com elites e drops. Smoke.
- **Risco:** baixo · **Horas:** 0.5

#### 39. Monsters: ataques, padrões de boss, IA inteira e helpers do diretor
- **Arquivos:** src/game/monsters/ai/{attacks,bossPatterns,monsterAI}.js; src/game/monsters/manager/waveDirector.js (só os helpers); src/game/monsters.js
- **O que fazer:** Passo 5 do plano de monsters (camada A). - dealMonsterDamage e execute* vão para attacks.js; spawnBossProjectile e executeBossPattern para bossPatterns.js; updateMonsterAI inteiro para monsterAI.js. - BIOME_CYCLE, getBiomeForWave e chooseClearSpawn vão para waveDirector.js. chooseClearSpawn é exportado só até o passo 56. waveDirector não importa makeMimic, que não usa. - A fachada faz import + export de getBiomeForWave. - poisonedMod e poisonCloudMod, imports mortos, são descartados explicitamente: 33 namespaces. - monsters.js fica com imports + createMonsterManager, cerca de 1600 linhas.
- **Como verificar:** GATE. Smoke. Manual: lutar em Emerald Crossing; flechas e fireballs acertam sem erro.
- **Risco:** médio · **Horas:** 0.75

#### 40. Overworld: geração do mapa (terreno, água, tile grid)
- **Arquivos:** src/world/overworld/{terrain,waterOverlays,tileGrid}.js; src/world/overworld.js
- **O que fazer:** Passo 2 do plano de world. buildTerrainLayout vai para terrain.js; buildWaterAndBridgeOverlays para waterOverlays.js; pickAutoTileName e buildTileGridAndMinimap para tileGrid.js.
- **Como verificar:** GATE: hashes de terrain, bridgeMask, rampMask, solidGrid, tileGrid, minimapColors, waterDecor, groundOverlays e foamTiles; snapshot-extra. Smoke.
- **Risco:** baixo · **Horas:** 0.75

#### 41. Overworld: bake do fundo e foam da costa
- **Arquivos:** src/world/overworld/background.js; src/world/overworld.js
- **O que fazer:** Passo 3 do plano de world. applyRegionTintToRect, bakeOverworldBuffer e drawShorelineFoamToSlice vão para background.js.
- **Como verificar:** GATE: bg e slices do snapshot, mais o hash com assets carregados, que é o único que cobre o caminho com tiles. Smoke: screenshot do spawn sem erros.
- **Risco:** médio · **Horas:** 0.75

#### 42. Overworld conteúdo 4a: buildOverworldContent inteiro + propSpec
- **Arquivos:** src/world/overworld/content/{index,propSpec}.js; src/world/overworld.js
- **O que fazer:** Mover buildOverworldContent inteiro, sem dividir, para content/index.js e createPropSpec para content/propSpec.js. index.js precisa dos 9 imports de vendor e de createPropSpec até o passo 44.
- **Como verificar:** GATE: props e colliders em ordem, fx.options e seeds; snapshot-extra. Smoke.
- **Risco:** baixo · **Horas:** 0.5

#### 43. Overworld conteúdo 4b: tabelas como factories (baús, NPCs, encontros)
- **Arquivos:** src/world/overworld/content/{chests,npcs,encounters,index}.js
- **O que fazer:** Criar makeOverworldChests(), makeNpcs() (makeNpcIdlePose vira função de módulo e continua no objeto devolvido), makeCampSpawns() e makeOverworldDestructibles(). Cada uma cria objetos NOVOS a cada chamada, porque createOverworld roda 3 vezes (boot, restore, reset) e baús, NPCs e destrutíveis mudam em runtime.
- **Como verificar:** GATE: snapshot-extra, que pega tabela compartilhada entre chamadas. O baseline permitido é .regions, .regions.[] e .dungeonEntrances.[].palette. Smoke: abrir baú, falar com Garin.
- **Risco:** médio · **Horas:** 0.5

#### 44. Overworld conteúdo 4c: blocos que fazem push (decor, fogueiras, marcos)
- **Arquivos:** src/world/overworld/content/{decor,campfires,landmarks,index}.js
- **O que fazer:** buildRegionDecor(props, colliders) leva junto os helpers add*. buildCampfires(props, colliders) é factory. landmarks.js recebe: - addStashAndShrine(props, colliders), que devolve {stashChest, bossShrine}, os mesmos objetos que sceneManager lê; - makePoisonPools(); - addRegionFxProps; - makeDungeonEntrances(); - addDungeonPortalProps(props, entrances), que reusa ent.fx sem criar outro. O orquestrador chama na ordem exata dos pushes: decor, fogueiras, stash+shrine, poças, fxProps, entradas, baús, NPCs, camps, destrutíveis, props de portal e o sort.
- **Como verificar:** GATE: snapshot-extra, que pegou o mutante campfires-como-const. Smoke. Manual: esbarrar no castelo, acender uma fogueira, quebrar um caixote.
- **Risco:** médio · **Horas:** 0.75

#### 45. Mundo: resolveCirclePush/resolveRectPush compartilhados
- **Arquivos:** src/world/shared/gridCollision.js; src/world/overworld.js; src/world/dungeons.js
- **O que fazer:** Passo 5 do plano de world. As duas cópias são idênticas (diff normalizado medido). O texto vai para shared/gridCollision.js, os dois arquivos passam a importar dele e as cópias saem. Nada mais é unificado agora: o isWallBlocked é diferente entre as cenas.
- **Como verificar:** GATE: collisionProbe do overworld e das 4 dungeons. Smoke.
- **Risco:** baixo · **Horas:** 0.5

#### 46. Dungeons: parse e loop de tiles, portas, FX de ambiente
- **Arquivos:** src/world/dungeons/{layout,doors,ambientFx}.js; src/world/dungeons.js
- **O que fazer:** Passo 7 do plano de world. - parseDungeonGrid(def, cols, rows). - populateDungeonTiles(st) devolve {spawnPoint, bossSpawn}. isWallAt e os 5 contadores viram locais. layout.js importa rand, createFx, torchMod e PAL, porque a tocha está dentro do loop até o passo 47. - buildDungeonDoors(st) e addBossRoomFx(st, bossSpawn). - A fachada monta o objeto st descrito no plano.
- **Como verificar:** GATE: snapshot das 4 dungeons (props, colliders, pillarColliders, spikes, buttons, chests, levers, doors, destructibles, vanguardSpawns, spawns, exitPortal) e snapshot-extra (m2: o espinho em groundOverlays tem que ser o mesmo objeto; m3: o doorCollider também). Smoke: entrar na crypt; tochas, banners e pilares bloqueando.
- **Risco:** médio · **Horas:** 1

#### 47. Dungeons: builders por caractere do layout (tileEntities.js)
- **Arquivos:** src/world/dungeons/{tileEntities,layout}.js
- **O que fazer:** Os builders recebem (def, c, r, wx, wz, n) e SÓ devolvem objetos. Ficam no loop, na ordem atual: - todo push; - todo ++: chestCounter é compartilhado entre C e M, destCounter entre B e K, monsterCounter é lido antes do ++, wallDecorSlot++ roda antes do branch; - o mesmo objeto do espinho em spikes e groundOverlays, e o mesmo pCol em colliders e pillarColliders; - minimapColors[i]; - o spawnPoint e a mutação do exitPortal. layout.js cai para cerca de 150 linhas.
- **Como verificar:** GATE: snapshot e snapshot-extra das 4 dungeons. Smoke.
- **Risco:** médio · **Horas:** 0.75

#### 48. Dungeons: runtime (update e ações de puzzle)
- **Arquivos:** src/world/dungeons/runtime.js; src/world/dungeons.js
- **O que fazer:** computeSpikeFrame vai para runtime.js. createDungeonUpdate(st, getScene) é dono do clock. createDungeonActions(st, getScene) devolve openGate, solvePuzzle, checkPuzzleButtons, activateExitPortal e getActiveSpikeAt. spikesDisabled, gateUnlocked, puzzleSolved e solvePuzzle são lidos via getScene() a cada chamada, nunca guardados em st. getScene só roda em runtime (TDZ do const scene). O literal da cena mantém as mesmas chaves na mesma posição, apontando para as ações. Nada de Object.assign, e os getters portal e bgBuffer ficam intactos.
- **Como verificar:** GATE: afterUpdate e afterPuzzle do snapshot, e o pós-puzzle do snapshot-extra (m4: update que ignora spikesDisabled). Smoke: placas r/b resolvem o puzzle, a alavanca abre o boss gate, o portal de saída abre.
- **Risco:** médio · **Horas:** 1

#### 49. CSS 6a: env pills e variante Mastery para os arquivos donos
- **Arquivos:** src/styles/{hud-env-pills,upgrade-dock}.css; styles.css
- **O que fazer:** Primeiro passo que reordena a cascata. hud-env-pills.css (3621-3684 do original) entra logo depois de hud-targets.css. A variante Mastery (3762-3799) é anexada ao fim de upgrade-dock.css. Gerado por script a partir do styles.css congelado.
- **Como verificar:** GATE. reorder-check e cooc/flips: 0 conflitos reais. exact.mjs na ordem planejada. Digest igual com o HUD e o dock Mastery abertos, se alcançável.
- **Risco:** médio · **Horas:** 0.25

#### 50. CSS 6b: modal-chrome.css e boss-rush-torment.css
- **Arquivos:** src/styles/{modal-chrome,boss-rush-torment,hero-select,hero-select-models,binds}.css; styles.css
- **O que fazer:** Conforme plan-chrome2.json. - modal-chrome.css vai logo depois de title.css e reúne .select-header/.select-eyebrow/.select-title, .enter-arena-btn e .mouse-footer/.mouse-hint/.mouse-done-btn, primitivas usadas por todos os modais. Ele tem que vir depois de .title-continue-btn/.title-play-btn e antes de .menu-header, .menu-close-btn e .title-boss-rush-btn. - boss-rush-torment.css vai depois de map.css, obrigatoriamente depois de modal-chrome e de hud-top-right.
- **Como verificar:** GATE. reorder-check e cooc: 0 conflitos reais. exact.mjs. Smoke: digest igual; no título, CONTINUE e NEW RUN com as cores de hoje.
- **Risco:** médio · **Horas:** 0.5

#### 51. CSS 6c: fachada pura de 21 @import + fecho da fase 2
- **Arquivos:** src/styles/{inventory,stash,pause-menu,npc,focus}.css; styles.css; package.json
- **O que fazer:** inventory.css (3214-3274 e 3358-3509), stash.css (3936-4001), pause-menu.css (3294-3357), npc.css (3275-3293, 3510-3620 e 3800-3935) e focus.css (último). O styles.css passa a ter só os 21 @import e o comentário 'a ordem dos @import é a ordem da cascata; rodar reorder-check antes de mudar'. Fecho da fase 2: checagem ao vivo, bump para 1.0.2 e tag anotada v1.0.2.
- **Como verificar:** GATE. reorder-check só com o falso positivo conhecido (.menu-legend-grid strong vs .inv-stat-chip span); cooc com 0 conflitos reais. Build com 21 arquivos em dist/src/styles. Digest igual com inventário com itens, NPC na aba blacksmith, stash com cards e ESC aberto. Tab mostra o outline de foco.
- **Risco:** médio · **Horas:** 0.75

#### 52. createPlayer fase A: métodos sem closure viram funções
- **Arquivos:** src/game/heroes/{playerStance,playerLoadout,playerSave,playerHud}.js; src/game/heroes.js
- **O que fazer:** Os métodos que só leem `player` viram funções (player, ...args): usePotion recebe também `meta`, e getHudSnapshot recebe `id, meta`. Cada método é trocado NO MESMO LUGAR do literal por um wrapper de 1 linha com `return` que repassa os argumentos na ordem. Os defaults ficam só na função interna, e a ordem das chaves do objeto não muda. Ficam no objeto: get/set potions, _computeGearStats, recomputeStats e os wrappers de 3 linhas. Funções movidas importam do vendor a '../../../vendor/…'.
- **Como verificar:** GATE: player:* (stance, poção, equip/unequip/salvage, exportRunData→restoreRunData num player novo, getHudSnapshot) e os valores de retorno usados pelo main. Smoke: X, Q e menu → CONTINUE RUN restaura nível, ouro e equipamento.
- **Risco:** médio · **Horas:** 1.5

#### 53. createPlayer fase B: `const st` e playerUpdate.js
- **Arquivos:** src/game/heroes/playerUpdate.js; src/game/heroes.js
- **O que fazer:** Os 6 `let` (animClock, walkClock, stepTimer, campfireHealTimer, lastInput, hurtElapsed) viram `const st = {…}` por instância. São 20 tokens em 18 linhas: as linhas 1266 e 1422 têm 2 cada. Renomear por token, com lookbehind `(?<![.\w])`. triggerPlayerAction(player, st, …), updatePlayer(player, id, st, dt, input, ctx), damagePlayer(player, st, …) e revivePlayer vão para playerUpdate.js. `player.action.id` é propriedade e não muda.
- **Como verificar:** GATE com ESLint obrigatório: é scope-aware e pega o `st` esquecido na assinatura, mutação que o golden antigo deixou passar. golden2 seção 6: fogueira, mira por cursor, triggerAction sem input, guarda, morte. Smoke: tomar dano (piscar), curar na fogueira, sprint.
- **Risco:** médio · **Horas:** 1.5

#### 54. Monsters manager: pickups e destrutíveis
- **Arquivos:** src/game/monsters/{pickups}.js; src/game/monsters/manager/destructibles.js; src/game/monsters.js
- **O que fazer:** Sub-passos 6a e 6d do plano, camada B. - pickupMethods(manager) e updatePickups(manager, dt, player, ctx, zScale). - destructibleMethods(manager) e updateDestructibles(manager, dt). - Os métodos são copiados literalmente dentro de `return { … }`, e entra `Object.assign(manager, …)` antes do return. Ele só ADICIONA métodos; os campos ficam no literal. - splitB.cjs aborta se sha1(monsters.js) for diferente do esperado. O sha esperado agora é o do commit anterior, não o 8556f854 original: regenerar as faixas se precisar.
- **Como verificar:** GATE (golden e golden2; ESLint pega o applyDamageToMonster esquecido do barril em cadeia, caminho que o golden não executa). `grep -rnE 'manager\.(monsters|projectiles|destructibles|pickups|worldFx|floatingTexts|timedEvents)\s*=[^=]' src/game/monsters.js src/game/monsters/` = 0. Smoke.
- **Risco:** médio · **Horas:** 0.75

#### 55. Monsters manager: spawns por cena e hazards do mundo
- **Arquivos:** src/game/monsters/manager/sceneSpawns.js; src/game/monsters.js
- **O que fazer:** sceneSpawnMethods(manager): spawnFromCampSpec, spawnDynamicEventEncounters, spawnMimicAmbush e syncWithScene. O fn dos timedEvents continua capturando o mesmo escopo. updateWorldHazards(manager, dt, player, ctx, scene, zScale) cuida do respawn de camp, espinhos e poças.
- **Como verificar:** GATE. Grep da identidade dos arrays = 0. Smoke com overworld e dungeon.
- **Risco:** médio · **Horas:** 0.5

#### 56. Monsters manager: diretor de waves
- **Arquivos:** src/game/monsters/manager/waveDirector.js; src/game/monsters.js
- **O que fazer:** waveMethods(manager): startBossRushWave, spawnWave e resetArena. updateWaveDirector(manager, dt, player, ctx, scene, zScale) tem os `return` de portal e boss rush e por isso é SEMPRE a última chamada do update. chooseClearSpawn deixa de ser usado pela fachada.
- **Como verificar:** GATE: golden2 cobre vanguard → gate → boss. Smoke: dungeon completa.
- **Risco:** alto · **Horas:** 0.5

#### 57. Monsters manager: projéteis, tick por monstro e morte
- **Arquivos:** src/game/monsters/manager/{projectiles,monsterTick,monsterDeath}.js; src/game/monsters.js
- **O que fazer:** updateProjectiles leva junto bounds, isWallBlocked e pillars. handleMonsterDeath(manager, m, player, ctx, scene, zScale) recebe só o corpo do ramo de morte. O `splice(i, 1)` e o `continue` FICAM no laço; o continue interno pertence ao for de `other`. updateMonsters e separateMonsters vão para monsterTick.js.
- **Como verificar:** GATE: o golden detecta fase removida (testado por mutação). Smoke: combate prolongado, mortes, loot, curse do necromante.
- **Risco:** alto · **Horas:** 0.75

#### 58. Monsters: createMonsterManager.js e fachada de 5 linhas
- **Arquivos:** src/game/monsters/manager/createMonsterManager.js; src/game/monsters.js
- **O que fazer:** Os campos, getTorment, markTarget, getBossEnemy, getBossSnapshot, getTargetEnemy e o update orquestrador vão para createMonsterManager.js. A ordem do update é: hazards, timedEvents, destrutíveis, pickups, fx/textos, projéteis, monstros, separação e o diretor por último. monsters.js vira a fachada (só `export … from`; os imports temporários saem).
- **Como verificar:** GATE: keys da fachada com os 5 nomes. `grep -rn "from '.*monsters/" src | grep -v src/game/monsters` = 0. Caixa dos caminhos conferida. Smoke completo.
- **Risco:** médio · **Horas:** 0.5

#### 59. Monsters: ramos da IA por família (behaviours.js)
- **Arquivos:** src/game/monsters/ai/{behaviours,monsterAI}.js
- **O que fazer:** Camada C. aiSkull, aiGhost, aiSlime, aiSkeletonOrMimic, aiArcher, aiSummoner, aiCultist e aiBoss recebem (m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz). O dispatcher faz `aiX(...); return;`. Os `return` no meio dos ramos (archer, summoner, cultist) são equivalentes e ficam registrados no commit. O bloco attackState fica em monsterAI.js porque pode cair para baixo. Os imports que sobram, findChaseTarget e stepChaseWithSlide, saem. splitC.cjs aborta se o sha for diferente.
- **Como verificar:** GATE. Smoke. Manual: lutar contra skull, ghost, slime, archer, summoner e cultist sem erro.
- **Risco:** médio · **Horas:** 0.75

#### 60. Renderer: render() em 4 passes
- **Arquivos:** src/engine/renderer/passes/{groundPass,drawList,drawItems,postPass}.js; src/engine/renderer.js
- **O que fazer:** Os corpos são literais, com `const { … } = fc; const { … } = L;` no topo de cada pass. - `fc = { frame, bgSlice, curFrameW, curFrameH, clock, camera, shakeX, shakeY, inFrustum, drawList, renderedRefs }`. - L vem de collectSceneLists(state, scene, arena), uma função de módulo no renderer.js. - renderGroundArray(fc, …): as 6 chamadas ganham `fc, `. - `transFrame = drawTransitionPass(fc, state, transFrame)`. - Os dois clear de renderedRefs continuam nos seus passes. Se gen/genpasses forem usados, apagar os imports sem uso STAND e clamp da fachada.
- **Como verificar:** GATE: GOLDEN e EXPORTS iguais; renderer.js com cerca de 139 linhas. Smoke. Manual: Y-sort atrás de pilar, sombras, transição de dungeon, redimensionar a janela, minimapa.
- **Risco:** alto · **Horas:** 1.5

#### 61. HUD: mapCanvas.js e computeCollectionSig
- **Arquivos:** src/ui/hud/mapCanvas.js; src/ui/hud/itemMarkup.js; src/ui/hud.js
- **O que fazer:** createMapCanvasRenderer() leva o `let terrainOffscreen` e o renderMapCanvas com corpo intacto. Em hud.js, `const renderMapCanvas = createMapCanvasRenderer()` fica no lugar do let. computeCollectionSig, que é pura, vai para itemMarkup.js. Antes, regerar o snapshot de inventário da hud e conferir o md5.
- **Como verificar:** GATE com unresolved e contract. Smoke: mapa-múndi com terreno, marcadores e fogueiras; minimapa; inventário e stash continuam pulando render quando nada muda.
- **Risco:** médio · **Horas:** 0.5

#### 62. HUD C0: estado compartilhado em `shared`
- **Arquivos:** src/ui/hud.js
- **O que fazer:** `let latestMaterials` e `let lastInvState` viram `const shared = { lastInvState: null, latestMaterials: {...} }`. Todos os usos passam a ser shared.x, inclusive o uso da linha 3737 que o plano não listava. Exceção declarada no verbatim.
- **Como verificar:** GATE. `grep -nE '\b(lastInvState|latestMaterials)\b' src/ui/hud.js` só mostra a forma shared.x. Smoke: inventário, ferreiro na aba encantar, stash listando a mochila.
- **Risco:** médio · **Horas:** 0.25

#### 63. HUD: painéis de upgrade e de menu
- **Arquivos:** src/ui/hud/screens/{upgradePanel,menuPanel}.js; src/ui/hud.js
- **O que fazer:** createUpgradePanel(ctx) e createMenuPanel(ctx), mais syncMuteButton(dom, cache, snapshot) chamado no mesmo ponto do updateState. Regras de ctx, que valem para todos os painéis: - só entram delegators içados (`function closeX(n) { return xPanel.closeX(n); }`), nunca `xPanel.metodo` como valor, por causa do TDZ; - close* e hide* entram como chaves planas, para o contract.mjs cobrir; - listeners só por ctx.listen; - nenhum painel chama ctx durante a própria construção. Os painéis ficam em screens/ e importam '../format.js' etc. O contract.mjs entra no GATE a partir daqui.
- **Como verificar:** GATE com contract.mjs. Smoke: subir de nível, cards por clique (o HUD só escolhe por clique), banner 'ACQUIRED'; menu com mute, fullscreen, respawn e trocar herói.
- **Risco:** médio · **Horas:** 1

#### 64. HUD: painéis de stash e inventário
- **Arquivos:** src/ui/hud/screens/{stashPanel,inventoryPanel}.js; src/ui/hud.js
- **O que fazer:** createStashPanel e createInventoryPanel. O inventário RETORNA { renderInventoryContents, openInventory, closeInventory }: hud.js chama renderInventoryContents no loader e no updateState, onde o booleano devolvido vira invChanged.
- **Como verificar:** GATE com contract. Smoke: I abre; equipar e vender; I e Esc fecham; ouro atualiza com o modal aberto; baú guarda, retira, fecha com Esc e com clique fora.
- **Risco:** médio · **Horas:** 1

#### 65. HUD: painel do NPC
- **Arquivos:** src/ui/hud/screens/npcPanel.js; src/ui/hud.js
- **O que fazer:** As 10 variáveis de estado do NPC vão para dentro da fábrica, que retorna { renderNpcModalContents, openNpcModal, closeNpcModal, refreshNpcFromSnapshot, rerenderNpcIfOpen }. O bloco do updateState vira refreshNpcFromSnapshot(snapshot, rawCores, invChanged), e o bloco do loader vira rerenderNpcIfOpen().
- **Como verificar:** GATE. unresolved não cita nenhuma das 10 variáveis; contract OK. Smoke: forja, encantar com alvo e elemento, fundir 3, alquimista, quest do comandante, re-render quando o ouro muda.
- **Risco:** médio · **Horas:** 1

#### 66. HUD: mapa-múndi e tela de título
- **Arquivos:** src/ui/hud/screens/{worldMapPanel,titleScreen}.js; src/ui/hud.js
- **O que fazer:** createWorldMapPanel retorna { openWorldMap, closeWorldMap, syncTormentAndBossRushUi }; título e updateState usam o delegator içado. createTitleScreen recebe syncTormentAndBossRushUi (delegator) e setCachedHeroesMeta, que por enquanto grava no núcleo, onde showSelect lê.
- **Como verificar:** GATE com contract. Smoke: M abre e fecha; fast travel; o tier de torment fica sincronizado entre título e mapa; boss rush só com 3 dungeons; recordes, resumo do CONTINUE, Enter e New Run.
- **Risco:** médio · **Horas:** 1.5

#### 67. HUD: painel de controles (mouse/Xbox)
- **Arquivos:** src/ui/hud/screens/controlsPanel.js; src/ui/hud.js
- **O que fazer:** O retorno inclui: - applyMouseBadgesToActionBar e renderMouseBindRows, que o applyHeroTheme chama; - setMouseBinds, openMouseConfig, closeMouseConfig, setGamepadBinds, setGamepadStatus, isGamepadCapturing e applyCapturedGamepadButton; - handleControlsEscape, onStorageModReady e syncGamepadFromSnapshot. handleControlsEscape contém SÓ o if/else interno. O is-open, o preventDefault, o stopImmediatePropagation e o return ficam no roteador único de keydown da hud.js. O loader mantém `if (storageNewlyReady) controls.onStorageModReady()`. A chamada final applyMouseBadgesToActionBar() continua no fim de createHUD.
- **Como verificar:** GATE com contract. Smoke: Menu → Controles; trocar um bind de mouse atualiza o badge; Reset; aba Xbox: iniciar captura, o primeiro Esc cancela só a captura, o segundo Esc fecha o modal.
- **Risco:** alto · **Horas:** 1.5

#### 68. HUD: updateState em seções por região da tela
- **Arquivos:** src/ui/hud/update/{heroPanel,topCenter,bottomBar}.js; src/ui/hud.js
- **O que fazer:** Funções exportadas com NOMES NOVOS quando a assinatura muda: renderStanceButton(dom, cache, heroId, stance) e resolveActionSlotsFor(activeSlotsMeta, skills, isDefending). Em hud.js ficam wrappers com a assinatura original. Se o wrapper tivesse o mesmo nome do import, entraria em recursão infinita a cada frame. As seções são chamadas na ordem original e cada uma devolve só um escalar: resourceLabel, isDefending, o próximo guia ou o timer do combo. Nenhum objeto é alocado por frame. bottomBar não importa shortResourceTag.
- **Como verificar:** GATE com contract e unresolved. Smoke de 2 a 3 minutos comparado ao baseline: barras de HP, recurso e XP, ouro, quest tracker e bússola, banner de zona, boss e target com status, combo, cooldowns, poções, sprint, stance, pills.
- **Risco:** alto · **Horas:** 2

#### 69. HUD: seleção de herói (heroSelect.js)
- **Arquivos:** src/ui/hud/screens/heroSelect.js; src/ui/hud.js
- **O que fazer:** createHeroSelect também exporta resolveVisualStyleForHero, setSelectedHeroId, stopSelectPreviewLoop e onModulesReady. setCachedHeroesMeta passa a delegar ao heroSelect: showSelect lê cachedHeroesMeta, e o Trocar Herói chama showSelect() sem argumentos. destroy() chama stopSelectPreviewLoop(). hud.js fica com cerca de 600 a 650 linhas.
- **Como verificar:** GATE com contract. Smoke: seleção por clique e por teclado; o preview anima só com o overlay aberto; trocar herói no meio da run mantém o estilo por herói; CONTINUE carrega o estilo salvo.
- **Risco:** alto · **Horas:** 1.5

#### 70. sceneManager A3: objeto de estado W no próprio arquivo
- **Arquivos:** src/world/sceneManager.js
- **O que fazer:** Rodar to-state-object.mjs com os 17 nomes, sem transition: overworld, dungeons, activeScene, activeId, clearedDungeons, unlockedCampfires, openedChests, pendingDungeonStates, lastCampfire, activeEvent, eventCooldown, eventSeq, eventSpotIdx, tormentLevel, unlockedTorment, bossRushCleared, lastKnownPlayerPos. O codemod é sensível a escopo e expande shorthand. Nada muda de lugar. Exceção declarada no verbatim.
- **Como verificar:** GATE: ESLint no-undef 0, grep de '.W.' fora de spread vazio, scene-golden idêntico. Smoke.
- **Risco:** médio · **Horas:** 0.5

#### 71. sceneManager A4: worldState (+progressão) e ações de baú
- **Arquivos:** src/world/sceneManager/{worldState,chestActions}.js; src/world/sceneManager.js
- **O que fazer:** worldState.js recebe createWorldState(), com os inicializadores na mesma ordem e o fallback de firstCf, mais setUnlockedTorment, updateTormentUnlock, setTormentLevel e markDungeonCleared. chestActions.js recebe syncSceneChests, triggerMimicChest e openTreasureChest. Todos recebem W como 1º parâmetro. A fachada liga os métodos com `(...a) => fn(W, ...a)`; aridade fixa perderia o force e o forcedSpot.
- **Como verificar:** GATE: scene-golden com setTormentLevel(…, true). Smoke: baú, torment, Boss Rush.
- **Risco:** médio · **Horas:** 1

#### 72. sceneManager A5: viagem e interações
- **Arquivos:** src/world/sceneManager/{travel,interactions}.js; src/world/sceneManager.js
- **O que fazer:** travel.js recebe applyPendingDungeonState, getOrCreateDungeon, findEntranceForDungeon, enterBossRush, enterDungeon, exitDungeon e fastTravel. interactions.js ganha unlockCampfire, getActiveCampfireAt, interact e updateCampfireProximity(W, player, ctx), extraído do update.
- **Como verificar:** GATE: scene-golden com interact em npc, stash, boss_shrine, exit e entrada, e getActiveCampfireAt. Smoke: entrar em dungeon com E, NPC, baú, fast travel.
- **Risco:** médio · **Horas:** 1

#### 73. sceneManager A6: eventos dinâmicos e dados de mapa
- **Arquivos:** src/world/sceneManager/{dynamicEvents,mapData}.js; src/world/sceneManager.js
- **O que fazer:** dynamicEvents.js recebe spawnDynamicEvent, completeDynamicEvent e updateDynamicEvent(W, dt, player, ctx). mapData.js recebe getRegionAt, getMinimapData e getWorldMapData.
- **Como verificar:** GATE: o evento nasce aos 36 s, engaja, completa e tem timeout; forcedSpot; minimapa em cada snapshot. Smoke com M.
- **Risco:** médio · **Horas:** 0.75

#### 74. sceneManager A7: persistência e fachada de ~170 linhas
- **Arquivos:** src/world/sceneManager/worldPersistence.js; src/world/sceneManager.js
- **O que fazer:** worldPersistence.js recebe exportWorldState, restoreWorldState e resetWorld. A fachada fica com W = createWorldState(), update() orquestrando (ensureBgBuffer, scene.update, updateNpcFacing, lastKnownPlayerPos, checkPuzzleButtons, updateCampfireProximity, updateDynamicEvent) e a mesma API pública.
- **Como verificar:** GATE: restore no overworld e em dungeon. Smoke: CONTINUE chama restoreWorldState. Nenhum arquivo novo passa de 300 linhas.
- **Risco:** médio · **Horas:** 0.75

#### 75. main.js B2: objeto de estado S
- **Arquivos:** src/main.js
- **O que fazer:** Rodar to-state-object.mjs a partir do main.js atual. NÃO usar reference/main.S-codemod.js, que é de uma versão das 09:02. São 30 `let` no boot, e S fica com 32 nomes (30 − resizeObserver + pendingDrafts, overlayFx e pendingCombatActions). Para não criar dois `const S`, as linhas 81-92 voltam a ser `const` locais (mouseBinds, gamepadBinds, heroVisualStyles, player como valor inicial) passados como argumentos. O literal S é montado na posição da linha 94, com loadRecords() e depois loadAccountStash(), nessa ordem. O runState continua no boot, não vira módulo. Exceção declarada no verbatim.
- **Como verificar:** GATE: ESLint no-undef 0 e grep de '.S.' fora de spread vazio. Smoke e smoke-deep iguais ao baseline por diff.
- **Risco:** alto · **Horas:** 1

#### 76. main.js B3: objeto app e platform.js
- **Arquivos:** src/app/platform.js; src/main.js; scripts/dev/appKeys.mjs
- **O que fazer:** Criar `const app = { S, stageEl, sceneManager, camera, renderer, audio, gamepad, input, monsterManager, hud: null, combatCtx: null }`. A partir DESTE passo, `app.combatCtx = combatCtx` logo depois do literal e `app.hud = hud` logo depois de createHUD. Sem isso, onFullscreenChange e onGamepadChange dariam TypeError, e pickUpgrade passaria null. platform.js recebe syncViewportSize, toggleFullscreen, os listeners e dispose(). Os registros ficam na mesma posição do boot. Novo gate appKeys.mjs: todo `app.x` usado precisa ser chave devolvida por alguma fábrica ou estar no literal; chave duplicada entre fábricas falha, porque o Object.assign sobrescreve sem avisar. Também uma checagem AST: nenhuma fábrica desestrutura campo de S, app.hud ou app.combatCtx no topo.
- **Como verificar:** GATE com appKeys. Smoke. Manual: F (fullscreen) e conectar um gamepad.
- **Risco:** médio · **Horas:** 0.75

#### 77. main.js B4: persistência e apresentação
- **Arquivos:** src/app/{persistence,presenter}.js; src/main.js
- **O que fazer:** persistence.js recebe buildCampaignSnapshot, saveCurrentCampaign e persistRunStats. presenter.js recebe updateHud e renderCurrentFrame. As fábricas leem S.x e app.hud na hora da chamada.
- **Como verificar:** GATE com appKeys. Smoke: autosave, continue, zona e quest guide no HUD.
- **Risco:** médio · **Horas:** 0.75

#### 78. main.js B5: máquina de modos
- **Arquivos:** src/app/modes.js; src/main.js
- **O que fazer:** modes.js recebe resolveDesiredMusicTheme (exportada, o gameLoop usa), syncAudioState, toggleMenu, openHeroSelect, closeHeroSelect, toggleWorldMap, toggleInventory, openNpcDialog, closeNpcDialog, openStashDialog, closeStashDialog, setMouseConfigOpen e onEscapeCapture. onEscapeCapture é uma referência estável. O addEventListener em capture fica no boot, na mesma posição, e o `removeEventListener('keydown', onEscapeCapture, { capture: true })` do beforeunload também fica no boot.
- **Como verificar:** GATE com appKeys. Smoke e smoke-deep: Esc abre e fecha o menu, menu → config de mouse → voltar, mapa, inventário, NPC, baú, Tab.
- **Risco:** alto · **Horas:** 1

#### 79. main.js B6: drafts e transições de cena
- **Arquivos:** src/app/{drafts,sceneTransitions}.js; src/main.js
- **O que fazer:** drafts.js recebe openUpgradeDraft e pickUpgrade (o corpo de hud.onPickUpgrade). sceneTransitions.js recebe startSceneTransition, respawnCurrentZone, beginFastTravel e stepTransition (o ramo do tick).
- **Como verificar:** GATE com appKeys. Smoke: draft de level-up com save semeado, dungeon, Boss Rush, fast travel pelo mapa, R reseta zona.
- **Risco:** médio · **Horas:** 1

#### 80. main.js B7: combatCtx.js
- **Arquivos:** src/app/combatCtx.js; src/main.js; scripts/dev/ctxShape.mjs
- **O que fazer:** createCombatCtx(app) devolve um literal simples, com propriedades próprias e enumeráveis: monsters.js faz `{ ...ctx, player }`. Os getters scene e arena continuam getters, e player continua propriedade de dado. A chamada a si mesmo usa a const local, não `this`. Novo ctxShape.mjs: extrai via acorn, do literal no v1.0.0, o par chave/tipo (get, valor ou método) e compara com Object.getOwnPropertyDescriptors(createCombatCtx(stubs)). Isso roda no Node, porque createCombatCtx não toca no DOM.
- **Como verificar:** GATE com ctxShape: mesmas chaves, mesmos tipos, mesma ordem. Smoke completo.
- **Risco:** alto · **Horas:** 0.75

#### 81. main.js B8: ações de input
- **Arquivos:** src/app/inputActions.js; src/main.js
- **O que fazer:** inputActions.js recebe toggleSprint, toggleWeaponStance, triggerQuickPotion, processSystemAndQueueActions, flushCombatActions e pollFrameInput (a captura do gamepad do tick). As dependências vêm de app.*, que o appKeys confere.
- **Como verificar:** GATE com appKeys. Smoke: Q, V, X, E, R, Tab, M, I. Manual: captura de botão do gamepad.
- **Risco:** médio · **Horas:** 0.75

#### 82. main.js B9: sessão do herói
- **Arquivos:** src/app/heroSession.js; src/main.js
- **O que fazer:** heroSession.js recebe enterWithHero, continueSavedRun, selectVisualStyle e startBossRushFromMenu. As DUAS atribuições `app.combatCtx.player = S.player` continuam, porque combatCtx.player é propriedade de dado. As dependências são syncViewportSize, openHeroSelect, saveCurrentCampaign, syncAudioState, updateHud e persistRunStats.
- **Como verificar:** GATE com appKeys; `grep -c 'combatCtx.player =' src/app/heroSession.js` = 2. Smoke: novo run, CONTINUE, Boss Rush pelo título, Tab para trocar herói no meio da run (itens de outra classe voltam à mochila), trocar visual.
- **Risco:** alto · **Horas:** 1

#### 83. main.js B10: ações de loja e callbacks da HUD
- **Arquivos:** src/app/{shopActions,hudCallbacks}.js; src/main.js
- **O que fazer:** shopActions.js recebe os callbacks de equipar, vender, ferreiro, alquimista, quest e baú. hudCallbacks.js recebe o resto do objeto, na MESMA ordem de chaves, com spread de createShopCallbacks(app). O boot fica `app.hud = createHUD(createHudCallbacks(app))`.
- **Como verificar:** GATE com appKeys. Smoke: alquimista sem ouro mostra 'NOT ENOUGH GOLD', guardar e tirar do baú, aceitar quest, mute, rebind de mouse.
- **Risco:** médio · **Horas:** 1

#### 84. main.js B11: gameLoop.js e boot de ~170 linhas
- **Arquivos:** src/app/gameLoop.js; src/main.js
- **O que fazer:** gameLoop.js recebe IDLE_INPUT, tick com updatePausedWorld e stepDeathAndRevive, e start(). A colisão já estava nele desde o passo 21. O tick lê S.mode, S.hasEnteredArena, S.records e S.player na hora da chamada.
- **Como verificar:** GATE com appKeys. Smoke. Manual: morrer → 'REVIVED AT …'; hitstop num golpe forte. `wc -l src/main.js` ≈ 170.
- **Risco:** alto · **Horas:** 1

#### 85. Fechamento: docs, tamanhos e tag v1.0.3
- **Arquivos:** CLAUDE.md; mockups/necromancer-cleric-data.js (só texto); package.json
- **O que fazer:** CLAUDE.md passa de 'estado-alvo' para o estado real. Atualizar os caminhos citados no mockup: dados em src/data/*, renderer em src/engine/renderer/gear/*. Relatório de `wc -l`: nenhum arquivo novo acima de 600, fora as exceções listadas no CLAUDE.md. Fecho da fase 3: checagem ao vivo completa com os 6 heróis × 3 modelos, bump para 1.0.3, commit e tag anotada v1.0.3. Sem push até o dono pedir.
- **Como verificar:** GATE completo. A versão no commit da tag é 1.0.3. grep não acha caminho desatualizado em mockups/.
- **Risco:** baixo · **Horas:** 1

## Depois da divisão (mudanças de comportamento, fora do "só mover")

- Dispatch por dados nas skills: criar src/game/skills/kits.js com HERO_KITS (Map de masteries e slots por herói, ataque básico, fallback `Object.hasOwn(HERO_KITS, player.id) ? … : HERO_KITS.mage`) e ACTION_UPDATERS (Map act.id → updateX; hex-sigil/hex-detonation e soul-harvest/lich-reaper-form apontam para a mesma função). O actions.js cai para ~75 linhas e adicionar uma skill passa a ser 1 linha. O golden de skills já foi validado idêntico no dry-run.
- Corrigir o bug do statuses de monstro: `ps.fx.stop?.()` com fx null, criado pelo contágio do curse, lança TypeError e trava o laço de monstros a cada frame. Trocar por `ps.fx?.stop?.()`, como nos outros status, regravar o baseline dos goldens de monsters num commit próprio e testar no browser o caso curse+poison do necromante. É a primeira mudança de comportamento: bump de minor.
- Monsters: o despacho da IA vira tabela AI_BY_KIND e as fases do manager.update viram uma lista explícita, sem esquecer que o waveDirector tem de ficar por último.
- Contratos de entidade: documentar e centralizar a forma do `player` (101 campos, 38 escritos por 2 a 7 módulos) e do monstro (82 campos, sem construtor). Setters ou helpers para hp, resource e invuln com o clamp hp ≤ maxHp num lugar só. combatCtx.player vira getter, o que elimina as 2 atribuições manuais.
- main/app, item C1 do revisor, cada um num commit: restoreMode(prev) só nas 5 cópias idênticas. A de fechar a config de mouse, onde 'menu' vira 'playing', fica como está; senão o jogo fica pausado sem menu na tela. Também: modeBefore* virar um mapa, placePlayerAt(player, pos) para os 6 blocos repetidos do sceneManager, e remover a API sem chamador (getWorldMapData, getActiveScene, renderTerrainToSlice, getters unlockedCampfires/bossRushCleared) com o OK do dono.
- Mundo: createGridCollision({…, isWallCell, skipWallTag}) para clampPos/isWalkBlocked/isWallBlocked das duas cenas, já que o isWallBlocked difere (dungeon bloqueia SOLID_DOOR; overworld ignora colliders 'campfire'). Também shared/bgBuffer.js (createLazyBgBuffer + copyBgSlice), shared/color.js (u32, tintRect), uma tabela única de pontes que alimente markBridge e os overlays, e um helper de bounding box das portas.
- Unificar duplicatas que divergem, sempre comparando antes: snapYaw/YAW_STEP (4 cópias), BAYER (4), resolveRectPush, resolveSkin, DEFAULT_MOUSE_BINDS e ENCHANT_ELEMENTS (texto diferente na HUD). As cópias idênticas (SOLID_*, STEEL_HEX, YAW_STEPS, MAX_STASH_SIZE) podem ir para um módulo comum.
- HUD: trocar DEFAULT_HEROES, ORGANIC_MODEL_* e os fallbacks de binds por imports de src/data/ (muda o comportamento de fallback); trocar os import() dinâmicos por estáticos, depois de medir o primeiro render; remover as 566 linhas de semente morta do index.html, que dependem do setCachedHeroesMeta delegado, comparando screenshots; e comentar cada bloco do index.html com o arquivo de screens/ que o controla.
- Renderer: apagar o equipamento legado dos heróis (legacyHero*.js e os ramos de herói em back/frontAttachments e handWeapon, ~1.250 linhas). A prova é estática, por grep, e dispensa contador temporário. Manter o ramo do knight usado por npc_commander. Fazer também um trace de performance antes e depois dos passes, se houver dúvida sobre a alocação de fc/L.
- CSS: remover seletores mortos (.controls-legend, .upgrade-footer, .map-status-tag.is-locked, .status-tag.status-shocked) e os tokens sem uso. Conferir sem `grep -w`, que casa menu-controls-legend. Decidir o override morto de .title-continue-btn/.title-play-btn, que é mudança visual, e avaliar a fusão dos 20 pares de blocos idênticos.
- Podar exports e imports: os 63 exports sem consumidor (só os da fachada; nos submódulos vários são internos), os imports mortos já conhecidos (recomputePlayerMods em main), ctx.rumble, os campos lidos com ?. que o main nunca cria (clampPos, clearedDungeons, tormentLevel, onEnterPortal…) e o ctx.arena?.setBiome?.(), que não faz nada.
- Renomear a colisão de nomes nextSeed (número em skills, função em inventory/upgrades), sem centralizar os contadores: centralizar mudaria a sequência visual dos FX.
- assets.js: tornar MODULE_ROOT_URL independente da profundidade da pasta e transformar o console.warn de manifest 404 num erro visível. Depois disso dá para mover ou dividir assets.js (706 linhas) e storage.js (625).
- Build: minificar os partials CSS ou concatená-los numa lista ordenada em dist/styles.css. Hoje eles saem sem minificar, o que custa só 17 comentários.
- organicSprites: dividir drawOrganicHeroToGrid por modelo. Exige reescrever a função, então é refactor e não move. Juntar também HERO_VISUAL_MODELS e ORGANIC_MODEL_META, que repetem os rótulos.

## Decisões que dependem de você

- Edição concorrente: quem está editando main.js, hud.js e inventory.js (mudanças até as 09:03) e quando esse trabalho de feature termina? A modularização só pode começar com a árvore congelada, e cada área precisa de exclusividade durante os seus passos.
- Posso pôr eslint, globals e acorn como devDependencies no package.json, com scripts/dev/ e eslint.config.js dentro do repositório? A alternativa é manter as ferramentas fora do repo, mas aí as goldens e o `npm run check` continuam dependendo de node_modules de outros projetos (jullias-place, remotion-hooks).
- Posso alterar scripts/build.mjs (node --check arquivo a arquivo e checagem dos @import do CSS)? É mudança só de ferramenta, mas mexe no pipeline de deploy.
- arena.js: apagar as cerca de 550 linhas mortas (createArena e tudo o que só ela usa; zero importadores, medido) ou só mover para src/engine/arena/ (alternativa B)? A resposta decide o passo 12.
- Equipamento procedural legado dos 6 heróis no renderer (cerca de 1.250 linhas que a análise estática mostra inalcançáveis): isolar em legacyHero*.js agora e apagar depois, ou manter?
- Versões: um patch por fase (v1.0.1 depois dos dados, v1.0.2 depois das funções de topo, v1.0.3 no fim) e minor a partir da primeira correção de comportamento (o bug de `ps.fx.stop` nos monstros)? Ou prefere uma tag só no fim?
- Nomes das pastas: aceita a regra 'fachada x.js + pasta irmã x/'? Ela renomeia as pastas dos planos revisados: render/ → renderer/, organic/ → organicSprites/, scene/ → sceneManager/, hero/ → heroes/, dungeon/ → dungeons/, skills/heroes/ → skills/classes/, data/heroes.js → data/heroClasses.js.
- Quando corrigir o bug de `ps.fx.stop?.()` (contágio do curse): logo depois da fase 1 ou só depois da modularização inteira? Enquanto ele existir, o golden2 sem 'cursed' fica como contorno.
- CSS via @import (as partes não são minificadas e há um round-trip a mHTTP; no teste não deu FOUC) ou mudar o build para concatenar tudo em dist/styles.css?
- Quem executa: um agente só, passo a passo, como os revisores exigem (os passos de skills, monsters e main editam os mesmos arquivos em sequência)? E o dono valida ao vivo só no fim de cada fase ou em todo passo com risco alto?

## Rascunho do CLAUDE.md do projeto

# Genesis RPG — regras do projeto

Action-RPG de navegador, só desktop. JavaScript puro em módulos ES, sem framework e sem bundler. O `index.html` carrega `./styles.css` e `./src/main.js`. Seis heróis: knight, mage, ranger, paladin, necromancer e cleric.

## Comandos
- `npm run build`: copia `src/`, `vendor/pixelfx/src`, alguns arquivos de `vendor/plinkfx`, `assets/` e `mockups/` para `dist/`. Checa a sintaxe arquivo a arquivo, os caminhos de import estáticos e os `@import` do CSS.
- `npm start`: serve **`dist/`** (porta 8080 ou `PORT=…`). Rode o build antes, porque o servidor não lê `src/`. JS e CSS saem com cache de 300 s: depois de um rebuild, use uma sessão de navegador nova.
- `npm run check`: gate obrigatório antes de todo commit. Roda node --check, ESLint (no-undef, no-import-assign, no-const-assign), link de todos os módulos no Node, chaves das fachadas, maiúsculas e minúsculas dos caminhos, ciclos, verbatim, goldens e build.
- `npm run smoke`: sobe o jogo num browser headless isolado, joga com os 6 heróis, usa as skills, abre os menus e entra numa dungeon. Falha com qualquer erro de console.

## Camadas
Importe só para baixo; ciclo de import é proibido.
1. `vendor/` (pixelfx, plinkfx): biblioteca de terceiros, não edite.
2. `src/data/`: tabelas de conteúdo, sem lógica.
3. `src/engine/`: câmera, assets, render (`renderer/`, `organicSprites/`), arena.
4. `src/game/`: regras (`skills/`, `monsters/`, `heroes/`, `inventory/`, `upgrades.js`, storage, audio, music, input, gamepad).
5. `src/world/`: cenas (`overworld/`, `dungeons/`, `sceneManager/`, `shared/`).
6. `src/ui/`: HUD (`hud.js` + `hud/`).
7. `src/app/` + `src/main.js`: boot, estado da run (`S`), modos, loop.

**Padrão fachada + pasta:** `x.js` é a API pública e fica no caminho antigo, com exports explícitos (`export { a, b } from './x/…'`, nunca `export *`). A implementação mora na pasta irmã `x/`. Nada dentro de `x/` importa `../x.js`. Quem está fora importa sempre a fachada.

## Onde cada coisa mora
| O que | Onde |
|---|---|
| Stats, labels e skills de uma classe | `src/data/heroClasses.js` |
| Itens, raridades, materiais | `src/data/items.js`, `src/data/gearPool.js` |
| Cartas de upgrade, maestrias | `src/data/upgradePool.js`, `src/data/masteryBranches.js` |
| Quests, lojas, encantos | `src/data/questChain.js`, `shopOffers.js`, `enchantElements.js` |
| Modelos visuais e paletas orgânicas | `src/data/visualModels.js`, `organicClassPresets.js` |
| Skill de herói (start + update) | `src/game/skills/classes/<heroi>.js` (maestrias em `<heroi>Masteries.js`) |
| Roteamento de skills e teclas | `src/game/skills/actions.js` |
| Dano, status, projéteis, defesa, blink | `src/game/skills/{damage,status,projectiles,defense,mobility}.js` |
| Paletas de heróis e monstros comuns | `src/game/skills/palettes.js`; bosses em `src/game/monsters/bossPalettes.js` |
| Fábricas de inimigos | `src/game/monsters/factories/` |
| IA de inimigos e ataques | `src/game/monsters/ai/` |
| Waves, spawns, drops, morte | `src/game/monsters/manager/`, `pickups.js` |
| Estado e update do jogador | `src/game/heroes.js` (estado) + `src/game/heroes/` |
| Inventário, lojas, forja, quests (lógica) | `src/game/inventory/` |
| Mapa aberto: terreno e conteúdo | `src/world/overworld/` (`content/` para baús, NPCs, camps) |
| Dungeons: layouts ASCII e runtime | `src/world/dungeons/defs.js`, `layout.js`, `tileEntities.js`, `runtime.js` |
| Troca de cena, baús, eventos, save do mundo | `src/world/sceneManager/` |
| Desenho do mundo e de entidades | `src/engine/renderer/` (passes em `renderer/passes/`) |
| Telas e modais da HUD | `src/ui/hud/screens/`; HTML puro em `src/ui/hud/*Markup.js`; ids em `domRefs.js` |
| Atualização por frame da HUD | `src/ui/hud/update/` |
| Modos (menu, mapa, NPC…), drafts, sessão | `src/app/` |
| CSS | `src/styles/<tela>.css` + linha de `@import` no `styles.css` |

## Regras de forma
- Arquivo novo: alvo de 150 a 500 linhas, máximo 600. Se um arquivo vai passar de 600, divida antes (commit só de mudança de lugar) e depois faça a feature.
- Exceções conhecidas: `src/ui/hud.js` (~650, núcleo da HUD), `src/engine/assets.js` (706), `src/game/storage.js` (625), `src/data/gearPool.js` (~531) e `index.html`.
- Um assunto por arquivo. Dados ficam separados de lógica.
- Tabela de mundo que muda em runtime (baús, fogueiras, destrutíveis, NPCs) é **factory** (`makeX()` devolve objetos novos). Nunca const de módulo.
- No topo de um módulo só entram declarações e constantes. DOM, listeners, timers e localStorage ficam dentro de funções `createX`. Única exceção: o `boot()` de `main.js`.
- Estado mutável de módulo (contadores, seeds, caches) tem **um dono**: quem escreve guarda a variável e exporta uma função. Binding importado não aceita atribuição. Donos atuais:
  - `monsters/ids.js` (`take*Id`, `mSeed`)
  - `skills/world.js` (`seed`)
  - `inventory/gearItems.js` (`nextSeed`, uids)
  - `upgrades.js` (`upgradeSeed`)
  - `sceneManager/sceneShared.js` (`fxSeed`)
  - caches do renderer, cada um no seu arquivo
  
  Nunca duplique nenhum deles.
- Fábricas (`createX(app)`, painéis da HUD) nunca desestruturam no topo um campo mutável de `S`, `W`, `ctx`, `app.hud` ou `app.combatCtx`. Leia esses valores na hora da chamada.
- Cite código por **símbolo**, não por número de linha.

## Armadilhas conhecidas (não quebre)
- `src/engine/assets.js` calcula a raiz com `import.meta.url`. Mover de pasta faz o manifest dar 404 e o jogo roda sem sprites, sem aviso nenhum.
- `hud.js` (`ensureExternalUiModules`) faz `import()` de `../engine/organicSprites.js`, `../game/heroes.js`, `../game/storage.js`, `../game/inventory.js` e `../engine/renderer.js` com `.catch(() => null)`. Mover, renomear ou tirar um export desses arquivos não dá erro: a HUD cai em silêncio nos fallbacks.
- O build só copia `src/`. Uma pasta nova fora de `src/` dá 404 sem aviso.
- Os arrays do `monsterManager` (`monsters`, `projectiles`, `destructibles`, `pickups`, `worldFx`, `floatingTexts`, `timedEvents`) têm identidade fixa, porque o `combatCtx` guarda referências a eles. Esvazie com `length = 0`; nunca reatribua.
- `combatCtx.player` é propriedade de dado. Ao trocar `S.player`, atualize também `combatCtx.player` (em `heroSession.js`).
- No `manager.update`, `updateWaveDirector` é sempre a última fase, porque contém `return`.
- A HUD tem um único `keydown` em capture, com prioridade stash > npc > inventário > mapa > controles > menu > título. Não crie outro listener de teclado.
- No ctx dos painéis da HUD entram só delegators declarados com `function` (içados), nunca `xPanel.metodo`, por causa do TDZ.
- A ordem dos `@import` em `styles.css` é a ordem da cascata. Regra que sobrescreve `.hud-btn` vem depois de `hud-top-right.css`. Regra que sobrescreve `.enter-arena-btn` vem depois de `modal-chrome.css`. Rode `reorder-check` antes de mudar a ordem.
- Os ids do `index.html` são contrato com `src/ui/hud/domRefs.js`. `data-action-slot` e `data-torment-tier` precisam continuar estáticos.

## Receitas
**Novo herói**
- Classe em `src/data/heroClasses.js`.
- Visual: `ORGANIC_HERO_IDS` em `src/data/visualModels.js` e preset em `src/data/organicClassPresets.js`.
- Poses em `src/game/heroes/poses.js`.
- Paleta em `skills/palettes.js`.
- Kit em `src/game/skills/classes/<heroi>.js` e roteamento em `skills/actions.js` (ataque básico, slots, maestrias, lista de blink).
- Maestrias em `src/data/masteryBranches.js`.
- Stance em `STANCE_CONFIG_BY_HERO` (`src/app/heroSession.js`).
- HUD: `src/ui/hud/heroCatalog.js` (cópia de fallback; atualize até ela ser unificada) e `portraits.js`.
- CSS: `.hud-overlay.hero-<id>` em `hud-frame.css`; `.select-modal.hero-theme-<id>` e `.hero-card-<id>` em `hero-select.css`; `.hero-<id> .bar-fill-resource` em `hud-vitals.css`.
- Acrescente o herói ao roteiro do `smoke.mjs`.

**Nova skill ou maestria**
- `startX` e `export function updateX(player, dt, ctx, act)` no arquivo da classe. O ramo termina em `return` e nunca troca `act.id`.
- Rota em `actions.js`: o slot ou a maestria em `startPlayerAction` e `if (act.id === 'x') return updateX(player, dt, ctx, act);` em `updatePlayerAction`. Se `skills/kits.js` existir, basta 1 linha nele.
- Metadados em `heroClasses.js` ou `masteryBranches.js`.
- Cenário novo no golden de skills.

**Novo inimigo**
- `makeX` em `monsters/factories/<familia>.js`, usando `takeMonsterId()` e `mSeed()`. Copie os campos do `make*` mais parecido: o renderer lê os monstros de forma genérica (`d.*`).
- Movimento em `ai/behaviours.js` e despacho em `ai/monsterAI.js`. Ataque em `ai/attacks.js`.
- Onde ele aparece:
  - waves: `manager/waveDirector.js`
  - camps: `src/world/overworld/content/encounters.js`
  - dungeon: caractere em `defs.js` + builder em `tileEntities.js`
- Loot em `pickups.js` (`resolveMonsterMaterialDrop`).

**Nova tela ou modal**
- Markup estático no `index.html` e os ids em `domRefs.js`.
- HTML puro em `src/ui/hud/<x>Markup.js`.
- `createXPanel(ctx)` em `src/ui/hud/screens/`. Registre listeners só via `ctx.listen` e devolva todo método que `hud.js` chama.
- Em `hud.js`: crie o painel, os delegators içados e a chave no `return`, se o main precisar.
- Esc: um ramo no roteador único.
- Modo: em `src/app/modes.js`. Callback: em `src/app/hudCallbacks.js`.
- CSS: `src/styles/<x>.css` + `@import` na posição certa. A casca do modal vai na lista de `modals.css`.

**Novo item, upgrade ou quest**
- Só dados: `gearPool.js`, `upgradePool.js` ou `questChain.js`.
- Comportamento novo vai na lógica correspondente: `src/game/inventory/` ou `upgrades.js`.

## Checklist antes de commit
1. `npm run check` verde.
2. `npm run smoke` verde, em sessão headless própria. Nunca use o Chrome compartilhado da porta 9222: o smoke grava localStorage e sobrescreveria os saves do dono.
3. Checagem manual da área tocada, em sessão de browser nova.
4. `git add <caminhos do passo>`. Nunca `git add -A` com outra sessão editando.
5. Uma mudança por commit. **Nunca misture feature com refatoração.**
6. Mudança de comportamento intencional: regrave o golden num commit próprio, `test: rebaseline <golden> — <motivo>`, depois da validação do dono.

## Git e versões
- Commits e tags locais podem ser feitos sem pedir. Push só quando o dono pedir (`git push origin <branch> --follow-tags`).
- Tag anotada `v<versão do package.json>`, criada só depois de validar ao vivo. O minor nunca passa de `.99`.
- Antes de qualquer refactor arriscado: `chore: checkpoint before …`.
- Para desfazer, `git restore --source=<commit> -- <caminhos>`. Nunca `reset --hard` com trabalho alheio na árvore.
- Nenhuma atribuição a Claude ou IA em commits, PRs ou código.

## Regras para sessões de IA
- Leia este arquivo e a fachada da área antes de editar. Procure na tabela acima onde a coisa mora antes de criar um arquivo.
- Uma área por vez e uma sessão por arquivo. Se outra sessão está editando, pare e avise.
- Para mudar código de lugar, use script a partir de um snapshot com sha conferido. Não reformate durante a mudança: o golden de dados faz hash do código-fonte das funções.
- Não troque `import()` dinâmico por estático, não mova `assets.js` e não renomeie fachadas sem pedido explícito.
- No relatório, separe o que foi medido do que foi inferido. Bug relatado: reproduza antes de explicar.
- Só desktop. Não trabalhe em layout mobile.
- Ferramentas, goldens e baselines ficam em `scripts/dev/`. O scratchpad some num reboot.

## Anexo A — mapa de dependências e estado compartilhado

# Genesis RPG: mapa de dependências antes da modularização

O script está pronto e rodou. A estrutura atual tem bons pontos de corte: não há ciclos de import, só `main.js` mexe no navegador ao carregar, e nenhum módulo altera tabelas de dados importadas de outro. Os pontos difíceis são três funções gigantes que guardam estado em variáveis internas (`createHUD`, `boot()`, `manager.update`) e os objetos `player` e monstro, que vários arquivos escrevem sem nenhum contrato.

**Os arquivos estão sendo editados por outra pessoa ou agente durante a análise.** `hud.js` e `inventory.js` mudaram entre 08:41 e 08:56, e as contagens de linha já não batem com as da tarefa (hud.js 5544 em vez de 5141, renderer.js 5222 em vez de 4913, inventory.js 1815 em vez de 1502). Rode o script de novo logo antes de cada divisão.

## Arquivos e como rodar

Ficam todos no scratchpad; nada foi escrito no projeto.
- Script principal: `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/deps/analyze.mjs`
  - Uso: `node analyze.mjs /Users/rheavictor/Code/apps/genesis-rpg [outDir]`
  - Usa acorn para ler o código e eslint-scope para saber a qual variável cada nome se refere. Ambos estão instalados em `deps/node_modules`.
- Saídas: `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/deps/out/report.md` (889 linhas, todas as tabelas completas) e `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/deps/out/graph.json`
- Scripts auxiliares na mesma pasta:
  - `dispatch.mjs`: mostra a estrutura dos `if (act.id === …)` dentro de uma função grande.
  - `objmethods.mjs`: lista os métodos de um objeto literal e o tamanho de cada um.
  - `toplevel.mjs`: separa, por arquivo, quanto é tabela de dados e quanto é lógica.
- Conferência: os campos de `player` achados pelo script batem 100% com os achados por grep. O script ainda tem uma checagem automática no final.

## 1. Grafo de imports (só arestas internas)

Não há nenhum ciclo, nem contando os imports dinâmicos. A ordem das camadas, da base para o topo:

| camada | módulos |
|---|---|
| L0 | camera, assets, organicSprites, music, storage, upgrades, hud (hud não tem nenhum import estático) |
| L1 | arena, renderer, audio, gamepad, inventory, overworld, dungeons |
| L2 | skills, input, sceneManager |
| L3 | heroes, monsters |
| L4 | main |

| quem importa | de quem | símbolos |
|---|---|---|
| main | hud / assets / camera / renderer | createHUD / loadAllAssets / createCamera / createRenderer |
| main | heroes | HEROES, createPlayer, getHeroVisualStyle |
| main | monsters, input, gamepad, audio, sceneManager | createMonsterManager, createInput, createGamepadController, createAudio, createSceneManager |
| main | upgrades | recomputePlayerMods (importado, mas nunca usado) |
| main | storage | loadRecords, saveRunProgress, load/saveMouseBinds, load/saveGamepadBinds, save/load/clearCampaignRun, load/saveAccountStash, loadHeroVisualStyles, saveHeroVisualStyle |
| main | inventory | BLACKSMITH_OFFERS, ALCHEMIST_OFFERS, getBlacksmithCost, applyBlacksmithUpgrade, buyAlchemistOffer, acceptQuest, claimQuest, giveItemToPlayer, enchantItem, fuseBackpackItems, stashStoreItem, stashTakeItem, MAX_STASH_SIZE |
| heroes | skills | PALETTE_MAPS, DEFENSE_POSES, HURT_POSE_TRACK, buildActorFromPose, clampPosSafe, createPlayerCompanion, normalizeYaw, resolvePlayerDefense, setPlayerSprint, snapYaw (que heroes reexporta), spawnFloatingText, startPlayerAction, stopPlayerDefense, turnTowardYaw, updatePlayerAction, updatePlayerCompanion |
| heroes | upgrades | createDefaultMods, recomputePlayerMods, applyUpgradeToPlayer, applyMasteryChoice, getActiveMasteryForSkill, rollMasteryChoices, rollUpgradeChoices, grantPlayerXp, xpRequiredForLevel |
| heroes | inventory | GEAR_SLOTS, MAX_BACKPACK_SIZE, RARITY_META, addFarmMaterial, cloneGearItem, computeGearStats, createDefaultMaterials, createQuestState, getQuestSnapshot, giveItemToPlayer, normalizeMaterials, normalizeQuestState |
| heroes | storage / camera | loadHeroVisualStyles, saveHeroVisualStyle / Z_SCALE |
| monsters | skills | PALETTE_MAPS, HURT_POSE_TRACK, VOID_PAL, buildActorFromPose, buildBoxActor, createPaletteMap, applyDamageToMonster, clampPosSafe, emitSfx, getWorldBounds, getZScale, normalizeYaw, resolveIncomingProjectileOnPlayer, snapYaw, spawnFloatingText, spawnWorldFx, turnTowardYaw |
| monsters | inventory | FARM_MATERIALS, RARITY_META, addFarmMaterial, advanceQuests, giveItemToPlayer, rollLootItem |
| monsters | upgrades / camera / arena | grantPlayerXp / Z_SCALE / BIOMES |
| skills | upgrades / camera / arena | getActiveMasteryForSkill / Z_SCALE / WORLD_BOUNDS |
| inventory | upgrades | grantPlayerXp |
| renderer | camera / assets / organicSprites | FRAME_W, FRAME_H, Z_SCALE, MIN_FRAME_W, MAX_FRAME_W / getSprite, getTile, blitBuffer / ORGANIC_HERO_IDS, renderOrganicHero |
| arena | camera | FRAME_H, HORIZON_Y, Z_SCALE |
| audio | music | createMusicEngine |
| gamepad | storage | DEFAULT_GAMEPAD_BINDS, sanitizeGamepadBinds |
| input | gamepad | createGamepadController |
| sceneManager | overworld / dungeons | createOverworld / DUNGEON_DEFS, createDungeonScene |
| overworld | assets | getTile, getSprite, blitBuffer, isAssetsLoaded |
| dungeons | assets | getTile, getSprite (importado, mas nunca usado), blitBuffer, isAssetsLoaded |
| hud (`import()` dinâmico, falha engolida por `.catch(() => null)`) | organicSprites | ORGANIC_MODEL_IDS, ORGANIC_MODEL_META, CLASS_MODEL_DESCRIPTIONS, renderOrganicHeroPreview |
| hud (`import()` dinâmico) | heroes | getHeroVisualStyle, HERO_VISUAL_MODELS |
| hud (`import()` dinâmico) | storage | DEFAULT_GAMEPAD_BINDS, GAMEPAD_BUTTON_LABELS, formatGamepadButton, sanitizeGamepadBinds |
| hud (`import()` dinâmico) | inventory | FARM_MATERIALS |
| hud (`import()` dinâmico) | renderer | drawMinimap |

Imports das bibliotecas vendorizadas (pixelfx e plinkfx), por arquivo: skills 65, monsters 34, dungeons 7, overworld 7, arena 5, heroes 5, inventory 5, sceneManager 5, upgrades 3, main 3, audio 2, assets 1, organicSprites 1, renderer 1.

Imports que nunca são usados no arquivo:
- `main ← recomputePlayerMods`
- `dungeons ← getSprite`
- `organicSprites ← clearFrame` (pixelfx)
- `monsters ← * as poisonedMod` e `* as poisonCloudMod`
- `skills ← * as arcaneOrbMod`

## 2. Exports e quem os consome

Na tabela, ⇢ marca consumo pelo `import()` dinâmico da hud.

| arquivo | export → consumidores |
|---|---|
| arena | WORLD_BOUNDS → skills; BIOMES → monsters |
| assets | loadAllAssets → main; isAssetsLoaded → dungeons, overworld; getSprite, getTile, blitBuffer → renderer, dungeons, overworld |
| camera | FRAME_W, MIN_FRAME_W, MAX_FRAME_W → renderer; FRAME_H → arena, renderer; HORIZON_Y → arena; Z_SCALE → arena, renderer, heroes, monsters, skills; createCamera → main |
| organicSprites | ORGANIC_MODEL_IDS, ORGANIC_MODEL_META, CLASS_MODEL_DESCRIPTIONS, renderOrganicHeroPreview → hud⇢; ORGANIC_HERO_IDS, renderOrganicHero → renderer |
| renderer | drawMinimap → hud⇢; createRenderer → main |
| heroes | HERO_VISUAL_MODELS → hud⇢; getHeroVisualStyle → main, hud⇢; HEROES, createPlayer → main |
| inventory | 9 símbolos de equipamento, materiais e quests → heroes; 12 de ferreiro, alquimista, quest e baú → main; FARM_MATERIALS → monsters, hud⇢; addFarmMaterial, RARITY_META → heroes, monsters; rollLootItem, advanceQuests → monsters; giveItemToPlayer → heroes, monsters, main |
| skills | 9 → só monsters; 8 → heroes e monsters (paletas, poses, ângulo, clampPos, floatingText); 8 → só heroes (sprint, companion, start/update/stopAction, defense) |
| storage | DEFAULT_GAMEPAD_BINDS, sanitizeGamepadBinds → gamepad, hud⇢; GAMEPAD_BUTTON_LABELS, formatGamepadButton → hud⇢; 11 de load/save → main; loadHeroVisualStyles, saveHeroVisualStyle → heroes, main |
| upgrades | 6 → heroes; getActiveMasteryForSkill → heroes, skills; recomputePlayerMods → heroes (e main, que importa e não usa); grantPlayerXp → heroes, inventory, monsters |
| audio, gamepad, input, monsters, music, hud, dungeons, overworld, sceneManager | cada um só exporta o seu `createX` ou as defs, e cada export tem um único consumidor |

## 3. Exports sem nenhum consumidor (63)

| tipo | exports |
|---|---|
| **Código morto: nem o próprio arquivo usa** | arena.createArena; assets.scaleBufferNearest, getManifest; inventory.getBlacksmithOffers, upgradeBlacksmithRank (é só um apelido de applyBlacksmithUpgrade), getAlchemistOffers; dungeons.DUNGEON_WIDTH, DUNGEON_HEIGHT |
| **Morto por tabela** | arena.WORLD_WIDTH, usado só dentro de createArena, que está morto |
| Usados só dentro do próprio arquivo (dá para tirar o `export` ou manter como API do novo módulo) | assets: resolveAssetUrl, rgbaToUint32Buffer, extractBuffer, hasSprite, hasTile · camera: OPEN_WORLD_WIDTH, OPEN_WORLD_HEIGHT · renderer: blitPosed · inventory: RARITY_ORDER, ENCHANT_GOLD_COST, ENCHANT_CORE_COST, FUSE_GOLD_COST, VALID_FARM_MATERIAL_IDS, GEAR_POOL, createItemFromTemplate, getBlacksmithMaterialCost, QUEST_CHAIN, ENCHANT_ELEMENTS · monsters: getBiomeForWave, ELITE_AFFIXES, applyEliteAffix, applyTormentScaling · skills: PLAGUE_PAL, getCombatWorld (26 usos internos), YAW_STEPS, YAW_STEP, getPlayerAimVector, applyStatusToMonster, clearMonsterStatus, triggerChainArc, spawnScorchedPool, hitDestructiblesInBox, reflectProjectile, tryParryProjectiles · storage: DEFAULT_MOUSE_BINDS · upgrades: UPGRADE_POOL, UPGRADE_BY_ID, MASTERY_BRANCHES, MASTERY_BY_ID · dungeons: DUNGEON_COLS, DUNGEON_ROWS, DUNGEON_TILE_SIZE · overworld: OVERWORLD_COLS, OVERWORLD_ROWS, TILE_SIZE, OVERWORLD_WIDTH, OVERWORLD_HEIGHT, OVERWORLD_REGIONS, DEFAULT_CAMP_AGGRO_RADIUS, DEFAULT_CAMP_LEASH_RADIUS, DEFAULT_CAMP_RESPAWN_SEC |
| Reexports que ninguém consome | heroes `export { snapYaw }`; skills `export { STAND, READY }` (vêm do pixelfx) |

## 4. Ciclos de import

| tipo | resultado |
|---|---|
| Ciclos considerando só os imports estáticos | **nenhum** |
| Ciclos contando também os `import()` dinâmicos | **nenhum** |
| Arquivos que usam um import já no carregamento (quebrariam se surgisse um ciclo) | `monsters.BOSS_PALETTES` chama `createPaletteMap` de skills; `sceneManager` usa `DUNGEON_DEFS` (linha 9); heroes reexporta `snapYaw` |

Regra para a divisão: arquivo novo de herói importa o núcleo, nunca o contrário. Assim continua sem ciclos.

## 5. O objeto `combatCtx` (criado em main.js:311)

O `combatCtx` vive dentro do `boot()` e é passado para quase todos os módulos de jogo como `ctx`, ou com os apelidos `c` e `cc`. **Fora do main, nenhum módulo escreve nele.** A única escrita é o próprio main trocando `combatCtx.player = player` nas linhas 779 e 868.

| campo | tipo : linha | quem lê / chama |
|---|---|---|
| addHitstop | método :329 | chamam: skills×41, monsters×2, heroes×1 |
| addShake | método :340 | chamam: skills×51, monsters×11, heroes, upgrades, sceneManager |
| playSfx | método :346 | chamam: inventory×15, sceneManager×12, heroes×9, dungeons×6, upgrades×3, monsters×2, skills×2. A maioria passa por `skills.emitSfx(ctx)`, que tem 136 chamadas. |
| showBanner | método :350 | chamam: inventory×12, monsters×12, sceneManager×12, dungeons×4, skills, heroes, upgrades |
| rumble | método :343 | **ninguém usa** |
| requestEnterDungeon / requestEnterBossRush / requestExitDungeon | métodos :353 / :372 / :380 | chama: sceneManager (e o próprio main) |
| onMasteryDraft, onLevelUpDraft | métodos | chama: upgrades |
| onDungeonCleared, onBossRushCleared, onWaveCleared | métodos | chama: monsters |
| onChestOpened, onDynamicEventCompleted, onTormentUnlocked, onTalkNpc, openNpcModal, openStashModal, onOpenStash | métodos | chama: sceneManager |
| sceneManager | dado :312 | leem: monsters×8, skills×8, inventory×2, heroes |
| scene, arena | getters :313 / :316 (os dois devolvem `sceneManager.activeScene`) | leem: skills×6 (scene); monsters×3 e skills×2 (arena) |
| camera | dado :319 | leem: sceneManager×11, heroes, skills |
| monsterManager / mgr | dado :320 / :321 | leem: sceneManager×14, skills, dungeons / skills×2 |
| monsters, projectiles, destructibles, pickups, floatingTexts, worldFx | dados :323–328 (referências aos arrays do manager guardadas na criação) | só `skills.getCombatWorld`, como plano B, e worldFx em dungeons e sceneManager |
| player | dado :322 | leem: skills×3, dungeons×2, inventory, monsters. Escreve: main×2 |
| **Campos que os módulos leem mas o main nunca cria** | — | clampPos (skills), clearedDungeons×5 (inventory), tormentLevel (inventory, monsters), onEnterPortal (monsters), onDynamicEventSpawned, onEnterBossRush, onEnterDungeon, onExitDungeon, onMimicAmbush, onTormentChanged (sceneManager). Todos acessados com `?.`, então esses caminhos nunca executam hoje. |

**O que cada módulo usa dos serviços do ctx:**
- `ctx.sceneManager`: activeScene, clearedDungeons, tormentLevel, isWallBlocked, getRegionAt, markDungeonCleared, getActiveCampfireAt, clampPos, triggerMimicChest
- `ctx.monsterManager`: syncWithScene×6, monsters, worldFx, spawnMimicAmbush, spawnDynamicEventEncounters
- `ctx.camera`: setWorldSize, follow, snap, zScale
- `ctx.arena`: setBiome?.() e pillars. Nenhuma cena implementa `setBiome` (busca em src/world/), então essas chamadas não fazem nada.

## 6. O objeto `player` (criado em heroes.js, `createPlayer`, linha 640)

- O objeto literal tem 101 campos, 26 deles métodos. Só um campo é criado fora dele: **`gearStats`**, escrito por upgrades.
- **38 campos são escritos por 2 ou mais módulos.** Os principais:

| campo | módulos que escrevem |
|---|---|
| hp | heroes, inventory, monsters, skills, upgrades, main, sceneManager (7) |
| resource | heroes, monsters, skills, upgrades, main, sceneManager (6) |
| gold | heroes, inventory, monsters, sceneManager |
| fxList (com `.push`) | heroes×7, inventory×6, skills×25, upgrades×3 |
| wx, wz | heroes, skills, main, sceneManager |
| vx, vz | heroes, monsters, skills, sceneManager |
| wy | heroes, skills, sceneManager |
| xp | heroes, upgrades, sceneManager |
| action | skills×89, heroes×4, sceneManager×6 |
| crystalCores | heroes, inventory, monsters |
| equipment | heroes, inventory, main |
| backpack, materials, quests, hpPotions, mpPotions, blacksmithRanks | heroes, inventory |
| level, xpToNext, masteries, upgrades | heroes, upgrades |
| combo, comboTimer, defending, parryWindow, invulnTimer, blinkCooldown, blinkHideTimer, lichFormTimer, lastAttackAge, ghosts, face, yaw, _rawYaw | heroes, skills |
| kills | heroes, monsters |
| weaponStance | heroes, main |

- **Atributos calculados, escritos só por `upgrades.recomputePlayerMods`:** mods (lido por skills×44), dmgMult, critBonus, cooldownMult, armorMitigation, lifesteal, speed, maxHp, maxResource, gearVisuals, gearStats.
- **Quem chama os métodos:** quase tudo é o main (update, triggerAction, usePotion, equip/salvage, apply/roll de upgrades e masteries, export/restoreRunData, revive, getHudSnapshot, ...). As exceções:
  - takeDamage: monsters×9, skills×1
  - gainXp: inventory, monsters, sceneManager
  - syncSkillStats e _computeGearStats: upgrades
  - addGearItem, addMaterial, unequipSlot: ninguém chama.
- **A hud nunca toca no `player`.** Ela só recebe o resultado de `getHudSnapshot()`.
- **`player.action` é um sub-objeto com 55 campos e 643 referências, todas em skills.js.** Ele nasce em uma função `startXxx` e é consumido pelo bloco de mesmo id em `updatePlayerAction`.
- **O renderer lê o `player` de forma genérica.** Ele entra numa lista de desenho como `drawList.push({ type: 'player', data: player })` (renderer:4841) e é lido como `d.*`. Por isso skin, skinAlpha, alpha, attachment, pose, paletteMap, gearVisuals, animMode etc. não aparecem como leituras de `player.`. É o mesmo formato usado para monstros e para o companheiro.

**Objeto monstro** (aproximado, porque a variável aparece com nomes diferentes):
- 82 campos; skills escreve 22, monsters escreve 60, e 21 são escritos pelos dois (hp, posture, telegraph, wx, wz, vx, vz, flashTimer, staggeredTimer...).
- O renderer lê pelo menos 23 deles.
- Não há construtor: o formato do monstro é definido só pelas funções `makeX`.

## 7. Estado mutável no nível do módulo

| arquivo | variável | o que é |
|---|---|---|
| assets | `state` (objeto com Maps), linha 12 | registro único de sheets, sprites, tilesets e cache. É alterado em 12 lugares em loadAllAssets. Precisa continuar num único módulo. |
| organicSprites | GRID_POOL (Map, linha 399), PREVIEW_BG_CACHE (Map, linha 1482) | caches |
| renderer | PAL_CACHE e PILLAR_CACHE (WeakMap, 372–373), DESTR_CACHE (Map, 374), `let rotFramePool` (3960), `let minimapTerrainCanvas` (4129) | caches. O minimapTerrainCanvas é usado por drawMinimap, chamado tanto pelo renderer quanto pela hud. |
| audio | `let unlockListenersBound`, `let preloaded` | flags de uma única vez |
| monsters | nextMonsterId (10 escritas), nextDestructibleId, nextPickupId, nextFxSeed / mSeed() | contadores de ID e de semente |
| inventory | itemUidSeq, invSeed / nextSeed() | ID de item e semente |
| skills / upgrades / sceneManager | nextSeed / upgradeSeed / fxSeed | sementes de efeitos visuais |

**Nenhum módulo altera um objeto importado de outro**, nem tabelas como HEROES ou GEAR_POOL. O resto do estado vive dentro das funções `createX`, ou nos objetos que elas devolvem (manager, player, cenas).

## 8. Efeitos colaterais no momento do import

| arquivo | o que roda ao carregar |
|---|---|
| main.js:1737 | **Mexe no navegador:** `DOMContentLoaded → boot()` |
| assets.js:3 | `new URL('../../', import.meta.url)`. Depende da profundidade da pasta onde o arquivo está. |
| skills:123 PALETTE_MAPS, monsters:109 BOSS_PALETTES (via createPaletteMap), inventory:132 GEAR_POOL (via buildTemplate), overworld:144/165 (via u32Color), dezenas de constantes de cor via `hex()` | Só calculam valores, sem mexer no navegador. Mas dependem da ordem de carregamento. |

Fora o main, nenhum módulo registra eventos, usa timers ou localStorage ao ser carregado. `input.js` e `hud.js` registram os listeners dentro das suas funções `createX`.

## 9. `scripts/build.mjs`: como decide o que copiar

| passo | comportamento exato |
|---|---|
| Descoberta | **Copia pastas inteiras; não segue imports a partir do `main.js`.** `cpSync(src → dist/src, recursive)` leva qualquer arquivo, qualquer extensão, qualquer profundidade, inclusive arquivos que ninguém importa. |
| Arquivos da raiz | Só `index.html` (cópia direta) e `styles.css` (minificado: tira comentários, espaços no fim de linha e linhas em branco repetidas). Se faltar um dos dois, o build para com erro. |
| Outras pastas | `vendor/pixelfx/src` inteira, mais package.json, LICENSE e NOTICE.md. `vendor/plinkfx` só 6 arquivos fixos. `assets/` inteira, conferida contra o manifest. `mockups/` inteira, com os CSS minificados. |
| Conferência do HTML | `dist/index.html` precisa conter o texto literal `./styles.css` e `./src/main.js`, e esses arquivos precisam existir. **Nenhum outro `<link>` ou `<script>` é conferido.** |
| Conferência dos .js | `node --check` em todo .js e .mjs de `dist/`, em lotes de 64. Roda como ES module por causa do `"type":"module"` no package.json da raiz. |
| Conferência dos imports | O leitor de tokens próprio extrai só `import … from`, `import '…'` e `export … from` de nível superior. Cada caminho tem que começar com `./` ou `../` (nome de pacote dá erro) e apontar para algo que existe. Um diretório também passa nessa conferência. **`import()` dinâmico não é conferido.** |

O que acontece com cada mudança planejada:

| mudança | resultado |
|---|---|
| Pastas novas dentro de `src/` (`src/data/`, `src/game/skills/`, `src/ui/hud/`) | **Funciona sem mudar nada.** São copiadas e os imports são conferidos. |
| Pasta nova na raiz (`/data`, `/css`) | **Não é copiada.** Um import JS para lá faz o build falhar, o que é bom porque o erro aparece. Já CSS, `fetch` ou `new URL` para lá dão 404 em `dist` sem nenhum aviso. |
| Mover ou renomear organicSprites, heroes, storage, inventory ou renderer | Os `import('../…')` da hud (hud.js:2439–2451) continuam passando no build. Em execução viram `null` e a hud cai em cópias de reserva dos dados (DEFAULT_HEROES etc.), também sem aviso. **Precisa corrigir à mão.** |
| Mover `assets.js` para outra profundidade de pasta | A raiz calculada por `MODULE_ROOT_URL` muda e o manifest dá 404. O main só faz `console.warn` (main.js:59), e o jogo roda sem sprites, sem aviso. |
| Dividir o CSS | Só `styles.css` é tratado. Um `<link>` extra para um CSS na raiz não é copiado nem conferido, e dá 404 sem aviso. Opções: **(a)** partes em `src/styles/*.css` e `@import` no topo de `styles.css`. Funciona em `dist` e na raiz sem mudar o build, mas as partes não são minificadas. **(b)** Mudar o build para concatenar uma lista ordenada de arquivos em `dist/styles.css`. Nas duas, a ordem da cascata tem que ser mantida: a última seção, "Phase 7", sobrescreve regras das anteriores. |
| Dados em `.json` com `import … with {type:'json'}` | O build aceita, mas é mais simples manter os dados como módulos `.js` com `export const`. |

## 10. Pontos de corte (onde já dá para separar)

1. **Tabelas de dados para `src/data/`.** Ninguém as altera, então mover não muda comportamento.

   | arquivo | tabela | linhas |
   |---|---|---|
   | upgrades | UPGRADE_POOL + MASTERY_BRANCHES | 621 |
   | inventory | GEAR_POOL, QUEST_CHAIN, ofertas, ENCHANT, FARM | 753 |
   | heroes | HEROES | 371 |
   | organicSprites | CLASS_PRESETS, meta dos modelos | 374 |
   | renderer | cores e GEAR | 292 |
   | skills | PALETTE_MAPS | 237 |
   | dungeons | DUNGEON_DEFS | 232 |
   | arena | BIOMES | 185 |
   | overworld | OVERWORLD_REGIONS | 107 |
   | music | THEMES | 88 |
   | audio | CUE_MAP | 75 |

   Cuidado: GEAR_POOL, PALETTE_MAPS e BOSS_PALETTES são calculados ao carregar e precisam levar junto a função que os monta.
2. **skills.js por herói.** `updatePlayerAction` tem 2486 linhas e são **43 blocos `if (act.id === '…') {…; return}` independentes**: todos terminam em `return` e nenhum id se repete. Então dá para trocar por um mapa de handlers sem depender da ordem. As funções `startKnight*`, `startMage*`, `startRanger*`, `startPaladin*`, `startNecro*` e `startCleric*` já têm o herói no nome. O núcleo compartilhado (dano, status, efeitos, ângulo, getCombatWorld) vai para um `core`.
3. **monsters.js:**
   - as funções `makeX` (linhas 287–980) viram um arquivo de tipos de monstro;
   - as `executeX` (linhas 3697–4150) viram um arquivo de ataques;
   - `updateMonsterAI` tem blocos por tipo de monstro (skull, ghost, slime, skeleton/mimic, archer, summoner, cultist), cada um terminando em `return`.
4. **renderer.js:** são 81 funções de desenho que dependem só dos argumentos. Agrupam por prefixo:
   - equipamento e acessórios dos heróis: linhas 565–2158;
   - pilares e destrutíveis;
   - telegraph e mira;
   - clima e tint de ambiente;
   - minimapa: linhas 4131–4404.

   Só os caches precisam ir junto das funções que os usam.
5. **hud.js, linhas 1–2050:** ajudantes e dados no nível do módulo, sem estado guardado. Por exemplo `renderBlacksmithPanelHtml`.
6. **Contratos que já estão limpos:**
   - main para hud: `updateState(snapshot)` mais 33 callbacks `onX`;
   - main para renderer: um objeto de estado por frame;
   - storage, camera, input, gamepad, audio e music já são pequenos e coesos.
7. **overworld.js:** buildTerrainLayout, buildWaterAndBridgeOverlays, buildOverworldContent (863 linhas, quase só conteúdo) e bakeOverworldBuffer já são funções separadas.
8. **arena.js tem cerca de 550 linhas mortas** (createArena e tudo que só ela usa). Isso foi medido. A explicação de que é um modo de arena antigo é uma suposição minha; confirme antes de apagar.

## 11. Nós (onde dividir é difícil, e por quê)

1. **`createHUD`: 3491 linhas, 48 variáveis `let`, 69 funções internas, 47 dessas variáveis alteradas por funções internas.**
   - Variáveis mais compartilhadas (funções que usam / que escrevem): selectedHeroId (14/5), capturingXboxAction (9/5), externalOrganicMod (7), selectedVisualStyle (6/4), currentGamepadBinds (6/4), lastXboxCaptureFeedback (6/5).
   - Dividir exige um objeto `hudState` explícito, mais um objeto `dom` com as referências dos 175 ids.
   - A hud tem cópias próprias de dados de outros módulos: DEFAULT_HEROES (334 linhas, cópia de HEROES), ORGANIC_MODEL_IDS e meta dos modelos, DEFAULT_MOUSE_BINDS e as reservas de gamepad. ENCHANT_ELEMENTS e VALID_VISUAL_STYLES têm texto diferente dos originais.
   - Trocar os imports dinâmicos por estáticos provavelmente muda o primeiro render: hoje os módulos externos ficam `null` até a promise resolver. Isso é suposição, não medi.
2. **`boot()` no main.js: 1682 linhas, 29 variáveis `let` (28 alteradas por funções internas).**
   - `player` é usado por 44 funções internas; `mode` por 25, com 13 escrevendo.
   - O `combatCtx` (linha 311) usa `hud`, que só é declarado na linha 911. Funciona porque os métodos rodam depois; se o código for movido sem cuidado, vira erro de variável usada antes de ser declarada.
3. **`player` e monstros sem contrato.** São muitos campos escritos por 4 a 7 módulos, sem setters. Regras como `hp ≤ maxHp` estão espalhadas pelo código. O renderer lê os dois pelo formato genérico `d.*`.
4. **Funções de retorno guardadas nas entidades.** skills cria funções como `pr.onHit = (target, c) => …` e `update(dt)` com `this`, e o monsters as chama passando o ctx como `c`/`cc` (os `fn` dos timedEvents). Essas funções capturam o `player` e ajudantes de skills, então quem mover esse código precisa levar os imports junto. Além disso:
   - `getCombatWorld(ctx)` aceita tanto o ctx quanto o próprio manager (`ctx?.monsterManager || ctx`);
   - `{...ctx, player}` em monsters.js:2199 tira uma cópia dos getters naquele momento.
5. **`manager.update` tem 936 linhas** e `updateMonsterAI` tem 778, com cerca de 300 linhas de preparação compartilhada antes dos blocos por tipo de monstro.
6. **Contadores e sementes estão espalhados em 5 arquivos.** Ao dividir um arquivo, o contador precisa ficar num único módulo; duplicar muda a sequência visual e pode repetir IDs. Há também uma colisão de nome: `nextSeed` é um número em skills e uma função em inventory e upgrades.
7. **O mesmo nome de topo declarado em vários arquivos:**
   - Iguais (seguro unificar): resolveCirclePush, SOLID_NONE, SOLID_WALL, STEEL_HEX, YAW_STEPS, MAX_STASH_SIZE.
   - Com texto diferente (comparar antes de unificar): snapYaw, YAW_STEP (4 cópias), BAYER (4), resolveRectPush, resolveSkin, DEFAULT_MOUSE_BINDS, ENCHANT_ELEMENTS.
8. **Dois caminhos frágeis que o build não pega:** o `import.meta.url` de assets.js e os `import()` da hud (detalhados na seção 9).

O que não ficou coberto: o script não acompanha apelidos (`const act = player.action`, o `d` do renderer). Por isso os mapas de `player` e monstro são um piso, não uma contagem completa.

## Anexo B — plano e revisão de cada grupo

### skills — /Users/rheavictor/Code/apps/genesis-rpg/src/game/skills.js, /Users/rheavictor/Code/apps/genesis-rpg/src/game/heroes.js, /Users/rheavictor/Code/apps/genesis-rpg/src/game/monsters.js, /Users/rheavictor/Code/apps/genesis-rpg/scripts/build.mjs, /Users/rheavictor/Code/apps/genesis-rpg/mockups/necromancer-cleric-data.js

Hoje src/game/skills.js tem 6357 linhas (não 6435). Ele mistura 8 coisas num único módulo: (1) 68 imports, sendo 66 namespaces de FX do pixelfx; (2) tabelas de dados (PALETTE_MAPS, com 237 linhas e paletas de heróis E de monstros, DEFENSE_POSES, VOID_PAL/PLAGUE_PAL); (3) helpers de contexto e mundo (getCombatWorld, yaw, limites, spawnWorldFx, texto flutuante); (4) o núcleo de combate (applyDamageToMonster com 302 linhas, status, hit-box, cadeia de raio, poça de fogo, projéteis); (5) defesa, parry e reflexo; (6) companheiro; (7) 48 funções start* dos 6 heróis; (8) updatePlayerAction, uma única função de 2486 linhas (3360-5845) com 43 blocos `if (act.id === ...)`, um por skill, todos misturados entre heróis. startPlayerAction (1828-2121) junta blink, guarda e o roteamento de skills em cadeias if/else por herói.

Forma-alvo: skills.js vira uma fachada de 12 linhas com `export { ... } from` explícitos, os mesmos 41 nomes públicos de hoje, então heroes.js e monsters.js não mudam. O código vai para src/game/skills/, em 3 camadas sem ciclos:
- dados: palettes.js
- núcleo: world.js, actors.js, aim.js, status.js, damage.js, projectiles.js, defense.js, mobility.js, companion.js
- heróis: heroes/knight.js, knightMasteries.js, mage.js, mageMasteries.js, ranger.js, rangerMasteries.js, paladin.js, paladinEffects.js, necromancer.js, cleric.js
- roteamento: actions.js e, num passo posterior separado, kits.js com as tabelas HERO_KITS/ACTION_UPDATERS.

Cada skill fica com start+update juntos no arquivo do herói. Os 23 módulos ficam entre 75 e 562 linhas.

O plano foi validado na prática, numa CÓPIA do projeto no scratchpad. O projeto real não foi tocado.
- Um codemod (split.mjs) gerou as fases core, full e tabelas.
- Um golden-master determinístico (golden.mjs) roda 78 cenários: 6 heróis × teclas 1-5/atk/def, as 24 maestrias, parry com projétil inimigo e mira com mouse. Ele faz 150 frames por cenário, registrando pose, estado do player, monstros, FX (nome do módulo e seed), projéteis, sfx/shake/hitstop e defesa. O resultado deu hash IDÊNTICO ao original nas três fases. Um teste de mutação (knockback 105→106) foi detectado.
- cycles.mjs: 0 ciclos antes e depois.
- npm run build passou.
- O jogo abriu no Chrome headless (agent-browser) sem erros, carregando os 23 módulos.

Ferramentas em /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/skills/: golden.mjs, cycles.mjs, split.mjs, scan.mjs, branches.mjs e freevars.mjs. Os inventários ficam em skills.txt e upa.txt nessa mesma pasta. split.mjs e os scanners usam espree/eslint-scope de /Users/rheavictor/Code/jullias-place/node_modules. golden.mjs e cycles.mjs só precisam de node.

Observação operacional desta análise: para parar os 2 servidores de teste usei `pkill -f scripts/serve.mjs`. Isso também teria parado qualquer outro `node scripts/serve.mjs` que estivesse rodando na máquina (por exemplo, o servidor da porta 8080). Não conferi se havia algum antes.

**Módulos propostos:**
- `src/game/skills/palettes.js` (~277 linhas): Dados de cor: paletas de heróis e monstros e o builder de Map de remapeamento.
- `src/game/skills/world.js` (~185 linhas): Acesso ao contexto de combate, seed de FX (único estado mutável), yaw, limites do mundo, spawn de FX de mundo e texto flutuante.
- `src/game/skills/actors.js` (~183 linhas): Construção de atores pixelfx a partir de poses, limpeza de pose e tabelas de pose (defesa/dano).
- `src/game/skills/aim.js` (~145 linhas): Mira do jogador: vetor de mira, auto-alvo, ponto alvo de skills de área, ângulo de FX/projétil.
- `src/game/skills/status.js` (~135 linhas): Aplicar e limpar status em monstros (freeze, burn, curse...) e a skin de status.
- `src/game/skills/damage.js` (~514 linhas): Núcleo de dano: applyDamageToMonster, hit-box contra monstros e destrutíveis, cadeia de raio, poça de fogo. applyDamageToMonster e triggerChainArc ficam juntos porque se chamam mutuamente.
- `src/game/skills/projectiles.js` (~187 linhas): Projéteis disparados pelo jogador (bolt, fireball, flecha, caveira, raio radiante): voo, colisão e impacto.
- `src/game/skills/defense.js` (~562 linhas): Guarda, parry, reflexo de projéteis, bônus de parry do paladino, resolução de dano recebido em defesa e entrada na postura de guarda (extraída de startPlayerAction).
- `src/game/skills/mobility.js` (~166 linhas): Sprint e blink/evasão (mage, ranger, necromancer, cleric), extraído de startPlayerAction.
- `src/game/skills/companion.js` (~229 linhas): Criação e atualização do companheiro do herói.
- `src/game/skills/heroes/knight.js` (~413 linhas): Kit base do Knight: start + update de sword-slash, blade-combo, dash-strike e ground-pound.
- `src/game/skills/heroes/knightMasteries.js` (~358 linhas): Maestrias do Knight: holy-smite, seismic-tremor, storm-dash e blood-cleave (start + update).
- `src/game/skills/heroes/mage.js` (~270 linhas): Kit base do Mage: arcane-bolt, fireball, frost-nova e lightning-call.
- `src/game/skills/heroes/mageMasteries.js` (~343 linhas): Maestrias do Mage: fire-tornado, meteor-call, blizzard-vortex e shatter-lance.
- `src/game/skills/heroes/ranger.js` (~327 linhas): Kit base do Ranger: quick-shot, dagger-flurry, arrow-volley e starfall-barrage.
- `src/game/skills/heroes/rangerMasteries.js` (~307 linhas): Maestrias do Ranger: venom-rain, piercing-nova, shadow-reap e frost-fangs.
- `src/game/skills/heroes/paladinEffects.js` (~204 linhas): Efeitos persistentes do Paladin: zona de consagração e martelos abençoados (usados por paladin.js, inclusive pela maestria archangel-descent).
- `src/game/skills/heroes/paladin.js` (~467 linhas): Kit completo do Paladin (as maestrias de martelo são variantes de startPaladinBlessedHammers): start + update.
- `src/game/skills/heroes/necromancer.js` (~558 linhas): Kit completo do Necromancer (hex-detonation e lich-reaper-form são variantes de start).
- `src/game/skills/heroes/cleric.js` (~511 linhas): Kit completo do Cleric (solar-constellation-bow e prism-halo-beam são variantes de startClericSolarPiercer).
- `src/game/skills/actions.js` (~216 linhas): Roteamento: startPlayerAction (def -> tryStartBlink/enterGuardStance; básico; skills 3-5 por herói/maestria) e updatePlayerAction (act.id -> updateX). No passo 1 continua com as cadeias if; no passo de tabelas cai para cerca de 75 linhas.
- `src/game/skills/kits.js` (~147 linhas): PASSO POSTERIOR E SEPARADO: tabelas de dados HERO_KITS (basic, masteries: Map, slots: Map por herói; id desconhecido cai no mage) e ACTION_UPDATERS (Map act.id -> updateX, com hex-sigil/hex-detonation e soul-harvest/lich-reaper-form apontando para a mesma função). Substitui as cadeias if/else.

**Estado compartilhado:** 1) Estado mutável de módulo: existe UM só, `let nextSeed = 100` (linha 101), alterado apenas por `seed()` (linha 102), que gera o seed de cada createFx. - Ele vai para world.js junto com seed(). Só `seed` é exportado; nextSeed nunca é exportado nem duplicado. - Todos os módulos importam `seed` de './world.js' (ou '../world.js'). Como módulo ES é instância única por URL, o contador é o mesmo e a sequência de seeds é idêntica enquanto a ordem das chamadas não mudar. O golden registra o seed de cada FX e confirmou isso. - upgrades.js tem o seu próprio nextSeed, separado, e não é afetado. 2) Constantes avaliadas no import (sem mutação, mas sensíveis à ordem de avaliação): - PALETTE_MAPS chama createPaletteMap, que lê STEEL_HEX. Os três ficam juntos em palettes.js, que só importa do vendor. - DEFENSE_POSES faz spread de READY e HURT_POSE_TRACK lê hitFlashMod.act.poses. Ficam em actors.js, que importa esses dois direto do vendor. - YAW_STEP depende de YAW_STEPS (mesmo arquivo). - SILENT_STATUS_FX fica em status.js. 3) Closures grandes: - updatePlayerAction (3360-5845) só fecha sobre `player`, `dt`, `ctx` (parâmetros) e `act` (const act = player.action, 595 leituras, nunca reatribuído). Medido com eslint-scope. - Os 43 ramos `if (act.id === ...)` terminam todos em return e nenhum reatribui act.id. Por isso cada ramo vira `export function updateX(player, dt, ctx, act)` com o corpo verbatim, sem precisar de objeto ctx extra, e a ordem dos ramos não importa (o que permite trocar por Map). - startPlayerAction: - O bloco blink (1833-1965) lê só player, input e ctx e vira `tryStartBlink(player, input, ctx)`, que devolve true se teleportou e false se deve cair na guarda. - O bloco guarda (1967-2028) lê só player e ctx e vira `enterGuardStance(player, ctx)`, devolvendo o mesmo true/false. - O roteamento (2031-2120) usa os locais norm, slot e activeId e fica em actions.js. 4) Estado de jogo: não há globais. Tudo chega explicitamente por `player` (objeto mutável do herói: action, fxList, resource, yaw...) e por `ctx`: monsterManager/monsters/projectiles/worldFx/floatingTexts, camera.zScale, sceneManager/scene/arena (clampPos, isWallBlocked), playSfx, addShake, addHitstop, showBanner. getCombatWorld(ctx) é o ponto único de acesso às listas do mundo. As funções movidas mantêm exatamente as mesmas assinaturas. 5) Math.random é usado em 4 pontos (jitter do texto flutuante 572/575, crit 1353, stormConduit 1549). Não muda com a refatoração; o golden o substitui por um PRNG com seed fixo.

**Riscos:**
- TDZ/ordem de avaliação: um módulo com constante calculada no import (PALETTE_MAPS, DEFENSE_POSES, HURT_POSE_TRACK) passa a ler algo de um módulo que ainda não foi avaliado, por causa de um ciclo. O resultado é ReferenceError no boot. → STEEL_HEX, createPaletteMap e PALETTE_MAPS ficam juntos em palettes.js, que só importa do vendor. actors.js importa READY e hitFlashMod direto do vendor. Rodar cycles.mjs a cada passo: tem que dar 'no cycles', como no original e no dry-run.
- Ciclo de import: applyDamageToMonster <-> triggerChainArc se chamam mutuamente, e algum submódulo pode importar '../skills.js' (a fachada), o que fecharia um ciclo com heroes.js/monsters.js. → As duas funções ficam no mesmo arquivo (damage.js). Regra fixa: nada dentro de src/game/skills/** importa '../skills.js', 'skills.js' ou heroes/actions; o núcleo nunca importa heroes/; heroes/ só importa o núcleo e paladinEffects. Conferir com cycles.mjs.
- A fachada com `export *` de vários módulos esconde nomes duplicados (binding ambíguo) e quebra o link no navegador com SyntaxError só quando o nome é importado. → Usar só `export { a, b } from './skills/x.js'` explícitos, exatamente com os 41 nomes públicos atuais mais STAND e READY. Conferir com node: as chaves de `import('./src/game/skills.js')` são iguais antes e depois.
- scripts/build.mjs não acusa named import inexistente (só checa se o arquivo do import relativo existe e roda node --check). Um `import { x }` de algo que não é exportado passa no build e quebra no navegador. → O golden.mjs importa skills.js e heroes.js no Node, o que faz o link de todo o grafo e falha com SyntaxError se faltar export. Também importar monsters.js, sceneManager.js e hud.js no Node (funciona, testado). A nova pasta src/game/skills/ e a subpasta heroes/ são copiadas automaticamente (cpSync recursivo de src/), sem mudar o build.
- Na extração dos ramos de updatePlayerAction: um ramo que não retornasse cairia nos ifs seguintes, e um ramo que trocasse act.id poderia casar com outro if no mesmo frame. Ao virar função, o comportamento mudaria. → Verificado por AST (branches.mjs): os 43 ramos terminam em return e nenhum atribui act.id. Se alguém editar um ramo antes da extração, rodar branches.mjs de novo. O golden com 78 cenários deu idêntico após a extração.
- Na troca das cadeias if por tabela (passo posterior): uma chave tipo 'constructor' casaria com Object.prototype, e um herói desconhecido deixaria de cair no kit do mage. → Usar Map para masteries/slots/ACTION_UPDATERS e `Object.hasOwn(HERO_KITS, player.id) ? ... : HERO_KITS.mage` (implementado e validado no dry-run, com golden idêntico). Fazer isso num passo separado, depois de toda a quebra move-only.
- Duplicar seed() ou o contador em mais de um arquivo muda a sequência de seeds dos FX, com diferença visual sutil. → seed vive só em world.js. O golden registra o seed e o nome do módulo de cada FX do player e do mundo, então qualquer desvio aparece no diff.
- O projeto não é repositório git: não há ponto de rollback se um passo der errado. → Passo 0: com o OK do dono, `git init` e commit do estado atual (`chore: checkpoint before skills.js split`), e depois um commit por passo verde. Sem git, no mínimo uma cópia da pasta src/ antes de cada passo.
- Outras frentes do mesmo workflow (heroes.js, monsters.js, hud.js...) podem editar ou importar skills.js ao mesmo tempo e gerar conflito de edição. → A fachada mantém os 41 nomes, então os chamadores não mudam. Serializar: ninguém edita skills.js enquanto ele está sendo cortado, e os outros escopos continuam importando './skills.js'.
- O golden usa ctx e monstros falsos. Não cobre desenho dos FX, IA real dos monstros reagindo a knockback/status, o caminho isWallBlocked do blink nem o clamp de cenas reais do overworld/dungeon. → Smoke manual por passo: npm run build e npm start, abrir http://127.0.0.1:8080, console sem erros, trocar para o herói afetado e usar 1/2/3/4/5 perto de inimigos (num dungeon, para o blink bater em parede). O dry-run abriu o jogo no Chrome headless sem erros.
- Comentários de seção soltos ('// ---- Ranger Attacks & Skills' em 2136, '// ---- Player action state machine' em 1826, '// ---- Phase 7 Mastery Handlers' em 4021-4022) se perdem ou ficam órfãos no corte por linhas. → Recolocar à mão no topo do arquivo de destino (cosmético, sem efeito no golden). JSDoc colado à declaração vai junto (o codemod anexa comentários contíguos).
- mockups/necromancer-cleric-data.js (linhas 774-776) cita 'src/game/skills.js' como local do Solar Piercer; a documentação do mockup fica desatualizada. → No passo de limpeza, trocar o texto para src/game/skills/heroes/cleric.js (só texto, sem efeito no jogo).

<details><summary>Revisão</summary>

**Veredito: o plano se sustenta, com correções.** A divisão está certa. O que precisa mudar são os critérios de verificação dos passos e alguns números do plano.

Conferi com scripts (somente leitura no projeto) e está tudo certo nestes pontos:
- **Declarações:** as 100 declarações de topo estão todas atribuídas a um módulo. As faixas de linha batem com as declarações reais.
- **Imports de cada módulo:** batem exatamente com as variáveis livres. São 0 faltando e 0 sobrando, contando os 43 ramos de `updatePlayerAction`, o bloco de blink (1833-1965) e o de guarda (1967-2028).
- **Os 43 ramos:** todos terminam em `return` e nenhum escreve em `player`, `dt`, `ctx` ou `act`. O único `this` está num método de objeto (orbit skulls).
- **Ciclos:** o grafo do plano não tem ciclos.
- **Ordem de avaliação:** `upgrades.js`, `arena.js` e `camera.js` só têm declarações no topo, então mudar a ordem de avaliação não tem efeito.
- **Caminhos relativos:** `skills.js` não usa `import.meta` nem `new URL`, então descer um nível de pasta é seguro.
- **Fachada:** os únicos importadores são `heroes.js` e `monsters.js`. As chaves exportadas pela fachada são iguais às do original, e os dois linkam no Node.
- **Dry-run projC:** 0 identificadores sem resolução, e as 141 declarações e ramos são cópia literal.

## Correções

1. **Golden: cobre só 79% de `skills.js`, e um import faltando passa.**
   - Problema: medi a cobertura com o V8. 1262 das 5985 linhas nunca rodam. `spawnMageProjectile` tem 139 de 174 linhas sem rodar, `applyDamageToMonster` 130 de 270, `updatePlayerCompanion` 111 de 122, `spawnBlessedHammers` 87 de 130 e `reflectProjectile` 60 de 102. `spawnScorchedPool`, `setPlayerSprint`, `clearMonsterStatus`, `stopPlayerDefense` e `turnTowardYaw` nunca rodam. O ramo `paladin-sunblade` (4731-4783) também nunca roda, porque o golden não define `weaponStance = 'sword_shield'`.
   - Teste: tirei `spawnScorchedPool` do import de `projectiles.js` numa cópia do projC. O golden deu IDÊNTICO.
   - Correção: em cada passo, rodar dois testes estáticos como bloqueio. `undef.mjs` lista identificadores sem declaração, ou seja, imports faltando. `verbatim.mjs` confere que todo corpo movido é idêntico ao original, ignorando espaços e comentários. Os dois passam no projC, e o `undef.mjs` pegou a mutação. Também acrescentar um cenário de paladino com `sword_shield`.

2. **Golden: não registra os FX como o plano diz.**
   - Problema: o `snap` é aplicado duas vezes, e o tratamento especial da chave `fx` estraga o resultado já processado.
     - `player.fxList` vira sempre `["?",null,null,null]`.
     - Os `worldFx` perdem o nome e o seed.
     - O `fxList` e o `statusesMap` dos monstros viram `[deep]`.
   - Teste: listas de FX diferentes produziram a mesma serialização (`snaptest.mjs`). Uma mudança no número de seeds só aparece de forma indireta, no seed do companheiro do cenário seguinte. Uma troca na ordem dos seeds dentro de um cenário passa sem ser vista.
   - Correção: tirar os `snap()` internos, ou pré-mapear assim: `fx: player.fxList.map(e => [e.tag, e.fx?.meta?.name, e.fx?.options?.seed])`. Depois, regravar o baseline a partir do original.

3. **Fachada: as chaves são conferidas só no passo 10.**
   - Problema: o golden não importa `monsters.js`. Os nomes usados só por ele podem sumir da fachada e o golden continua idêntico: `VOID_PAL`, `buildBoxActor`, `createPaletteMap`, `applyDamageToMonster`, `emitSfx`, `getWorldBounds`, `getZScale` e `spawnWorldFx`. Os passos 1-3 movem justamente esses nomes.
   - Teste: tirei `buildBoxActor` da fachada do projC. O golden deu idêntico. O `keys.mjs` falhou com `SyntaxError`.
   - Correção: rodar `keys.mjs` em todo passo. Ele importa `skills.js`, `monsters.js` e `heroes.js` e compara as 39 chaves.

4. **`npm run build` não confere a sintaxe dos módulos novos (bug que já existia).**
   - Problema: `build.mjs:383` chama `node --check` com 64 arquivos de uma vez, mas o `node --check` só confere o primeiro. Os outros viram argumentos do script. Testei: `node --check good.mjs bad.mjs` termina com exit 0.
   - Correção: não contar o build como verificação de sintaxe. Usar o import pelo Node (`keys.mjs`) e/ou `for f in …; do node --check "$f"; done`.

5. **Contagens do plano.**
   - São 39 chaves (37 nomes próprios mais `STAND` e `READY`), não 41.
   - São 64 namespaces `*Mod`, não 66.
   - `arcaneOrbMod` (linha 65) não é usado e não vai para nenhum módulo, então some sem aviso. Registrar como removido. Não tem efeito colateral: o topo dos FX do vendor só tem declarações.

6. **Passo 10: mistura a única reestruturação que não é cópia literal com a mudança de arquivo.**
   - Problema: extrair `tryStartBlink` e `enterGuardStance` muda a estrutura do código. Mover `startPlayerAction` e `updatePlayerAction` para `actions.js` e criar a fachada é só mover.
   - Correção: dividir em dois.
     - 10a: extrair os dois blocos dentro do próprio `skills.js` e rodar o golden. O blink só tem um `return true` (linha 1963), então acrescentar `return false;` está correto.
     - 10b: mover para `actions.js` e criar a fachada.

7. **Passos 4-9 não são independentes.**
   - Problema: todos editam o cabeçalho de imports, `startPlayerAction` e `updatePlayerAction` de `skills.js`. O dry-run só montou 3 estados: os passos 1-3 juntos, 4-10 juntos e o 11. Nenhum estado intermediário passo a passo foi testado.
   - Correção: executar em sequência, um agente só. Usar como bloqueio por passo: `undef` + `verbatim` + `keys` + golden + `cycles`.

8. **Smoke test.**
   - Problema: `npm start` usa a porta 8080, e o `pkill -f scripts/serve.mjs` pode matar o servidor do dono.
   - Correção: rodar `PORT=<livre> node scripts/serve.mjs` em background e encerrar pelo PID. Abrir no agent-browser headless com `AGENT_BROWSER_SESSION` único e fechar no fim.

9. **Passo 0 e tag.**
   - Problema: não existe `.gitignore`, então o `git init` com commit levaria o `dist/` junto.
   - Correção: criar o `.gitignore` com `dist/` antes do primeiro commit. Para a tag no fim, subir a versão do `package.json` (hoje 1.0.0) no mesmo commit, e a tag `v<versão>` tem que bater com ela.

10. **Ferramentas no scratchpad.**
    - Problema: um reboot pode apagar o scratchpad.
    - Correção: antes do passo 1, copiar `golden.mjs`, `cycles.mjs` e `keys.mjs` (só precisam de node) para `scripts/dev/`. O build só copia `src/`, então isso não vai para o `dist/`. `split.mjs`, `undef.mjs` e `verbatim.mjs` dependem do espree de `/Users/rheavictor/Code/jullias-place/node_modules`: deixar essa dependência escrita.

11. **Ajustes menores.**
    - O JSDoc das linhas 103-105 ("Build a Map<uint32, uint32>…") documenta `createPaletteMap`, não `VOID_PAL`. Colocar acima de `createPaletteMap`.
    - `src/game/skills/heroes/` e `src/game/heroes.js` usam o mesmo nome, o que confunde quem busca por "heroes". Considerar `skills/classes/`.
    - No passo 12, podar exports só da fachada. Nos submódulos, vários são usados por outros módulos (por exemplo `getCombatWorld`).

Os scripts estão em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-skills/`: `check.mjs` com `plan.mjs` (imports do plano contra variáveis livres), `undef.mjs`, `verbatim.mjs`, `keys.mjs`, `cov.mjs`, `covfn.mjs`, `covbranch.mjs`, `snaptest.mjs` e `toplevel.mjs`.

Não conferido: o jogo no navegador e o passo 11 (`kits.js`) além de ler o código do dry-run.

</details>

### hud — /Users/rheavictor/Code/apps/genesis-rpg/src/ui/hud.js, /Users/rheavictor/Code/apps/genesis-rpg/index.html, /Users/rheavictor/Code/apps/genesis-rpg/scripts/build.mjs, /Users/rheavictor/Code/apps/genesis-rpg/src/main.js, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/hud.snapshot.js, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/index.snapshot.html, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/inventory.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/inventory.json, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/inner-detail.txt, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/state-owners.txt, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/inventory-nested2.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/updateState2.json, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/proposal.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/plan.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/dryrun-phaseA.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/dryrun/src/ui/hud.js, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/verify-move.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/unresolved.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/buildcheck.mjs

ATENÇÃO: as faixas de linha valem para o snapshot de src/ui/hud.js com 5540 linhas, md5 41c297044e636cf8bf7ad1b743dbda53, tirado em 05/12 às 08:45. O enunciado falava em 5141 linhas. Durante a análise outra sessão editou hud.js (5141 para 5540, adicionando materiais de farm e bússola de quest), index.html (1343 para 1402) e mais 9 arquivos de src. Os passos citam símbolos. As linhas são do snapshot e precisam ser refeitas com inventory.mjs antes de cada passo.

O QUE ESTÁ MISTURADO HOJE: hud.js junta três camadas.
(1) Linhas 1-2048: 74 declarações de módulo (todas const ou function, nenhum código top-level com efeito, nenhum let de módulo). São tabelas de dados (DEFAULT_HEROES com 334 linhas, retratos SVG, binds mouse/Xbox, ofertas de NPC, labels de stat), utilitários e renderizadores puros de HTML (render*Html/Markup) que já não dependem do closure.
(2) createHUD (2050-5540, 3491 linhas) é um closure único com:
- 48 let;
- um objeto dom com 175 ids;
- um cache de diffing com 15 chaves;
- 70 funções internas, cobrindo 9 telas (título, seleção de herói, controles, menu, mapa, inventário, NPC, stash, upgrades);
- updateState com 667 linhas (diff por frame);
- 1 roteador de teclado (window keydown em capture);
- cerca de 55 blocos de wiring com listen().
hud.js não tem import estático. Só tem 5 import() dinâmicos em ensureExternalUiModules. Só main.js importa hud.js, e só createHUD.
(3) index.html (1402 linhas) é 100% estático. hud.js é o único consumidor dos ids, fora game-canvas e viewport-stage, que main.js usa. Tem 566 linhas de markup semente morto: #select-cards 472-968 e #select-model-cards 983-1050, que o JS sempre substitui via innerHTML.

FORMA-ALVO:
- hud.js vira uma fachada de cerca de 600-650 linhas, no mesmo caminho e com o mesmo export createHUD. O objeto retornado continua idêntico (35 chaves), então main.js não muda.
- Novo diretório src/ui/hud/ com:
  - 9 módulos de dados/markup puros (Fase A, só mover, byte-idêntico; já validado em dry run, sem ciclos);
  - domRefs.js (queryHudDom);
  - mapCanvas.js;
  - 9 painéis por tela, que levam junto o estado que só eles tocam (fábricas createXPanel(ctx));
  - src/ui/hud/update/ com 3 módulos de seções do updateState alinhados às regiões do index.html (hud-top-left, hud-top-center, bottom-row).
- index.html continua estático, que é a opção mais barata. Passos opcionais: remover as sementes mortas e anotar cada bloco com um comentário dizendo qual arquivo JS o controla.

**Módulos propostos:**
- `src/ui/hud/format.js` (~48 linhas): Utilitários puros de formatação/escape compartilhados por todo o HUD
- `src/ui/hud/portraits.js` (~164 linhas): Tabelas de SVG pixel-art de heróis e NPCs (só dados)
- `src/ui/hud/heroCatalog.js` (~334 linhas): Catálogo fallback dos 6 heróis usado pelo HUD (só dados; duplica parte de src/game/heroes.js, mas não fundir agora)
- `src/ui/hud/heroMeta.js` (~295 linhas): Modelos visuais e normalização de metadados de herói/slots
- `src/ui/hud/bindsConfig.js` (~102 linhas): Tabelas e normalização de binds de mouse e Xbox
- `src/ui/hud/selectMarkup.js` (~153 linhas): Renderizadores puros da tela de seleção (cards de classe e de modelo) + desenho do preview orgânico em canvas
- `src/ui/hud/hudMarkup.js` (~159 linhas): Renderizadores puros de HUD, mapa, upgrades e bússola de quest
- `src/ui/hud/itemMarkup.js` (~410 linhas): Tabelas de itens/materiais e renderizadores puros de inventário e stash
- `src/ui/hud/npcMarkup.js` (~397 linhas): Ofertas padrão e renderizadores puros dos painéis de NPC (forja/encantar/fundir, alquimista, comandante)
- `src/ui/hud/domRefs.js` (~185 linhas): Contrato único index.html -> JS: o mapa de 175 ids/seletores do HUD
- `src/ui/hud/mapCanvas.js` (~245 linhas): Rasterização do terreno do minimapa/world map num canvas offscreen
- `src/ui/hud/upgradePanel.js` (~90 linhas): Dock de cards de upgrade: estado, render, escolha e wiring
- `src/ui/hud/stashPanel.js` (~130 linhas): Modal do baú: estado, render com diff (cache.stashSig), abrir/fechar, wiring
- `src/ui/hud/inventoryPanel.js` (~140 linhas): Modal de inventário: render com diff (cache.invSig), materiais, abrir/fechar, wiring da mochila
- `src/ui/hud/npcPanel.js` (~300 linhas): Modal de NPC: 10 variáveis de estado (aba do ferreiro, seleções de encantar/fundir, ofertas), render, abrir/fechar, wiring e refresh vindo do snapshot
- `src/ui/hud/worldMapPanel.js` (~150 linhas): World map (abrir/fechar, regiões, fast travel) + seletor de torment/boss rush compartilhado com o título
- `src/ui/hud/controlsPanel.js` (~470 linhas): Modal de controles: binds de mouse, remapeamento e captura Xbox, status do gamepad, badges de mouse na action bar
- `src/ui/hud/menuPanel.js` (~105 linhas): Menu do jogo (abrir/fechar, mute, fullscreen, respawn, trocar herói) e sync do botão de mute
- `src/ui/hud/titleScreen.js` (~150 linhas): Tela de título: recordes, resumo de continue, iniciar, continuar, boss rush
- `src/ui/hud/heroSelect.js` (~430 linhas): Seleção de herói em 2 passos: estado de seleção, loop de preview em canvas, cards e wiring (passo opcional, o mais acoplado)
- `src/ui/hud/update/heroPanel.js` (~250 linhas): Seções do updateState da região hud-top-left: vitais, ouro/núcleos/pill de upgrades, quest tracker + bússola, badge de defesa, botão de stance
- `src/ui/hud/update/topCenter.js` (~300 linhas): Seções do updateState da região hud-top-center: zona/métricas de dungeon/kills, combo, boss HUD + target panel (diff por cache), env pills
- `src/ui/hud/update/bottomBar.js` (~190 linhas): Seções do updateState da região bottom-row: interact prompt, action bar (resolve + cooldowns), poções, sprint

**Estado compartilhado:** NÍVEL DE MÓDULO: não há let de módulo nem código top-level com efeito. São 74 declarações const/function, verificado por script: nenhuma linha solta fora de declaração. Os objetos (DEFAULT_HEROES etc.) nunca são reatribuídos. Por isso basta um import ESM comum, com live binding do mesmo objeto. Os inicializadores top-level (new Set(ORGANIC_MODEL_IDS), XBOX_ACTION_KEY_SET a partir de XBOX_ACTION_ROWS) dependem só do próprio módulo ou de imports sem ciclo, então a ordem de avaliação é segura. Validei com import em Node no dry run. CLOSURE DE createHUD: tudo o que sair do closure recebe estado só por um ctx explícito, montado em hud.js depois dos let e do cache. (a) Objetos nunca reatribuídos, passados por referência: - dom (const). Só propriedades de elementos são mutadas. - cache (const). Cada dono mexe só nas suas chaves: invSig no inventário; stashSig no stash; combo, bossStatusesKey e targetStatusesKey em update/topCenter; resourceLabel e upgradesKey em update/heroPanel; muted no menu; fullscreen em setFullscreenState; heroId, visualStyle, weaponStance, portraitSig, organicReadyRendered e biomeId no núcleo. - callbacks (objeto vindo de main.js). - actionSlots (array const). - listen. Os painéis registram só via ctx.listen, para destroy() continuar removendo tudo. (b) Estado com dono único: move como let dentro da fábrica do painel, sem renomear nada. - upgradePanel: activeUpgradeCards. - stashPanel: lastStashState, activeStashBag, activeStashVault. - inventoryPanel: activeBagItems. - npcPanel: lastNpcState, activeNpcRole, activeNpcOffers, activeNpcQuest, activeBlacksmithTab, bsSelectedTargetKey, bsSelectedElement, bsSelectedFuseIndices, activeEnchantCandidates, activeFuseBag. - worldMapPanel: activeMapCampfires, currentTormentLevel, currentUnlockedTorment, currentBossRushUnlocked. - controlsPanel: currentMouseBinds, activeControlsTab, currentGamepadBinds, currentGamepadStatus, capturingXboxAction, lastXboxCaptureFeedback. - titleScreen: lastSavedRun. - mapCanvas: terrainOffscreen. - heroSelect (passo opcional): selectedVisualStyle, cachedHeroesMeta, selectPreviewTimer, selectPreviewClock. Os acessos de fora a esse estado viram métodos extraídos do mesmo bloco, sem mudar a lógica: - updateState 4707-4717 vira npc.refreshNpcFromSnapshot; - loader 2480-2482 vira npc.rerenderNpcIfOpen; - keydown 4968-4979 vira controls.handleControlsEscape; - loader 2472-2475 vira controls.onStorageModReady; - updateState 4772-4785 vira controls.syncGamepadFromSnapshot; - showTitle grava cachedHeroesMeta via ctx.setCachedHeroesMeta (até o passo heroSelect). (c) Estado compartilhado entre painéis vira um único const shared = { lastInvState: null, latestMaterials: {...} } em hud.js (passo C0), passado por referência. Hoje ele está em 2266 e 2274. Os usos estão em 2478, 3511-3514, 3563, 3607-3609, 3635, 3639, 3736, 4263-4265, 4699 e 5124, e o analisador confirmou que nenhum deles é sombreado. (d) Núcleo que fica em hud.js: activeHeroMeta, activeSlotsMeta, activeVisualStyle, selectedHeroId e visualStyleByHero. - selectedHeroId é escrito por applyHeroTheme e setHeroMeta. Só sai no passo heroSelect, com setSelectedHeroId exportado. - visualStyleByHero nunca é reatribuído, só mutado. Vira const e vai por referência. - Também ficam os 5 external*Mod + externalModulesLoading (os painéis recebem getters como getInventoryMod: () => externalInventoryMod e getStorageMod), latestMinimapGuide, lastMinimapData, bannerTimer e comboPopTimer. - As seções do updateState recebem esses valores por parâmetro e devolvem só um escalar novo: resourceLabel, isDefending, o próximo guia, o timer do combo. Assim nenhum objeto é alocado por frame. (e) Chamadas cruzadas ("abrir um fecha os outros"): ctx.nav = { hideTitle, hideSelect, showSelect, closeMenu, closeMouseConfig, closeWorldMap, closeInventory, closeNpcModal, closeStashModal, hideUpgrades }. São delegators de uma linha em hud.js, declarados como function e portanto içados (hoisted), por exemplo: function closeInventory(n) { return inventoryPanel.closeInventory(n); }. Eles também mantêm o return {35 chaves} byte-idêntico. Só funcionam porque nenhum painel chama ctx/nav durante a própria construção. Nada roda no createHUD além de listen() e da chamada final applyMouseBadgesToActionBar() (5491), que vem depois de todos os painéis criados.

**Riscos:**
- Edição concorrente agora: hud.js passou de 5141 para 5540 linhas e index.html de 1343 para 1402 durante esta análise (mtime 05/12 08:45 e 08:41). renderer, skills, monsters, inventory, storage, heroes, upgrades, overworld e dungeons também foram tocados entre 08:40 e 08:45. As faixas de linha deste plano envelhecem rápido. → Congelar outras sessões antes do passo 0. Copiar de novo hud.js para hud.snapshot.js e rodar inventory.mjs para regenerar as faixas. Os passos citam símbolos e as linhas servem só de referência. Conferir o md5 antes de cada passo.
- O projeto não é repositório git e não tem testes. Não existe estado conhecido para rollback. → Passo 0: git init + commit local de checkpoint (a regra do dono já autoriza commits locais; se ele preferir, cp -R para backup). Depois, um commit local por passo validado.
- ensureExternalUiModules (2419-2514) usa import() dinâmico com caminhos relativos a src/ui/ ('../engine/organicSprites.js', '../game/heroes.js', '../game/storage.js', '../game/inventory.js', '../engine/renderer.js') e .catch(() => null). O build ignora import() (collectModuleSpecifiers zera stmtMode em 'import(') e a falha é silenciosa: o jogo cai nos fallbacks (SVG em vez de canvas, labels Xbox genéricos, lista de materiais padrão, minimapa sem renderer) sem nenhum erro no console. → ensureExternalUiModules fica em src/ui/hud.js, na mesma profundidade. Nenhum módulo em src/ui/hud/ faz import(). Smoke: na seleção, os cards de modelo mostram canvas animado. Na aba Network, os 5 módulos aparecem com 200.
- Import circular se algum painel importar de ../hud.js para pegar uma função do closure. → Regra: src/ui/hud/** importa só de src/ui/hud/**. O que vem do closure entra por ctx. O DAG da fase A (format <- portraits/heroCatalog <- heroMeta <- selectMarkup; itemMarkup <- npcMarkup) foi verificado sem ciclos com proposal.mjs. Rodar de novo ao adicionar painéis.
- TDZ e ordem de avaliação: os delegators içados referenciam const xPanel criado depois. domRefs.js com código top-level faria getElementById no import. O const renderMapCanvas precisa existir antes de qualquer chamada. → Nenhum painel chama ctx/nav na construção. queryHudDom() é função chamada dentro de createHUD, nunca const top-level. const renderMapCanvas = createMapCanvasRenderer() fica no lugar de let terrainOffscreen (2300). Módulos de src/ui/hud/ não têm código top-level com efeito (o check de link em Node falha se tiverem DOM). O boot pega o resto na hora.
- Referência órfã: depois de mover um let para um painel, um uso esquecido em hud.js só estoura quando aquele caminho roda. node --check, o build e o boot passam mesmo assim. → unresolved.mjs (scratch) em todo passo das fases B, C e D. Ele lista identificadores que não resolvem para nenhuma declaração nem global. Testado: acusa activeNpcRole em 3586, 3692, 4710 e 4713 quando a declaração é removida.
- O roteador de teclado é um único window keydown em capture (4927-5002), com stopImmediatePropagation e prioridade stash > npc > inventário > mapa > controles > menu > título. Separar por painel mudaria a ordem em relação ao input do jogo. → Mantê-lo como um listener só em hud.js. Só o ramo de controles (4968-4979) vira chamada a controls.handleControlsEscape().
- Ordem de registro de listeners ao mover o wiring para os painéis. → Verificado: cada par elemento/tipo tem exatamente 1 listener (61 chamadas listen()), então a ordem de despacho não muda. Os painéis usam ctx.listen, nunca addEventListener direto, senão destroy() vaza.
- O build só verifica se o arquivo do import estático existe, não se os exports nomeados existem. Um export faltando gera SyntaxError no link e derruba o jogo inteiro. → Check de link em Node a cada passo: node --input-type=module -e "const m=await import('/Users/rheavictor/Code/apps/genesis-rpg/src/ui/hud.js'); if(typeof m.createHUD!=='function') process.exit(1)". Funciona porque os módulos do HUD não tocam DOM no import, como o dry run mostrou.
- npm start serve dist/. Testar sem rebuild testa código velho. → npm run build antes de todo smoke. O build também roda node --check em todo JS de dist e verifica os imports estáticos.
- updateState roda por frame. Mudar a ordem das seções ou alocar objetos de retorno por frame altera efeitos e gera pressão de GC. → Chamar as seções na mesma ordem do original. rawCores é calculado em hud.js e passado adiante. Cada seção devolve só um escalar. O smoke dura 2-3 minutos de jogo e cobre cada região do HUD.
- index.html: parte do markup tem que ser estática (action bar data-action-slot 282-346 consultada no createHUD; botões data-torment-tier 393-396 e 1183-1186; os 175 ids do mapa dom, nenhum faltando hoje). As sementes 472-968 e 983-1050 só estão mortas porque main.js sempre passa HEROES (main.js 468, 480, 1265). → Não mover markup para JS ou template: exigiria criar DOM antes de queryHudDom() e, sem bundler, partials precisariam de fetch assíncrono. Remover as sementes é passo opcional, validado comparando o screenshot da seleção com o baseline.
- DEFAULT_HEROES no HUD duplica dados de src/game/heroes.js (HEROES). → Fora do escopo: só mover para heroCatalog.js. Unificar mudaria o comportamento de fallback.

<details><summary>Revisão</summary>

**Veredito: sólido com correções.** A cobertura do plano está completa e os símbolos e faixas estão certos. Os pontos abaixo quebram o jogo ou passam sem ser detectados se não forem corrigidos. Tudo o que está marcado (medido) saiu dos scripts em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-hud/`. Não rodei o jogo nem o navegador.

**O que conferi e está certo (medido)**
- As 74 declarações de módulo batem com as faixas do plano.
- Cada um dos 171 statements de createHUD tem exatamente um dono. Só se dividem os três previstos: ensureExternalUiModules, updateState e o keydown.
- As variáveis livres dos 9 módulos da Fase A e dos 13 módulos internos (verificadas com eslint-scope) batem com os imports e o ctx do plano, fora as exceções abaixo.
- Nenhum nome é sombreado.
- Locais do updateState que cruzam seções: só resourceLabel, rawCores, isDefending, shortRes, resolvedSlots e invChanged. Todos já estão nas assinaturas propostas.
- Há 61 listen() com pares elemento/tipo únicos.
- Só main.js importa createHUD.
- Os 179 seletores do dom existem no index.html atual.
- Não há ciclos nem cálculo entre módulos na hora do import.
- O dry run passa verify-move e unresolved.

**Correções**

1. **hud.js mudou de novo depois do snapshot (medido).** Agora tem 5543 linhas, md5 `01f381ad017d8569981fa2d16e5b05ad`, modificado às 08:55.
   - O que mudou:
     - `resolveFarmMaterialsList` ganhou `biomeHint` (2 linhas).
     - `renderMaterialsPillsHtml` mudou o tooltip.
     - No quest tracker dentro do createHUD, a linha 4299 virou 4302 e passou a aceitar `q.status === 'ready'`.
   - As linhas andam +2 depois da 690 e +3 depois da 752. O index.html não mudou.
   - **Problema:** `hud-index/dryrun/` está velho. Copiar esses arquivos desfaz as 3 mudanças, e verify-move não pega a da linha 4302 porque ignora o createHUD.
   - **Correção:** nunca copiar o dryrun; gerar de novo a partir do snapshot novo. Nos passos A1 a A3, exigir também que o createHUD fique byte-idêntico. No A4, exigir o mesmo, fora o literal do dom.

2. **CHECK (a) e a frase "o build roda node --check em todo JS" (medido).** `node --check a.js b.js` só verifica `a.js`. O build chama em lotes de 64 sobre 314 arquivos JS, então só 5 arquivos são verificados de fato.
   - **Correção:** rodar `node --check` em loop, um arquivo por vez. Tratar o check de link (b) como a verdadeira barreira de sintaxe e de exports.

3. **`createInventoryPanel` precisa devolver `renderInventoryContents`.** hud.js chama essa função na linha 2478 (loader) e na 4701 (updateState). Nesta última, o retorno booleano vira `invChanged`. O passo 9 não define o retorno.
   - **Correção:** retornar `{ renderInventoryContents, openInventory, closeInventory }`.

4. **Retorno de `createControlsPanel`.** `applyHeroTheme` fica em hud.js e chama `applyMouseBadgesToActionBar` (2769) e `renderMouseBindRows` (2771).
   - **Correção:** o retorno precisa incluir essas duas, as 7 funções da API (setMouseBinds, openMouseConfig, closeMouseConfig, setGamepadBinds, setGamepadStatus, isGamepadCapturing, applyCapturedGamepadButton) e as 3 extraídas (handleControlsEscape, onStorageModReady, syncGamepadFromSnapshot).

5. **Ponto cego das verificações (medido).** unresolved.mjs não enxerga `painel.metodo`, as chaves do ctx nem as chaves do nav.
   - Com delegators, um método esquecido só estoura em runtime. O caminho da linha 2478, por exemplo, só roda numa corrida de carregamento.
   - **Correção:** incluir no CHECK o `verify-hud/contract.mjs`, já testado. Ele cruza cada `xPanel.metodo` usado em hud.js com o `return {}` da fábrica, e cada chave desestruturada do ctx com o que hud.js passa.
   - Passar close*/hide* como chaves planas do ctx, e não dentro de `nav`, para que o contract.mjs cubra também essas chaves.

6. **Assinaturas que mudam mantendo o nome.**
   - `syncStanceButton(heroId, rawStance)` vira `(dom, cache, heroId, stance)`. Há dois pontos de chamada: 2742, em applyHeroTheme, que fica em hud.js, e 4801.
   - `resolveActionSlots(skills, isDefending)` ganha `activeSlotsMeta` como primeiro parâmetro. O ponto de chamada é a linha 4621.
   - Riscos:
     - Uma chamada não atualizada passa no unresolved e vira no-op silencioso: `'knight'.btnStance` é undefined, então a função retorna cedo.
     - Um wrapper com o mesmo nome dentro do closure sombreia o import e entra em recursão infinita, por frame.
   - **Correção:** exportar com nomes diferentes (por exemplo `renderStanceButton` e `resolveActionSlotsFor`) e manter wrappers com a assinatura original em hud.js. Ou renomear e atualizar as duas chamadas, e aí o unresolved acusa a que faltar.

7. **`handleControlsEscape`.** Deve conter só 4972-4977, o if/else interno. As linhas 4968-4971 (o is-open, preventDefault e stopImmediatePropagation) e o `return` da 4979 ficam no roteador. Se não ficarem, o evento cai nos ramos de menu e título.

8. **`onStorageModReady`.** A condição da linha 2472 usa `storageNewlyReady`, que é local do loader.
   - **Correção:** hud.js mantém `if (storageNewlyReady) controls.onStorageModReady()`, e o resto da condição vai para dentro da função.

9. **`cachedHeroesMeta` não é estado morto (medido).** O state-owners.txt diz que ninguém lê essa variável, e está errado: `showSelect` lê na linha 3949 (`heroesMeta || cachedHeroesMeta`), e o btnSwitchHero chama `showSelect()` sem argumentos (5487).
   - **Correção:** no C9, `setCachedHeroesMeta` precisa delegar para o heroSelect. Se não delegar, o título grava num lugar que ninguém lê e o Trocar Herói renderiza com null. O passo 17 (remover sementes) depende disso.

10. **TDZ no ctx.** O ctx só pode receber delegators içados, nunca o valor `xPanel.metodo`.
    - Exemplo de quebra: passar `worldMapPanel.syncTormentAndBossRushUi` para titleScreen ou topCenter. Se titleScreen for criado antes de worldMapPanel, dá ReferenceError no boot.
    - O mesmo vale para renderHeroPortrait e ensureExternalUiModules.

11. **Git com outra sessão editando (medido: não há .gitignore e dist/ tem 5,1 MB).**
    - `git add -A` por passo varre as edições da outra sessão para dentro dos commits do refactor.
    - `git reset --hard` apagaria o trabalho dela.
    - **Correção:**
      - Criar .gitignore com `dist/` e `.DS_Store`.
      - Por passo, fazer `git add src/ui/hud.js src/ui/hud index.html`.
      - Reverter só esses caminhos: `git restore --source=<commit> -- src/ui/hud.js src/ui/hud index.html`.

12. **Cache HTTP no smoke (medido).** O serve.mjs manda `Cache-Control: public, max-age=300` para JS. Depois de um rebuild na mesma sessão do navegador, o smoke pode testar módulos velhos por até 5 minutos.
    - **Correção:** fechar e reabrir a sessão do agent-browser a cada rebuild, ou usar uma sessão nova por passo. Confirmar com `performance.getEntriesByType('resource')` que o módulo novo foi baixado.

13. **Menores.**
    - O uso de `lastInvState` vai até a linha 3737, e o plano cita só 3736.
    - O inventário põe 5110-5113 e 5402-5409 em dois clusters. O proposed_modules está certo: essas linhas ficam em hud.js.
    - update/bottomBar importaria `shortResourceTag` sem usar, porque a linha 4620 fica no núcleo.
    - "Escolher por tecla" no passo 7 não exercita o upgradePanel: o HUD só escolhe por clique (linha 4922).

14. **Simplificação (opcional).** Fazer A1 a A3 num passo só. O dryrun-phaseA.mjs gera os 9 módulos de uma vez e o verify-move prova byte-identidade. O escalonamento exigiria editar plan.mjs a cada passo.

</details>

### renderer — /Users/rheavictor/Code/apps/genesis-rpg/src/engine/renderer.js, /Users/rheavictor/Code/apps/genesis-rpg/src/main.js, /Users/rheavictor/Code/apps/genesis-rpg/src/ui/hud.js, /Users/rheavictor/Code/apps/genesis-rpg/scripts/build.mjs, /Users/rheavictor/Code/apps/genesis-rpg/src/engine/organicSprites.js

Hoje o src/engine/renderer.js tem 5221 linhas. O número 4913 da tarefa está desatualizado, então todas as faixas abaixo valem para o arquivo de hoje. Ele mistura oito coisas: (1) cerca de 380 linhas de dados (paletas hex, GEAR, PIL_THEMES, WEATHER_COL, sets de sprite-id, glifos); (2) primitivas de pixel; (3) o rig posado blitPosed com cerca de 1.600 linhas de equipamento procedural (NPCs, armas de monstro e os 6 heróis); (4) objetos de mundo procedurais (pilar, destrutível, baú, santuário); (5) marcas no chão (telegraph, mira, veneno, sprint); (6) interativos (anel, prompt [E], badge, beacon); (7) ambiente, overlays, FX e minimapa; (8) createRenderer, com 817 linhas, cuja render() tem 745 linhas e faz 10 passes em sequência dentro de uma closure.

API pública: createRenderer (main.js:4), drawMinimap (hud.js:2451 por import() dinâmico, usado em hud.js:3398) e blitPosed (exportado, mas sem importador).

Forma-alvo: src/engine/render/ com 21 módulos de camada, mais render/gear/ (8) e render/passes/ (4). O renderer.js vira uma fachada de cerca de 139 linhas que re-exporta blitPosed e drawMinimap e mantém createRenderer como orquestrador curto.

MEDIDO num ensaio só na cópia em scratch (o repositório não foi tocado):
- O split completo em 26 arquivos (maior: 344 linhas, nenhum ciclo de import) passou em node --check arquivo a arquivo e no npm run build.
- Gerou exatamente o mesmo hash dourado do original: 836397fc33d473a115a9d139a1271ce37a7979cb2c1337e2a39f29037bcc0a3b, com exports blitPosed,createRenderer,drawMinimap. O hash cobre pixels de 6 renders, blitPosed e as chamadas de canvas do minimapa.
- Cada linha não vazia do original cai em exatamente um corte.

INFERIDO por análise estática, e reforçado pela cobertura medida do harness: o equipamento dos 6 heróis está inalcançável, cerca de 1.250 linhas (24% do arquivo). ORGANIC_HERO_IDS (organicSprites.js:109) contém os 6 ids, e blitPosed (2160-2168) desvia para renderOrganicHero antes de chegar em drawBack/FrontAttachments. Os ramos knight/paladin/mage/ranger/necromancer/cleric desses dois e de drawHandWeapon, mais 15 funções inteiras, nunca rodam. O plano isola isso em gear/legacyHero*.js; remover é decisão do dono (passo 7).

Ferramentas em scratch, todas só leitura sobre o projeto:
- /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/renderer/scan.mjs: inventário e leitura/escrita de closure.
- /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/renderer/plan.mjs: mapa de módulos, imports e detecção de ciclos.
- /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/renderer/golden.mjs: harness de hash.
- /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/renderer/gen.mjs e /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/renderer/genpasses.mjs: geradores do ensaio.
- Resultado para comparar: /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/renderer/copy/src/engine/.

Não fiz: boot no navegador, medição de performance e confirmação em runtime do código morto.

**Módulos propostos:**
- `src/engine/render/palette.js` (~317 linhas): Dados: todas as constantes de cor (hex -> uint32) e paletas de material (GEAR, PIL_THEMES, DESTR, WEATHER_COL, NPC_PALETTES etc.). Sem lógica.
- `src/engine/render/spriteTables.js` (~87 linhas): Dados: sets de sprite-id (chão plano, sem sombra), fps de animação automática, bitmaps de glifos de tecla/badge e offsets de contorno de texto.
- `src/engine/render/pixel.js` (~94 linhas): Primitivas de escrita no frame: pixel com dither Bayer, luz aditiva, glow radial, blend de telegraph, resolução de skin/tint e cor.
- `src/engine/render/sprites.js` (~242 linhas): Sprites de entidade (porta, frame animado, props de chão) e suas sombras elípticas.
- `src/engine/render/fxEntry.js` (~149 linhas): Desenho de entradas de FX PixelFX (camadas back/front, rotação 2D via frame em pool).
- `src/engine/render/overlays.js` (~198 linhas): Leituras desenhadas sobre o mundo: barras de HP/postura/stagger, texto flutuante de combate e upscale do frame de transição.
- `src/engine/render/environment.js` (~237 linhas): Camada de ambiente: preenchimento do fundo (tile grid / bgBuffer), fator noite/crepúsculo, tinta ambiente e partículas de clima.
- `src/engine/render/minimap.js` (~277 linhas): Minimapa em canvas 2D com seta-guia; dono do cache de módulo minimapTerrainCanvas.
- `src/engine/render/groundMarks.js` (~290 linhas): Marcas pintadas no plano do chão: telegraphs de ataque, cursor de mira, poças de veneno e rastro de sprint.
- `src/engine/render/interactables.js` (~279 linhas): Indicadores de interação: anel pulsante, prompt de tecla [E], badge de NPC, beacon de evento (chão e coluna), pickup especial (gear/core).
- `src/engine/render/worldObjects.js` (~300 linhas): Objetos de mundo procedurais com cache de sprite: pilares, destrutíveis, overlay do baú do stash e santuário do boss rush.
- `src/engine/render/companion.js` (~128 linhas): Desenho do companheiro flutuante do jogador.
- `src/engine/render/gear/gearCore.js` (~127 linhas): Núcleo do equipamento procedural: mapa de pixels de gear com contorno, tint, direção da arma e peças compartilhadas (capa, ombreira, escudos).
- `src/engine/render/gear/npcGear.js` (~79 linhas): Equipamento frontal dos NPCs (ferreiro, alquimista, comandante).
- `src/engine/render/gear/handWeapon.js` (~343 linhas): Arma na mão por tipo (npc_*, axe, staff vivos; ramos dos heróis inalcançáveis).
- `src/engine/render/gear/legacyHeroParts.js` (~260 linhas): LEGADO (inalcançável hoje): peças específicas dos heróis: aljava, arcos, halos, crânio, cálice/tomo, manga de warlock.
- `src/engine/render/gear/legacyHeroFrontA.js` (~344 linhas): LEGADO (inalcançável hoje): equipamento frontal de mage/warlock, ranger e paladin.
- `src/engine/render/gear/legacyHeroFrontB.js` (~224 linhas): LEGADO (inalcançável hoje): equipamento frontal de necromancer e cleric.
- `src/engine/render/gear/backAttachments.js` (~156 linhas): Despacho do equipamento atrás do corpo por attachment.
- `src/engine/render/gear/frontAttachments.js` (~144 linhas): Despacho do equipamento na frente do corpo por attachment.
- `src/engine/render/posedSprite.js` (~182 linhas): Ator posado: blitPosed (ghost, remap de paleta, skin, enrage, aura elemental) e desvio de heróis para renderOrganicHero; cache PAL_CACHE.
- `src/engine/render/passes/groundPass.js` (~248 linhas): Passes do chão: fundo, overlays planos (água/decals/traps/botões/veneno/props planos), sombras 2.5D, beacon de evento + anel de interação + telegraphs + mira.
- `src/engine/render/passes/drawList.js` (~150 linhas): Monta a draw list com frustum culling e Y-sort (wz, zBias, ordem de inserção).
- `src/engine/render/passes/drawItems.js` (~296 linhas): Desenha os itens ordenados por tipo (props, pilares, portas, baús, santuários, alavancas, destrutíveis, pickups, portal/worldFx, beacon, companheiro, NPC, jogador com ghosts, monstro com barras, projétil).
- `src/engine/render/passes/postPass.js` (~74 linhas): Pós-efeitos: tinta ambiente + clima + prompt [E], texto flutuante, overlay FX em tela e transição full-screen (devolve transFrame).

**Estado compartilhado:** Estado da closure de createRenderer (lido/escrito por função interna, medido com scan.mjs), e como cada um chega aos passes: - canvas (parâmetro): resize muta canvas.width/height. Fica no createRenderer. - ctx: resize lê ctx.imageSmoothingEnabled e chama createImageData; render chama putImageData (5198). Fica no orquestrador. - curFrameW: só resize escreve. É lido por inFrustum, pelo fundo (4481-4485), pela transição (5178) e pelo getter frameW. Vai como fc.curFrameW, uma cópia por frame (resize nunca roda no meio de um render). - curFrameH: nunca é reatribuído (é sempre FRAME_H). Vai como fc.curFrameH. - frame, bgSlice, imageData: só resize reatribui. frame e bgSlice vão em fc; imageData fica no orquestrador (composite e putImageData). - transFrame: única variável que persiste entre frames e é reatribuída dentro de render (5179-5180). Fica no createRenderer e passa por retorno: `transFrame = drawTransitionPass(fc, state, transFrame)`. - drawList: array reutilizado (length=0, push, sort). Vai em fc.drawList, mesma referência. - renderedRefs: Set reutilizado. É limpo duas vezes por frame, em 4564 (sombras) e 4717 (draw list). Vai em fc.renderedRefs, mesma referência, e cada passe mantém o seu clear(). - latestMinimapGuide: escrito em render (4467), lido pelo método drawMinimap da API (5216-5219). Fica no createRenderer. - inFrustum: função interna que lê curFrameW/H ao vivo. Fica no createRenderer e entra como fc.inFrustum, então as chamadas dentro dos passes não mudam. - renderGroundArray: lia frame e inFrustum. Vai para groundPass.js com fc como 1º parâmetro. Variáveis locais de render() por frame: - clock, camera, shakeX e shakeY entram em fc. - scene, bgSource, viewX e viewY viram argumentos. - As 23 listas (arenaProps, pillars, sceneProps, chests, levers, doors, buttons, npcs, shrines, stashChest, bossShrine, poisonPools, activeEvent, destructibles, pickups, portal, player, companion, monsters, projectiles, worldFx, floatingTexts, overlayFx) viram o objeto L, montado por collectSceneLists(state, scene, arena) com o corpo 4490-4512 sem mudança. - nightFactor, twilightFactor e weather (4514-4516) ficam no orquestrador, porque lightK (5196) também usa nightFactor. Formato exato: `const fc = { frame, bgSlice, curFrameW, curFrameH, clock, camera, shakeX, shakeY, inFrustum, drawList, renderedRefs }`. Cada passe começa com `const { ...só o que usa } = fc; const { ... } = L;`, de modo que o corpo copiado fica igual ao original, byte a byte. Ensaiado em scratch: o hash dourado ficou idêntico. Estado mutável de módulo, que deve ir junto com quem o escreve, porque um binding importado não aceita atribuição: - rotFramePool: só getRotFrame escreve. Vai para fxEntry.js. - minimapTerrainCanvas: só drawMinimap escreve. Vai para minimap.js. - Caches const mutados: PAL_CACHE vai para posedSprite.js; PILLAR_CACHE e DESTR_CACHE vão para worldObjects.js. O hud.js e o main.js continuam importando o mesmo URL ../engine/renderer.js, então há uma única instância de cada módulo e os caches seguem compartilhados como hoje.

**Riscos:**
- Atribuir a um binding importado (rotFramePool, minimapTerrainCanvas) dá TypeError em runtime se a variável for separada da função que a escreve. → Mover a variável junto com quem escreve (getRotFrame vai para fxEntry.js, drawMinimap vai para minimap.js), como no mapa. O ensaio em scratch confirmou com hash idêntico.
- Ciclo de import ou TDZ ('Cannot access GEAR before initialization'), porque palette.js avalia hex() no import. → O grafo proposto é acíclico, medido com plan.mjs. Regras: palette.js, spriteTables.js e pixel.js são folhas e só importam pixelfx; nenhum módulo em render/ importa ../renderer.js. Seguir a ordem bottom-up dos passos (companion só depois de gear/gearCore). Rodar plan.mjs ou `grep -rn "renderer.js'" src/engine/render` a cada passo.
- O build valida a sintaxe só do 1º arquivo de cada lote de 64: `node --check a.js b.js` ignora b.js. Medi isso numa reprodução em scratch com type:module (saída 0 mesmo com b.js inválido). O build também não confere nomes de export. → Rodar `node --check <arquivo>` um arquivo por vez, a partir da raiz do projeto. Nome de export errado só aparece no link do módulo, então rodar golden.mjs, que importa o grafo inteiro no Node, e dar boot no navegador.
- Profundidade errada nos caminhos relativos: render/ usa '../../../vendor/...' e '../camera.js'; render/gear/ e render/passes/ usam '../../../../vendor/...' e '../../organicSprites.js'. → O build acusa alvo inexistente ('missing target'); golden.mjs acusa no import.
- hud.js:2451 faz import('../engine/renderer.js').catch(() => null) e só usa drawMinimap se ele existir. Se a fachada perder o re-export, o minimapa do HUD cai em silêncio para renderMapCanvas (outro visual, sem erro no console). → Manter `export { drawMinimap } from './render/minimap.js'` e `export { blitPosed } from './render/posedSprite.js'` no renderer.js. golden.mjs imprime e põe no hash a lista EXPORTS, que deve ser blitPosed,createRenderer,drawMinimap. No smoke, conferir o minimapa do HUD.
- Perder comentários e JSDoc que precedem as declarações (ex.: JSDoc de drawMinimap em 4144-4149). → Usar os cortes do plan.txt, que já incluem os comentários iniciais. Verificado: toda linha não vazia do original cai em exatamente um corte.
- Mudar sem querer a ordem dos passes ou detalhes de renderedRefs (o add vem antes do frustum check em sceneProps e chests; há dois clear por frame). → Copiar os corpos verbatim e destruturar fc e L no topo de cada passe; a única edição é o 'fc, ' nas 6 chamadas de renderGroundArray. O hash dourado pega qualquer diferença de pixel nos caminhos cobertos (76 funções executadas, medido).
- transFrame não volta do passe de transição: o frame é recriado todo quadro, ou a transição quebra. → drawTransitionPass termina com `return transFrame;` e o orquestrador reatribui. O harness cobre a transição com frame 320x180.
- Código morto: os ramos dos 6 heróis em back/frontAttachments e drawHandWeapon, mais 15 funções (cerca de 1.250 linhas), nunca rodam. Um humano ou IA que edite ali para mudar o visual de um herói não verá efeito nenhum. → Nomes legacyHero*.js no passo 5. Passo 7 opcional: confirmar em runtime com um contador temporário (removido depois) e então apagar. É inferência estática, não medição em runtime: a cobertura medida do harness só mostra que essas funções não rodaram nos cenários dele.
- Alocação extra por frame: os objetos fc e L. → São 2 objetos pequenos por frame, contra 1 objeto por entidade visível que drawList.push já aloca. Impacto inferido como desprezível, não medido. Se preocupar, fazer um trace de performance antes e depois.
- As faixas de linha valem para o arquivo de hoje (5221 linhas, não 4913). Edições paralelas invalidam os números. → Antes de executar, rodar de novo scan.mjs e plan.mjs; eles recalculam cortes e imports a partir do arquivo atual.
- Não há git, então não existe estado conhecido para onde voltar se um passo der errado. → Passo 0: `git init` e commit de checkpoint antes do primeiro corte, a confirmar com o dono. Depois, um commit local por passo verificado.
- Os harnesses rodam em Node; se algum módulo novo passar a acessar o DOM no import, golden.mjs quebra. → Hoje nenhum código de topo toca DOM (medido: o harness importa e renderiza em Node). Se quebrar, isso já é sinal de regressão.

<details><summary>Revisão</summary>

**Veredito: o plano é sólido, mas precisa de correções.** O ensaio está correto. O problema é que a verificação por passo não pega toda quebra, e alguns rótulos e números estão errados.

O que medi e bateu com o plano:
- O hash dourado é idêntico no original e na cópia: `836397fc…0a3b`, com EXPORTS `blitPosed,createRenderer,drawMinimap`.
- Os 151 statements de topo foram movidos sem mudança de texto (o 152º, createRenderer, era o único a mudar). Nenhum está duplicado.
- O corpo dos passes é igual a 4479-4488 e 4517-5194 do original. A única diferença são os 6 `fc,` nas chamadas de `renderGroundArray`.
- A render() não tem `return` no meio. Ela só escreve em duas variáveis da closure, `transFrame` e `latestMinimapGuide`.
- No topo dos módulos, a única chamada é `hex()`. Não há `rand()` nem ciclos de import.
- Nenhum passo importa módulo de um passo posterior, e nenhum módulo novo importa `../renderer.js`.
- O tokenizer do build reconhece os 26 arquivos, inclusive os `export {…} from`.
- ESLint (`no-undef`, `no-import-assign`, `no-const-assign`) na cópia: zero erros, só 2 imports sem uso.

## Correções

1. **Falta uma verificação que pegue import esquecido (medido).** O GOLDEN, o `node --check` e o build não pegam import faltando em código que o harness não roda.
   - **Teste:** apaguei `import { TEXT_OUTLINE_OFFSETS }` de `overlays.js`. O GOLDEN continuou `836397…`, o `node --check` passou e o build não confere nomes.
   - **Por quê:** o harness não chega a blocos inteiros. Exemplos: o contorno do texto flutuante (3913-3955), o clima `rain_storm` (3440+), o corpo de `drawSpriteEntity`, pois `getSprite` é null no Node, e `hitAnvil`/`hitFlask` (3188, 3212).
   - **Correção:** em todo passo, rodar `node /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-renderer/lint.mjs <abs>/src/engine/`. Ele acusou o erro em `overlays.js:146-147`. O critério é zero `no-undef`, zero `no-import-assign` e zero `no-const-assign`.

2. **O smoke pode testar o código do passo anterior (medido).** O `serve.mjs` manda JS com `Cache-Control: public, max-age=300`. Cada passo só muda o `renderer.js` e cria arquivos novos, e o `renderer.js` antigo em cache roda sozinho. Assim, um smoke feito até 5 minutos depois pode passar testando o passo anterior.
   - **Correção:** rodar `npm run build`, abrir uma sessão nova do agent-browser por passo e, antes de julgar, confirmar com `performance.getEntriesByType('resource')` que o módulo novo daquele passo carregou (por exemplo `/src/engine/render/pixel.js` no passo 2).

3. **O projeto está sendo editado agora (medido).** Durante esta revisão:
   - `src/main.js` mudou às 09:03:11. Passou de 1741 para 1888 linhas, e `renderer.render` está em `main.js:1663`, não em 1518.
   - `src/ui/hud.js` mudou às 08:55:15. O `import()` está em `hud.js:2454` e o uso em 3401-3402, não em 2451/3398.
   - `src/engine/renderer.js` está parado desde 08:40:21, e as faixas do plano batem com ele.
   - **Correção:** no passo 0, congelar a árvore (nenhum outro agente editando) e só fazer o checkpoint depois que as edições em andamento terminarem. Guardar o md5 atual do `renderer.js`, `1608af9657386a60961403782540bfc1`, e abortar o passo se ele mudar.

4. **O código morto está provado por análise estática; dispensa o contador do passo 7.**
   - `drawBackAttachments` e `drawFrontAttachments` só são chamadas em `blitPosed` (2219 e 2255), depois do `return` de 2165-2167.
   - `drawHandWeapon` só recebe `kind = opts.attachment` (976 e 1771).
   - `ORGANIC_HERO_IDS` nunca é alterado: em `src/` e `mockups/` só aparece na declaração e no import.
   - **Correção:** trocar o contador temporário por essa prova com grep. Isso evita instrumentação que depois teria de ser removida e verificada. Continuar mantendo 1908-1930, porque `npc_commander` usa o ramo do knight.

5. **`drawKiteShield` não é código vivo.** As 6 chamadas (868, 870, 887, 889, 1419, 1715) ficam todas em ramos de herói.
   - **Correção:** no passo 5, colocar `drawKiteShield` em `gear/legacyHeroParts.js`, e não em `gearCore.js`. Os arquivos de attachments passam a importá-lo de lá. Assim o `gearCore.js` fica só com código vivo, e o passo 7 apaga apenas os arquivos legacy e os ramos.

6. **Contagem de módulos errada.** O `render/` tem 13 módulos de camada, não 21. Com os 8 de gear e os 4 de passes são 25 arquivos novos, mais a fachada: 26. O "26 arquivos" está certo; o "21" não.

7. **Imports sem uso na fachada do ensaio.** O `renderer.js:2` da cópia ainda importa `STAND` e `clamp` sem usar. Se `gen.mjs` ou `genpasses.mjs` forem usados, o passo 6 tem de apagar esses dois imports; o lint do item 1 acusa.

8. **As ferramentas estão num lugar que pode sumir.** O `golden.mjs`, o `lint.mjs` e os geradores estão em `/private/tmp`, que pode ser apagado num reboot. O hash base só vale com o mesmo harness.
   - **Correção:** antes do passo 0, copiar essas ferramentas para um lugar durável.
   - O `lint.mjs` usa o ESLint de `/Users/rheavictor/Code/jullias-place/node_modules`, que é uma dependência de fora do projeto.

9. **O servidor do smoke não pode ficar rodando.** Usar uma `PORT` livre no lugar de 8080 e encerrar o `npm start` no fim de cada smoke.

10. **Comentário desatualizado (opcional, não quebra nada).** `mockups/necromancer-cleric-data.js:796-798` cita `src/engine/renderer.js (drawFrontAttachments / drawBackAttachments)`. O texto já estava desatualizado antes do split e fica mais ainda depois.

Os scripts estão em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-renderer/`: `lint.mjs`, `verbatim.mjs`, `renderflow.mjs` e `toplevel.mjs`. O controle negativo está em `negtree/`.

Não verifiquei boot no navegador nem performance. A cobertura por linha que calculei é aproximada; o que prova a lacuna do item 1 é o controle negativo.

</details>

### monsters — /Users/rheavictor/Code/apps/genesis-rpg/src/game/monsters.js, /Users/rheavictor/Code/apps/genesis-rpg/src/main.js, /Users/rheavictor/Code/apps/genesis-rpg/src/world/sceneManager.js, /Users/rheavictor/Code/apps/genesis-rpg/src/world/dungeons.js, /Users/rheavictor/Code/apps/genesis-rpg/src/game/skills.js, /Users/rheavictor/Code/apps/genesis-rpg/scripts/build.mjs, /Users/rheavictor/Code/apps/genesis-rpg/scripts/serve.mjs

Hoje o src/game/monsters.js tem 4150 linhas. As faixas citadas valem para o snapshot sha1 8556f854, mtime 05/12 08:44:55. O arquivo mudou durante a análise: de 4029 para 4126 e depois 4150 linhas. Ele mistura no mesmo arquivo:
- 34 imports de FX;
- dados (BOSS_PALETTES, afixos de elite);
- 12 fábricas de inimigos;
- poses;
- status;
- drops e pickups;
- IA (updateMonsterAI, com 778 linhas);
- ataques e padrões de boss;
- o createMonsterManager, com 1575 linhas.
O createMonsterManager é um único objeto literal `manager` com 21 campos e 18 métodos. O método `update` sozinho tem 936 linhas e faz em sequência: hazards, eventos, pickups, projéteis, tick e morte dos monstros, separação, diretor de waves, portal e boss rush.

Forma-alvo: `src/game/monsters.js` vira uma fachada de 4 linhas, que só re-exporta createMonsterManager, getBiomeForWave, ELITE_AFFIXES, applyEliteAffix e applyTormentScaling. O main.js não muda. O código vai para 21 módulos em `src/game/monsters/`, com 9 a 466 linhas cada:
- folhas: ids, steering, poses, statuses, bossPalettes;
- `factories/`: critters, humanoids, bosses;
- elites e pickups;
- `ai/`: monsterAI, behaviours, attacks, bossPatterns;
- `manager/`: createMonsterManager, sceneSpawns, waveDirector, destructibles, projectiles, monsterTick, monsterDeath.

Medido, e não apenas inferido: fiz o split inteiro numa cópia no scratch, em 3 camadas (A = funções de topo, B = manager, C = ramos da IA). Escrevi também um golden master headless que roda em Node: RNG com seed fixa e 9 cenários (waves de arena 1/2/3/5/6/9, overworld com torment 2, dungeon, boss rush). Ele usa um hash rolante do estado a cada 30 frames e foi validado com mutação (remover separateMonsters, hazards ou destructibles muda o hash).
- As três camadas dão o MESMO hash do original: COMBINED 2597f98f344126121b5a9a9cc3f538f35c1b91bf.
- `node --check` passa em todos os arquivos.
- O `scripts/build.mjs` passa (331 módulos verificados).
- No Chrome headless, NEW RUN → Knight → overworld (Bastion Haven, com o dummy do manager) sobe sem nenhum erro de console. O baseline, testado igual, também não teve erros.
- Bug pré-existente encontrado pelo harness (não corrigir durante o split): monsters.js:2778 `ps.fx.stop?.()` lança TypeError quando um poison espalhado pelo contágio do curse (2228, `fx: null`) expira. Depois disso o erro se repete em todo frame (912 e 2069 frames com erro nos cenários arena5 e dungeon). Não reproduzido no browser.
- Scripts no scratch (para refazer tudo): /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/monsters/inv.cjs (inventário via TypeScript 5.9 de outro projeto local), /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/monsters/split.cjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/monsters/splitB.cjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/monsters/splitC.cjs (rodar só em cópias), /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/monsters/golden.mjs. A árvore final verificada está em /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/monsters/protoC/src/game/monsters/.
- Não verificado: boss rush e dungeon no browser (o boss rush está bloqueado no menu; esses modos só foram cobertos pelo harness headless). Não toquei no projeto.

**Módulos propostos:**
- `src/game/monsters/ids.js` (~9 linhas): Shared module counters (monster, destructible, pickup) and FX seed. ES imports are read-only, so writers go through functions.
- `src/game/monsters/steering.js` (~121 linhas): Yaw steering, angle pair for projectiles, chase/slide pathing
- `src/game/monsters/poses.js` (~59 linhas): Procedural idle/walk poses for humanoids and bosses
- `src/game/monsters/statuses.js` (~181 linhas): Monster status effects: tag list (statuses getter) and per-frame tick/expiry
- `src/game/monsters/bossPalettes.js` (~92 linhas): Boss palette data table (built at import)
- `src/game/monsters/factories/critters.js` (~203 linhas): Training dummy and FX-sprite enemy factories (skull, slime, ghost)
- `src/game/monsters/factories/humanoids.js` (~217 linhas): Pose-based humanoid factories
- `src/game/monsters/factories/bosses.js` (~159 linhas): Mimic and the 3 bosses (warden/lich/overlord). The specs table stays inside makeBoss because it depends on runtime params.
- `src/game/monsters/elites.js` (~111 linhas): Elite affixes and torment scaling
- `src/game/monsters/pickups.js` (~241 linhas): Drops: pickup factory, material drop table, manager spawn* methods and the magnet/collect loop
- `src/game/monsters/ai/attacks.js` (~285 linhas): Execution of minion attacks (melee, arrow, fireballs, summons, acid) and damage to the player with on-hit elite effects
- `src/game/monsters/ai/bossPatterns.js` (~223 linhas): Boss attack patterns and boss projectiles
- `src/game/monsters/ai/monsterAI.js` (~361 linhas): AI dispatcher: leash/aggro/patrol, attackState state machine (kept here because it can fall through), dispatch per kind
- `src/game/monsters/ai/behaviours.js` (~466 linhas): Movement/attack-start behaviour per enemy family
- `src/game/monsters/manager/waveDirector.js` (~365 linhas): Arena waves, biome per wave, boss rush gauntlet, portal, dungeon vanguard clear
- `src/game/monsters/manager/sceneSpawns.js` (~330 linhas): Sync with overworld/dungeon/boss-rush scenes, camp spawns, dynamic events, mimic, world hazards
- `src/game/monsters/manager/destructibles.js` (~100 linhas): Barrels/crates: damage, chain explosion, drops, hit flash
- `src/game/monsters/manager/projectiles.js` (~169 linhas): Per-frame simulation and collision of projectiles (player and monster)
- `src/game/monsters/manager/monsterDeath.js` (~222 linhas): Monster death: kills, curse contagion, volatile explosion, boss/minion loot, quests, camp respawn
- `src/game/monsters/manager/monsterTick.js` (~227 linhas): Per-monster tick (timers, stagger, enrage, statuses, CC, knockback, AI, skin, pose) and soft separation
- `src/game/monsters/manager/createMonsterManager.js` (~154 linhas): Manager state + targeting + update orchestration in the original phase order

**Estado compartilhado:** 1) Closure de createMonsterManager (1100-2674): só UMA variável, `const manager` (1101). Não há `let`, função interna nem uso de `this`. O literal não tem getters nem setters. Os 18 métodos acessam o estado só por `manager.<campo>`. Por isso cada grupo de métodos sai para uma fábrica `xxxMethods(manager)`, com o texto do método copiado sem mudança (`return { metodo() {...} }`, a mesma indentação de 4 espaços). O parâmetro `manager` é o mesmo objeto. No fim do createMonsterManager entra `Object.assign(manager, pickupMethods(manager), sceneSpawnMethods(manager), waveMethods(manager), destructibleMethods(manager))`. As chamadas entre grupos continuam sendo `manager.spawnWave(...)` e similares, sem import cruzado. 2) Campos de `manager` (1102-1122) e quem os escreve: - monsters, projectiles, destructibles, pickups, worldFx, floatingTexts, timedEvents: arrays de identidade fixa. O main.js:323-328 guarda essas referências no combatCtx, e o syncWithScene limpa com `.length = 0`. NUNCA reatribuir. - portal (escrevem syncWithScene, startBossRushWave, spawnWave, resetArena, update), activeScene (syncWithScene, spawnWave, update), mode e biome (syncWithScene, startBossRushWave, spawnWave), wave (spawnWave). - kills (update e resetArena; o main.js:880 também escreve). - lastTargetId e lastTargetTimer (markTarget, syncWithScene, resetArena, update). - waveClearTimer e waveClearedNotified (syncWithScene, startBossRushWave, spawnWave, resetArena, update). - poisonPoolTimer (update), bossRushWave, bossRushElapsed e bossRushDone (syncWithScene, startBossRushWave, update). - API externa que precisa continuar igual: main.js (update, syncWithScene, getBossSnapshot, getTargetEnemy, kills, wave, bossRush*, portal e os arrays), sceneManager.js (syncWithScene, spawnMimicAmbush, spawnDynamicEventEncounters, monsters, worldFx), dungeons.js (worldFx), skills.js (ctx.mgr.markTarget). 3) Locais de `update(dt, player, ctx)`: zScale (1738) e scene (1739) são const e nenhuma fase reatribui nenhum local (verificado por AST). Cada fase recebe os locais de que precisa como parâmetros com o mesmo nome, então o corpo não muda: - updateWorldHazards(manager, dt, player, ctx, scene, zScale); - updatePickups(manager, dt, player, ctx, zScale); - updateProjectiles(manager, dt, player, ctx, scene): bounds, isWallBlocked e pillars (1956-1958) só são usados ali e vão junto; - updateMonsters(manager, dt, player, ctx, scene, zScale); - separateMonsters(manager, zScale); - updateWaveDirector(manager, dt, player, ctx, scene, zScale), que contém os `return` de 2570 e 2621 e por isso precisa ser a última chamada; - handleMonsterDeath(manager, m, player, ctx, scene, zScale): não lê `i` nem `dt`. 4) Locais de updateMonsterAI: zMoveRatio (2919), dx (3039) e dz (3040) são const e só lidos. Cada ramo por tipo vira `aiX(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz)`. Todo ramo termina em `return;` (linhas 3258, 3296, 3331, 3369, 3427, 3506, 3584), então o dispatcher fica `aiX(...); return;`. O aiBoss é o último statement e não precisa de return. O bloco attackState (3043-3227) pode cair para baixo quando a fase não é telegraph, dash nem recover, por isso fica no monsterAI.js. 5) Estado de módulo mutável: - nextMonsterId (escrito em 10 fábricas), nextPickupId (createPickupEntry), nextDestructibleId (spawnWave) e nextFxSeed (via mSeed, 23 chamadas). - Um binding importado não aceita atribuição, então os contadores vão para ids.js com `takeMonsterId/takePickupId/takeDestructibleId = () => nextX++` (mesma semântica de pós-incremento) e `mSeed` exportado. - Uma única instância é garantida porque todos importam a mesma URL `.../ids.js`.

**Riscos:**
- Array identity: main.js:323-328 keeps references to manager.monsters/projectiles/destructibles/pickups/worldFx/floatingTexts. Any reassignment (`manager.monsters = []`) silently breaks combat and rendering. → Object.assign only ADDS methods; the fields stay in the original literal. At every step, `grep -nE "manager\.(monsters|projectiles|destructibles|pickups|worldFx|floatingTexts|timedEvents)\s*=[^=]" src/game/monsters*` must return 0.
- Module-level counters (nextMonsterId and friends) become read-only imports if moved naively: TypeError 'Assignment to constant variable' at runtime. → Step 1 creates ids.js with take*() and changes the 12 `nextXId++` sites (lines 289,337,384,437,490,543,598,649,830,922,1086,1611). Afterwards `grep -rn "next\(Monster\|Pickup\|Destructible\)Id" src` only matches ids.js.
- Control flow: the `return`s at 2570/2621 exit `update`. The kind branches of updateMonsterAI return. The death branch ends in `continue` (2397). The attackState block (3043-3227) can fall through. → updateWaveDirector is ALWAYS the last call in update. Each `aiX(...)` is followed by `return;`. splice(i,1) and continue stay in the loop and only 2186-2395 move (the continue@2201 belongs to the inner `for (const other …)` loop). attackState is not extracted. The AST scan shows no other jump that escapes.
- Circular imports or evaluation order: BOSS_PALETTES runs createPaletteMap() at import, and ids.js initialises counters at import. → No sub-module imports the facade src/game/monsters.js. Internal graph is acyclic: leaves (ids, poses, steering, statuses, bossPalettes) → factories/elites/pickups → ai → manager → facade. skills/upgrades/inventory/camera/arena do not import monsters (grep), and heroes.js already evaluates them before main.js imports monsters.
- build.mjs only checks that the target FILE of each top-level static import exists. It does not check that the NAMED export exists, so a forgotten `export` passes the build and only breaks in the browser ('does not provide an export named X'). It also ignores dynamic import() and orphan files. → At every step run the golden master in Node (it imports the whole monsters graph and fails on a missing export) and `npm run build`. Use only static imports and explicit `export { … } from` re-exports in the facade (the build tokenizer recognises them; a negative test with a broken path failed the build as expected).
- Concurrent edits: monsters.js changed during the analysis (4029 → 4126 → 4150 lines). The ranges are only valid for sha1 8556f854452ef13958f7ffa4cb49be38fd80b76b. → Freeze other edits to monsters.js during the split. Before each step compare `shasum` and, if it changed, re-run /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/monsters/inv.cjs (SRC=<file> node inv.cjs top|obj|body update|fn updateMonsterAI) to re-derive the ranges. Layer A of split.cjs moves by NAME and survives drift.
- Other agents in this workflow may split skills.js/inventory.js/upgrades.js at the same time. The new modules import about 25 names from those files. → Do not interleave splits. Those facades must keep exporting the same names. Re-baseline the golden hash at the start of the monsters work and re-run it after any split of a dependency.
- Pre-existing bug (measured in the headless harness, not in the browser): monsters.js:2778 `ps.fx.stop?.()` with fx:null created by curse contagion (2228). The TypeError then repeats every frame and stops the monster loop. → Do NOT fix it during the split (it would change the golden hash). Afterwards, as a separate change: `ps.fx?.stop?.()` at 2778 (the poisoned equivalent of 2805/2815/2825), re-baseline the hash, and test a necromancer curse+poison case in the browser.
- Not a git repo, so there is no rollback. The dev browser can also serve stale modules: serve.mjs serves dist/ with Cache-Control max-age=300 for .js. → Step 0: `git init` + commit 'chore: checkpoint before monsters split' (per the user's checkpoint rule; confirm with the owner because it creates the repo), or at least a copy of src/. Before each browser check: `npm run build` + hard reload.
- Math.random() call order and the order of manager properties. → Moves are verbatim and the phase order of update is kept, so the RNG sequence is identical. The seeded golden master would detect any reordering. Property order only changes for methods; nothing enumerates the manager (no Object.keys, spread or JSON.stringify of it in src/).

<details><summary>Revisão</summary>

**Veredito: sound with fixes.** O plano confere com o código. O ponto fraco é a verificação: o golden master não pega um import esquecido em trechos que ele nunca executa, e o passo a passo depende dele.

O que conferi e está certo:
- `src/game/monsters.js` não mudou desde o snapshot (sha1 8556f854).
- O plano cobre as 49 declarações de topo, os 39 membros do `manager` e os 16 statements do `update`, todas as faixas exatas.
- As variáveis livres de cada módulo batem com as listas de import do plano. Sobra só um import inútil: `makeMimic` em waveDirector.
- Os parâmetros de cada fase e de cada `aiX` cobrem todos os locais de closure. Nenhum é reatribuído.
- Não há `this`, getter, string de várias linhas (o desindentar é seguro) nem ciclo de import. A ordem de avaliação dos módulos de `src` fica igual.
- Só o main.js importa monsters.js.
- Rodei o golden no base e no protoC: os dois dão 2597f98f…. O build passa numa cópia do protoC (331 módulos).
- Toda linha do original aparece no protoC. O que entrou de novo é só a cola entre os módulos.

### Correções

1. **O golden não pega import ou parâmetro esquecido em trecho não executado.**
   - **Problema:** medi a cobertura com V8: 677 linhas do monsters.js nunca rodam. Entre elas estão justamente blocos que o plano move:

     | Trecho | Linhas |
     |---|---|
     | Projétil do jogador acertando monstro | 2026-2097 |
     | Barril em cadeia ferindo monstros | 1462-1483 |
     | `resetArena` | 1717-1733 |
     | Respawn de camp | 1752-1766 |
     | Entrada no portal da arena | 2559-2571 |
     | Caminho do portão em `findChaseTarget` | 2834-2853 |

   - **Teste de mutação:** tirei `applyDamageToMonster` do import de `manager/destructibles.js` no protoC. O COMBINED continuou 2597f98f…, mas no jogo daria ReferenceError quando um barril explode perto de monstros. `node --check` e o build também não pegam isso.
   - **Correção:** incluir em todo passo uma checagem estática, que precisa sair vazia. Ela dá 0 no original, pegou a mutação e roda em 1,7 s:
     `node /Users/rheavictor/Code/study/remotion-hooks/node_modules/typescript/bin/tsc --allowJs --checkJs --noEmit --target es2022 --module esnext --moduleResolution bundler --lib es2022,dom src/game/monsters.js | grep -E "TS(2304|2305|2307|2552|2724)" | grep src/game/monsters`

2. **O bug antigo da linha 2778 esconde metade dos cenários dungeon e arena5.**
   - **Problema:** o TypeError interrompe o laço de monstros em 912 e 2069 frames. Com isso, separação e diretor de waves (vanguard → portão → boss, boss derrotado em 2295) não rodam nesses cenários.
   - **Correção:** gravar um segundo baseline com `STATUSES` sem `'cursed'`. Já existe em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-monsters/golden2.mjs`: no base dá COMBINED `b09a3d484282fe6e91f96be6b12eaaeb41b2765f`, e a dungeon chega a kills=8, mon=0, cobrindo 2295 e 2546. Comparar os dois hashes em todo passo.

3. **Passos 4 e 5: `export { … } from` não cria binding local.**
   - **Problema:** enquanto o manager ainda está no monsters.js (passos 4 a 6b), ele usa `applyEliteAffix`, `applyTormentScaling` e `getBiomeForWave` (linhas 1576 e 2638).
   - **Correção:** a fachada precisa de `import { … }` além do `export { … } from` até o passo 6g.

4. **`chooseClearSpawn` falta nos exports de waveDirector.js no passo 5.**
   - **Problema:** o manager usa essa função nas linhas 1412, 1609, 1629 e 1692 até o passo 6c. A tabela `exports` do plano não lista `chooseClearSpawn`, e o passo 8 já pressupõe esse export.
   - **Correção:** listar o export como temporário. A falta dele dá erro de link e o golden pega.

5. **O grep de identidade dos arrays fica inútil depois do split.**
   - **Problema:** `grep -nE … src/game/monsters*` sem `-r` não entra no diretório `src/game/monsters/`. Testei no protoC: exit 1 sem buscar nada.
   - **Correção:** `grep -rnE '…' src/game/monsters.js src/game/monsters/`.

6. **splitB.cjs e splitC.cjs têm números de linha fixos e nenhuma checagem de sha.**
   - **Problema:** splitC usa 2918, 3230 e 3231-3694. splitB tem fatias de 1101 a 2540. Se o arquivo mudar, re-derivar as faixas com inv.cjs não adapta esses dois scripts. Só o split.cjs (por nome) aguenta mudanças no arquivo.
   - **Correção:** abortar no início deles se `sha1(src/game/monsters.js) != 8556f854452ef13958f7ffa4cb49be38fd80b76b`.

7. **Completude: `poisonedMod` (linha 42) e `poisonCloudMod` (linha 43) não aparecem no plano.**
   - **Problema:** são imports mortos no original. Descartá-los é seguro: os módulos vendor não têm efeito de import, o build copia `vendor/pixelfx/src` inteiro e a ordem de avaliação de `src` não muda (verificado).
   - **Correção:** declarar explicitamente que serão descartados. A contagem real é 33 imports de namespace, não 34.

8. **Retornos antecipados dos ramos de IA.**
   - **Problema:** além dos `return` finais listados, há `return` no meio dos ramos em 3384 (archer), 3442 (summoner) e 3521 (cultist). São equivalentes com `aiX(...); return;`, então nada quebra.
   - **Correção:** só citar no plano, para quem revisar não estranhar.

9. **Detalhe sobre maiúsculas e minúsculas nos nomes de arquivo.**
   - **Problema:** o `existsSync` do build não detecta diferença de maiúsculas no macOS. Um `./monsterAi.js` apontando para `monsterAI.js` passa no build e no navegador local e só quebra num servidor Linux. O protoC está limpo (conferi).
   - **Correção:** conferir isso no passo 8.

10. **Arquivos fora do monsters.js estão mudando agora.**
    - **Problema:** no main.js as referências aos arrays estão em 324-329 (não 323-328), e o index.html já tem 1400 linhas (não 1343).
    - **Correção:** o congelamento do passo 0 precisa valer também para main.js e skills.js, ou o baseline do golden tem que ser refeito antes de cada passo.

Os scripts de verificação estão em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-monsters/`: `free.cjs` (variáveis livres), `diff.cjs` (comparação com os imports do plano), `jumps.cjs` (saltos que escapam), `undef.cjs` (nomes indefinidos), `covsum.cjs` (cobertura), `linediff.py`, `graph.mjs`, `evalorder.mjs` e `golden2.mjs`.

Não verifiquei no navegador, e não fiz os passos 1 a 5 um por um: só conferi o estado final do protoC.

</details>

### main — /Users/rheavictor/Code/apps/genesis-rpg/src/main.js, /Users/rheavictor/Code/apps/genesis-rpg/src/world/sceneManager.js, /Users/rheavictor/Code/apps/genesis-rpg/scripts/build.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/main-scene/inventory.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/main-scene/main.inv.0903.txt, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/main-scene/scene.inv.txt, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/main-scene/refcount.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/main-scene/to-state-object.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/main-scene/scene-golden.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/main-scene/golden.before.json, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/main-scene/verify.sh, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/main-scene/smoke.sh, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/main-scene/smoke-deep.sh, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/main-scene/reference/main.S-codemod.js, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/main-scene/reference/sceneManager.W-codemod.js

ATENÇÃO, MEDIDO: src/main.js mudou DURANTE a análise, por outro editor (não por mim). Às 08:45 tinha 1741 linhas; às 09:00, 1778 (toggleMenu e modeBeforeMenu); às 09:03, 1888 (onEscapeCapture, buildQuestGuideState, buildZoneInfo, hud.onOpenMenu, imports novos de inventory.js). dungeons.js e overworld.js mudaram às 08:41. sceneManager.js está estável desde 4/dez 11:44. Todos os intervalos de main.js abaixo são do snapshot das 09:03. Antes de cada passo, rode de novo inventory.mjs para recalcular os intervalos.

O que está misturado hoje. main.js: boot() é um closure de 54 a 1882 com 29 `let` e 3 filas `const`, ao todo 491 referências; `player` sozinho tem 188. No mesmo closure convivem a criação de serviços, o estado de run/campanha, a persistência, o combatCtx (um contrato de 137 linhas consumido por skills/monsters/heroes/inventory/dungeons/sceneManager), a máquina de modos (title/select/playing/menu/mouse/map/inventory/npc/stash, com 6 cópias do mesmo padrão de restaurar modo), os builders de estado de modal, a sessão do herói, as ações de loja/NPC/baú, ~40 callbacks do HUD, o despacho de input, a colisão, a apresentação (HUD + render), o tick e os listeners de window. sceneManager.js: createSceneManager (116-1355) tem 13 `let` e 5 coleções, 353 referências, e mistura torment, baús, viagem entre cenas, fogueiras, busca de interagíveis, eventos dinâmicos, dados de minimapa, persistência/reset e a API pública.

Forma-alvo. src/app/ ganha 15 módulos de 50 a ~260 linhas, um assunto por arquivo. Cada um exporta `createX(app)` e devolve funções; o boot faz `Object.assign(app, ...)`. src/world/scene/ ganha 12 módulos, com funções que recebem o estado W explícito. main.js (~170 linhas) e sceneManager.js (~170 linhas) viram fachadas: a API pública não muda, então nenhum chamador externo muda. Ordem: primeiro só movimentos puros; depois o objeto de estado explícito (S/W), aplicado no próprio arquivo por um codemod já testado; por fim os movimentos de código preso ao closure.

Medido e validado em cópia de scratch: o boot atual roda sem erros de console; os smokes (básico e profundo) passam; o golden-master do sceneManager é determinístico (inclui as seeds de FX); o codemod S/W deixa o golden idêntico, o eslint no-undef com 0 erros e o smoke igual à linha de base; todos os módulos do projeto importam em Node sem DOM.

**Módulos propostos:**
- `src/world/scene/sceneConstants.js` (~62 linhas): Dados puros: ids de dungeons principais, intervalos e tabela de spots de evento
- `src/world/scene/sceneUtils.js` (~30 linhas): Único dono do contador fxSeed; pushWorldFx e dist2D
- `src/world/scene/npcFacing.js` (~55 linhas): Orientação dos NPCs para o jogador (função pura sobre a cena)
- `src/world/scene/interactables.js` (~140 linhas): Query pura: o interagível mais próximo numa cena
- `src/world/scene/worldState.js` (~50 linhas): Forma explícita do estado do mundo (W)
- `src/world/scene/progression.js` (~70 linhas): Torment e dungeons concluídas
- `src/world/scene/chests.js` (~95 linhas): Baús: sincronização de abertos, mímico e loot
- `src/world/scene/travel.js` (~190 linhas): Troca de cena: dungeons, boss rush, saída e viagem rápida
- `src/world/scene/interactions.js` (~140 linhas): Tecla E e fogueiras
- `src/world/scene/dynamicEvents.js` (~140 linhas): Ciclo de vida dos eventos dinâmicos do overworld
- `src/world/scene/mapData.js` (~200 linhas): Região atual e snapshots para minimapa e mapa-múndi
- `src/world/scene/worldPersistence.js` (~210 linhas): Export/restore do mundo e reset de run
- `src/app/collision.js` (~82 linhas): Separação física jogador×monstros/destrutíveis (pura)
- `src/app/modalState.js` (~75 linhas): Builders puros dos payloads de modal (inventário, NPC, baú)
- `src/app/runState.js` (~50 linhas): Objeto de estado explícito S (substitui os let do closure de boot)
- `src/app/platform.js` (~85 linhas): DOM/window: viewport, fullscreen, listeners e dispose
- `src/app/persistence.js` (~110 linhas): Snapshot de campanha, recordes e autosave
- `src/app/presenter.js` (~215 linhas): Saída por frame: estado do HUD e render
- `src/app/modes.js` (~260 linhas): Máquina de modos (title/select/playing/menu/mouse/map/inventory/npc/stash) e áudio por modo
- `src/app/drafts.js` (~100 linhas): Fila de drafts de upgrade/maestria e escolha de carta
- `src/app/sceneTransitions.js` (~120 linhas): Transições com FX (wipe/burn), respawn de zona e viagem rápida
- `src/app/combatCtx.js` (~150 linhas): Fábrica do contrato combatCtx (mesmo shape, mesmos getters)
- `src/app/inputActions.js` (~150 linhas): Input → ações de sistema, ações rápidas e fila de combate
- `src/app/heroSession.js` (~215 linhas): Entrar, trocar de herói/visual, continuar run e Boss Rush pelo título
- `src/app/shopActions.js` (~140 linhas): Callbacks de equipar, salvar, ferreiro, alquimista, quest e baú da conta
- `src/app/hudCallbacks.js` (~130 linhas): Objeto de callbacks passado a createHUD: delegações finas + settings
- `src/app/gameLoop.js` (~190 linhas): tick por ramo de modo e arranque do rAF

**Estado compartilhado:** MAIN.JS: objeto S (runState.js) mais objeto app. Campos de S (32 no snapshot das 09:03): - reatribuídos: player, heroVisualStyles, mouseBinds, gamepadBinds, mode, modeBeforeMenu/Mouse/Map/Inventory/Npc/Stash, activeNpc, hasEnteredArena, dayTime, hitstopTimer, reviveTimer, rafId, lastTime, records, accountStash, runTimeSec, maxRunCombo, persistedRunKills, persistedRunGold, lastPersistedLevel, timePersistAcc, activeDraft, transitionState, wasGamepadCapturing; - filas mutadas no lugar: pendingDrafts, overlayFx, pendingCombatActions. - resizeObserver não entra em S: fica local em platform.js. O app é criado no boot logo depois de S: `app = { S, stageEl, sceneManager, camera, renderer, audio, gamepad, input, monsterManager, hud: null, combatCtx: null }`. Cada `createX(app)` devolve funções, que entram via `Object.assign(app, …)`. A ordem fica igual à de hoje: fábricas, depois `app.combatCtx = createCombatCtx(app)` (onde estava a linha 312), depois `app.hud = createHUD(createHudCallbacks(app))` (onde estava a 945), e depois os listeners. Regras que fazem a mudança ser só de lugar, sem mudar comportamento: (1) No topo de uma fábrica só se desestrutura o que nunca muda: S e os serviços. Campos de S nunca: `const { player } = S` congelaria o herói antigo. (2) app.hud, app.combatCtx e as funções de outros módulos são lidos na hora da chamada (`app.hud.showBanner`, `app.persistRunStats()`), nunca na criação da fábrica. (3) Exceção intencional: createCombatCtx lê S.player uma vez, na criação, porque combatCtx.player é propriedade de dado. heroSession mantém `app.combatCtx.player = S.player` nos dois pontos onde reatribui (hoje no meio de enterWithHero e continueSavedRun). (4) Durante a transição, o boot desestrutura as funções já movidas (`const { persistRunStats } = app`) logo após o Object.assign, para que os chamadores que ainda estão no boot não mudem. As funções que ainda estão no boot e são usadas por módulos já movidos são registradas com `Object.assign(app, { openNpcDialog, ... })`. Declarações `function` sofrem hoisting, então dá para registrar cedo. Variáveis por módulo: - persistence: R/W S.records, maxRunCombo, persistedRunKills, persistedRunGold, lastPersistedLevel. R S.hasEnteredArena, player, runTimeSec. - presenter: R S.player, mode, transitionState, runTimeSec, dayTime, records, accountStash, overlayFx; usa app.hud. - modes: R/W S.mode, modeBefore*, activeNpc, heroVisualStyles. R hasEnteredArena, transitionState, player. M pendingCombatActions. Usa app.hud, app.updateHud. - drafts: R/W S.activeDraft. M pendingDrafts. Usa app.hud, app.combatCtx, app.persistRunStats. - sceneTransitions: R/W S.transitionState, S.mode. M pendingCombatActions. Usa app.combatCtx, app.hud, app.syncAudioState, app.persistRunStats. - combatCtx: W S.hitstopTimer, S.records. Usa app.hud, app.startSceneTransition, app.persistRunStats, app.openUpgradeDraft, app.openNpcDialog, app.openStashDialog. - inputActions: W S.wasGamepadCapturing. M pendingCombatActions. R mode, transitionState, player. - heroSession: W S.player, heroVisualStyles, hasEnteredArena, mode, reviveTimer, hitstopTimer, activeNpc, activeDraft e os 5 contadores de run. M pendingDrafts, pendingCombatActions. R records. - shopActions: W S.accountStash. R S.player, activeNpc. - hudCallbacks: W S.mouseBinds, gamepadBinds, records. - gameLoop: W S.lastTime, rafId, dayTime, runTimeSec, timePersistAcc, hitstopTimer, reviveTimer. M overlayFx. - platform: R S.player. SCENEMANAGER.JS: objeto W (worldState.js), 17 campos: overworld, activeScene, activeId, lastCampfire, lastKnownPlayerPos, activeEvent, eventCooldown, eventSeq, eventSpotIdx, tormentLevel, unlockedTorment, bossRushCleared (reatribuídos); dungeons, pendingDungeonStates (Map); clearedDungeons, unlockedCampfires, openedChests (Set, sempre esvaziados no lugar, então a identidade é estável). `transition` sai antes, por ser estado morto. Os módulos de scene/ exportam funções com W como primeiro parâmetro, por exemplo `enterDungeon(W, id, player, ctx)`. A fachada cria `W = createWorldState()` e mantém a mesma API: `get activeScene() { return W.activeScene }`, `set tormentLevel(v) { setTormentLevel(W, v) }`, `enterDungeon: (id, p, ctx) => enterDungeon(W, id, p, ctx)`. Uso por módulo: - progression: tormentLevel, unlockedTorment, clearedDungeons, bossRushCleared, dungeons, activeId. - chests: openedChests. - travel: dungeons, pendingDungeonStates, clearedDungeons, overworld, unlockedCampfires; escreve activeScene, activeId, lastKnownPlayerPos, lastCampfire. - interactions: activeScene, activeId, overworld, unlockedCampfires, lastCampfire. - dynamicEvents: activeEvent, eventCooldown, eventSeq, eventSpotIdx, overworld.activeEvent, activeId. - mapData: só leitura. - worldPersistence: escreve todos. - npcFacing e interactables: não usam W; recebem a cena como parâmetro. O contador fxSeed (let de módulo) fica só em sceneUtils.js.

**Riscos:**
- MEDIDO: src/main.js está sendo editado agora por outra pessoa ou agente. Foram 1741 → 1778 → 1888 linhas entre 08:45 e 09:03; toggleMenu chegou a existir sem nenhum chamador. dungeons.js e overworld.js mudaram às 08:41. Refatorar em paralelo com trabalho de feature gera conflito e intervalos de linha errados. → Passo 0: o dono confirma que o trabalho de menu/Esc/quest-guide terminou e congela a árvore. Antes de cada passo, rode de novo inventory.mjs e use os intervalos dele, não os deste plano (snapshot das 09:03). Fazer o sceneManager primeiro, porque está estável desde 4/dez.
- O projeto não é repositório git: não existe estado conhecido para onde voltar. → Passo 0: git init, .gitignore com dist/, commit 'chore: checkpoint before modularize main/sceneManager' (perguntar ao dono uma vez). Um commit local por passo verde. Sem bump de versão, porque o comportamento não muda.
- Estado velho capturado em módulo movido: desestruturar campos de S/W, ou app.hud/app.combatCtx, no topo da fábrica. → Regra da seção de estado compartilhado. Grep por passo: `grep -nE "const \{[^}]*\} = S\b|= app\.(hud|combatCtx)\b" src/app/*.js` precisa sair vazio. smoke-deep troca de herói e continua a run, o que exercita a reatribuição de player.
- combatCtx.player é propriedade de dado, não getter. Se o `app.combatCtx.player = S.player` sumir depois de reatribuir S.player, skills/monsters passam a agir sobre o herói antigo. → Manter as duas atribuições ao mover heroSession; o grep de `combatCtx.player =` deve achar 2. Trocar por getter fica para depois, como mudança separada.
- Um `app.algumaFuncao()` não registrado vira TypeError só quando aquele caminho roda; o eslint não pega propriedade ausente. → Após cada passo, `grep -ohE "app\.[a-zA-Z]+\(" src/app/*.js | sort -u` e conferir contra o Object.assign do boot. smoke.sh e smoke-deep.sh cobrem boot, novo run, mapa, inventário, stance, sprint, poção, E, R, Tab, autosave, continue, modal de NPC, baú, entrada em dungeon, torment e Boss Rush. Os caminhos não cobertos (compra em loja, draft de level-up, morte/revive, mouse config, fast travel, troca de herói no meio da run) viram checagem manual no passo que os move.
- Import circular: src/app/* importando main.js (boot roda ao importar) ou src/world/scene/* importando sceneManager.js. → Proibido por regra. Grep por passo: `grep -n "main.js" src/app/*.js` e `grep -n "sceneManager.js" src/world/scene/*.js` vazios. O grafo planejado é um DAG: sceneConstants/sceneUtils ← chests ← travel ← interactions ← worldPersistence. Os módulos de app só importam game/, engine/, ui/, vendor/ e uns aos outros na direção dos puros (modalState, collision).
- Ordem de avaliação de módulo e singletons: fxSeed tem de existir numa cópia só; sceneConstants executa Object.keys(DUNGEON_DEFS) no import; IDLE_INPUT é objeto compartilhado. → fxSeed só em sceneUtils.js. O golden-master grava as seeds de FX e detecta duplicação ou reordenação. dungeons.js não importa nada de sceneManager, então não há ciclo. main.js continua sendo o único módulo com efeito colateral no topo (1884-1888).
- Ordem dos listeners de window. O HUD registra keydown em capture com stopImmediatePropagation dentro de createHUD; onEscapeCapture (capture, 1278) vem depois; input.js (bubble) vem antes; unlockOnce depois. Mudar onde cada registro acontece muda o tratamento de Esc. → As funções vão para modes.js e platform.js, mas as chamadas de registro ficam na mesma posição do boot: depois de app.hud = createHUD(...), na ordem atual.
- Pontos cegos do build: collectModuleSpecifiers só confere se o arquivo de imports estáticos de topo existe. Não confere export nomeado nem import() dinâmico, e só src/ (mais vendor/pixelfx/src e plinkfx) é copiado para dist/. → Módulos novos só sob src/; nada de import() dinâmico. verify.sh passo 3 faz o link check em Node (medido: todos os módulos importam sem DOM; main.js com document stub). Os caminhos do vendor ganham um ../ por nível: '../../vendor/...' em src/app e '../../../vendor/...' em src/world/scene. npm run build verde antes de cada commit.
- Rename para S/W errar shorthand ({ dayTime }, { tormentLevel }) ou reescrever acesso de propriedade (combatCtx.player → combatCtx.S.player). → Usar to-state-object.mjs (AST, sensível a escopo, expande shorthand, recusa sombreamento). Testado em cópia: 550 edições em main.js e 409 em sceneManager.js, eslint no-undef 0 erros, golden idêntico, smoke igual. Depois: `grep -nE "[a-zA-Z_]\.S\.|[a-zA-Z_]\.W\." ` vazio, ignorando o spread '...S.'.
- O NPC default de buildNpcModalState é um literal novo por chamada. Virar const compartilhada vaza mutações que o HUD fizer em base.npc. → Manter o literal inline ao mover para modalState.js.
- O golden-master depende de overworld.js e dungeons.js, que estão mudando em paralelo. Uma mudança deles faria parecer regressão da refatoração. → Recapturar golden.before.json no passo 0 e de novo logo antes da fase A, sem trabalho de feature pendente. As ferramentas de scratch dependem do acorn em /Users/rheavictor/Code/jullias-place/node_modules; se esse caminho sumir, copiar o acorn para o scratch.
- Imports sem uso já existentes (recomputePlayerMods; após a feature de menu talvez BLACKSMITH_OFFERS, ALCHEMIST_OFFERS, getBlacksmithCost). Removê-los dentro de um passo de mover muda a ordem de avaliação de módulos. → Não tocar nos passos de mover. Remover só na limpeza C1, conferindo que heroes.js ou outro módulo ainda importa upgrades.js.

<details><summary>Revisão</summary>

**Veredito: sólido, mas precisa de correções antes de executar.** Conferi o código real: `main.js` com md5 `f788702b…` e mtime 09:03:11, `sceneManager.js` sem mudança desde 4/dez. Os intervalos de linha e os símbolos do plano batem com esse snapshot. As dependências entre módulos de `scene/` formam um DAG, sem ciclos. O build copia `src/` inteiro, então as pastas novas entram no `dist/` sem mudar nada. Só `main.js` importa `createSceneManager`, e ninguém importa `main.js`. Rodei de novo o golden agora: saiu idêntico ao `golden.before.json` e é determinístico. Nenhum módulo de `src/` tem efeito colateral no topo, só tabelas puras, então reordenar ou remover imports não muda comportamento. Os scanners que usei estão em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-main/` (`scan-main.mjs`, `deps.mjs`, `scan-scene.mjs`, `toplevel.mjs`).

## Correções

1. **C1(a) `restoreMode`: o padrão aparece 5 vezes, não 6 (quebra de comportamento).** As 5 cópias idênticas estão em 497, 567, 666, 694 e 730. A sexta, em 1250-1255 (fechar a config de mouse), é diferente: `modeBeforeMouse === 'menu'` leva a `'playing'`. Se ela virar `hasEnteredArena ? prev : 'title'`, o modo volta a `'menu'` com o overlay já fechado por `hud.closeMenu?.(false)` (1249). O jogo fica pausado sem nenhum menu na tela. **Correção:** aplicar só às 5 cópias e manter 1250-1255 como está, ou usar `restoreMode(prev === 'menu' ? 'playing' : prev)`.

2. **`app.hud` e `app.combatCtx` ficam `null` entre B3 e B9.** O plano só faz essas atribuições no estado final (B7 e B10). Dois efeitos:
   - `platform.onFullscreenChange` (1289) e `onGamepadChange` (1292) dão TypeError, mas só em fullscreen ou gamepad, que o smoke não testa.
   - Em B6, `drafts.pickUpgrade` passa `null` para `player.applyMastery` e `applyUpgrade`. O default `ctx = {}` de `applyMastery` (heroes.js:897) não se aplica a `null`, e `applyUpgrade` (1167) não tem default. A mudança é silenciosa e o smoke não pega.
   
   **Correção:** a partir de B3, `app.combatCtx = combatCtx` logo depois de 448 e `app.hud = hud` logo depois de 1259.

3. **Mudança de aridade em B1: o eslint `no-undef` não pega chamador esquecido.** O nome importado está definido, então uma chamada no formato antigo passa sem erro. Os chamadores dos builders que o smoke não cobre são 1039, 1049, 1066, 1080, 1095, 1107, 1119, 1177, 1195 e `updateHud` em 1629. **Correção:** em B1, deixar no boot wrappers finos com o nome e a aridade originais, por exemplo `const buildStashModalState = () => buildStashModalStateOf(player, accountStash)`. Assim nenhum chamador muda.

4. **A assinatura `buildZoneInfo(player, sceneManager, monsterManager)` perde `aliveEnemies`.** Ele é parâmetro em 1527, usado em 1558 e passado em 1587. **Correção:** `buildZoneInfo(aliveEnemies, player, sceneManager, monsterManager)`.

5. **A verificação de B7 é impossível do jeito que está escrita.** O `combatCtx` está dentro do closure e nada é exposto em `window`, então não dá para inspecionar pelo console. E "`node -e` não se aplica" está errado: `createCombatCtx` não toca o DOM. **Correção:**
   - Fazer um script Node que extrai via acorn o par chave/tipo (get, valor ou método) do literal em 312-448, chama `createCombatCtx` com um app de stubs e compara com `Object.getOwnPropertyDescriptors`.
   - O objeto tem de continuar um literal simples, com propriedades próprias e enumeráveis, porque monsters.js:2175 e 2199 fazem `{ ...ctx, player }`.
   - A chamada a si mesmo em 361 deve usar a `const` local, não `this`.

6. **Os wrappers da fachada com aridade explícita perdem parâmetros.** O exemplo do plano é `(id, p, ctx) => enterDungeon(W, id, p, ctx)`. Os casos que perdem algo:
   - `setTormentLevel(lvl, ctx, force)` (158);
   - `spawnDynamicEvent(ctx, forcedSpot)` (728);
   - `reset(ctx, player, opts)`, `restoreWorldState(saved, ctx, player)`, `getMinimapData(player, monsters)`.
   
   O golden não exercita `force` nem `forcedSpot`. **Correção:** usar `(...a) => fn(W, ...a)` em todos os métodos ligados a W.

7. **A2 está como opcional, mas W foi definido sem `transition`.** Se A2 não rodar, quatro pontos precisam incluir `transition`: `createWorldState`, os resets em 1119 e 1248, o get/set em 1309-1314 e a lista do codemod de A3. **Correção:** tornar A2 obrigatório. O grep confirma que não há leitor em `src/` nem em `index.html`.

8. **`beforeunload` perde uma remoção de listener.** O `removeEventListener('keydown', onEscapeCapture, { capture: true })` (1875) não está nem em `platform.dispose()` nem na lista do que fica no boot. **Correção:** manter essa linha no boot, usando a mesma referência registrada em 1278. `createModes` deve devolver uma função estável.

9. **O golden não cobre o que A5 e A6 movem.** Faltam:
   - `interact` nos ramos npc, stash, boss_shrine, exit e entrada de dungeon. Nos snapshots, o interagível mais próximo só aparece como campfire ou dungeon, e a saída é chamada direto por `exitDungeon`.
   - O timeout de evento (887-892).
   - `getActiveCampfireAt`, usado por heroes.js:1248.
   - `getWorldMapData`, `setTormentLevel(…, true)` e `spawnDynamicEvent(ctx, forcedSpot)`.
   
   **Correção:** acrescentar esses casos a `scene-golden.mjs` antes de capturar a linha de base.

10. **A checagem de `app.*` precisa ser automática.** "Conferir manualmente" não basta. **Correção:** criar um gate em `verify.sh` que:
    - compara o conjunto de `app\.(\w+)` usados em `src/app/*.js` e `main.js` com as chaves devolvidas por cada `createX` mais o literal `app`;
    - falha em chave faltando;
    - falha em chave duplicada entre fábricas, porque `Object.assign` sobrescreve sem avisar.
    
    O grep de estado velho capturado também deixa passar `const player = S.player` no topo da fábrica. Trocar por uma checagem AST.

11. **O smoke é comparado no olho.** Em B5, B6, B10 e B11, os caminhos movidos só têm checagem manual. **Correção:**
    - gravar a saída da linha de base e fazer `diff`, mascarando `t`/`runTimeSec`;
    - colocar em `smoke-deep`, antes do passo 0: Esc abre e fecha o menu, menu → config de mouse → voltar, draft de level-up com save semeado, compra no alquimista com ouro semeado, Tab → trocar de herói no meio da run.

12. **São 30 `let` no boot, não 29.** São 4 em 81-92, 22 em 94-116, mais 118, 120, 1281 e 1698. O S tem 32 nomes: 30 − `resizeObserver` + as 3 filas. A conta do plano (29 − 1 + 3) dá 31.

13. **B2 cria um `const S` duplicado.** O codemod insere `const S = {}` antes da linha 81 (veja `reference/main.S-codemod.js:84`). Trocar só 94-122 por `const S = createRunState(...)` gera duas declarações. **Correção:** voltar 81-92 para `const` locais passados como argumentos. Chamar `createRunState` na posição da linha 94, com `loadRecords()` e depois `loadAccountStash()`, nessa ordem.

14. **A referência do codemod e um risco estão desatualizados.** `reference/main.S-codemod.js` veio de uma versão das 09:02 que importava `BLACKSMITH_OFFERS`, `ALCHEMIST_OFFERS` e `getBlacksmithCost`. O `main.js` atual não importa: o diff normalizado mostra só essas 3 linhas mais `const S`. A nota de risco sobre esses imports está velha. `hud.js` (08:55), `inventory.js` (08:51) e `index.html` também mudaram. **Correção:** o congelamento do passo 0 deve cobrir esses arquivos, não só `main.js`.

15. **As listas de dependências por módulo estão incompletas.** Uma IA vai ler essas listas depois.
    - **gameLoop:** precisa de `app.resolveDesiredMusicTheme` (1848), então `createModes` tem de exportá-la. Usa também `saveCurrentCampaign` (1843), `flushCombatActions`, `pollFrameInput`, `stepTransition`, `renderCurrentFrame`, `updateHud` e `persistRunStats`. Lê `S.mode`, `S.hasEnteredArena`, `S.records` e `S.player`.
    - **heroSession:** precisa de `app.syncViewportSize` (936), `openHeroSelect` (882), `saveCurrentCampaign` (963), `syncAudioState`, `updateHud` e `persistRunStats`.
    - **platform:** usa `app.hud`.
    - **inputActions:** usa `toggleFullscreen`, `toggleWorldMap`, `toggleInventory`, `openHeroSelect`, `closeHeroSelect`, `respawnCurrentZone`, `persistRunStats` e `updateHud`.
    - **modes:** lê `S.accountStash`.
    - **sceneTransitions:** lê `S.player`.

16. **`buildNpcModalState(player, npc, clearedDungeons)` remove o fallback `activeNpc` (592).** Hoje isso é equivalente só porque todo chamador passa um npc não nulo (guarda em 676) ou o próprio `activeNpc` (1066, 1080, 1095, 1177, 1195). **Correção:** documentar isso num comentário ou passar `activeNpc` explicitamente.

17. **Nit, granularidade:** cerca de 18 dos 27 módulos estimados ficam abaixo de 150 linhas, e a meta é "a maioria entre 150 e 600". Fusões possíveis:
    - `sceneConstants` + `sceneUtils` + `npcFacing` (cerca de 150);
    - `worldState` + `progression`;
    - `interactables` + `interactions` (cerca de 280);
    - `runState` dentro do boot.
    
    Menos arquivos também significa menos imports e chaves de `app` para errar.

Não rodei o eslint, o build nem o smoke. Só li o código, rodei os scanners e rodei de novo o golden, então os itens 2, 3, 5 e 9 vêm de leitura do código e não de uma execução.

</details>

### world — /Users/rheavictor/Code/apps/genesis-rpg/src/world/overworld.js, /Users/rheavictor/Code/apps/genesis-rpg/src/world/dungeons.js, /Users/rheavictor/Code/apps/genesis-rpg/src/engine/arena.js, /Users/rheavictor/Code/apps/genesis-rpg/src/world/sceneManager.js, /Users/rheavictor/Code/apps/genesis-rpg/scripts/build.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/world-arena/inventory.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/world-arena/inner.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/world-arena/methods.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/world-arena/snapshot.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/world-arena/golden.json, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/world-arena/ow.txt, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/world-arena/dg.txt, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/world-arena/ar.txt

MEDIDO (2026-12-05, parser acorn): overworld.js tem 2204 linhas, dungeons.js 1338 e arena.js 746. O enunciado dizia 2194 e 1294, então os arquivos mudaram depois daquela contagem. Antes de cada passo é preciso rodar o inventário de novo.

overworld.js já tem funções puras no topo, mas uma só delas, buildOverworldContent (726-1588, 863 linhas), mistura quatro coisas: helpers de prop, o posicionamento de ~170 props de decor feito com chamadas, tabelas de dados (campfires, baús, NPCs, camps, destrutíveis, entradas) e pushes em props/colliders cuja ordem importa. O resto do arquivo junta geração de terreno (205), overlays de água e pontes (280, com 6 blocos quase iguais), autotile e minimapa, bake do background, foam e a factory createOverworld (281).

dungeons.js mistura quatro coisas: dados (DUNGEON_DEFS com layouts ASCII, 232 linhas), geração (um loop de 334 linhas que despacha cada caractere do layout), duas portas montadas com código quase igual, e runtime (colisão, update, ações de puzzle), tudo dentro do closure de createDungeonScene (942 linhas).

arena.js está quase todo morto. Nenhum arquivo importa createArena (medido com grep). Só WORLD_BOUNDS (skills.js:81 e 496) e BIOMES[x].name (monsters.js:2632) são usados. ctx.arena em main.js:316-318 aponta para a cena ativa, então ctx.arena?.setBiome?.() em monsters.js nunca faz nada.

DUPLICAÇÃO MEDIDA entre overworld e dungeons (diff normalizado):
- resolveCirclePush e resolveRectPush são idênticos: ow 1883-1918 e dg 265-299.
- clampPos é idêntico, só mudam os nomes: ow 1945-2008 e dg 956-1017.
- isWalkBlocked é equivalente: ow 2010-2034 e dg 1019-1042.
- isWallBlocked é DIFERENTE: a dungeon também bloqueia SOLID_DOOR e o overworld ignora colliders com tag 'campfire'. Fica em ow 2036-2061 e dg 1044-1068.
- ensureBgBuffer (ow 1934-1943, dg 945-954) e a cópia do fillBackground (ow 2063-2086, dg 1070-1092) só diferem na função de bake e na cor da borda.
- applyRegionTintToRect (ow 1700-1707) é igual a tintRect (dg 301-308).
- u32Color (ow 140-142) é igual a u32 (dg 1336-1338).

FORMA ALVO: os arquivos atuais viram fachadas que re-exportam os mesmos nomes, então sceneManager, skills e monsters não mudam. Os módulos novos ficam em src/world/overworld/ (constants, regions, palette, terrain, waterOverlays, tileGrid, background e content/*), src/world/dungeon/ (constants, defs, background, layout, tileEntities, doors, ambientFx, runtime), src/world/shared/ (gridCollision e bgBuffer, numa etapa posterior) e src/engine/arena/biomes.js. As tabelas de dados viram factories que devolvem objetos novos a cada chamada, nunca constantes de módulo.

Ferramenta de verificação pronta: snapshot.mjs roda em Node sem assets e tira um fingerprint de todas as cenas: ordem de props e colliders, opções dos fx, grids, buffers, uma sonda de colisão e o estado depois de update e do puzzle. Medido: é determinístico e detecta a troca de um único seed.

**Módulos propostos:**
- `src/world/overworld/constants.js` (~25 linhas): Constantes do overworld: dimensões, códigos de terreno e de solidez, defaults de camp. É uma folha, sem imports.
- `src/world/overworld/regions.js` (~120 linhas): Tabela das 7 regiões e o lookup de região por posição.
- `src/world/overworld/palette.js` (~45 linhas): Cores de fallback e do minimapa, calculadas no import via hex().
- `src/world/overworld/terrain.js` (~210 linhas): Gera terrain, bridgeMask, rampMask e solidGrid a partir do layout pintado.
- `src/world/overworld/waterOverlays.js` (~285 linhas): Foam tiles, rochas animadas na água e overlays das 6 pontes. Depois de virar tabela (passo opcional 13) cai para cerca de 130 linhas.
- `src/world/overworld/tileGrid.js` (~140 linhas): Autotile e grid de tiles com região, mais as cores do minimapa.
- `src/world/overworld/background.js` (~190 linhas): Bake do buffer de fundo (com assets e no fallback), tint regional e foam animada da costa.
- `src/world/overworld/content/propSpec.js` (~25 linhas): Molde padrão de um prop com sprite.
- `src/world/overworld/content/decor.js` (~245 linhas): buildRegionDecor(props, colliders): helpers add* mais o posicionamento de prédios, árvores, decor e ovelhas das 7 regiões, na mesma ordem de push.
- `src/world/overworld/content/campfires.js` (~100 linhas): buildCampfires(props, colliders): cria a tabela nova a cada chamada, faz os pushes de prop e collider e devolve campfires.
- `src/world/overworld/content/landmarks.js` (~145 linhas): POIs com fx: stash e boss shrine, poison pools, fxProps regionais, entradas de dungeon e props de portal. Cada um é uma função, para o orquestrador manter a ordem original de push.
- `src/world/overworld/content/chests.js` (~212 linhas): makeOverworldChests(): dados puros, objetos novos a cada chamada.
- `src/world/overworld/content/npcs.js` (~95 linhas): Snap de yaw, pose idle (função de módulo) e makeNpcs().
- `src/world/overworld/content/encounters.js` (~90 linhas): makeCampSpawns() e makeOverworldDestructibles(): dados puros.
- `src/world/overworld/content/index.js` (~55 linhas): buildOverworldContent(): orquestra na ordem exata (decor, campfires, stash+shrine, poisonPools, fxProps, entrances, chests, npcs, camps, destructibles, props de portal, sort) e devolve o mesmo objeto, incluindo makeNpcIdlePose.
- `src/world/shared/gridCollision.js` (~160 linhas): Colisão comum às cenas em grid. No passo 5 recebe resolveCirclePush e resolveRectPush. No passo 11 ganha createGridCollision({width, height, cols, rows, tileSize, solidGrid, colliders, isWallCell, skipWallTag}) -> {clampPos, isWalkBlocked, isWallBlocked}.
- `src/world/shared/bgBuffer.js` (~70 linhas): Etapa posterior: buffer de fundo lazy com re-bake quando os assets carregam, cópia da fatia da câmera com cor de borda, tintRect e u32.
- `src/world/dungeon/constants.js` (~15 linhas): Dimensões e códigos de solidez da dungeon. É uma folha.
- `src/world/dungeon/defs.js` (~236 linhas): DUNGEON_DEFS: dados das 4 dungeons e seus layouts ASCII. Usa PAL no import.
- `src/world/dungeon/background.js` (~100 linhas): Bake do fundo da dungeon (com assets e no fallback). O import de getSprite, que não é usado, sai.
- `src/world/dungeon/layout.js` (~380 linhas): parseDungeonGrid(def, cols, rows) devolve {grid, doorCells, doorCoordList, secretCoordList}. populateDungeonTiles(st) percorre os tiles, preenche solidGrid, minimapa e arrays de entidades e devolve {spawnPoint, bossSpawn}. isWallAt e os 5 contadores viram locais. São cerca de 380 linhas no passo 7 e cerca de 150 depois do 7b.
- `src/world/dungeon/tileEntities.js` (~240 linhas): Passo 7b: um builder puro por caractere do layout: decor de parede (spout, banner, tocha), botão, baú secreto, espinho, escada, pilar com collider, alavanca, baú, mímico, barril ou caixote, vanguarda, boss, caveira de chão.
- `src/world/dungeon/doors.js` (~100 linhas): buildDungeonDoors(st): boss gate (D) e secret gate (E), cada um com collider rect. Depois o cálculo de bounding box vira um helper e o arquivo cai para cerca de 60 linhas.
- `src/world/dungeon/ambientFx.js` (~50 linhas): addBossRoomFx(st, bossSpawn): braziers, cristais e tesla coils da sala do boss.
- `src/world/dungeon/runtime.js` (~185 linhas): Runtime da dungeon. createDungeonUpdate(st, getScene) é dono do clock e anima espinhos, props, baús e portal. createDungeonActions(st, getScene) devolve openGate, solvePuzzle, checkPuzzleButtons, activateExitPortal e getActiveSpikeAt.
- `src/engine/arena/biomes.js` (~190 linhas): Dados de BIOMES. Hoje só .name tem uso, em monsters.js:2632. hex() roda no import.
- `src/engine/arena/biomeRender.js` (~300 linhas): Alternativa B, só se o dono NÃO aprovar remover o legado morto: render procedural do bioma.
- `src/engine/arena/biomeProps.js` (~185 linhas): Alternativa B, só se o dono NÃO aprovar remover o legado morto: pilares e props com fx do bioma.

**Estado compartilhado:** OVERWORLD, createOverworld (1924-2204): - Estado const, calculado uma vez: terrain, bridgeMask, rampMask, solidGrid, waterDecor, groundOverlays, foamTiles, content, tileGrid, minimapColors. - Estado let: bgBuffer e bgBakedWithAssets (só ensureBgBuffer escreve) e clock (update escreve, fillBackground lê para o frame do foam). Como cada parte recebe o estado: - ensureBgBuffer (passo 12) vira createLazyBgBuffer(OVERWORLD_WIDTH, OVERWORLD_HEIGHT, (buf) => bakeOverworldBuffer(buf, tileGrid, terrain)). bgBuffer e bgBakedWithAssets passam a ser privados desse closure; ninguém mais lê, e o getter bgBuffer da cena só chama ensureBgBuffer. - clampPos, isWalkBlocked e isWallBlocked (passo 11) leem só solidGrid e content.colliders. Recebem as REFERÊNCIAS: createGridCollision({ width: OVERWORLD_WIDTH, height: OVERWORLD_HEIGHT, cols: OVERWORLD_COLS, rows: OVERWORLD_ROWS, tileSize: TILE_SIZE, solidGrid, colliders: content.colliders, isWallCell: (s) => s === SOLID_WALL, skipWallTag: 'campfire' }). O grep mediu que nenhum arquivo reatribui .colliders, .props ou .solidGrid, então a referência fica válida. - fillBackground e update FICAM na factory, porque compartilham clock e são pequenos. buildOverworldContent: os arrays props e colliders (mutados por push) passam como parâmetros explícitos para buildRegionDecor(props, colliders), buildCampfires(props, colliders), addStashAndShrine, addRegionFxProps e addDungeonPortalProps(props, entrances). addBuilding, addTree, addSolidDecor e addSoftDecor fecham sobre props e colliders, por isso vão JUNTO com os posicionamentos para dentro de buildRegionDecor. makeNpcIdlePose não depende do closure (só de STAND), vira função de módulo e continua no objeto devolvido, porque update chama content.makeNpcIdlePose. Toda tabela vira factory: createOverworld() é chamado 3 vezes (sceneManager.js:117, 1106, 1220) e os objetos mudam em runtime (chests.opened e flashTimer, campfires.unlocked, destructibles.hp, npc.pose, ovelha wx/wz/flipX, fx.t). O snapshot mede isso em 'fresh: true'. DUNGEON, createDungeonScene (393-1334): - Const: def, cols, rows, width, height, total, grid, solidGrid, minimapColors, os arrays props, groundOverlays, spikes, buttons, chests, levers, doors, destructibles, colliders, pillarColliders e vanguardSpawns, além de doorCells, doorCoordList, secretCoordList, miniWall, miniFloor, miniPit, miniSpike, miniDoor, isWallAt e scene. - let reatribuídos SÓ no loop 464-797: spawnPoint (615) e bossSpawn (770). - let só mutado: exitPortal (wx e wz em 628-629). - Contadores monsterCounter, chestCounter, destCounter, pillarCounter e wallDecorSlot: usados só no loop. - bgBuffer, bgBakedWithAssets e clock: clock só em update. A fachada monta um objeto explícito: st = { def, cols, rows, width, height, grid, solidGrid, minimapColors, doorCells, doorCoordList, secretCoordList, mini: { wall: miniWall, floor: miniFloor, pit: miniPit, spike: miniSpike, door: miniDoor }, props, groundOverlays, spikes, buttons, chests, levers, doors, destructibles, colliders, pillarColliders, vanguardSpawns, exitPortal } Como cada parte usa st: - populateDungeonTiles(st) recebe isWallAt e os contadores como locais, começa spawnPoint com { wx: 208, wz: 752 } e devolve { spawnPoint, bossSpawn }. Na fachada os dois viram const, porque nada reatribui depois. - Antes das ações, a fachada faz st.spawnPoint = spawnPoint. - buildDungeonDoors(st) lê doorCoordList, secretCoordList, cols e rows e escreve colliders e doors. - addBossRoomFx(st, bossSpawn) lê def e width e escreve props e colliders. - createDungeonUpdate(st, getScene) é dono do clock e lê spikes, props, chests e exitPortal, além de getScene().spikesDisabled. - createDungeonActions(st, getScene) lê o seguinte: - openGate: levers, doors, solidGrid, cols, minimapColors, mini.floor, width. - solvePuzzle: buttons, spikes, doors, solidGrid, cols, minimapColors, mini.floor, spawnPoint. - checkPuzzleButtons: buttons e chama getScene().solvePuzzle. - activateExitPortal: exitPortal, def. - getActiveSpikeAt: spikes. getScene = () => scene só pode ser chamado em runtime, nunca durante a construção, por causa da TDZ do const scene. No literal da cena, os métodos ficam na mesma posição das chaves (openGate: actions.openGate, ...) para manter a ordem das chaves e os getters portal e bgBuffer; nada de Object.assign depois. Nenhum método usa this. ARENA: o closure de createArena (width, height, bgBuffer, pillars, props, colliders, arena) é código morto e não precisa de ctx. BIOMES e WORLD_BOUNDS são dados de módulo, sem estado mutável.

**Riscos:**
- Tabela de dados movida para const de módulo vira estado mutável compartilhado: createOverworld() roda de novo em sceneManager.js:1106 e 1220, createDungeonScene roda a cada entrada, e chests, campfires, destructibles, npcs e ovelhas mudam em runtime. → Toda tabela vira factory (makeX()) chamada dentro do build, com createFx também dentro da função. O snapshot confere 'fresh: true' (chamadas diferentes não compartilham objetos).
- Ordem de push em props e colliders. A ordem dos colliders muda o resultado de clampPos, que empurra em sequência. Props com o mesmo wz seguem a ordem de inserção porque o sort é estável. No original o loop de fxProps (1121) roda DEPOIS de stash e shrine (1091, 1110), embora a tabela seja declarada antes (1057). → O orquestrador content/index.js chama na ordem exata: decor, campfires, stash+shrine, poisonPools, fxProps, entrances, chests, npcs, camps, destructibles, portal props, sort. O snapshot hasheia props e colliders em ordem, mais a sonda collisionProbe.
- Import circular ou TDZ: um submódulo que importe da fachada (overworld.js ou dungeons.js), que por sua vez importa o submódulo, quebra no import (FALLBACK_COLORS e DUNGEON_DEFS são avaliados no import). → Regra: submódulos importam só de constants.js, de módulos irmãos, de vendor e de engine/assets.js. Checagem em cada passo: grep -rn "overworld.js'\|dungeons.js'" src/world/overworld src/world/dungeon precisa voltar vazio. Hoje o grafo não tem ciclo (assets.js e camera.js não importam nada do jogo).
- Código que roda no import: hex() em FALLBACK_COLORS, MINIMAP_PAL e BIOMES; PAL em DUNGEON_DEFS e fxProps. → Cada módulo importa hex ou PAL direto de vendor/pixelfx/src/core/index.js. Nenhum createFx no topo de módulo.
- Bug que já existe em build.mjs: o node --check em lote só valida o PRIMEIRO arquivo de cada lote de 64. Medido: `node --check ok.mjs bad.mjs` sai com 0. O verificador de imports também só confere se o arquivo existe, não se o export nomeado existe. → Em cada passo, validar arquivo por arquivo com `for f in ...; do node --check "$f"; done` e rodar snapshot.mjs, que importa os módulos em Node e falha se faltar export nomeado. Pastas novas sob src/ são copiadas pelo cpSync recursivo do build sem configuração.
- O snapshot em Node só cobre o caminho sem assets (isAssetsLoaded() false). O bake com tiles e sprites e o foam real só rodam no browser. → Tirar screenshots de referência no passo 0 (spawn do overworld e entrada da crypt_courtyard). Nos passos 3, 4, 7 e 12, comparar no browser com agent-browser headless (sessão própria, AGENT_BROWSER_AUTO_CONNECT desligado, fechar no fim), com npm run build e npm start em http://localhost:8080, sem erros no console.
- As faixas de linha mudaram desde o enunciado (2204/1338 medidos contra 2194/1294 citados). Pode haver outra sessão editando esses arquivos. → Antes de cada passo, rodar inventory.mjs de novo e regenerar golden.json. Um passo por vez, com checkpoint.
- O projeto não é repositório git, então não há rollback. → Passo 0: checkpoint com git init + commit (com OK do dono) ou tar fora do projeto. Um commit por passo verificado.
- isWallBlocked NÃO é idêntico entre as cenas: a dungeon também bloqueia SOLID_DOOR e o overworld ignora colliders com tag 'campfire'. Unificar sem parâmetro muda o comportamento dos projéteis. → createGridCollision recebe isWallCell e skipWallTag explícitos por cena. O snapshot collisionProbe precisa dar igual nas 5 cenas.
- Ao mover os métodos da cena da dungeon, trocar o literal por Object.assign muda a ordem das chaves e pode quebrar os getters portal e bgBuffer. → Manter o literal com as mesmas chaves na mesma posição, apontando para as funções de createDungeonActions. getScene só é chamado em runtime.
- Remover o legado de arena.js. monsters.js tem um modo 'arena' que chama ctx.arena?.setBiome?.(), mas ctx.arena é a cena ativa (main.js:316-318), então já é no-op. A alcançabilidade desse modo em monsters.js foi inferida e não medida. → Remover só com OK do dono. Manter BIOMES (.name é usado) e WORLD_BOUNDS. Se o dono não aprovar, aplicar a alternativa B (biomeRender.js e biomeProps.js), que só move código.
- Outros agentes podem dividir arquivos vizinhos (sceneManager, monsters) e criar pastas com nomes conflitantes, ou mudar os imports da fachada. → As fachadas mantêm exatamente os mesmos exports (o snapshot compara a lista). Avisar o orquestrador dos nomes de pasta src/world/overworld/, src/world/dungeon/, src/world/shared/ e src/engine/arena/.

<details><summary>Revisão</summary>

**Veredito: dá para seguir, com as correções abaixo.** A divisão em módulos está certa. O ponto fraco é a verificação: o `snapshot.mjs` não detecta 4 tipos de quebra que medi neste plano.

**O que conferi e está correto:**
- **Cobertura:** o scanner `verify-world/scan.mjs` confirma que as faixas do inventário cobrem todos os statements de topo, mais os internos de `buildOverworldContent`, `createOverworld`, `createDungeonScene` e `createArena`.
- **Variáveis livres:** o `verify-world/free.mjs` bate com os imports e parâmetros planejados em todos os módulos, com uma exceção (item 2).
- **Duplicações:** as que o plano cita conferem no diff normalizado.
- **Imports:** não há ciclo, e o tokenizer do `build.mjs` reconhece `export {…} from` e pastas novas.
- **Bug do `node --check`:** confirmado (`ok.mjs bad.mjs` sai com 0).
- **Ordem do `createFx`:** os módulos fx não têm RNG global e `rand` é um hash puro. Mudar a ordem das chamadas de `createFx` entre módulos não altera nada.

## Correções

1. **O `snapshot.mjs` não vê aliasing, tabelas compartilhadas nem o runtime depois do puzzle.** Medi com 4 mutantes numa cópia do projeto; nos 4 o diff contra o golden deu 0 linhas:
   - **m1:** `campfires` virou const de módulo. É um bug real, porque `sceneManager.js:245` faz `cf.unlocked = true` e `reset()`/`restoreWorldState()` herdariam o estado anterior. O teste `fresh` só compara `createOverworld().chests !== createOverworld().chests`, e isso sempre dá true para qualquer array criado dentro da chamada.
   - **m2:** o espinho que vai para `groundOverlays` virou cópia. O renderer desenha `terrainOverlays` (`renderer.js:4520`), então o espinho desenhado para de animar.
   - **m3:** `colliders.push({...doorCollider})`. O portão do boss continua sólido depois da alavanca (`monsters.js:2836` lê `colliderRect`).
   - **m4:** `update` ignora `spikesDisabled`. O snapshot nunca chama `update` depois de `solvePuzzle`, e também nunca chama `checkPuzzleButtons`.

   **Correção:** rodar também o `verify-world/snapshot-extra.mjs` em todo passo. Ele é determinístico e pega os 4 mutantes. Faz três coisas:
   - um fingerprint com `$ref`, que registra quais campos apontam para o mesmo objeto;
   - uma varredura dos objetos compartilhados entre duas chamadas (o baseline permitido é `.regions`, `.regions.[]` e `.dungeonEntrances.[].palette`);
   - o pós-puzzle: `checkPuzzleButtons`, mais 150 frames de `update` e uma sonda de colisão.

   Isso pesa mais nos passos 4b/4c, 7/7b, 8 e 13.

2. **`layout.js` no passo 7: faltam imports.** A tocha dentro do loop (`dungeons.js:513-526`) usa `createFx`, `torchMod`, `PAL.ice` e `PAL.arcane`. O plano só lista `rand` e as constantes. Esses imports precisam estar lá até o 7b levá-los para `tileEntities.js`.

3. **`tileEntities.js` (7b): os builders não são puros.**
   - `chestCounter` é compartilhado entre `C` e `M`, e `destCounter` entre `B` e `K`.
   - `monsterCounter` é lido em `idxInVg` antes do `++`.
   - O id do botão vem de `buttons.length + 1`.
   - `wallDecorSlot++` roda antes do branch e alimenta o `frameIdx` do spout e o seed da tocha.
   - `^` faz push do mesmo objeto em `spikes` e `groundOverlays`, e ainda escreve `minimapColors[i]`.
   - `P` faz push do mesmo `pCol` em `colliders` e `pillarColliders` (`monsters.js:1958`).
   - `S` reatribui `spawnPoint` e `X` muta `exitPortal`.

   **Correção:** os builders recebem `(def, c, r, wx, wz, n)` e só devolvem objetos. Todo push, todo `++` e toda mutação ficam no loop, na ordem atual.

4. **`createDungeonUpdate` e `createDungeonActions` (passo 8):** `spikesDisabled`, `gateUnlocked`, `puzzleSolved` e a chamada `solvePuzzle` precisam ser lidos de `getScene()` a cada chamada, nunca guardados em `st`. Só o `snapshot-extra` (m4) pega esse erro.

5. **Edição concorrente, medida durante esta revisão:** `src/main.js` mudou às 09:00:19, e `overworld.js`, `dungeons.js`, `index.html` e `styles.css` mudaram às 08:41 de hoje. Rodar o inventário de novo não evita perder uma edição feita entre "mover" e "gravar a fachada". **Correção:** registrar o sha dos 3 arquivos no início de cada passo e abortar se mudar antes de gravar. Pedir ao orquestrador uma trava exclusiva de `src/world/*` e `src/engine/arena.js`. No passo 0, criar um `.gitignore` com `dist/`.

6. **Caminho com assets (passos 3, 6 e 12):** comparar screenshot com cena animada (água, foam, fx, ovelhas) não pega um tint errado de peso 0,08. **Correção:** no browser headless, rodar `await (await import('/src/engine/assets.js')).loadAllAssets()`. Depois `createOverworld()` e `createDungeonScene(id)`, e o hash SHA-1 de `ensureBgBuffer()` e de uma fatia de `fillBackground` após `update(0.5)`. Gerar esse golden antes do passo 3 e repetir nos passos 3, 6 e 12. É o mesmo módulo do jogo, então o estado de assets é compartilhado.

7. **Passo 10: a verificação descrita está errada.** Remover `createArena` e `WORLD_WIDTH` também muda `ar.exports`. Além disso, a linha `ar.createArena('crypt')` do `snapshot.mjs` lança TypeError se não for removida. O diff esperado é `ar.exports` sem esses dois nomes, mais a remoção de `ar.arena`.

8. **Passo 9 é trabalho jogado fora se o dono aprovar o 10.** Depois da remoção, `arena.js` fica só com `WORLD_BOUNDS` e `BIOMES`, cerca de 195 linhas, dentro da meta. A pergunta do passo 10 deve vir antes; o 9 só faz sentido na alternativa B.

9. **Imports das fachadas:**
   - `export { X } from` não cria binding local, e `createOverworld` usa essas constantes. A fachada precisa de `import` mais `export`.
   - A fachada do overworld ainda precisa de `FALLBACK_COLORS` (linha 2067), `isAssetsLoaded`, `clamp` e `SOLID_NONE`/`SOLID_WALL` (até o passo 11), além de `resolveRegionIdAt`.
   - A fachada da dungeon precisa de `createFx` e `portalMod` (`exitPortal`, linha 424) e de `u32` (linhas 447-451 e 1074).
   - No 4a, `content/index.js` precisa dos 9 imports de vendor mais `createPropSpec`, até o 4c.

10. **`addStashAndShrine` e `addDungeonPortalProps`:**
    - `addStashAndShrine` precisa devolver `{stashChest, bossShrine}`: são os mesmos objetos que entram em `props`, e `sceneManager.js:1016` e `:1020` os leem.
    - `addDungeonPortalProps` precisa reusar `ent.fx` sem criar outro. Hoje esse fx avança 2× por frame, porque é atualizado no loop de props e no de entradas.

11. **Pontes definidas duas vezes:** em `markBridge`, linhas 369-380, e nos overlays, 491-697. O plano as separa em `terrain.js` e `waterOverlays.js`, e a tabela do passo 13 só cobre os overlays. Se o passo 13 for feito, uma tabela única deve alimentar os dois arquivos.

12. **Detalhes menores:**
    - O glob `src/world/overworld/*.js` do `node --check` não pega `content/`. Na prática é redundante, porque o import do snapshot já faz o parse.
    - O nome `src/world/dungeon/` destoa de `dungeons.js`; sugiro `src/world/dungeons/`.
    - O uso de `BIOMES` está em `monsters.js:2656`, não em 2632.
    - `u32` é helper de cor e não combina com `bgBuffer.js`.
    - `inventory.mjs` depende do acorn de outro projeto (`jullias-place/node_modules`).

O projeto original não foi alterado. Testei tudo numa cópia em `verify-world/`.

Arquivos (scripts e saídas):
- `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-world/scan.mjs`
- `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-world/free.mjs`
- `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-world/snapshot-extra.mjs`
- `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-world/x_proj.json` (baseline do snapshot-extra)

Não verifiquei: o browser, o `npm run build` e o conteúdo detalhado das 6 pontes.

</details>

### data — /Users/rheavictor/Code/apps/genesis-rpg/src/game/heroes.js, /Users/rheavictor/Code/apps/genesis-rpg/src/engine/organicSprites.js, /Users/rheavictor/Code/apps/genesis-rpg/src/game/upgrades.js, /Users/rheavictor/Code/apps/genesis-rpg/src/game/inventory.js

HOJE: os 4 arquivos misturam tabelas de dados enormes com lógica. heroes.js (1695 linhas) junta catálogo de modelos visuais, a tabela HEROES (371 linhas), poses procedurais e uma factory createPlayer de 1056 linhas que é quase toda um único objeto literal `player` com 30 métodos (update de 289 linhas, HUD snapshot de 137, save/restore, equipamento, poções, stance). organicSprites.js (1539) mistura metadados de modelo, paletas por classe×modelo (CLASS_PRESETS, 282 linhas), primitivas de raster, armas/props, headgear, o construtor do herói (338 linhas) e o blit final. upgrades.js (1065) tem ~620 linhas de dados (UPGRADE_POOL com callbacks apply, MASTERY_BRANCHES) e ~430 de lógica. inventory.js (1814) mistura constantes, GEAR_POOL (527 linhas, montado na importação via buildTemplate), ofertas de ferreiro/alquimista, QUEST_CHAIN, ENCHANT_ELEMENTS e a lógica de loot, loja, quests, encantamento, fusão e baú.

ALVO: dados puros em src/data/* (10 arquivos), lógica em pastas por domínio (src/engine/organic/*, src/game/inventory/*, src/game/hero/*). Os 4 arquivos originais continuam no mesmo caminho como fachadas que reexportam exatamente os mesmos nomes, então nenhum chamador muda (main.js, monsters.js, skills.js, renderer.js e os import() dinâmicos do hud.js). Resultado medido no protótipo: 32 módulos, o maior com 531 linhas (data/gearPool.js); inventory.js vira fachada de 20 linhas, organicSprites.js fica com 126, heroes.js com cerca de 290 depois de limpar imports, upgrades.js com 435.

COMO FOI VALIDADO: apliquei o plano inteiro numa CÓPIA em /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/heroes-upgrades-inventory/p8 com o script apply.mjs, aplicando os passos 1 a 8 de forma cumulativa. Em todos os passos: node --check passou em todos os arquivos, npm run build passou, o snapshot dourado (golden.mjs) ficou byte a byte idêntico ao original e undeclared.mjs não acusou nenhum identificador sem import. O DFS dos 48 módulos alcançáveis a partir de main.js não achou nenhum ciclo. O boot headless do p8 (NEW RUN → Cleric → modelo 2 → Confirmar & Jogar → teclas d d d s 1 2 3 x) terminou sem erros no console, igual ao original. O golden.mjs reage a mudanças reais: a mutação de uma constante de pose e outra de movimento alterou os hashes de sprites e dos 6 heróis. As faixas de linha abaixo valem para o snapshot de 2026-12-05 08:51:56 (md5 heroes e1b76f16…, organicSprites b5e535f2…, upgrades fd607329…, inventory 736c8f99…).

**Módulos propostos:**
- `src/data/visualModels.js` (~90 linhas): Catálogo dos 3 modelos visuais: a seleção de herói (HERO_VISUAL_MODELS) e a configuração do renderer orgânico (ORGANIC_*). Os dois ficam lado a lado, o que deixa a duplicação visível.
- `src/data/organicClassPresets.js` (~282 linhas): Paletas e traços artesanais por classe × modelo
- `src/data/heroes.js` (~371 linhas): Definição das 6 classes jogáveis (stats, labels, ataque, defesa, skills)
- `src/data/upgradePool.js` (~251 linhas): Cartas de upgrade com seus callbacks apply(mods) e o índice por id
- `src/data/masteryBranches.js` (~382 linhas): Maestrias de nível 5 e 10 por classe e o índice por id
- `src/data/items.js` (~47 linhas): Constantes de item: slots, raridades, limites, custos, materiais de farm
- `src/data/gearPool.js` (~531 linhas): Templates de equipamento (52 itens) e o índice por templateId. As chamadas buildTemplate ficam como estão.
- `src/data/shopOffers.js` (~81 linhas): Ofertas do ferreiro e do alquimista
- `src/data/questChain.js` (~66 linhas): Cadeia de quests do Comandante Vane
- `src/data/enchantElements.js` (~48 linhas): Elementos de encantamento
- `src/engine/organic/grid.js` (~73 linhas): Grade de trabalho reutilizável, IDs de material e primitivas de pixel
- `src/engine/organic/props.js` (~263 linhas): Armas e itens de mão (livro, cajados, espada, maça, foice, escudo, arco, fetiche)
- `src/engine/organic/headgear.js` (~212 linhas): Camada de headgear e cabelo (switch por spec.headgear)
- `src/engine/organic/heroBuilder.js` (~346 linhas): Monta o herói em camadas: pernas, capa, torso, cabeça, braços e equipamento. É paramétrico no modelo; não existe uma função por modelo para separar sem reescrever.
- `src/engine/organic/blit.js` (~162 linhas): Downscale da grade para o frame, com skin/flash, dither Bayer e contorno
- `src/game/inventory/gearNormalize.js` (~37 linhas): Módulo folha: normalização de bônus e visuais e buildTemplate. Fica separado para que data/gearPool.js não forme ciclo com gearItems.js.
- `src/game/inventory/materials.js` (~37 linhas): Materiais de farm do jogador
- `src/game/inventory/gearItems.js` (~202 linhas): Ciclo de vida do item (clonar, criar, sortear loot, dar ao jogador), agregação de stats e o ÚNICO dono dos contadores invSeed/itemUidSeq
- `src/game/inventory/shops.js` (~239 linhas): Ações de ferreiro e alquimista
- `src/game/inventory/quests.js` (~283 linhas): Estado, avanço, aceite e recompensa das quests
- `src/game/inventory/forge.js` (~197 linhas): Encantar e fundir 3 em 1
- `src/game/inventory/stash.js` (~65 linhas): Baú compartilhado da conta
- `src/game/hero/poses.js` (~193 linhas): Poses procedurais de idle e walk por classe e stance
- `src/game/hero/playerStance.js` (~85 linhas): Skills/maestria sincronizadas, sprint, estilo visual e troca de stance. Métodos sem closure, viram funções (player, ...args).
- `src/game/hero/playerLoadout.js` (~135 linhas): Poções, equipar, desequipar e vender itens
- `src/game/hero/playerSave.js` (~126 linhas): Serialização e restauração da run
- `src/game/hero/playerHud.js` (~139 linhas): Snapshot de leitura para o HUD
- `src/game/hero/playerUpdate.js` (~379 linhas): Loop por frame (timers, regen, fogueira, mira, movimento, pose, visibilidade), dano, revive e disparo de ação. Recebe o estado mutável explícito `st`.

**Estado compartilhado:** createPlayer (heroes.js:640-1695): a closure tem 3 consts imutáveis (id, meta, initialVisualStyle; skillSlots vira player.skills) e 6 lets mutáveis em 680-685: animClock=0, walkClock=0, stepTimer=0.08, campfireHealTimer=0.25, lastInput=null, hurtElapsed=0. Os métodos sempre usam `player.` e nunca `this` (conferido por AST), e ninguém reatribui player.id no projeto. - Fase A (sem estado, passo 7): os métodos que só leem `player` viram funções `(player, ...args)`. usePotion também recebe `meta`, e getHudSnapshot recebe `id, meta`. Cada método é trocado NO MESMO LUGAR do objeto por um wrapper de 1 linha que repassa todos os argumentos na ordem, por exemplo `usePotion(kind, ctx) { return usePlayerPotion(player, meta, kind, ctx); }`. Os valores default ficam só na função interna, e a ordem das chaves do objeto não muda. - Fase B (passo 8): os 6 lets viram um objeto local `const st = { animClock: 0, walkClock: 0, stepTimer: 0.08, campfireHealTimer: 0.25, lastInput: null, hurtElapsed: 0 };`, criado por instância de createPlayer e passado explicitamente. Quem escreve: update escreve todos os 6, takeDamage escreve hurtElapsed (L1505), triggerAction só lê lastInput (L1191). As 18 ocorrências a renomear para `st.x`: animClock 1198/1463/1471; walkClock 1413/1460; stepTimer 1415/1416/1417/1422; campfireHealTimer 1253/1254/1255/1266; lastInput 1191/1197; hurtElapsed 1213/1453/1505. `id` (closure) entra como parâmetro de updatePlayer, usado em 1228-1292, 1353, 1457, 1460 e 1463; L1512 é `player.action.id`, uma propriedade, e não muda. - Estado de módulo: (1) upgrades.js: upgradeSeed/nextSeed ficam em upgrades.js, porque todos os usuários continuam lá. (2) inventory.js: invSeed, itemUidSeq e nextSeed passam a existir SÓ em src/game/inventory/gearItems.js. nextSeed é exportado e shops.js e forge.js o importam; nada os copia, então é um contador único e a sequência de seeds fica igual. itemUidSeq++ só é usado por cloneGearItem e createItemFromTemplate, que ficam no mesmo arquivo. (3) Caches singleton: GRID_POOL vai para organic/grid.js, COMPACT_POOL para organic/blit.js e PREVIEW_BG_CACHE fica na fachada organicSprites.js. Cada um tem um único dono. - Dados derivados calculados na importação (UPGRADE_BY_ID, MASTERY_BY_ID, TEMPLATE_BY_ID, VALID_VISUAL_MODEL_IDS, FARM_MATERIALS congelado, GEAR_POOL via buildTemplate, INK_ORGANIC via hex) mudam de arquivo junto com a tabela de origem. A identidade dos objetos se mantém enquanto todo mundo importar pelo mesmo especificador relativo.

**Riscos:**
- Os arquivos estão sendo editados por outra sessão AGORA. inventory.js mudou às 08:51:00 durante esta análise: getQuestSnapshot ganhou 1 linha e tudo depois de 1339 deslocou +1. Os line counts da tarefa já estavam velhos (inventory 1502 contra 1814 reais), e há sessões agent-browser 'genesis-audit-*' ativas. Cortar por faixa de linha velha produz arquivo truncado: aconteceu no protótipo (SyntaxError em enchantElements.js) antes de tirar o snapshot. → Congelar edições nesses 4 arquivos durante a refatoração. Antes de cada passo, rodar /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/heroes-upgrades-inventory/inv.mjs e conferir o md5 contra o snapshot (heroes e1b76f16…, organicSprites b5e535f2…, upgrades fd607329…, inventory 736c8f99…). Se mudou, recalcular as faixas por nome de símbolo antes de cortar.
- O build (scripts/build.mjs, passo 4) chama `node --check` com 64 arquivos de uma vez, e o Node só checa o PRIMEIRO; os outros viram argv. Medido: `node --check ok.js bad.js` sai com 0. Um módulo novo com erro de sintaxe passa no build. → Checar arquivo por arquivo: `find src -name '*.js' -print0 | xargs -0 -n1 node --check`. Corrigir o build.mjs fica fora deste escopo; é uma linha (um spawn por arquivo) e vale propor ao dono.
- O build só verifica se o arquivo importado EXISTE, não se o nome importado foi exportado, e ignora import() dinâmico. Um `export` esquecido (ex.: MAT em grid.js) passa no build e quebra só no browser. → Rodar golden.mjs no Node, que faz o link de todo o grafo e falha com import nomeado inexistente, e undeclared.mjs (testado: acusa um MAT removido do import).
- hud.js:2286/2289 faz `import('../engine/organicSprites.js').catch(() => null)` e `import('../game/heroes.js').catch(() => null)` e lê pelo namespace ORGANIC_MODEL_IDS, ORGANIC_MODEL_META, CLASS_MODEL_DESCRIPTIONS, renderOrganicHeroPreview, HERO_VISUAL_MODELS e getHeroVisualStyle. Se a fachada quebrar, o erro é ENGOLIDO: os cards de modelo e o retrato somem sem nenhum erro no console. → Nunca mover nem renomear heroes.js e organicSprites.js, e manter esses 6 nomes exportados (golden confere 'exports:*'). No smoke, além de 'errors vazio', conferir que #select-model-cards tem 3 cards desenhados e que #hero-portrait-canvas pinta pixels.
- Ciclo de import com ordem de avaliação errada: data/gearPool.js executa 52 buildTemplate() na importação. Se buildTemplate for parar em gearItems.js, que importa gearPool.js, nasce um ciclo, e o resultado depende da ordem dos imports (TDZ em RARITY_META). → buildTemplate/normalize* ficam no módulo folha gearNormalize.js, que só importa data/items.js. Regra: src/data/* só importa de src/data/* ou de gearNormalize.js. DFS no protótipo: 48 módulos, 0 ciclos. upgrades.js não pode passar a importar heroes/inventory/hero/*.
- Contador duplicado por engano: copiar `let invSeed`/`itemUidSeq` em shops/forge em vez de importar nextSeed. Isso muda as seeds de FX e pode gerar ids de item repetidos. O golden pega ids de item, mas NÃO pega seeds de FX, porque os objetos fx são reduzidos a 'fx'. → Depois do passo 5: `grep -rn 'invSeed\|itemUidSeq' src` deve listar só src/game/inventory/gearItems.js, e `grep -rn 'upgradeSeed' src` só upgrades.js.
- Fase B (st.*): esquecer uma das 18 renomeações gera ReferenceError só no ramo onde ela está. O golden não cobre o ramo da fogueira (ctx.sceneManager ausente). → Renomear por token com lookbehind `(?<![.\w])` como no apply.mjs. undeclared.mjs acusa qualquer nome não renomeado como não declarado. Smoke manual: andar até a fogueira de Bastion Haven com HP abaixo do máximo e ver o heal e o FX.
- Conversão método→função: perder um default, inverter argumentos ou esquecer o `return` no wrapper muda valores de retorno (toggleWeaponStance, equipItem e takeDamage retornam valores que o main.js usa). → Defaults só na função interna, o wrapper repassa os nomes na ordem e sempre `return`. O golden registra o retorno de cada chamada (log de 30+ ações por herói nos 6 heróis). Function.length dos métodos muda, mas ninguém lê.
- Function.prototype.toString: UPGRADE_POOL tem callbacks apply(). O golden faz hash do código-fonte das funções, então reindentar os dados ao mover muda o hash sem mudar o comportamento. → Mover recortando e colando byte a byte, sem reformatar (o protótipo fez assim e o hash ficou idêntico). Prettier, dedupe e renomes ficam para depois do passo 9, num commit próprio.
- O projeto não é repositório git: sem checkpoint, não há rollback (regra global do dono). → Passo 0: `git init` + commit 'chore: checkpoint before modularize heroes/upgrades/inventory/organicSprites'. Um commit por passo verde; tag só ao fechar a versão (package.json 1.0.0, bump após validação ao vivo).
- Pode mudar a ordem de avaliação dos módulos vendor de FX (ex.: hit-flash passa a ser importado primeiro por hero/playerUpdate.js) e da limpeza de imports não usados no passo 9. → Os módulos de FX do pixelfx só definem coisas. O golden e o smoke rodam depois do passo 9 também.
- Texto de documentação em mockups/necromancer-cleric-data.js:736 e :806 cita 'src/game/heroes.js' e 'src/game/upgrades.js & src/game/inventory.js' como lugar para adicionar dados, e fica desatualizado. O código não é afetado. → Atualizar esses dois snippets no passo 9 para src/data/heroes.js, src/data/upgradePool.js/masteryBranches.js e src/data/gearPool.js.

<details><summary>Revisão</summary>

**Veredito: sólido, com correções.**

O que conferi e está certo:
- **Cobertura e faixas:** o `coverage.mjs` cruzou as 4 fontes (md5 igual ao snapshot) com o plano. Toda declaração de topo e os 28 membros-função do `player` têm destino, e as faixas de linha batem.
- **Variáveis livres:** por função, as importações de cada módulo novo estão completas. Nenhum método usa `this` nem `arguments`.
- **Ciclos e ordem de avaliação:** zero ciclos (48 módulos de `src`, 178 com vendor). A ordem dos módulos de `src` não muda nem depois do passo 9. O passo 9 reordena cerca de 90 módulos de FX do vendor, e isso é inofensivo: eles não têm efeito colateral no topo, e os de `core` (`rig.js`, `act.js`) rodam primeiro de qualquer jeito.
- **p8:** o golden saiu idêntico, o build passou, `node --check` passou arquivo por arquivo e `undeclared.mjs` não acusou nada.

Correções:

1. **`undeclared.mjs` (rede de segurança do passo 8) tem buraco.** Ele junta os nomes declarados no arquivo inteiro, não por função. Testei uma mutação: tirei `st` da assinatura de `triggerPlayerAction` e da chamada no wrapper. O golden e o `undeclared.mjs` passaram, e em execução dá `ReferenceError: st is not defined`. Hoje isso não aparece no browser porque `main.js:1491` sempre passa `input`, então a falha fica latente. **Correção:** usar o checador por escopo `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-data/perfn.mjs` nos arquivos tocados dos passos 2, 5, 7 e 8. Ele pegou essa mutação e dá zero alarmes no p8.

2. **O golden não cobre 5 ramos de `update`/`takeDamage`:**
   - fogueira (`campfireHealTimer`);
   - mira por cursor (usa o `id` da closure);
   - `triggerAction` sem `input` (`st.lastInput`);
   - golpe recebido em guarda (`defRes.handled`);
   - quadro de morte (`hp <= 0`).

   Testei: trocar `st.campfireHealTimer = 1.2` por `1.3` passa no golden atual. **Correção:** adotar `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-data/golden2.mjs`, que é o golden com uma seção 6 a mais. Ele é determinístico, dá original igual ao p8 e pega as duas mutações. A baseline tem que ser gerada no ORIGINAL antes do passo 1. Com isso, o smoke manual da fogueira deixa de ser a única proteção.

3. **O protótipo não validou os passos 1 e 4 como estão descritos.** O `apply.mjs` com N=1 e N=4 só cria os arquivos de dados. `heroes.js`, `organicSprites.js` e `inventory.js` ficam com o md5 original, então o "golden idêntico" nesses passos não testou nada. Montei os estados descritos com `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-data/asDescribed.mjs`, e os dois passam se feitos assim:
   - **Passo 1:** `organicSprites.js` precisa de `import { CLASS_PRESETS }`, porque `drawOrganicHeroToGrid` só sai no passo 2. Precisa também de `import { ORGANIC_MODEL_META, ORGANIC_HERO_IDS }` local, porque `export … from` não cria binding local. Sem o `CLASS_PRESETS` dá `ReferenceError` em `organicSprites.js:609` (testado).
   - **Passo 4:** `inventory.js` precisa importar `TEMPLATE_BY_ID` e `GEAR_POOL` (`createItemFromTemplate` ainda está lá), `VANE_COORDS` e `normalizeBonuses`/`normalizeVisuals`.
   - **Correção:** reescrever a afirmação "validado em todos os passos" e fazer o `apply.mjs` religar as fachadas em N=1 e N=4.

4. **Execução com o `apply.mjs` no projeto real.** Rodar sempre `apply.mjs <snap> <projeto> N`, a partir de `heroes-upgrades-inventory/snap` (md5 conferido). Nunca rodar projeto→projeto passo a passo: o script relê arquivos já reescritos e recorta lixo pelas faixas antigas.

5. **Fase B, contagem:** são 20 tokens em 18 linhas, porque as linhas 1266 e 1422 têm dois cada (`x = Math.min(x, …)`). Corrigir o texto para quem renomear à mão.

6. **Passo 2, imports da fachada `organicSprites.js` não listados:**
   - `createFrame`, `composite`, `hex` (core);
   - `ORGANIC_MODEL_META`, `ORGANIC_HERO_IDS` (`data/visualModels.js`);
   - `getWorkGrid` (`organic/grid.js`);
   - `drawOrganicHeroToGrid` (`organic/heroBuilder.js`);
   - `blitGridScaled` (`organic/blit.js`).

   Além disso, em `src/engine/organic/`, `src/game/hero/` e `src/game/inventory/` o caminho do vendor é `'../../../vendor/pixelfx/…'`. Copiar a linha de import do original quebra; o build pega, mas é bom deixar explícito.

7. **Referências do `hud.js` velhas e risco mal descrito.**
   - Os `import()` estão hoje em 2442 (`organicSprites`) e 2445 (`heroes`), e há um terceiro em 2451 (`inventory.js`, lê `FARM_MATERIALS`) que o plano não cita.
   - As 4 fachadas são importadas estaticamente (`main.js` e `renderer.js`). Um erro de link derruba o boot de forma visível. O erro engolido é só uma reexportação esquecida de um nome lido apenas pelo namespace: `ORGANIC_MODEL_IDS`, `ORGANIC_MODEL_META`, `CLASS_MODEL_DESCRIPTIONS`, `renderOrganicHeroPreview`, `HERO_VISUAL_MODELS`. O `exports:*` do golden cobre esses nomes. Ajustar o texto do risco.

8. **Passo 0 e smoke, regras do dono.**
   - Criar `.gitignore` com `dist/` antes do commit de checkpoint: o build gera 5,1 MB ali.
   - Gravar a baseline no scratchpad, não em `/tmp`.
   - O smoke grava `localStorage` (save/CONTINUE RUN, estilo visual via `setVisualStyle`, baú). Rodar em sessão agent-browser headless isolada (`unset AGENT_BROWSER_AUTO_CONNECT`, sessão única, `close` no fim), nunca no Chrome compartilhado na porta 9222, senão sobrescreve o save do dono.

9. **Ferramentas dentro do repo.** O `undeclared.mjs`, e o `perfn.mjs` se for usado no lugar dele, importam acorn de `/Users/rheavictor/Code/jullias-place`, um caminho desta máquina. Ou ficam fora do repo, ou o `acorn.mjs` vai para `scripts/tools/`. Medido no Node 20: `node --check` num ESM fora de escopo `"type":"module"` sai com 0 mesmo com erro de sintaxe. Em cópias de verificação, levar o `package.json` junto.

10. **Nome ambíguo (opcional):** `src/data/heroes.js` e `src/game/heroes.js` ficam dois `heroes.js`. Sugiro `src/data/heroClasses.js`.

11. **Números a corrigir:** `GEAR_POOL` tem 51 itens, não 52 (`GEAR_POOL.length` = 51). `heroes.js` depois da limpeza de imports dá 305 linhas, não ~290 (medido na simulação do passo 9).

Scripts em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-data/`: `coverage.mjs`, `scan.mjs`, `perfn.mjs`, `golden2.mjs`, `asDescribed.mjs`, `evalorder.mjs`.

Não verifiquei: o boot no browser. Não rodei smoke nem headless.

</details>

### css — /Users/rheavictor/Code/apps/genesis-rpg/styles.css, /Users/rheavictor/Code/apps/genesis-rpg/index.html, /Users/rheavictor/Code/apps/genesis-rpg/scripts/build.mjs, /Users/rheavictor/Code/apps/genesis-rpg/scripts/serve.mjs, /Users/rheavictor/Code/apps/genesis-rpg/src/ui/hud.js, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/styles-css/listing.txt, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/styles-css/inventory.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/styles-css/analyze.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/styles-css/dead-check.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/styles-css/reorder-check.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/styles-css/split.mjs, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/styles-css/plan-final.json, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/styles-css/plan-chrome.json, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/styles-css/dump.js, /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/styles-css/out-final/styles.css

Hoje o styles.css tem 4017 linhas (não 3820: o arquivo foi editado hoje às 08:41) e 544 regras de topo. Não tem @media, url(), @font-face nem @import, e só 4 @keyframes. As seções seguem a ordem em que as features foram criadas, não as telas. O bloco final, 'Phase 7' (3621-4001), junta env pills do HUD, botão Boss Rush do título, seletor de Torment (título e mapa), variante Mastery do upgrade dock, abas e blacksmith do NPC, e o stash inteiro. A seção 'In-Game Pause Menu' (3294-3357) fica no meio das regras do inventário (3214-3274 e 3358-3509). As regras de moeda e material do NPC (3275-3293) estão dentro da seção do inventário.

Formato alvo: styles.css vira uma fachada de 17 linhas `@import url("./src/styles/<x>.css");`, uma por tela ou componente, em src/styles/. Escolhi @import em vez de várias <link> porque é o caminho mais barato. Não muda index.html nem build.mjs: o build copia src/ inteiro com cpSync e continua achando './styles.css' no HTML. Também não dá FOUC: a folha importada segura a renderização, e o script module só roda depois que as folhas, inclusive as importadas, terminam de carregar. Os tamanhos ficam entre 16 e 526 linhas.

Medido em dry run, fora do projeto. Partials gerados em /private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/styles-css/out-final/. O build real rodou numa cópia e passou: 17 partials em dist/src/styles. O computed style de 891 elementos × (elemento, ::before, ::after) ficou idêntico ao original, tanto na página estática quanto no jogo bootado pelo serve.mjs, com 0 erros de console. Foram 544 regras e 4 keyframes nos dois casos.

**Módulos propostos:**
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/base.css` (~117 linhas): Tokens (:root), reset, html/body, .is-hidden, viewport e canvas
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/hud-vitals.css` (~451 linhas): Moldura do HUD, tema por herói (--hero-accent), .hud-panel, topo esquerdo: retrato, quests, vitais, XP, ouro
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/hud-targets.css` (~456 linhas): Topo central do HUD: bioma/wave/combo, barra de boss, barra de alvo, status tags, env pills
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/hud-top-right.css` (~181 linhas): Topo direito do HUD: gamepad pill, minimapa, .hud-btn base, banner
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/hud-action-bar.css` (~409 linhas): Base do HUD: prompt de interação, poções, sprint, postura, 5 slots de ação
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/modals.css` (~55 linhas): Casca comum dos 8 overlays/modais (posição, fundo, .is-open, borda)
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/title.css` (~132 linhas): Tela de título, CTAs, resumo de continue, Hall of Records
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/hero-select.css` (~526 linhas): Seleção de herói, passo 1: tema por classe (--select-accent), step pills, hero cards, kit
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/hero-select-models.css` (~196 linhas): Seleção de herói, passo 2: cards de modelo visual, rodapé e .enter-arena-btn
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/upgrade-dock.css` (~225 linhas): Dock de upgrades não bloqueante + variante Mastery
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/binds.css` (~356 linhas): Modal de controles: abas, binds de mouse, binds/captura de Xbox, rodapé Done
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/map.css` (~199 linhas): Mapa-múndi e fast travel
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/boss-rush-torment.css` (~76 linhas): Feature Boss Rush + Torment: botão do título, seletor de tier (título e mapa), botão do mapa
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/inventory.css` (~278 linhas): Inventário/equipamento (stats, materiais, colunas, cards de item, raridade, aura) + stash
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/pause-menu.css` (~63 linhas): Menu de pausa [ESC]
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/npc.css` (~265 linhas): Modal de NPC: moeda/requisitos, loja/quest, abas, blacksmith
- `/Users/rheavictor/Code/apps/genesis-rpg/src/styles/focus.css` (~16 linhas): Outline de :focus-visible para todos os controles interativos (a11y)

**Estado compartilhado:** CSS não tem closure. O que faz o papel de estado compartilhado são quatro coisas, e cada uma chega ao código movido assim: 1) Custom properties. O :root (base.css) define 41 tokens. Os dois temas por herói são declarados em seletores: --hero-accent e --hero-accent-soft em .hud-overlay.hero-* (hud-vitals.css, linhas 134-162), e --select-accent e --select-accent-soft em .select-modal.hero-theme-* (hero-select.css, linhas 1749-1780). O JS também seta --cd-pct inline (hud.js:4655). var() é resolvido pela árvore DOM, não pela ordem dos arquivos, então nenhuma mudança é necessária para os arquivos movidos receberem esses valores. 2) A ordem da cascata. É a única dependência real entre arquivos e ela é passada pela ordem dos @import na fachada styles.css. Os pares que dependem de ordem, achados pelo dead-check.mjs: - .hud-panel → .quest-tracker, .boss-hud, .minimap-wrap, .interact-prompt, .upgrade-dock - .bar-track → as trilhas de boss e de alvo - .hud-btn → .xbox-cancel-btn, .map-travel-btn, .menu-action-btn, .item-btn, .npc-action-btn, .torment-btn, .map-boss-rush-btn, .stash-btn - .enter-arena-btn → .mouse-done-btn, .menu-close-btn, .title-boss-rush-btn - .title-continue-btn e .title-play-btn → .enter-arena-btn - .select-header → .menu-header - .potion-slot → .stance-slot - .map-pill → .map-pill-accent - .stash-grid → .stash-vault-grid A ordem da fachada proposta respeita todos esses pares. 3) As classes de estado que o hud.js liga e desliga (is-open, is-hidden, is-active, is-mastery, rarity-*, item-rarity-*, status-*, biome-*, hero-theme-*). Elas não mudam de nome, e o hud.js e o index.html não são tocados. 4) Classes reusadas em markup de outras telas. .select-eyebrow, .select-title e .select-header ficam em hero-select.css. .mouse-footer, .mouse-hint e .mouse-done-btn ficam em binds.css. .enter-arena-btn fica em hero-select-models.css, .hud-btn em hud-top-right.css e .item-rarity-* em inventory.css. Elas continuam onde estão. Cada partial recebe só um comentário de cabeçalho dizendo 'também usado por …'.

**Riscos:**
- Reordenar regras de mesma especificidade entre arquivos muda a cascata e causa regressão visual silenciosa, sem erro no console. → Os passos 1-5 são cortes contíguos na ordem original: os partials concatenados reproduzem o original e o split.mjs confere o multiset de linhas. Só o passo 6 reordena. Ele é checado pelo reorder-check.mjs, que dá 1 alerta, falso positivo: '.menu-legend-grid strong' vs '.inv-stat-chip span', que são elementos diferentes. Também é checado pelo diff de computed style (dump.js, na mesma sessão de browser e no mesmo viewport). Medido: 0 diferenças em 2673 entradas. O checker foi validado com um plano propositalmente errado, que deu 2 conflitos e 5 diferenças.
- Override morto que já existe: .enter-arena-btn (2441) apaga padding, font-size, background, border-color, color e box-shadow de .title-continue-btn (1659) e de .title-play-btn (1670). Uma reorganização 'limpa' (por exemplo, title.css depois de hero-select-models.css, ou o botão Boss Rush dentro de title.css) deixaria CONTINUE verde e mudaria os tamanhos. Isso é mudança de comportamento. → Manter title.css antes de hero-select-models.css e criar o boss-rush-torment.css depois dele. Corrigir esse override é decisão do dono e fica no passo 7, fora da mudança de lugar.
- O build não valida destinos de @import de CSS: ele só confere './styles.css' e './src/main.js' no HTML e os imports de JS. Um @import com erro de digitação some com o estilo de uma tela inteira, aparecendo só como 404 na aba de rede. O minifyCss também só é aplicado ao styles.css da raiz: os partials vão para dist/src/styles sem minificar (pela cópia do cpSync de src/). → Em cada passo, conferir no browser que as regras totalizam 544 e os keyframes 4 (dump.js) e que `ls dist/src/styles` tem o número esperado de arquivos. Opcional: um check de ~5 linhas no build.mjs que leia os @import do styles.css e rode existsSync em dist. A falta de minificação custa só comentários (17 no arquivo inteiro), então dá para ignorar.
- FOUC ou JS medindo layout antes de o CSS carregar, por causa do @import em cascata (styles.css → partials). → Folhas importadas seguram a renderização, e o <script type=module> espera as folhas que bloqueiam scripts, inclusive as importadas. O custo é 1 round-trip a mais. Medido no jogo bootado pelo serve.mjs: computed style idêntico e 0 erros.
- Cache: o serve.mjs manda Cache-Control max-age=300 para .css, então na verificação o browser pode servir um partial velho. → Usar uma sessão nova do agent-browser (unset AGENT_BROWSER_AUTO_CONNECT; AGENT_BROWSER_SESSION único) ou um hard reload em cada verificação.
- As faixas de linha mudam: o styles.css está sendo editado (a tarefa fala em 3820 linhas; medi 4017, mtime 2026-12-05 08:41). Cortar com faixas velhas parte uma regra ao meio ou perde linhas. → Antes de cada corte, rodar de novo inventory.mjs e listing.txt e ajustar o plan-final.json. O reorder-check.mjs e o split.mjs param com erro se uma regra ficar dividida entre arquivos ou se sobrar linha não coberta.
- Classes compartilhadas entre telas ficam em arquivos com nome de outra tela (.mouse-done-btn em binds.css, .select-title em hero-select.css, .item-rarity-* em inventory.css). Quem editar 'binds' pode quebrar o mapa, o inventário, o NPC e o stash. → Pôr um comentário de cabeçalho 'também usado por …' em cada partial. A consolidação em modals.css (variante plan-chrome.json) passou no checker com 0 conflitos reais, mas fica para o passo 7.
- Ciclos de import ou código que roda na avaliação: não se aplica a CSS. Os partials não importam uns aos outros e o hud.js não lê styleSheets nem getComputedStyle. Os mockups usam CSS próprio; mockups/necromancer-cleric-data.js só cita 'styles.css' dentro de um texto. → Nenhuma além de manter os partials sem @import próprio.

<details><summary>Revisão</summary>

**Veredito: sólido com correções.** A análise de cascata está certa e eu a refiz do zero com scripts próprios. Os problemas estão na execução por etapas, na força das verificações e em três pontos de organização que vão contra o objetivo de deixar o código gerenciável.

**O que conferi e está correto**
- Cobertura: as faixas cobrem as linhas 1-4017 sem sobreposição. Nenhuma regra ou @keyframes fica dividida entre dois arquivos. São 540 regras de estilo, 4 @keyframes de nomes únicos, 17 comentários e um único `:root`.
- O arquivo não tem `url()`, `@media`, `@font-face` nem `@import`.
- O `out-final/` bate byte a byte com as fatias do `styles.css` atual (sha256 `72f6eff1…`).
- Quem importa o CSS: só `index.html:8` e `build.mjs` (linhas 278-284 e 359). Nenhum JS lê `styleSheets`, `cssRules` ou `getComputedStyle`. Os mockups usam CSS próprio.
- `src/styles/` é o lugar certo. Uma pasta `/styles/` na raiz não seria copiada pelo `build.mjs`, e o dist daria 404 em silêncio.
- Cascata do passo 6: 1279 pares mudam de ordem com mesma especificidade, mesmo pseudo-elemento e propriedade em comum. Filtrei os que podem cair no mesmo elemento, com coocorrência exata de classes no `index.html` e em `src`, incluindo `${}` dinâmico e `classList.add`. Sobram **0 conflitos reais**, o que confirma o resultado do planejador.

**Correções**

1. **Faixas de linha × etapas 1-5 (risco real de corte errado).** As faixas usam a numeração original. Depois do passo 1, as 118 linhas viram 1, e todo corte seguinte fica deslocado 117 linhas, e mais a cada etapa. O `reorder-check.mjs` e o `split.mjs` leem `ROOT/styles.css`: depois do passo 1 eles quebram ou geram lixo. O "atalho split.mjs" do passo 6 também só vale sobre o original. **Correção:** no passo 0, congelar uma cópia `styles.orig.css` com o sha256 `72f6eff11dfa4ed4…`. Todos os scripts leem essa cópia, o `split.mjs` aborta se o hash não bater, e cada etapa é gerada por script, nunca recortada à mão.

2. **As verificações não pegam o que precisam pegar.**
   - `npm run build OK` não valida nada de CSS: o build só confere se `./styles.css` existe.
   - O digest só cobre o DOM presente na hora do dump. O dump "ao vivo" foi na tela de título, com 892 elementos contra 891 no estático. Por isso **66 das 120 regras reordenadas no passo 6** nunca foram medidas, porque só existem em elementos gerados por JS: `.inv-slot-card`, `.item-*`, `.npc-row*`, `.npc-action-btn`, `.npc-tab*`, `.bs-*`, `.stash-card*`, `.upgrade-card.is-mastery`. Os estados `:hover`, `:disabled` e `:focus-visible` também ficaram de fora. "0 diferenças em 2673 entradas" não prova o passo 6.
   - **Correção:** um check em node de cerca de 10 linhas. Ele resolve os `@import` do `styles.css` no projeto e no `dist/`, roda `existsSync` em cada destino e confere que a concatenação dos partials é **igual** ao esperado: o original nos passos 1-5, a ordem planejada no passo 6. Igualdade exata, não multiset de linhas.
   - Proponho tornar obrigatório o check de existência no `build.mjs`, não opcional. É o único gate automático, e quem renomear um partial depois perde uma tela inteira com só um 404.
   - Para medir o passo 6 no browser, o dump precisa ser feito com inventário (com itens), NPC na aba blacksmith, stash com cards e dock Mastery abertos. A outra opção é aceitar a análise estática acima.

3. **Comentários de seção no arquivo errado.**
   - `modals.css` começa com o banner "Title Screen + Records" (linhas 1556-1558), e `title.css` fica sem cabeçalho.
   - `hud-targets.css` termina com "Phase 7: Env Pills, Mastery, Blacksmith Tabs, Stash, Torment & Boss Rush" (linhas 3621-3623).
   - O cabeçalho "também usado por…" que o plano promete não é gerado pelo `split.mjs`.
   - **Correção:** o `split.mjs` descarta esses 2 banners e escreve um cabeçalho por partial. Comentários não afetam a cascata.

4. **Primitivas compartilhadas em arquivos com nome de tela.** É exatamente a armadilha de manutenção que o dono descreveu.
   - `.enter-arena-btn` (2441-2468) fica em `hero-select-models.css`, mas é o botão primário de 10 botões em 7 telas (`index.html` 380-384, 1152, 1219, 1260, 1296, 1341, 1393).
   - `.mouse-footer`, `.mouse-hint` e `.mouse-done-btn` (2995-3013) ficam em `binds.css`, mas servem a 5 modais.
   - `.select-header`, `.select-eyebrow` e `.select-title` (1782-1785 e 1801-1819) ficam em `hero-select.css`, mas servem a todos os modais.
   - Jogar isso para o passo 7 como "muda o visual" é classificação errada: é só mudar de lugar, sem trocar nenhuma declaração.
   - **Correção:** fazer no passo 6 um `modal-chrome.css` logo depois de `title.css` com essas 4 faixas. Testei essa variante: **0 conflitos reais**, e as restrições continuam valendo (depois de `.title-continue-btn` e `.title-play-btn`, antes de `.menu-header`, `.menu-close-btn` e `.title-boss-rush-btn`). Está em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-css/plan-chrome2.json`, que também separa `stash.css` e `hud-env-pills.css`, ambos seguros.

5. **`hud-vitals.css` esconde a moldura do HUD.** `.hud-overlay`, os 6 temas `--hero-accent` e `.hud-panel` (119-181) são a base de todos os arquivos de HUD e do upgrade dock. **Correção:** criar `hud-frame.css` com 119-181 (63 linhas). É um corte contíguo, sem reordenar nada, então o risco é zero.

6. **Contagem para a verificação.** O total de 544 já inclui os 4 @keyframes (540 regras de estilo + 4). O esperado é `ruleCount 544` e `keyframes 4`, não 548.

7. **Referências a linhas de JS nos comentários.** O plano cita `hud.js:4655` para `--cd-pct`. Hoje a linha é `hud.js:4658`, e o `hud.js` está sendo dividido neste mesmo workflow. **Correção:** citar o símbolo (`slotDom.cdFill.style.setProperty('--cd-pct', …)`), nunca o número da linha.

8. **Passo 0 (`git init`).** Deve ser um checkpoint único para toda a modularização, compartilhado com os planos de `hud.js`, `skills.js` e os outros, não um por plano. Precisa de um `.gitignore` com `dist/`.

9. **Passo 6 faz 7 movimentos de uma vez.** Se algo divergir, fica difícil achar a causa. **Correção:** quebrar em 6a (anexar env-pills e mastery), 6b (`boss-rush-torment` e `modal-chrome`) e 6c (`inventory`, `stash`, `pause`, `npc` e `focus`), cada um com o check exato do item 2.

10. **Passo 7, só para registro.** `.controls-legend`, `.upgrade-footer` e `.map-status-tag.is-locked` estão mesmo sem uso. Para conferir, não usar `grep -w`: ele casa `menu-controls-legend` e dá falso uso.

Scripts da verificação em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/verify-css/`: `scan.mjs`, `flips.mjs`, `cooc.mjs`, `exact.mjs` e `plan-chrome2.json`.

Não rodei o browser nem o build: a segurança da cascata vem só da análise estática de coocorrência de classes. Um elemento que ganhe classes por um caminho que o regex não vê ficaria de fora.

</details>
