# Genesis RPG — achados por área (05/12/2026)

Cada achado foi revisto por um agente cético. "confirmado" = o revisor reproduziu no código; "ajustado" = é real, mas o revisor corrigiu severidade, linha ou recomendação (a recomendação abaixo já é a corrigida); "achado pelo revisor" = o revisor encontrou durante a verificação. Achados refutados estão no fim de cada área.
"medido" = número tirado rodando o jogo ou um script; senão é leitura do código.

## Índice
- [Performance — renderização](#perf-render) — 18 achados
- [Performance — simulação, DOM e I/O](#perf-sim) — 16 achados
- [Performance — medição ao vivo](#perf-live) — 13 achados
- [Animações e sprites](#animation) — 23 achados
- [Magias e habilidades](#skills) — 23 achados
- [Progressão e economia](#progression) — 24 achados
- [Inimigos, combate e IA](#enemies) — 20 achados
- [Game feel, input e áudio](#feel) — 25 achados
- [UI / UX](#uiux) — 18 achados
- [Mundo, mapas e dungeons](#world) — 26 achados
- [Arquitetura e qualidade de código](#architecture) — 21 achados

---

<a id="perf-render"></a>
## Performance — renderização

O quadro é produzido 100% em CPU: um buffer de pixels pixelfx (color + light, Uint32Array) de 800×450 (largura 640–1120 conforme o aspecto) recebe o fundo pré-assado, as sombras, as entidades ordenadas por wz e os efeitos; depois um composite por pixel grava num ImageData e há um único putImageData, ampliado por CSS com image-rendering: pixelated. Não há shadowBlur, filter ou globalCompositeOperation no loop. O gargalo é o custo por pixel em JS. Medido em Node 20/V8 num M3 Pro com a máquina carregada: o quadro vazio já custa 3,1 ms (quase tudo no composite do vendor, que ainda gera ~5 MB de lixo por quadro). Uma luta pesada (60 inimigos, ~40 efeitos, 4 telegrafos) custa 35–51 ms por quadro, com p95 de 42–84 ms e ~40 MB de lixo por quadro, ou seja, 20–28 fps. Os maiores ralos: efeitos pixelfx procedurais redesenhados a cada quadro (corpos de caveira e fantasma de 0,5–0,76 ms cada, auras de status, portal, divine-shield); explosões de morte sem limite (dark-explosion com pico de 4,2 ms por instância); o caminho rotate2d, que limpa e varre um scratch de 512² duas vezes por entrada; Math.hypot por pixel nos telegrafos; e equipamento e herói orgânico reconstruídos com Map, Set e strings a cada quadro. A maior oportunidade é assar em cache os quadros dos efeitos em loop, que são closed-form, sem create e a 30 fps. O protótipo mediu blits 7–53× mais rápidos, e isso, junto com um composite Uint32 (3,9 → 1,0 ms, sem alocação), devolve a luta pesada para perto do orçamento de 16,7 ms.

**Pontos fortes (não quebrar):**
- Pipeline simples e previsível: resolução interna baixa (FRAME_H 450, largura 640–1120 por aspecto em renderer.resize), um único putImageData por quadro (renderer.js:5198) e upscale por CSS pixelated. Não há shadowBlur, filter, globalCompositeOperation nem getImageData no loop; toda a composição é feita em typed arrays.
- O fundo é assado uma vez num Uint32Array do tamanho do mundo (ensureBgBuffer em overworld.js e dungeons.js) e copiado por linha com subarray+set: 57 µs por quadro medidos. A espuma da costa só percorre os tiles visíveis.
- blitBuffer (assets.js:576) tem 3 caminhos: cópia de linha opaca via set(), alpha binário sem blend e o caminho geral só quando há tint ou alpha. As variantes escaladas ficam em scaledCache, e há cache ou pool para pilares (PILLAR_CACHE), destrutíveis (DESTR_CACHE), paletas (PAL_CACHE em WeakMap), grids orgânicos (GRID_POOL/COMPACT_POOL) e o frame de rotação.
- O cache de poses do rig (posed() em rig.js:475) é por chave quantizada: um hit custa 1,5 µs contra 213 µs para re-rasterizar. É a base certa para estender ao gear e aos efeitos.
- Culling por frustum em todas as listas antes do sort; drawList e renderedRefs são reutilizados (length = 0 e clear()), e o sort é estável por (wz, zBias, order).
- Limites que já funcionam: floatingTexts ≤ 10 com dedupe de '+' próximos (skills.js:566), ghosts do dash ≤ 2, dt ≤ 0,05 s, shake ≤ 10 px. Os efeitos pixelfx são determinísticos e closed-form, o que torna o bake em cache trivialmente correto.

<details><summary>Números medidos/calculados</summary>

### Como foi medido
Scripts próprios (só leitura no projeto) em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/rendering-performance/`: `bench.mjs` chama o `createRenderer` real com canvas mock (putImageData vazio) e cena tipo overworld; `micro.mjs`, `fx2.mjs`, `dark.mjs`, `bake.mjs`, `comp.mjs`, `hyp.mjs` e `keys.mjs` medem as peças isoladas. Node 20 (V8, mesmo motor do Chrome), Apple M3 Pro, **carga média ~12 (outros agentes rodando)**, então os valores absolutos estão inflados e são ruidosos. Os ratios dos micro-benchmarks são mais confiáveis. GC medido com `--trace-gc --min/max-semi-space-size=16` e amostragem de alocação via inspector (`allocprof.mjs`).

### Quadro inteiro (renderer.render, 800×450 salvo indicação)
| Cenário | média ms | p95 ms |
|---|---|---|
| Vazio (limpar + fundo + composite) | 3,1–3,2 | ~4 |
| Vazio, largura 1120 | 5,0 | 6,9 |
| Vazio, noite (applyAmbientTint) | 4,3 | 5,6 |
| 60 monstros (18 axe, 12 staff, 12 ranger, 6 slime, 6 caveira, 6 fantasma), sem status | 17,8 | 20,9 |
| Luta pesada: 60 monstros + 15 burning + 4 telegrafos + 4 heavy-cleave rotate2d + 20 hit-spark + 4 small-explosion + 14 projéteis + 20 pickups + herói | **35,5–50,7** | **42–84** |
| Só 4 dark-explosion simultâneas | 10,6–11,2 (+7,5–8) | 16–21 |
| Só 4 heavy-cleave rotate2d | 11,9 (+8,6) | 20,4 |
| 60 monstros + 4 telegrafos r=64 | 21,1 (+3,3) | 29 |

### Custo por chamada (µs)
| Peça | µs |
|---|---|
| clearFrame 800×450 | 15 |
| cópia do fundo (450 linhas) | 57 |
| composite do vendor (vazio / cena coerente) | 3.900 / 9.100 |
| composite Uint32 com fast path (mesma saída, byte a byte) | 1.000–1.060 |
| posed() hit / miss | 1,5 / 213 |
| skeleton() | 14 |
| blitPosed sem gear / axe / staff / ranger / npc_commander | 12 / 65 / 57 / 238 / 118 |
| renderOrganicHero (6 classes) / ghost do dash | 289–409 / 294 |
| scratch do rotate2d (clear 512² + varredura) por camada | 225 |
| telegrafo 130×130: Math.hypot vs Math.sqrt | 418 vs 27 |

### Efeitos pixelfx (média na vida do efeito, back+front, µs por quadro)
flying-skull 540–721 · ghost 626–758 · slime 255–270 · burning 216–360 · poisoned 152 · divine-shield 832–1.000 · portal 1.584–1.928 · fireball 306–364 · arrow 22 · xp-orb 93 · coin 57 · hit-spark 30–51 · hit-flash 137 (pico 555) · crit-hit 171–180 · small-explosion 297–463 (dura 5,4 s) · dark-explosion 1.000–1.540 (pico 4.220 aos 0,55 s, dura 3,8 s) · heavy-cleave 357–390 · poof 114–163 · acid-splash 168.

**Bake (protótipo):** blit do quadro pré-renderizado custa 20–110 µs. Ganhos: caveira 14×, fantasma 21×, slime 9×, burning 19×, divine-shield 53×, portal 26×, fireball 22×, xp-orb 7×. Memória sem trim: 1,7–10 MB por (módulo, variante).

**Resultado negativo:** micro-patches no Painter (atan2 preguiçoso, glow recortado, hypot→sqrt em sim/glowRing) não mudaram os custos dos efeitos (dentro do ruído). O custo está nos shaders dos módulos, não no Painter.

### GC
- Quadro vazio: 0,35 scavenge/quadro, ≈ 5–6 MB/quadro, 98,8% vindos de `composite` (fx.js:100). Composite Uint32: 0 scavenges em 600 chamadas.
- Luta pesada: 2,47 scavenges/quadro, ≈ 38–41 MB/quadro. Maiores alocadores: painter.disc 19,5%, Math.hypot 15,2% (dos quais drawTelegraph ~3,3 MB/quadro), composite 12%, painter.shade 8,6%, organic blitGridScaled 2,8%, String.replace (hex) 2,3%, pLineThick 2,2%, commitGearPixels 2,1%.
- Cache de poses: walk+idle de 2 corpos × 24 yaws = 4.364 chaves únicas (limite 6.000 → clear total); ~440 px por entrada ≈ 29 MB no limite.

### Ranking estimado na luta pesada (ms/quadro, M3 Pro)
1. Corpos de monstro (6 caveiras + 6 fantasmas + 6 slimes) ≈ 9–10
2. rotate2d (4 cleaves) ≈ 8,6
3. Explosões de morte (cada dark-explosion até 4,2 no pico)
4. Composite ≈ 3–4, mais o GC dele
5. Auras de status (15 burning) ≈ 3,1
6. Telegrafos (4 × r=64) ≈ 3,3
7. Gear de 12 arqueiros ≈ 2,9
8. Fireballs (7) ≈ 2,3
9. Rig axe/staff (30) ≈ 1,9
10. small-explosion (4) ≈ 1,6
11. Pickups (20) ≈ 1,2
12. Tint noturno ≈ 1,05
13. Herói orgânico + ghosts ≈ 0,35–0,95
14. Scavenges ≈ 2,5 por quadro × 0,5–1 ms

**Não medido:** putImageData/upload na GPU e o jogo rodando no Chrome real (não abri navegador). A HUD/DOM fica fora desta dimensão.

</details>

| ID | Sev. | Título | Onde | Esforço |
|---|---|---|---|---|
| PR1 | alto | Corpos de monstros, auras e efeitos em loop são shaders pixelfx recalculados por pixel a cada quadro | `src/engine/renderer.js:4090` | 8 h |
| PR2 | alto | Explosões de morte e world FX sem limite: dark-explosion custa até 4,2 ms por instância | `src/game/skills.js:520` | 2 h |
| PR3 | alto | composite() do vendor custa 3–4 ms por quadro e aloca ~5 MB/quadro mesmo com a tela vazia | `src/engine/renderer.js:5197` | 1.5 h |
| PR4 | alto | rotate2d limpa e varre um scratch de 512×512 duas vezes por entrada a cada quadro | `src/engine/renderer.js:3982` | 2.5 h |
| PR5 | alto | Pressão de GC de ~40 MB por quadro na luta pesada gera p95 1,2–2× a média | `src/engine/renderer.js:4461` | 1.5 h |
| PR6 | alto | Telegrafos usam Math.hypot e Math.acos em cada pixel da caixa | `src/engine/renderer.js:2721` | 1 h |
| PR7 | médio | Equipamento de monstros e NPCs reconstruído por quadro em Map/Set (arqueiro 238 µs contra 12 µs sem gear) | `src/engine/renderer.js:488` | 4 h |
| PR8 | médio | Herói orgânico redesenhado proceduralmente a cada quadro, com alocação por pixel e parse de cor hex | `src/engine/organicSprites.js:1331` | 3 h |
| PR10 | médio | Tint de noite e crepúsculo faz duas passadas extras de tela inteira | `src/engine/renderer.js:3416` | 1.5 h |
| PR12 | médio | Pickups e projéteis de fogo sem limite, cada um com efeito pixelfx ao vivo | `src/game/monsters.js:1140` | 1.5 h |
| PRM1 | médio | O mundo inteiro é renderizado a 60 Hz atrás dos menus quase opacos (inventário, mapa, NPC, baú, menu, mouse) | `src/main.js:1853` | 0.5 h |
| PR9 | baixo | O cache de poses do rig é limpo inteiro ao passar de 6.000 entradas, gerando pico de re-rasterização | `vendor/pixelfx/src/core/rig.js:479` | 1 h |
| PR11 | baixo | Cada acerto empilha um novo hit-flash no monstro, sem dedupe | `src/game/skills.js:1453` | 0.5 h |
| PR13 | baixo | Minimapa re-envia o terreno estático (createImageData + putImageData) a cada quadro | `src/engine/renderer.js:4177` | 1.5 h |
| PR14 | baixo | skeleton(pose) recalculado sem cache para todo monstro com gear | `src/engine/renderer.js:2213` | 0.5 h |
| PR16 | baixo | Upscale não inteiro (2,4× em 1080p) causa pixels de largura desigual e shimmer ao rolar | `src/engine/renderer.js:4430` | 2 h |
| PR17 | baixo | Relâmpago da chuva soma luz só em índices pares e produz listras verticais | `src/engine/renderer.js:3469` | 0.3 h |
| PR19 | baixo | Companion (corvo, pomba, serafim) cria Map e Set novos a cada quadro para ~20 pixels fixos | `src/engine/renderer.js:3639` | 0.5 h |

#### PR1 · Corpos de monstros, auras e efeitos em loop são shaders pixelfx recalculados por pixel a cada quadro
- **Severidade:** alto · **Tipo:** performance · **Onde:** `src/engine/renderer.js:4090` · **Esforço:** 8 h · medido · ajustado pelo revisor
- **Evidência:** drawFxEntry termina em `fx.draw(frame, layer)` (renderer.js:4090) e é chamado 2× por entrada por quadro (back/front). Os módulos usados como corpo ou aura são closed-form (sem `create`, `loop: true`, `fps: 30`): flying-skull (monsters.js:327), ghost (647), slime (596), burning e auras de elite (728/733), xp-orb e coin (1080/1051), fireball (3820), portal (2645). Medido (micro.mjs/fxcmp.mjs, média na vida, back+front): caveira 540–721 µs, fantasma 626–758 µs, slime 255–270 µs, burning 216–360 µs, divine-shield 0,83–1,0 ms, portal 1,6–1,9 ms, fireball 306–364 µs. Em bench.mjs, 60 monstros sem status = +14,5 ms sobre o quadro vazio. Protótipo de bake (bake.mjs): blit de 20–110 µs, 7–53× mais rápido.
- **Impacto:** Grupos com caveiras e fantasmas sozinhos consomem 9–10 ms dos 16,7 ms do quadro; cada elite arcane_shield custa ~1 ms e o portal ~1,9 ms enquanto aberto. A luta pesada cai para 20–28 fps num M3 Pro, e laptops comuns ficam bem abaixo disso. Os efeitos são autorados a 30 fps, mas são redesenhados idênticos a 60 Hz.
- **O que fazer:** Cachear só módulos com meta.loop, sem create e com options.angle 0 (fireball fica fora ou entra com o ângulo quantizado em 16 direções). Chave: meta + seed + palette/light + frameIdx. Pular o cache enquanto o fx estiver em fade (depois de stop()). Recortar cada quadro para a bbox não vazia e aplicar o flip no blit, sem assar o espelho. Começar pelos maiores ganhos: portal, campfire, poison-cloud, caveira, fantasma e divine-shield. Validar visualmente o dither e a animação a 30 fps.
- **Revisor:** Conferi: flying-skull, ghost, slime, burning, frozen, divine-shield, xp-orb, coin-spin, fireball e portal não têm create/update nem Math.random. São closed-form com loop:true e fps:30. Medi no Node 20, só draw back+front: caveira 476 µs, fantasma 575, slime 215, xp 79, moeda 38, fireball 281, escudo 849, portal 1427. Os números do analista se sustentam. Correções: (a) a severidade crítica não se sustenta. Onda de arena tem no máximo 4 caveiras (monsters.js:1662), camps do overworld têm 1 fantasma/caveira cada e dungeons usam encounterMaxActive 1–3 (dungeons.js:29/87/144/206). Os 9–10 ms 'só de caveiras e fantasmas' exigem ~15+ simultâneos, o que não é típico. (b) É falso que sejam 'redesenhados idênticos a 60 Hz': createFx passa tt contínuo (fx.js:72), então o bake a 30 fps muda a resolução temporal. (c) fireball recebe angle contínuo de makeAnglePair (monsters.js:980–984), então não dá para compartilhar no cache sem quantizar o ângulo. (d) o dither Bayer de put() é preso à tela (painter.js:48); no bake ele passa a andar com o sprite. (e) quando há fade (stop()), p.fade<1 muda o resultado, então o cache precisa ser pulado. (f) memória: sem recorte, um quadro de caveira (96×132×72 quadros×8 B) dá ~7,3 MB por variante. Também se beneficiam, e o analista não listou, props ambientes sempre ativos: campfire ~520 µs, poison-cloud ~865 µs (4 poças no toxic mire) e os 3 portais de entrada de dungeon + o shrine do boss rush (~1,4 ms cada), além de status: cursed 294 µs, stunned 341 µs.

#### PR2 · Explosões de morte e world FX sem limite: dark-explosion custa até 4,2 ms por instância
- **Severidade:** alto · **Tipo:** performance · **Onde:** `src/game/skills.js:520` · **Esforço:** 2 h · medido · ajustado pelo revisor
- **Evidência:** spawnWorldFx faz `worldFx.push(entry)` sem orçamento (skills.js:511–521). Cada morte de cultista ou summoner chama `spawnWorldFx(ctx, darkExplosionMod, m.wx, m.wz, 0, {})` (monsters.js:2322, também 2255). Medido em dark.mjs: dark-explosion custa 1,2 ms de média em 3,8 s, com pico mediano de 4,22 ms/quadro aos 0,55 s (29 de 228 quadros acima de 2 ms). Com 4 simultâneas, bench de=4 deu +7,5–8 ms de média e p95 de 16–21 ms. small-explosion: 0,3–0,46 ms durante 5,4 s.
- **Impacto:** Uma AoE que mata 4–5 cultistas gera quadros de 25–40 ms por ~0,5 s, justo no momento de maior impacto do combate. Kills em cadeia empilham explosões sem teto, e a fumaça lenta da small-explosion mantém o custo por 5 s.
- **O que fazer:** Em spawnWorldFx, antes do push, contar as instâncias vivas do mesmo módulo percorrendo worldFx (é pequeno) e comparando e.fx.meta === mod.meta. Acima do limite (dark-explosion 2, small-explosion 4), trocar por poofMod. Assim não há contador para manter sincronizado nos 4 pontos de remoção. Encurtar a cauda com stop() após ~1,5 s é uma decisão visual opcional.
- **Revisor:** spawnWorldFx (skills.js:511–522) faz push sem limite, confirmado. Medi dark-explosion: 955 µs de média e 3,5 ms de pico (14 de 229 quadros acima de 2 ms), compatível com o analista. Correções de evidência: monsters.js:2255 é a morte de boss, não de cultista. O gatilho mais frequente que faltou é 2194: com Curse Contagion do necromante, cada monstro amaldiçoado que morre gera um dark-explosion (size 0.78). Isso torna a cadeia de mortes um cenário realista; há ainda 1233 (evento), 1424/1636 (boss) e 4088. A remoção não fica em monsters.js:1921–1925 (ali é o collectBurst). Ela acontece em monsters.js:1944–1947 e main.js:1770–1773, e os resets estão em 1287/1722. Um Map de contagem teria de ser decrementado em 4 lugares. Rebaixo para alta: o pico é transitório (~0,5 s).

#### PR3 · composite() do vendor custa 3–4 ms por quadro e aloca ~5 MB/quadro mesmo com a tela vazia
- **Severidade:** alto · **Tipo:** performance · **Onde:** `src/engine/renderer.js:5197` · **Esforço:** 1.5 h · medido · confirmado
- **Evidência:** `composite(frame, imageData.data, bgSlice, lightK)` (renderer.js:5197) usa a função genérica do vendor (vendor/pixelfx/src/core/fx.js:100), que faz matemática float por canal em todo pixel e grava num Uint8ClampedArray. Medido: 3,9 ms num quadro vazio 800×450, contra 3,1–3,2 ms do quadro vazio inteiro do jogo. A amostragem de alocação atribui 98,8% das alocações do quadro vazio a composite (~16 B por pixel). Com --trace-gc foram 179 scavenges em 600 chamadas, contra 0 numa versão Uint32 com fast path (comp_gc.mjs), que roda em 1,0 ms com saída byte a byte idêntica (comp.mjs).
- **Impacto:** Custo fixo de ~20% do orçamento em todo quadro, inclusive em menus e na cidade. O lixo constante força scavenges que aparecem como engasgos. Em 1120 de largura, o quadro vazio sobe para 5 ms.
- **O que fazer:** Escrever um composite local em renderer.js, sem mexer no vendor: criar `out32 = new Uint32Array(imageData.data.buffer)` no resize; no laço, `if (!(l & 0xffffff)) { if (!c) { out32[i] = bg[i] | 0xff000000; continue; } if ((c >>> 24) === 255) { out32[i] = c; continue; } }`. Deixar o caminho lento só para translúcido ou luz, com aritmética inteira e clamp manual. Trocar a chamada na linha 5197.
- **Revisor:** renderer.js:5197 chama o composite do vendor (fx.js:100) com bgSlice Uint32Array, confirmado. Reproduzi no Node 20 com 800×450 vazio: composite 2,78 ms contra 0,70 ms do fast path Uint32 proposto. Com --trace-gc foram 4.472 scavenges em 800 chamadas contra 2. A alocação e o custo fixo se confirmam. Pequena incoerência na evidência: o composite isolado (3,9 ms) aparece maior que o 'quadro vazio inteiro' (3,1 ms), mas isso não muda a conclusão. O fast path está correto: c==0 e l==0 vira bg|0xff000000; alfa 255 e l==0 vira c. A reescrita inteira dos pixels translúcidos e com luz pode diferir em ±1 por arredondamento, o que é irrelevante visualmente.

#### PR4 · rotate2d limpa e varre um scratch de 512×512 duas vezes por entrada a cada quadro
- **Severidade:** alto · **Tipo:** performance · **Onde:** `src/engine/renderer.js:3982` · **Esforço:** 2.5 h · medido · ajustado pelo revisor
- **Evidência:** Para `entry.rotate2d`, drawFxEntry chama getRotFrame(), que faz clearFrame num frame 512×512 (2 buffers), e varre os 262.144 px procurando a caixa (renderer.js:3993–4004). Isso acontece uma vez para 'back' e outra para 'front', mais uma reamostragem rotacionada. Medido: limpar+varrer = 225 µs por chamada (×2); 1 heavy-cleave = +1,7 ms/quadro e 4 = +8,6 ms (bench.mjs). Usuários: cleave de esqueleto (monsters.js:3583), sweeping-cone de boss (3799) e ~15 golpes do jogador (skills.js:3460, 3504, 3533, 5590…).
- **Impacto:** Combos do cavaleiro e cleaves simultâneos de esqueletos somam 4–9 ms por quadro durante ~1–2 s; cada golpe com rotação custa ~5× o próprio efeito.
- **O que fazer:** Manter os dois passes e aplicar o item (2): guardar o retângulo sujo do uso anterior e limpar só ele, e varrer só a caixa [ROT_HALF−max(origin,size−origin) …] derivada de meta.size, considerando o flip. O passe único (1) só vale para worldFx sem corpo intercalado. A rotação nativa (3) continua opcional, com validação visual.
- **Revisor:** O mecanismo se confirma: getRotFrame limpa 512×512 (2 buffers) e a varredura de 262k px roda nas chamadas 'back' e 'front' (renderer.js:3962–4004). Corrigir as linhas: os usos de rotate2d em monsters.js estão em 3704 (cleave de esqueleto) e 3920 (sweeping-cone), não em 3583/3799. Em skills.js estão em 3382, 3426, 3455, 3498, 3600, 3859, 3911, 4470, 4632, 4690, 4747, 4800, 5296, 5512 e 5525 (3460/3504/3533/5590 não são rotate2d). O item (1) da recomendação é arriscado: nas entradas de player.fxList o corpo do herói é desenhado entre os passes back e front (renderer.js:5019–5076). Desenhar as duas camadas no 'back' colocaria o golpe atrás do herói. Só é seguro para worldFx.

#### PR5 · Pressão de GC de ~40 MB por quadro na luta pesada gera p95 1,2–2× a média
- **Severidade:** alto · **Tipo:** performance · **Onde:** `src/engine/renderer.js:4461` · **Esforço:** 1.5 h · medido · confirmado
- **Evidência:** --trace-gc com semi-space de 16 MB, diferença entre runs de 300 e 900 quadros: 2,47 scavenges/quadro na luta pesada (≈38–41 MB/quadro) contra 0,35 no quadro vazio. A amostragem de alocação (allocprof.mjs) dá painter.disc 19,5%, Math.hypot 15,2%, composite 12%, painter.shade 8,6%, organic blitGridScaled 2,8%, String.replace de hex() 2,3%, pLineThick 2,2% e commitGearPixels 2,1%. Média de 35–51 ms com p95 de 42–84 ms e máximo de 108–306 ms.
- **Impacto:** Além do custo médio, há picos irregulares (stutter) em lutas, que o jogador sente mais que uma queda uniforme de fps. Não existe instrumentação no jogo para ver isso.
- **O que fazer:** Atacar os alocadores na ordem PR3 (composite), PR6 (Math.hypot), PR1 (o bake elimina as closures de disc e shade), PR8 e PR7. Adicionar um overlay só de dev (tecla F3, desligado por padrão) que mede com performance.now() as fases de render() (fundo, sombras, sort, entidades, fx, composite) e conta worldFx, fxList e pickups, para pegar regressões cedo.
- **Revisor:** render() começa em renderer.js:4461. As fontes de alocação citadas são coerentes com o código e com o que reproduzi: o composite gera muitos scavenges (PR3) e Math.hypot por pixel é ~4× mais lento que sqrt e aloca mais no Node 20. Não consigo repetir os 40 MB/quadro, mas a atribuição é plausível. Um overlay de dev desligado por padrão é uma recomendação razoável.

#### PR6 · Telegrafos usam Math.hypot e Math.acos em cada pixel da caixa
- **Severidade:** alto · **Tipo:** performance · **Onde:** `src/engine/renderer.js:2721` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** drawTelegraph faz `const d = Math.hypot(dx, dz) / radius;` (2721); no cone, `Math.hypot(dx, dz)` e `Math.acos(clamp(dot, -1, 1))` (2757, 2761) por pixel. Medido: 4 telegrafos r=64 = +3,3 ms (≈0,85 ms cada); em hyp.mjs, a caixa 130×130 custa 418 µs com hypot contra 27 µs com sqrt (15×). drawTelegraph respondeu por 2,18 GB das alocações de hypot em 660 quadros (~3,3 MB/quadro). Mesmo padrão em drawGroundRing (3107), beacon (3284) e drawPoisonPoolGround (3568).
- **Impacto:** Lutas de boss com cones e círculos grandes (r ~140 → ~4× a área) custam vários ms justo quando o jogador precisa ler o aviso e esquivar.
- **O que fazer:** Trocar por `Math.sqrt(dx*dx + dz*dz)`. No cone, pré-calcular cosHalf e testar `dot >= cosHalf`, deixando acos só para a faixa da borda. Calcular por linha o intervalo x dentro da elipse (|dx| ≤ sqrt(r² − dz²)) para não visitar pixels fora. Aplicar o mesmo em 3107, 3284 e 3568.
- **Revisor:** Confirmado em renderer.js:2721 (círculo), 2757 (hypot) e 2761 (acos), e o mesmo padrão em 3107, 3284 e 3568. No overworld e nas dungeons, zScale=1 (camera.js), então a caixa é quadrada. Há telegrafos com raio 170 (boss), ou seja, caixa de ~342×342 = 117k px por quadro. Medi hypot contra sqrt numa caixa 130×130: 353 µs contra 83 µs. A recomendação é correta, mantendo o acos só na faixa da borda (onBorder usa theta).

#### PR7 · Equipamento de monstros e NPCs reconstruído por quadro em Map/Set (arqueiro 238 µs contra 12 µs sem gear)
- **Severidade:** médio · **Tipo:** performance · **Onde:** `src/engine/renderer.js:488` · **Esforço:** 4 h · medido · ajustado pelo revisor
- **Evidência:** drawBackAttachments e drawFrontAttachments criam `const map = new Map();` a cada chamada (843, 1654). commitGearPixels cria `new Set()` e o literal `[[-1, 0], [1, 0], [0, -1], [0, 1]]` dentro do laço por pixel (484–488). Medido (micro.mjs): blitPosed sem gear 11,9 µs; axe 64,8; staff 57,2; ranger 237,8; npc_commander 118,0. Na amostragem, commitGearPixels aloca ~0,87 MB/quadro.
- **Impacto:** 12 arqueiros ≈ 2,9 ms por quadro; os 3 NPCs da cidade custam ~0,35 ms mesmo parados. Os pixels do gear são determinísticos dado pose, yaw e attachment, então quase tudo é retrabalho.
- **O que fazer:** Cachear a lista final de pixels do gear (xs, ys, cores e contorno já resolvido, como no PILLAR_CACHE) junto da pose, com chave keyOf(pose) + attachment + weaponStance + tints + defending. Só as partes que dependem de clock (halos, glows) ficam ao vivo. Passo mínimo imediato: mover o array de vizinhos para uma constante de módulo e trocar Map/Set por uma grade Int32 reutilizável com lista de índices.
- **Revisor:** Confirmado: new Map() em renderer.js:843 e 1654, e new Set() mais o literal de vizinhos dentro do laço em 484–488. O arqueiro usa weaponType 'ranger' (monsters.js:520), então a medição de 238 µs se aplica a ele. Rebaixo para média pelas contagens realistas: ondas de no máximo 4 esqueletos e 3 cultistas, e dungeons com 1–3 ativos. 12 arqueiros simultâneos não ocorre; o custo típico fica em ~0,5–1,5 ms. Os 3 NPCs da cidade (blitPosed com attachment npc_*) seguem como custo constante. O skeleton() da PR14 já está dentro desses números (sobreposição).

#### PR8 · Herói orgânico redesenhado proceduralmente a cada quadro, com alocação por pixel e parse de cor hex
- **Severidade:** médio · **Tipo:** performance · **Onde:** `src/engine/organicSprites.js:1331` · **Esforço:** 3 h · medido · ajustado pelo revisor
- **Evidência:** renderOrganicHero (1461–1480) chama drawOrganicHeroToGrid e depois blitGridScaled em todo quadro: 289–409 µs por herói (as 6 classes) e 294 µs por ghost do dash (até 2). sampleSourceWithEyePriority retorna `{ col, mat }` por pixel de saída (1331–1347, até 72×72). As paletas são strings '#rrggbb' e pSet faz `hex(hexOrU32)` (replace+slice+parseInt) por pixel (425). pLineThick cria uma closure por passo (452). Na amostragem: String.replace 625 MB, blitGridScaled 763 MB e pLineThick 609 MB em 660 quadros (~3 MB/quadro).
- **Impacto:** Até ~1 ms por quadro só com o jogador durante dashes e ~3 MB/quadro de lixo, que alimenta os scavenges da PR5.
- **O que fazer:** Os itens (1) e (2) são seguros e podem ser feitos já. No (3), quantizar o clock a 30 Hz (não 12) e validar visualmente walk, attack e cast. Tints, skin e ghost continuam aplicados no blit.
- **Revisor:** Confirmado: renderOrganicHero redesenha o grid em todo quadro (organicSprites.js:1461–1480). pSet faz hex() com replace+slice+parseInt (425; color.js:12–17), pLineThick cria uma closure por passo (452) e sampleSourceWithEyePriority retorna um objeto por pixel (1331–1347). Os ghosts do dash passam por renderOrganicHero, porque heroKey é checado antes de opts.ghost (renderer.js:2160–2167), então o custo é o mesmo por ghost. Ajuste no item (3): o grid depende do clock contínuo (sin(clock*7.8) na caminhada, sin(clock*2.6) na respiração; linhas 982–984). Quantizar a 12 Hz deixaria a caminhada e a respiração visivelmente mais 'travadas' que hoje.

#### PR10 · Tint de noite e crepúsculo faz duas passadas extras de tela inteira
- **Severidade:** médio · **Tipo:** performance · **Onde:** `src/engine/renderer.js:3416` · **Esforço:** 1.5 h · medido · ajustado pelo revisor
- **Evidência:** applyAmbientTint percorre bgSlice inteiro (3416) e depois frame.color inteiro (3425) sempre que a noite ou o crepúsculo passam de 0,008, e o composite ainda faz uma 3ª passada. Medido: quadro vazio 3,1 ms → 4,3 ms com night=1 (+1,05 ms).
- **Impacto:** Cerca de 6% do orçamento perdido em metade do ciclo dia/noite do overworld (dayTime avança 1/150 por segundo).
- **O que fazer:** Calcular por quadro 3 LUTs Uint8Array(256), uma por canal (`(v*inv + mW) >> 8`), e aplicá-las dentro do novo composite (PR3) ao montar cada pixel, tanto do fundo quanto da cor. Remover as duas passadas de applyAmbientTint. Os textos flutuantes e o prompt, desenhados depois do tint, precisam de um flag de 'sem tint' (por exemplo, desenhá-los após o composite) ou aceitar a diferença.
- **Revisor:** As duas passadas de tela inteira estão em renderer.js:3416 e 3425 (função em 3399, chamada em 5141). A evidência subestima a frequência. Com nightFactor = ((1−sin2πt)/2)^1.35 e o limiar wAmt>0,008, a tint roda sempre que sin(2πt) < ~0,907, ou seja, em ~86% do ciclo no overworld (não 'metade'). A fórmula exata do crepúsculo aumenta isso. O ciclo inteiro dura 150 s (main.js: dayTime += dt/150). O custo de ~1 ms é quase permanente ao ar livre. A recomendação de LUT no composite reduz o ganho do fast path da PR3 (deixa de ser uma cópia pura). Alternativa equivalente: aplicar a tint ao bg dentro do fillBackground.

#### PR12 · Pickups e projéteis de fogo sem limite, cada um com efeito pixelfx ao vivo
- **Severidade:** médio · **Tipo:** performance · **Onde:** `src/game/monsters.js:1140` · **Esforço:** 1.5 h · medido · ajustado pelo revisor
- **Evidência:** spawnPickup faz `manager.pickups.push(entry)` sem teto (1137–1142), e cada moeda, orbe de XP ou coração tem um createFx próprio (coin 1051, xp-orb 1080). Os fireballs inimigos também (3820, 3877, 4115). Medido: xp-orb 93 µs, coin 57 µs, fireball 306–364 µs por quadro cada; 20 pickups = +1,2 ms e 14 projéteis (7 fireballs) = +2,3 ms no bench.
- **Impacto:** Depois de limpar um grupo grande (30 kills × 2–3 drops), 60+ pickups custam 4–5 ms por quadro até serem coletados; summoners e cultistas atirando juntos somam mais 2–3 ms.
- **O que fazer:** Bake (PR1) para xp-orb, coin, gem e heart. Fireball só entra com o ângulo quantizado (ex.: 16 direções). Um limite de ~40 pickups visíveis com fx; o resto passa a usar spriteId.
- **Revisor:** spawnPickup (monsters.js:1137–1142) não tem teto, e os pickups não expiram: o ímã só age até 72 px (1860–1870). Cada morte normal gera ~3,3 pickups (xp, moeda, 44% coração/mana, 72% material, 18% gear), então uma onda de 11 deixa ~36, cada um com fx próprio. A medida é plausível. Correção: fireball não é 'coberto pelo bake da PR1'. Cada projétil tem angle contínuo vindo de makeAnglePair (monsters.js:980–984, 3820), o que inviabiliza o compartilhamento sem quantizar o ângulo. Fundir moedas e orbes muda o feedback de loot (decisão de design).

#### PRM1 · O mundo inteiro é renderizado a 60 Hz atrás dos menus quase opacos (inventário, mapa, NPC, baú, menu, mouse)
- **Severidade:** médio · **Tipo:** performance · **Onde:** `src/main.js:1853` · **Esforço:** 0.5 h · leitura de código · achado pelo revisor
- **Evidência:** tick() chama renderCurrentFrame() incondicionalmente em todo quadro (main.js:1853), também no ramo `mode !== 'playing'` (main.js:1767–1784), em que o combate está pausado e só fx ambientes avançam. Os overlays .inventory-overlay, .map-overlay, .npc-overlay, .stash-overlay, .menu-overlay e .mouse-overlay são `position:absolute; inset:0` com fundo radial rgba(20,24,42,0.86)→rgba(5,6,11,0.94) (styles.css:1560–1576), ou seja, cobrem 86–94% do canvas. O quadro de fundo custa no mínimo o composite (~2,8 ms medido no Node para 800×450 vazio) mais todos os fx visíveis.
- **Impacto:** Com um menu aberto, a CPU continua gastando o orçamento de um quadro de jogo inteiro numa imagem quase invisível. Isso compete com a interação DOM do menu (hover, drag do inventário, rolagem) e aumenta o aquecimento e o consumo do notebook. É inferido do código, não medido no navegador.
- **O que fazer:** Em tick(), quando mode estiver em {inventory, map, npc, stash, menu, mouse} e não houver transitionState, renderizar só 1 a cada 4 quadros (~15 Hz) ou apenas ao entrar no modo, e pular renderCurrentFrame nos demais; updateHud continua por quadro. Title e select podem ficar como estão (fundo vivo intencional) ou cair para 30 Hz.

#### PR9 · O cache de poses do rig é limpo inteiro ao passar de 6.000 entradas, gerando pico de re-rasterização
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `vendor/pixelfx/src/core/rig.js:479` · **Esforço:** 1 h · medido · ajustado pelo revisor
- **Evidência:** `if (CACHE.size > 6000) CACHE.clear();` (rig.js:479), e keyOf faz `Object.keys(p).sort()` + concatenação de string a cada chamada (460–468), 1,5 µs por hit. Medido em keys.mjs: só walk+idle de 2 tipos de corpo × 24 yaws geram 4.364 chaves únicas; ataque, hurt, stagger e NPC passam do limite numa sessão longa. Um miss custa 213 µs, e cada entrada tem ~440 px (≈29 MB no limite).
- **Impacto:** Quando o cache estoura, os ~40 monstros do rig visíveis re-rasterizam a pose no mesmo quadro (≈8,5 ms) e seguem errando por vários quadros: um engasgo periódico difícil de reproduzir. Ao entrar numa área nova com muitos inimigos andando, há uma rajada de misses.
- **O que fazer:** Trocar clear() por remoção dos ~25% mais antigos (Map preserva a ordem de inserção: iterar keys() e chamar delete), e no hit fazer delete+set para ter LRU real. Opcional: aquecer as chaves walk/idle dos 24 yaws em fatias durante a transição de entrada na dungeon. Como é vendor, documentar o patch.
- **Revisor:** Confirmado: rig.js:479 faz CACHE.clear() acima de 6000, e keyOf (460–468) faz Object.keys().sort() e concatena strings por chamada. A rajada de misses depois do clear é real, mas o impacto citado ('~40 monstros do rig visíveis ≈ 8,5 ms') não corresponde às contagens do jogo. Ondas têm no máximo ~11 monstros, dungeons 1–3 ativos, e o herói é orgânico (fora do rig). Com ≤10 rig visíveis, o pico é de ~2 ms por alguns quadros. A recomendação de LRU (delete+set no hit e remoção parcial pela ordem de inserção) é correta; como é vendor, documentar o patch.

#### PR11 · Cada acerto empilha um novo hit-flash no monstro, sem dedupe
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/game/skills.js:1453` · **Esforço:** 0.5 h · medido · ajustado pelo revisor
- **Evidência:** Em applyDamageToMonster, todo acerto não-crítico faz spawnWorldFx(hitSparkMod) e `m.fxList.push({ fx: hf })` com um novo hitFlashMod (1446–1455), sem checar se já existe um ativo. Medido em fx2.mjs: hit-flash 137 µs de média e 555 µs de pico por instância (dura 0,5 s); hit-spark 30–51 µs.
- **Impacto:** Uma AoE que atinge 20 inimigos soma ~2,7 ms por 0,5 s; golpes multi-hit (blade combo, 4 hits em 1,4 s) empilham 2–4 flashes idênticos no mesmo monstro.
- **O que fazer:** Marcar a entrada com `tag: 'hit-flash'` e, se o monstro já tiver uma ativa, substituí-la no mesmo índice em vez de fazer push. Limitar o hitSpark a 1 por monstro a cada ~0,1 s (guardar m.lastSparkAt).
- **Revisor:** Confirmado: skills.js:1446–1455 faz push de um hitFlash novo por acerto não-crítico e não-DoT, sem dedupe; a limpeza por done() fica em monsters.js:2181. Rebaixo para baixa: o cenário de 'AoE em 20 inimigos' excede os limites de spawn (≤11 numa onda), o que dá no máximo ~1,5 ms por 0,5 s mesmo com os 137 µs medidos. O dedupe por tag é seguro e barato.

#### PR13 · Minimapa re-envia o terreno estático (createImageData + putImageData) a cada quadro
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/engine/renderer.js:4177` · **Esforço:** 1.5 h · leitura de código · ajustado pelo revisor
- **Evidência:** updateHud roda todo quadro (main.js:1854) e chega a hud.drawMinimap (hud.js:4464 → 3402), que chama renderer.drawMinimap. Ali, `const img = offCtx.createImageData(cols, rows);` mais um laço de 9.600 células (overworld 120×80), putImageData e drawImage escalado do terreno que não muda (renderer.js:4177–4189). sceneManager.getMinimapData (sceneManager.js:897) ainda aloca ~10 arrays e objetos por quadro (map/filter de monstros, fogueiras, dungeons, NPCs, baús, botões).
- **Impacto:** Trabalho de CPU e upload de textura repetidos 60×/s para uma imagem estática, mais lixo constante. Custo estimado de 0,2–0,5 ms por quadro (não medido em navegador).
- **O que fazer:** Cachear o canvas do terreno por cena com um contador de versão (scene.minimapVersion++) incrementado em dungeons.js:1224/1260 e em qualquer outra escrita de minimapColors; refazer só quando a versão mudar. Atualizar os marcadores a ~10 Hz é opcional.
- **Revisor:** O caminho se confirma: main.js:1854 → hud.js:4464 → 3402 → renderer.js:4177, que faz createImageData+putImageData de 120×80 (overworld.js:10–11) em todo quadro, mais as alocações de getMinimapData (sceneManager.js:897). Mas não há medição, e 9.600 células mais um put pequeno custam pouco: rebaixo para baixa. Correção importante: minimapColors é alterado no lugar quando portas abrem (dungeons.js:1224 e 1260). Um cache baseado só na identidade de `colors` ficaria com as portas desatualizadas. Não existe sistema de 'revelar salas'; a mutação real é a abertura de portas.

#### PR14 · skeleton(pose) recalculado sem cache para todo monstro com gear
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/engine/renderer.js:2213` · **Esforço:** 0.5 h · medido · confirmado
- **Evidência:** `const joints = hasGear ? skeleton(poseForRig).joints : null;` (2213). skeleton() (rig.js:490) roda solve()/IK e cria dezenas de arrays (add/sub/mul retornam arrays novos) e um Object.fromEntries a cada chamada. Medido: 14,2 µs por chamada.
- **Impacto:** Cerca de 0,6 ms por quadro com 42 monstros do rig, mais alocação.
- **O que fazer:** Memoizar os joints com a mesma chave quantizada do posed(), num Map paralelo com o mesmo limite/LRU da PR9, já que joints e pixels vêm da mesma pose quantizada. Pode ser feito em renderer.js sem tocar no vendor, reaproveitando uma cópia de keyOf.
- **Revisor:** renderer.js:2213 chama skeleton(poseForRig) sem cache para todo monstro com gear. Em rig.js:490–502, cada chamada faz solve(), Object.fromEntries e cria muitos arrays. Memoizar com uma cópia de keyOf no renderer é viável sem tocar no vendor. Esse custo já está incluso nos números de gear da PR7.

#### PR16 · Upscale não inteiro (2,4× em 1080p) causa pixels de largura desigual e shimmer ao rolar
- **Severidade:** baixo · **Tipo:** visual · **Onde:** `src/engine/renderer.js:4430` · **Esforço:** 2 h · leitura de código · ajustado pelo revisor
- **Evidência:** resize fixa a altura interna em 450 e calcula a largura por aspecto, `Math.round(FRAME_H * (vw / vh)) & ~1` entre 640 e 1120 (4428–4431). O canvas é ampliado por CSS `width: 100%; height: 100%; image-rendering: pixelated` (styles.css:102–108). Em 1920×1080 a escala é 2,4× (colunas de 2 e 3 px físicos) e em 2560×1440 é 3,2×.
- **Impacto:** Quando a câmera anda 1 px, linhas finas e contornos alternam de espessura ('pixel crawl'), o que é perceptível em pixel art.
- **O que fazer:** Calcular em pixels do dispositivo: k = max(1, round(vh·dpr/450)) e frameH = round(vh·dpr/k), limitado a [400, 520]. Dimensionar o canvas por CSS para frame×k/dpr e fazer letterbox do resto. Tornar curFrameH dinâmico em resize e validar a câmera e as transições.
- **Revisor:** O fato se confirma: a altura interna é fixa em 450 (renderer.js:4426–4442; só a largura muda) e o canvas é esticado por CSS com pixelated (styles.css:102–108), então a escala quase nunca é inteira. A recomendação tem riscos. (1) Usa px CSS e ignora devicePixelRatio: num Mac Retina, a escala física é vh×2/450. (2) k=floor(vh/450) faz frameH saltar: com vh=899 device px, k=1 e frameH=899, o que dobra o custo por pixel (composite, tint, fundo) e mostra 2× mais mundo, mudando a jogabilidade. (3) resize hoje só trata mudança de largura, e HORIZON_Y/camera/transições assumem 450.

#### PR17 · Relâmpago da chuva soma luz só em índices pares e produz listras verticais
- **Severidade:** baixo · **Tipo:** visual · **Onde:** `src/engine/renderer.js:3469` · **Esforço:** 0.3 h · leitura de código · confirmado
- **Evidência:** Em drawWeatherOverlay ('rain_storm'), o flash faz `for (let i = 0; i < L.length; i += 2)` (3469). Como a largura é sempre par (`& ~1` no resize), as mesmas colunas são iluminadas em todas as linhas por 0,14 s a cada 7,5 s.
- **Impacto:** O flash aparece como listras verticais em vez de um clarão uniforme, e com o upscale não inteiro da PR16 vira moiré.
- **O que fazer:** Não tocar no buffer de luz: passar o ganho do flash ao composite (lightK + k ou uma soma constante por canal), o que tem custo zero por pixel e dá um clarão uniforme.
- **Revisor:** renderer.js:3469 faz `i += 2` em L.length. Como a largura é sempre par (& ~1 em 4430), i par equivale a x par em todas as linhas, o que produz listras verticais por 0,14 s a cada 7,5 s. O ganho via composite funciona, mas a correção mais simples, `i++`, custa ~0 porque o flash só dura 0,14 s.

#### PR19 · Companion (corvo, pomba, serafim) cria Map e Set novos a cada quadro para ~20 pixels fixos
- **Severidade:** baixo · **Tipo:** code-quality · **Onde:** `src/engine/renderer.js:3639` · **Esforço:** 0.5 h · leitura de código · confirmado
- **Evidência:** drawCompanion faz `const ravenMap = new Map();` (3639), `doveMap` (3664) e `seraphMap` (3691), e depois commitGearPixels (novo Set e arrays por pixel) em todo quadro, para um sprite que só tem 2 estados de asa × 2 faces.
- **Impacto:** Lixo pequeno, mas constante durante todo o jogo das classes necromante e clérigo.
- **O que fazer:** Pré-construir os 4 sprites (beat ±1 × face ±1) na 1ª chamada como {xs, ys, color} com o contorno já resolvido (padrão do PILLAR_CACHE) e só fazer o blit; os addGlow continuam ao vivo.
- **Revisor:** Confirmado: ravenMap, doveMap e seraphMap são novos Map por quadro (renderer.js:3639/3664/3691), mais o commitGearPixels com Set, para ~20 px. O impacto é de microssegundos; os dois addGlow de raio 14–15 (~900 px com sqrt cada) custam mais que o Map. É baixa prioridade.

<details><summary>Refutados (2)</summary>

- ~~PR15 worldToScreen aloca um objeto e é chamado 3–5× por entidade por quadro~~ — worldToScreen (camera.js:177–182) é um método minúsculo cujo retorno é lido na hora (.sx/.sy). O TurboFan inlina e a escape analysis elimina esse objeto no caso típico. A própria amostragem de alocação do analista (PR5) não lista worldToScreen entre os alocadores, e o cálculo repetido são 2 Math.round. Não há evidência de custo mensurável.
- ~~PR18 Transição de tela divide por pixel em cada quadro da transição~~ — A divisão por pixel existe (renderer.js:2867), mas não é o custo. Micro-bench no Node 20, 800×450 a partir de 320×180: laço com divisão 0,33 ms contra 0,43 ms com colLUT Int16Array. A LUT não é mais rápida, e o laço inteiro fica longe de '1–2 ms extra'. Não há evidência de ganho.

</details>

---

<a id="perf-sim"></a>
## Performance — simulação, DOM e I/O

A simulação em si está barata: no Chrome, monsterManager.update custa 0,06–0,17 ms por frame, o player 0,03 ms e o sceneManager 0,03 ms. A separação O(n²) não preocupa enquanto o overworld tiver uns 30 monstros. Fora o desenho de pixels, o maior custo por frame é o HUD de DOM. Ele reescreve os mesmos valores todo frame: são 66 registros de mutação por frame e 8 textContent por frame com valor idêntico em 100% dos casos. Isso força Style, Layout e Paint em todo frame, e só o diff dessas escritas cortou cerca de 0,45 ms por frame da main thread em um A/B no navegador. O bug de simulação mais grave é que zonas de skill (Consecration, Sanctuary Well, Plague Miasma) continuam causando dano e curando com o jogo pausado (inventário, mapa, NPC, stash, menu ESC). Os monstros ficam congelados enquanto isso, o que vira exploit. Também medi um vazamento: o portal em loop dos eventos de rift fica para sempre no worldFx depois que o evento termina (custo ~0,87 ms por portal visível, e eles se empilham), além do minimapa que é rasterizado do zero todo frame (38 KB de ImageData por frame). O I/O de save é barato em tempo (setItem de 10 KB leva 17,7 µs), mas escreve demais: cerca de 65 setItem/min parado e 78–95/min em combate, com save de campanha duplicado a cada 3 s. A maior oportunidade é um pacote pequeno, de 3 a 4 h no total: diff nas escritas do HUD, cache do minimapa, congelar o worldFx na pausa e trocar o spread do ctx. Isso rende quase 1 ms por frame e fecha o exploit. Atenção: hud.js, main.js e monsters.js estavam sendo editados por outra pessoa durante a auditoria. As linhas citadas são do snapshot de 09:02.

**Pontos fortes (não quebrar):**
- O dt é limitado a [0, 0.05] s (main.js:1706 `Math.min(0.05, Math.max(0, rawDt))`). Voltar de uma aba oculta não gera um dt enorme, e o passo variável não tem como entrar em spiral of death. Os fx do pixelfx fazem substeps a ≥120 Hz (vendor core/fx.js), então o visual não depende da taxa de quadros.
- O ciclo de vida das coleções é bem cuidado: floatingTexts tem teto de 24 (skills.js `while (floatingTexts.length >= 24) floatingTexts.shift()`), syncWithScene limpa monsters/projectiles/worldFx/pickups no lugar (mantendo as referências do combatCtx) e o summoner tem limite de 2 minions vivos. Nas simulações de 150–300 s, os picos ficaram em 31 monstros, 5 projéteis e 19 worldFx.
- Não há vazamento de listeners nem de timers. O hud.js usa `listen()` com registro de cleanups e delegação, ligada uma única vez. O input.js usa um AbortController `signal`. O selectPreviewTimer se cancela quando o overlay fecha, e o destroy() limpa banner, combo e preview.
- O padrão de diff já existe em boa parte do HUD: heroLevel, gold, textos de quest, key/name/cost dos slots, status por chave serializada, inventário/stash por assinatura. O renderer também descarta por frustum worldFx, NPCs e monstros fora da tela (renderer.js ~4826). Falta só estender esse padrão para as escritas que ainda são incondicionais.
- A camada de storage é robusta: todo save passa por sanitize/clamp (sanitizeCampaignRun), tem try/catch para quota e o beforeunload força um save final. Com o autosave de 3 s, o pior caso de perda é de uns 3 s de progresso.

<details><summary>Números medidos/calculados</summary>

**Ambiente.** Chrome headless (agent-browser), 1600×900, cavaleiro parado em Bastion Haven, sessão limpa sem instrumentação, com perfil de CPU e trace do DevTools. Para o resto usei Node 20 importando os módulos reais (sceneManager, heroes, monsters, storage), com um bot de combate.

**Custo por frame no Chrome (perfil limpo, ~380 frames)**

| Item | ms/frame |
|---|---|
| tick total (JS) | 5,93–6,04 |
| render (pixels, fora do escopo) | 4,82–4,99 |
| updateHud → hud.updateState | 0,56–0,64 |
| └ drawMinimap | 0,08–0,23 |
| monsterManager.update (29 monstros) | 0,06–0,17 |
| player.update / sceneManager.update | 0,03 / 0,03 |
| persistRunStats (checagem) | ≤0,004 |
| MinorGC (~15 scavenges/s) | 0,06–0,08 |

**Ciclo de renderização do DOM: A/B com o patch de diff (escritas de mesmo valor viram no-op)**

| Evento | Antes | Depois |
|---|---|---|
| Layout | 0,172 | 0 |
| Paint | 0,185 | 0 |
| UpdateLayoutTree | 0,047 | 0,026 |
| PrePaint | 0,071 | 0,034 |
| Layerize | 0,033 | ~0 |

- InvalidateLayout e ScheduleStyleRecalculation aparecem em 381 de 381 frames, sempre originados em `updateState hud.js:4201`.
- Mutações de DOM: 66 por frame em todos os estados (title, select, parado, contra o dummy). 32.604 registros em 494 frames.
- textContent: 8 por frame, todos com o mesmo valor (2040 de 2040).

**localStorage**
- No navegador, parado: 9 setItem em 8,3 s, ou seja 65/min (records 3, run_save 6, que dá 2 saves de campanha a cada 3 s).
- Bot de combate no Node: 78–95 setItem/min. Motivos a cada 150 s: force 42–48, novo recorde de combo 17–24, kill 8–16, gold 7–17.
- Payload por persist: 2,0 KB com personagem novo, 10,5 KB com mochila cheia (16 itens + 4 equipados).
- Custos: setItem de 10 KB = 17,7 µs; setItem de 0,6 KB = 6,7 µs; saveCampaignRun = 27 µs (novo) / 118 µs (mochila cheia) no Node.

**Micro-medições**
- `{...ctx, player}`: 2,37 µs por monstro no Chrome, ~69 µs/frame com 29 monstros.
- A/B no Node: monsterManager.update cai de 333–435 µs para 164–175 µs sem o spread.
- clampPos: 1,9 µs por chamada (3 passadas × 134 colliders), ~42 µs/frame só para os monstros.
- Separação O(n²): n=30 → 0,7 µs; n=60 → 19 µs; n=120 → 50 µs; n=240 → 240 µs.
- Minimapa: createImageData + putImageData 120×80 = 25 µs, com 1 alocação de 38,4 KB por frame.
- Assinatura JSON do inventário com mochila cheia: 62 µs por frame (8,7 KB).

**Exploit de pausa (3 s no ramo `mode !== 'playing'`, monstro de 534 HP)**

| Skill | Dano no monstro | Cura no herói |
|---|---|---|
| Paladino Consecration | 278 | +24 HP |
| Clérigo Sanctuary Well | 226 | +39 HP |
| Necromante Plague Miasma | 127 | — |

**Vazamento do portal de rift.** 120 s depois do evento concluído, o fx continua no worldFx com `done() === false`. update + draw de um portal custa 0,87 ms por frame (Node, frame 400×300).

**Não medido.** Dungeon e boss rush com muitos inimigos no navegador; monitor de 144 Hz (os custos do HUD por segundo escalam ×2,4); combate real no navegador com kills (usei o bot no Node).

</details>

| ID | Sev. | Título | Onde | Esforço |
|---|---|---|---|---|
| PS1 | médio | Zonas de skill continuam causando dano e curando com o jogo pausado | `src/main.js:1775` | 0.5 h |
| PS2 | médio | O HUD reescreve os mesmos valores no DOM todo frame e força Layout e Paint | `src/ui/hud.js:4201` | 2 h |
| PS3 | médio | O minimapa é rasterizado do zero todo frame, terreno estático incluído | `src/engine/renderer.js:4177` | 1.5 h |
| PS4 | médio | Portal em loop dos eventos de rift fica no worldFx para sempre | `src/game/monsters.js:1227` | 0.5 h |
| PSM1 | médio | Timers de evento dinâmico correm (e eventos nascem/expiram) com o jogo pausado | `src/main.js:1768` | 0.5 h |
| PSM2 | médio | Jogo não pausa ao perder o foco: monstros seguem atacando um herói parado | `src/game/input.js:351` | 0.5 h |
| PS5 | baixo | Spread do combatCtx (33 props + 2 getters) por monstro por frame | `src/game/monsters.js:2175` | 0.25 h |
| PS6 | baixo | Música e ambiente continuam tocando, picotados, com a aba oculta | `src/game/music.js:350` | 0.5 h |
| PS7 | baixo | Monstros longe da tela recebem simulação completa todo frame | `src/game/monsters.js:2507` | 1.5 h |
| PS8 | baixo | clampPos faz 3 passadas sobre os 134 colliders em toda chamada | `src/world/overworld.js:1955` | 2.5 h |
| PS9 | baixo | Snapshots do HUD montam dezenas de objetos por frame | `src/world/sceneManager.js:897` | 2 h |
| PS10 | baixo | Inventário e stash abertos serializam tudo em JSON todo frame | `src/ui/hud.js:3504` | 1 h |
| PS11 | baixo | Saves escritos em excesso: a cada kill, gold ou recorde de combo, e duplicados a cada 3 s | `src/main.js:1845` | 1.5 h |
| PS12 | baixo | Seletor de torment e metadados dos slots reescritos todo frame | `src/ui/hud.js:3427` | 1 h |
| PS13 | baixo | Reflow forçado no pop do combo | `src/ui/hud.js:4493` | 0.5 h |
| PSM3 | baixo | Pickups nunca expiram: drops fora do raio do ímã se acumulam e custam update+clamp por frame | `src/game/monsters.js:1856` | 1 h |

#### PS1 · Zonas de skill continuam causando dano e curando com o jogo pausado
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/main.js:1775` · **Esforço:** 0.5 h · medido · ajustado pelo revisor
- **Evidência:** No ramo de pausa `else if (mode !== 'playing')` (main.js:1769-1777) o código roda `wf.fx?.update?.(dt)` para todo o worldFx. Os update sobrescritos das zonas chamam hitMonstersInBox e curam o player: skills.js:2747 `consFx.update = (dtStep) => {... hitMonstersInBox(...); player.hp = Math.min(player.maxHp, player.hp + hAmt)`; o mesmo vale para skills.js:5227 (Plague) e 1190 (scorched pool). Medido no harness Node simulando esse ramo por 3 s: Consecration tirou 534→256 HP de um esqueleto e curou +24; Sanctuary tirou 534→308 e curou +39; Plague tirou 534→407. Os monstros ficaram parados o tempo todo.
- **Impacto:** Dá para lançar a zona e abrir o mapa, o inventário ou o menu ESC: ela roda até o fim com os inimigos congelados e cura o herói, tudo sem risco. As mortes ficam pendentes até despausar. A pausa deixa de ser pausa.
- **O que fazer:** Remover o loop de worldFx do ramo de pausa (main.js:1773-1777), o que congela os efeitos junto com os monstros. O ramo de hitstop já se comporta assim. Se a ideia for manter o fx animado, marcar as entradas de zona (`entry.gameplay = true` em spawnConsecrationZone, spawnScorchedPool e no Plague/Sanctuary) e pular essas entradas na pausa.
- **Revisor:** Conferi: o ramo de pausa fica em main.js:1766-1784, e o loop de worldFx em 1770-1774 chama wf.fx.update(dt). Os update sobrescritos causam dano e cura de fato: scorched pool em skills.js:1190, Consecration em 2747 (hitMonstersInBox e player.hp += 9*dt), Plague em 5227 e outro consFx em 5620. Há outros overrides do mesmo tipo (4045, 4166, 4535, 5071, 5380, 5742) que devem se comportar igual. O caminho é alcançável: toggleMenu, toggleWorldMap e toggleInventory só exigem estar fora de title/select. A morte do monstro só é processada em monsterManager.update (monsters.js:2185), por isso fica pendente. Rebaixei para medium porque o ganho é limitado: os cooldowns não andam na pausa (player.update não roda), então o jogador só tira uma zona de ~2,5–2,7 s sem risco por cast. É exploit real, mas não quebra a progressão. As linhas citadas estão ~3 linhas deslocadas. A recomendação está correta e não quebra nada: o ramo de hitstop já não atualiza worldFx.

#### PS2 · O HUD reescreve os mesmos valores no DOM todo frame e força Layout e Paint
- **Severidade:** médio · **Tipo:** performance · **Onde:** `src/ui/hud.js:4201` · **Esforço:** 2 h · medido · ajustado pelo revisor
- **Evidência:** Escritas incondicionais em updateState: hud.js:4201 `if (dom.hpText) dom.hpText.textContent = ...`, 4355 `dom.defenseBadge.textContent =`, 4444 `dom.killsValue.textContent = ...`, 4585 `dom.targetName.textContent = ...`, além de setAttribute aria-valuemax/now e classList.add/remove de tokens que já estão aplicados. Medido no Chrome: 66 registros de mutação por frame; 8 textContent por frame, todos com valor idêntico (2040 de 2040); InvalidateLayout e ScheduleStyleRecalculation em 381 de 381 frames, todos vindos de updateState hud.js:4201. updateHud custa 0,56–0,64 ms por frame. No A/B com diff das escritas, Layout caiu de 0,172 para 0, Paint de 0,185 para 0 e PrePaint de 0,071 para 0,034 ms, cerca de −0,45 ms por frame.
- **Impacto:** O DOM do HUD vira o maior custo por frame fora do desenho de pixels. Isso acontece também em title e select e escala com a taxa de atualização (×2,4 em 144 Hz), o que tira margem de frame em monitores de alta taxa e em máquinas fracas.
- **O que fazer:** No hud.js, criar dois helpers que comparam com o valor anterior antes de escrever: `setText(el, v)` (sai se `el.textContent === v`) e `setAttr(el, n, v)` (sai se `el.getAttribute(n) === v`). Usar nos pontos incondicionais (hp, resource e xp text e aria, defenseBadge, kills, wave, alive, target*, boss*, comboBadge). Trocar os pares add/remove de token por `classList.toggle(token, bool)`.
- **Revisor:** Conferi as escritas incondicionais: hud.js:4201 (hpText.textContent), 4203-4204 (setAttribute aria por frame), 4355 (defenseBadge), 4444 (killsValue), 4585-4586 (targetName/targetHpText). updateHud roda em todo tick, em qualquer modo (main.js:1853), então isso vale também para title e select. A atribuição medida é plausível: textContent troca o nó de texto mesmo com valor igual. Rebaixei para medium: o ganho medido é ~0,45 ms por frame (~2,7% do orçamento a 60 Hz, ~6,5% a 144 Hz). Vale fazer, mas não é gargalo de jogabilidade. A recomendação (setText/setAttr com comparação e classList.toggle(token, bool)) é segura: toggle com force não reescreve o atributo quando o estado já bate.

#### PS3 · O minimapa é rasterizado do zero todo frame, terreno estático incluído
- **Severidade:** médio · **Tipo:** performance · **Onde:** `src/engine/renderer.js:4177` · **Esforço:** 1.5 h · medido · confirmado
- **Evidência:** renderer.js:4177 `const img = offCtx.createImageData(cols, rows);` mais um loop sobre 120×80 = 9600 células e putImageData, chamado a cada frame por hud.js:4464 `drawMinimap(snapshot.minimapData, ...)`. O fallback em hud.js:3171 tem a mesma rotina. Medido: 1,00 createImageData por frame (38,4 KB, ou seja ~2,3 MB/s de lixo a 60 fps); drawMinimap entre 0,08 e 0,23 ms por frame nos perfis; createImageData + putImageData sozinhos levam 25 µs.
- **Impacto:** Gasta CPU e gera lixo de GC a cada frame para redesenhar uma imagem que só muda quando a cena muda. Os marcadores mudam poucos pixels por segundo.
- **O que fazer:** Guardar em cache o canvas de terreno pela identidade do array `minimapColors` e reconstruir só quando a cena mudar. Redesenhar o minimapa a ~10 Hz (acumular dt no updateState) ou só quando a posição do player mudar ≥1 px de minimapa.
- **Revisor:** Conferi renderer.js:4177: createImageData, loop sobre cols*rows e putImageData rodam a cada chamada. hud.js:4464 chama drawMinimap em todo updateState. activeScene.minimapColors é um Uint32Array estável por cena (overworld.js:1593, sceneManager.js:931-932), então dá para cachear pela identidade do array, como o analista propõe. O ImageData é memória externa ao heap JS e pressiona o GC. A severidade medium se sustenta pelo lixo contínuo.

#### PS4 · Portal em loop dos eventos de rift fica no worldFx para sempre
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/monsters.js:1227` · **Esforço:** 0.5 h · medido · ajustado pelo revisor
- **Evidência:** monsters.js:1227 `spawnWorldFx(ctx, portalMod, event.wx, event.wz - 10, 0, {...})` descarta o retorno. O portal tem `loop: true`, então `done()` só fica verdadeiro depois de `stop()`, que nunca é chamado. O sceneManager, por outro lado, usa `pushWorldFx(..., 2.2)` com duração. No harness, 120 s depois do evento concluído o fx continua no worldFx com `done() === false`. update + draw de um portal mede 0,87 ms por frame (Node, frame 400×300).
- **Impacto:** O portal continua aceso no local do rift já limpo, o que confunde o jogador. Em uma sessão longa no overworld (3 dos 6 spots são rift, com intervalo de 36 s), os portais se empilham no mesmo lugar e cada um custa ~0,9 ms quando está na tela.
- **O que fazer:** Em monsters.js:1227, guardar o fx e encerrá-lo quando o evento terminar, sem mexer no sceneManager: `const pfx = spawnWorldFx(...); const u = pfx.update; pfx.update = (dt) => { if (event.completed) pfx.stop(); u(dt); };`. stop() é idempotente e faz o fade-out, e done() vira true sozinho. Assim os dois fins (completeDynamicEvent e timeout) ficam cobertos.
- **Revisor:** Confirmado: monsters.js:1227 descarta o retorno de spawnWorldFx. portal.js tem meta.loop true, e createFx.done() (fx.js:89-91) só fica true depois de stop(). O sceneManager usa pushWorldFx com duração de 2,2 s (sceneManager.js:769). Correções na evidência: (a) o portal não tem impl.update, então o update custa só t+=dt; os ~0,9 ms vêm do draw e só pesam com o portal no frustum (renderer.js:4826-4830); (b) os spots se alternam em ciclo de 6 e os 3 rifts ficam em coordenadas diferentes, então só empilha no mesmo lugar depois de um ciclo completo; (c) syncWithScene (monsters.js:1287) limpa o worldFx ao trocar de cena (dungeon, boss rush). O bug principal, o portal aceso num rift já limpo, se mantém. Na recomendação original falta o caminho de spawn forçado. Há uma correção menor que cobre os dois fins: tanto o complete (sceneManager.js:779) quanto o timeout (888) marcam `completed = true` no mesmo objeto event que chega em spawnDynamicEventEncounters.

#### PSM1 · Timers de evento dinâmico correm (e eventos nascem/expiram) com o jogo pausado
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/main.js:1768` · **Esforço:** 0.5 h · leitura de código · achado pelo revisor
- **Evidência:** O ramo de pausa (main.js:1766) chama `sceneManager.update(dt, null, combatCtx)`. Dentro dele, sem checar player, sceneManager.js:851 `eventCooldown -= dt; if (eventCooldown <= 0) spawnDynamicEvent(ctx);` e 856 `activeEvent.timeLeft = Math.max(0, activeEvent.timeLeft - dt);`. Em 887-892 o evento expira (`activeEvent = null`). DYNAMIC_EVENT_DURATION é 75 s (linha 12) e o intervalo é 36 s (linha 11). A checagem `alive === 0` (878-880) também pode concluir o evento durante a pausa, quando uma zona (PS1) mata o último monstro.
- **Impacto:** Quem fica no inventário, ferreiro, stash ou mapa (inclusive olhando o mapa para achar o evento) vê o cronômetro de 75 s correr e o evento falhar sem poder agir. Eventos novos surgem com banner e som 'event' enquanto o jogador está num menu.
- **O que fazer:** Em sceneManager.update, só avançar eventCooldown e timeLeft quando houver player (`if (player)` em volta das linhas 850-892). Title, select e pausa já passam null, e o hitstop passa null com dt*0.25. Se quiser eventos no fundo da tela título, passar um flag `paused` em vez de depender do null.

#### PSM2 · Jogo não pausa ao perder o foco: monstros seguem atacando um herói parado
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/game/input.js:351` · **Esforço:** 0.5 h · leitura de código · achado pelo revisor
- **Evidência:** input.js:351 `window.addEventListener('blur', clearHeld, { signal });` e 354-356 (visibilitychange) só limpam as teclas. Não há handler de blur, focus ou visibilitychange em main.js (grep sem resultados para hasFocus/visibilityState/'focus' em src). Com a janela visível mas sem foco (Alt+Tab para outra janela, segundo monitor), o rAF continua e tick() (main.js:1700) roda o ramo 'playing'. As teclas foram zeradas, então o herói fica parado apanhando. Só a aba oculta congela, porque aí o rAF para.
- **Impacto:** No desktop, um Alt+Tab rápido para outra janela no meio de uma luta ou de uma dungeon deixa o herói indefeso. Ele pode morrer e voltar à fogueira sem o jogador ver.
- **O que fazer:** Em main.js, `window.addEventListener('blur', () => { if (mode === 'playing' && !transitionState) toggleMenu(true); })`. toggleMenu (main.js:468) já tem os guards de modo e ao abrir guarda modeBeforeMenu. Remover o listener no beforeunload, como os demais.

#### PS5 · Spread do combatCtx (33 props + 2 getters) por monstro por frame
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/game/monsters.js:2175` · **Esforço:** 0.25 h · medido · ajustado pelo revisor
- **Evidência:** monsters.js:2175 `updateMonsterStatuses(m, dt, player ? { ...ctx, player } : ctx);`. Se repete em 2199 (`spreadCtx`). O combatCtx.player já é atualizado em main.js:814 e 904 (`combatCtx.player = player;`). Microbench no Chrome: 2,37 µs por spread, ~69 µs por frame com 29 monstros. A/B no Node: monsterManager.update cai de 333–435 µs para 164–175 µs passando só `ctx`.
- **Impacto:** Metade do custo do update de monstros vai em alocar e copiar um objeto de 33 chaves por monstro, e isso cresce linearmente nas lutas com muitos inimigos.
- **O que fazer:** Trocar só a linha 2175 por `updateMonsterStatuses(m, dt, ctx);`. A 2199 não precisa de mudança.
- **Revisor:** Conferi monsters.js:2175: `{ ...ctx, player }` roda por monstro por frame. combatCtx.player é reatribuído em toda troca de player (main.js:811 e 901), e updateMonsterStatuses (2676) não muta o ctx. Passar `ctx` direto é equivalente e seguro. Correções: a linha 2199 (spreadCtx) só roda na morte de um monstro com status cursed, não por frame, então é irrelevante. E ~69 µs por frame com 29 monstros (~0,4% do frame) é low, não medium. A troca de uma linha continua valendo.

#### PS6 · Música e ambiente continuam tocando, picotados, com a aba oculta
- **Severidade:** baixo · **Tipo:** audio · **Onde:** `src/game/music.js:350` · **Esforço:** 0.5 h · leitura de código · ajustado pelo revisor
- **Evidência:** music.js:350 `timerId = setInterval(pump, TICK_MS);` com TICK_MS 85 e LOOKAHEAD_SEC 0.22 (linhas 4-5). Com a aba oculta o rAF para e o jogo congela, mas o setInterval segue, limitado a ≥1 s pelo navegador. O lookahead de 0,22 s deixa ~0,8 s de silêncio a cada tick. O único listener de visibilitychange (input.js:354-356) só faz `clearHeld()`. O windLoop do ambiente também não para.
- **Impacto:** Num Alt+Tab no desktop, o jogo congela mas a música vira fragmentos picotados e o vento continua tocando.
- **O que fazer:** Em main.js, adicionar `document.addEventListener('visibilitychange', ...)`: ao ocultar, `audio.setMusicActive(false); audio.setAmbienceActive(false)` (ou suspender o AudioContext); ao voltar, chamar `syncAudioState()`.
- **Revisor:** O código confere: music.js:350 usa setInterval(pump, 85), e o único listener de visibilitychange (input.js:354-356) só chama clearHeld. A parte do áudio "picotado" (não medida) provavelmente está errada no Chrome: abas que tocam áudio não sofrem o throttling de timers em segundo plano, e o windLoop mantém a aba audível. O pump também se corrige sozinho (music.js:317-318). Na prática a música e o vento continuam normalmente com o jogo congelado. É escolha de polimento, não defeito de performance. A recomendação de suspender e retomar com syncAudioState() é segura.

#### PS7 · Monstros longe da tela recebem simulação completa todo frame
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/game/monsters.js:2507` · **Esforço:** 1.5 h · medido · confirmado
- **Evidência:** O loop de update processa todos os monstros do overworld, 29 câmeras de acampamento mais 1 dummy, a qualquer distância. Para cada um ele recalcula statuses, roda clampPosSafe e cria pose nova: monsters.js:2507 `m.pose = { ...computeEnemyWalkPose(m.kind, m.walkClock, 1), face: 1, yaw: mYaw }`, que gera 2 objetos por monstro por frame. Medido: update entre 0,06 e 0,17 ms por frame no Chrome com o player parado em Bastion Haven, ou seja, quase tudo é de monstros fora da tela.
- **Impacto:** Custo fixo que cresce com cada acampamento novo e alocação constante (pose e clamp) para entidades que ninguém está vendo.
- **O que fazer:** Sleep só para monstros não aggroados e fora de max(1,5 tela, aggroRadius+margem). Manter os timers e a checagem barata de aggro, pular pose, clamp e IA de movimento, e recalcular m.pose ao acordar.
- **Revisor:** O loop por monstro (monsters.js:2119) não tem corte por distância. A linha 2507 (pose de walk) e a 2509 (pose de idle) alocam objetos novos por frame. O "29 câmeras de acampamento" é erro de digitação: são 29 monstros de acampamento. A frase "quase tudo fora da tela" é inferência, não medição. Severidade low correta. Na recomendação, cuidado: o monstro em sleep ainda precisa checar aggro, porque eventos usam aggroRadius 420 (monsters.js:1247), e a pose tem de ser recalculada no frame em que ele acorda.

#### PS8 · clampPos faz 3 passadas sobre os 134 colliders em toda chamada
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/world/overworld.js:1955` · **Esforço:** 2.5 h · medido · confirmado
- **Evidência:** overworld.js:1955 `for (let pass = 0; pass < 3; pass++)` percorre todos os `content.colliders` (134 no overworld) mais as células de tile. Medido: 1,9 µs por chamada, ~42 µs por frame só para os 29 monstros, 15,6% do update de monstros no perfil Node. Ainda há chamadas por pickup por frame (mesmo em repouso) e até 7 por monstro bloqueado em stepChaseWithSlide (monsters.js:2884 `const candidates = [` com 6 objetos).
- **Impacto:** Custo linear em colliders × entidades, que dispara quando vários monstros deslizam em paredes ao mesmo tempo.
- **O que fazer:** Pré-indexar os colliders por tile (um array de listas montado uma vez em createOverworld) e testar só os do bounding box; sair do loop de passadas quando uma passada não empurrar nada. No update de pickups, pular o clamp quando |v| < 0,5.
- **Revisor:** Conferi overworld.js:1955: 3 passadas fixas sobre tiles e todos os content.colliders. clampPosSafe (skills.js:499) cai nesse clampPos. stepChaseWithSlide (monsters.js:2884) testa até 6 candidatos além do direto, ou seja, até 7 clamps. Os pickups fazem clamp todo frame mesmo parados (monsters.js:1856). Sair cedo quando uma passada não empurra nada e pular o clamp de pickup em repouso são mudanças pequenas e seguras. O índice espacial dá mais trabalho e fica como opcional.

#### PS9 · Snapshots do HUD montam dezenas de objetos por frame
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/world/sceneManager.js:897` · **Esforço:** 2 h · medido · confirmado
- **Evidência:** getMinimapData (sceneManager.js:897-1040) recria todo frame ~60–70 objetos: cópia de cada monstro, map de campfires, dungeons, NPCs e baús, `{...activeEvent}`, e 2× `Array.from(clearedDungeons)` (linha 1037). getHudSnapshot (heroes.js:1554) faz `backpack: player.backpack.slice()` duas vezes (1595 e 1623), além de upgrades.map e materials. main.js:1601 espalha tudo isso em outro objeto (`...player.getHudSnapshot()`). getNearbyInteractable roda 2× por frame (main.js:1569 e 1662). Medido no Node: 5,8 µs, 2,9–9,6 µs e 2,9 µs ×2. No Chrome: MinorGC ~15/s, 0,06–0,08 ms por frame.
- **Impacto:** Pressão de GC baixa mas constante, que cresce com o número de monstros e o tamanho da mochila. Pode gerar micro-pausas em sessões longas.
- **O que fazer:** Calcular `nearby` uma vez por tick e reutilizar no render e no HUD. Guardar em cache as listas estáticas do minimapa (campfires, dungeons, npcs) por cena e reconstruir só os monstros. Mandar ao HUD um snapshot leve, sem inventory, equipment e backpack, a menos que o inventário esteja aberto.
- **Revisor:** Conferi getMinimapData (sceneManager.js:897-1040): ele recria campfires, dungeons, npcs, buttons, chests, `{...activeEvent}` e 2× Array.from(clearedDungeons) por frame. getHudSnapshot faz backpack.slice() 2× e upgrades.map. getNearbyInteractable roda 2× por frame (main.js:1566 e 1659), e buildQuestGuideState também (1588 e 1661), algo que o analista não citou. Severidade low correta. Na parte de tirar inventory do snapshot, cuidado: hud.js:4700-4704 usa snapshot.inventory para atualizar lastInvState e invChanged (blacksmith).

#### PS10 · Inventário e stash abertos serializam tudo em JSON todo frame
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/ui/hud.js:3504` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** hud.js:3504 `function computeCollectionSig(state) { return JSON.stringify(state) }`, usada por renderInventoryContents e renderStashContents a cada updateState enquanto o overlay está aberto. main.js:1632 também roda `stashModal: mode === 'stash' ? buildStashModalState() : null` todo frame. Medido com mochila cheia: 62 µs por frame e uma string de 8,7 KB por frame (~520 KB/s de lixo).
- **Impacto:** Custo e lixo desnecessários enquanto os menus estão abertos. É pouco, porque o jogo está pausado nesse momento.
- **O que fazer:** Prioridade mínima. Se for mexer, em vez do contador manual, limitar a checagem por assinatura a ~5 Hz enquanto o overlay está aberto (as ações do usuário já forçam o render na hora), ou montar stashModal só quando o stash muda.
- **Revisor:** Conferi hud.js:3504: JSON.stringify roda em renderInventoryContents e renderStashContents com force=false, a cada updateState enquanto o overlay está aberto (4704 e 4708). buildStashModalState também roda por frame no modo stash (main.js:1625). O custo é real, mas acontece com o jogo pausado. O contador invVersion é arriscado: ele precisa cobrir todas as mutações (equipar, vender, fundir, encantar, stash, poções), e se esquecer uma a UI fica desatualizada. As ações do usuário já chamam render com force=true (hud.js:3566, 3786).

#### PS11 · Saves escritos em excesso: a cada kill, gold ou recorde de combo, e duplicados a cada 3 s
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/main.js:1845` · **Esforço:** 1.5 h · medido · confirmado
- **Evidência:** main.js:1843-1846 roda `persistRunStats({ force: Math.floor(runTimeSec) > records.bestTimeSec }); saveCurrentCampaign();`. A campanha em andamento é sempre o melhor tempo, então o force é sempre verdadeiro, e persistRunStats já chama saveCurrentCampaign (main.js:240-241). Fora isso, main.js:211-217 grava em qualquer killsDelta, goldDelta ou `maxRunCombo > records.maxCombo`, ou seja, a cada hit que bate recorde. Medido: 65 setItem/min parado no navegador (2 saves de campanha a cada 3 s) e 78–95/min em combate no bot Node. Payload de até 10,5 KB; setItem de 10 KB leva 17,7 µs.
- **Impacto:** O custo de CPU é pequeno, mas tem amplificação de escrita: getItem, parse, stringify e 2 setItem por evento, mais o save de campanha em dobro. Com a mochila cheia, uma sequência de kills gera vários saves de ~0,15 ms por segundo.
- **O que fazer:** Remover o `saveCurrentCampaign()` duplicado (main.js:1846). Em persistRunStats, só marcar `dirty`. Gravar records e campanha no máximo a cada 3 s, ou nos marcos (level-up, loot, dungeon, troca de cena, beforeunload e visibilitychange oculto). O recorde de combo pode ir junto do flush.
- **Revisor:** Conferi: main.js:1840-1843 (não 1845-1846) chama persistRunStats({force: floor(runTimeSec) > bestTimeSec}) e depois saveCurrentCampaign(). persistRunStats já chama saveCurrentCampaign quando hasEnteredArena (238). runTimeSec vem do save (908) e o recorde é max (storage.js:260), então em campanha contínua o force é quase sempre true, o que dá 2 saves de campanha a cada 3 s. Fora disso, persistRunStats() roda todo frame e grava a cada killsDelta, goldDelta ou recorde de combo, e saveRunProgress faz loadRecords (getItem+parse) a cada gravação. Remover a linha 1843 é seguro. O flush por dirty é sensato, desde que se mantenha o beforeunload, que já força o save (1864), e se acrescente visibilitychange oculto para não perder progresso.

#### PS12 · Seletor de torment e metadados dos slots reescritos todo frame
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/ui/hud.js:3427` · **Esforço:** 1 h · medido · ajustado pelo revisor
- **Evidência:** updateState chama syncTormentAndBossRushUi todo frame (hud.js:4729). A função roda `container.querySelectorAll('[data-torment-tier]')` (3427) e, para 8 botões, reescreve `btn.disabled`, aria-pressed e `btn.title` (3434). Além disso, hud.js:4638-4639 `slotDom.el.dataset.actionKey = slot.key; slotDom.el.title = ...` roda para os 5 slots por frame. Medido: 34 das 66 mutações por frame vêm daqui (aria-pressed 8, title 8, disabled 8, data-action-key 5, title 5), a 4,7 µs e 2,5 µs por frame.
- **Impacto:** Metade do ruído de mutações do HUD vem de dados que só mudam ao trocar de torment ou de herói. Isso atrapalha o profiling e invalida estilo à toa.
- **O que fazer:** Torment: memoizar como proposto. Slots: manter no loop, mas só escrever se mudou: `if (el.dataset.actionKey !== slot.key) el.dataset.actionKey = slot.key; const t = slot.desc || slot.name; if (el.title !== t) el.title = t;`.
- **Revisor:** Conferi: syncTormentAndBossRushUi (hud.js:3409) roda por frame via 4729, com querySelectorAll e 4 escritas por botão (2 seletores × 4 tiers = 8). As linhas 4638-4639 escrevem dataset.actionKey e title dos 5 slots por frame. Memoizar o torment pela chave proposta é seguro. Já tirar dataset e title dos slots do loop é arriscado: resolvedSlots vem de resolveActionSlots(snapshot.skills, isDefending) (4624), e key e desc podem mudar sem troca de herói (defesa, remapeamento de teclas: hud.js:4095-4097 usa s.key e s.desc do snapshot). applyHeroTheme só cobre a troca de herói.

#### PS13 · Reflow forçado no pop do combo
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/ui/hud.js:4493` · **Esforço:** 0.5 h · medido · confirmado
- **Evidência:** hud.js:4493 `void dom.comboBadge.offsetWidth;` roda no meio do updateState, depois de dezenas de escritas no DOM, então força um layout síncrono a cada incremento de combo. Medido: 11 leituras forçadas em 11 s de luta contra o dummy, cada uma com o custo de um Layout (~0,17 ms) dentro do rAF.
- **Impacto:** Pequenos picos de frame em sequências de hits, justamente na hora de mais ação.
- **O que fazer:** Reiniciar a animação com Web Animations (`dom.comboBadge.animate([...], {duration:180})`) em vez de remove + offsetWidth + add. O mesmo vale para qualquer outro 'pop' que use reflow.
- **Revisor:** Conferi hud.js:4493: `void dom.comboBadge.offsetWidth` roda no meio do updateState, depois de escritas que invalidam o layout (PS2), então força um layout síncrono a cada incremento de combo. Severidade low correta. Trocar por Element.animate() elimina o reflow e o setTimeout de 180 ms. É seguro.

#### PSM3 · Pickups nunca expiram: drops fora do raio do ímã se acumulam e custam update+clamp por frame
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/game/monsters.js:1856` · **Esforço:** 1 h · leitura de código · achado pelo revisor
- **Evidência:** Os pickups só saem do array quando coletados (monsters.js:1938) ou na troca de cena/reset (1286, 1721). Não há despawn por idade nem limite. O ímã só atua em dist <= 72 (≈1864). Mesmo parado, cada pickup roda por frame `pk.fx?.update?.(dt)` e `clampPosSafe(pk.wx, pk.wz, 6, ctx)` (1856; ~1,9 µs por chamada segundo a medição do PS8), além do draw quando está no frustum.
- **Impacto:** Num overworld longo, com heróis à distância (ranger, mage) matando longe e drops ignorados, o custo e a memória crescem sem limite até a próxima troca de cena. Nessa troca os drops somem sem aviso.
- **O que fazer:** No loop de pickups, pular o clamp quando a velocidade está abaixo de 0,5 (o mesmo teste da linha 1846). Remover moedas e XP com pk.age > ~90 s (fade no último segundo) e nunca expirar gear e material, ou atrair automaticamente todo pickup com idade acima de N s.

<details><summary>Refutados (1)</summary>

- ~~PS14 Separação dependente de FPS e relógio do boss rush em tempo de jogo~~ — Separação: monsters.js:2531 aplica push=(minDist-d)*0.5 nos dois monstros em sentidos opostos. No eixo x isso resolve 100% da sobreposição por frame, no z metade. É projeção de posição: converge em 1-3 frames em qualquer FPS, então não há "2,4× mais rápido" perceptível. Em main.js, separateCircle (1338) usa shares que somam 1 (0,6/0,4 ou 1/0) e resolve a sobreposição inteira por frame, então a afirmação de que "faz o mesmo" com fração fixa está errada. Boss rush: com dt limitado (main.js:1703), abaixo de 20 fps o jogo inteiro desacelera junto (bosses incluídos), e medir em tempo de jogo é o critério consistente. A recomendação de usar performance.now() contaria tempo de menu, pausa e aba oculta (o rAF para), o que é pior.

</details>

---

<a id="perf-live"></a>
## Performance — medição ao vivo

O jogo roda a 60 fps estáveis em menus, overworld e masmorra calma, e não vaza memória nem listeners numa sessão de 6 min. Medido em Chrome headless num Apple M3 Pro. O gargalo é o renderer de pixels 100% em JS, que custa 4,8–6 ms por frame antes de aparecer qualquer monstro. A partir daí cada inimigo na tela soma cerca de 0,38 ms, porque monstros (caveira, fantasma, slime), braseiros e auras de elite são redesenhados por VFX procedural do pixelfx a cada frame. Com 20 inimigos o p95 já bate 33 ms; uma sala de chefe real (Obsidian Warden + adds) fica em 41,8 fps com p99 de 50 ms, e isso numa CPU rápida. O problema mais grave não é de performance: o contágio do Necromante cria um status de veneno com fx:null, e quando esse veneno expira um TypeError derruba o loop rAF. O jogo congela para sempre e a música continua tocando (reproduzido de forma natural e também de forma determinística). Isso é agravado pelo tick sem nenhuma proteção contra erro. A maior oportunidade é pré-renderizar em cache de frames os efeitos `loop: true` (monstros, braseiros, auras) e adotar três otimizações baratas (composite com Uint32, buffer de rotação menor, modulepreload/bundle no build), que juntas devolvem a maior parte do orçamento de frame.

**Pontos fortes (não quebrar):**
- Resolução interna fixa (canvas 720×450, upscale via CSS): em 1440×900 e em 1920×1080 o custo de render medido foi o mesmo (10,9 vs 12,7 ms com 15 inimigos, variação de spawn), então monitores maiores não pesam no JS.
- Simulação e persistência são baratas: monsterManager.update leva 0,17–0,68 ms/frame com 29–81 monstros, persistRunStats 0,002–0,005 ms/frame, e o save de campanha tem 1,8 KB (genesis_rpg_run_save_v1 = 1780 B). Não vale mexer.
- Sem vazamentos numa sessão de 6 min (knight → mage → cleric, menus I/M abertos a cada 45 s): listeners constantes em 94, heap em dente-de-serra entre 114 e 180 MB sem tendência, DOM estabiliza em ~1130 nós, e pickups, worldFx e floatingTexts não acumulam. O HUD usa delegação de eventos (`listen(dom.selectCards, 'click', ...)`), então os re-renders via innerHTML não vazam handlers.
- Transições de cena (diamond-wipe na entrada da Cripta do Pátio) sem long tasks: frame máximo de 16,8 ms e 60 fps durante a troca de cena.
- Menus leves: título e seleção a 60 fps; o setInterval de preview da seleção roda a 7,3 chamadas/s com média de 0,88 ms (máx 1,5 ms) e se desliga sozinho quando o overlay fecha.
- Música agendada com lookahead de Web Audio (TICK_MS 85, LOOKAHEAD_SEC 0,22), independente do rAF: quedas de fps não atrasam o áudio.

<details><summary>Números medidos/calculados</summary>

Ambiente: Chrome Headless 156, Apple M3 Pro (ANGLE Metal, ou seja, GPU real), viewport 1440×900, frame interno 720×450. O render é JS puro na CPU, então os números valem para essa CPU rápida; desktops modestos devem ficar proporcionalmente mais lentos. As medições foram feitas numa cópia instrumentada (`/private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/perf/copy`), com timers performance.now por fase, sampler de rAF, contador de setItem e PerformanceObserver de longtask.

### Boot (projeto real, servidor local, cache frio)
| Métrica | Valor |
|---|---|
| Requisições | 207 (20 JS src 1248 KB, 130 JS vendor 1288 KB, 55 PNG 288 KB, 1 JSON 72 KB, 1 CSS 77 KB) |
| Bytes transferidos | 2973 KB (sem compressão) |
| Profundidade do grafo de imports | 11 níveis, 150 módulos |
| FCP / DCL | 88 ms / 147 ms |
| assets-done → bg-baked (bgBuffer 3840×2560 = 37,5 MB) | 37–41 ms |
| Primeiro frame do jogo | 220–248 ms (3 cargas) |
| Long task no boot | 134–159 ms |
| **Com 50 ms de latência simulada por requisição** | módulos prontos em 1500 ms, assets em 2115 ms, **primeiro frame em 2301 ms** |

### Cenários (média de fps, frame p50/p95/p99 em ms, fases em ms/frame)
| Cenário | Vivos | FPS | p50 | p95 | p99 | render | update | hud | Long tasks | Heap MB | DOM |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Título (10 s) | – | 60 | 16,7 | 16,7 | 16,8 | 4,79 | 0,16 | 0,26 | 0 | 84–117 (dente-de-serra) | 893 |
| Seleção de herói (10 s) | – | 59,3 | 16,7 | 16,8 | 16,8 | 4,77 | 0,14 | 0,26 | 1 (51 ms, ao abrir) | 124 | 941 |
| Overworld parado | 29 (campos) | 60 | 16,7 | 16,8 | 16,8 | 5,26 | 0,26 | 0,26 | 0 | 111 | 941 |
| Overworld andando (15 s) | 29 | 59,9 | 16,7 | 16,8 | 16,8 | 5,47 | 0,28 | 0,31 | 0 | 128 | 941 |
| Knight + 40 spawnados + skills | 81 | **32,8** | 33,3 | 33,4 | 50 | **28,3** | 0,83 | 0,39 | 0 | 173 | 941 |
| Mage + 30 spawnados + skills | 39 | 41,3 | 16,7 | 33,4 | 33,5 | 22,2 | 0,67 | 0,36 | 1 (59 ms) | 190 | 1003 |
| Necro + 30 spawnados + skills | 39 | 42,9 | 16,7 | 33,4 | 33,4 | 21,2 | 0,58 | 0,38 | 0 | 219 | 980 |
| Masmorra parada (Cripta) | 5 | 60 | 16,7 | 16,7 | 16,8 | 6,03 | 0,14 | 0,25 | 0 | 179 | 978 |
| **Sala do chefe (Warden + 10 adds, Necro)** | pico 16 | **41,8** | 16,7 | 33,4 | **50** | **22,1** | 0,42 | 0,33 | 0 | 181 | 984 |
| Entrada na masmorra (transição) | – | 60 | 16,7 | 16,7 | 16,8 | 7,6 | 0,15 | – | 0 | 181 | – |

### Escala do render com o número de inimigos (Knight parado perto do castelo, sem skills, 5 s cada)
| Spawnados | Vivos | render ms | FPS | p95 |
|---|---|---|---|---|
| 0 | 1 | 8,32 | 60 | 16,7 |
| 10 | 12 | 10,87 | 60 | 16,8 |
| 20 | 24 | 14,75 | 56,9 | 33,3 |
| 40 | 47 | 23,52 | 39,5 | 33,4 |
Cerca de **0,38 ms por monstro na tela**.

### Perfil de CPU (Knight, 81 vivos, 8,1 s, `data/knight-combat.cpuprofile`)
| Item | % |
|---|---|
| tick → render | 89% do tempo amostrado |
| drawFxEntry (dentro do render) | 73,4% |
| blitPosed (rig) | 10,6% |
| composite (fx.js:100) | 7,3% |
| applyAmbientTint | 2,6% |
| fx.draw por módulo: flying-skull | 38,2% |
| ghost / brazier / slime | 9,1% / 8,8% / 7,6% |
| small-explosion / divine-shield / dark-explosion / campfire | 6,8% / 6,0% / 5,2% / 4,0% |
| Style + Layout + Paint (main thread) | ~0,25 ms/frame (Layout em 291 de 557 frames) |
| GC menor | 279 scavenges em 8,2 s (34/s, 79 ms) |

### Custo por instância (update + draw de 1 efeito, microbenchmark no browser)
| Efeito | ms |
|---|---|
| holy/divine-shield (aura `arcane_shield` de elite) | 0,68 |
| fire/campfire | 0,49 |
| critters/flying-skull | 0,45–0,60 |
| fire/brazier | 0,44 |
| critters/ghost | 0,32–0,38 |
| critters/slime | 0,19–0,23 |
| status/burning (por monstro queimando) | 0,16 |
| cultist/summoner (fx do corpo) | 0,15 |
| renderOrganicHero (herói jogável) | 0,19–0,26 |
| composite 720×450: vendor vs saída Uint32 | **1,80 vs 0,90** (browser); 4,46 vs 1,14 (node); diferença ≤ 1 por canal |
| Caminho rotate2d: clear + scan 512×512 por chamada | 0,252 (node), 2 chamadas por entrada |

### localStorage
| Cenário | Escritas/s | Detalhe |
|---|---|---|
| Overworld parado | 0,89 | records 3, run_save 6 em 10 s (run_save gravado 2× a cada 3 s) |
| Combate | 0,7–1,9 | uma escrita por kill/ouro + ciclo de 3 s |
| Sessão de 6 min | 0,87 (315 escritas) | |

### Sessão longa (6 min, amostra a cada 30 s)
| t (s) | herói | heap MB | DOM | listeners | fps | p95 |
|---|---|---|---|---|---|---|
| 0 | knight | 113,7 | 941 | 94 | – | – |
| 60 | knight | 179,6 | 1080 | 94 | 53,4 | 33,3 |
| 150 | mage | 155,3 | 1141 | 94 | 57,2 | 16,8 |
| 240 | mage | 159,1 | 1142 | 94 | 58,5 | 16,8 |
| 360 | cleric | 179,8 | 1127 | 94 | 60 | 16,7 |
Erros: 0 (o Necromante ficou de fora de propósito, por causa do PL1).

### Crash (PL1)
| Teste | Resultado |
|---|---|
| Natural (Necro na Cripta, "CONTAGION!" na tela) | `Uncaught TypeError: Cannot read properties of null (reading 'stop')`, loop parado |
| Determinístico (`statusesMap.poisoned = {timer:0.05, fx:null}`) | frames 733 → 735 → 735 (congelado após 2 frames) |

Screenshots: `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/perf/shots/` (01-title, 02-select, 03-overworld-start, 04-knight-combat, 06-dungeon-boss, 07-crash-frozen, combat-mage-30, combat-necro-30).

</details>

| ID | Sev. | Título | Onde | Esforço |
|---|---|---|---|---|
| PL1 | crítico | Contágio do Necromante cria veneno com fx:null e congela o jogo para sempre | `src/game/monsters.js:2228` | 0.25 h |
| PL2 | alto | tick() sem proteção contra erro: qualquer exceção mata o loop rAF | `src/main.js:1700` | 0.5 h |
| PL3 | alto | Monstros desenhados como VFX procedural a cada frame (~0,38 ms por monstro) | `src/engine/renderer.js:3967` | 8 h |
| PL4 | médio | Braseiros e fogueiras procedurais custam ~0,45 ms cada, todo frame | `src/engine/arena.js:632` | 2 h |
| PL5 | médio | composite() grava 4 bytes por pixel em Uint8ClampedArray: 1,8 ms fixos por frame | `vendor/pixelfx/src/core/fx.js:100` | 1 h |
| PL6 | médio | Efeitos rotacionados (rotate2d) limpam e varrem um buffer 512×512 duas vezes por frame | `src/engine/renderer.js:3958` | 2 h |
| PLM1 | médio | Cada golpe não-DoT cria FX de impacto sem limite (worldFx e fxList do monstro) | `src/game/skills.js:1436` | 1.5 h |
| PL7 | baixo | Boot com 207 requisições, cascata de imports de 11 níveis e servidor sem gzip/ETag | `scripts/serve.mjs:61` | 3 h |
| PL8 | baixo | Persistência redundante: run_save gravado 2× a cada 3 s e records gravado mesmo parado | `src/main.js:1840` | 0.25 h |
| PL9 | baixo | HUD reescreve textContent/atributos todo frame mesmo sem mudança | `src/ui/hud.js:4201` | 0.5 h |
| PL10 | baixo | Alocação por draw no pixelfx e no herói orgânico gera GC constante | `src/engine/organicSprites.js:425` | 1.5 h |
| PL12 | baixo | Boot faz uma long task de ~140 ms e assa um bgBuffer de 37,5 MB | `src/world/overworld.js:1934` | 2 h |
| PL13 | baixo | Não há overlay de performance embutido para pegar regressões | `src/main.js:1853` | 1 h |

#### PL1 · Contágio do Necromante cria veneno com fx:null e congela o jogo para sempre
- **Severidade:** crítico · **Tipo:** bug · **Onde:** `src/game/monsters.js:2228` · **Esforço:** 0.25 h · medido · confirmado
- **Evidência:** monsters.js:2228 `other.statusesMap.poisoned = other.statusesMap.poisoned || { timer: 3.5, tickTimer: 0.5, stacks: spreadPoison, fx: null };` e, quando o timer expira, monsters.js:2778 `ps.fx.stop?.();` (não há `?.` em fx). Medido: jogando de Necro na Cripta do Pátio, `window.__ERR` capturou `Uncaught TypeError: Cannot read properties of null (reading 'stop')` e o contador de frames parou. Reprodução determinística: com `m.statusesMap.poisoned = {timer:0.05, tickTimer:5, stacks:1, fx:null}` os frames foram 733 → 735 → 735. Screenshot: /private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/perf/shots/07-crash-frozen.png
- **Impacto:** Acontece quando um inimigo amaldiçoado e envenenado morre perto de outro inimigo ainda sem veneno, ou seja, no loop principal do Necromante. 3,5 s depois a tela congela de vez: o canvas e o HUD param, a música continua e só um reload resolve. Perde o progresso desde o último save de 3 s.
- **O que fazer:** Em monsters.js troque `b.fx.stop?.()`, `f.fx.stop?.()`, `s.fx.stop?.()`, `bl.fx.stop?.()` e `ps.fx.stop?.()` (linhas 2701, 2714, 2724, 2751, 2778) por `x.fx?.stop?.()`, que é o mesmo padrão já usado em blighted, cursed e searing (2805, 2815, 2825).
- **Revisor:** Conferido. monsters.js:2228 cria `poisoned` com `fx: null` no Contágio (só quando o inimigo que morre tem `cursed` e `poisoned`, e o vizinho ainda não tem veneno). Em monsters.js:2778 `ps.fx.stop?.()` lança TypeError antes do `delete map.poisoned`. O caminho é do loop normal do Necro: a Praga (skills.js:5256, PLAGUE_PAL) aplica `poisoned`, e as skills de maldição aplicam `cursed` (skills.js:1906, 5117, 5194…). Os outros status (burning/frozen/stunned/bleeding) sempre nascem com SILENT_STATUS_FX (skills.js:783-825), então hoje só o veneno quebra. Mesmo assim, a correção nas cinco linhas é barata e fecha o risco nas outras. Como `delete` nunca roda, o erro se repetiria a cada frame mesmo com try/catch (ver PL2).

#### PL2 · tick() sem proteção contra erro: qualquer exceção mata o loop rAF
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/main.js:1700` · **Esforço:** 0.5 h · medido · ajustado pelo revisor
- **Evidência:** main.js:1700 `function tick(now) {` executa input, update, render e HUD sem try/catch, e o reagendamento fica só no fim (main.js:1855 `rafId = requestAnimationFrame(tick);`). Medido no PL1: depois de uma única exceção o loop nunca voltou (frames 735 → 735), enquanto o setInterval da música (music.js:350) continuou rodando.
- **Impacto:** Qualquer bug raro em skill, IA ou FX vira um congelamento total, indistinguível de um travamento do navegador. O jogador perde o run desde o último save.
- **O que fazer:** Separar as fases: `try { simulação } catch (e) { reportOnce(e) }`, depois `try { renderCurrentFrame(); updateHud(); } catch (e) { reportOnce(e) } finally { rafId = requestAnimationFrame(tick); }`. reportOnce faz log e mostra o banner só na primeira vez de cada mensagem, e chama persistRunStats({force:true}) uma única vez. Se quiser isolar o estrago, envolver também a iteração de cada monstro em monsterManager.update.
- **Revisor:** O fato confere: tick (main.js:1700) não tem try/catch e o rAF só é reagendado na linha 1855. A recomendação, porém, tem dois problemas. (1) Com o try envolvendo o corpo todo, uma exceção em monsterManager.update pula também renderCurrentFrame e updateHud. No caso do PL1 o erro se repete todo frame (o status nunca é apagado), então a tela continuaria congelada, agora com console.error 60 vezes por segundo. (2) `persistRunStats({force:true})` dentro do catch grava no localStorage 60 vezes por segundo enquanto o erro persistir, e pode salvar um estado já inconsistente.

#### PL3 · Monstros desenhados como VFX procedural a cada frame (~0,38 ms por monstro)
- **Severidade:** alto · **Tipo:** performance · **Onde:** `src/engine/renderer.js:3967` · **Esforço:** 8 h · medido · ajustado pelo revisor
- **Evidência:** makeSkull (monsters.js:326) usa `createFx(flyingSkullMod, ...)` como corpo; ghost e slime seguem o mesmo padrão. drawFxEntry chama `fx.draw(frame, layer)` para back e front em todo frame. A flying-skull (vendor/pixelfx/src/fx/critters/flying-skull.js:168) faz `p.glow(..., 74 * br ...)`, um glow de raio 74 com sqrt por pixel, mais 11 glows de raio 20 no chão (linha 221). Medido: render de 8,3 → 14,7 → 23,5 ms com 0 → 20 → 40 inimigos; sala do chefe com pico de 16 vivos a 41,8 fps, render 22,1 ms, p99 50 ms. No perfil, drawFxEntry é 73% do render e a flying-skull sozinha é 38% de todo o fx.draw. Por instância: skull 0,45–0,60 ms, ghost 0,32–0,38, slime 0,19–0,23, aura arcane_shield de elite 0,68.
- **Impacto:** Com mais de ~15 inimigos na tela o jogo oscila entre 60 e 30 fps (p95 de 33 ms), mesmo num M3 Pro. Em CPUs desktop comuns a sala de chefe deve ficar abaixo de 30 fps, e o input/aim fica pesado justamente no pico de ação.
- **O que fazer:** Passo 1 continua sendo o ganho principal: reduzir ou eliminar o glow de raio 74 e o laço de 11 glows de chão em flying-skull, ghost e slime, ou trocá-los por um único glow pequeno desenhado pelo renderer. Se fizer o cache, usar 12–15 fps, no máximo 1–2 variantes de seed com offset de tempo por instância, chave (módulo, paleta, flip), bbox real em vez de meta.size, e medir o heap depois.
- **Revisor:** O código confere. makeSkull (monsters.js:327), slime (596) e ghost (647) usam módulos de critter como corpo. Em flying-skull.js:168 há um glow de raio 74 com Math.sqrt por pixel (painter.js:255-266), cerca de 17k pixels. Na linha 221 há 11 glows de raio 20 no drawBack. Há culling por frustum (renderer.js:4834), então o custo é só dos monstros na tela, o que é compatível com os números medidos. Severidade baixada de critical para high: são quedas de fps no pico (cerca de 42 fps no M3 Pro), não um bloqueio. Ressalvas ao passo 2: (a) memória — o skull tem D=2,4 s, ou 72 frames a 30 fps, com bbox real de ~150×180 (o glow de 74 passa do meta.size [96,132]) × 8 bytes (color+light). Isso dá ~15 MB por variante, ~60 MB para 4 seeds só do skull, e vários tipos estouram o heap. (b) o skull muda `options.flip` conforme a direção (monsters.js:2512), então flip precisa entrar na chave ou o blit precisa espelhar. (c) recortar pelo bbox real, não pelo meta.size. (d) o passo 1 exige editar módulos em vendor/; `light:0` não ajuda, porque glow() não considera lightK no early-out.

#### PL4 · Braseiros e fogueiras procedurais custam ~0,45 ms cada, todo frame
- **Severidade:** médio · **Tipo:** performance · **Onde:** `src/engine/arena.js:632` · **Esforço:** 2 h · medido · ajustado pelo revisor
- **Evidência:** arena.js:632 `fx: createFx(brazierMod, { x: 0, y: 0, seed: 8 + idx * 13 })` (também nas linhas 521 e 577); overworld.js:1040 `createFx(campfireMod, ...)`. Medido: brazier 0,44 ms e campfire 0,49 ms por instância; no perfil, brazier + campfire somam 12,8% do fx.draw. A sala do chefe da Cripta mostra cerca de 6 braseiros na tela, o que dá ~2,6 ms/frame fixos (shots/06-dungeon-boss.png).
- **Impacto:** Um piso fixo de ~2–3 ms/frame nas salas de masmorra, antes de qualquer combate. Isso reduz a margem que sobra para monstros e skills.
- **O que fazer:** Aplicar a redução em dungeons.js:924 (braseiros do sanctum) e dungeons.js:517 (tochas), não em arena.js. Opção mais simples: cortar o glow grande do brazier/torch ou redesenhar a cada 2 frames, reaproveitando o buffer. Remover createArena/createBiomeProps, que são código morto.
- **Revisor:** A citação está errada: arena.js:521/577/632 fica dentro de createBiomeProps/createArena, e createArena (arena.js:677) não tem nenhum chamador no projeto. É código morto. Os braseiros reais da masmorra vêm de dungeons.js:924: 4 ambientSpots ao redor do boss (dungeons.js:906-909), só na sala do boss. As tochas de parede vêm de dungeons.js:517 (torchMod), e as fogueiras do overworld de overworld.js:1040. Os '~6 braseiros' na tela são 4 braseiros mais tochas. Não é um 'piso fixo em todas as salas'; o custo pesa na sala do boss, justamente onde o PL3 já estoura o orçamento. Por isso mantive medium. Há frustum culling (renderer.js:4732).

#### PL5 · composite() grava 4 bytes por pixel em Uint8ClampedArray: 1,8 ms fixos por frame
- **Severidade:** médio · **Tipo:** performance · **Onde:** `vendor/pixelfx/src/core/fx.js:100` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** fx.js:128 `out[j] = r; out[j + 1] = g; out[j + 2] = b; out[j + 3] = a;` dentro de um laço por pixel, chamado em renderer.js:5197 `composite(frame, imageData.data, bgSlice, lightK);`. Medido no browser em 720×450: vendor 1,80 ms contra 0,90 ms numa variante que grava por `new Uint32Array(out.buffer)` e tem caminho rápido para pixel opaco sem luz (bench3.js). No node: 4,46 contra 1,14 ms. Diferença máxima de 1 por canal.
- **Impacto:** Metade do custo do composite é desperdício, cerca de 0,9 ms/frame recuperável em todas as cenas, inclusive menus.
- **O que fazer:** Criar `compositeOpaque(frame, out8, bg, lightK)` em src/engine/renderer.js (sem tocar no vendor): view Uint32 sobre imageData.data.buffer, `if (ca===255 && !l) out[i]=c`, `if (!ca && !l) out[i]=bg[i]|0xff000000`, e clamp por `|0`. Usar no lugar de composite na linha 5197; o código de referência está em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/perf/data/composite_bench.mjs`.
- **Revisor:** Conferido: composite em fx.js:100, escrita por byte na 128, chamada em renderer.js:5197 com bgSlice sempre preenchido. O caminho `bg === null` nunca é usado aqui, e o caminho rápido proposto (ca=0 sem luz → bg|0xff000000; ca=255 sem luz → c) equivale à saída do vendor. A largura do frame varia entre 640 e 1120 (camera.js), e 720×450 é plausível. O ganho de ~0,9 ms é pequeno mas vale para toda cena, inclusive com menu aberto, porque o render continua rodando.

#### PL6 · Efeitos rotacionados (rotate2d) limpam e varrem um buffer 512×512 duas vezes por frame
- **Severidade:** médio · **Tipo:** performance · **Onde:** `src/engine/renderer.js:3958` · **Esforço:** 2 h · medido · ajustado pelo revisor
- **Evidência:** renderer.js:3958 `const ROT_SIZE = 512;`. getRotFrame (3962-3964) faz `clearFrame(rotFramePool)` (2×262k posições) e depois varre 262k pixels atrás do bounding box, em toda chamada. drawFxEntry é chamado com 'back' e 'front', então são 2 vezes por entrada. Usado em slashes de herói (skills.js:3382, 3859, 4632…), cleave de esqueleto (monsters.js:3704), cone de chefe (3920) e flechas do Ranger (skills.js:5512, 3 por volley). Medido: 0,252 ms por chamada (clear + scan); o self time de drawFxEntry deu 269 ms em 8,1 s de perfil.
- **Impacto:** Cerca de 0,5 ms/frame por golpe ou flecha rotacionada ativa, independente do tamanho real do efeito. Um volley de 3 flechas custa ~1,5 ms e vários esqueletos atacando juntos somam vários ms.
- **O que fazer:** Manter o buffer de 512 e: (a) guardar o bbox sujo (minX..maxX, minY..maxY) da chamada anterior e limpar só essas linhas e colunas; (b) limitar o scan à região possível pelo meta.size/origin do módulo, com margem para os glows; (c) se a passada 'back' de uma entrada não encontrar pixel, marcar `entry._noBack = true` e pular as próximas. Isso preserva a ordem de camadas e não corta flechas.
- **Revisor:** O custo confere: ROT_SIZE 512 (renderer.js:3958), clearFrame zera color e light (2×1 MB) e o scan percorre 262k pixels por chamada. As entradas rotate2d não têm `layer`, então são duas chamadas por frame. Agravante: sword-slash (o golpe básico do Knight, skills.js:3375) não tem drawBack, então a passada 'back' paga clear+scan para não desenhar nada. A recomendação está errada em dois pontos. (1) O lado `ceil(max(w,h)*1.5)` corta a holy-arrow: meta.size [280,96] com origin [36,76] e range 220 → ~244 px à direita do pivô, que fica centrado no buffer. São ~490 px de lado, mais que os 420 da fórmula e muito acima dos '≤192' citados. (2) Desenhar back+front num só rot frame põe a camada back por cima do herói em heavy-cleave e holy-arrow, que têm drawBack.

#### PLM1 · Cada golpe não-DoT cria FX de impacto sem limite (worldFx e fxList do monstro)
- **Severidade:** médio · **Tipo:** performance · **Onde:** `src/game/skills.js:1436` · **Esforço:** 1.5 h · leitura de código · achado pelo revisor
- **Evidência:** skills.js:1436-1455: em todo hit com `!isDot`, spawnWorldFx(critHitMod | hitSparkMod) e, fora o skull, `m.fxList.push({ fx: createFx(hitFlashMod, ...) })`. spawnWorldFx (skills.js:511-521) faz `worldFx.push(entry)` sem teto; só floatingTexts tem limite (skills.js:566, máximo 10). crit-hit dura 0,9 s com glows de raio 56 e 44 (crit-hit.js:98,108; ~16k pixels com sqrt); hit-spark dura 0,5 s com glow de 22; hit-flash dura 0,5 s com glows de 14/26. Monstro em stagger força crit (skills.js:1351-1353). AoEs pulsantes, como o pulso de 0,38 s que acerta todos na caixa (skills.js:4538-4558), recriam isso para cada alvo. Não medido: a estimativa sai do código (40 alvos → ~40 sparks + 40 flashes vivos ao mesmo tempo).
- **Impacto:** Picos de render justamente nos momentos de AoE contra pacotes grandes, somados ao custo dos corpos procedurais (PL3). Com stagger ou crit em massa, dezenas de crit-hit de raio 56 se sobrepõem.
- **O que fazer:** Em applyDamageToMonster (skills.js:1436): orçamento por frame de FX de impacto (por exemplo, no máximo 6 hit-spark/crit-hit por frame; os excedentes só mostram o flash), e no máximo 1 hitFlash ativo por monstro (reiniciar o existente em vez de dar push). Opcional: hits com isAoe usam hit-spark mesmo quando são crit.

#### PL7 · Boot com 207 requisições, cascata de imports de 11 níveis e servidor sem gzip/ETag
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `scripts/serve.mjs:61` · **Esforço:** 3 h · medido · ajustado pelo revisor
- **Evidência:** index.html:1400 `<script type="module" src="./src/main.js">` carrega 150 módulos (11 níveis de import estático). Medido no projeto real: 207 requisições e 2973 KB sem compressão. Com 50 ms de latência simulada por requisição (slow_server.py), os módulos ficaram prontos em 1500 ms e o primeiro frame saiu em 2301 ms, contra 220–248 ms local. serve.mjs:61 `'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300'` sem ETag/Last-Modified nem gzip: passados 5 min, um reload baixa de novo os ~3 MB.
- **Impacto:** Em servidor remoto o jogador vê 2+ s de tela vazia a cada abertura, e o tempo cresce com a latência. O manifest de assets só começa a baixar depois de todo o grafo de módulos.
- **O que fazer:** Só vale a pena se o jogo for hospedado remotamente. Nesse caso, o mínimo é gerar modulepreload no build.mjs, que já tem collectModuleSpecifiers. ETag/gzip no serve.mjs só importa se ele for o servidor de produção.
- **Revisor:** Os fatos do servidor conferem: serve.mjs:61 tem Cache-Control max-age=300 sem ETag, Last-Modified ou gzip; index.html:1400 carrega um único módulo de entrada. Mas serve.mjs escuta em 127.0.0.1 por padrão e o projeto não tem Dockerfile nem configuração de deploy, então o cenário 'servidor remoto com 50 ms' é hipotético. Além disso, o #title-overlay já vem com `is-open` no HTML estático (index.html:352-353): o jogador vê a tela de título antes dos módulos carregarem, não uma tela vazia. Por isso a severidade cai para low.

#### PL8 · Persistência redundante: run_save gravado 2× a cada 3 s e records gravado mesmo parado
- **Severidade:** baixo · **Tipo:** code-quality · **Onde:** `src/main.js:1840` · **Esforço:** 0.25 h · medido · confirmado
- **Evidência:** main.js:1840-1843 `if (timePersistAcc >= 3.0) { ... persistRunStats({ force: Math.floor(runTimeSec) > records.bestTimeSec }); saveCurrentCampaign();`, e persistRunStats já chama saveCurrentCampaign (main.js:238). Como bestTimeSec cresce junto com o run, force é sempre true. Medido com o jogador parado no overworld: 6 escritas de genesis_rpg_run_save_v1 e 3 de genesis_rpg_records_v1 em 10 s. Em combate foram 0,7–1,9 escritas/s, porque cada kill ou ouro grava. O custo ainda é pequeno (persist 0,002–0,005 ms/frame).
- **Impacto:** Hoje não pesa (save de 1,8 KB), mas dobra as escritas sem necessidade e cada saveRunProgress refaz getItem+JSON.parse (storage.js:218). Vai pesar quando o save crescer com stash e backpack cheios.
- **O que fazer:** Fazer persistRunStats retornar se salvou a campanha e só chamar saveCurrentCampaign() na linha 1843 quando não tiver salvo. Como opção, debounce de 1 s para as gravações disparadas por kill/ouro.
- **Revisor:** Conferido em main.js:1838-1843 e 199-240: com force=true, persistRunStats chama saveCurrentCampaign (linha 238) e a linha 1843 chama de novo. Ressalva: force só é true quando o run atual passa de records.bestTimeSec, ou seja, depois que o run vira o mais longo. Como runTimeSec é restaurado do save (main.js:908), isso vira o caso comum numa campanha longa. saveRunProgress refaz loadRecords a cada chamada (storage.js:218). O custo medido é desprezível, e low está certo.

#### PL9 · HUD reescreve textContent/atributos todo frame mesmo sem mudança
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/ui/hud.js:4201` · **Esforço:** 0.5 h · medido · confirmado
- **Evidência:** hud.js:4201 `if (dom.hpText) dom.hpText.textContent = `${formatHpInt(hp)} / ${Math.round(maxHp)}`;`, mais setAttribute de aria-valuemax/valuenow em 3 barras (4202-4225) e `dom.defenseBadge.textContent =` (4355), tudo sem comparar com o valor anterior. Medido: fase hud de 0,25–0,39 ms/frame, Layout em 291 de 557 frames (0,195 ms em média) e UpdateLayoutTree 0,108 ms.
- **Impacto:** Cerca de 0,5 ms/frame entre JS e layout gastos em reescrita de DOM igual, pouco perceptível hoje. O padrão `if (el.textContent !== x)` já existe no mesmo arquivo (gold, level, wave).
- **O que fazer:** Aplicar o mesmo guard (`if (el.textContent !== s)` ou um cache local de string) em hpText, resourceText, xpText, defenseBadge e nos setAttribute de aria; atualizar aria-valuenow só quando o inteiro mudar.
- **Revisor:** Conferido em hud.js:4200-4205, 4218-4222 e 4229, e defenseBadge na 4355: textContent e setAttribute sem guard. O guard `textContent !==` já é usado no mesmo arquivo (4194, 4238, 4246). O ganho é pequeno, então low.

#### PL10 · Alocação por draw no pixelfx e no herói orgânico gera GC constante
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/engine/organicSprites.js:425` · **Esforço:** 1.5 h · medido · confirmado
- **Evidência:** organicSprites.js:425 `g.col[idx] = (typeof hexOrU32 === 'string' ? hex(hexOrU32) : hexOrU32) >>> 0;` faz parse de string hex por pixel em todo frame (hex() em color.js:12 usa replace + parseInt). flying-skull.js chama `fit(o.palette, 9)`, `[...F].reverse()` e `crown(o.seed).sort(...)` a cada draw. Medido: hex() com 3,8% de self time (282 ms via pSet) no perfil; 279 GCs menores em 8,2 s (34/s, 79 ms); no título o heap oscila entre 84 e 117 MB (~3–4 MB/s alocados).
- **Impacto:** Cerca de 1% do tempo em GC hoje e mais pressão quando o fps cai. O herói é rasterizado do zero todo frame (0,19–0,26 ms).
- **O que fazer:** Em organicSprites.js, memoizar a conversão com `const HEX_CACHE = new Map()` dentro de toUint32/pSet. Em createFx (fx.js:51), resolver as paletas uma vez (`opts.__F = fit(opts.palette, 9)`) para os módulos reutilizarem. Depois disso, cachear o grid do herói por (hero, modelo, dir, animMode, stance, frame quantizado a 12 fps).
- **Revisor:** Conferido: organicSprites.js:425 chama hex() (replace + parseInt) quando recebe string; flying-skull.js:132-134 faz fit, [...F].reverse() e crown().sort() a cada draw. GRID_POOL (organicSprites.js:399) só reaproveita o buffer: o herói é rasterizado de novo todo frame. Parte da alocação por frame também vem do HUD (drawMinimap cria um ImageData novo por frame em renderer.js:4177, e getMinimapData monta objetos novos). Cuidado com o cache do grid do herói: a chave tem de incluir skin/skinAlpha, alpha, gearVisuals, rarity, yaw, defending e ghost, ou o flash de dano e a troca de equipamento deixam de aparecer.

#### PL12 · Boot faz uma long task de ~140 ms e assa um bgBuffer de 37,5 MB
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/world/overworld.js:1934` · **Esforço:** 2 h · medido · confirmado
- **Evidência:** overworld.js:1934 `function ensureBgBuffer()` assa o mundo 3840×2560 em Uint32Array, ou seja, 37,5 MB (medido via `__G.sceneManager.overworld.bgBuffer.byteLength`). Marks na cópia: scenes-created → bg-baked em 37–41 ms, boot-sync-done → first-frame em ~100–115 ms. PerformanceObserver registrou uma long task de 134–159 ms no boot; o heap fica entre 90 e 180 MB em jogo.
- **Impacto:** Pequeno travamento invisível atrás da tela de título e heap alto para um jogo 2D. Não afeta o gameplay.
- **O que fazer:** Manter como está, a menos que o tempo de carga vire prioridade. Nesse caso, assar o bgBuffer em blocos de linhas via requestIdleCallback enquanto o título é exibido, ou gerar sob demanda por região de 512×512.
- **Revisor:** Conferido: overworld.js:1934-1943 aloca Uint32Array(3840×2560) = 39,3 MB (37,5 MiB). Detalhe: se os assets carregarem depois do primeiro bake, ensureBgBuffer assa de novo (linhas 1939-1940), ou seja, um segundo hitch de ~40 ms, em geral ainda na tela de título. 'Manter como está' é sensato.

#### PL13 · Não há overlay de performance embutido para pegar regressões
- **Severidade:** baixo · **Tipo:** code-quality · **Onde:** `src/main.js:1853` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** main.js:1853-1855 `renderCurrentFrame(); updateHud(); rafId = requestAnimationFrame(tick);` sem nenhuma medição. Esta auditoria precisou instrumentar uma cópia (`__harness.js` + timers por fase) para ver que o render vai de 4,8 a 28 ms enquanto update e HUD ficam abaixo de 1 ms.
- **Impacto:** Regressões como o PL3 (novos monstros e efeitos procedurais) passam sem ninguém notar até ficarem óbvias no fps.
- **O que fazer:** Atrás de `?perf=1`, acumular performance.now() de update, render e hud no tick e mostrar num `<div>` fixo, atualizado a cada 500 ms: fps, p95, ms por fase, monstros vivos, worldFx. A base pronta está em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/perf/copy/__harness.js`.
- **Revisor:** Conferido: não há instrumentação de fps nem de tempo por fase no src (performance.now só aparece em main.js:107, input.js e no clock do renderer). É uma sugestão de ferramenta, low. Atrás de `?perf=1` não afeta o jogador.

<details><summary>Refutados (1)</summary>

- ~~PL11 Substeps do fx.update crescem quando o fps cai (laço de realimentação)~~ — Refutado. (1) 'Monstros incluídos' é falso: flying-skull, ghost, slime, brazier, campfire e torch não exportam create nem update, e fx.update retorna em `if (!impl.update) return;` (fx.js:65) antes dos substeps. (2) Não existe laço de realimentação: n = ceil(dt*120), então a simulação custa sempre ~120 passos por segundo de jogo, qualquer que seja o fps. O custo por frame sobe com dt, mas o custo por segundo de parede fica constante; com tempo de frame T = R/(1−S), só haveria espiral se as simulações consumissem quase 100% da CPU. (3) Limitar n a 2 contraria o comentário da lib ('step at 120 Hz… look the same everywhere') e pode desestabilizar sims com física a dt=0,05. Nada foi medido (measured=false).

</details>

---

<a id="animation"></a>
## Animações e sprites

A base técnica de animação é forte: rig 3D com IK, 24 direções sem espelhar sprite e 46 trilhas poseAt com antecipação e holds a 12 fps. Só que essa base não chega à tela dos heróis. O renderer "orgânico" (organicSprites.js) descarta a pose e anima só por animMode e pelo relógio de parede. Na prática, ataques viram um loop senoidal de 0,26 s, 36 skills viram a mesma pose genérica de "cast", e dano e morte do herói não têm pose nenhuma. Os dois problemas mais graves foram medidos: o inimigo Briar Archer e o boss Tempest Overlord saem idênticos ao Ranger e ao Knight do jogador (0 px de diferença), porque blitPosed manda qualquer attachment 'ranger'/'knight' para o caminho orgânico. Os bosses também têm silhueta idêntica à dos mobs (Warden = Skeleton, 536 px, 0 px de diferença). A consistência visual sofre ainda por três motivos: herói com 28–31 px de altura contra 35–37 px dos inimigos, cinco densidades de pixel misturadas (0,5×, 0,72–0,82×, 0,75×, 1,5× e 2×) e FX de corpo (hit flash, blink, auras de elite) desenhados com a máscara do rig, que só se sobrepõe ~50% ao sprite real. A maior oportunidade custa pouco: ligar o renderer orgânico aos dados que já existem (pose.sa/fx/fy, elapsed da ação, walkClock) e remover o fallback de attachment. Juntas, essas mudanças recuperam toda a autoria de animação das skills sem desenhar arte nova.

**Pontos fortes (não quebrar):**
- vendor/pixelfx/src/core/rig.js: esqueleto 3D real (IK de braços e pernas, depth buffer por parte, linha de tinta única) e rotação por yaw em 24 passos sem espelhar sprite: a mão da arma vai de fato para trás do corpo ao virar. Inimigos e NPCs usam isso hoje, e é a base para manter.
- poseAt em act.js com holds a 12 fps, eases 'snap'/'out'/'in' e trilhas de ato vindas dos módulos FX (swordSlashMod.act.poses etc.), com tempos de hit e stop. Já existem 46 chamadas em skills.js com antecipação e follow-through autorados. Esse é o dado que falta ligar ao herói, não deve ser apagado.
- Sistema de telegraph (renderer.js drawTelegraph): círculo, cone e linha com varredura de progresso, frente 'quente', borda piscando acima de 82% e cor por inimigo. Somado à pose de windup do esqueleto (braço sobe ao longo de 0,92 s), dá uma leitura de ataque clara na maioria dos chãos.
- blitGridScaled em organicSprites.js: amostragem com prioridade de olho, contorno contínuo de 1 px #1d1522 aplicado depois do downscale e IDs de material (WEAPON/TRIM/CAPE) que deixam tingir equipamento por raridade sem arte extra.
- Giro suave de yaw (turnTowardYaw: 18 rad/s no jogador, 12 rad/s nos monstros) com snap em 24 passos, walk reverso ao andar de costas (heroes.js walkClock com -0,85) e sombras de chão que encolhem com a altura wy em pulos e projéteis.
- Camadas de feedback de impacto bem separadas: hitstop, screenshake, skin 'flash', hit-spark, texto flutuante e ghosts (after-images) de dash, mais o sprint trail.

<details><summary>Números medidos/calculados</summary>

### Medições (Node 20 neste Mac, importando os módulos reais do jogo; scripts em /private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/animation/)

**Estados de animação: o que de fato aparece na tela**

| Ator | idle | walk | run/sprint | ataque (windup/ativo/recuperação) | cast | defesa | hit-react | morte | spawn |
|---|---|---|---|---|---|---|---|---|---|
| 6 heróis (organic) | estático (respiração arredonda para 0) | ciclo fixo de 2,48 passos/s | não existe (mesmo walk) | loop senoidal de 0,26 s, sem fases | pose genérica única (36 skills) | 'guard' existe | **não existe** (fica em idle) | **não existe** (idle a 45% de alpha) | — |
| Skeleton/Warden/Mimic (rig) | sim | sim | — | windup sim; ativo **não**; recuperação estática de 0,62 s | — | — | sim, mas corta aos 0,24 s e "pula" | **não** (splice + poof) | poof |
| Cultist/Summoner/Lich (rig) | sim | sim | — | windup sim; recuperação estática | — | — | sim | não | poof |
| Archer / Overlord | renderizados como Ranger / Knight do jogador (bug) | — | — | windup ilegível | — | — | — | não | poof |
| Skull/Slime/Ghost (FX) | loop do FX | loop do FX (sem sincronia) | — | dash | — | — | skull: nenhum; slime/ghost: elipse | não | poof |

**Silhueta e escala (px de tela)**

| Ator | Caixa | Altura |
|---|---|---|
| Rig "dummy" (pose idle knight) | 23×35 | 35 |
| Knight orgânico hd_tactics | 20×29 | 29 |
| Mage/Cleric orgânico hd | 19–23 × 31 | 30–31 |
| Skeleton (rig + machado) | 36×37 | 37 |
| Warden (boss) | 36×37, **0 px de diferença** do Skeleton | 37 |
| Cultist/Lich (rig + cajado) | 34×39 | 39 |
| Archer inimigo | idêntico ao Ranger herói (0 px de diferença) | 28 |

- IoU entre a máscara do FX (rig) e o sprite orgânico: **0,50–0,61** (9 combinações herói×modelo). No Knight, **147 px de flash ficam fora do sprite** e 96 px do sprite ficam sem flash.
- Idle orgânico: só **1,4–3,6%** dos pixels mudam num ciclo de 2,4 s.
- Direções orgânicas por passo de yaw (de 24): S 7, N 7, E 3, W 3, cada diagonal 1. Com zScale 1,0, WASD na diagonal mostra o sprite de frente ou de costas.
- Escalas no manifest: 0,5× = 27 entradas, 0,75× = 38, 1,5× = 14, 2,0× = 34. Heróis 0,72/0,82/0,78×, rig 1×.

**Movimento e ritmo (calculado a partir das constantes do código)**

| Item | Valor |
|---|---|
| Passos visuais do herói | 2,48/s (fixo, relógio de parede) |
| SFX de passo | 3,1/s (sprint 3,7/s) |
| Varredura do pé por passo (herói) | ~4,5 px |
| Deslocamento do corpo por passo (Knight 86 px/s) | 34,7 px (sprint 43 px) |
| Skeleton em chase | pé 11,6 px contra 17,7 px de deslocamento (34% de deslize) |
| Skeleton em patrulha (0,42×) | pé 11,6 px contra 7,4 px (pés 1,56× mais rápidos que o chão) |

**Contraste WCAG: cor do corpo contra o chão (média dos tiles)**

| Cor | Grama (153,179,88) | Areia (239,221,127) | Piso da dungeon (73,60,58) |
|---|---|---|---|
| Cultist B #7d2025 | 4,25 | 7,28 | **1,06** |
| Summoner B #53258c | 4,45 | 7,62 | **1,01** |
| Warden A #4d465e | 3,80 | 6,51 | **1,18** |
| Skeleton A #f4ebd4 | 1,98 | **1,15** | 8,88 |
| Ghost A #d8e4ff | 1,84 | **1,07** | 8,27 |

**Custo por ator (ms/chamada, depois de aquecer)**

- renderOrganicHero: **0,31–0,82** contra 0,06–0,08 do blitPosed de rig (cache hit).
- Cache do rig: 2 tipos de corpo × 24 yaws (walk + idle) = 3.864 poses distintas. Com windups e stun chega a **5.760**, e o limite de 6.000 dispara clear(). Cada miss custa 0,169 ms (mediana) e 0,541 ms (p95).

</details>

| ID | Sev. | Título | Onde | Esforço |
|---|---|---|---|---|
| AN1 | alto | Briar Archer e Tempest Overlord são desenhados como clones do Ranger e do Knight do jogador | `src/engine/renderer.js:2160` | 0.5 h |
| AN2 | alto | O herói ignora todas as poses autoradas: ataque é um loop senoidal e 36 skills viram o mesmo 'cast' | `src/engine/organicSprites.js:1180` | 8 h |
| AN3 | médio | Sem pose de dano nem de morte no herói: morto, ele fica em pé, translúcido | `src/game/heroes.js:1340` | 3 h |
| AN4 | médio | Bosses têm a mesma silhueta e o mesmo tamanho dos mobs, e o Mimic é um humanoide | `src/game/monsters.js:884` | 4 h |
| AN5 | médio | O herói é menor que os mobs comuns e destoa da escala dos props | `src/engine/organicSprites.js:36` | 1.5 h |
| AN6 | médio | Hit flash, heal, blessing e blink usam a máscara do rig, não a do sprite orgânico | `src/game/heroes.js:1523` | 3 h |
| AN7 | médio | Auras de elite e a maldição de enrage ficam congeladas na silhueta do spawn | `src/game/monsters.js:720` | 1.5 h |
| AN8 | médio | A animação do herói roda pelo relógio de parede: walk fora de sincronia, foot sliding e sem congelar no hitstop | `src/engine/organicSprites.js:982` | 2 h |
| AN9 | médio | O idle do herói é congelado porque a respiração arredonda sempre para 0 | `src/engine/organicSprites.js:984` | 0.5 h |
| AN10 | médio | Os 24 yaws viram 8 direções desbalanceadas: diagonais quase nunca aparecem | `src/engine/organicSprites.js:471` | 0.75 h |
| AN11 | médio | Ataque inimigo sem quadros de golpe: windup estala para uma recuperação estática, e o hit-react também estala | `src/game/monsters.js:3176` | 2.5 h |
| AN12 | médio | Monstros não têm animação de morte: somem no mesmo quadro, e o hitstop do boss é cortado | `src/game/monsters.js:2396` | 3 h |
| AN13 | médio | Skull, Slime e Ghost ignoram m.alpha e m.skin: sem hit flash, e o phasing do ghost é invisível | `src/engine/renderer.js:5090` | 2.5 h |
| AN14 | médio | Cinco densidades de pixel misturadas na mesma cena, com escalas nearest não inteiras | `src/engine/assets.js:280` | 4 h |
| AN15 | médio | Inimigos escuros quase somem no piso da dungeon, e os claros na areia | `src/engine/renderer.js:2240` | 2 h |
| AN16 | médio | Telegraphs somem sobre pontes, escadas e spikes (pixels opacos são ignorados) | `src/engine/renderer.js:2638` | 0.5 h |
| ANM1 | médio | Teto global de hitstop (65 ms) achata todos os níveis de impacto escritos nas skills | `src/main.js:331` | 0.5 h |
| ANM2 | médio | Hit flash dos monstros rig usa a pose de antes do golpe, enquanto o corpo já está na pose de dano: corpo duplo a cada acerto | `src/game/skills.js:1452` | 1 h |
| AN17 | baixo | A cadência do walk inimigo não depende da velocidade: deslize no chase e passos acelerados na patrulha | `src/game/monsters.js:2506` | 1 h |
| AN18 | baixo | O cache de poses do rig é esvaziado inteiro ao passar de 6000 entradas, gerando pico de re-render | `vendor/pixelfx/src/core/rig.js:479` | 1 h |
| AN19 | baixo | O herói orgânico é redesenhado do zero a cada quadro, ~5–10× mais caro que um ator rig | `src/engine/organicSprites.js:425` | 2 h |
| AN20 | baixo | Lich Form (6 s) não tem nenhuma mudança visual no herói | `src/game/skills.js:5357` | 1 h |
| AN21 | baixo | Dois estilos de personagem convivem: a migração proposta no mockup foi feita só nos heróis | `src/engine/organicSprites.js:109` | 1 h |

#### AN1 · Briar Archer e Tempest Overlord são desenhados como clones do Ranger e do Knight do jogador
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/engine/renderer.js:2160` · **Esforço:** 0.5 h · medido · confirmado
- **Evidência:** renderer.js:2160 `const heroKey = ORGANIC_HERO_IDS.has(opts.heroId) ? opts.heroId : ORGANIC_HERO_IDS.has(opts.attachment) ? opts.attachment : null;`. O ramo de monstro passa `attachment: d.weaponType` (renderer.js:5100), e monsters.js:520 define `weaponType: 'ranger'` (archer) e :915 `weaponType: 'knight'` (overlord). Medido em Node: blitPosed do archer com paletteMap archer comparado a renderOrganicHero('ranger') deu 0 px de diferença; Overlord enraged comparado ao Knight orgânico deu 0 px de diferença.
- **Impacto:** Quem joga de Ranger enfrenta inimigos idênticos ao próprio personagem, sem saber quem é quem. O boss final da Sanctum parece o Knight do jogador: perde a paleta violeta e dourada e o brilho de ENRAGED (organic ignora paletteMap e enraged). O windup do boss é lido como 'cast' genérico. Além disso, cada archer custa ~0,35 ms no caminho orgânico em vez de ~0,06 ms.
- **O que fazer:** Em blitPosed (renderer.js:2160-2164), remover o fallback `ORGANIC_HERO_IDS.has(opts.attachment)` e rotear para o organic só quando houver `opts.heroId`. Jogador e ghosts já passam `heroId: d.id` (renderer.js:5036/5053). Com isso o archer volta para rig + drawRangerGear e o overlord para rig + gear 'knight', com as paletas próprias e o rim de enrage.
- **Revisor:** Conferido. blitPosed (renderer.js:2160-2164) cai no organic quando opts.attachment é um id de herói. O ramo de monstro passa attachment: d.weaponType (renderer.js:5100), e monsters.js:520 (archer) = 'ranger' e :915 (overlord) = 'knight'. renderOrganicHero (organicSprites.js:1461) não lê paletteMap nem enraged, e o addGlow de enrage fica depois do return em blitPosed, então se perde. Monstros não passam animMode, e resolveAnimMode infere o modo pela pose. A recomendação é segura: os únicos chamadores de blitPosed são renderer.js:4995 (NPC npc_*), 5035/5052 (ghost e player, ambos com heroId: d.id || d.attachment; o player tem id = s.id, heroes.js:663) e 5093 (monstro). O rig tem gear 'ranger' (drawRangerGear, renderer.js:1727) e 'knight' (1663/1908).

#### AN2 · O herói ignora todas as poses autoradas: ataque é um loop senoidal e 36 skills viram o mesmo 'cast'
- **Severidade:** alto · **Tipo:** visual · **Onde:** `src/engine/organicSprites.js:1180` · **Esforço:** 8 h · medido · confirmado
- **Evidência:** organicSprites.js:1180 `const swingPh = isAtk ? Math.sin((clock * 12) % Math.PI) : 0;`, com clock = relógio de parede. heroes.js:1451 `player.animMode = player.action?.kind === 'atk' ? 'attack' : 'cast';`. O renderer orgânico só lê pose.yaw/face. skills.js tem 46 poseAt e 43 ramos `act.id ===` que geram poses nunca desenhadas. Medido: o ataque do Knight gera 51 quadros distintos num loop de 0,26 s, sem relação com o início da ação. Das 43 ações, 36 têm kind 'skill' e caem em 'cast' (braço +4,5 px), inclusive as melee: blade-combo, dash-strike, ground-pound, blood-cleave, dagger-flurry, shadow-reap e soul-harvest.
- **Impacto:** Não há windup, golpe ou recuperação no herói. O golpe pode começar no meio do arco e repete 2 vezes numa ação de 0,52 s. Um Blade Combo de 3 golpes mostra o cavaleiro parado de braço erguido, enquanto o slash VFX e a hitbox acontecem sem o corpo acompanhar. Combate perde peso e legibilidade.
- **O que fazer:** Passar a renderOrganicHero `actionT = action.elapsed / action.duration` e a própria pose (já em opts.pose). Em drawMainHandAndOffhand, usar `pose.sa` como ângulo da arma (dirVec = cos/sin de sa) e `pose.fx/fy` (×~0,6 para a escala do grid) como posição da mão principal, em vez de swingPh. Criar animMode 'melee' para um Set de ids de skills corpo a corpo. Isso reaproveita as 46 trilhas existentes sem arte nova.
- **Revisor:** Conferido. organicSprites.js:1180 tem swingPh = sin((clock*12) % π), com período de 0,262 s no relógio de parede (renderer.js:4462). heroes.js:1451 só gera 'attack' para kind 'atk'. Em skills.js só 2142 e 2512 são 'atk', o resto é 'skill'. Contagem confirmada: 46 poseAt e 43 `act.id ===`. O caminho do player sempre passa animMode, então a pose só serve para yaw/face em resolveDirection. Os ghosts (renderer.js:5035) também caem em 'attack' no mesmo relógio, então os after-images repetem o quadro atual em vez de guardar a pose do momento.

#### AN3 · Sem pose de dano nem de morte no herói: morto, ele fica em pé, translúcido
- **Severidade:** médio · **Tipo:** visual · **Onde:** `src/game/heroes.js:1340` · **Esforço:** 3 h · leitura de código · ajustado pelo revisor
- **Evidência:** heroes.js:1336-1340, ramo hp<=0: `player.alpha = 0.45; player.animMode = 'idle'; ... player.pose = { ...STAND, face: 1, yaw: deadYaw, crouch: 9, lean: -7, hy: 3 };`. No ramo de hurt (heroes.js:1452-1455) a pose HURT_POSE_TRACK é calculada, mas `player.animMode = 'idle'`. O renderer orgânico descarta a pose e desenha idle.
- **Impacto:** Ao levar dano, o único sinal é o tint/flash, sem recuo. Ao morrer, o herói continua de pé em idle com 45% de dither durante os 1,8 s do banner 'FALLEN'. É o momento mais dramático do loop e não tem animação nenhuma.
- **O que fazer:** Definir animMode 'hurt' e 'dead' em heroes.js:1455 e :1336. No drawOrganicHeroToGrid, 'hurt' recua cabeça e tronco 1–2 px de grid para trás da direção, com bobY +1 por 0,12 s. 'dead' faz um colapso em ~0,4 s: baixa hipY, inclina o tronco e termina deitado (troca x/y do grid no blit ou desenha a variante deitada), com fade depois. Basta usar hurtElapsed ou um deathTimer como progresso.
- **Revisor:** O código confere: heroes.js:1331-1341 (morto: alpha 0,45, animMode 'idle', pose descartada pelo organic), heroes.js:1452-1455 (hurt calcula HURT_POSE_TRACK, mas animMode é 'idle') e reviveTimer de 1,8 s em main.js:1653. A evidência de impacto, porém, está exagerada. Ao levar dano há recuo físico (takeDamage soma vx += dx/d*135 e vz += 55 em heroes.js:1517-1519), hitFlash fx, shake de 1,4, hitstop, texto flutuante e sfx. O que falta é a pose de recuo no sprite, e não todo o retorno. A morte tem banner, rumble e sfx 'gameOver'. É lacuna de polish, não defeito funcional, por isso desço para medium. Detalhe extra: no golpe fatal o update retorna antes do bloco de skin (heroes.js:1476), então o golpe que mata nem pisca 'flash'.

#### AN4 · Bosses têm a mesma silhueta e o mesmo tamanho dos mobs, e o Mimic é um humanoide
- **Severidade:** médio · **Tipo:** visual · **Onde:** `src/game/monsters.js:884` · **Esforço:** 4 h · medido · ajustado pelo revisor
- **Evidência:** makeBoss (monsters.js:884) usa o mesmo rig, sem escala, `radius: 13` e `weaponType: 'axe'|'staff'`. A sombra é fixa em `const rx = m.targetObj ? 11 : m.kind === 'skull' ? 8 : 10;` (renderer.js:4670). Medido: Warden 36×37, 536 px, 0 px de diferença do Skeleton; Lich com staff tem a mesma máscara de Cultist/Summoner (34×39). makeMimic (monsters.js:825) é rig humanoide com machado e paleta dourada, embora o asset 'dungeon_chest_mimic' exista.
- **Impacto:** Sem a barra e o banner, o boss não se distingue de um esqueleto ou cultista comum, só pela cor. O Mimic, em vez de um baú mordendo, vira um 'homem dourado'. Falta hierarquia visual de ameaça.
- **O que fazer:** Escalar o boss mexe em mais coisas que o blit: (1) as máscaras de fx feitas por buildActorFromPose (hitFlash em skills.js:1452, maldição de enrage em monsters.js:2154, auras de elite) continuam em 1× e precisam do mesmo upscale; (2) radius 13 e as hitboxes ficam bem menores que o corpo visível, então aumentar o radius ou aceitar o descompasso de forma consciente; (3) o offset das barras em drawMonsterBars e a sombra (rx*scale) têm de acompanhar. Avaliar 1,5× só se a densidade de pixel (AN14) for aceita. Senão, 2× com as três correções acima.
- **Revisor:** Os fatos conferem. makeBoss (monsters.js:884) usa o mesmo rig, radius 13 e weaponType axe/staff/knight. computeEnemyIdlePose agrupa skeleton/warden/overlord/mimic na mesma pose (monsters.js:208). A sombra é fixa (renderer.js:4669-4671). makeMimic usa o rig com machado. Rebaixo para medium porque o boss já tem barra, banner, título, paleta própria e glow de enrage (o overlord perde esses dois por causa do AN1). Correção: o asset dungeon_chest_mimic já é o baú antes de despertar (overworld.js:1230, dungeons.js:706), então reusá-lo é coerente. A recomendação de escala 2× tem efeitos colaterais que ela não cita.

#### AN5 · O herói é menor que os mobs comuns e destoa da escala dos props
- **Severidade:** médio · **Tipo:** visual · **Onde:** `src/engine/organicSprites.js:36` · **Esforço:** 1.5 h · medido · confirmado
- **Evidência:** `worldScale: 0.72` (hd_tactics), 0.82 (snes) e 0.78 (tiny) sobre grids 56/48/52. Medido: herói com 28–31 px de altura, Skeleton 37 px, Cultist 39 px. O manifest.json diz que props a 0,75× 'match 38px HERO2', ou seja, árvores e casas foram calibradas para um herói de 38 px.
- **Impacto:** O protagonista lê como o menor humanoide em campo e fica ~25% menor do que a calibração de árvores e casas previa, perdendo presença e legibilidade no meio de grupos.
- **O que fazer:** Subir worldScale para o corpo chegar a ~35 px (hd ~0,86, snes ~0,95, tiny ~0,92), ajustando a mesma tabela ORGANIC_MODEL_META. No longo prazo, ver AN14 (desenhar o grid na resolução final, escala 1).
- **Revisor:** Conferido: worldScale 0,72/0,82/0,78 sobre grids 56/48/52 (organicSprites.js:36/50/64). O manifest.json:7 diz '0.75x buildings/trees match 38px HERO2'. Contexto: o mockup cleric-variants.html:215+ escolheu de propósito '0.72×–0.80× (como árvores e props de Tiny Swords)', ou seja, aplicou o mesmo fator dos props sem mirar numa altura final. A queixa de que o herói fica menor que os mobs rig (37–39 px) continua válida. Subir o worldScale não afeta a prévia, porque renderOrganicHeroPreview compensa com scaleMult/worldScale. Também reduz o descompasso da máscara do AN6.

#### AN6 · Hit flash, heal, blessing e blink usam a máscara do rig, não a do sprite orgânico
- **Severidade:** médio · **Tipo:** visual · **Onde:** `src/game/heroes.js:1523` · **Esforço:** 3 h · medido · confirmado
- **Evidência:** heroes.js:1523 `const actorDesc = buildActorFromPose(player.pose, player.paletteMap);` alimenta hitFlashMod. O mesmo acontece em skills.js (blink-in/out, parry, heal, campfire). Medido: topo da máscara do rig em y=-35 contra -28 do sprite (Knight), 147 px de flash fora do sprite, 96 px do sprite sem flash, IoU 0,50–0,61. Blink-out/in (arcane/_lib.js) desenha actor.pixels, isto é, o boneco rig recolorido.
- **Impacto:** Ao levar dano aparece uma silhueta branca e depois vermelha mais alta e com outro formato sobre o herói. No blink do Mago e do Necromante, durante ~0,24 s outro personagem (o boneco rig) se dissolve no lugar do herói.
- **O que fazer:** Exportar de organicSprites.js uma `buildOrganicActor(opts)` que roda drawOrganicHeroToGrid + amostragem e devolve {mask, pixels, x, y, w, h, k:2, head, chest} a partir de COMPACT_POOL. Usar essa função no lugar de buildActorFromPose quando a entidade for herói (~12 chamadas em heroes.js/skills.js).
- **Revisor:** Conferido: heroes.js:1523 e mais 10 chamadas com player.pose (heroes.js:919, 1257; skills.js:749, 876, 1751, 1879, 1946, 4623, 5286, 5732). buildActorFromPose (skills.js:365) usa posed() do rig. O blink (arcane/_lib.js:144) sombreia A.pixels por luma, então desenha a silhueta do rig, não o herói orgânico. Durante o blink o player fica com alpha 0 (blinkHideTimer), e só a silhueta do rig aparece. Ao portar, alinhar o pé: o actor usa os pés em y=0 e o organic usa footOut.

#### AN7 · Auras de elite e a maldição de enrage ficam congeladas na silhueta do spawn
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/monsters.js:720` · **Esforço:** 1.5 h · leitura de código · confirmado
- **Evidência:** monsters.js:720 `const actor = getEnemyActorDesc(m);` roda uma única vez ao anexar o affix (rage/frozen/burning/haste), e o enrage repete o padrão com `bossActor` (~2131). status/rage.js draw(): `for (const [mx, my] of S.body) ... p.px(a.x + mx + dx, a.y + my + dy, ...)`, que redesenha os pixels do corpo snapshot a cada batimento.
- **Impacto:** Elites Vampiric mostram uma cópia estática do monstro na pose de spawn tremendo por cima do corpo que anda e ataca. Frostbound, Volatile e Swift têm gelo, fogo ou rastros contornando uma silhueta que não acompanha o movimento.
- **O que fazer:** No loop de monstros, depois de definir m.pose (~linha 2510), para entradas com tag 'elite-aura' ou 'boss-enraged-cursed' fazer `entry.fx.options.actor = buildActorFromPose(m.pose, m.paletteMap)`. Os módulos de status leem o.actor no draw e posed() é cacheado. Se o custo pesar, atualizar só quando a pose mudar de chave.
- **Revisor:** Conferido: getEnemyActorDesc roda uma vez em attachSingleEliteAffix (monsters.js:720), e o bossActor do enrage fica em monsters.js:2154 (não ~2131). rage.js:96-99 redesenha os pixels de pele do snapshot em todo quadro, e o corpo inteiro no shake. frozen, burning e haste usam shape(a) da máscara fixa. createFx expõe options como o mesmo objeto lido no draw (fx.js:56-59), então trocar entry.fx.options.actor funciona. Custo: plan(), spots() e levels() fazem cache por a.mask (WeakMap), e cada buildActorFromPose cria uma máscara nova, o que recalcula shape/plan por elite a cada troca. Para manter o cache, memorizar o actor pelo objeto devolvido por posed(), que já sai do CACHE do rig.

#### AN8 · A animação do herói roda pelo relógio de parede: walk fora de sincronia, foot sliding e sem congelar no hitstop
- **Severidade:** médio · **Tipo:** visual · **Onde:** `src/engine/organicSprites.js:982` · **Esforço:** 2 h · leitura de código · confirmado
- **Evidência:** renderer.js:4462 `const clock = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;` alimenta `const walkPh = isWalk ? Math.sin(clock * 7.8) : 0;` (organicSprites.js:982). O walkClock de heroes.js:1413 (com sprint 1,22×, backpedal -0,85 e defesa 0,65) nunca chega ao renderer. Pelas constantes: 2,48 passos/s visuais, pé com ~4,5 px por passo contra 34,7 px de deslocamento (43 px no sprint). SFX de passo a cada 0,32 s (3,1/s).
- **Impacto:** O personagem patina, o sprint não muda a cadência, o andar de costas não reverte, os passos sonoros não batem com os pés, e o idle e o ataque continuam animando durante o hitstop e com menus abertos. O hitstop perde o efeito de 'congelar' o impacto.
- **O que fazer:** Expor animClock e walkClock no objeto player (hoje são variáveis de closure em createPlayer) e passar `clock: d.animMode === 'walk' ? d.walkClock : d.animClock` no ramo player do renderer (~5052). Escolher a frequência do walk para que a passada cubra ~velocidade/2,5 e disparar o SFX de passo no cruzamento de fase do walkClock.
- **Revisor:** Conferido: o clock vem de performance.now() (renderer.js:4462) e alimenta walkPh = sin(clock*7,8) (organicSprites.js:982). walkClock e animClock são variáveis de closure (heroes.js:680-681) e nunca chegam ao renderer. Nos modos hitstop e menu (main.js:1620-1643) o player não recebe update, mas o render usa o relógio de parede, então o herói continua animando enquanto os mobs rig congelam. O passo SFX de 0,32/0,27/0,44 s confere (heroes.js:1417). Conta: 2,48 passos/s e speed 86 (heroes.js:86) dão ~34,7 px/passo. Plausível.

#### AN9 · O idle do herói é congelado porque a respiração arredonda sempre para 0
- **Severidade:** médio · **Tipo:** visual · **Onde:** `src/engine/organicSprites.js:984` · **Esforço:** 0.5 h · medido · confirmado
- **Evidência:** organicSprites.js:984 `const breath = isWalk ? 0 : Math.round(Math.sin(clock * 2.6) * 0.45);`, onde |0,45·sin| < 0,5 e o resultado é sempre 0. Medido: só 1,4–3,6% dos pixels opacos mudam num ciclo de 2,4 s (borda da capa), nos 6 heróis.
- **Impacto:** Parado, o herói parece uma imagem estática, enquanto inimigos rig respiram (crouch ±0,8). A tela de seleção e as cutscenes perdem vida.
- **O que fazer:** Usar amplitude ≥1,4 (para virar 1 px de tela depois do 0,72×) e aplicar o bob só em tronco e cabeça (a partir de waistY), não nos pés: `Math.round(Math.sin(clock*2.6)*1.4)` com pés ancorados.
- **Revisor:** Conferido: organicSprites.js:984 é Math.round(sin*0,45), sempre 0 (ou -0). O bobY só entra por hipY (pernas esticam até baseY), então os pés já ficam ancorados. Basta subir a amplitude. Com escala 0,72, 1 px de grid nem sempre aparece no downsample nearest. A amplitude ~1,4 sugerida resolve.

#### AN10 · Os 24 yaws viram 8 direções desbalanceadas: diagonais quase nunca aparecem
- **Severidade:** médio · **Tipo:** visual · **Onde:** `src/engine/organicSprites.js:471` · **Esforço:** 0.75 h · medido · confirmado
- **Evidência:** resolveDirection: `if (s <= -0.58) return 'N'; if (s >= 0.62) return 'S'; if (c >= 0.55 && Math.abs(s) < 0.45) return 'E'; ...`. Medido: S 7 passos, N 7, E 3, W 3, SE/SW/NE/NW 1 cada. Com zScale 1,0 (overworld e dungeon, overworld.js:2156 e dungeons.js:1167), WASD para baixo-direita resulta em 'S' e para cima-esquerda em 'N'. A vista lateral espelha: mão da arma em `cx - dirM * 2.0` e escudo em `cx + dirM * 8.6` (linhas 1281/1283).
- **Impacto:** Andando na diagonal, o herói aparece de frente ou de costas em vez de 3/4. As 4 vistas diagonais, desenhadas à mão, ficam em 17% dos ângulos. A arma troca de mão ao virar para oeste.
- **O que fazer:** Trocar os limiares por setores iguais: `const idx = ((Math.round(a / (Math.PI/4)) % 8) + 8) % 8;` mapeado para [E, SE, S, SW, W, NW, N, NE]. Assim cada direção recebe 3 passos de yaw e WASD na diagonal cai em SE/SW/NE/NW.
- **Revisor:** Conferido pela conta dos limiares com snapYaw24 em passos de 15°: N 7, S 7, E 3, W 3 e as diagonais 1 cada (24 no total). Com zScale 1,0 (overworld.js:2156, dungeons.js:1167), o movimento diagonal dá atan2 = 45°, sin 0,707 ≥ 0,62, ou seja 'S'. O mapeamento de 8 setores proposto confere: -135° → idx 5 = NW, -90° → N. A observação de que a arma troca de mão ao espelhar é a prática padrão de sprite 2D e não pesa no achado.

#### AN11 · Ataque inimigo sem quadros de golpe: windup estala para uma recuperação estática, e o hit-react também estala
- **Severidade:** médio · **Tipo:** visual · **Onde:** `src/game/monsters.js:3176` · **Esforço:** 2.5 h · leitura de código · confirmado
- **Evidência:** Windup interpolado (monsters.js:3057 `const raise = Math.min(1, progress * 1.4);`). Em seguida o ramo 'recover' (3176+) atribui uma pose constante (`fx: 17, ... sa: 0.65`) mantida por 0,52–0,76 s, e depois idle/walk sem blend. Hurt: `poseAt(HURT_POSE_TRACK, Math.min(0.35, 0.24 - m.hurtTimer))` (2501) com hurtTimer 0,22 toca só t∈[0,02;0,24] da trilha que vai até 0,86 e corta no BLOWN. Com hurtTimer 0,14 em boss, começa em t=0,10.
- **Impacto:** O golpe do esqueleto e do boss 'teleporta' do braço erguido para o braço baixado num quadro, sem arco nem smear. Há dois pops por ataque e um a cada flinch. A leitura de quando o dano acontece depende só do telegraph no chão.
- **O que fazer:** Montar por tipo uma trilha de 3 chaves e chamar poseAt(track, st.elapsed) no 'recover': [0 pose de windup final], [0,06 pose de golpe com 'out'], [dur pose idle]. Para o hurt, mapear `t = (1 - m.hurtTimer/hurtDur) * 0.86` para tocar a trilha inteira, inclusive o retorno ao READY.
- **Revisor:** Conferido: o windup é interpolado (monsters.js:3057) e o 'recover' (3176+) tem pose constante por 0,52–0,76 s (3116-3144). O hurt usa poseAt(HURT_POSE_TRACK, min(0,35, 0,24 - hurtTimer)) (2501). hurtTimer vale 0,22 nos mobs e 0,14 no boss staggered (skills.js:1425-1427), e a trilha do hit-flash vai até 0,86 (hit-flash.js:20-26). Também `{...hp, x: 0}` descarta o x:-8 de recuo da trilha. Para a recomendação do hurt é preciso guardar o hurtDur no monstro, porque hoje só existe o hurtTimer.

#### AN12 · Monstros não têm animação de morte: somem no mesmo quadro, e o hitstop do boss é cortado
- **Severidade:** médio · **Tipo:** visual · **Onde:** `src/game/monsters.js:2396` · **Esforço:** 3 h · leitura de código · confirmado
- **Evidência:** Com hp<=0 o código roda loot e FX e logo `manager.monsters.splice(i, 1);` (monsters.js:2396). O único sinal é poofMod/darkExplosion. Na morte do boss, `ctx?.addHitstop?.(0.14);` (2278) é limitado por `Math.min(0.065, dur)` (main.js:331).
- **Impacto:** Matar inimigos não dá recompensa visual: o corpo desaparece sob uma nuvem. A morte do boss, clímax da dungeon, recebe 65 ms de freeze em vez dos 140 ms pedidos.
- **O que fazer:** Em vez do splice, mover o monstro para `manager.dying` com deathTimer de 0,4 s (bosses 1,2 s), sem IA nem colisão, e desenhar a pose de colapso por lerp (crouch 12, lean -8, braços baixos) com dither de alpha, que blitPosed já suporta. Permitir que addHitstop aceite até 0,15 quando receber um flag de boss.
- **Revisor:** Conferido: splice imediato (monsters.js:2396), com poof/darkExplosion/acidSplash como única transição (2320-2330). addHitstop(0,14) do boss (2278) é limitado a 0,065 em main.js:331. O teto é global, então corta também ~25 pedidos de 0,08–0,12 em skills.js (ver ANM1). Uma lista 'dying' precisa de passo próprio no Y-sort do renderer, e quests e alvos devem continuar a ler só manager.monsters.

#### AN13 · Skull, Slime e Ghost ignoram m.alpha e m.skin: sem hit flash, e o phasing do ghost é invisível
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/engine/renderer.js:5090` · **Esforço:** 2.5 h · leitura de código · confirmado
- **Evidência:** No ramo de monstro, sem pose e sem spriteId, só fxList é desenhado (renderer.js:5084-5117), e drawFxEntry não usa d.alpha nem d.skin. monsters.js:2513 define `m.alpha = 0.42` no ghostPhasing, que nunca é lido. skills.js:1451 `if (m.kind !== 'dummy' && m.kind !== 'skull')` exclui o skull do hitFlash. Slime e ghost piscam com uma elipse (buildBoxActor, monsters.js:708-710).
- **Impacto:** O Shadow Skull não dá retorno no corpo ao ser atingido. O dash fantasmagórico do Ghost não aparece translúcido. Slime e Ghost mostram um oval branco que não segue a forma real.
- **O que fazer:** No renderer, para d.bodyFx: desenhar o fx num frame de rascunho do tamanho de meta.size, depois copiar para o frame com o mesmo teste de dither BAYER e o tintColor(skin) que blitPosed já usa. Tirar a exclusão do skull em skills.js:1451.
- **Revisor:** Conferido: skull, slime e ghost têm pose null e corpo em fxList (monsters.js:364/628/680). drawFxEntry (renderer.js:3967) não lê alpha nem skin. m.alpha = 0,42 do ghostPhasing (2514) nunca é lido, e o frozenSolid alpha=0 (2462) também não esconde esses três. skills.js:1451 exclui o skull do hitFlash. buildBoxActor (skills.js:401) é de fato uma elipse.

#### AN14 · Cinco densidades de pixel misturadas na mesma cena, com escalas nearest não inteiras
- **Severidade:** médio · **Tipo:** visual · **Onde:** `src/engine/assets.js:280` · **Esforço:** 4 h · medido · ajustado pelo revisor
- **Evidência:** assets.js:280 `return entry.scaleHint > 0 ? entry.scaleHint : 1;`. Contagem no manifest.json: 0,5× = 27 entradas (tiles e props do tiny-swords), 0,75× = 38 (árvores, casas, rochas), 1,5× = 14 (poções, moedas, corações), 2,0× = 34 (piso, paredes e baús da dungeon). Heróis em 0,72/0,82/0,78× (downsample nearest de grids 56/48/52) e rig em 1×.
- **Impacto:** Um pixel de arte vale 0,5, 0,72, 0,75, 1, 1,5 ou 2 px de tela conforme o objeto. Em 0,75× e 0,72× somem linhas inteiras de forma irregular, e em 1,5× as colunas alternam 1 e 2 px. O resultado é traço desigual e aspecto de colagem entre herói, props e itens.
- **O que fazer:** Começar pelo que é barato e seguro: pickups de 1,5× para 2× (ou 1×). Não reescalar árvores e casas em runtime. Se a densidade incomodar, reexportar a arte já no tamanho final (pixel 1:1) e revisar os raios dos colliders na mesma passada. Para os heróis, o AN19 (desenhar o grid na resolução final) é o caminho.
- **Revisor:** Contagem conferida no manifest: 0,5×=27, 0,75×=38, 1,5×=14, 2,0×=34. assets.js:280 confere. A recomendação de mudar props de 0,75× para 0,5× ou 1× é arriscada. Os colliders são raios fixos e independentes do sprite (árvore radius 13 em overworld.js:763, outros em :739/776), então redimensionar árvores e casas descasa visual e colisão e muda a leitura do mapa inteiro.

#### AN15 · Inimigos escuros quase somem no piso da dungeon, e os claros na areia
- **Severidade:** médio · **Tipo:** visual · **Onde:** `src/engine/renderer.js:2240` · **Esforço:** 2 h · medido · ajustado pelo revisor
- **Evidência:** O contorno do rig é só r.ink (renderer.js:2240 `if (enragePulse > 0 && r.ink[i])`), em tom quase preto por paleta. Medido (contraste WCAG contra a média do tile): piso da dungeon (73,60,58) dá Cultist #7d2025 1,06, Summoner #53258c 1,01, Warden 1,18/1,25 e tinta #0c070a ~1,85. Areia (239,221,127) dá Skeleton #f4ebd4 1,15 e Ghost #d8e4ff 1,07.
- **Impacto:** Na dungeon, cultistas, summoners e o Warden viram manchas escuras sem borda. Na areia, esqueletos e fantasmas lavam no fundo. Isso prejudica justamente a leitura de quem vai atacar.
- **O que fazer:** Só na dungeon: passar em opts um `rimColor` (decidido no renderer pelo tileset ativo) e, em blitPosed, usá-lo nos pixels r.ink no lugar da cor remapeada (ex. #4a3d62), ou somar 1 px de addLightPixel na borda superior. Descartar a mudança de ink na areia.
- **Revisor:** A metade da dungeon procede: corpos escuros (#7d2025, #53258c) e contorno #0c070a sobre piso (73,60,58). A metade da areia está errada. O rig sempre desenha um anel de contorno INK em volta da silhueta (rig.js:420, `for (const [j, i] of ring) push(j, INK, …)`), remapeado pela chave k da paleta para quase preto (skeleton k '#120d0c', skills.js PALETTE_MAPS). Sobre areia (239,221,127) esse contorno dá contraste altíssimo. Escurecer o ink para #2a1e18 na verdade o clarearia. O Ghost nem é rig: é bodyFx ghostMod (monsters.js:647), então a paleta não se aplica. blitPosed não sabe a cena, então o ajuste precisa de um flag em opts vindo do renderer.

#### AN16 · Telegraphs somem sobre pontes, escadas e spikes (pixels opacos são ignorados)
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/engine/renderer.js:2638` · **Esforço:** 0.5 h · leitura de código · confirmado
- **Evidência:** blendTelegraphPixel: `if (da >= 0.99) return;` (renderer.js:2638). Os overlays de chão (FLAT_GROUND_SPRITES: ts_bridge_h/v, dungeon_spikes, dungeon_stairs_down, dungeon_pit…) são desenhados opacos em frame.color no passo 0.5 (~4518-4533), antes dos telegraphs (passo 2, ~4705). Só a borda (putPixel) sobrevive.
- **Impacto:** Numa ponte, que é um chokepoint natural, o preenchimento e a varredura de progresso do cone ou círculo inimigo não aparecem. O jogador vê só um contorno fino e perde o timing de esquiva.
- **O que fazer:** Em blendTelegraphPixel, quando da ≥ 0,99, misturar em vez de retornar: `frame.color[idx] = (0xff000000 | (mix(d, rgb|0xff000000, alpha) & 0xffffff)) >>> 0;`. São 3 linhas.
- **Revisor:** Conferido: blendTelegraphPixel retorna quando da ≥ 0,99 (renderer.js:2638). ts_bridge_h/v, dungeon_spikes e stairs estão em FLAT_GROUND_SPRITES (316+) e são desenhados em frame.color no passo 0.5 (renderGroundArray/isGroundOverlayProp, ~4518-4533), antes do passo 2 de telegraphs (~4705). As pontes são overlays reais (overworld.js:511+). Só a borda via putPixel sobrevive.

#### ANM1 · Teto global de hitstop (65 ms) achata todos os níveis de impacto escritos nas skills
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/main.js:331` · **Esforço:** 0.5 h · leitura de código · achado pelo revisor
- **Evidência:** main.js:331 `hitstopTimer = Math.max(hitstopTimer, Math.min(0.065, dur));`. Contagem dos literais em addHitstop?.(…) em src: 25 de ~54 pedem mais que 0,065 (0,08×5, 0,085×3, 0,09×3, 0,1×3, 0,11×8, 0,12×2, 0,14×1). Exemplos: ground-pound/finishers 0,11–0,12 (skills.js:3531, 3673, 5010) recebem o mesmo freeze de um golpe de 0,065. O par crítico/normal `s.crit ? 0.09 : 0.05` (skills.js:2711) vira 0,065/0,05. O rumble (main.js:332-338) usa o dur sem teto, então vibra mais que o freeze.
- **Impacto:** Golpes pesados, finalizadores de combo e a morte do boss congelam o mesmo tempo que um acerto médio. O peso que o autor graduou skill por skill se perde e o rumble fica fora de sincronia com o freeze.
- **O que fazer:** Em main.js:331, trocar o clamp rígido por uma compressão que preserve a ordem, ex. `Math.min(0.14, 0.03 + dur * 0.6)`, ou só subir o teto para ~0,12, e testar a sensação ao vivo. Alinhar a duração do rumble ao valor efetivo.

#### ANM2 · Hit flash dos monstros rig usa a pose de antes do golpe, enquanto o corpo já está na pose de dano: corpo duplo a cada acerto
- **Severidade:** médio · **Tipo:** visual · **Onde:** `src/game/skills.js:1452` · **Esforço:** 1 h · leitura de código · achado pelo revisor
- **Evidência:** skills.js:1425 define `m.hurtTimer = 0.22` e logo depois, em 1452, `getActorDescForMonster(m)`, que faz buildActorFromPose(m.pose) (skills.js:731) com a pose ainda pré-golpe (walk/idle/attack). No quadro seguinte, monsters.js:2500-2502 troca o corpo para HURT_POSE_TRACK (BLOWN: fy -33, bx -11, lean -5). hit-flash.js desenha a máscara snapshot em branco e vermelho até 0,158 s e depois, no beat 'cool' (até 0,36 s), redesenha os pixels originais da pose antiga (`body(p, (i) => mix(PX[i]…, tints[i], k))`) por cima do corpo, já que o fx entra na camada front.
- **Impacto:** Em todo acerto em skeleton, cultist, summoner, mimic e boss staggered, por ~0,36 s aparece uma cópia branca, depois vermelha, depois colorida, do monstro na pose anterior, sobreposta ao corpo em pose de dano (braços de BLOWN saindo da silhueta). É o retorno de dano mais frequente do jogo e fica com aspecto de glitch.
- **O que fazer:** Em skills.js:1452, quando o golpe vai ativar o hurt (mesma condição de 1424), montar o actor com a pose em que o monstro vai estar: `buildActorFromPose({ ...poseAt(HURT_POSE_TRACK, 0.08), x: 0, y: 0, face: 1, yaw: m.yaw }, m.paletteMap)`. Nos outros casos, manter m.pose. Alternativa mínima: para monstros rig, contar só com o skin 'flash' (já aplicado por flashTimer em monsters.js:2467) e pular o hitFlashMod de corpo.

#### AN17 · A cadência do walk inimigo não depende da velocidade: deslize no chase e passos acelerados na patrulha
- **Severidade:** baixo · **Tipo:** visual · **Onde:** `src/game/monsters.js:2506` · **Esforço:** 1 h · leitura de código · confirmado
- **Evidência:** `m.walkClock = (m.walkClock || 0) + dt * (chilledSlow ? 0.5 : 1);` (monsters.js:2506) é fixo, mas a patrulha anda a 0,42× (`m.speed * 0.42`, linha 3005) e o retorno à base a 1,35×. Pelas constantes (Skeleton 44 px/s, ffx ±5,8, 7,8 rad/s): pé 11,6 px contra 17,7 px no chase (34% de deslize), e na patrulha pé 11,6 px contra 7,4 px.
- **Impacto:** Monstros patrulhando 'pedalam' no lugar e, perseguindo, escorregam. O efeito chama atenção justamente quando o jogador observa os acampamentos antes de engajar.
- **O que fazer:** Avançar o walkClock pela distância percorrida: guardar wx/wz antes do AI e fazer `m.walkClock += Math.hypot(dx, dz) / 17.7 * (2*Math.PI/7.8) / 2`, ou o atalho `dt * (velocidadeReal / m.speed)`.
- **Revisor:** Conferido: walkClock avança por dt fixo (monsters.js:2506), a patrulha anda a 0,42× (3005-3006) e o retorno a 1,35× (2938-2939). Skeleton speed 44 (+ onda), ffx ±5,8 e frequência 7,8 conferem (computeEnemyWalkPose).

#### AN18 · O cache de poses do rig é esvaziado inteiro ao passar de 6000 entradas, gerando pico de re-render
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `vendor/pixelfx/src/core/rig.js:479` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** rig.js:479 `if (CACHE.size > 6000) CACHE.clear();`. Medido: 2 tipos de corpo × 24 yaws (walk + idle) = 3.864 poses distintas, e com windups de 3 tipos e stun = 5.760. Cada miss custa 0,169 ms (mediana) e 0,541 ms (p95).
- **Impacto:** Em sessões longas e ondas mistas o limite é cruzado. No quadro seguinte todos os atores rig erram o cache ao mesmo tempo (15 atores ≈ 2,5–8 ms), causando um engasgo periódico.
- **O que fazer:** Trocar clear() por remoção dos mais antigos em lote (o Map preserva ordem de inserção): `let n=1500; for (const k of CACHE.keys()) { CACHE.delete(k); if(--n<=0) break; }`. Quantizar raise/progress dos windups em passos de 12 fps, como o poseAt já faz.
- **Revisor:** Conferido: rig.js:479 tem clear() acima de 6000. keyOf (rig.js:460) arredonda os números para inteiro (sa/yaw para 0,05), o que torna plausível a contagem de milhares de chaves com 24 yaws. As contas do analista (3.864 e 5.760) ficam abaixo do limite, então o estouro depende de mais tipos (bosses, NPCs, hurt, stun, buildActorFromPose de fx). Low está certo. O código é vendorizado: a mudança é local ao vendor.

#### AN19 · O herói orgânico é redesenhado do zero a cada quadro, ~5–10× mais caro que um ator rig
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/engine/organicSprites.js:425` · **Esforço:** 2 h · medido · confirmado
- **Evidência:** pSet: `g.col[idx] = (typeof hexOrU32 === 'string' ? hex(hexOrU32) : hexOrU32) >>> 0;` faz parse de string hex a cada pixel, e as paletas são strings. Medido em Node 20: renderOrganicHero leva 0,31–0,82 ms por chamada, contra 0,06–0,08 ms do blitPosed rig. Cada ghost (after-image) e cada archer (AN1) pagam o mesmo custo.
- **Impacto:** Um herói com 2 ghosts custa ~1–2,4 ms por quadro só de desenho de corpo. Se o bug AN1 não for corrigido, ondas de archers somam ~0,35 ms cada.
- **O que fazer:** Converter as paletas de CLASS_PRESETS para uint32 uma vez ao carregar o módulo. Cachear o buffer compacto final (cols/mats) por chave `heroId|model|dir|animMode|stance|fase quantizada a 12 fps`, com poucas centenas de entradas, e só aplicar tint, skin e alpha no blit.
- **Revisor:** Conferido: pSet faz hex() por pixel (organicSprites.js:425), e hex() (color.js:12) faz replace, slice e parseInt sem cache. getWorkGrid zera e redesenha tudo a cada chamada, e sampleSourceWithEyePriority devolve um objeto por pixel. Ghosts pagam o desenho completo para usar só a máscara. Primeiro passo mínimo: um Map string→uint32 dentro de pSet, antes do cache de buffer.

#### AN20 · Lich Form (6 s) não tem nenhuma mudança visual no herói
- **Severidade:** baixo · **Tipo:** gameplay · **Onde:** `src/game/skills.js:5357` · **Esforço:** 1 h · leitura de código · confirmado
- **Evidência:** skills.js:5357 `player.lichFormTimer = 6.0;` vem acompanhado só de `spawnFloatingText(... 'LICH FORM!')`. Não há nenhuma referência a lichFormTimer em renderer.js nem em organicSprites.js.
- **Impacto:** O buff mais forte do Necromante (projéteis perfurantes) não se distingue na tela. O jogador não sabe quando começa nem quando acaba.
- **O que fazer:** Enquanto lichFormTimer > 0, passar `skin: 'shadow'` com skinAlpha 0,35 no ramo player do renderer e anexar uma aura em auraFx com VOID_PAL (o padrão já existe em addTimedPlayerFx), piscando no último 1 s.
- **Revisor:** Conferido: skills.js:5357 só faz o texto flutuante, e lichFormTimer não aparece em renderer, organicSprites nem hud.js. Complemento à evidência: além do pierce (skills.js:5037), a forma dá +25% de dano (skills.js:1322). Na recomendação, lembrar que heroes.js:1476-1482 sobrescreve player.skin a cada update. O tint de Lich precisa entrar ali, com o flash tendo prioridade, ou no renderer como fallback quando d.skin for nulo. SKINS.shadow existe (act.js:107).

#### AN21 · Dois estilos de personagem convivem: a migração proposta no mockup foi feita só nos heróis
- **Severidade:** baixo · **Tipo:** visual · **Onde:** `src/engine/organicSprites.js:109` · **Esforço:** 1 h · leitura de código · ajustado pelo revisor
- **Evidência:** `export const ORGANIC_HERO_IDS = new Set(['knight', 'paladin', 'mage', 'ranger', 'necromancer', 'cleric']);`. O mockups/cleric-variants.html propõe 'Adeus boneco de elipsóides rig.js' para o 'ELENCO COMPLETO', mas NPCs (renderer.js:4993, attachments npc_*) e todos os inimigos seguem no rig: proporção ~1:2,8 e tinta quase preta (#0e0c14, #120d0c…), contra 1:1,4 e #1d1522 nos heróis.
- **Impacto:** Herói 'chibi' de cabeça grande ao lado de NPCs e inimigos altos e finos com outro contorno. A cena parece montada com duas coleções de arte.
- **O que fazer:** Passo barato agora: unificar o ink das paletas do rig (chave k em PALETTE_MAPS e BOSS_PALETTES) para tons quentes próximos de #1d1522. Depois, migrar por tipo (NPCs primeiro, por serem estáticos) reaproveitando drawOrganicHeroToGrid com presets novos.
- **Revisor:** O fato visual procede: ORGANIC_HERO_IDS só lista os 6 heróis, NPCs e inimigos seguem no rig e o ink do rig é quase preto (#0e101a, #120d0c, #0c070a) contra #1d1522 do organic. A atribuição ao mockup está errada: em cleric-variants.html:207-235, 'ELENCO COMPLETO' / 'Todos os Personagens' lista só Guerreiro, Paladino, Mago, Necro e Arqueira, ou seja, o elenco jogável. O mockup não propôs migrar NPCs e inimigos, então não houve migração 'feita pela metade'. É uma lacuna de estilo, não um plano interrompido.

---

<a id="skills"></a>
## Magias e habilidades

O sistema de skills tem bastante conteúdo: 6 heróis com 3 skills cada, 24 maestrias com VFX próprio e sinergias elementais. A implementação e o balanço, porém, estão frágeis. O problema mais grave é um crash reproduzido em Node com o createMonsterManager real. O kit base do Necromante (Hex Sigil + Plague Miasma) espalha `poisoned` com `fx: null` pelo Contágio, e `updateMonsterStatuses` lança TypeError 3,5 s depois, o que para o loop rAF. Quatro exploits foram medidos: worldFx continua causando dano e curando com o jogo pausado (até 273 de dano em 3 s de inventário); o raio de AoE é multiplicado duas vezes (3x Titan AoE leva o hit de 110 para 410 px); leaps atravessam a porta fechada do boss; e o Cleric reflete todo projétil de graça só segurando a defesa. No balanço, em 1 alvo o Necromante faz 2,3x a mediana de DPS e o Knight 0,5x. DoTs não escalam com nenhum upgrade (2x Plague Apothecary deixa a Miasma nos mesmos 350 de DoT), bosses não têm resistência a CC e vários modificadores não fazem nada (`cooldownMult` vira NaN, o +8% do `holy_bow` nunca é aplicado). A maior oportunidade é tirar os números embutidos em ~2.500 linhas de `updatePlayerAction` para tabelas de dados e usar o simulador de rotação, já escrito no scratchpad, como teste de regressão de balanço.

**Pontos fortes (não quebrar):**
- Cada herói tem identidade clara de status e elemento: Mage com burning/frozen/chain, Ranger com bleed/poison, Necro com curse/blight, Cleric com searing. Há sinergias reais: MELT/SHATTER/OVERLOAD em `applyDamageToMonster`, Searing consumido pelo Solar Piercer (+12 por stack) e `cursed` amplificando DoT x1,35.
- Custo e cooldown são cobrados num único ponto atômico (`skills.js:2058-2065`). A entrada é bloqueada com `hp <= 0` em `triggerAction` e com `mode !== 'playing'` em `flushCombatActions`, então nenhuma skill sai morto ou pausado.
- As maestrias nos níveis 5 e 10, com 2 escolhas por tier, trocam a mecânica e o VFX da skill, não só os números. As 24 combinações rodaram 60 s cada no simulador sem nenhum erro (medido).
- O pipeline de dano está centralizado em `applyDamageToMonster` (crit, sinergia, elite shield, postura/stagger, lifesteal, escala de knockback para boss), então a maioria das correções de balanço cabe num lugar só.
- O custo de lógica é baixo: com 20 alvos, cada skill custa em média 0,08-0,61 ms por frame de simulação (medido só a lógica, sem render). Os módulos pixelfx são reaproveitados com paletas (`PAL.fire`, `PAL.poison`, `PAL.gold`), o que mantém a linguagem visual consistente.

<details><summary>Números medidos/calculados</summary>

### Método
Harness Node em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/skills/` que importa os módulos reais. `heroes.js`, `skills.js` e `upgrades.js` são idênticos aos arquivos vivos (`diff -q`). Parâmetros: dt fixo 1/60, alvo golem com 1e7 HP e sem IA, nível 1, sem gear. Casts únicos rodam sem crit (`Math.random=0.999`), nas distâncias {30,50,80,120,170}, e fica o melhor resultado. A rotação usa LCG semeado. **S** = dano em 1 alvo, **P5** = soma num pack de 5 (janela de 6 s, DoT incluído), **S/CD** = S ÷ cooldown. Outlier = acima de 1,5x ou abaixo de 0,6x a mediana do mesmo slot.

Os campos das skills em `heroes.js` são só `id/key/name/cooldown/cost`. Alcance, área, status e VFX estão embutidos no código de `skills.js`.

### Kits base (cast único)
| Herói | Tecla | Skill | CD/custo | S | P5 | S/CD | Status / nota |
|---|---|---|---|---|---|---|---|
| Knight | 3 | Blade Combo | 6.5/24 | 58 | 290 | 8.9 | trava 1,48 s sem invuln |
| Knight | 4 | Dash Strike | 8.2/30 | 26 | 130 | **3.2 (0,35x)** | mobilidade |
| Knight | 5 | Ground Pound | 12.0/42 | 34 | 170 | 2.8 | stun 1,6 s |
| Mage | 3 | Fireball | 5.4/28 | 58 (30 DoT) | 290 | 10.7 | burning |
| Mage | 4 | Frost Nova | 10.2/38 | 22 | 110 | **2.2 (0,24x)** | freeze 1,6 s |
| Mage | 5 | Lightning Call | 12.2/48 | 52 | 260 | 4.3 | chain arc, stun 0,65 s |
| Ranger | 3 | Dagger Flurry | 4.8/25 | 131 (96 DoT) | 655 | **27.3 (3,3x)** | bleeding |
| Ranger | 4 | Arrow Volley | 7.5/32 | 94 | 470 | 12.5 | |
| Ranger | 5 | Starfall Barrage | 11.2/45 | 106 | 530 | **9.5 (2,4x)** | |
| Paladin | 3 | Blessed Hammers | 6.4/30 | 48 | 264 | 7.5 | |
| Paladin | 4 | Consecration | 10.2/38 | 104 | 520 | 10.2 | cura |
| Paladin | 5 | Heaven's Wrath | 12.2/48 | 52 | 260 | 4.3 | VFX holy-smite + smite + feather-burst |
| Necro | 3 | Hex Sigil | 6.6/28 | 18 | 90 | **2.7 (0,33x)** | cursed (setup) |
| Necro | 4 | Plague Miasma | 8.8/38 | 404 (350 DoT) | 2020 | **45.9 (5,0x)** | blighted + poisoned |
| Necro | 5 | Soul Harvest | 11.8/46 | 36 | - | 3.1 | sem stacks |
| Cleric | 3 | Solar Piercer | 6.2/30 | 39 | 195 | 6.3 | consome searing |
| Cleric | 4 | Sanctuary Well | 10.0/40 | 80 | 400 | 8.0 | cura |
| Cleric | 5 | Judgement of Dawn | 12.4/50 | 46 | 230 | 3.7 | |

Medianas de S/CD por tecla: **3 = 8,2**, **4 = 9,1**, **5 = 4,0**.

Ataque básico em dps (mediana 30,9):
- Knight 31
- Mage 30,8
- Ranger 29,3
- Paladin 41,9 (P5 130, cleave)
- **Necro 131 (4,2x)**: 13 direto + 42 de DoT por bolt
- Cleric 30

### Maestrias (cast único: S / P5 / S/CD)
- **Knight:** Holy Smite 38 / - / 3,3; Seismic Tremor 72 / 312 / 6,4; Storm Dash 48 / - / 6,2; Blood Cleave 119 / 595 / 14,2
- **Mage:** Fire Tornado 128 / 640 / 22,1; Meteor Call 80 / 400 / 12,3; Blizzard Vortex 66 / 330 / 6,5 (freeze 3,65 s); Shatter Lance 60 / 300 / 6,4
- **Ranger:** Venom Rain 222 / 1110 / 20,6; Piercing Nova 135 / 627 / 13,2; Shadow Reap 64 / 320 / 10,7; Frost Fangs 107 / 535 / 19,8
- **Paladin:** Orbiting Hammers 112 / 588 / 16,5; Radiant Hammers 123 / 1108 / 19,2 (P5/CD 173); Cathedral 76 / 456 / 6,2; Archangel 165 / 825 / 13,1
- **Necro:** Hex Detonation 97 / 485 / 14,7; Orbiting Death Skulls 435 / 2063 / **55,8**; Void Black Hole 163 / 815 / 13,8; Lich 48 / - / 3,9
- **Cleric:** Constellation 117 / 585 / 18,3 (3x o Solar Piercer à queima-roupa); Twin Prism 92 / - / 14,8; Choir 54 / - / 4,4; Halo Storm 108 / 468 / 8,4

### Rotação de 60 s
Alvo marcado como boss, perseguição, prioridade 5 > 4 > 3 > básico, distâncias {30,70,140}.

| Herói | Base 1 alvo | Base pack5 | CC no boss | Melhor maestria 1 alvo | Melhor maestria pack5 |
|---|---|---|---|---|---|
| Knight | **28,1 (0,50x)** | 133,3 (0,77x) | 13% | **44,2 (0,60x)** | 196,2 (0,74x) |
| Mage | 42,4 (0,76x) | **112,6 (0,65x)** | 27% (43% com Meteor+Blizzard) | 60,0 | 203,5 (0,77x) |
| Ranger | 63,4 | 213,6 | 14% | 82,6 | 324,7 |
| Paladin | 62,9 | **296,6 (1,71x)** | 13% | 83,5 | **470,4 (1,77x)** |
| Necro | **127,2 (2,28x)** | **372,2 (2,15x)** | 0% | **157,5 (2,12x)** | **634,8 (2,39x)** |
| Cleric | 48,7 | 126,4 (0,73x) | 12% | 65,9 | 206,6 |

Medianas: base 55,8 (1 alvo) e 173 (pack); com maestria 74,3 e 265,7.

Maestrias dominadas na rotação:
- **Mage:** Fire Tornado faz +26% em 1 alvo e +46% em pack sobre Meteor.
- **Paladin:** Radiant faz +22% em pack sobre Orbiting.
- **Ranger:** Venom faz +18-22% em 1 alvo e +27-30% em pack sobre Piercing Nova.
- **Necro:** Lich faz +23% em pack sobre Void.
- **Knight:** Holy Smite e Seismic rendem +0-4% de DPS sobre a base.

### Outros números medidos
**Exploits**
- **Pausa** (`main.js:1621`), 3 s com o inventário aberto:

  | Skill | Dano | Cura |
  |---|---|---|
  | Consecration | 273 | +22 HP |
  | Sanctuary Well | 210 | +36 HP |
  | Fire Tornado | 210 | - |
  | Venom Rain | 198 | - |
  | Blizzard | 165 | - |
  | Lightning Call | 156 | - |
  | Plague Miasma | 135 | - |
- **AoE em dobro:** 3x Titan AoE dá `aoeRadiusMult` 1,953. O alcance do hit sobe de 110 para 410 px no Heaven's Wrath e no Judgement (x3,73) e de 50 para 170 px no Lightning Call (x3,40). O canvas lógico é 800x450.
- **Porta fechada do boss** (3 dungeons): Archangel Descent atravessa a 60 fps (z 462 → 294). Dash Strike e Storm Dash atravessam a 20 fps.
- **Defesa segurada** contra 10 flechas de 16: o Cleric perde 0 HP, gasta 0 recurso e devolve 350 de dano. Os outros heróis perdem 30-60 HP e 30-80 de recurso.

**Upgrades e escala**
- 2x Plague Apothecary: DoT da Miasma 350 → 350. Skull Bolt: direto 13 → 19, DoT 42 → 42.
- `player.dmgMult` de 1,0 para 1,6 (DPS em 1 alvo): Knight, Paladin e Cleric x1,60; Mage x1,54; Ranger x1,40; Necro x1,26.
- `ossuary-synergy` e `prism-devotion`: `mods.cooldownMult = NaN` e os CDs não mudam.
- Cleric com `holy_bow` ou `censer`: o básico causa 12 nos dois e `player.dmgMult` fica 1.

**Cancelamentos**
- Blink 0,1 s depois de Fireball, Meteor, Starfall ou Solar Piercer: 0 de dano, custo e CD já gastos.
- Hit 0,2 s depois de Heaven's Wrath ou Frost Nova: 0 de dano, e o CD cheio continua.
- Blade Combo atingido aos 0,3 s: entrega só 21% do dano.

**Recurso e FX**
- **Recurso:** na rotação base de 60 s, sem blink nem defesa, o recurso mínimo foi 13-20 e houve 0 s com skill pronta esperando recurso.
- **FX com 20 alvos em 3 s:** Radiant Hammers cria 663 worldFx (pico de 380, mais 289 FX nos monstros); Sanctuary Well cria 161; Consecration 129; Fire Tornado 128.

**Código**
- 42 funções `start*`.
- 43 ramos `act.id ===` em `updatePlayerAction` (~2.485 linhas, ~1.395 literais numéricos).
- 8 cópias do clamp de cursor, enquanto `resolveTargetedPoint` já existe.
- 13 monkey-patches de `fx.update`.
- 47 checagens `player.id ===`.

### Limites
Não foram medidos o custo de render dos FX no browser, o comportamento contra monstros com IA real (os alvos são golens estáticos), gear, níveis altos e maestrias combinadas com upgrades.

</details>

| ID | Sev. | Título | Onde | Esforço |
|---|---|---|---|---|
| SK1 | crítico | Contágio da Maldição cria `poisoned` com `fx: null` e trava o jogo quando expira | `src/game/monsters.js:2778` | 0.25 h |
| SK2 | alto | worldFx continua causando dano e curando com o jogo pausado | `src/main.js:1624` | 0.25 h |
| SK3 | alto | Necromante tem o dobro do DPS da mediana (Plague Miasma e Skull Bolt) | `src/game/skills.js:5209` | 2 h |
| SK4 | alto | DoTs nunca escalam com upgrades; texto do Plague Apothecary promete o que não entrega | `src/game/skills.js:1312` | 2 h |
| SK5 | alto | Raio de AoE é multiplicado duas vezes (16 skills) | `src/game/skills.js:1584` | 1 h |
| SK6 | alto | Bosses sem resistência a CC: freeze e stun travam a IA do boss | `src/game/skills.js:784` | 1.5 h |
| SK7 | alto | Levar dano cancela a skill sem devolver CD nem custo | `src/game/heroes.js:1512` | 0.5 h |
| SK8 | alto | Leap e dash atravessam a porta fechada do boss | `src/game/skills.js:4971` | 2 h |
| SK9 | médio | Cleric reflete todo projétil de graça só segurando a defesa | `src/game/skills.js:6108` | 0.5 h |
| SK10 | médio | Blink cancela a skill depois de cobrar custo e CD (a defesa respeita `cancelAt`, o blink não) | `src/game/skills.js:1848` | 0.25 h |
| SK11 | médio | Modificadores sem efeito: `cooldownMult` vira NaN e o +8% do `holy_bow` nunca é aplicado | `src/game/upgrades.js:224` | 0.5 h |
| SK12 | médio | Maestrias não retunadas depois do rebalance: escolhas dominadas | `src/game/upgrades.js:283` | 3 h |
| SK14 | médio | Knight é o herói mais fraco em dano em todos os cenários | `src/game/heroes.js:113` | 2 h |
| SK15 | médio | Constellation (maestria do Cleric) acerta 3x o mesmo alvo à queima-roupa | `src/game/skills.js:5498` | 0.5 h |
| SK17 | médio | Radiant Hammers cria centenas de FX por segundo em packs grandes | `src/game/skills.js:2892` | 1.5 h |
| SK19 | médio | `skills.js` com 6.357 linhas: lógica duplicada e números embutidos em vez de tabelas | `src/game/skills.js:3097` | 8 h |
| SKM1 | médio | Skills mirados no cursor não têm alcance máximo (Archangel teleporta por qualquer parede da tela) | `src/game/skills.js:3097` | 1.5 h |
| SK13 | baixo | Outliers de slot: Dagger Flurry e Starfall fortes demais, Frost Nova e Dash Strike fracos demais | `src/game/heroes.js:235` | 1.5 h |
| SK16 | baixo | Projéteis inimigos usam o mesmo VFX e paleta dos do jogador | `src/game/monsters.js:3741` | 1 h |
| SK18 | baixo | O recurso nunca limita a rotação, então o custo das skills não importa | `src/game/heroes.js:1243` | 1 h |
| SK20 | baixo | Necro e Cleric: maestrias e companions divergem do design em `mockups/` | `mockups/necromancer-cleric-data.js:292` | 3 h |
| SK21 | baixo | Holy Smite do Knight copia o VFX dourado e a fantasia do Paladin | `src/game/skills.js:4262` | 1 h |
| SK22 | baixo | Código morto no Seismic Tremor (`void sx; void sz;`) | `src/game/skills.js:4319` | 0.25 h |

#### SK1 · Contágio da Maldição cria `poisoned` com `fx: null` e trava o jogo quando expira
- **Severidade:** crítico · **Tipo:** bug · **Onde:** `src/game/monsters.js:2778` · **Esforço:** 0.25 h · medido · confirmado
- **Evidência:** Na linha 2228: `other.statusesMap.poisoned = other.statusesMap.poisoned || { timer: 3.5, tickTimer: 0.5, stacks: spreadPoison, fx: null };`. Na expiração, linha 2778: `ps.fx.stop?.();` (o `?.` vem depois de `stop`, não de `fx`). Reproduzido em Node com o `createMonsterManager` real dos arquivos vivos: matar um alvo cursed+poisoned com outro a menos de 88 px gera `TypeError: Cannot read properties of null (reading 'stop') at updateMonsterStatuses (monsters.js:2778)` em t=3,52 s. O kit base do Necro (Hex Sigil e depois Plague Miasma) deixa os 3 alvos com `cursed,blighted,poisoned` (medido). O `tick` só reagenda `requestAnimationFrame(tick)` no fim (main.js:1709).
- **Impacto:** Jogando de Necromante, basta matar um monstro amaldiçoado e envenenado perto de outro sem veneno. 3,5 s depois o loop do jogo morre e a tela congela até recarregar a página.
- **O que fazer:** Trocar `ps.fx.stop?.()` por `ps.fx?.stop?.()` em monsters.js:2778 e fazer o mesmo nas outras expirações (`b.fx` :2701, `f.fx` :2714, `s.fx` :2724, `bl.fx` :2751). Rodar de novo `crash_contagion.mjs` no scratchpad para confirmar.
- **Revisor:** Conferi: monsters.js:2228 cria `poisoned` com `fx: null` no contágio; na expiração, :2778 faz `ps.fx.stop?.()`, que lança TypeError. Os ramos de blighted (:2805), cursed (:2815) e searing (:2825) já usam `?.`, então o `poisoned` do contágio é o único caminho que quebra. `applyStatusToMonster` só renova o timer de uma entrada que já existe, então o `fx` continua null. `tick` (main.js:1709-1855) não tem try/catch nem window.onerror, e o `requestAnimationFrame(tick)` está no fim, em main.js:1855 (não 1709). Basta o Necro matar um alvo amaldiçoado e envenenado com outro monstro sem veneno a até 88 px. A correção proposta resolve. Melhor ainda: criar essas entradas com o `SILENT_STATUS_FX` de skills.js, como `applyStatusToMonster` já faz.

#### SK2 · worldFx continua causando dano e curando com o jogo pausado
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/main.js:1624` · **Esforço:** 0.25 h · medido · confirmado
- **Evidência:** O ramo de pausa em main.js:1621-1628 (comentário `// Combat paused during Inventory, NPC Shop/Quest, Stash, World Map...`) ainda roda `wf.fx?.update?.(dt)` em todo `monsterManager.worldFx`, e é nesse `update` que as skills guardam os closures de dano e cura. Medido com 3 s de pausa e a skill ativa: Consecration causou 273 de dano e curou 22 HP; Sanctuary Well 210 de dano e 36 HP; Fire Tornado 210; Venom Rain 198; Blizzard 165 (com freeze); Lightning Call 156; Plague Miasma 135.
- **Impacto:** O jogador lança a AoE e abre o inventário ou o mapa. Os monstros ficam parados levando dano e status enquanto ele se cura, então qualquer luta difícil fica trivial.
- **O que fazer:** Remover o laço de worldFx do ramo de pausa (main.js:1624-1628), congelando os efeitos junto com o resto. Se precisar manter alguma animação, marcar essas entradas com `visualOnly` e atualizar só elas.
- **Revisor:** Conferi: o ramo `mode !== 'playing'` (main.js:1766-1784, não 1621-1628) chama `wf.fx?.update?.(dt)` em todo `worldFx`. As skills injetam dano e cura sobrescrevendo `fx.update`; por exemplo, Lightning Call em skills.js:2680 e Plague Miasma em :5226. Os modos que caem nesse ramo são inventory, npc, stash, map, mouse, menu e select no meio da run. Os DoTs ficam congelados, porque `updateMonsterStatuses` só roda em `monsterManager.update`, mas as zonas continuam batendo. A recomendação é segura: o portal e os floatingTexts são atualizados à parte.

#### SK3 · Necromante tem o dobro do DPS da mediana (Plague Miasma e Skull Bolt)
- **Severidade:** alto · **Tipo:** balance · **Onde:** `src/game/skills.js:5209` · **Esforço:** 2 h · medido · ajustado pelo revisor
- **Evidência:** Rotação de 60 s, base: Necro faz 127,2 em 1 alvo, contra a mediana de 55,8 (2,28x), e 372,2 em pack, contra 173 (2,15x). Com a melhor maestria fica em 157,5 (2,12x) e 634,8 (2,39x). A Plague Miasma (`act.id === 'plague-miasma'`) causa 404 de dano (350 de DoT), com S/CD 45,9, 5x a mediana da tecla 4 (9,1). O básico Skull Bolt soma 131 dps (13 direto + 42 de DoT por bolt), 4,2x a mediana (30,9). A maestria Orbiting Death Skulls tem S/CD 55,8.
- **Impacto:** O Necro passa por tudo sem esforço enquanto os outros heróis parecem fracos. Num coop ou num ranking, a escolha de herói fica óbvia.
- **O que fazer:** Nerfar no ponto de aplicação, não no tick compartilhado: reduzir o statusDuration do blight do Skull Bolt (3,5 → ~1,5 s) e os pulsos ou o poison da Miasma. Fazer isso antes ou junto de SK4 e revalidar a rotação já com o DoT escalando.
- **Revisor:** Os números batem com o código: Skull Bolt causa 13, aplica blight de 3,5 s e cursed (curseMult 1,35), com duration 0,56 e cancelAt 0,42; a Miasma tem CD 8,8 e pulsos de 0,44 s que aplicam blight e poison. Mas os 131 dps do Skull Bolt somam 42 de DoT por bolt como se fosse aditivo. Na prática o blighted é renovado e para em 4 stacks, então o DoT sustentado fica em no máximo ~54/s (27 a cada 0,5 s). Somando ~36/s de dano direto, dá ~90 dps, cerca de 2,9x a mediana. A conclusão (Necro muito acima) continua de pé. O blighted é o mesmo status para a Miasma e o Skull Bolt, então mexer no tick afeta os dois. Aplicar SK4 sem este nerf aumentaria ainda mais o Necro.

#### SK4 · DoTs nunca escalam com upgrades; texto do Plague Apothecary promete o que não entrega
- **Severidade:** alto · **Tipo:** balance · **Onde:** `src/game/skills.js:1312` · **Esforço:** 2 h · medido · confirmado
- **Evidência:** Na linha 1312: `if (!isDot && player && !skipUpgradeScale) {`. dmgMult, spellDamageMult e aoe só valem para dano direto, e os ticks em `updateMonsterStatuses` têm valores fixos (burning 6/0,6 s, poisoned 5×stacks/0,55 s, blighted 5×stacks/0,5 s). O upgrade `plague-apothecary` diz `'+20% Necromancer Spell & Blight damage'`. Medido: com 2x Plague Apothecary o DoT da Miasma continua 350 e o do Skull Bolt continua 42. Com `player.dmgMult` 1,0 → 1,6, o DPS em 1 alvo sobe x1,60 no Knight, Paladin e Cleric, mas só x1,40 no Ranger e x1,26 no Necro.
- **Impacto:** Builds de DoT ficam mortas no fim da run (o Necro, que domina cedo, perde a vantagem com o tempo) e o jogador escolhe upgrades cujo texto mente.
- **O que fazer:** Em `applyStatusToMonster`, gravar no status `mult = player.dmgMult * (mods.spellDamageMult||1)` na hora de aplicar e multiplicar o tick por `st.mult ?? 1` em `updateMonsterStatuses`. Se não for fazer isso, tirar 'Blight damage' das descrições.
- **Revisor:** Conferi skills.js:1312: `if (!isDot && player && !skipUpgradeScale)`. Os ticks em monsters.js:2689, 2736, 2763 e 2790 são fixos, multiplicados só pelo curseMult. A descrição de plague-apothecary (upgrades.js:205) promete 'Spell & Blight damage', mas o apply só mexe em spellDamageMult, que não chega ao DoT. O bônus de 25% do Lich também fica dentro do bloco `!isDot`. Detalhe de implementação: `applyStatusToMonster` não recebe o player. Ele precisa vir via statusOpts (em `applyDamageToMonster` ele é `optPlayer || ctx.player`), e ao renovar o status deve valer `max(mult)`. Combinar com SK3, porque escalar o DoT reforça o Necro.

#### SK5 · Raio de AoE é multiplicado duas vezes (16 skills)
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/game/skills.js:1584` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** `hitMonstersInBox` aplica `const aoeRadMult = hitOpts?.isAoe ? player?.mods?.aoeRadiusMult || 1 : 1;` (linha 1584). Mas 16 chamadas já passam o raio pré-multiplicado e ainda mandam `isAoe: true`, por exemplo `106 * aoeRad, 68 * aoeRad` (4890, 5422, 5694) e `44 * aoeRad` (2690). Medido com 3x Titan AoE (`aoeRadiusMult` 1,953): o alcance do Heaven's Wrath e do Judgement of Dawn foi de 110 para 410 px (x3,73) e o do Lightning Call de 50 para 170 px (x3,40), num canvas de 800 px.
- **Impacto:** Com poucos stacks de Titan AoE, várias skills acertam metade da tela e o VFX não mostra mais a área real do golpe.
- **O que fazer:** Remover o `* aoeRad` dos argumentos de raio dessas 16 chamadas (lista em `aoe_double.mjs` e `grep 'aoeRad,'`) e deixar o fator só dentro de `hitMonstersInBox`. O tamanho do VFX continua usando `aoeRad`.
- **Revisor:** Conferi `hitMonstersInBox` (skills.js:1582-1584), que multiplica o raio quando `isAoe`. Contei 16 chamadas que já passam o raio pré-multiplicado com `isAoe: true`: 2690, 4279, 4890, 4939, 4992, 5085, 5111, 5245 (rX = 78*aoeRad da Miasma), 5400, 5422, 5630, 5694, 5763, 5815, 1698 e 1802. 44 × 1,953² ≈ 168 bate com os ~170 medidos. Na Miasma, o `rX` também alimenta o laço de status (:5233-5241), então lá a correção é passar 78/54 só para o `hitMonstersInBox`. Mesmo sem upgrade, o VFX da Miasma (poolRad limitado a 64, :5214) não bate com a hitbox.

#### SK6 · Bosses sem resistência a CC: freeze e stun travam a IA do boss
- **Severidade:** alto · **Tipo:** gameplay · **Onde:** `src/game/skills.js:784` · **Esforço:** 1.5 h · medido · confirmado
- **Evidência:** O ramo `else if (statusName === 'frozen')` em `applyStatusToMonster` (784) e o de `stunned` (805) não checam `m.isBoss`, embora o pipeline de dano trate bosses à parte (`m.isBoss ? 0.35` de knockback na 1397, stagger na 1424-1426). Em monsters.js:2448, `if (!frozenSolid && !stunned && m.hurtTimer <= 0)` pula a IA. Medido na rotação de 60 s contra alvo boss: o Mage deixa o boss sob CC 27% do tempo, 43% com Meteor+Blizzard (Blizzard congela 3,65 s), Ranger com Frost Fangs 29% e Knight com Storm Dash 30-32%.
- **Impacto:** Lutas de boss com Mage ou kits de controle ficam triviais, porque o boss passa um terço da luta parado e os padrões de ataque mal aparecem.
- **O que fazer:** Em `applyStatusToMonster`, se `m.isBoss`: trocar frozen por chilled (slow) ou multiplicar a duração por 0,3, cortar o stun para 0,3x e dar 5 s de imunidade ao mesmo status depois de cada aplicação (`m.ccImmuneUntil`).
- **Revisor:** Os ramos frozen e stunned de `applyStatusToMonster` (skills.js:784-816) não olham `isBoss` e ainda zeram `m.telegraph` e `m.attackState`, o que cancela o ataque do boss no meio. monsters.js:2448 pula a IA. O stun do contra-ataque de parry (2,2 s, skills.js:6070) também prende o boss. A recomendação é viável: o 'chilled' já existe como frozen com solidTimer <= 0 (monsters.js:2427), então num boss basta criar com solidTimer 0.

#### SK7 · Levar dano cancela a skill sem devolver CD nem custo
- **Severidade:** alto · **Tipo:** gameplay · **Onde:** `src/game/heroes.js:1512` · **Esforço:** 0.5 h · medido · ajustado pelo revisor
- **Evidência:** Em takeDamage: `if (player.action && player.action.id !== 'ground-pound') { player.action = null; }`. O custo e o CD já foram cobrados em skills.js:2064-2065. Medido: um hit aos 0,2 s cancela o Heaven's Wrath (0 de dano, CD de 12,2 s mantido) e a Frost Nova (0 de dano, CD de 10,2 s). O Blade Combo atingido aos 0,3 s entrega 21% do dano e aos 0,9 s entrega 59%; ele trava o jogador 1,48 s sem invulnerabilidade.
- **Impacto:** Qualquer flecha ou projétil no meio do cast queima a ultimate sem efeito nenhum. O jogador perde a skill sem ter errado nada, e os heróis melee são os mais punidos.
- **O que fazer:** Guardar `slotKey` e `cost` na action ao iniciar a skill. No takeDamage, se a action for 'skill' e o efeito ainda não tiver saído (`act.elapsed < act.cancelAt` ou uma flag por skill), devolver o CD e o custo do slot. Super armor só no wind-up das ultimates (tecla 5).
- **Revisor:** Conferi heroes.js:1511-1514. O cancelamento é intencional (comentário 'Cancel grounded non-leap attack when staggered'), e o custo e o CD já foram cobrados em skills.js:2063-2064. Depois do hit há invulnTimer de 0,58 s. O bug real é perder recurso e CD sem efeito nenhum. Dar super armor a toda ação `kind 'skill'` muda o risco do melee: o Blade Combo dura 1,62 s. Além disso, a ação não guarda qual slot a lançou, então `slot.cooldown = 0` precisa de `act.slotKey`.

#### SK8 · Leap e dash atravessam a porta fechada do boss
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/game/skills.js:4971` · **Esforço:** 2 h · medido · confirmado
- **Evidência:** O Archangel Descent interpola a partir do ponto inicial, `const u = clamp(act.elapsed / leapEnd, 0, 1); const pos = clampPosSafe(act.startWx + (act.targetWx - act.startWx) * u, ...)`, e o `clampPosSafe` empurra o jogador para a borda mais próxima do bloqueio. Medido com `createDungeonScene` em crypt_courtyard, frozen_catacombs e storm_sanctum (porta z=[384,448]): o Archangel atravessa a 60 fps (z 462 → 294). O Dash Strike e o Storm Dash (`advanceAlongWorld`, 1627) atravessam a 20 fps (dt máximo 0,05) e ficam bloqueados a 60 fps.
- **Impacto:** Quebra de sequência: o jogador entra na sala do boss sem abrir a porta, e quedas de FPS deixam o Knight atravessar paredes com o dash.
- **O que fazer:** Mover leap e dash a partir da posição atual, em subpassos de no máximo `player.radius` (`const n = Math.ceil(dist / 8)`, chamando `advanceAlongWorld` n vezes por frame). No Archangel, calcular o delta de `u` e aplicar incrementalmente.
- **Revisor:** Conferi skills.js:4971-4978: a posição é interpolada a partir de `startWx` e passada por `clampPosSafe`, que só empurra para a borda mais próxima (dungeons.js:956+). Assim que o ponto interpolado passa do meio do bloqueio, o jogador sai do outro lado, a qualquer FPS. Pior: `startPaladinArchangelDescent` (3063-3071) usa o cursor cru sem alcance máximo, então o salto atravessa qualquer parede visível na tela, não só a porta (ver SKM1). Os dashes avançam `dashDist/4` por frame a dt 0,05 (dashDist 165 dá ~41 px). O blink já tem o padrão certo: subpassos com `isWallBlocked` (skills.js:1885-1900). Reaproveitar.

#### SK9 · Cleric reflete todo projétil de graça só segurando a defesa
- **Severidade:** médio · **Tipo:** balance · **Onde:** `src/game/skills.js:6108` · **Esforço:** 0.5 h · medido · ajustado pelo revisor
- **Evidência:** Na linha 6108: `if ((player.id === 'cleric' || (player.id === 'mage' && hasMirror)) && incomingProj) { const reflected = reflectProjectile(incomingProj, player, ctx, true);`. Não depende de janela de parry nem de custo, e o reflexo vem com `dmgMult` 1,65. Medido com a defesa segurada contra 10 flechas de 16: o Cleric perdeu 0 HP, gastou 0 de recurso, refletiu 10 e devolveu 350 de dano. Mage perdeu 40 HP e 40 de recurso; Ranger 60 HP e 30; Necro 60 HP e 40; Knight 40 HP e 80; Paladin 30 HP e 50.
- **Impacto:** Arqueiros, magos inimigos e projéteis de boss não ameaçam o Cleric; segurar defesa vira uma arma.
- **O que fazer:** Manter o reflexo passivo (é a identidade do herói), mas cobrar Grace por reflexo (~6-8) e usar `dmgMult` 1,0 fora da janela de parry (1,65 só dentro de `parryWindow`). Sem Grace, cair no bloqueio de 75%.
- **Revisor:** O código confere (skills.js:6107-6131): o reflexo sem janela, sem custo e com dmgMult 1,65 vale para todo projétil, inclusive de boss. Só que é o design declarado do Cleric: heroes.js:416 diz 'Hold 75% Holy barrier & reflect'. O bloqueio comum do Cleric cobra 4 de Grace, o reflexo não cobra nada. É excesso de força numa mecânica intencional, não bug; por isso medium.

#### SK10 · Blink cancela a skill depois de cobrar custo e CD (a defesa respeita `cancelAt`, o blink não)
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/skills.js:1848` · **Esforço:** 0.25 h · medido · ajustado pelo revisor
- **Evidência:** O ramo do blink, `if (moveMag > 0.15 && player.blinkCooldown <= 0 && player.resource >= blinkCost) {` (1848), faz `player.action = null` (1851) sem olhar `cancelAt`, enquanto o ramo de entrar em defesa respeita `cancelAt`. Medido com blink 0,1 s depois do cast: Fireball, Meteor Call, Starfall Barrage e Solar Piercer causaram 0 de dano com custo e CD gastos (Starfall ficou com 7,2 s de CD depois de 4 s).
- **Impacto:** Um blink reativo logo depois de lançar a ultimate apaga a skill sem nenhum feedback. Parece bug de input para o jogador.
- **O que fazer:** Copiar exatamente a guarda da defesa no início do ramo do blink: `if (player.action && player.action.kind !== 'atk' && player.action.elapsed < (player.action.cancelAt ?? Infinity)) return false;` (ou devolver CD e custo, como em SK7).
- **Revisor:** Conferi skills.js:1848-1851: o blink faz `player.action = null` sem olhar `cancelAt`, enquanto a defesa (:1966-1972) bloqueia ações não-'atk' antes do `cancelAt`. A guarda proposta, `elapsed < (cancelAt ?? 0)`, também bloquearia o blink durante o básico ('atk'), o que a defesa não faz, e tiraria o blink-cancel do básico.

#### SK11 · Modificadores sem efeito: `cooldownMult` vira NaN e o +8% do `holy_bow` nunca é aplicado
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/upgrades.js:224` · **Esforço:** 0.5 h · medido · confirmado
- **Evidência:** `ossuary-synergy` (224) e `prism-devotion` (256) fazem `mods.cooldownMult *= 0.9`, mas `createDefaultMods` (706-727) não define `cooldownMult`, e `player.cooldownMult` vem só do gear (773). Medido: depois do upgrade, `mods.cooldownMult = NaN` e os CDs continuam [6.6, 8.8, 11.8] no Necro e [6.2, 10, 12.4] no Cleric. Em `holy_bow`, `mods.dmgMult *= 1.08` (821) roda depois de `player.dmgMult = Number(...)` (771). Medido: o básico causa 12 com `holy_bow` e 12 com `censer`, e `player.dmgMult` fica 1.
- **Impacto:** Duas cartas prometem -10% de cooldown e uma stance promete +8% de dano, e nenhuma faz nada. O jogador perde escolhas de build sem saber.
- **O que fazer:** Adicionar `cooldownMult: 1` em `createDefaultMods`, usar `player.cooldownMult = (gear?.cooldownMult ?? 1) * mods.cooldownMult` em :773 e mover o bloco da stance `holy_bow` para antes da linha 771.
- **Revisor:** Conferi upgrades.js:224 e :256 (`mods.cooldownMult *= 0.9`). `createDefaultMods` (706-727) não tem `cooldownMult`, então o valor vira NaN. `player.cooldownMult` (:773) vem só do gear, e `syncSkillStats` (heroes.js:821) lê `player.cooldownMult`. O `mods.dmgMult *= 1.08` do holy_bow (:821) roda depois de `player.dmgMult` ser calculado (:771). A recomendação é correta e não mexe em saves.

#### SK12 · Maestrias não retunadas depois do rebalance: escolhas dominadas
- **Severidade:** médio · **Tipo:** balance · **Onde:** `src/game/upgrades.js:283` · **Esforço:** 3 h · medido · ajustado pelo revisor
- **Evidência:** Os CDs e custos de MASTERY_BRANCHES (por exemplo `meteor-call` 6.5/34, `holy-smite` 11.6/42) não acompanharam o rebalance da base. Medido na rotação de 60 s: - Mage: Fire Tornado faz 60,0 contra 47,5 do Meteor em 1 alvo (+26%) e 203 contra 139 em pack (+46%). - Paladin: Radiant faz 445-470 contra 366-387 do Orbiting em pack (+22%). - Ranger: Venom Rain faz +18-22% em 1 alvo e +27-30% em pack sobre Piercing Nova. - Necro: Lich faz 611-635 contra 491-517 do Void em pack. - Knight: Holy Smite e Seismic rendem 28,2-29,2 contra 28,1 da base (+0-4%).
- **Impacto:** Metade das escolhas dos níveis 5 e 10 é armadilha. O jogador que escolhe pelo tema fica bem mais fraco.
- **O que fazer:** Corrigir primeiro SK5 e SK17 (inflam os números de pack) e só depois retunar as maestrias com a simulação.
- **Revisor:** Os CDs e custos citados conferem (meteor-call 6.5/34 em upgrades.js:293-294, fire tornado 5.8/29, holy-smite 11.6/42). Mas 'não acompanharam o rebalance da base' não tem como ser provado: o projeto não é repositório git e não há histórico. As diferenças vêm de uma simulação contra dummy que ignora utilidade (o tornado é teleguiado, Meteor é mirado) e escala quadrática (a Radiant está inflada por splash N², ver SK17). Os pares desequilibrados são plausíveis, mas a vantagem da Radiant cai depois de corrigir SK17 e SK5.

#### SK14 · Knight é o herói mais fraco em dano em todos os cenários
- **Severidade:** médio · **Tipo:** balance · **Onde:** `src/game/heroes.js:113` · **Esforço:** 2 h · medido · confirmado
- **Evidência:** Rotação de 60 s: 28,1 em 1 alvo (0,50x a mediana de 55,8) e 133,3 em pack (0,77x). Com a melhor maestria, 44,2 (0,60x de 74,3). O básico causa 13 por hit e o Blade Combo (`id: 'blade-combo'`, 6.5/24) causa 58, prende o jogador por 1,48 s e é cancelado por hit (SK7). O HP de 140 não compensa, porque o Paladin tem 145 e quase o dobro de DPS.
- **Impacto:** O herói de entrada parece fraco, e o jogador novo forma uma impressão ruim do combate.
- **O que fazer:** Subir o básico de 13 para 17, o Blade Combo de 58 para 80 com super armor e o Ground Pound de 34 para 50. Meta: 0,85x a 1,0x da mediana na rotação.
- **Revisor:** Os dados conferem: HP do Knight 140 e do Paladin 145 (heroes.js:84 e :267), básico de 13 (skills.js:3394), Blade Combo 12+11+…+24 com duration 1,62 e cancelAt 1,48. A simulação contra dummy não conta o valor do parry (+25 de recurso, stun de 2,2 s, contra-ataque de 18). Mesmo assim, 0,5x a mediana em 1 alvo é baixo.

#### SK15 · Constellation (maestria do Cleric) acerta 3x o mesmo alvo à queima-roupa
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/skills.js:5498` · **Esforço:** 0.5 h · medido · ajustado pelo revisor
- **Evidência:** `const angles = act.variant === 'constellation' ? [fxAngle - 0.24, fxAngle, fxAngle + 0.24] : [fxAngle];` chama `sweepPiercerLine` por ângulo, cada um com seu hitSet. Medido: a Constellation causa 117 em 1 alvo, exatamente 3x os 39 do Solar Piercer. Em P5 fica 585.
- **Impacto:** O leque, que devia cobrir área, vira triplo dano em 1 alvo ao lado do jogador e premia ficar colado no boss.
- **O que fazer:** Criar `const hitIds = new Set()` antes de `for (const ang of angles)`, passar como parâmetro para `sweepPiercerLine` e pular os monstros que já estão no Set (adicionar ao acertar).
- **Revisor:** O triplo hit é real, mas a evidência está errada: `sweepPiercerLine` (skills.js:5528-5580) não usa nenhum hitSet, é só um teste geométrico por linha. As três linhas (±0,24 rad, meia-largura 24 + raio) se sobrepõem até ~140 px (34/sin 0,24) de um alcance de 240, então não é só à queima-roupa: vale para mais da metade do alcance. 34 × 1,15 (holy_bow) = 39 bate com o medido. Só a primeira linha consome o searing.

#### SK17 · Radiant Hammers cria centenas de FX por segundo em packs grandes
- **Severidade:** médio · **Tipo:** performance · **Onde:** `src/game/skills.js:2892` · **Esforço:** 1.5 h · medido · ajustado pelo revisor
- **Evidência:** `if (variant === 'radiant') {` dispara impactos por alvo a cada pulso. Medido com 20 alvos em 3 s: 663 worldFx criados, pico de 380 worldFx simultâneos mais 289 FX nos monstros. Para comparar: Sanctuary Well 161, Consecration 129, Fire Tornado 128. A CPU de lógica ficou em 0,61 ms por frame em média; o render não foi medido.
- **Impacto:** Em ondas grandes, a tela vira um borrão de luz que esconde telegraphs inimigos, e o render de ~670 efeitos simultâneos pode derrubar o FPS.
- **O que fazer:** Limitar o splash a 1 por martelo por intervalo: um `lastSplashAt` por projétil e um Set compartilhado, para cada monstro levar no máximo 1 splash por intervalo. Isso corrige o dano e o número de FX de uma vez.
- **Revisor:** Conferi skills.js:2892-2911. A causa raiz é que cada hit primário do martelo (por monstro, a cada 0,48 s) dispara um splash `hitMonstersInBox` sem hitSet. Com k monstros juntos, isso vira k hits primários × k splashes = O(k²) hits por passada, e cada hit não-DoT gera worldFx (hitSpark/crit) e um hitFlash no monstro. Explica as centenas de FX e também infla o dano em pack (a Radiant em SK12). Limitar só o VFX deixaria o dano N² intacto.

#### SK19 · `skills.js` com 6.357 linhas: lógica duplicada e números embutidos em vez de tabelas
- **Severidade:** médio · **Tipo:** code-quality · **Onde:** `src/game/skills.js:3097` · **Esforço:** 8 h · medido · confirmado
- **Evidência:** `function resolveTargetedPoint(player, input, ctx, ...)` (3097) existe, mas Knight, Mage, Ranger e Paladin repetem o clamp de cursor em 8 lugares (`const useCursor = rawAim &&`). Há 42 funções `start*` e 43 ramos `if (act.id === '...')` em `updatePlayerAction` (~2.485 linhas com ~1.395 literais numéricos). Também há 13 monkey-patches de `fx.update` para injetar dano e 47 checagens `player.id === '...'`. As definições em heroes.js trazem só `{id,key,name,cooldown,cost}`.
- **Impacto:** Cada ajuste de balanço exige achar um número dentro de um closure. Bugs como SK5 e SK15 surgem de copiar e colar, e não há como testar o balanço por dados.
- **O que fazer:** Passo 1 (1 h): trocar as 8 cópias por `resolveTargetedPoint`. Passo 2: mover dano, raio, status e duração de cada skill para os objetos de skill em `HEROES` e `MASTERY_BRANCHES` e ler `slot.def.dmg` nos `start*`/update, um herói por vez. Passo 3: usar `sim_skills.mjs` como teste de regressão.
- **Revisor:** As contagens conferem quase todas: 43 `if (act.id === '...')`, 43 `function start*`, 47 checagens `player.id === '...'` e 13 sobrescritas de `.update = (`. As cópias do clamp de cursor são 7 (2197, 2260, 2291, 2425, 3006, 3035, 3066); a linha 3100 é o próprio `resolveTargetedPoint`. O passo 2 (mover tudo para tabelas) é um refactor grande sem testes; fazer um herói por vez, com checkpoint.

#### SKM1 · Skills mirados no cursor não têm alcance máximo (Archangel teleporta por qualquer parede da tela)
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/skills.js:3097` · **Esforço:** 1.5 h · leitura de código · achado pelo revisor
- **Evidência:** `resolveTargetedPoint` (3097-3106) e as 7 cópias (2197, 2260, 2291, 2425, 3006, 3035, 3066) usam `useCursor ? rawAim.wx : ...` sem limitar a distância. O `maxRange` de `findBestAimPoint` (260-360) só vale sem cursor. `input.getAimWorld` (input.js:423-434) devolve qualquer ponto do canvas. Em `startPaladinArchangelDescent` (3063-3071) o alvo é o cursor cru, e com a interpolação absoluta de SK8 o salto vai a qualquer ponto visível.
- **Impacto:** O Paladin com Archangel salta por cima de qualquer parede ou sala que esteja na tela, e AoEs mirados (Meteor, Starfall, Heaven's Wrath) podem ser lançados na borda da tela, longe de qualquer risco.
- **O que fazer:** Em `resolveTargetedPoint` (e nas 7 cópias, ou trocando-as pelo helper), limitar o vetor jogador→cursor ao `maxRange` já passado para `findBestAimPoint` antes do `clampPosSafe`. No Archangel, usar o mesmo limite (~260) e mover em subpassos (SK8).

#### SK13 · Outliers de slot: Dagger Flurry e Starfall fortes demais, Frost Nova e Dash Strike fracos demais
- **Severidade:** baixo · **Tipo:** balance · **Onde:** `src/game/heroes.js:235` · **Esforço:** 1.5 h · medido · ajustado pelo revisor
- **Evidência:** S/CD em cast único: - Tecla 3 (mediana 8,2): Dagger Flurry 27,3 (3,3x), com 131 de dano, 96 dele de bleed. - Tecla 5 (mediana 4,0): Starfall 9,5 (2,4x). - Tecla 4 (mediana 9,1): Frost Nova 2,2 (0,24x, 22 de dano) e Dash Strike 3,2 (0,35x, 26 de dano).
- **Impacto:** O Ranger ganha dano demais com skills baratas, e o Mage e o Knight têm botões que quase não causam dano.
- **O que fazer:** Dagger Flurry: CD 4,8 → ~6. Frost Nova: só subir o dano depois de aplicar a resistência de boss de SK6. Dash Strike: avaliar junto com SK14.
- **Revisor:** Os números conferem: Frost Nova causa 22 (skills.js:3765), Dagger Flurry 10+10+15 com bleed de 4 s (3 stacks × 4 a cada 0,5 s = 96) e CD 4,8. Mas o S/CD de um cast isolado engana. O bleed de 96 do Flurry se sobrepõe ao bleed de outras skills do Ranger (Arrow Volley aplica bleeding, limite de 3 stacks). Frost Nova e Dash Strike são utilidade (freeze em área, mobilidade). Subir o dano da Frost Nova mantendo o freeze contradiz SK6, que já acha o freeze forte demais em boss.

#### SK16 · Projéteis inimigos usam o mesmo VFX e paleta dos do jogador
- **Severidade:** baixo · **Tipo:** visual · **Onde:** `src/game/monsters.js:3741` · **Esforço:** 1 h · leitura de código · ajustado pelo revisor
- **Evidência:** O arqueiro inimigo usa `const fx = createFx(arrowMod, { x: 0, y: 0, flip, angle, seed: mSeed() });` sem paleta, igual à flecha do Ranger em skills.js:3815 (`mod: arrowMod, modOpts: { speed: 210, light: 0.36 }`). A fireball inimiga usa `createFx(fireballMod, ...)` (monsters.js:3820, 3877, 4115) com a paleta padrão, igual à Fireball do Mage (`mod: fireballMod, modOpts: { radius: 5, speed: 140, light: 0.38 }`, skills.js:3721).
- **Impacto:** Numa luta cheia, o jogador não sabe distinguir o que deve desviar do que é seu, e a leitura do combate fica ruim.
- **O que fazer:** Passar uma paleta inimiga só em `executeArcherShot` (:3741) e em `executeCultistSpell` (:4115).
- **Revisor:** Só dois dos quatro casos citados se confirmam. O arqueiro (monsters.js:3741) usa o `arrowMod` sem paleta, igual à flecha do Ranger, e o cultista (`executeCultistSpell`, :4115) usa o `fireballMod` sem paleta, igual à Fireball do Mage. Já a fireball do summoner (:3820) usa `PAL.arcane`, e `spawnBossProjectile` (:3877) recebe `pal` (por exemplo PAL.volt). Então o problema só existe para Ranger contra arqueiros e Mage contra cultistas.

#### SK18 · O recurso nunca limita a rotação, então o custo das skills não importa
- **Severidade:** baixo · **Tipo:** balance · **Onde:** `src/game/heroes.js:1243` · **Esforço:** 1 h · medido · ajustado pelo revisor
- **Evidência:** Regen: `const regenRate = baseRegen * (player.mods?.resourceRegenMult || 1);` (1243), mais `+ 18 * dt` (1252). Medido na rotação base de 60 s, sem blink nem defesa: o recurso mínimo foi de 13 a 20 nos 6 heróis, com 0 s em que alguma skill estava pronta e faltava recurso.
- **Impacto:** Os upgrades de regen e de redução de custo não têm efeito prático, e o custo exibido na HUD é só decoração. O único limite real é o cooldown.
- **O que fazer:** Antes de mexer em números, rodar de novo a simulação com blink, bloqueio e uns 30% de básicos errados. Só reduzir a regen se o tempo esperando recurso continuar ~0.
- **Revisor:** A evidência está errada em parte: o `+ 18 * dt` (heroes.js:1252) é a regen da fogueira, não do combate. A regen base é de 7 a 8,5/s, e o custo por segundo das skills passa disso (Knight ~10,9/s, Mage ~12,9/s). Quem fecha a conta é o reembolso por hit dos básicos (`manaRefundOnHit` 4-6, mais +3/+4 em skills.js:1056-1084), sempre acertando o dummy. A simulação também excluiu blink (10-12) e bloqueio (4 por hit), os outros gastos de recurso. Na luta real o recurso pesa mais do que o medido.

#### SK20 · Necro e Cleric: maestrias e companions divergem do design em `mockups/`
- **Severidade:** baixo · **Tipo:** content · **Onde:** `mockups/necromancer-cleric-data.js:292` · **Esforço:** 3 h · leitura de código · confirmado
- **Evidência:** Comparando o mockup com o código: - Lich (`lich-reaper-form`): o mockup promete teleporte, +25% de DoT e +15% de velocidade; o código dá só +25% de dano não-DoT e pierce. - Hex Detonation: o mockup exige 3+ stacks; o código sempre detona. - Orbiting Skulls: 8 s no mockup, 5 s no código. - Black Hole: 2,8 s no mockup, 2,2 s no código. - Choir: 'purificar debuffs' não está implementado. - Raven: cadência 7,5 s → 14,5 s, dano 4 → 2. - Dove: +6 HP → +4 HP e sem Searing.
- **Impacto:** A fantasia das maestrias de nível 10 (Lich e Choir) não aparece em jogo, e Lich mede S/CD 3,9 e Choir 4,4, as mais baixas da tabela.
- **O que fazer:** Decidir caso a caso. O mais barato que entrega a fantasia: o Choir limpa os status negativos do jogador (`player.statuses = {}`), o Lich soma +25% de DoT junto com SK4 e a Hex Detonation exige 3 stacks com dano maior. No resto, atualizar o mockup para os números do código.
- **Revisor:** Conferi o mockup (necromancer-cleric-data.js:288-296): o Lich promete teleporte, +25% de DoT e +15% de velocidade, e o Black Hole 2,8 s. No código, o bônus de 25% do Lich fica no bloco `!isDot` (skills.js:1322), o lichFormTimer é 6 s (:5357), o pierce está só no Skull Bolt e não há velocidade nem teleporte. O Black Hole termina com `age >= 2.2` (:5445). Não conferi um a um Raven, Dove, Choir e Orbiting.

#### SK21 · Holy Smite do Knight copia o VFX dourado e a fantasia do Paladin
- **Severidade:** baixo · **Tipo:** gameplay · **Onde:** `src/game/skills.js:4262` · **Esforço:** 1 h · leitura de código · confirmado
- **Evidência:** `// Knight Tier 5A: Holy Smite (+28 HP heal)` usa `spawnWorldFx(ctx, smiteMod, ..., { palette: PAL.gold })`, o mesmo módulo e paleta do Heaven's Wrath do Paladin (comentário em 4874: `moves/holy-smite + holy/smite + holy/feather-burst`). Em DPS, rende +0-4% sobre a base do Knight (rotação medida).
- **Impacto:** Knight e Paladin ficam visualmente parecidos no tier 5, e a maestria não dá ao Knight nem identidade nem poder.
- **O que fazer:** Dar ao Holy Smite uma paleta ou módulo marcial (por exemplo `PAL.steel` com o `ground-crack` do Seismic) ou trocar o tema por um golpe de 'Valor' que dá escudo em vez de cura.
- **Revisor:** skills.js:4267 usa `smiteMod` com `PAL.gold`, o mesmo módulo e paleta do Heaven's Wrath (:4881). O Cleric também usa `smiteMod` (:5684, :5805), então três heróis dividem esse VFX.

#### SK22 · Código morto no Seismic Tremor (`void sx; void sz;`)
- **Severidade:** baixo · **Tipo:** code-quality · **Onde:** `src/game/skills.js:4319` · **Esforço:** 0.25 h · leitura de código · confirmado
- **Evidência:** Na linha 4319, `const sx = act.targetWx ?? ...` e `sz` são calculados e logo descartados com `void sx; void sz;`. A origem do tremor ignora o ponto mirado.
- **Impacto:** Indica uma intenção de design abandonada (tremor no cursor) e confunde quem fizer manutenção.
- **O que fazer:** Remover as duas variáveis, ou usar `sx` e `sz` como centro do tremor se a ideia era lançar no cursor.
- **Revisor:** skills.js:4317-4319: `sx` e `sz` são calculados e descartados com `void`. Os spikes usam `px` e `pz`, a partir da posição do jogador.

---

<a id="progression"></a>
## Progressão e economia

A progressão tem uma boa base: curva de XP suave, drafts em fila, masteries em L5/L10 que trocam a skill de verdade, além de fuse e enchant determinísticos. Mas ela está minada por bugs que fazem o jogador perder progresso de forma permanente e por exploits que quebram a economia. Os piores casos: um draft de upgrade ou mastery aberto some ao recarregar a página. Trocar de herói com Tab herda masteries e upgrades de outra classe e ainda cura 100% e zera os cooldowns. A tecla R respawna todos os acampamentos sem cooldown, o que dá farm infinito de elites com item rare+ e núcleo garantidos. Um JSON corrompido ou estouro de quota apaga o save sem avisar. No loot, o atalho `0.12*t` deixa 52,6% dos drops comuns lendários em Torment III, e cada herói só usa 4-5 lendários de stats fixos, então a caça a item acaba em poucas horas. As recompensas não sobem com a dificuldade: o XP por HP cai de 0,033 para 0,025 nas zonas difíceis e 19% em T3, e boss dá XP fixo. Por isso a zona mais fácil é sempre o melhor farm. O nível praticamente não dá poder (0% de dano, +8 HP), o pool de upgrades esgota por volta do 23º pick e o poder vem do ouro (gear BiS ×2,3 vezes ferreiro ×2,2). Os sinks de ouro acabam em cerca de 60 min. A maior oportunidade é barata: persistir drafts, limpar herança entre heróis, colocar cooldown no R e trocar o atalho de lendário por pesos já resolvem os problemas mais graves. Depois disso, fazer XP, ouro e loot escalarem com a zona e o torment dá ao jogador motivo para avançar.

**Pontos fortes (não quebrar):**
- Sanitização defensiva em todo carregamento (storage.js: sanitizeCampaignRun, clampTorment, sanitizeMaterials, normalizeQuestState): campos malformados não derrubam o jogo, só voltam ao padrão.
- Curva de XP suave e legível (`100 + 65(l-1) + 4(l-1)^2`, upgrades.js:701). O level-up cura 20% de HP e 35% de recurso, e a fila de drafts com o badge '+N QUEUED' (main.js openUpgradeDraft) dá um bom ritmo de recompensa.
- As masteries de L5/L10 trazem duas ramificações reais por herói e trocam o comportamento da skill pelo dispatch em `activeId` (skills.js:2067-2110). É o ponto mais forte da progressão.
- Fuse 3→1 com raridade garantida e filtro por herói (inventory.js:1731) e enchant reversível que desfaz o delta anterior (inventory.js:1628-1638): sinks determinísticos que dão ao jogador controle sobre o RNG.
- O peso do draft favorece cartas do herói (+0.28) e cartas novas (+0.16) (upgrades.js:904-912). Medido: 58% de chance de carta do herói no 1º draft (81% para necro/clérigo, que têm 2 cartas próprias).
- Save no beforeunload, autosave a cada 3s e persistência imediata em stash/fuse/compra: um reload não rerrola Mystery Box nem fuse (o resultado já está salvo).

<details><summary>Números medidos/calculados</summary>

> Aviso: `monsters.js`, `inventory.js` e `hud.js` estavam sendo editados durante a auditoria. Entre 08:39 e 08:43 o HP dos inimigos subiu cerca de 2,3× e o XP por kill caiu cerca de 45%. Os números abaixo refletem o código de 08:47 (snapshot em `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/progression/snap2`). Scripts: `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/progression/metrics.mjs` e `storage_probe.mjs`, que importam os módulos reais do jogo no Node.

### XP por nível (função real `xpRequiredForLevel`)
| Nível | XP p/ próximo | XP acumulado |
|---|---|---|
| 1 | 100 | 100 |
| 5 | 424 | 1.270 |
| 10 | 1.009 | 5.065 |
| 15 | 1.794 | 12.385 |
| 20 | 2.779 | 24.230 |
| 25 | 3.964 | 41.600 |
| 30 | 5.349 | 65.495 |

### Renda por loop de zona (modelo: DPS 32 × multiplicador de poder, 25 s de caminhada, loop = max(respawn, kill+caminhada))
| Zona | HP total T0 | XP/loop | XP/HP | XP/min (×1 / ×2 / ×4) | Ouro/min só moedas (×1) | Ouro/min com salvage (×1 / ×4) |
|---|---|---|---|---|---|---|
| Emerald (1-4) | 2.990 | 100 | 0,0334 | 51 / 84 / 124 | 44 | 93 / 227 |
| Ashen (5-8) | 3.567 | 107 | 0,0300 | 47 / 80 / 121 | 45 | 85 / 218 |
| Frostwatch (9-12) | 4.578 | 123 | 0,0269 | 44 / 76 / 121 | 42 | 74 / 206 |
| Dunas (12-15) | 5.319 | 143 | 0,0269 | 45 / 79 / 129 | 43 | 86 / 248 |
| Mire (15-18) | 6.522 | 163 | 0,0250 | 43 / 77 / 129 | 42 | 92 / 278 |
| Storm (13-16) | 7.249 | 186 | 0,0257 | 44 / 81 / 137 | 42 | 88 / 273 |
| Emerald **T3** | 7.027 | 189 | 0,0269 (−19%) | 46 / 84 / 142 | 40 | 113 / 344 |

Tempo estimado até cada nível (modelo, poder +9%/nível): **L5 ≈ 13 min · L10 ≈ 56 min · L15 ≈ 136 min · L20 ≈ 254 min · L25 ≈ 404 min · L30 ≈ 591 min**. Cada nível depois do L20 leva 25-40 min de farm e dá só +8 HP. O pool de upgrades esgota por volta do pick 23-25 (≈ L23).

### Sinks de ouro × minutos de jogo (renda de ~93 / 129 / 278 g/min com salvage)
| Compra | Custo | Minutos |
|---|---|---|
| Ferreiro rank 1 → 10 (por trilha) | 50, 95 … 455 (2.525 g) | 0,5 → 1,6-3,5 por rank |
| Ferreiro 3 trilhas completas | 7.575 g + 21 materiais/trilha | ≈ 59 min a 129 g/min |
| Enchant | 80 g + 1 núcleo | 0,6 min de ouro; núcleo = 1,4-2,8 min (0,36-0,72/min), ou 0,2-0,6 min com farm na tecla R |
| Fuse 3→1 | 60 g | 0,5 min |
| Mystery Box | 120 g (VE de venda 62 g; 9,8% lendário) | 0,9 min; 1 lendário esperado = 1.224 g ≈ 9,5 min |
| Poção HP | 40 g, ou 15 g + 1 gel → 2 poções (7,5 g cada) | a opção de 40 g é dominada |
| Total das 4 quests | +1.060 g / +820 XP | ≈ 11 min de farm |

### Raridade de drop (Monte Carlo de 200 mil rolagens com `rollLootItem`, knight)
| Torment | Drop normal C/R/E/L | Elite (rare+) R/E/L | Boss (epic+) E/L |
|---|---|---|---|
| T0 | 52 / 30 / 14 / **4,0%** | 59 / 31 / **9,8%** | 78 / 22% |
| T1 | 39 / 22 / 15 / **24%** | 41 / 30 / 30% | 60 / 40% |
| T3 | 22 / 12 / 13 / **52,6%** | 21 / 23 / 56% | 31 / 69% |
Lendários usáveis por herói: 4 de 11 (knight, mage, ranger, paladin) e 5 de 11 (necro, clérigo). Só existe 1 runa lendária (Astral Heartstone), dada pela quest 4. Baú de masmorra sem heroId: só **33,1%** dos épicos servem ao knight. Lendários por hora: 2,7-4,8 (T0, ×1) até 43-68 (T3, ×4). Farm de elite com a tecla R (Grove Warlock, T0): 1,8-5,2 itens rare+ e núcleos por minuto, 10-31 lendários por hora.

### Crescimento do inimigo × poder do jogador
| Zona | HP médio/mob T0 (×EC) | damageMult normal-elite | HP médio T3 (×EC) |
|---|---|---|---|
| Emerald | 498 (1,0) | 1,0-1,52 | 2,35 |
| Ashen | 713 (1,43) | 1,25-1,71 | 3,37 |
| Frostwatch | 916 (1,84) | 1,45-1,95 | 4,32 |
| Dunas | 1.330 (2,67) | 1,6-2,26 | 6,27 |
| Mire | 1.631 (3,27) | 1,7-2,32 | 7,69 |
| Storm | 1.812 (3,64) | 1,75-2,32 (T3 elite: 4,41) | 8,55 |

| Fonte de poder (knight) | Dano | Sobrevivência |
|---|---|---|
| Níveis 1→30 | **×1,00** | +232 HP |
| Upgrades (cap de 25 stacks) | ×1,49 melee, ×1,73 AoE, crit +12,6% VE | +105 HP |
| Gear BiS lendário | ×2,31 | +140 HP, 24% de mitigação |
| Ferreiro 10/10/10 | ×2,2 (total com gear ×5,07) | +200 HP, +40% de mitigação, CD no teto de 0,45 |
| Enchant ×4 | ≈ ×1,29 | — |
**Total ≈ ×9,7 de dano e EHP 140 → ~2.270 (×16)**, contra HP ×8,55 e dano ×4,41 do inimigo em T3. O dano do jogador só alcança o T3 com BiS e ferreiro no máximo. Já a sobrevivência passa o dano inimigo com folga de 3-4×, então o T3 deixa de ter risco no fim do jogo. No meio do jogo (L10-16) a única fonte real de poder é ouro e gear.

### Upgrades (simulação com `rollUpgradeChoices` real, 2.000 runs)
- Cap de stacks: 25 (knight, mage, ranger, paladin) e 27 (necro, clérigo). A partir do pick ~23,4 aparecem cartas já maxadas. Em 40 drafts, 15 picks são mortos.
- Um crit de +12% com multiplicador ×1,35 vale +4,2% de DPS, contra +22% do Crimson Tempest.
- `ossuary-synergy` gera `mods.cooldownMult = NaN` e `player.cooldownMult = 1`. Clérigo em holy_bow: `mods.dmgMult = 1.08`, mas `player.dmgMult = 1`.

### Save (probe com localStorage simulado)
- O save de campanha tem 12,1 KB (8,3 KB são itens e 2,1 KB são descrições de upgrade duplicadas) e é gravado até 2× a cada 3 s.
- JSON corrompido faz `loadCampaignRun()` retornar `null`.
- Com quota estourada, `saveCampaignRun` devolve um snapshot como se tivesse salvo, mas o disco continua no nível 22.
- Um save sem `xpToNext` no nível 15 carrega com xpToNext = 80 (o certo seria 1.794).
- Um save com version 99 carrega como 1. Itens mantêm os bonuses salvos (dmgMult 3,0 contra 1,25 do template).

</details>

| ID | Sev. | Título | Onde | Esforço |
|---|---|---|---|---|
| PG1 | alto | Draft de upgrade/mastery aberto é perdido para sempre ao recarregar ou fechar a aba | `src/main.js:394` | 1.5 h |
| PG2 | alto | Trocar de herói no meio da run herda masteries e upgrades da classe anterior e bloqueia as masteries da nova | `src/main.js:814` | 2 h |
| PG4 | alto | Tab → escolher herói (até o mesmo) cura 100%, enche o recurso, zera os cooldowns e funciona até morto | `src/main.js:825` | 1 h |
| PG5 | alto | Tecla R respawna todos os acampamentos na hora: farm infinito de elites com rare+ e núcleo garantidos | `src/main.js:449` | 0.5 h |
| PG6 | alto | Em Torment o lendário vira o drop mais comum (52,6% em T3), e cada herói só tem 4-5 lendários de stats fixos | `src/game/inventory.js:691` | 1.5 h |
| PGM1 | alto | Trocar de herói com a mochila cheia vende automaticamente o gear de classe equipado (inclusive lendário) | `src/main.js:850` | 1 h |
| PGM2 | alto | Abrir a seleção de herói com um draft pendente descarta o draft e a fila, inclusive a mastery de L5/L10 | `src/main.js:815` | 1 h |
| PG3 | médio | Save corrompido ou quota estourada vira perda silenciosa de progresso, e 'Novo Jogo' apaga o que restou | `src/game/storage.js:564` | 1.5 h |
| PG7 | médio | Recompensa de quest (incluindo a runa lendária) e Mystery Box são vendidas automaticamente com a mochila cheia | `src/game/inventory.js:1471` | 1 h |
| PG8 | médio | Recompensas não acompanham a dificuldade: zonas difíceis, Torment e bosses dão menos XP/ouro por esforço e o mesmo loot | `src/game/monsters.js:2333` | 1.5 h |
| PG9 | médio | Pool de upgrades esgota por volta do pick 23 e depois o draft oferece cartas maxadas sem nenhum indicador na UI | `src/game/upgrades.js:900` | 2 h |
| PG10 | médio | 5 itens anunciam +SOUL/+GRACE que nunca é aplicado (maxResource descartado) | `src/game/inventory.js:96` | 0.5 h |
| PG11 | médio | Upgrades com efeito morto: '-10% cooldowns' vira NaN e o +8% de dano do clérigo em holy_bow é aplicado tarde demais | `src/game/upgrades.js:773` | 0.5 h |
| PG12 | médio | DoTs e procs de valor fixo não escalam com gear, upgrades ou torment e viram cartas mortas no meio do jogo | `src/game/skills.js:1312` | 1.5 h |
| PG13 | médio | Poder vem do ouro, não do nível, e os sinks de ouro acabam em cerca de 1 h | `src/game/inventory.js:794` | 2 h |
| PG14 | médio | Mitigação aditiva do Fortify deixa o Torment III sem risco no endgame | `src/game/inventory.js:797` | 1 h |
| PG15 | médio | Boss Rush só é bloqueado no botão do HUD: o santuário funciona desde o L1, e cada repetição dá 2 lendários e um draft | `src/world/sceneManager.js:643` | 0.5 h |
| PG16 | médio | Torment libera I-III de uma vez, nova campanha herda o tier atual e morrer não custa nada | `src/world/sceneManager.js:150` | 1.5 h |
| PG17 | médio | Save sem migração: stats de item ficam congelados, a versão nunca é checada e o xpToNext tem fallback errado | `src/game/storage.js:473` | 1.5 h |
| PG18 | médio | Baú de masmorra rola gear de qualquer classe: só 33% dos épicos servem ao herói | `src/world/sceneManager.js:463` | 0.25 h |
| PG19 | médio | Meta de longo prazo fraca: um slot de campanha, stash de conta sem requisito de nível e só 4 quests | `src/game/storage.js:5` | 4 h |
| PG20 | baixo | Alquimista: poção de 40 g é dominada pelo brew (7,5 g por poção) e a cura fixa de 65 perde relevância | `src/game/inventory.js:1011` | 0.5 h |
| PG21 | baixo | Crit de ×1,35 torna as cartas de crit fracas, e a raridade das cartas é só cosmética | `src/game/skills.js:1359` | 0.5 h |
| PG22 | baixo | Persistência excessiva: persistRunStats roda todo frame e o save completo é gravado 2× a cada 3 s | `src/main.js:1696` | 0.5 h |

#### PG1 · Draft de upgrade/mastery aberto é perdido para sempre ao recarregar ou fechar a aba
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/main.js:394` · **Esforço:** 1.5 h · leitura de código · confirmado
- **Evidência:** main.js:393-395 `onLevelUpDraft(level) { persistRunStats({ force: true }); openUpgradeDraft({ reason: 'levelup', level }); }`: salva ANTES de rolar as cartas, e o draft não entra no snapshot. continueSavedRun (main.js:885-886) faz `activeDraft = null; pendingDrafts.length = 0;`. As masteries só são oferecidas ao cruzar L5/L10: upgrades.js:1049 `if ((lvl === 5 || lvl === 10) && !player.masteries?.[lvl])` dentro do loop `prevLevel+1..level`.
- **Impacto:** Se o jogador fechar o jogo, recarregar ou o navegador cair com um draft na tela, ele volta no nível novo sem o upgrade. Se era o draft de L5/L10, perde a evolução de skill daquela run para sempre, porque ela não é reoferecida.
- **O que fazer:** 1) Em buildCampaignSnapshot (main.js:152), salvar `pendingDrafts: [activeDraft, ...pendingDrafts].filter(Boolean).map(d => ({ reason: d.reason, level: d.level, isMastery: d.isMastery, dungeonId: d.dungeonId }))` e deixar o campo passar em sanitizeCampaignRun. 2) Em continueSavedRun, depois de `restoreRunData`, reabrir cada um com openUpgradeDraft. 3) Rede de segurança: se `player.level >= 5 && !player.masteries[5]` (idem para 10), enfileirar o draft de mastery.
- **Revisor:** Conferido. onLevelUpDraft e onMasteryDraft chamam persistRunStats({force:true}) antes de openUpgradeDraft (hoje em main.js:394-402, porque o arquivo foi editado durante a revisão e as linhas andaram ~+5 a +150). buildCampaignSnapshot não grava activeDraft nem pendingDrafts. continueSavedRun zera os dois (main.js:918-919). O beforeunload salva o nível novo sem o draft. A mastery só é oferecida dentro do loop prevLevel+1..level (upgrades.js:1048-1054), então nunca volta. Agravante não citado: o draft é um 'upgrade dock' que não pausa o jogo (mode continua 'playing'), então pode ficar aberto por minutos, o que alarga a janela de perda. A recomendação é sólida.

#### PG2 · Trocar de herói no meio da run herda masteries e upgrades da classe anterior e bloqueia as masteries da nova
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/main.js:814` · **Esforço:** 2 h · leitura de código · confirmado
- **Evidência:** main.js:807-814 `const prevRun = prevPlayer.exportRunData(); ... player.restoreRunData(prevRun);` (só o weaponStance é descartado). heroes.js:1128 `player.masteries = data.masteries ... { ...data.masteries }`. skills.js:2067 `const mastery = getActiveMasteryForSkill(player, norm)` não confere o herói: um mago com `{5:'holy-smite'}` passa reto pelas checagens do próprio ramo, lança a skill base, mas com nome/CD/custo de Holy Smite (syncSkillStats). Os upgrades `hero:'knight'` (Crimson Tempest) continuam aplicados, porque recomputePlayerMods não filtra por herói.
- **Impacto:** Quem troca de knight para mago depois do L5 fica com uma skill 5 'Holy Smite' que se comporta como a skill base do mago e nunca recebe as masteries do mago, já que os slots 5/10 estão ocupados. Ao mesmo tempo carrega bônus exclusivos de outra classe. É perda permanente de progressão somada a power creep entre classes.
- **O que fazer:** No ramo prevPlayer de enterWithHero, quando `prevPlayer.id !== id`: filtrar `prevRun.upgrades` para `UPGRADE_BY_ID[u.id]?.hero` em ('all', id) e `prevRun.masteries` para `MASTERY_BY_ID[m]?.hero === id`. Depois do restore, usar a rede de segurança do PG1 para enfileirar os drafts de mastery dos tiers ≤ nível que ficaram faltando. Opcional: devolver um pick genérico por upgrade removido.
- **Revisor:** Conferido em main.js:838-848 (eram 807-814): só weaponStance é descartado. getActiveMasteryForSkill (upgrades.js:661) não filtra por herói. syncSkillStats (heroes.js:823) aplica nome, CD e custo da mastery alheia. No ramo do mago (skills.js:2110-2117) o activeId 'holy-smite' (skillKey '5') cai na skill base. recomputePlayerMods (upgrades.js:745-757) aplica todo upgrade sem conferir def.hero. As masteries do herói novo ficam bloqueadas porque o slot do tier já está ocupado. A recomendação é correta; MASTERY_BY_ID existe em upgrades.js.

#### PG4 · Tab → escolher herói (até o mesmo) cura 100%, enche o recurso, zera os cooldowns e funciona até morto
- **Severidade:** alto · **Tipo:** gameplay · **Onde:** `src/main.js:825` · **Esforço:** 1 h · leitura de código · confirmado
- **Evidência:** main.js:825-826 no ramo prevPlayer de enterWithHero: `player.hp = player.maxHp; player.resource = player.maxResource;`. createPlayer cria um objeto novo, então os cooldowns das skills zeram. main.js:1372-1388 `if (act === 'toggleSelect') { ... else if (mode === 'playing') openHeroSelect(); }` não checa combate, boss nem `player.hp <= 0`. exportRunData grava `hp: Math.max(1, ...)`, ou seja, também ressuscita no lugar.
- **Impacto:** Em qualquer luta de boss, Boss Rush ou Torment III, o jogador aperta Tab, escolhe o mesmo herói e volta com HP/recurso cheios e todas as skills prontas. Poções, risco de morte e dificuldade de torment perdem o sentido, e a economia de poções (alquimista) vira ouro jogado fora.
- **O que fazer:** Trocar as linhas 825-826 por preservação de proporção: `player.hp = Math.max(1, Math.round(player.maxHp * prevPlayer.hp / prevPlayer.maxHp))` (o mesmo para recurso) e copiar `s.cooldown` por key do prevPlayer. Em main.js:1372, bloquear toggleSelect quando `player.hp <= 0` ou quando houver monstro com `aggroed`.
- **Revisor:** Conferido. O toggleSelect (hoje main.js:1434) só bloqueia os modos menu/mouse/map/inventory/npc/stash e a transição, sem checar hp<=0, boss ou aggro. Tab e Escape mapeiam para toggleSelect (input.js:270). Escolher qualquer herói, inclusive o mesmo, passa por enterWithHero: createPlayer (cooldowns zerados), reviveTimer=0 e player.hp=maxHp/resource=maxResource (main.js:858-859). Revive no lugar, até dentro da masmorra, sem passar por exitDungeon. A troca só de modelo visual (onSelectVisualStyle) NÃO cura, porque é aplicada no lugar.

#### PG5 · Tecla R respawna todos os acampamentos na hora: farm infinito de elites com rare+ e núcleo garantidos
- **Severidade:** alto · **Tipo:** balance · **Onde:** `src/main.js:449` · **Esforço:** 0.5 h · leitura de código · confirmado
- **Evidência:** main.js:444-452 respawnCurrentZone: `scene._campCooldowns?.clear?.(); monsterManager.syncWithScene(scene, combatCtx, player);`, sem cooldown nem custo (input.js:266 `KeyR` → 'respawn'). monsters.js:2351 elite: `spawnGearDrop(..., 'rare+', ...)` + `spawnCoreDrop` + material. Pelo modelo do metrics.mjs, matar só o Grove Warlock (951 HP, ls 1,25) e apertar R dá 1,8-5,2 itens rare+ e núcleos por minuto e 10-31 lendários por hora em T0, contra 0,36-0,8 núcleo/min e 2,7-4,8 lendários/h no farm normal.
- **Impacto:** O farm ótimo passa a ser parar na elite mais fraca do jogo e apertar R. A quest 'Caça aos Núcleos', o custo de núcleo do enchant e a raridade dos itens deixam de importar, e os respawns de 36-44 s ficam sem efeito. De quebra, syncWithScene apaga loot do chão que ainda não foi coletado.
- **O que fazer:** Em respawnCurrentZone: adicionar `respawnCooldown` de 90 s (banner com o tempo restante) e só limpar os cooldowns de spawns sem `elite` (`for (const s of scene.campSpawns) if (!s.elite) scene._campCooldowns.delete(s.id)`). Também bloquear com monstro aggroed para não resetar luta de elite.
- **Revisor:** Conferido. respawnCurrentZone (hoje main.js:450-466) limpa _campCooldowns e chama syncWithScene, que zera manager.pickups (monsters.js:1286), ou seja, apaga o loot do chão. Não tem cooldown, custo nem checagem de aggro, e existe até botão no menu (index.html:1372 'Respawn Acampamentos [R]'). Elites de acampamento existem (overworld.js:1496 Grove Warlock ls 1.25 elite) e dão rare+, núcleo e material (monsters.js:2351-2353). Ressalva: sem o R, ficar parado na elite já rende ~1 kill a cada 40-44 s. O ganho do R é de 2-4x sobre esse camping, não 'infinito' contra zero. Mesmo assim, apagar o loot do chão e resetar luta tornam o problema sério.

#### PG6 · Em Torment o lendário vira o drop mais comum (52,6% em T3), e cada herói só tem 4-5 lendários de stats fixos
- **Severidade:** alto · **Tipo:** balance · **Onde:** `src/game/inventory.js:691` · **Esforço:** 1.5 h · medido · ajustado pelo revisor
- **Evidência:** inventory.js:691-693 `if (t > 0 && Math.random() < 0.12 * t) { return 'legendary'; }` vem ANTES dos pesos, que ainda somam `+ t * 12` ao lendário (inventory.js:706). Monte Carlo com 200 mil rolagens de rollLootItem: drop normal com 4,0% (T0), 24% (T1), 39,8% (T2) e 52,6% (T3) de lendário. GEAR_POOL: 11 lendários, 4 usáveis pelo knight (1 por slot), todos com bonuses fixos (buildTemplate, sem roll).
- **Impacto:** Em T3 um slime de Emerald derruba lendário em metade dos kills, e o modelo dá 22-68 lendários por hora. Como os lendários são templates fixos e só existem 4-5 por herói, a partir do 5º todo lendário é duplicata que vira 155 g. O momento de empolgação com loot some logo depois de liberar o torment.
- **O que fazer:** Remover o atalho da linha 691 como proposto. Se adotar rolls de ±15%, guardar o fator rolado no item (ex.: item.rollMult) e aplicá-lo sobre o template, para que a reconstrução a partir do template (PG17) preserve o roll.
- **Revisor:** Conferi a matemática. No T3 com hint nulo: 0.36 + 0.64*40/154 = 52,6% dos DROPS. A frase do impacto está errada: a chance de drop por kill é 0.18+0.06*t (monsters.js:2370), 36% no T3, então só ~19% dos kills de slime soltam lendário, não 'metade'. Elite 'rare+' no T3 dá ~56% de lendário. Lendários: 11 templates, 4 para knight/mage/ranger/paladin e 5 para necro/clérigo, todos com bônus fixos (buildTemplate/normalizeBonuses, sem roll). Recomendação conferida: 13/121 ≈ 10,7% no T3. A sugestão de roll ±15% CONFLITA com a do PG17 (reconstruir bonuses do template em cloneGearItem apagaria os rolls).

#### PGM1 · Trocar de herói com a mochila cheia vende automaticamente o gear de classe equipado (inclusive lendário)
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/main.js:850` · **Esforço:** 1 h · leitura de código · achado pelo revisor
- **Evidência:** main.js:850-855 no ramo prevPlayer de enterWithHero: `if (eq && eq.hero && eq.hero !== 'all' && eq.hero !== id) { player.equipment[slot] = null; giveItemToPlayer(player, eq, combatCtx); }`. Em giveItemToPlayer (inventory.js:823-850), heroOk é false para o herói novo, então o item vai para a mochila e, com 16/16, cai no ramo 'Backpack full -> auto-salvage into Gold'. O banner de salvage é sobrescrito logo depois por `${HEROES[id].name} READY` (main.js:875). unequipSlot (heroes.js:1012) recusa com a mochila cheia, mas esse caminho não recusa.
- **Impacto:** Quem troca, por exemplo, de knight para mago com a mochila cheia perde para sempre a Sunfire Claymore (lendária) ou qualquer arma, elmo ou anel de classe equipado, recebendo só o valor de venda, sem confirmação e quase sem aviso. Ao voltar para o knight, o item não existe mais.
- **O que fazer:** No loop de main.js:850, quando player.backpack.length >= MAX_BACKPACK_SIZE, empurrar o item mesmo assim (permitir estouro temporário) ou mandar para o accountStash. Alternativa: bloquear a troca com o banner 'Libere N espaços na mochila'. Reaproveita o opts.noSalvage proposto no PG7.

#### PGM2 · Abrir a seleção de herói com um draft pendente descarta o draft e a fila, inclusive a mastery de L5/L10
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/main.js:815` · **Esforço:** 1 h · leitura de código · achado pelo revisor
- **Evidência:** O draft é um 'upgrade dock' que não pausa o jogo: openUpgradeDraft (main.js:280-309) não muda `mode`, que segue 'playing'. Com o dock aberto, Tab ou Esc disparam toggleSelect (main.js:1434, que só bloqueia menu/mouse/map/inventory/npc/stash), e escolher qualquer herói, inclusive o mesmo, chama enterWithHero, que faz `activeDraft = null; pendingDrafts.length = 0; hud.hideUpgrades();` (main.js:815-817). A mastery só é oferecida ao cruzar L5/L10 (upgrades.js:1048-1054).
- **Impacto:** Diferente do PG1, a perda acontece na mesma sessão, sem recarregar: o jogador sobe de nível em combate, deixa o dock aberto, aperta Tab/Esc para trocar de herói ou só reconfirmar o atual, e perde os upgrades pendentes e a evolução de skill do tier para sempre.
- **O que fazer:** No ramo prevPlayer de enterWithHero, não zerar activeDraft/pendingDrafts: guardar [activeDraft, ...pendingDrafts] antes e reabrir com openUpgradeDraft depois do restore (rerrolando as cartas se o herói mudou). Alternativa mínima: em toggleSelect, ignorar a ação enquanto activeDraft != null. Somar a rede de segurança do PG1 (masteries[5]/[10] ausentes com nível ≥ tier → enfileirar draft).

#### PG3 · Save corrompido ou quota estourada vira perda silenciosa de progresso, e 'Novo Jogo' apaga o que restou
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/storage.js:564` · **Esforço:** 1.5 h · medido · ajustado pelo revisor
- **Evidência:** storage.js:564-575 loadCampaignRun: `catch { return null; }`. storage.js:550-561 saveCampaignRun: `try { storage.setItem(...) } catch { /* Ignore quota */ } return sanitized;`. main.js:798, com isFirstEntry: `clearCampaignRun();`. Medido com storage_probe.mjs: um save truncado faz loadCampaignRun() retornar null, e com setItem lançando QuotaExceededError saveCampaignRun devolveu o snapshot (nível 23) enquanto o disco continuou no nível 22.
- **Impacto:** Qualquer corrupção (edição manual, schema futuro que faça o sanitize lançar exceção, outro app no mesmo origin localhost enchendo a quota) faz a tela de título agir como se não houvesse save, sem nenhum aviso. Se o jogador clicar 'Novo Jogo', clearCampaignRun apaga os dados de vez. Com quota estourada, horas de jogo podem se perder sem nenhum sinal.
- **O que fazer:** Em saveCampaignRun: antes de gravar, copiar o valor atual para `genesis_rpg_run_save_v1_bak`; em caso de exceção, retornar `null` e o main.js mostrar o banner 'Falha ao salvar'. Em loadCampaignRun: se o principal falhar, tentar o `_bak` e marcar `restoredFromBackup`. Em main.js:798, renomear o save para `_bak` em vez de removê-lo.
- **Revisor:** O código confere: storage.js:550-575 engole exceções, saveCampaignRun devolve o snapshot mesmo quando setItem falha, e o main ignora o retorno. clearCampaignRun em novo jogo está hoje em main.js:831. A severidade cai porque setItem no localStorage é atômico (truncamento natural não acontece), o save tem ~12 KB contra a cota de ~5 MB, e o cenário realista é só uma mudança futura de schema fazer o sanitize lançar exceção. É real e barato de corrigir, mas a probabilidade é baixa.

#### PG7 · Recompensa de quest (incluindo a runa lendária) e Mystery Box são vendidas automaticamente com a mochila cheia
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/inventory.js:1471` · **Esforço:** 1 h · leitura de código · ajustado pelo revisor
- **Evidência:** claimQuest, inventory.js:1471 `const itemRes = giveItemToPlayer(player, rewardItem, ctx);`. giveItemToPlayer, inventory.js:846-850 `// Backpack full -> auto-salvage into Gold ... player.gold += goldVal`. A Mystery Box (inventory.js:1153-1154) usa o mesmo caminho. Com 18% de drop por kill e cerca de 1,9 item por loop, a mochila de 16 slots enche em ~6-8 min.
- **Impacto:** O jogador que entrega 'Conquistador do Reino' com a mochila cheia e o slot de runa ocupado recebe 155 g no lugar da Astral Heartstone, a única runa lendária do jogo. Quem compra uma Mystery Box por 120 g de mochila cheia recebe em média 62 g de volta. É perda silenciosa de recompensa garantida.
- **O que fazer:** Adicionar `opts.noSalvage` em giveItemToPlayer. Quando vier ligado e a mochila estiver cheia, empurrar o item mesmo assim (permitir 17/16) ou mandar para o accountStash. Usar em claimQuest, buyAlchemistOffer('mystery_gear') e em drops lendários. Alternativa mínima: claimQuest e a compra da Mystery Box recusam com o banner 'Libere 1 espaço na mochila'.
- **Revisor:** O mecanismo confere: claimQuest (inventory.js:1471) e mystery_gear (inventory.js:1153-1154) usam giveItemToPlayer, que vende automaticamente com a mochila cheia (inventory.js:845-850). Correções: 1) não é totalmente silencioso, porque aparece o banner 'Pack Full! Auto-Salvaged … (+Xg)' por 1,7 s (na Mystery Box o banner seguinte o sobrescreve na hora, aí sim fica efetivamente silencioso); 2) a Astral Heartstone está no GEAR_POOL e cai como lendário aleatório (bastante no torment), então não se perde 'para sempre'. A Mystery Box custa 120 g (inventory.js:1051), e a média de ~62 g de volta confere. stashTakeItem já usa o padrão de recusar com 'Backpack Full' (inventory.js:1788), o que valida a alternativa mínima.

#### PG8 · Recompensas não acompanham a dificuldade: zonas difíceis, Torment e bosses dão menos XP/ouro por esforço e o mesmo loot
- **Severidade:** médio · **Tipo:** balance · **Onde:** `src/game/monsters.js:2333` · **Esforço:** 1.5 h · medido · ajustado pelo revisor
- **Evidência:** monsters.js:2333 `xpVal = Math.round(base * scale * eliteBonus)` cresce linear com damageMult, enquanto o HP cresce com `(b + (approxWave-1)*s) * levelScale` (quase quadrático). Medido no metrics.mjs: XP/HP de 0,0334 (Emerald), 0,0300 (Ashen), 0,0269 (Frost), 0,0250 (Mire), e 0,0269 em Emerald T3 (−19%). Boss: monsters.js:2257 `spawnPickup('xp', ..., 26)` ×3 e moedas 28 ×3, fixos, sem levelScale nem torment, enquanto uma elite de Storm em T3 sozinha dá 122 XP. rollLootItem não recebe a zona: um slime de Emerald e uma elite de Storm rolam a mesma tabela.
- **Impacto:** Do ponto de vista de XP, ouro e loot, a zona mais fácil é sempre a melhor, e o T3 só compensa pela raridade (PG6). Matar o Tempest Overlord rende menos XP que uma elite comum. O jogador não tem motivo para avançar de bioma além das quests.
- **O que fazer:** Bônus de zona moderado em vez de razão de HP: xpVal *= 1 + 0.5*((s.levelScale||1)-1), o mesmo para o ouro, e passar (levelScale-1) como bônus de peso de raridade em spawnGearDrop. Deixar o XP do boss como está (a recompensa dele é o draft e o drop).
- **Revisor:** A base factual confere: xpVal/coinVal crescem lineares com damageMult (monsters.js:2331-2340), o HP cresce ~quadrático (makeSlime: (335+(wave-1)*56)*scale, com wave derivada de levelScale), torment dá HP×(1+0.45t) contra dmg×(1+0.3t) (−19% de XP/HP no T3), boss dá 26×3 de XP fixo (monsters.js:2257) e rollLootItem não recebe a zona. Ajustes: o boss de masmorra é morto uma vez só e rende draft, epic+/lendário e núcleo, então comparar o XP dele com o de uma elite é fraco. O problema real é loot e XP por minuto favorecerem a zona fácil. É design, não bug, por isso medium. A recomendação hpRatio^0.85 é arriscada: uma elite de Storm no T3 iria de ~122 para ~380 de XP, o que acelera o esgotamento do pool (PG9) e desequilibra a curva.

#### PG9 · Pool de upgrades esgota por volta do pick 23 e depois o draft oferece cartas maxadas sem nenhum indicador na UI
- **Severidade:** médio · **Tipo:** ux · **Onde:** `src/game/upgrades.js:900` · **Esforço:** 2 h · medido · confirmado
- **Evidência:** upgrades.js:899-902 `const pool = eligible.length >= count ? eligible : UPGRADE_POOL.filter((u) => u.hero === 'all' || u.hero === heroId);`: o fallback inclui cartas maxadas, e applyUpgradeToPlayer limita os stacks (no-op). hud.js:1201 renderUpgradeCardsMarkup mostra só name, rarity e desc, sem stacks/maxStacks/badge. Simulação de 2.000 runs: cap de 25 stacks (27 para necro/clérigo), primeiro draft com menos de 3 cartas vivas no pick ~23,4 e 15 picks mortos a cada 40 drafts. Nível dá só `levelHpBonus = (level-1) * 8` (upgrades.js:786).
- **Impacto:** De ~L23 em diante (≈ 5,5 h pelo modelo), cada level-up abre um draft em que 1-3 cartas não fazem nada, e o jogador não sabe disso porque o card não mostra os stacks. O grind de L20 a L30 (25-40 min por nível) recompensa só +8 HP por nível.
- **O que fazer:** Quando `eligible.length < count`, completar com uma carta genérica infinita (ex.: 'Treinamento' com `mods.dmgMult *= 1.04; mods.bonusMaxHp += 10`, maxStacks Infinity) em vez de cartas maxadas. Em renderUpgradeCardsMarkup, exibir `${card.stacks}/${card.maxStacks}` e `card.badge`.
- **Revisor:** Conferido em upgrades.js:899-902: o fallback inclui cartas maxadas, e applyUpgradeToPlayer limita stacks a maxStacks. Somei os caps: 23 stacks 'all' + 2 de classe = 25, e 27 para necro/clérigo (2 cartas de classe cada). renderUpgradeCardsMarkup está em hud.js:1204 (não 1201) e não mostra stacks/maxStacks/badge, embora rollUpgradeChoices já os devolva. levelHpBonus = (level-1)*8 confere (upgrades.js:786). Os drafts de masmorra e Boss Rush também consomem o pool.

#### PG10 · 5 itens anunciam +SOUL/+GRACE que nunca é aplicado (maxResource descartado)
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/inventory.js:96` · **Esforço:** 0.5 h · medido · ajustado pelo revisor
- **Evidência:** normalizeBonuses (inventory.js:96-106) só mantém dmgMult, maxHp, speed, critBonus, cooldownMult, armorMitigation e lifesteal. Os templates nas linhas 517 (`maxResource: 15`), 557, 587, 607 e 637 perdem o campo. computeGearStats e recomputePlayerMods (upgrades.js:791 `maxResource = baseRes + mods.bonusMaxResource`) ignoram gear. Medido: os 5 itens com SOUL/GRACE na descrição ficam com bonus.maxResource ausente.
- **Impacto:** Necromante e clérigo escolhem itens pela descrição ('+25 GRACE', inclusive no lendário Scepter of Eternal Dawn) e não recebem nada. Isso quebra a confiança no tooltip e desequilibra o orçamento de stats contra itens equivalentes.
- **O que fazer:** Além do que foi proposto: inicializar maxResource: 0 no objeto stats de computeGearStats e, para os saves existentes, reidratar os bonuses a partir de TEMPLATE_BY_ID[templateId] no load (ver PG17).
- **Revisor:** Conferido: normalizeBonuses (inventory.js:96-106) descarta maxResource. Os 5 templates (517 Ossuary Grimoire Staff, 557 Vile Phylactery Signet, 587 Solaris Censer Staff, 607 Scepter of Eternal Dawn [lendário], 637 Chalice of Grace) anunciam SOUL/GRACE na desc. computeGearStats e recomputePlayerMods ignoram o campo. A recomendação está incompleta: o objeto stats de computeGearStats não tem campo maxResource (precisa inicializar com 0), e os itens já salvos têm bonuses sem o campo, porque cloneGearItem normaliza ao salvar. Corrigir normalizeBonuses só conserta itens novos.

#### PG11 · Upgrades com efeito morto: '-10% cooldowns' vira NaN e o +8% de dano do clérigo em holy_bow é aplicado tarde demais
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/upgrades.js:773` · **Esforço:** 0.5 h · medido · confirmado
- **Evidência:** upgrades.js:224 e 256 `mods.cooldownMult *= 0.9;`, mas createDefaultMods não tem cooldownMult (undefined*0.9 = NaN). upgrades.js:773 `player.cooldownMult = Number((gear?.cooldownMult ?? 1).toFixed(3));` só olha gear. upgrades.js:821 `mods.dmgMult *= 1.08;` roda depois da linha 771, onde `player.dmgMult` já foi calculado, e skills.js:1313 lê `player.dmgMult`. Medido: ossuary-synergy dá `mods.cooldownMult = NaN` e `player.cooldownMult = 1`; clérigo holy_bow dá `mods.dmgMult 1.08` e `player.dmgMult 1`.
- **Impacto:** Ossuary Harvester (necro) e Prism Devotion (clérigo), as duas cartas de classe que prometem -10% de CD, entregam só parte do efeito. A postura holy_bow do clérigo perde o bônus de dano anunciado.
- **O que fazer:** Adicionar cooldownMult: 1 em createDefaultMods e usar player.cooldownMult = (gear?.cooldownMult ?? 1) * mods.cooldownMult, mantendo um clamp mínimo (ex.: 0.45). Para o holy_bow, recalcular player.dmgMult depois do bloco de posturas, em vez de mover o bloco.
- **Revisor:** Conferido: createDefaultMods não tem cooldownMult, então upgrades.js:224/256 produzem NaN. player.cooldownMult só lê gear (upgrades.js:773). O mods.dmgMult *= 1.08 da postura holy_bow (upgrades.js:821) roda depois de player.dmgMult ser calculado (linha 771), e skills.js:1313 lê player.dmgMult. As outras posturas mexem em mods.meleeDamageMult/spellDamageMult/aoeDamageMult, que são lidos em tempo de dano, então só o holy_bow é afetado. A opção 'mover o bloco de posturas para antes da linha 771' é arriscada: o bloco usa speedVal (definido na linha 795) e armorMit (linha 774).

#### PG12 · DoTs e procs de valor fixo não escalam com gear, upgrades ou torment e viram cartas mortas no meio do jogo
- **Severidade:** médio · **Tipo:** balance · **Onde:** `src/game/skills.js:1312` · **Esforço:** 1.5 h · leitura de código · confirmado
- **Evidência:** skills.js:1312 `if (!isDot && player && !skipUpgradeScale) { scaledBase *= player.dmgMult ...`: ticks de DoT ignoram dmgMult, spellDamageMult e temper. Scorched Earth: skills.js:1189 `const dotDmg = 7 + stacks * 4;` (≈55-75 por poça). Storm Conduit: skills.js:1550 `triggerChainArc(m, Math.round(14 * ...))`. Vampiric Edge: +7 HP por kill. Os inimigos têm 498 HP médios em Emerald, 1.812 em Storm e 4.259 em Storm T3. A descrição de Plague Apothecary diz '+20% Blight/DoT damage', mas os ticks de blight/poison (monsters.js) são `isDot: true`.
- **Impacto:** Builds de DoT (necromante, poça de fogo) e as cartas Scorched Earth, Storm Conduit e Vampiric Edge perdem relevância conforme o HP cresce (~1-3% de DPS no fim). O draft passa a ter 3-4 armadilhas e a descrição do necro está errada.
- **O que fazer:** Em applyDamageToMonster, aplicar `scaledBase *= player.dmgMult || 1` também quando `isDot` (sem crit/proc), e `mods.spellDamageMult` para blight/poison. Storm Conduit: `Math.round(rawDmg * 0.35)` em vez do 14 fixo. Vampiric: curar `2.5% * maxHp` por stack.
- **Revisor:** Conferido: skills.js:1312 pula toda a escala quando isDot. Scorched Earth: dotDmg = 7+stacks*4 com maxStacks 2, ticks de 0,48 s em 2,5 s ≈ 5 ticks, 55-75 por poça (confere). Storm Conduit: 14*spellDamageMult com skipUpgradeScale:true (skills.js:1550 + 1166). Vampiric: +7 fixo por stack (upgrades.js:92). Os ticks de burning/blight em monsters.js (2692, 2742, 2769, 2796) são isDot:true, então o '+20% Blight' do Plague Apothecary só vale para hits diretos marcados como spell. Os HPs médios citados vêm do modelo, mas são coerentes com makeSlime×levelScale×torment.

#### PG13 · Poder vem do ouro, não do nível, e os sinks de ouro acabam em cerca de 1 h
- **Severidade:** médio · **Tipo:** balance · **Onde:** `src/game/inventory.js:794` · **Esforço:** 2 h · medido · ajustado pelo revisor
- **Evidência:** inventory.js:794 `if (temper > 0) stats.dmgMult *= 1 + temper * 0.12;`: linear, ×2,2 no rank 10, mais que todos os upgrades de dano juntos (Crimson Tempest ×1,49). getBlacksmithCost `50 + r*45` (inventory.js:886-890) soma 2.525 g por trilha e 7.575 g no total. Medido: gear BiS ×2,31 e ×5,07 com ferreiro 10/10/10. Renda de 74-278 g/min com salvage. Fora isso, só sobram poção, fuse de 60 g e Mystery Box.
- **Impacto:** Os níveis não dão dano, o ferreiro e o gear sim. Por volta do minuto 60 o ferreiro está no máximo e o ouro perde função (o modelo dá L10-12 nesse ponto), então o loop de 'vender loot para ficar mais forte' termina cedo.
- **O que fazer:** Se a meta for ~10k por trilha, usar Math.round(50 * Math.pow(1.62, r)), com último rank ≈3.840 g e total ≈9.960 g. Com 1.38, o total fica em ~3.160 g por trilha.
- **Revisor:** Conferido: temper ×(1+0.12t) (inventory.js:794) dá ×2,2 no rank 10, e a soma 50+45r em 10 ranks é 2.525 g por trilha (7.575 no total). Ressalvas: a partir do rank 2 também se gastam 2-3 materiais por rank, e o enchant (80 g + 1 núcleo) é outro sink não citado. 'Os níveis não dão dano' está exagerado, já que cada nível dá um draft com cartas de dano. Os números da recomendação estão errados: 50*1.38^r dá ~3.160 g por trilha e ~905 g no último rank, não '≈10.000' e '1.000+'.

#### PG14 · Mitigação aditiva do Fortify deixa o Torment III sem risco no endgame
- **Severidade:** médio · **Tipo:** balance · **Onde:** `src/game/inventory.js:797` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** inventory.js:795-797 `stats.maxHp += fortify * 20; stats.armorMitigation += fortify * 0.04;` dá +40% e +200 HP só com o ferreiro. inventory.js:806 aplica cap de 0,65, e upgrades.js:826 permite 0,72 com postura. Medido com computeGearStats: BiS + ferreiro 10 dá mitigação de 0,64 e EHP de ~2.270 (×16 do knight no L1), contra damageMult máximo de 4,41 (elite de Storm em T3).
- **Impacto:** No fim do jogo o jogador aguenta 3-4× mais do que o pior inimigo consegue causar, e não existe Torment IV. O desafio de longo prazo desaparece, e aliado ao PG4 o risco de morte cai a zero.
- **O que fazer:** Trocar para retornos decrescentes: acumular `armor` (gear + fortify*10) e calcular `mit = armor / (armor + 120)`. Ou, mais simples, cortar o Fortify para 0,02 por rank e baixar o cap da linha 826 para 0,6.
- **Revisor:** Conferido: fortify +20 HP e +0,04 de mitigação por rank (inventory.js:795-797), cap de 0,65 no gear (inventory.js:806) e 0,72 final (upgrades.js:826, que dá margem à postura sword_shield +0,15 do paladino). O EHP ≈ HP/(1−0,64) é coerente com ~817 HP → ~2.270. A conclusão de 'risco zero' depende do PG4, mas a base aditiva com cap alto se sustenta.

#### PG15 · Boss Rush só é bloqueado no botão do HUD: o santuário funciona desde o L1, e cada repetição dá 2 lendários e um draft
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/world/sceneManager.js:643` · **Esforço:** 0.5 h · leitura de código · confirmado
- **Evidência:** sceneManager.js:643-650 `if (hit.kind === 'boss_shrine') { ctx.requestEnterBossRush(hit.ref) ... }` sem checar unlockedTorment ou clearedDungeons. O handler onStartBossRush (main.js:1103) também não checa. Só hud.js:3436 `btnBossRush.disabled = !currentBossRushUnlocked`. Recompensa por run: monsters.js:2597 `spawnGearDrop(..., 'legendary', ...)` mais 2 núcleos, o lendário do Overlord, dois épico+, e main.js onBossRushCleared → `openUpgradeDraft({ reason: 'dungeon' ... })` sem limite.
- **Impacto:** Quem chega ao santuário (1592,448) antes de limpar as 3 masmorras pula o conteúdo. No fim do jogo, o Boss Rush repetido dá drafts infinitos, o que acelera o esgotamento do PG9, e lendários garantidos, o que reforça o PG6.
- **O que fazer:** No interact `boss_shrine` e em onStartBossRush, exigir `clearedDungeons.size >= TOTAL_DUNGEONS`, com banner 'Limpe as 3 masmorras'. Dar o draft só no primeiro clear (`if (!bossRushCleared)` antes de openUpgradeDraft).
- **Revisor:** Conferido: o interact do boss_shrine (sceneManager.js:643-650) e onStartBossRush (main.js:1139, não 1103) não checam desbloqueio, e só os botões do HUD são desabilitados (hud.js:3439/3442). enterBossRush recria a cena toda vez, então dá para repetir. Na conclusão cai um 'legendary' (monsters.js:2597), o Overlord solta 'legendary', os outros bosses 'epic+', e onBossRushCleared abre um draft sempre. Extra: onBossRushCleared grava unlockedTorment: Math.max(3, …) nos records da conta, então um clear precoce também libera Torment III.

#### PG16 · Torment libera I-III de uma vez, nova campanha herda o tier atual e morrer não custa nada
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/world/sceneManager.js:150` · **Esforço:** 1.5 h · leitura de código · ajustado pelo revisor
- **Evidência:** sceneManager.js:150-151 `if (clearedDungeons.size >= TOTAL_DUNGEONS && unlockedTorment < 3) { unlockedTorment = 3;`. main.js:801 numa campanha nova: `tormentLevel: sceneManager.tormentLevel ?? records.tormentLevel ?? 0`. heroes.js:1533-1535 revive: `player.hp = player.maxHp; player.resource = player.maxResource;`, sem perda de ouro ou XP (main.js:1652-1680).
- **Impacto:** Não há degraus: o jogador vai direto para T3 (loot 13× melhor e morte grátis). Um herói novo de nível 1 pode começar a campanha em T3 sem perceber. Sem penalidade de morte, a escolha de dificuldade não envolve trade-off.
- **O que fazer:** Manter o tier escolhido no título. Destacar o tier no botão/confirmação de 'Novo Jogo' em vez de forçar 0. Liberação em degraus (T1 ao limpar as 3 masmorras, T(n+1) ao vencer o Boss Rush em Tn) e a penalidade de 10% de ouro na morte continuam válidas.
- **Revisor:** Os fatos conferem: updateTormentUnlock libera 3 de uma vez (sceneManager.js:150-151), o revive restaura tudo sem custo (heroes.js:1532-1534) e a campanha nova herda sceneManager.tormentLevel (hoje main.js:834). Mas a tela de título tem um seletor de Torment (hud.js:2167 titleTormentSelector → onSetTorment), então o tier herdado é visível e escolhível ali. 'Sem perceber' está exagerado, e forçar tormentLevel: 0 quebraria a escolha explícita feita no título.

#### PG17 · Save sem migração: stats de item ficam congelados, a versão nunca é checada e o xpToNext tem fallback errado
- **Severidade:** médio · **Tipo:** code-quality · **Onde:** `src/game/storage.js:473` · **Esforço:** 1.5 h · medido · ajustado pelo revisor
- **Evidência:** storage.js:468 grava `version: 1`, mas loadCampaignRun nunca compara (probe: save com version 99 carrega como 1). storage.js:473 `xpToNext: Math.max(1, sanitizeNonNegInt(raw.xpToNext, 80))` (probe: save do L15 sem o campo carrega com 80, o certo seria 1.794). cloneGearItem (inventory.js:662-678) usa `item.bonuses` salvos, não o template (probe: bonuses editados para 3,0 continuam 3,0, template 1,25).
- **Impacto:** O time está rebalanceando monsters/inventory agora mesmo, e nenhum ajuste em GEAR_POOL chega aos itens que os jogadores já têm: um Heartstone antigo mantém os stats antigos para sempre. Mudanças na curva de XP deixam o xpToNext do nível atual defasado. Também não há como migrar o formato do save.
- **O que fazer:** Reconstruir os bonuses a partir do template só nos caminhos de load (restoreRunData e loadAccountStash), reaplicando ENCHANT_ELEMENTS[item.enchanted] e um eventual item.rollMult. Usar sempre xpRequiredForLevel(level) no restore. Adicionar MIGRATIONS por versão em loadCampaignRun.
- **Revisor:** Conferido: version: 1 nunca é comparado no load. xpToNext tem fallback 80 no sanitize (storage.js:473), e como 80 é truthy, o restoreRunData (heroes.js:1092) não usa xpRequiredForLevel; L15 = 1.794 confere. cloneGearItem usa item.bonuses salvos. Ressalva: todo save grava xpToNext, então esse fallback só afeta saves antigos ou editados. O ponto forte é o congelamento dos stats dos itens (o que também impede o PG10 de chegar aos itens existentes). Reconstruir em cloneGearItem é arriscado: ele roda a cada pickup, troca de herói e export, e apagaria rolls futuros (PG6). Também precisaria tratar o prefixo de nome do enchant.

#### PG18 · Baú de masmorra rola gear de qualquer classe: só 33% dos épicos servem ao herói
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/world/sceneManager.js:463` · **Esforço:** 0.25 h · medido · confirmado
- **Evidência:** sceneManager.js:463 `mgr.spawnGearDrop(chest.wx, chest.wz + 14, chest.rarityHint || loot.gearRarity || 'epic', ctx);`: sem o 5º argumento heroId, rollLootItem não filtra. Medido com Monte Carlo de 100 mil rolagens: 33,1% dos épicos de baú são usáveis pelo knight.
- **Impacto:** O baú de tesouro, a recompensa marquise das masmorras, entrega item de outra classe 2 em cada 3 vezes, e o jogador só pode vendê-lo.
- **O que fazer:** Passar `player?.id` como 5º argumento na linha 463 (openTreasureChest já recebe `player`).
- **Revisor:** Conferido: sceneManager.js:463 chama spawnGearDrop sem o 5º argumento, e openTreasureChest tem player no escopo. Contei o GEAR_POOL: épicos são 5 'all', 1 ranger, 3 paladin, 3 necro e 3 cleric (total 15), então o knight usa 5/15 = 33,3%. A correção de uma linha é segura.

#### PG19 · Meta de longo prazo fraca: um slot de campanha, stash de conta sem requisito de nível e só 4 quests
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/game/storage.js:5` · **Esforço:** 4 h · leitura de código · confirmado
- **Evidência:** storage.js:4-5: `RUN_SAVE_KEY` único e `STASH_KEY = 'genesis_rpg_stash_v1'` válido para a conta inteira. Não existe requisito de nível em equipItem (heroes.js), então uma run nova no L1 equipa o BiS do stash. QUEST_CHAIN tem 4 entradas e acaba em `allCompleted`. A 4ª dá a única runa lendária (inventory.js:1225 `rewardTemplateId: 'astral_heartstone'`). Os records (bestWave = masmorras+1, bestTimeSec = run MAIS longa) são só de vaidade.
- **Impacto:** Depois das 4 quests e do BiS (algumas horas) não há objetivo: nenhuma bounty repetível, nenhum desbloqueio de conta, e uma nova campanha começa trivializada pelo stash. A caça pela runa acaba na quest 4.
- **O que fazer:** Mínimo viável: 1) depois da quest 4, Vane passa a oferecer uma bounty repetível ('Mate N elites em <zona> no Torment T', com ouro, núcleos e XP escalados por T). 2) Itens do stash só equipáveis a partir do nível `{common:1, rare:5, epic:10, legendary:15}`. 3) Records de conta desbloqueiam linhas extras no stash.
- **Revisor:** Conferido: RUN_SAVE_KEY único e STASH_KEY de conta (storage.js:4-5). Nenhum requisito de nível em equip (grep por levelReq/minLevel vazio). QUEST_CHAIN tem 4 entradas, a última com rewardTemplateId 'astral_heartstone'. bestTimeSec usa Math.max, então guarda a run mais longa. A crítica de design tem base factual correta.

#### PG20 · Alquimista: poção de 40 g é dominada pelo brew (7,5 g por poção) e a cura fixa de 65 perde relevância
- **Severidade:** baixo · **Tipo:** balance · **Onde:** `src/game/inventory.js:1011` · **Esforço:** 0.5 h · leitura de código · confirmado
- **Evidência:** inventory.js:1011 `hp_potion ... cost: 40` contra inventory.js:1025 `brew_hp_pack ... cost: 15` + 1 Gel → 2 poções (72% de drop de material por kill em Emerald). heroes.js:917 `player.hp = Math.min(player.maxHp, player.hp + 65);`: 65 é ~8% do HP de endgame (~817). A Mystery Box (inventory.js:1153) chama `rollLootItem('rare+', player.id)` sem torment.
- **Impacto:** Duas das cinco ofertas do alquimista não fazem sentido no meio do jogo, as poções somem como sink (o PG4 agrava) e a Mystery Box fica pior que os drops comuns em torment.
- **O que fazer:** Poção de HP: `+35% do maxHp` (no lugar do 65 fixo) e preço de 25 g. Brew: 1 material + 15 g → 1 poção. Mystery Box: passar o tier de torment (`ctx?.sceneManager?.tormentLevel`) como 3º argumento.
- **Revisor:** Conferido: hp_potion custa 40 g e brew_hp_pack 15 g + 1 Gel por 2 poções (inventory.js:1006-1033). Cura fixa de 65 (heroes.js:917). Mystery Box chama rollLootItem('rare+', player.id) sem torment (inventory.js:1153). A recomendação é sólida.

#### PG21 · Crit de ×1,35 torna as cartas de crit fracas, e a raridade das cartas é só cosmética
- **Severidade:** baixo · **Tipo:** balance · **Onde:** `src/game/skills.js:1359` · **Esforço:** 0.5 h · leitura de código · confirmado
- **Evidência:** skills.js:1359 `dmgMult = isStaggered ? 1.35 * comboMult : 1.35;`: com Keen Instinct (+12% de crit), o ganho é 0,12 × 0,35 = +4,2% de DPS, contra +22% do Crimson Tempest. upgrades.js:904-912 usa como peso `Math.random() + heroBonus + freshBonus`, e o campo `rarity` (Common/Rare/Epic) não entra na conta.
- **Impacto:** Keen Instinct é uma pick quase morta, e uma carta 'Epic' aparece com a mesma frequência de uma 'Common', o que confunde o valor percebido do draft.
- **O que fazer:** Subir o crit base para ×1,5 (linha 1359) ou o Keen para +18%. Em rollUpgradeChoices, multiplicar o peso pela raridade: `{ Common: 1, Rare: 0.85, Epic: 0.65 }[u.rarity]`.
- **Revisor:** Conferido: crit ×1,35 (skills.js:1359), Keen Instinct +12% de crit e +6% de velocidade (≈+4,2% de DPS esperado), Crimson Tempest ×1,22 de melee. O peso do draft é random + heroBonus + freshBonus, sem rarity (upgrades.js:904-912). Lembrete: stagger e sinergia forçam crit, o que valoriza um pouco o crit, mas não muda a conclusão.

#### PG22 · Persistência excessiva: persistRunStats roda todo frame e o save completo é gravado 2× a cada 3 s
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/main.js:1696` · **Esforço:** 0.5 h · leitura de código · confirmado
- **Evidência:** main.js:1694-1700 `if (timePersistAcc >= 3.0) { persistRunStats({ force: Math.floor(runTimeSec) > records.bestTimeSec }); saveCurrentCampaign(); } else { persistRunStats(); }`. Como bestTimeSec é o MAIOR tempo de run, `force` fica true na run mais longa, e com isso persistRunStats → saveCurrentCampaign seguido de outro saveCurrentCampaign. Fora do tick de 3 s, todo frame em que entra moeda ou acontece kill também grava records (com loadRecords/JSON.parse) e o save (12,1 KB medido).
- **Impacto:** Escritas síncronas redundantes no localStorage durante o combate (picos pequenos, mas evitáveis). Com o PG3, cada escrita é mais uma chance de falha silenciosa.
- **O que fazer:** Tirar o `persistRunStats()` por frame (linhas 1699-1700) e manter só o tick de 3 s mais os eventos. No tick, chamar só `persistRunStats({ force: true })`, que já chama saveCurrentCampaign, e remover a linha 1697.
- **Revisor:** Conferido (hoje main.js:1840-1846). Como records.bestTimeSec é atualizado com Math.max a cada save, na run mais longa force=true a cada 3 s: persistRunStats → saveRunProgress (loadRecords + JSON.parse + setItem) → saveCurrentCampaign, seguido de outro saveCurrentCampaign. Fora do tick, todo frame com kill ou moeda nova também grava. O impacto é pequeno.

---

<a id="enemies"></a>
## Inimigos, combate e IA

O combate tem uma base legível: todo ataque tem telegraph explícito (cone/linha/círculo) com windup de 0,78–1,05 s, não existe dano por contato, e há 0,58 s de i-frames depois de cada golpe. O maior problema é que a dificuldade é oca. Nenhum inimigo antecipa o movimento do jogador: a mira e as AoEs travam na posição do início do windup, e os melee são mais lentos que o herói (44–64 contra 80–94 px/s). Na simulação headless, andar em círculo zera o dano de todos os 7 tipos de inimigo e corta 95–98% do DPS de qualquer acampamento, até no Torment 3. Há três exploits sérios: a tecla R respawna todos os acampamentos na hora (farm infinito de elites, que sempre dropam rare+, e botão de fuga), o summoner vira uma fonte infinita de XP (366–648 XP/min sem risco) e o hit-stun de 0,22 s pausa o windup, então um ataque básico a cada 0,4 s impede o Skeleton de acertar qualquer golpe. Os bosses têm 3 padrões cada, e a fase 2 só acelera os mesmos ataques. Nos barrages, o círculo de aviso fica na posição antiga e o impacto real cai onde o jogador está, então o primeiro impacto é inescapável andando. O pathing guloso trava em 37% das perseguições com desvio nos dungeons. A maior oportunidade, com pouco código, é mirar com antecipação parcial no momento do disparo, fazer as AoEs seguirem o jogador por parte do windup e dar resistência a stagger e CC. Isso transforma o Torment em dificuldade real sem mexer nos números. Observação: o código mudou durante a auditoria (HP de boss, XP e delays de vanguard entre 08:41 e 08:45); as linhas citadas vêm do snapshot das 08:45, que conferi contra o arquivo vivo às 08:52.

**Pontos fortes (não quebrar):**
- Telegraph explícito em 100% dos ataques inimigos (cone/linha/círculo via m.telegraph → renderer drawTelegraph, que pisca acima de 82% do progresso), com windups de 0,78–1,05 s; o void-circle do cultist dá 1,44 s no total. Não remover nem encurtar isso ao corrigir a falta de antecipação.
- Sem dano por contato e com 0,58 s de i-frames depois de cada golpe (heroes.js:1507); projéteis atravessam o jogador durante os i-frames (monsters.js:2103). Isso impede que o dano se acumule: um pack de 5 inimigos em T3 contra jogador parado aplica no máximo cerca de 35 golpes/min (medido).
- A IA é barata: monsterManager.update custa 0,35 ms/frame com os 29 mobs do overworld ociosos e 0,87 ms/frame com 39 mobs em aggro mais projéteis (medido em Node). Há folga de CPU para pathfinding de verdade.
- Os FX de impacto estão sincronizados com o dano: meteor HIT=0,62 s igual ao dano em 0,62 s; flame-pillar ERUPT 0,55 s contra dano em 0,56 s; lightning-strike com o primeiro traço em 0,76 s igual ao dano em 0,76 s.
- Os verbos defensivos funcionam: o parry (janela de 0,28–0,30 s) reflete projéteis e dá stun de 2,2 s; o bloqueio frontal com recurso reduz o DPS recebido para 0,25× num pack (medido). Projéteis a 158–215 px/s (1,7–2,7× a velocidade do herói) e alcance de disparo |dx|≤300 mantêm os tiros dentro da tela.
- O comportamento de acampamento é coerente: aggro por proximidade ou por dano, aliados do mesmo campId entram juntos (180 px), leash com volta para casa e cura, e cap de 2 minions vivos por summoner.

<details><summary>Números medidos/calculados</summary>

### Roster (snapshot das 08:45; HP para levelScale 1,0 → 1,9 em T0; dano = base × damageMult)
| Inimigo | Papel | HP | Dano/golpe | Vel. px/s | Alcance | Windup | Recuperação + CD | Especial |
|---|---|---|---|---|---|---|---|---|
| Shadow Skull | rusher (dash) | 275 → 887 | 14 | 57 → 77 | gatilho \|dx\|≤86, \|dz\|≤22; dash 56 px + caixa 22×18 | 0,82 s (linha 76×22) | 0 + 1,55 s | dash só horizontal; imune a hurt-stun |
| Skeletal Vanguard | bruiser | 485 → 1530 | 22 | 44 → 60 | \|dx\|≤52, \|dz\|≤24; acerto em retângulo −8..58 × ±28 | 0,92 s (cone r56) | 0,62 + 1,48 s | postura 101 |
| Ember Cultist | caster | 380 → 1193 | 16 bolt / 24 círculo | 41 → 54 | mantém 148 px; bolt 158 px/s | 0,80 s / 0,92 + 0,52 s (r42) | 0,66 + 2,0 s | alterna bolt e círculo |
| Briar Archer | ranged | 330 → 1022 | 15 | 51 → 66 | mantém 178 px; \|dx\|≤300; flecha 215 px/s | 0,82 s | 0,58 + 1,75 s | mira no início do windup |
| Void Summoner | invocador | 450 → 1402 | 17 (só com ≥2 minions) | 38 → 49 | mantém 165 px; bolt 165 px/s | 0,96 s (+0,75 s) / 0,82 s | 0,76 + 2,0 s | cap de 2 minions |
| Emerald Slime | AoE no chão | 335 → 1062 | 14 | 46 → 59 | círculo r42 (+8) no jogador | 0,84 s | 0,62 + 1,48 s | teleporta para o splat |
| Mist Phantom | dasher | 325 → 1013 | 16 | 64 → 82 | dist ≤102; dash de 72 px | 0,78 s | 0 + 1,55 s | phasing só cosmético |
| Cursed Mimic | emboscada | baú × 4,6 | 25 | 64 | igual ao skeleton | 0,78 s | 0,52 + 1,2 s | sem torment |
| Warden / Lich / Overlord | bosses | 1280 / 2079 / 3717 (dungeon) | 18–30 (×1,2 enraged) | 48 / 44 / 54 (×1,24) | cone r90, anel r108–116, barrage 3→5 impactos r46–50 | 0,86–1,05 s (×0,76 enraged) | 0,74 + 1,55 s (0,55 + 1,05 s) | enrage a 50% |

### Simulação headless (monsters.js real + cena de dungeon real, 60 fps, 60 s)
Inimigo isolado (levelScale 1), golpes recebidos parado → andando em círculo: skull 22→0, skeleton 19→0 (0 ataques iniciados), cultist 16→0, archer 18→0, slime 20→0, ghost 22→0.

| Acampamento | T | DPS parado | DPS para-e-anda | DPS vai-e-volta | DPS em círculo | Tempo até morrer parado |
|---|---|---|---|---|---|---|
| ec_west_glade (HP 140) | 0 / 3 | 4,7 / 9,0 | 5,4 / 10,2 | 0,1 / 0,3 | 0,3 / 0,9 | 29 s / 17 s |
| fr_ruin_village (HP 228) | 0 / 3 | 19,9 / 42,1 | 17,4 / 32,5 | 6,6 / 12,2 | 0,6 / 1,0 | 12–20 s / 10,5 s |
| sc_west_guard (HP 260) | 0 / 3 | 23,1 / 44,1 | 14,7 / 32,7 | 5,4 / 10,0 | 0,6 / 2,0 | 11–16 s / 8 s |

- **Hit-stun:** Skeleton sem apanhar acerta 9 golpes em 30 s; apanhando a cada 0,4 s com knockback 90 acerta 0; a cada 0,2 s sem knockback inicia 0 ataques.
- **Fuga andando** (reação de 0,25 s): o primeiro impacto de meteor, pillar e storm é inescapável para quem está parado (cobre 25–44 px de 46–50 necessários); o anel enraged (0,80 s) é inescapável vindo do melee para todos os heróis. Correndo em linha reta, mage/necro (80 px/s) ainda tomam o meteor (49,6 px contra r50); mage, necro, paladin e cleric tomam o pillar.
- **Telegraph contra hitbox** (área de acerto com o corpo do jogador inteiro fora do telegraph): skeleton cleave 16%, skull dash 13%, slime, cultist, anel e cone de boss 0%. A cratera do meteor (rx 36) cobre 9% da área de dano (r50).
- **Padrões de boss em 90 s:** Warden mantido à distância na fase 1 usa 9 meteoros, 3 anéis e 2 cones; o Lich à distância nunca usa o anel (10 pilares e 4 volleys na fase 1). O DPS de boss em melee e à distância é parecido (warden 12,6 contra 11,7).
- **Pathing:** 109 perseguições aleatórias nos 3 dungeons, 36,7% sem chegar em 2,5× o tempo do caminho BFS; entre pares dentro do aggro que exigem desvio, 21% travam. Um pilar parou um skeleton totalmente.
- **Farm de summoner** (minions mortos ao nascer): 16 kills/min; 267 XP/min (ls 1.4, elite), 366 XP/min (ls 1.9), 648 XP/min (ls 1.9, T3). Limpar o mesmo acampamento rende no máximo cerca de 146 XP/min (respawn de 44 s).
- **Volatile:** a explosão na morte causa 51 de dano em T0 e 97 em T3 (elite ls 1.9, damageMult 4,41), sem aviso.
- **Dungeons:** 4 / 4 / 5 vanguards, só skull, skeleton e cultist. O overworld tem 28 mobs, 11 elites (39%); os 5 summoners são todos elite.
- **Custo da IA:** 0,35 ms/frame ocioso, 0,87 ms/frame com 39 mobs em aggro.

Scripts em /private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/enemies/ (harness.mjs, sim_roster.mjs, sim_pack.mjs, sim_line.mjs, sim_boss.mjs, sim_stuck.mjs, sim_hurtlock.mjs, sim_farm.mjs, sim_block.mjs, geom2.mjs, escape.mjs, roster.mjs, perf_ai.mjs); snapshot do código em .../enemies/snap/.

</details>

| ID | Sev. | Título | Onde | Esforço |
|---|---|---|---|---|
| EN1 | alto | Andar sem parar anula o dano de todos os inimigos: ninguém antecipa o movimento do jogador | `src/game/monsters.js:3413` | 4 h |
| EN2 | alto | A tecla R respawna todos os acampamentos na hora: farm infinito de elites e botão de fuga | `src/main.js:444` | 1 h |
| EN3 | alto | O hit-stun de 0,22 s pausa o windup e permite travar melee para sempre | `src/game/skills.js:1424` | 2 h |
| EN4 | alto | Telegraph dos barrages de boss mostra a posição antiga; o primeiro impacto cai sem aviso no chão | `src/game/monsters.js:3995` | 3 h |
| EN5 | alto | Summoner é uma fonte infinita de XP, ouro e cura sem risco | `src/game/monsters.js:3466` | 1 h |
| EN6 | médio | Pathing guloso faz monstros travarem em paredes e pilares | `src/game/monsters.js:2858` | 4 h |
| EN7 | médio | O afixo Frostbound não faz nada (e ainda reduz o knockback do jogador) | `src/game/monsters.js:810` | 1 h |
| EN8 | médio | Explosão do elite Volatile na morte causa até 97 de dano sem nenhum aviso | `src/game/monsters.js:2248` | 1 h |
| EN9 | médio | Hitbox do Skeleton e do Skull maior que o telegraph (acerta ao lado e atrás) | `src/game/monsters.js:3721` | 1 h |
| EN10 | médio | Bosses com 3 padrões, fase 2 só acelera, e distância força sempre o mesmo ataque | `src/game/monsters.js:3605` | 6 h |
| EN11 | médio | Bosses e elites sem resistência a CC: freeze e stun cancelam qualquer ataque | `src/game/skills.js:784` | 2 h |
| EN12 | médio | Dungeons com 4–5 inimigos de só 3 tipos; o espaçamento das ondas é por relógio, não por combate | `src/world/dungeons.js:749` | 3 h |
| EN13 | médio | HP dos inimigos escala duas vezes com levelScale (curva quase quadrática) | `src/game/monsters.js:1161` | 1 h |
| EN14 | médio | Torment só multiplica números; mimic e eventos ignoram torment e região | `src/game/monsters.js:780` | 2 h |
| ENM1 | médio | Aggro e conjuração sem linha de visão: cultist acerta void-circle através das paredes do dungeon | `src/game/monsters.js:3545` | 2 h |
| EN15 | baixo | Projéteis inimigos ignoram afixos de elite e armadura ao bloquear | `src/game/skills.js:6276` | 1 h |
| EN16 | baixo | Afixo Swift como segundo afixo não reduz o cooldown | `src/game/monsters.js:3210` | 0.25 h |
| EN17 | baixo | Mob de acampamento pode respawnar a 43 px do jogador e entrar em aggro na hora | `src/game/monsters.js:1756` | 0.5 h |
| EN18 | baixo | Cerca de 250 linhas de modo arena por ondas mortas | `src/game/monsters.js:1572` | 1 h |
| EN19 | baixo | Papéis sobrepostos (skull e ghost iguais) e excesso de elites | `src/game/monsters.js:3111` | 3 h |

#### EN1 · Andar sem parar anula o dano de todos os inimigos: ninguém antecipa o movimento do jogador
- **Severidade:** alto · **Tipo:** gameplay · **Onde:** `src/game/monsters.js:3413` · **Esforço:** 4 h · medido · ajustado pelo revisor
- **Evidência:** O archer captura o alvo no início do windup: `targetWx: player.wx, targetWz: player.wz` (3413); o mesmo padrão aparece em 3491 (summoner), 3570 (cultist) e 3655 (boss). A flecha voa para esse ponto depois de 0,82 s. Os melee têm velocidade 44–64 contra 80–94 dos heróis. Simulação: jogador andando em círculo recebeu 0 golpes de skull, skeleton, cultist, archer, slime e ghost em 60 s. Em packs, o DPS cai 95–98% (sc_west_guard T3: 44,1 → 2,0; fr_ruin_village T3: 42,1 → 1,0).
- **Impacto:** Quem não para de andar fica praticamente imune em qualquer zona e tier de torment; o dano só acontece quando o jogador para para atacar. O combate vira 'andar e soltar skill' sem risco.
- **O que fazer:** (1) Em executeArcherShot, executeCultistSpell e no void-bolt do summoner, recalcular a mira no disparo com antecipação parcial: alvo = posição atual + velocidade do jogador × (distância/velocidade do projétil) × 0,5, limitando a correção a cerca de 25° da linha telegrafada. (2) Nos círculos (slime, void-circle, barrages), seguir o jogador nos primeiros 60% do windup e travar depois, atualizando m.telegraph.wx/wz. (3) No execute do skeleton e do mimic, dar um avanço de cerca de 24 px na direção do golpe. Isso mantém o telegraph legível e devolve risco ao movimento.
- **Revisor:** Conferido: archer (3413), void-bolt do summoner (3491) e fire-bolt do cultist (3570) gravam player.wx/wz no início do windup, e executeArcherShot (3732) mira nesse ponto. Slime e void-circle também ficam presos à posição inicial. O que não bate são as velocidades. 44–64 é só a base: com o approxWave/levelScale, skull chega a 77, ghost a 82 e skeleton a 60 em ls 1.9 (348/397/660). O afixo Swift multiplica por 1,38 (744), então um ghost Swift em ls 1.9 anda cerca de 113 px/s, mais rápido que qualquer herói andando. Do outro lado, o herói tem sprint grátis (Shift/V, ×1,25, heroes.js:1403-1404, sem custo em skills.js:865), que é cancelado ao atacar (skills.js:2035). A tese de que nada antecipa o jogador se mantém. 'Imune em qualquer zona' é exagero para elites Swift em ls alto. Os números de DPS medidos são plausíveis pelo código.

#### EN2 · A tecla R respawna todos os acampamentos na hora: farm infinito de elites e botão de fuga
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/main.js:444` · **Esforço:** 1 h · leitura de código · ajustado pelo revisor
- **Evidência:** `if (act === 'respawn') { respawnCurrentZone(); }` (main.js:1415) chama `scene._campCooldowns?.clear?.(); monsterManager.syncWithScene(scene, ...)` (444-452). O syncWithScene apaga `monsters`, `projectiles`, `pickups` e `timedEvents` (monsters.js:1283-1289). Elites dropam sempre gear 'rare+' e um core.
- **Impacto:** O jogador pode farmar um acampamento de elites a cada poucos segundos, ignorando o respawn de 36–44 s. Também pode apertar R no meio de um barrage letal para limpar projéteis e meteoros, e perde sem aviso o loot que estiver no chão.
- **O que fazer:** Tirar KeyR e btn-respawn do modo 'playing' (ou deixar só atrás de uma flag de debug). Se for mantido, liberar apenas no overworld, sem nenhum mob em aggro, respeitando _campCooldowns e sem limpar pickups. Em dungeon e Boss Rush, bloquear sempre.
- **Revisor:** Confirmado, com linhas atualizadas: respawnCurrentZone fica em main.js:453-469, o dispatch em main.js:1481, o KeyR em input.js:266-267 e o botão em index.html:1372. No overworld ele limpa _campCooldowns, e o syncWithScene (monsters.js:1283-1290) zera monsters, projectiles, pickups (inclusive os drops de gear) e timedEvents. O impacto é maior do que o relatado. Num dungeon antes do boss morrer, R recria o boss com HP cheio no meio da luta (1404-1414). Em Boss Rush, o syncWithScene chama startBossRushWave(1), que reinicia a run na onda 1 e zera o timer. A tecla fica ao lado de Q/E/1-5, então é fácil apertar sem querer.

#### EN3 · O hit-stun de 0,22 s pausa o windup e permite travar melee para sempre
- **Severidade:** alto · **Tipo:** gameplay · **Onde:** `src/game/skills.js:1424` · **Esforço:** 2 h · medido · confirmado
- **Evidência:** `if (m.kind !== 'skull' && !isDot && !m.isBoss) { m.hurtTimer = 0.22; }` (skills.js:1424) e a IA só roda com `m.hurtTimer <= 0` (monsters.js:2448), então o elapsed do telegraph congela. Simulação de 30 s: Skeleton sem apanhar acerta 9 golpes; apanhando a cada 0,4 s (cadência do ataque básico, cancelAt de cerca de 0,4 s) com knockback 90, acerta 0; a cada 0,2 s, inicia 0 ataques.
- **Impacto:** Um ataque básico contínuo neutraliza Skeleton, Mimic e outros melee, e um companion ou summon somado fecha o lock. O telegraph fica parado na tela, o que confunde a leitura.
- **O que fazer:** Em applyDamageToMonster, não aplicar hurtTimer quando m.attackState?.phase === 'telegraph' e o progresso passar de 50%. Dar imunidade a flinch de 1,0 s depois de cada flinch (m.flinchImmune). No skeleton e no mimic, reduzir o knockback durante o telegraph (kbScale × 0,3).
- **Revisor:** Confirmado: skills.js:1424-1425 põe hurtTimer=0.22 em todo acerto não-DoT, exceto skull e boss. Em monsters.js:2448 a IA (que é quem incrementa st.elapsed) só roda com hurtTimer<=0, então o telegraph congela. No telegraph o monstro não anda, mas o knockback (90×0,78 no skeleton, cerca de 8 px por golpe) se acumula, e por isso o cleave executado de m.wx erra. Também vale para archer, cultist e summoner, cujo windup congela do mesmo jeito. A recomendação é segura.

#### EN4 · Telegraph dos barrages de boss mostra a posição antiga; o primeiro impacto cai sem aviso no chão
- **Severidade:** alto · **Tipo:** gameplay · **Onde:** `src/game/monsters.js:3995` · **Esforço:** 3 h · leitura de código · ajustado pelo revisor
- **Evidência:** meteor, pillar e storm: `const base = player && player.hp > 0 ? player : { wx: st.targetWx, wz: st.targetWz };` (3995/4028/4060). O impacto k=0 cai na posição atual do jogador, não no círculo de 0,86 s desenhado em targetWx; os impactos k≥1 caem com spread aleatório de ±75/±45 sem círculo nenhum. O dano sai 0,62/0,56/0,76 s depois com r50/46. A cratera do meteor tem rx 36, ou seja, 9% da área de dano. Calculado: parado com 0,25 s de reação, nenhum herói escapa andando do meteor nem do pillar; correndo em linha reta, mage e necro (80 px/s) tomam o meteor e mage, necro, paladin e cleric tomam o pillar.
- **Impacto:** O aviso visível mente. O jogador sai do círculo e mesmo assim é atingido por algo que só aparece no céu; parece injusto, sobretudo no Lich e no Warden.
- **O que fazer:** Usar st.targetWx/targetWz no k=0 (e como base do spread dos k≥1). Para os k≥1, criar uma lista nova manager.groundWarnings (com update e expiração no manager e um loop no renderer chamando drawTelegraph(frame, tel, tel, ...)) com raio igual ao de dano. Alternativa mínima: igualar o raio de dano ao visual da FX (cerca de 36–40) e manter a mira em targetWx.
- **Revisor:** O núcleo está certo. Nas linhas 3995/4028/4060, o impacto k=0 usa a posição ATUAL do jogador na hora do execute, e não o círculo r56 desenhado em targetWx. Os impactos k≥1 têm spread aleatório. O dano é r50/46/46 em 0,62/0,56/0,76 s, e o rx 36 da cratera do meteor confere (meteor.js:74). Três correções. (1) Não é 'sem aviso no chão': o meteor desenha um floorLight crescente de r30 a r70 durante o voo (meteor.js:164), o flame-pillar tem chão rachando e brilhando antes do ERUPT (0,55 s), e o lightning-strike tem um sigilo no chão. O problema é que a dica visual não bate com o raio de dano e nem com o círculo do telegraph. (2) A conta de 'correndo em linha reta' ignora o sprint grátis (×1,25): com sprint, todos os heróis escapam do meteor e do pillar (0,62×100=62>50; 0,56×100=56>46). A conta de 'parado com 0,25 s de reação' continua certa mesmo com sprint. (3) manager.groundWarnings não existe: drawTelegraph só é chamado para m.telegraph de monstros vivos (renderer.js:4708).

#### EN5 · Summoner é uma fonte infinita de XP, ouro e cura sem risco
- **Severidade:** alto · **Tipo:** balance · **Onde:** `src/game/monsters.js:3466` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** `if (aliveMinions < 2)` → invoca de novo; o void-bolt só sai com 2 minions vivos. `minion.isSummoned = true` (3798) só bloqueia o drop de gear; XP, moedas e 44% de chance de coração ou mana continuam. Medido: 16 kills/min, 366 XP/min (elite ls 1.9, T0) e 648 XP/min (T3); com os minions mortos, o summoner nunca ataca. Limpar o acampamento rende no máximo cerca de 146 XP/min.
- **Impacto:** Ficar parado ao lado de um summoner rende 2,5× mais XP que jogar normalmente, com cura infinita. Todos os 5 summoners do overworld são elite, então o exploit está em todas as zonas.
- **O que fazer:** No bloco de morte, para m.isSummoned: XP e moedas × 0,15 e nenhum drop de coração ou mana. Limitar cada summoner a 6 invocações na vida (m.summonsLeft) e dar 6 s de cooldown entre invocações.
- **Revisor:** Confirmado: `if (aliveMinions < 2)` (3467) invoca de novo, e o void-bolt só sai com 2 minions vivos. isSummoned (3798) só bloqueia material e gear comum. XP e moedas escalam com o damageMult do minion (levelScale = dmgMult×0,78), e coração/mana caem em 44% das mortes. O ciclo de 0,96+0,76+2,0 s dá cerca de 16 invocações/min, o que bate com o medido. Os 5 summoners do overworld são elite (overworld.js:1504/1511/1518/1524/1532), e o evento unstable_rift traz um 'Rift Weaver' elite também na Emerald Crossing. Os minions ainda contam para quests 'kill'.

#### EN6 · Pathing guloso faz monstros travarem em paredes e pilares
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/monsters.js:2858` · **Esforço:** 4 h · medido · confirmado
- **Evidência:** stepChaseWithSlide escolhe o candidato que minimiza a distância euclidiana até o alvo, o que cai em mínimos locais. Medido nos 3 dungeons: 36,7% de 109 perseguições aleatórias não chegaram em 2,5× o tempo do caminho BFS; 21% entre pares dentro do aggro que exigem desvio. Um skeleton em [17,10] ficou parado atrás de um pilar a caminho de [22,5].
- **Impacto:** Inimigos ficam encostados na parede enquanto o jogador ranged os mata de graça, e o combate em dungeon parece bugado.
- **O que fazer:** Flow-field BFS no solidGrid do dungeon (45×28 tiles de 32 px), recalculado quando o jogador muda de tile. Quando o passo direto ficar bloqueado (directMove < 0,55·want), perseguir o centro do próximo tile do campo. No overworld, a mesma ideia numa janela local de 24×24 tiles.
- **Revisor:** Conferido: stepChaseWithSlide (2858-2911) é guloso (passo direto e 6 candidatos pontuados pela distância euclidiana), sem pathfinding. findChaseTarget só trata a porta do boss. O solidGrid existe em dungeons.js:401 com 45×28 tiles de 32 px. A medição é plausível pelo código.

#### EN7 · O afixo Frostbound não faz nada (e ainda reduz o knockback do jogador)
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/monsters.js:810` · **Esforço:** 1 h · leitura de código · confirmado
- **Evidência:** `if (hasAffix('frostbound')) { player.vx = (player.vx || 0) * 0.35; player.vz = ... }`, mas o movimento do herói usa `move.moveX * player.speed` (heroes.js:1405); vx e vz são só knockback (heroes.js:1425-1430).
- **Impacto:** Um dos 5 afixos de elite não tem efeito real; o jogador só toma menos empurrão.
- **O que fazer:** Criar player.chillTimer = 1,2 s e multiplicar speedMult por 0,6 em heroes.js:1404 enquanto o timer estiver ativo, com skin 'ice' no herói e ícone no HUD.
- **Revisor:** Confirmado: dealMonsterDamage (810-813) multiplica player.vx/vz por 0,35 logo depois de takeDamage, que acabou de somar o knockback (heroes.js:1520-1521). O movimento usa move.moveX × speed (heroes.js:1405), então o afixo só reduz o empurrão, o que ajuda o jogador. A linha 1404 do speedMult indicada na recomendação está certa.

#### EN8 · Explosão do elite Volatile na morte causa até 97 de dano sem nenhum aviso
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/game/monsters.js:2248` · **Esforço:** 1 h · medido · ajustado pelo revisor
- **Evidência:** `player.takeDamage(Math.round(22 * (m.damageMult || 1)), ...)` no mesmo frame da morte, dentro de 68 px. Medido: elite ls 1.9 com 51 de dano em T0 e 97 em T3 (damageMult 4,41), cerca de 35% do HP de um herói nível 15. A 'explosão' on-hit do volatile é só visual.
- **Impacto:** Pune o melee por acertar o golpe final, sem chance de reação; parece dano aleatório.
- **O que fazer:** Na morte, empurrar para uma lista nova de avisos de chão (a mesma infraestrutura da EN4, desenhada com drawTelegraph 'circle' r68) e um timedEvent de 0,8 s que aplica o dano. Sem essa infraestrutura, a alternativa mínima é reduzir o raio para cerca de 48 e aplicar o dano com 0,5 s de atraso via timedEvents, mostrando a FX burningMod no local.
- **Revisor:** Confirmado em 2240-2250: 22×damageMult dentro de 68 px, no mesmo frame da morte, sem telegraph. As contas 51/97 conferem antes da armadura, mas takeDamage aplica armorMitigation de até 72% (heroes.js:1488/1502), então o dano real é menor. A recomendação parte de uma premissa errada: o void-circle do cultist não desenha telegraph durante o atraso de 0,52 s (é só darkExplosion), e o monstro morto sai do array, então não existe hoje mecanismo para desenhar um aviso sem um monstro vivo.

#### EN9 · Hitbox do Skeleton e do Skull maior que o telegraph (acerta ao lado e atrás)
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/game/monsters.js:3721` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** Cleave: `fwdProj >= -8 && fwdProj <= 58 && sidePerp <= 28` (retângulo) contra um cone desenhado com r56 e semiângulo 0,68. Skull: o dash testa `Math.abs(player.wx - m.wx) <= 22` (3159) a partir do ponto inicial, contra uma linha desenhada de 0..76 × ±11. Amostragem: 16% (cleave) e 13% (skull) da área de acerto ficam com o corpo do jogador inteiro fora do telegraph.
- **Impacto:** O jogador encostado ao lado de um esqueleto ou atrás do skull toma o golpe mesmo fora da área marcada.
- **O que fazer:** No executeSkeletonCleave, usar o mesmo teste de cone do telegraph (dist ≤ 56 + raio do jogador e ângulo ≤ 0,68 + folga de 0,1). No skull, desenhar a linha começando em −22 ou ignorar \|dx\| atrás da direção do dash.
- **Revisor:** Confirmado: o cleave (3714-3721) testa um retângulo fwd −8..58 × lateral 28, contra o cone r56 / 0,68 rad desenhado (renderer.js:2736-2766). O retângulo cobre a região lateral próxima à origem e atrás (−8..0), onde o cone não chega. O dash do skull (3157-3161) testa |dx|≤22 e |dz|≤18 desde o primeiro frame, contra uma linha 0..76 × ±11. Os percentuais medidos são plausíveis.

#### EN10 · Bosses com 3 padrões, fase 2 só acelera, e distância força sempre o mesmo ataque
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/game/monsters.js:3605` · **Esforço:** 6 h · medido · ajustado pelo revisor
- **Evidência:** `m.castToggle = (m.castToggle + 1) % 3`: o cone exige ≤105 px e o anel ≤135 px, senão cai no barrage. O enrage (2145-2150) só faz speed ×1,24, haste 0,76, cooldown 1,05 e dano ×1,2. Medido em 90 s: Warden à distância usou 9 meteoros, 3 anéis e 2 cones na fase 1; o Lich à distância usou 0 anéis. Anel enraged com 0,80 s é inescapável andando a partir do melee para todos os heróis.
- **Impacto:** As lutas de boss ficam repetitivas e previsíveis; a fase 2 não traz novidade, e quem mantém distância só vê barrages.
- **O que fazer:** Escolher o padrão entre os válidos para a distância atual em vez de cair no barrage. Adicionar um padrão exclusivo da fase 2 por boss: investida em linha do Warden (line telegraph de 1,0 s), Lich invocando 2 skulls e criando uma parede de gelo, Overlord com linhas de raio giratórias. Manter o windup do anel enraged em pelo menos 0,95 s.
- **Revisor:** O castToggle%3 com limites de 105/135 está certo (3605-3690), e o Lich tem frost-volley sem limite de distância, então nunca usa o anel à distância. Corrigir 'fase 2 só acelera': além de speed ×1,24, haste 0,76, cd 1,05 e dano ×1,2, o enrage aumenta a contagem dos ataques (meteor 3→5, storm 3→5, pillar 3→4, frost-volley 3→5 com span maior) e reduz o recover de 0,74 para 0,55 s. É mais denso, mas sem padrão novo. O anel enraged (1,05×0,76=0,80 s) é inescapável a partir de 48 px andando com 0,25 s de reação. Com sprint, o ranger quase sai do anel do Warden (≈112 > 108), e todos os heróis têm blink (cd ≈0,85 s).

#### EN11 · Bosses e elites sem resistência a CC: freeze e stun cancelam qualquer ataque
- **Severidade:** médio · **Tipo:** balance · **Onde:** `src/game/skills.js:784` · **Esforço:** 2 h · leitura de código · confirmado
- **Evidência:** applyStatusToMonster 'frozen' (784) e 'stunned' (805) fazem `m.telegraph = null; m.attackState = null;` sem checar isBoss e sem retornos decrescentes. Há 18 fontes de stun ou freeze em skills.js (0,65–2,4 s, parry 2,2 s); o loop pula a IA enquanto frozenSolid ou stunned (monsters.js:2448).
- **Impacto:** Builds de CC interrompem os telegraphs dos bosses e encurtam a luta. Na outra ponta, o boss interrompido volta a atacar de imediato, porque o aiCooldown não é reposto.
- **O que fazer:** Para isBoss: duração de CC × 0,5 e m.ccImmune = 3 s depois de cada CC. Telegraph com progresso de 70% ou mais não pode ser cancelado (super armor). Ao cancelar, repor m.aiCooldown em 0,6 s.
- **Revisor:** Confirmado: applyStatusToMonster frozen (784-788) e stunned (805-810) anulam telegraph e attackState sem checar isBoss nem ter retornos decrescentes. O loop também anula em 2433-2436. A contagem é maior que 18: há cerca de 22 pontos aplicando 'stunned', 'frozen' ou 'electrified' em skills.js, incluindo o OVERLOAD (1528). O aiCooldown não é reposto, então o boss ataca logo que o CC acaba.

#### EN12 · Dungeons com 4–5 inimigos de só 3 tipos; o espaçamento das ondas é por relógio, não por combate
- **Severidade:** médio · **Tipo:** content · **Onde:** `src/world/dungeons.js:749` · **Esforço:** 3 h · medido · confirmado
- **Evidência:** `const kind = ch === '1' ? 'skull' : ch === '2' ? 'skeleton' : 'cultist'`. Contagem medida: crypt 4, catacombs 4, sanctum 5. `spawnDelaySec: (waveIndex - 1) * waveInterval` (764) é disparado por timer a partir da entrada na cena (monsters.js:1355); encounterMaxActive nunca limita os vivos. Archer, summoner, slime e ghost nunca aparecem em dungeon.
- **Impacto:** O dungeon é curto e pouco variado antes do boss; as 'ondas' aparecem independentemente do progresso, às vezes em salas vazias.
- **O que fazer:** Adicionar os códigos de layout '4'–'7' para archer, summoner, slime e ghost e de 8 a 12 vanguards por dungeon. Disparar a próxima onda quando os vanguards vivos ficarem abaixo de encounterMaxActive, ou quando o jogador entrar na sala, em vez de usar o timer fixo.
- **Revisor:** Confirmado em dungeons.js:749. Contei os layouts: crypt 2 skull, 1 skeleton e 1 cultist (4); catacombs 1, 2, 1 (4); sanctum 1, 2, 2 (5). spawnDelaySec é por timer a partir do syncWithScene (monsters.js:1352-1371). encounterMaxActive só calcula o waveIndex e não limita os vivos.

#### EN13 · HP dos inimigos escala duas vezes com levelScale (curva quase quadrática)
- **Severidade:** médio · **Tipo:** balance · **Onde:** `src/game/monsters.js:1161` · **Esforço:** 1 h · medido · ajustado pelo revisor
- **Evidência:** `const approxWave = Math.max(1, Math.round(((s.levelScale || 1) - 1) * 4) + 1);` e depois `(485 + (wave - 1) * 80) * scale` (382). Medido de ls 1,0 para 1,9: skeleton 485 → 1530 HP (×3,15), contra dano ×1,9 e velocidade +16. Elite volatile ghost ls 1.9 em T3: 4094 HP.
- **Impacto:** As zonas finais viram esponjas de dano: o tempo para matar cresce bem mais rápido que a ameaça, e a luta fica arrastada.
- **O que fazer:** Corrigir só o HP: nas funções make*, calcular o maxHp com o termo de wave sem `* scale` (ou passar um hpWave=1 separado), mantendo o wave na velocidade. Depois, rebalancear em playtest.
- **Revisor:** Os números conferem: approxWave em ls 1.9 é 5, e o skeleton fica com (485+4×80)×1,9 = 1530 HP, contra dano ×1,9 e speed 60. O risco está na recomendação: o wave também entra na fórmula de speed de todos os mobs (348/397/449/503/556/608/660). Passar wave=1 reduziria a velocidade dos mobs de zona alta e pioraria a EN1. Que o TTK cresça mais rápido que a ameaça vale contra o dano do inimigo; contra o DPS do herói não foi medido.

#### EN14 · Torment só multiplica números; mimic e eventos ignoram torment e região
- **Severidade:** médio · **Tipo:** balance · **Onde:** `src/game/monsters.js:780` · **Esforço:** 2 h · medido · ajustado pelo revisor
- **Evidência:** applyTormentScaling: HP ×(1+0,45t), dano ×(1+0,3t), +1 afixo. Medido: parado, o tempo até morrer cai de 12–29 s para 8–11 s em T3, mas em círculo o DPS fica em 1–2. spawnMimicAmbush (1263) não chama applyTormentScaling. Os eventos usam `levelScale: 1.3` fixo (1247) em todas as regiões (camps vão de 1,0 a 1,9). As 3 tiers liberam de uma vez (sceneManager.js:150-151).
- **Impacto:** O torment só pune quem fica parado; o mimic vira loot fácil em T3; o evento na zona inicial é mais forte que a zona e o das zonas finais é mais fraco.
- **O que fazer:** Por tier: cooldown dos inimigos −10%, antecipação de mira (EN1) ativa a partir de T1 e +1 mob por acampamento a partir de T2. Chamar applyTormentScaling(mimic, torment) em spawnMimicAmbush. No evento, usar o levelScale médio dos acampamentos da regionId.
- **Revisor:** Os números de applyTormentScaling conferem (780-796), e o '+1 afixo' vale só para elites. spawnMimicAmbush (1262-1272) não chama applyTormentScaling: confirmado. O título erra quanto aos eventos: spawnDynamicEventEncounters passa por spawnFromCampSpec, que chama applyTormentScaling (≈1196), então os eventos ESCALAM com torment. O que eles ignoram é a região (levelScale 1.3 fixo em 1247; os eventos vão da Emerald, 1.0–1.25, à Mire, 1.7–1.9). O mimic varia um pouco por região pelo chest.maxHp (85/105/130 ×4,6). O desbloqueio das 3 tiers de uma vez está confirmado (sceneManager.js:150-151).

#### ENM1 · Aggro e conjuração sem linha de visão: cultist acerta void-circle através das paredes do dungeon
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/game/monsters.js:3545` · **Esforço:** 2 h · leitura de código · achado pelo revisor
- **Evidência:** A aggro é só por distância: `triggeredByProximity = player && player.hp > 0 && distToPlayer <= (m.aggroRadius || 155)` (2962), com vanguardAggroRadius 175–185 nos dungeons. O cultist conjura com `m.aiCooldown <= 0 && absDx <= 265 && Math.abs(dz) <= 85` (3545) e mira `clampPosSafe(player.wx, player.wz, 8, ctx)` (3548). O dano do void-circle (executeCultistSpell, cerca de 4086-4100) não checa parede. Só os projéteis checam isWallBlocked (2003). Os dungeons têm 1–2 cultists ('3' no layout) entre paredes de tiles de 32 px. Não medido.
- **Impacto:** O jogador toma círculos de dano vindos de um inimigo em outra sala, sem linha de visão. Somado ao pathing guloso (EN6), o cultist fica preso atrás da parede, mas continua acertando.
- **O que fazer:** Criar hasLineOfSight(ax, az, bx, bz) amostrando isWallBlocked a cada 16 px no segmento, como o renderer/scene já expõem. Exigir LOS para a aggro por proximidade nos dungeons (manager.mode === 'dungeon') e para iniciar qualquer windup ranged ou de círculo (cultist, archer, summoner).

#### EN15 · Projéteis inimigos ignoram afixos de elite e armadura ao bloquear
- **Severidade:** baixo · **Tipo:** bug · **Onde:** `src/game/skills.js:6276` · **Esforço:** 1 h · leitura de código · confirmado
- **Evidência:** `player.takeDamage(pr.damage || 15, pr.wx, pr.wz, ctx)` sem o atacante; o p.onHit (que chama dealMonsterDamage) nunca roda quando o projétil acerta o jogador (monsters.js:2106-2114). No ramo defendido, `player.hp = Math.max(0, player.hp - defRes.damage)` (6268) não aplica armorMitigation, ao contrário de takeDamage (heroes.js).
- **Impacto:** Elites ranged (os 5 summoners, o cultist elite) nunca ativam Vampiric nem Frostbound; bloquear uma flecha com armadura alta dá mais dano que bloquear um golpe melee.
- **O que fazer:** Guardar p.sourceMonster ao criar o projétil e, em resolveIncomingProjectileOnPlayer, passar esse atacante e chamar um hook de afixo exportado de monsters.js. Aplicar (1 − armorMit × 0,5) no ramo defendido.
- **Revisor:** Confirmado: resolveIncomingProjectileOnPlayer chama takeDamage sem atacante (6276), e o p.onHit não roda quando o projétil acerta o jogador (monsters.js:2097-2114), então Vampiric e Frostbound nunca disparam em ranged. No ramo defendido (6268) falta o (1 − armorMit×0,5) que takeDamage aplica (heroes.js:1493).

#### EN16 · Afixo Swift como segundo afixo não reduz o cooldown
- **Severidade:** baixo · **Tipo:** bug · **Onde:** `src/game/monsters.js:3210` · **Esforço:** 0.25 h · leitura de código · confirmado
- **Evidência:** `const swiftFactor = m.affix === 'swift' ? 0.75 : 1;` e `m.aiCooldown = m.affix === 'swift' ? 1.1 : 1.55` (3171) olham só o afixo primário; o Swift adicionado como segundo afixo em torment (attachSingleEliteAffix) só altera a velocidade.
- **Impacto:** O mesmo afixo tem força diferente conforme a ordem, e o jogador não tem como saber.
- **O que fazer:** Extrair o helper hasAffix(m, key) já usado em dealMonsterDamage e usá-lo nas duas linhas.
- **Revisor:** Confirmado: 3171 e 3210 olham só m.affix. O Swift como segundo afixo (attachSingleEliteAffix, 742-744) só altera a velocidade. hasAffix hoje é uma closure local em dealMonsterDamage (809).

#### EN17 · Mob de acampamento pode respawnar a 43 px do jogador e entrar em aggro na hora
- **Severidade:** baixo · **Tipo:** ux · **Onde:** `src/game/monsters.js:1756` · **Esforço:** 0.5 h · leitura de código · confirmado
- **Evidência:** `player && Math.hypot(player.wx - spec.wx, player.wz - spec.wz) < 42` é a única trava de respawn; com aggroRadius 150, o mob nasce com poof dentro do alcance de aggro.
- **Impacto:** O jogador que descansa ou cura no acampamento leva uma emboscada do nada.
- **O que fazer:** Exigir distância maior que aggroRadius + 60 (cerca de 210 px) ou o ponto fora do frame da câmera; caso contrário, adiar mais 2 s.
- **Revisor:** Confirmado em 1755-1761: a única trava é 42 px, e a aggro acontece no frame seguinte por proximidade (2961-2964, raio 150).

#### EN18 · Cerca de 250 linhas de modo arena por ondas mortas
- **Severidade:** baixo · **Tipo:** code-quality · **Onde:** `src/game/monsters.js:1572` · **Esforço:** 1 h · leitura de código · confirmado
- **Evidência:** spawnWave (1572-1716), resetArena (1717), portal e limpeza de onda da arena (2554-2580, 2624-2670) e getBiomeForWave não têm chamador fora do próprio arquivo; o syncWithScene sempre põe mode em overworld, dungeon ou boss_rush no boot. O botão ainda se chama 'Respawn Camps / Wave (R)'.
- **Impacto:** Ruído para quem mexe na IA e no spawn: duas implementações de spawn, só uma viva.
- **O que fazer:** Remover spawnWave, resetArena, os blocos `manager.mode === 'arena'`, getBiomeForWave e onWaveCleared em main.js:417; depois, rodar o build e entrar em overworld e dungeon para confirmar.
- **Revisor:** Confirmado: o modo inicial é 'arena' (1111), mas o boot chama sceneManager.reset, que faz syncWithScene no overworld (sceneManager.js:1263; main.js:1316) antes do primeiro update. spawnWave, resetArena, os blocos 'arena' e getBiomeForWave não têm chamador vivo. O onWaveCleared fica em main.js:423, não em 417.

#### EN19 · Papéis sobrepostos (skull e ghost iguais) e excesso de elites
- **Severidade:** baixo · **Tipo:** content · **Onde:** `src/game/monsters.js:3111` · **Esforço:** 3 h · leitura de código · confirmado
- **Evidência:** O ghost repete o arquétipo dash do skull; `m.ghostPhasing = true` só muda o alpha para 0,42 (2514), sem atravessar parede nem ficar invulnerável. O dash do skull é só horizontal (dir ±1), então em mundo top-down ele é inofensivo com \|dz\| > 22. O overworld tem 11 de 28 mobs elite (39%), os 5 summoners são elite e os acampamentos finais são 100% elite (overworld.js:1515-1533).
- **Impacto:** Pouca variedade de ameaça; elite deixa de ser especial e o farm de gear rare+ fica fácil.
- **O que fazer:** Ghost: atravessar pilares e paredes no dash e não poder ser alvo por 0,2 s. Skull: dash em 8 direções. Reduzir para 1 elite por região e criar um arquétipo novo de baixo custo (por exemplo, escudeiro que bloqueia golpes frontais ou curandeiro que cura aliados) reusando poses existentes.
- **Revisor:** Confirmado: ghostPhasing só é lido em 2513-2514 (alpha). As contagens batem (28 mobs, 11 elites, 5 summoners elite, e sc_west_guard, sd_mesa_summit e tm_south_bog 100% elite). Ressalva: o dash do ghost já é omnidirecional (dirX/dirZ, 3141-3143), ao contrário do skull, então os dois não são idênticos.

---

<a id="feel"></a>
## Game feel, input e áudio

A latência de entrada é boa: tecla e mouse chegam à ação em 0 a 1 frame, porque flushCombatActions roda antes de player.update no mesmo tick. A sensação de combate é que sofre. Não há buffer de input nem ataque ao segurar o botão, e 73 a 91% de cada ação descarta comandos em silêncio. Na simulação, quem clica a cada ~0,35 s perde cerca de 49% dos cliques e ataca 1,45 vez/s em vez de ~2,2/s. O controle tem falhas graves. Com o mouse parado sobre o canvas, a mira volta para o cursor assim que o analógico direito é solto (reproduzido). Os cards de upgrade, a seleção de herói e os menus só aceitam clique, e não existe botão de pausa no pad. Há duas armadilhas de teclado: R reseta a zona e apaga o loot do chão sem confirmação, e Esc seguido de reconfirmar o mesmo herói cura tudo e zera os cooldowns. No áudio, 6 nomes de cue não existem no CUE_MAP e deixam mudas 14 chamadas: os lançamentos de skill 5 do Paladino e do Ranger, materiais e cores. Inimigos comuns morrem sem som e 12 dos 13 telegraphs não têm aviso sonoro. A música tem loops de 5 a 10 s, corta seco e para em todo menu, e as opções se resumem a um mudo global que não é salvo. A maior oportunidade é barata: um buffer de 150 a 180 ms, mapear as cues faltantes para sons que já estão em vendor/plinkfx (são 274, só 50 usados) e corrigir a fonte de mira do pad. Isso muda a sensação do jogo com cerca de 5 h de trabalho.

**Pontos fortes (não quebrar):**
- O caminho de input tem latência mínima. O tick faz pollGamepad, depois processSystemAndQueueActions e flushCombatActions (main.js ~1575-1647), e a ação nasce e avança elapsed no mesmo frame em que a tecla é consumida, antes de sceneManager/player.update. É 0 a 1 frame entre evento e pose; não mexer nessa ordem.
- A limitação de vozes da plinkfx é sólida. Ela combina cooldown por som, teto de vozes com roubo da mais antiga, 4 variações pré-renderizadas com pitch/gain aleatórios sem repetir a anterior, pitch que sobe com o combo (+2,5% por hit, até +25%) e um limitador no master. Medido: 50 hits no mesmo frame tocam 1 voz, e 50 hits em 0,5 s tocam 10 vozes com no máximo 4 simultâneas.
- A higiene de input é boa. Usa e.code físico (WASD funciona em AZERTY) e mapeia o Numpad. Teclas presas são limpas em blur/visibilitychange, campos de texto são ignorados e o cleanup usa AbortController. O gamepad tem deadzone radial com reescala (0,16/0,18), gatilhos em 0,35 e magnitude analógica no movimento.
- O rebind do pad é robusto. Atribuir um botão já usado troca os dois (assignXboxButton faz o swap e mostra feedback), e suppressedUntilRelease impede que o botão capturado dispare a ação. O rumble vem acoplado ao hitstop quando dur >= 0,06.
- A confirmação de hit corpo a corpo tem várias camadas. Junta flash de 0,1 s, hitSpark/critHit, hitFlash no ator, número flutuante (crit com fonte grande dourada e flash branco nos primeiros 45 ms), sfx hit/crit com pan, knockback com decaimento exponencial, hitstop e shake. O dano no jogador também tem hurt, hitstop, shake, número vermelho, i-frames piscando e knockback.
- A câmera é independente do framerate (alpha = 1 - exp(-9*dt), atraso de ~9,6 px andando). O shake usa o máximo entre os ativos, não a soma, com teto de 10 px, então não acumula sem controle com muitos hits.

<details><summary>Números medidos/calculados</summary>

### Latência de input (estática, main.js tick)
| Etapa | Frame |
|---|---|
| keydown/mousedown vai para actionQueue | evento (entre frames) |
| consumeActions → pendingCombatActions → flushCombatActions → startPlayerAction | próximo rAF (0–16,7 ms a 60 Hz) |
| updatePlayerAction avança elapsed + render | mesmo frame |
| Impacto: Knight 0,204 s · Mage/Necro/Cleric 0,14 s · Ranger 0,16 s · Paladin sunblade ~0,11 s · hammer ~0,36 s | após o windup |

### Janelas em que o comando é descartado (extraído de skills.js com script)
- 6 ataques básicos: cancelAt/duration = 73–76% (Knight 0,42/0,56; Mage 0,39/0,52; Ranger 0,41/0,54).
- 37 skills: 67–91% (blade-combo 1,48/1,62 = 91%). Skills (kind 'skill') não cancelam em nada antes de duration, exceto o blink dos casters.

### Simulação do buffer (buffer_sim.mjs, regra idêntica a startPlayerAction, 60 fps, jitter ±40 ms)
| Clique a cada | Sem buffer | Buffer 180 ms |
|---|---|---|
| 0,30 s | 1,70 atk/s, 49% descartados | 2,25 atk/s, 26% |
| 0,35 s | 1,45 atk/s, 49% | 2,10 atk/s, 26% |
| 0,40 s | 1,40 atk/s, 44% | 2,20 atk/s, 12% |
| 0,45 s | 1,95 atk/s, 11% | 2,20 atk/s, 0% |
Com buffer, o que ainda se perde vem só de clicar mais rápido que o teto de 2,38 atk/s.

### Hitstop
- 44 chamadas a addHitstop; 25 (57%) pedem mais de 0,065 s e são achatadas pelo teto em main.js:331.
- O crit fica em 3,9 frames contra 2,7 do hit normal; o kill de boss (0,14) congela o mesmo tempo que um crit.

### Screen shake (shake_sim.mjs usando camera.js real, 60 fps)
| amp/dur | Frames com deslocamento visível | Máx. px |
|---|---|---|
| 0,5–0,65 / 0,1 | 0 | 0 |
| 0,75 / 0,14 | 2 de 8 | 1 |
| 1,4 / 0,16 | 5 de 10 | 1 |
| 2,0 / 0,22 | 8 de 13 | 2 |
| 5,0 / 0,36 | 20 de 22 | 5 |

### Áudio
- Cues: 63 definidas, 6 nomes inexistentes usados em 14 chamadas (charge 2, jump 1, magic 4, crystal 2, pickup 2, ui 2), diff feito por script.
- A vendor/plinkfx exporta 274 sons; o jogo usa 50.
- Custo de render da síntese (Node, por variação a 48 kHz): windLoop 74 ms, explosionBig 57, ghostMoan 46, bossIntro 33, portal 33, thunderCrack 30, swordClash 23, gameOver/doorOpen/chestOpen 22, explosion 18. São 11 sons acima de 16,7 ms. O preload completo (50 sons × 4 variações) custa 2,6 s de CPU.
- Música: loops de 10,24 s (overworld), 8,96 s (dungeon) e 5,28 s (boss); 18 chamadas a syncAudioState param a música ao abrir menus.
- Voice limiting: 50 hits no mesmo frame tocam 1 voz; 'frost' + 'shatter' no mesmo frame tocam 1 voz, porque compartilham o objeto `ice`.

### Mira
- Auto-aim fica desligado quando |dirZ| > 0,15. Sobram 9,6% das direções analógicas e 2 das 8 direções do teclado.
- Raio da mira no pad: 165 px. Com mouse, a skill de chão vai em qualquer ponto da tela.

### Movimento
- Velocidades de 80–94 px/s e sprint ×1,25. Atravessar o overworld (3840 px) leva 44,7 s andando e 35,7 s em sprint.

</details>

| ID | Sev. | Título | Onde | Esforço |
|---|---|---|---|---|
| GF1 | alto | Sem buffer de input e sem ataque ao segurar: 44–49% dos cliques descartados | `src/game/skills.js:2040` | 3 h |
| GF2 | alto | Gamepad: ao soltar o analógico direito, a mira volta para o cursor do mouse parado | `src/game/input.js:423` | 1 h |
| GF3 | alto | Pad não navega nos menus: upgrades, seleção de herói, NPC e pausa exigem mouse | `src/ui/hud.js:4922` | 6 h |
| GF4 | alto | Esc → seleção de herói → reconfirmar = cura total e cooldowns zerados no meio da luta | `src/main.js:825` | 1 h |
| GFM1 | alto | Guarda e parry sem cooldown nem penalidade: apertar a defesa repetidas vezes dá parry permanente e reflete projéteis | `src/game/skills.js:1978` | 1 h |
| GFM2 | alto | Drafts de upgrade e maestria pendentes são descartados ao reconfirmar o herói (Esc + Enter) e ao continuar a run, e a maestria de nível 5/10 nunca volta | `src/main.js:815` | 2 h |
| GF5 | médio | Tecla R reseta a zona sem confirmação e apaga todo o loot do chão | `src/main.js:444` | 1 h |
| GF6 | médio | 6 cues de som inexistentes deixam 14 chamadas mudas (skill 5 do Paladino/Ranger, materiais, cores) | `src/game/audio.js:64` | 0.5 h |
| GF7 | médio | Morte de inimigo comum sem confirmação: sem som, sem hitstop, remoção instantânea | `src/game/monsters.js:2396` | 1.5 h |
| GF9 | médio | Síntese de áudio trava o main thread: sons de 18–74 ms renderizados no primeiro uso e preload sem fatiamento | `vendor/plinkfx/core.js:248` | 3 h |
| GF10 | médio | Áudio sem configurações: só um mudo global, rotulado 'SFX', que também cala a música e não é salvo | `src/game/audio.js:165` | 2.5 h |
| GF12 | médio | Música: loops de 5–10 s, corte seco entre temas e silêncio total ao abrir qualquer menu | `src/game/music.js:354` | 4 h |
| GF13 | médio | Skill em cooldown ou sem recurso falha em silêncio, sem som nem pulso no slot | `src/game/skills.js:2061` | 1.5 h |
| GF14 | médio | 12 de 13 telegraphs de ataque inimigo não têm aviso sonoro | `src/game/monsters.js:3248` | 1.5 h |
| GF15 | médio | Aim assist quase inexistente e alcance do pad limitado a 165 px | `src/game/skills.js:683` | 2.5 h |
| GF18 | médio | Sprint é um toggle grátis cancelado a cada ataque; atravessar o mundo leva 45 s | `src/game/skills.js:2035` | 1 h |
| GF8 | baixo | Teto de hitstop de 0,065 s achata 25 de 44 chamadas; crit, stagger e boss kill congelam igual | `src/main.js:331` | 1 h |
| GF11 | baixo | Screen shake sem opção de reduzir, e shakes pequenos arredondados para zero | `src/engine/camera.js:75` | 1 h |
| GF16 | baixo | Números de dano: limite de 10 com descarte por ordem (FIFO), e DoT sem número | `src/game/skills.js:566` | 1.5 h |
| GF17 | baixo | Cues que compartilham o mesmo som se silenciam (frost+shatter, parry+stagger) | `vendor/plinkfx/core.js:197` | 0.5 h |
| GF19 | baixo | Gamepad consultado 7 ou mais vezes por frame, com alocações em cada chamada | `src/game/input.js:57` | 0.5 h |
| GF20 | baixo | O som 'hurt' (dano no jogador) é reutilizado como erro de UI | `src/main.js:731` | 0.3 h |
| GF21 | baixo | Sem atenuação por distância: eventos fora da tela tocam em volume cheio | `src/game/audio.js:257` | 0.5 h |
| GF22 | baixo | Câmera sem lookahead; a meia altura visível (225 px) é menor que o alcance de mira (280–380 px) | `src/engine/camera.js:140` | 1 h |
| GF23 | baixo | Clicar numa skill da barra do HUD mira na posição do botão (embaixo da tela) | `src/game/input.js:187` | 0.5 h |

#### GF1 · Sem buffer de input e sem ataque ao segurar: 44–49% dos cliques descartados
- **Severidade:** alto · **Tipo:** gameplay · **Onde:** `src/game/skills.js:2040` · **Esforço:** 3 h · medido · ajustado pelo revisor
- **Evidência:** skills.js:2040 `// Allow buffering/canceling only near the end of basic attack recovery` / `if (!(player.action.kind === 'atk' && player.action.elapsed >= player.action.cancelAt)) { return false; }`. Apesar do comentário, nada fica guardado. input.js:238 `if (e.repeat) return;` e mousedown só dispara uma vez. flushCombatActions (main.js ~1423) ignora o retorno. A simulação buffer_sim.mjs, com a mesma regra, a 60 fps e jitter de ±40 ms: clicando a cada 0,35 s saem 1,45 atk/s com 49% descartados; com buffer de 180 ms saem 2,10 atk/s.
- **Impacto:** O jogador clica no ritmo natural e uma parte grande dos comandos some em silêncio. O DPS corpo a corpo cai ~35% e o combate fica 'travado'. O encadeamento skill→skill também falha, porque skills (kind 'skill') rejeitam tudo até duration.
- **O que fazer:** Fazer startPlayerAction devolver o motivo e mover o cancelamento de sprint/guarda (skills.js:2031-2037) para depois da checagem de ocupado/cooldown. Guardar na fila só quando o motivo for 'busy' (janela de 0,15 a 0,2 s). Para o ataque ao segurar, registrar Digit1 em heldCodes e expor um isAttackHeld() que também leia heldMouseButtons ligados ao slot '1' e o botão 'attack' do pad.
- **Revisor:** Conferido em skills.js:2040-2043: com player.action ativo, só um 'atk' depois de cancelAt aceita nova ação. O resto retorna false e nada fica guardado. flushCombatActions (main.js) descarta o retorno. input.js:238 ignora e.repeat, mousedown dispara uma vez e não existe ataque ao segurar. Os cancelAt dos ataques básicos ficam entre 0,38 e 0,62 s (cavaleiro 0,42, mago 0,39, ranger 0,41). Ajuste no impacto: '~35% de DPS' é o pior caso, com cliques a cada ~0,35 s, logo abaixo de cancelAt. A perda média é de ~T/2 por golpe, de 10% a 40% conforme o ritmo do clique, e não um valor fixo. Detalhe extra: o sprint e a guarda são cancelados ANTES da checagem de ocupado (skills.js:2031-2037), então até o clique descartado tira o sprint. Na recomendação: Digit1 hoje não entra em heldCodes (só MOVE_CODES e Digit2). Para o ataque ao segurar é preciso adicioná-lo, e também o RT do pad (botão 7). A fila deve ser preenchida só quando o motivo da rejeição for 'busy', e o cancelamento de sprint/guarda precisa ir para depois dessa checagem.

#### GF2 · Gamepad: ao soltar o analógico direito, a mira volta para o cursor do mouse parado
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/game/input.js:423` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** getAimWorld: `if (lastAimSource === 'pad' && lastPadSnapshot?.aimWorld) {...}` e, sem isso, `if (pointerInside && pointerNorm ...) return { wx: world.wx, wz: world.wz }`. isAimActive retorna true com `pointerInside && pointerNorm`. Reproduzido em stale_aim.mjs: com o analógico solto e andando para a ESQUERDA, a mira volta {wx:1750} (cursor à direita) e active=true.
- **Impacto:** Quem joga no pad com o mouse parado sobre o jogo (o canvas ocupa a tela) anda de costas e ataca na direção do cursor. A mira pelo movimento e o auto-aim nunca entram em ação.
- **O que fazer:** Em syncGamepad, qualquer stick ou botão ativo do pad marca `lastAimSource = 'pad'`. Em getAimWorld/isAimActive, se lastAimSource === 'pad', retornar só a mira do pad (ou null) sem cair no ponteiro. Só voltar a 'mouse' com pointermove real (já é feito em updatePointerFromEvent).
- **Revisor:** Conferido em input.js:418-440. Com o analógico solto, gamepad.poll zera aimWorld e aimActive. getAimWorld então cai no ponteiro se pointerInside && pointerNorm, e pointerInside só é limpo quando o mouse sai para um alvo fora do gameplay ou do documento. Como o canvas ocupa a tela, o cursor parado mantém a mira. getPlayerAimVector (skills.js:608) e heroes.js:1272 tratam isso como hasExplicitAim=true, o que desliga a mira pelo movimento e o auto-aim. A recomendação é segura: updatePointerFromEvent já volta para 'mouse' quando há pointermove real.

#### GF3 · Pad não navega nos menus: upgrades, seleção de herói, NPC e pausa exigem mouse
- **Severidade:** alto · **Tipo:** ux · **Onde:** `src/ui/hud.js:4922` · **Esforço:** 6 h · leitura de código · ajustado pelo revisor
- **Evidência:** Os cards de upgrade só são escolhidos por clique (`pickUpgradeByIndex(idx)` chamado apenas no handler de click, hud.js:4922). gamepad.js:34-47 ACTION_BIND_ENTRIES não tem 'toggleSelect'/pausa; o Menu(9) abre o mapa. O handler de keydown do HUD só trata Escape/Enter. input.js:220 `if (MOVE_CODES.has(canon) || canon === 'Tab') e.preventDefault();` bloqueia Tab e setas em qualquer modo, então nem o teclado navega por foco.
- **Impacto:** O jogo anuncia suporte a Xbox, mas quem joga só no pad não escolhe level-up/maestria, não troca de herói, não compra no ferreiro/alquimista nem usa o baú. A fila de upgrades fica parada.
- **O que fazer:** Usar entradas que não colidam com o combate. Uma opção é segurar View/LB e escolher com X/Y/B, ou F1/F2/F3 no teclado. Outra é pausar enquanto o draft estiver aberto (mode 'draft') e só então reaproveitar o D-pad, o A e as teclas 1/2/3. O helper de foco para os overlays modais (D-pad move, A=click, B=Escape) segue válido, porque eles já pausam o jogo. Só usar preventDefault em Tab quando mode==='playing'.
- **Revisor:** O fato está correto. pickUpgradeByIndex só é chamado no click do dock (hud.js:4925). O keydown do HUD trata só Escape/Enter/I/M. Os binds do pad (storage.js:89-102) não têm seleção nem pausa: 9 (Menu) abre o mapa e 8 (View) o inventário. Tab recebe preventDefault em qualquer modo (input.js:220). A recomendação tem conflito: o upgrade-dock NÃO pausa o jogo (openUpgradeDraft só mostra o dock com mode='playing'). As teclas 1/2/3 já são ataque/defesa/skill, D-pad ←/→ já são poções (binds 14/15) e A é interact (0). Usar essas teclas com o dock aberto faria o jogador escolher carta sem querer no meio do combate e engoliria poções e interações.

#### GF4 · Esc → seleção de herói → reconfirmar = cura total e cooldowns zerados no meio da luta
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/main.js:825` · **Esforço:** 1 h · leitura de código · ajustado pelo revisor
- **Evidência:** Esc/Tab vira 'toggleSelect' e abre openHeroSelect (pausa). Em enterWithHero, num retorno: `player = createPlayer(id, ...)` (skills novas, cooldown 0) e depois `player.hp = player.maxHp; player.resource = player.maxResource;` (main.js ~825). restoreRunData não restaura hp nem cooldowns.
- **Impacto:** É um exploit trivial em boss e em situação de quase morte: basta Esc e duplo clique no mesmo modelo. Também conta como 'pausa' que cura, já que Esc é a tecla de pausa natural.
- **O que fazer:** No ramo com prevPlayer, apagar as duas linhas que forçam hp/resource ao máximo: restoreRunData já faz o clamp. Copiar s.cooldown por key de prevPlayer.skills, junto com blinkCooldown e os cooldowns de poção. Mapear Esc para o menu de pausa (o toggleMenu que está sendo adicionado) e não para a seleção de herói.
- **Revisor:** O exploit é real, mas a evidência precisa de correção. restoreRunData RESTAURA hp e resource: exportRunData inclui os dois (heroes.js ~1050-1052) e restoreRunData os aplica com clamp. Quem força o máximo são as linhas player.hp = player.maxHp; player.resource = player.maxResource; logo depois de recomputeStats (main.js 825-826 na versão auditada, 861-862 na atual; o arquivo está sendo editado agora). Os cooldowns zeram porque createPlayer cria skills novas e exportRunData não leva cooldowns. É ainda mais fácil do que o descrito: openHeroSelect já pré-seleciona o herói atual, então basta Esc e UM clique em Enter. Funciona em dungeon e em boss, porque toggleSelect só é bloqueado em menus e transição. O mesmo caminho também descarta os drafts de upgrade pendentes (ver GFM2). Esc continua mapeado para toggleSelect em input.js mesmo com o toggleMenu novo em main.js.

#### GFM1 · Guarda e parry sem cooldown nem penalidade: apertar a defesa repetidas vezes dá parry permanente e reflete projéteis
- **Severidade:** alto · **Tipo:** gameplay · **Onde:** `src/game/skills.js:1978` · **Esforço:** 1 h · leitura de código · achado pelo revisor
- **Evidência:** skills.js:1967-1990: cada entrada na guarda faz `player.action = null; player.defending = true;` e `player.parryWindow = player.id === 'paladin' ? 0.3 : 0.28;`, além de `tryParryProjectiles(player, ctx, 68/72/62)`, sem nenhum cooldown ou custo. input.js onCanvasMouseDown empurra '2' a cada novo clique (o bind padrão é right='2'). Além disso, startPlayerAction('1') chama stopPlayerDefense (skills.js:2032). No mesmo frame, heroes.js:1345-1361 (`defHeld && !player.defending && (!player.action || player.action.kind === 'atk')`) volta para a guarda, anula o ataque e rearma a janela. resolvePlayerDefense (skills.js ~6036) dá parry com invuln 0,48 s, +25 de recurso e contra-atordoamento.
- **Impacto:** Com cliques de botão direito a 4 Hz ou mais (ou segurando o direito e clicando o esquerdo), Cavaleiro e Paladino ficam com janela de parry quase contínua e todo golpe corpo a corpo vira PARRY. Em todos os heróis, cada toque também reflete os projéteis num raio de 62-74 px. O timing do parry deixa de importar e as ameaças à distância perdem o sentido.
- **O que fazer:** Adicionar `player.guardRearmCd`, decrementado em heroes.js junto com parryWindow. Só armar parryWindow e chamar tryParryProjectiles quando guardRearmCd <= 0 e então definir guardRearmCd = 0,5-0,7 s. Opcionalmente, aplicar uma penalidade em parry errado. Em heroes.js:1347-1361, só voltar à guarda a partir de um 'atk' se action.elapsed >= action.cancelAt, para que um clique de ataque não sirva como rearme.

#### GFM2 · Drafts de upgrade e maestria pendentes são descartados ao reconfirmar o herói (Esc + Enter) e ao continuar a run, e a maestria de nível 5/10 nunca volta
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/main.js:815` · **Esforço:** 2 h · leitura de código · achado pelo revisor
- **Evidência:** enterWithHero roda `activeDraft = null; pendingDrafts.length = 0; hud.hideUpgrades();` para TODA entrada, inclusive troca ou reconfirmação no meio da run (main.js:815-817 na versão atual, ~782-784 na auditada). continueSavedRun faz o mesmo (main.js:918-920). Os drafts não são salvos: storage.js não tem chave de draft. upgrades.js:1048-1053 só oferece maestria ao CRUZAR o nível 5/10 (`if ((lvl === 5 || lvl === 10) && !player.masteries?.[lvl])`), e não existe caminho que ofereça de novo.
- **Impacto:** Esc é a tecla instintiva de pausa e abre a seleção com o herói atual já marcado. Um clique em Enter apaga as cartas de level-up na fila e, se houver, a escolha de maestria, de forma permanente. O mesmo acontece ao recarregar a página com um draft aberto. O jogador perde poder da build sem nenhum aviso.
- **O que fazer:** No ramo com prevPlayer de enterWithHero, não limpar activeDraft/pendingDrafts. Depois de hud.hideSelect, mostrar de novo o draft (com rolagem nova se o herói mudou, mantendo a contagem). Salvar no save da run quantos drafts estão pendentes. Em continueSavedRun e na troca de herói, para lvl de [5, 10], se player.level >= lvl e !player.masteries[lvl], chamar onMasteryDraft(lvl, rollMasteryChoices(player.id, lvl)).

#### GF5 · Tecla R reseta a zona sem confirmação e apaga todo o loot do chão
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/main.js:444` · **Esforço:** 1 h · leitura de código · ajustado pelo revisor
- **Evidência:** input.js:266 `else if (canon === 'KeyR') actionQueue.push('respawn')`. respawnCurrentZone chama monsterManager.syncWithScene, que faz `manager.pickups.length = 0;` (monsters.js ~1286). spawnGearDrop/spawnCoreDrop/spawnMaterialDrop criam pickups; o ímã só puxa de até 72 px e não há expiração. Na dungeon: 'DUNGEON ENEMIES RESET'.
- **Impacto:** R fica ao lado de E (interagir), 4 e 5 (skills). Um toque acidental apaga gear rare+, cores e materiais ainda no chão (comum com heróis à distância, que matam a 200–380 px) e repovoa a dungeon inteira.
- **O que fazer:** Exigir segurar R por 1 s, com barra no HUD, ou confirmação por duplo toque. Em syncWithScene, quando a cena não mudou (respawn), não limpar manager.pickups, ou recolher os pickups automaticamente para o jogador antes de resetar.
- **Revisor:** Conferido: KeyR leva a 'respawn', que chama respawnCurrentZone e depois syncWithScene. Esse faz manager.pickups.length = 0 (monsters.js:1286), sem expiração e com ímã de 72 px (monsters.js:1864). Na dungeon, só não reseta se bossDefeated. No overworld ainda limpa _campCooldowns. A perda de loot é real, mas exige toque acidental mais loot ainda no chão, e o loot costuma ser recolhido logo ao passar por cima. Por isso a severidade vai para medium. Também é um botão de HUD intencional (onRespawnWave). A recomendação é sólida: preservar os pickups no respawn com a mesma cena, ou recolhê-los automaticamente.

#### GF6 · 6 cues de som inexistentes deixam 14 chamadas mudas (skill 5 do Paladino/Ranger, materiais, cores)
- **Severidade:** médio · **Tipo:** audio · **Onde:** `src/game/audio.js:64` · **Esforço:** 0.5 h · medido · ajustado pelo revisor
- **Evidência:** Diff por script entre os nomes usados e CUE_MAP: charge (skills.js:3028, 3059: Heaven's Wrath, Cathedral Judgment), jump (3091: Archangel Descent), magic (2235: Starfall; 1082: ice bolt do companheiro; monsters.js summoner ×2), crystal (monsters.js ~1901/1909: core e material), pickup (inventory.js:842, 1807), ui (inventory.js:1374, heroes.js:1019). audio.play faz `const cfg = CUE_MAP[name]; if (!cfg) return undefined;` sem nenhum aviso.
- **Impacto:** As skills 5 base do Paladino e do Ranger lançam em silêncio. Material (cai em 72% dos kills) e crystal core são coletados sem som. Equipar na mochila, pegar do baú e aceitar quest também ficam mudos.
- **O que fazer:** Adicionar 6 entradas ao CUE_MAP usando sons que já estão em vendor/plinkfx (import extra em audio.js): charge→chargeUp, jump→jumpHigh, magic→spellCast (summoner: summon), crystal→gem, pickup→pickupItem, ui→click. Incluir `console.warn` único por nome desconhecido em play() para pegar regressões.
- **Revisor:** Diff refeito por script: faltam exatamente as 6 cues (magic ×4, charge ×2, crystal ×2, pickup ×2, ui ×2, jump ×1), num total de 13 chamadas e não 14. play() faz return silencioso em audio.js:290. Correções: (1) as skills 5 do Paladino e do Ranger ficam mudas só no wind-up. O impacto tem som: Heaven's Wrath e Cathedral tocam 'holySmite' (skills.js ~4906/4955), e Starfall toca 'arrow' em cada onda (~4010). (2) heroes.js:1019 é o DESEQUIPAR, não equipar. inventory.js:842 é o loot indo para a mochila, e 1807 é retirar do baú. Todos os sons sugeridos existem em vendor/plinkfx/sounds.js (chargeUp, jumpHigh, spellCast, summon, gem, pickupItem, click). Atenção: o main.js está sendo editado agora e o playSfx já ganhou um alias 'crystal'→'xp'. Melhor resolver no CUE_MAP do que com aliases espalhados.

#### GF7 · Morte de inimigo comum sem confirmação: sem som, sem hitstop, remoção instantânea
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/game/monsters.js:2396` · **Esforço:** 1.5 h · leitura de código · ajustado pelo revisor
- **Evidência:** No bloco de morte (monsters.js ~2320-2396), o inimigo comum só ganha spawnWorldFx(poof/darkExplosion/acidSplash) + drops e sai com `manager.monsters.splice(i, 1);` no mesmo frame. Só elite (chestOpen) e boss (victory + hitstop 0.14) têm som. O único som do kill é o 'hit' do golpe final, que também fica de fora quando o golpe final é DoT.
- **Impacto:** Matar o inimigo soa igual a qualquer outro hit, e o clímax do combate perde força. Em massa, o jogador não 'ouve' a limpeza do pacote.
- **O que fazer:** No branch do inimigo comum, chamar `emitSfx(ctx, 'enemyDie', m.wx)` (nova cue → vendor creatureDie/enemyDie, cooldown 0.05, voices 3) e `ctx.addHitstop(0.03)` quando o kill não vier de DoT. Opcional: manter um 'cadáver' de 2–3 frames com skin 'flash' antes do splice.
- **Revisor:** Confirmado que o inimigo comum morre só com spawnWorldFx (poof/darkExplosion/acidSplash), drops e splice (monsters.js:2318-2396), sem som nem hitstop. O DoT final passa silent:true (monsters.js 2692-2799), então nem o 'hit' toca. Há um erro na evidência: o 'chestOpen' é do MIMIC (ramo m.isMimic), não do elite. O elite comum cai no mesmo ramo mudo e só tem som se tiver o afixo volatile ('explosion'). A recomendação vale. Como addHitstop é max() global, um AoE que mata 15 gera um único freeze, então não há risco de empilhar.

#### GF9 · Síntese de áudio trava o main thread: sons de 18–74 ms renderizados no primeiro uso e preload sem fatiamento
- **Severidade:** médio · **Tipo:** performance · **Onde:** `vendor/plinkfx/core.js:248` · **Esforço:** 3 h · medido · confirmado
- **Evidência:** preload: `while (jobs.length && performance.now() - t < 8) jobs.shift()();` confere o orçamento só entre jobs, e cada job é um render inteiro. play() chama `buffer(sound, v)`, que renderiza síncrono se a variação aleatória ainda não existe. Medido no Node (render_cost.mjs): windLoop 74 ms, explosionBig 57, ghostMoan 46, bossIntro 33, portal 33, thunderCrack 30, 11 sons acima de 16,7 ms; o preload total custa 2,6 s. warmup() só começa no 1º gesto, e windLoop é o último da lista mas syncAmbience o toca ao entrar no gameplay.
- **Impacto:** Nos primeiros segundos de jogo e no primeiro barril, Holy Smite, boss ou portal aparecem engasgos de 2 a 4 frames, exatamente nos momentos de impacto.
- **O que fazer:** Opção mínima: chamar audio.warmup() no boot (a tela de título dá tempo), ordenar o PRELOAD por frequência de uso e pré-renderizar windLoop e sons acima de 1 s com 1 só take (`plinkPreload(longos, 1)`). Opção completa: render() é uma função pura sobre Float32Array, então dá para movê-la para um Worker e transferir o buffer.
- **Revisor:** core.js:248 confere o orçamento de 8 ms só entre jobs, e cada job é um render() inteiro. buffer() renderiza de forma síncrona a variante que falta durante play(). Medi no Node com o render() real: windLoop 114 ms, ghostMoan 147, bossIntro 141, explosionBig 94, portal 57, thunderCrack 46, valores até maiores que os do analista. warmup() só roda no 1º gesto (audio.unlock), e windLoop é o último do PRELOAD. Nuance: as travadas ficam concentradas nos primeiros segundos depois do 1º input, em geral ainda no título. Durante o jogo, só aparecem se o jogador entra rápido (Continue) antes de o preload terminar. Chamar warmup() no boot é viável: createBuffer funciona com o AudioContext suspenso.

#### GF10 · Áudio sem configurações: só um mudo global, rotulado 'SFX', que também cala a música e não é salvo
- **Severidade:** médio · **Tipo:** audio · **Onde:** `src/game/audio.js:165` · **Esforço:** 2.5 h · leitura de código · confirmado
- **Evidência:** `plinkVolume(0.9);` fixo e music.js `const TARGET_GAIN = 0.14;` fixo. setMuted chama `music.setMuted(mutedState)`. O botão mostra 'Áudio SFX: MUDO' (hud.js:4669). storage.js não tem chave de mudo, e o grep em index.html/hud.js/styles.css não acha 'volume', slider nem 'shake'. Rumble sempre ligado.
- **Impacto:** Quem quer silenciar a música repetitiva perde também os SFX de feedback. O mudo volta a ON a cada reload e não há como equilibrar música e efeitos.
- **O que fazer:** Adicionar ao menu existente 3 sliders (Master/SFX/Música) e uma opção de rumble, persistidos em storage.js no mesmo padrão de saveMouseBinds. SFX vai para plinkVolume(v), e music.js ganha setVolume(v) multiplicando TARGET_GAIN. Separar o mudo da música do mudo dos SFX.
- **Revisor:** Conferido: plinkVolume(0.9) fixo (audio.js:165) e TARGET_GAIN 0.14 fixo em music.js:3. setMuted também cala a música. O botão diz 'Áudio SFX' (hud.js:4672). onToggleMute (main.js) não persiste nada, e storage.js não tem chave de áudio nem de rumble. A recomendação segue o padrão existente de saveMouseBinds/saveGamepadBinds.

#### GF12 · Música: loops de 5–10 s, corte seco entre temas e silêncio total ao abrir qualquer menu
- **Severidade:** médio · **Tipo:** audio · **Onde:** `src/game/music.js:354` · **Esforço:** 4 h · leitura de código · confirmado
- **Evidência:** THEMES com length 32: overworld 32×0,32 = 10,24 s, dungeon 8,96 s, boss 5,28 s. setTheme: `stepIndex = 0; ... stopVoices(false); nextStepTime = ctx.currentTime + 0.04;` (sem crossfade). syncAudioState (18 chamadas em main.js) chama `setMusicActive(isGameplay)`, que leva a `stopLoop(true)` e para tudo ao abrir inventário/mapa/NPC. resolveDesiredMusicTheme só devolve 'boss' fora do overworld.
- **Impacto:** Um loop de 10 s repetido por toda a sessão cansa, e o jogador acaba mutando (e por GF10 perde os SFX junto). Abrir e fechar o inventário corta a música a cada vez. Boss do overworld toca a música de exploração.
- **O que fazer:** Nos menus, abaixar o masterGain para ~35% (duck) em vez de parar. Na troca de tema, agendar a entrada no próximo compasso com ramp de 0,4 s. Ampliar cada tema com uma seção B (64 passos) ou uma variação por região/dungeon. Ativar 'boss' também para world bosses (getBossSnapshot no overworld).
- **Revisor:** Os números batem: 32 passos com stepSec de 0,32/0,28/0,165 dão 10,24/8,96/5,28 s. setTheme usa stopVoices(false), que é um fade de 20 ms, e retoma em +40 ms, na prática um corte seco. syncAudioState (são 20 chamadas, não 18) faz setMusicActive(false) e depois stopLoop(true) em qualquer menu. resolveDesiredMusicTheme só devolve 'boss' fora do overworld, mas o tema é reavaliado a cada frame no tick, então ativar 'boss' para world bosses é simples.

#### GF13 · Skill em cooldown ou sem recurso falha em silêncio, sem som nem pulso no slot
- **Severidade:** médio · **Tipo:** ux · **Onde:** `src/game/skills.js:2061` · **Esforço:** 1.5 h · leitura de código · confirmado
- **Evidência:** `if (slot.cooldown > 0.01) return false;` / `if (player.resource < slot.cost) return false;`. flushCombatActions (main.js ~1423) descarta o retorno. O HUD só alterna as classes passivas is-cooldown/is-insufficient (hud.js:4284-4287). Também não há aviso de 'skill pronta'.
- **Impacto:** O jogador aperta 4 e nada acontece, sem saber se o comando foi lido. Isso se mistura com os comandos descartados de GF1 e passa a impressão de input quebrado.
- **O que fazer:** Fazer startPlayerAction devolver o motivo ('cooldown'/'resource'/'busy'). Em flushCombatActions, para cooldown ou recurso, chamar hud.flashSlot(key) (shake CSS de 150 ms) e tocar uma cue 'deny' (vendor deny, cooldown 0,25). Opcional: um 'tick' baixo quando uma skill de cooldown de 4 s ou mais fica pronta.
- **Revisor:** skills.js:2061-2062 retorna false sem feedback, e flushCombatActions ignora o retorno. As classes is-cooldown/is-insufficient ficam em hud.js:4635-4643, não em 4284-4287. O vendor tem 'deny' e 'error'. Complemento: como o cancelamento de sprint e guarda vem antes dessas checagens (2031-2037), apertar uma skill em cooldown ainda derruba o sprint, sem nenhum aviso.

#### GF14 · 12 de 13 telegraphs de ataque inimigo não têm aviso sonoro
- **Severidade:** médio · **Tipo:** audio · **Onde:** `src/game/monsters.js:3248` · **Esforço:** 1.5 h · leitura de código · confirmado
- **Evidência:** Das 13 atribuições `m.telegraph = {` em updateMonsterAI (monsters.js ~3248–3684, linhas tipo line/circle/cone), só a última tem emitSfx nas 25 linhas seguintes. Os windups dependem só do visual.
- **Impacto:** Em lutas cheias ou com o inimigo na borda da tela, o jogador não percebe a carga do ataque. Parry e esquiva ficam mais difíceis do que precisam.
- **O que fazer:** Criar um helper setTelegraph(m, tel, ctx) que atribui e toca uma cue 'telegraph' (vendor warning ou swordDraw, volume 0,4, pan pelo wx, cooldown 0,15, voices 3), mais forte para bosses, e trocar as 13 atribuições por ele.
- **Revisor:** Há 13 atribuições m.telegraph = { em monsters.js (3248-3684). Varri 10 linhas antes e 25 depois de cada uma: só a última tem emitSfx por perto ('swing', no fim do bloco). Não existe outro ponto que toque som na fase 'telegraph' (3047). A recomendação com helper é segura, desde que o cooldown seja por cue (ver GF17).

#### GF15 · Aim assist quase inexistente e alcance do pad limitado a 165 px
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/game/skills.js:683` · **Esforço:** 2.5 h · leitura de código · confirmado
- **Evidência:** findBestAimPoint: `if (vec.hasExplicitAim) return vec;` (mouse e analógico direito: nenhuma assistência) e `if (Math.abs(vec.dirZ) > 0.15) return vec;`, que só ajuda em 9,6% das direções analógicas e 2 das 8 do teclado. gamepad.js:199-201 `wx: player.wx + right.x * 165`, enquanto com mouse as skills de chão (Meteor, Starfall, resolveTargetedPoint) vão a qualquer ponto da tela e o auto-aim alcança 280–380.
- **Impacto:** No pad, projéteis estreitos erram alvos pequenos (raio ~10 px) e as skills de área não passam de 165 px. Jogar no pad sai bem mais fraco que no mouse.
- **O que fazer:** Pad: pôr o ponto de mira em `player + dir * maxDist` da skill (no lugar de 165 × magnitude) e aplicar magnetismo em cone (±12°, dentro do alcance) quando a fonte for o pad. Teclado/move: trocar o early-return de |dirZ| por um cone em torno da direção de movimento.
- **Revisor:** skills.js:679-685: com hasExplicitAim não há assistência, e com |dirZ|>0,15 sai cedo. asin(0,15)≈8,6° dá ~9,6% das direções, e no teclado 2 das 8. gamepad.js:200-201 fixa a mira em 165 px × magnitude, e as skills de chão usam rawAim direto (useCursor). Sugestão de refinamento: para skills de chão no pad, usar magnitude × alcance da skill em vez de sempre maxDist, para manter o controle fino com o stick parcialmente inclinado.

#### GF18 · Sprint é um toggle grátis cancelado a cada ataque; atravessar o mundo leva 45 s
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/game/skills.js:2035` · **Esforço:** 1 h · leitura de código · confirmado
- **Evidência:** `if (norm !== '2' && norm !== 'def' && player.sprinting) { setPlayerSprint(player, false, ctx); }`. Velocidades de 80–94 px/s (heroes.js) e `sprintActive ? 1.25 : 1.0`. O overworld tem 3840 px: 44,7 s andando e 35,7 s em sprint. toggleSprint toca 'select' e 'dash' juntos.
- **Impacto:** Depois de cada luta é preciso reativar o sprint (V/Shift), e o deslocamento no open world fica lento e cheio de microgestão.
- **O que fazer:** Não desligar o sprint ao atacar. Basta suspender o bônus enquanto player.action existir, como já é feito em sprintActive, e manter o estado. Uma alternativa é sprint automático fora de combate (nenhum monstro aggroado há 3 s). Remover o 'select' extra em main.js toggleSprint.
- **Revisor:** skills.js:2035-2037 desliga o sprint em qualquer '1/3/4/5', ANTES das checagens de ocupado e cooldown, então até um comando rejeitado tira o sprint. heroes.js:1403 já suspende o bônus durante player.action. Velocidades de 80-94, OVERWORLD_WIDTH 3840 (overworld.js:13) e ×1,25: os 44,7 s e 35,7 s estão corretos para o cavaleiro (86). O fast travel por fogueira atenua a travessia. toggleSprint toca 'select' (main.js) e setPlayerSprint toca 'dash' ao ligar. Remover a linha 2035-2037 basta. O efeito 'sprint-haste' continuaria visível durante o ataque, o que é só cosmético.

#### GF8 · Teto de hitstop de 0,065 s achata 25 de 44 chamadas; crit, stagger e boss kill congelam igual
- **Severidade:** baixo · **Tipo:** gameplay · **Onde:** `src/main.js:331` · **Esforço:** 1 h · leitura de código · ajustado pelo revisor
- **Evidência:** `hitstopTimer = Math.max(hitstopTimer, Math.min(0.065, dur));`. 25 de 44 call sites pedem mais que isso: 0.11 ×8, 0.12 ×2, 0.1, 0.14 do boss kill (monsters.js), crit 0.085/0.09/0.1. O freeze é global (main.js:1639 pula player/monster update), então cooldowns e regen também param.
- **Impacto:** A diferença entre hit leve e pesado cai para ~1 frame (2,7 contra 3,9 frames). Stagger, crits e a morte do boss perdem o 'peso' que o código pretendia.
- **O que fazer:** Manter o teto de 0,065 para hits comuns e aceitar um parâmetro opcional (addHitstop(dur, { major: true })) só nos eventos raros (boss kill, stagger, parry), com teto de 0,12 a 0,14.
- **Revisor:** Os números batem: main.js:331 usa Math.min(0.065, dur), e há 44 call sites, 25 deles pedindo mais que 0,065 (0.11×8, 0.08×3, 0.12×2, 0.1×2, 0.09×2, 0.085×2, 0.14×1, mais 5 condicionais). O freeze é global, com flushCombatActions e os updates parados. Mas o teto parece deliberado: existem chamadas com exatamente 0,065. Subir o teto global para 0,12 dobraria o freeze dos 8 finishers de 0,11, que são frequentes, e pode deixar o combate travado. É ajuste fino de sensação, não defeito. Severidade low.

#### GF11 · Screen shake sem opção de reduzir, e shakes pequenos arredondados para zero
- **Severidade:** baixo · **Tipo:** ux · **Onde:** `src/engine/camera.js:75` · **Esforço:** 1 h · medido · ajustado pelo revisor
- **Evidência:** recomputeShake: `cam.shakeX = Math.round(Math.sin(f * 2.4 + 0.5) * clamped);`, sem nenhum multiplicador de opção. Simulação com camera.js real (shake_sim.mjs): amp de 0,5 a 0,65 dá 0 frames visíveis; 0,75 a 1,6 dá no máximo 1 px; boss kill (4,8 por 0,36 s) dá 4 px por 20 frames. 6 chamadas (blinks do Ranger/Cleric, hits não-crit à distância) nunca aparecem.
- **Impacto:** Quem tem sensibilidade a movimento não consegue desligar o shake forte (boss, ENRAGED 4,2 px, barril). Os shakes pequenos viram código morto, sem efeito visível.
- **O que fazer:** Em camera.addShake, multiplicar amp por um `shakeScale` (0 / 0,5 / 1) salvo nas configurações de GF10. Para shakes abaixo de 1 px, garantir 1 px nos 2 primeiros frames ou remover essas chamadas.
- **Revisor:** recomputeShake (camera.js:68-83) arredonda para pixel inteiro do frame interno (800×450), com limite de 10 e sem multiplicador. A atribuição das simulações é plausível pelo código. O maior shake é o do boss kill (4,8 por 0,36 s, ~4 px internos), e a maioria fica em 1-2 px e é breve. A opção de reduzir é um bom ajuste de acessibilidade, mas não é defeito de severidade média num jogo desktop. Os shakes sub-pixel são um nit.

#### GF16 · Números de dano: limite de 10 com descarte por ordem (FIFO), e DoT sem número
- **Severidade:** baixo · **Tipo:** visual · **Onde:** `src/game/skills.js:566` · **Esforço:** 1.5 h · leitura de código · ajustado pelo revisor
- **Evidência:** `while (floatingTexts.length >= 10) { floatingTexts.shift(); }`. Um AoE em 15 alvos descarta 5 números no mesmo frame, junto com tags como 'STAGGERED!' ou 'SHIELD BROKEN!'. Em applyDamageToMonster, `if (!silent && !isDot) spawnFloatingText(...)`: ticks de burn/poison/blight/bleed (monsters.js isDot ×4) não mostram número.
- **Impacto:** Em AoE, os avisos importantes somem. Builds de DoT, como Necromante e burn, quase não dão retorno numérico do dano principal.
- **O que fazer:** Manter o teto atual e trocar o shift() por descarte priorizado: remover primeiro o número comum (não crit, sem tag) mais antigo e nunca descartar tags como STAGGERED!/SHIELD BROKEN!/SHATTER!. Para DoT, acumular por monstro e mostrar um número pequeno a cada 0,5 s.
- **Revisor:** skills.js:566 tem o teto de 10 com shift(), e DoT não gera número (os ticks passam silent:true e o spawn exige !isDot). Mas o dist/ (build de 00:22) tinha teto 24, duração maior e nenhum merge. A redução para 10 e a fusão de números 'minor' próximos (skills.js ~556-564) são uma mudança recente e intencional contra a poluição visual. Subir para 32 desfaz essa decisão.

#### GF17 · Cues que compartilham o mesmo som se silenciam (frost+shatter, parry+stagger)
- **Severidade:** baixo · **Tipo:** audio · **Onde:** `vendor/plinkfx/core.js:197` · **Esforço:** 0.5 h · medido · confirmado
- **Evidência:** `var state = (s) => seen.get(s) || seen.set(s, {...})`: cooldown e vozes são por objeto de som. Em audio.js, 13 grupos compartilham objeto (ice: frost/shatter; swordClash: parry/stagger; whoosh: comboSlash/blessedHammer/scytheReap; magicMissile: arcaneBolt/darkCast; ...). voices.mjs: 'frost' e 'shatter' no mesmo frame tocam 1 voz.
- **Impacto:** Parry que causa stagger no mesmo frame perde o som de stagger, e a sinergia SHATTER durante uma Frost Nova fica muda. Somem justamente os momentos de recompensa.
- **O que fazer:** Em audio.js, manter um Map cue→último tempo e aplicar o cooldown por cue, passando `cooldown: 0` para plinkPlay. O teto de vozes compartilhado pode continuar.
- **Revisor:** core.js:197 guarda o estado (t, on) por objeto de som num WeakMap. play() compara at - s.t com o cooldown da cue que chama, e o limite de vozes também é compartilhado. Em audio.js, frost e shatter usam ice, parry e stagger usam swordClash. Passar cooldown: 0 funciona, porque 0 ?? 0.03 dá 0 e a comparação < 0 nunca bloqueia. Assim a recomendação de cooldown por cue em audio.js é segura.

#### GF19 · Gamepad consultado 7 ou mais vezes por frame, com alocações em cada chamada
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/game/input.js:57` · **Esforço:** 0.5 h · leitura de código · confirmado
- **Evidência:** syncGamepad() roda em getMoveVector, consumeActions, isDefendHeld, isAimActive e getAimWorld, além de pollGamepad no tick e gamepad.getStatus() para o HUD. São no mínimo 7 navigator.getGamepads() por frame, cada um alocando o objeto de retorno, actions[], cópias de aimWorld/lastMove e Array.from(suppressedUntilRelease).
- **Impacto:** Gera ~35–50 alocações por frame (~2–3 mil/s) de pressão de GC, e move, mira e defesa podem vir de snapshots diferentes no mesmo frame.
- **O que fazer:** Consultar o pad uma vez por tick (pollGamepad) e fazer os getters lerem lastPadSnapshot. getStatus pode reutilizar o connected/name do snapshot.
- **Revisor:** Contando no modo 'playing': pollGamepad no tick, consumeActions, gamepad.getStatus() (main.js, também chama getGamepads), e dentro de player.update getMoveVector, isDefendHeld, getAimWorld e isAimActive, mais as chamadas de getPlayerAimVector quando há ação. São 7 ou mais navigator.getGamepads() por frame, cada poll alocando o retorno, actions[] e Array.from(suppressedUntilRelease). O custo real é pequeno. Concordo com low.

#### GF20 · O som 'hurt' (dano no jogador) é reutilizado como erro de UI
- **Severidade:** baixo · **Tipo:** audio · **Onde:** `src/main.js:731` · **Esforço:** 0.3 h · leitura de código · ajustado pelo revisor
- **Evidência:** `audio.play('hurt')` aparece em poção vazia (main.js:731), ouro insuficiente no ferreiro/alquimista, enchant, fuse, mochila/baú cheios e item de outro herói: 8 chamadas.
- **Impacto:** Durante o combate, apertar Q sem poção soa como levar dano, e no menu o erro soa como ferimento.
- **O que fazer:** Criar a cue 'error' → vendor deny (ou buzzerWrong) e trocar as 8 chamadas.
- **Revisor:** O fato vale, mas são 10 chamadas audio.play('hurt') de erro em main.js, não 8: poção vazia, wrong_hero, ferreiro ×2, enchant, fuse, baú cheio, mochila cheia, alquimista ×2. Também dividem o cooldown de 0,12 com o 'hurt' real do dano. O vendor tem 'deny' e 'error'.

#### GF21 · Sem atenuação por distância: eventos fora da tela tocam em volume cheio
- **Severidade:** baixo · **Tipo:** audio · **Onde:** `src/game/audio.js:257` · **Esforço:** 0.5 h · leitura de código · confirmado
- **Evidência:** computePan só limita o pan: `clampVal((opts.wx - centerWx) / resolveHalfSpan(), -0.85, 0.85)`. O volume em play() é `cfg.volume * opts.volume` e ignora a distância.
- **Impacto:** Explosões, flechas e feitiços de summoner fora da tela soam tão alto quanto os do jogador e embaralham a mixagem.
- **O que fazer:** Em play(), multiplicar o volume por `clamp(1 - (|dx| - halfSpan) / halfSpan, 0.25, 1)` quando houver opts.wx.
- **Revisor:** computePan (audio.js:257-272) só calcula o pan, e play() usa cfg.volume*opts.volume sem considerar a distância. A recomendação é simples e local.

#### GF22 · Câmera sem lookahead; a meia altura visível (225 px) é menor que o alcance de mira (280–380 px)
- **Severidade:** baixo · **Tipo:** gameplay · **Onde:** `src/engine/camera.js:140` · **Esforço:** 1 h · leitura de código · confirmado
- **Evidência:** follow(wx, wz, dt) centraliza no jogador (`targetX = wx - frameW * 0.5`) com lerp exponencial k=9 e sem offset na direção da mira ou do movimento. FRAME_H 450 dá 225 px acima e abaixo, enquanto findBestAimPoint usa maxDist 280–380.
- **Impacto:** Heróis à distância miram e acertam inimigos que entram tarde na tela pela vertical, e o jogador vê pouco à frente.
- **O que fazer:** Em main.js, antes de camera.follow, somar `0.2 × (aimWorld - player)` com limite de 60 px quando houver mira ativa (ou 30 px na direção do movimento).
- **Revisor:** camera.follow (camera.js:140-153) centraliza no jogador com k=9 e sem offset. FRAME_H é fixo em 450 (renderer.resize só varia a largura), o que dá 225 px de meia altura, contra maxDist de 280-380 no auto-aim. Na prática isso afeta só quem joga sem mira explícita (teclado ou pad), porque com o mouse sobre o canvas o auto-aim nunca roda.

#### GF23 · Clicar numa skill da barra do HUD mira na posição do botão (embaixo da tela)
- **Severidade:** baixo · **Tipo:** ux · **Onde:** `src/game/input.js:187` · **Esforço:** 0.5 h · leitura de código · confirmado
- **Evidência:** isGameplayPointerTarget: `if (target.closest('#hud-overlay')) return true;`. O #action-bar fica dentro do overlay, então o pointermove sobre o botão vira a mira, e pushUiAction dispara a skill com getAimWorld apontando para a base da tela.
- **Impacto:** Quem clica nas skills da barra sempre lança para baixo.
- **O que fazer:** Guardar a última posição do ponteiro sobre o canvas separada do ponteiro sobre o HUD e usá-la em getAimWorld quando o alvo do evento for um .action-slot (ou excluir #action-bar de isGameplayPointerTarget).
- **Revisor:** input.js:187: #action-bar fica dentro de #hud-overlay (index.html:15/281), então o pointermove sobre o slot atualiza pointerNorm para a base da tela. O click chama onTriggerAction, depois pushUiAction, e getAimWorld devolve esse ponto. Excluir .action-bar/[data-action-slot] em isGameplayPointerTarget é a correção mínima.

---

<a id="uiux"></a>
## UI / UX

O HUD de combate é limpo e bem montado (barra de ações com cooldown numérico, custo por slot, badges de mouse; modais com moldura consistente), mas a camada de menus tem falhas que o jogador encontra em minutos. Os mais graves: Esc abre a Seleção de Herói em vez do menu. Reescolher o herói no meio do combate cura 100% e descarta os level-ups pendentes (medido: HP 12→140). O MENU e as cartas de level-up não pausam o jogo (medido: −28 HP em 4 s e −44 HP em 5 s). No gamepad não existe navegação de menu nenhuma, então as cartas não podem ser escolhidas. Na economia, a comparação de gear nunca aparece porque os itens guardam os stats em `bonuses`, o Salvar destrói um lendário com 1 clique, e o custo em material do Ferreiro não aparece: o botão fica ativo e a mensagem de falha fica atrás do modal. A legibilidade é o problema transversal: 41 de 61 textos do HUD têm menos de 10px e não há escala de UI (1920×1080 tem os mesmos px que 1440×900). As descrições de skill da seleção estão 29/30 truncadas e sem tooltip. Há mistura de idioma em todo lugar (~85% EN / 15% pt-BR) e não há onboarding nem tela de morte. Atenção: o projeto foi editado durante a auditoria (src/ui/hud.js mudou às 08:45, +448 linhas ligando o menu, os materiais e o banner de zona). Os achados valem para os arquivos atuais e o main.js ainda não acompanha essas mudanças. A maior oportunidade é tratar Esc/draft/menu como estados modais pausados com atalhos 1-2-3 e A/B, e ligar uma variável de escala de UI. Com isso, a maioria dos problemas de legibilidade e controle cai em menos de 1 dia de trabalho.

**Pontos fortes (não quebrar):**
- Remapeamento do controle Xbox (hud.js assignXboxButton): modo de captura claro, grade de botões e troca automática quando há conflito, com feedback ('Trocado: … → …'), salvo via storage.sanitizeGamepadBinds. Bem feito; não mexer.
- Ciclo de vida do hud.js: o helper listen() registra cada listener em cleanups e destroy() limpa tudo. Os containers usam delegação de eventos (actionBar, npcContent, stash, xboxBindRows), então os rebuilds por innerHTML não acumulam listeners.
- Barra de ações legível no combate: preenchimento de cooldown com contagem numérica (ex.: '5.9s' a 12px), custo por slot na unidade do recurso ('24 STM'), badges LMB/RMB/M4 sincronizados com os binds e estado is-insufficient.
- CSS organizado: apenas 1 !important (.is-hidden), 7 valores de z-index numa escada clara (HUD 10, banner 15, overlays 30), paleta em variáveis CSS e bom contraste (text-main 14,7:1, text-muted 7,4:1 sobre #111421).
- Moldura de modal consistente em título/seleção/mapa/inventário/NPC/baú/controles (eyebrow + título + dica no rodapé + botão dourado DONE). Inventário, NPC, baú, mapa e controles pausam o combate pelo ramo mode !== 'playing' do tick.
- Indicadores de estado no Ferreiro: abas Forge/Enchant/Fuse com seleção visível, AUTO-PICK 3 e chips incompatíveis desabilitados no Fuse; a nova versão já colore em verde/vermelho o custo em material.

<details><summary>Números medidos/calculados</summary>

### Medições (headless Chrome do agent-browser, GL por software; os números de ms não representam GPU real)

| Medida | Valor | Como |
|---|---|---|
| Textos visíveis do HUD < 10px (1440×900) | **41 de 61** (54 < 11px; mediana 9,5px; mín 7,5px) | getComputedStyle em todo elemento com texto em #hud-overlay |
| HUD em 1920×1080 | **tamanhos idênticos** (painel do herói 304×82, barra 688×70, minimapa 212×176) | mesmo script nas duas resoluções |
| font-size em styles.css | 139 declarações, **86 com mínimo < 10px**, ~40 valores distintos (7,2px a 36px) | script Python (`css_audit.py`) |
| Descrições de skill truncadas na seleção | **29 de 30** (8,8px, `nowrap + ellipsis`, sem `title`) | scrollWidth > clientWidth |
| Cartas de level-up | painel de 268×227px no canto direito, descrição a 9px | getBoundingClientRect |
| HP perdido com o MENU aberto | **126 → 98 em 4 s** | ao vivo, slimes ao lado |
| HP perdido com as cartas de level-up abertas | **82 → 38 em 5 s** | ao vivo |
| Esc → Confirmar (troca de herói) | **HP 12→140, recurso 3→100, 2 drafts descartados** | ao vivo |
| Diffs de comparação de gear renderizados | **0** (arma equipada + 2 armas na mochila) | contagem de `span[style]` em .item-stats |
| Forge sem material | botão ativo, ouro 420→420, banner "Falta: 2x Fragmento Ósseo" **atrás** do modal (z 10 < 30) | ao vivo |
| Mutations no DOM por frame (HUD ocioso na cidade) | **43,6** (5238 em 120 frames) | MutationObserver |
| Custo de updateHud + layout forçado | ~0,15 ms/frame | 300 chamadas com performance.now |
| Idioma em index.html | 229 nós de texto EN vs 42 pt-BR (~85/15) | heurística por regex |
| Contraste (sobre #111421) | text-main 14,7:1 · text-muted 7,4:1 · text-dim 4,1:1 (abaixo de AA em texto pequeno) | fórmula WCAG |
| Canal de mensagens | 70 chamadas a showBanner em 9 arquivos, **1 slot** (a mensagem nova apaga a anterior) | grep |
| Foco de teclado | 42 `.blur()` e 1 `.focus()` em hud.js; Tab com preventDefault global | grep + teste ao vivo |

Capturas de tela: `/private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/ux/shots/` (01 a 32).

</details>

| ID | Sev. | Título | Onde | Esforço |
|---|---|---|---|---|
| UX2 | alto | Trocar de herói no meio do combate cura 100% e descarta os level-ups pendentes | `src/main.js:825` | 1 h |
| UX3 | alto | Cartas de level-up e de maestria não pausam e não têm atalho | `src/main.js:280` | 2.5 h |
| UX4 | alto | Gamepad não navega nenhum menu (cartas, loja, inventário, título) | `src/game/gamepad.js:34` | 4 h |
| UX8 | alto | Texto minúsculo e sem escala de UI: 41/61 textos do HUD < 10px | `styles.css:2262` | 3 h |
| UX5 | médio | Comparação de equipamento nunca aparece (stats em `bonuses` não são lidos) | `src/ui/hud.js:1444` | 1.5 h |
| UX6 | médio | Salvar e Fundir destroem itens com 1 clique, sem confirmação | `src/ui/hud.js:1610` | 1 h |
| UX9 | médio | Mensagens de erro e feedback ficam atrás dos modais e disputam 1 slot | `src/ui/hud.js:4810` | 1 h |
| UX10 | médio | Navegação por teclado nos menus quebrada (Tab bloqueado, 42 blur()) | `src/game/input.js:220` | 2 h |
| UX11 | médio | Idioma misturado na mesma tela (~85% EN / 15% pt-BR) | `index.html:456` | 4 h |
| UX12 | médio | Sem onboarding; a dica da quest contradiz a seta | `index.html:438` | 2 h |
| UX13 | médio | Sem tela de morte nem resumo; o recorde 'BEST WAVE' sobrou do modo arena | `src/main.js:1660` | 2 h |
| UX15 | médio | Mapa-múndi subaproveitado: canvas pequeno, sem níveis, viagem só pela lista | `src/ui/hud.js:3145` | 3 h |
| UXM1 | médio | Tecla R (respawn) apaga o loot do chão e reseta a zona com 1 toque, sem confirmação | `src/main.js:450` | 0.5 h |
| UX14 | baixo | Estado 'sem ouro' só com opacidade; o custo não indica o que falta | `styles.css:3598` | 0.5 h |
| UX16 | baixo | Maestria (escolha permanente) não nomeia a skill nem avisa que é permanente | `src/ui/hud.js:1204` | 0.5 h |
| UX17 | baixo | Encantar e Fundir sem prévia do resultado nem aviso de sobrescrita | `src/ui/hud.js:1728` | 1.5 h |
| UX18 | baixo | Textos desatualizados ou internos visíveis ao jogador | `index.html:1340` | 0.3 h |
| UX20 | baixo | updateState reescreve ~44 atributos e textos por frame mesmo parado | `src/ui/hud.js:4280` | 1 h |

#### UX2 · Trocar de herói no meio do combate cura 100% e descarta os level-ups pendentes
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/main.js:825` · **Esforço:** 1 h · medido · ajustado pelo revisor
- **Evidência:** enterWithHero: `activeDraft = null; pendingDrafts.length = 0; hud.hideUpgrades();` (main.js:783-784) e no ramo mid-run `player.hp = player.maxHp; player.resource = player.maxResource;` (main.js:825-826). Medido: HP 12/140 e recurso 3 com 2 drafts na fila (1 aberto + '+1 QUEUED'). Esc → CONFIRMAR & JOGAR (2 inputs) deixou HP 140/140, recurso 100 e dock fechado: as duas escolhas de upgrade sumiram.
- **Impacto:** Exploit de cura infinita a qualquer momento, inclusive em boss, combinado com o UX1 porque o Esc leva direto à tela. Ao mesmo tempo, o jogador que só queria pausar perde as escolhas de level-up sem aviso.
- **O que fazer:** 1) Em processSystemAndQueueActions (toggleSelect) e em onOpenSelect, ignorar o pedido quando `player.hp <= 0 || reviveTimer > 0`. 2) No ramo mid-run de enterWithHero, guardar `const hpFrac = prevPlayer.hp / prevPlayer.maxHp` (idem para o recurso) e aplicar `player.hp = Math.max(1, Math.round(player.maxHp * hpFrac))` depois do recomputeStats. 3) Antes de zerar os drafts, guardar a lista `[activeDraft ? {reason, level, dungeonId, isMastery} : null, ...pendingDrafts].filter(Boolean)`, removendo `.cards` quando `prevPlayer.id !== id`. Depois do setHeroMeta, chamar openUpgradeDraft() para cada item para que as cartas sejam sorteadas de novo para o herói atual.
- **Revisor:** O problema continua, mas a linha mudou: hp/recurso viram o máximo em main.js:858-859, e activeDraft/pendingDrafts são zerados em main.js:815-817. Com o UX1 corrigido, o caminho agora é Tab (input.js:270 → toggleSelect) ou o botão 'trocar herói' do menu (hud.js:5487 → onOpenSelect). Há uma variante mais grave que o analista não citou: toggleSelect não verifica player.hp. Com o herói morto, Tab → CONFIRMAR chama enterWithHero, que zera reviveTimer e cura 100% sem sair da masmorra (o revive normal chama exitDungeon, main.js ~1815). Ou seja, a troca anula a penalidade de morte. A recomendação original de reabrir activeDraft.cards é arriscada: rollUpgradeChoices filtra o pool pelo herói (upgrades.js:892-902) e MASTERY_BRANCHES é por herói (upgrades.js:265). Reaproveitar as cartas aplicaria a maestria de um herói em outro. Os drafts de maestria pendentes também carregam `cards` do herói antigo (main.js:290).

#### UX3 · Cartas de level-up e de maestria não pausam e não têm atalho
- **Severidade:** alto · **Tipo:** ux · **Onde:** `src/main.js:280` · **Esforço:** 2.5 h · medido · confirmado
- **Evidência:** openUpgradeDraft só chama `hud.showUpgrades(...)` e o mode fica 'playing'. As cartas são escolhidas apenas por clique (hud.js pickUpgradeByIndex, chamado só no listener de click). O dock mede 268×227px no canto direito, com descrição a 9px. Medido: HP 82→38 em 5 s com o dock aberto. Apertar '1' com o dock aberto ataca em vez de escolher. Captura 15-upgrade-cards.png
- **Impacto:** No meio da luta o jogador precisa ler 3 descrições de 9px num canto da tela e levar o mouse até lá enquanto apanha. Na prática, ou ignora o draft ou morre. É a principal decisão de build da run apresentada da pior forma.
- **O que fazer:** Tratar o draft como modal: em openUpgradeDraft, `modeBeforeDraft = mode; mode = 'draft'`; em onPickUpgrade, restaurar o mode quando a fila esvaziar. No listener de keydown de hud.js (capture), com o dock aberto, mapear 1/2/3 para pickUpgradeByIndex(0..2) e mostrar '[1]' '[2]' '[3]' em cada carta. CSS: centralizar o dock (position fixed, ~720px de largura, descrição ≥ 12px).
- **Revisor:** Confirmado no código atual. openUpgradeDraft (main.js:281-310) só chama hud.showUpgrades e não muda o mode. pickUpgradeByIndex (hud.js:4063) é chamado apenas no listener de click (hud.js:4925). O keydown de captura do hud (hud.js:4930+) não trata dígitos com o dock aberto, então '1' vira ataque no input.js:240. Também conferido: .upgrade-dock com `width: clamp(228px, 21vw, 268px)` (styles.css:2475) e .upgrade-card-desc com `font-size: 9px` (styles.css:2652). A recomendação funciona com o código atual. Um modo novo 'draft' cai no ramo pausado do tick. Inventário e mapa, se abertos durante o draft, restauram 'draft' ao fechar pelo padrão modeBefore*. Em toggleSelect, mode 'draft' sai pelo `return` sem efeito. Lembrar de restaurar o mode também em enterWithHero e continueSavedRun, que já fazem mode='playing'.

#### UX4 · Gamepad não navega nenhum menu (cartas, loja, inventário, título)
- **Severidade:** alto · **Tipo:** ux · **Onde:** `src/game/gamepad.js:34` · **Esforço:** 4 h · leitura de código · confirmado
- **Evidência:** ACTION_BIND_ENTRIES (gamepad.js:34-47) só emite ações de jogo ('1'..'5', interact, potions, toggleInventory/Map). Não há foco por D-pad nem A/B nos menus, e nada em input.js ou hud.js consome o pad com overlay aberto. processSystemAndQueueActions faz `if (mode !== 'playing' || transitionState) continue;`. O D-pad já está ocupado por postura, poções e sprint. Análise estática (sem controle físico no headless).
- **Impacto:** Quem joga só no Xbox, suportado e com tela de binds dedicada, não consegue escolher level-up ou maestria, comprar, equipar, viajar nem começar um jogo pelo título. O dock de draft fica preso na tela.
- **O que fazer:** Mínimo viável: com um overlay ou o draft aberto, ler o pad em main.js (antes do `continue`) e traduzir D-pad para mover o foco entre `[data-upgrade-index], .npc-action-btn, [data-inv-action], .map-travel-btn` do overlay aberto (querySelectorAll + índice), A para `document.activeElement.click()` e B para Escape (chamar o close correspondente). Requer também o UX10 (tirar os blur()).
- **Revisor:** Confirmado. ACTION_BIND_ENTRIES (gamepad.js:34-47) e DEFAULT_GAMEPAD_BINDS (storage.js:89-102) só mapeiam ações de jogo. Em processSystemAndQueueActions, tudo que não é toggleMap/toggleInventory/toggleSelect/fullscreen passa por `if (mode !== 'playing' || transitionState) continue`. Há um cenário pior que o analista não citou: um jogador só de pad que aperte A (interact) perto de um NPC abre o modal (mode 'npc') e fica preso. toggleInventory e toggleWorldMap retornam cedo com mode==='npc' (main.js ~540/640), e nenhum botão do pad emite Escape. Os 42 blur() não impedem a solução. Basta manter um índice próprio de foco em vez de depender de document.activeElement.

#### UX8 · Texto minúsculo e sem escala de UI: 41/61 textos do HUD < 10px
- **Severidade:** alto · **Tipo:** visual · **Onde:** `styles.css:2262` · **Esforço:** 3 h · medido · confirmado
- **Evidência:** Medido a 1440×900: 41 de 61 elementos de texto visíveis do HUD abaixo de 10px (mediana 9,5px, mín 7,5px nos badges LMB/RMB). Em 1920×1080 os tamanhos e as caixas são idênticos (painel do herói 304×82, barra 688×70). Os clamps têm teto baixo, ex.: styles.css:2264 `.kit-desc, .skill-row-desc { font-size: clamp(8px, 0.66vw, 8.8px); white-space: nowrap; ... text-overflow: ellipsis; }`, que deixa 29/30 descrições de skill truncadas e sem tooltip. São 139 font-size, 86 com mínimo < 10px e ~40 valores distintos. Capturas 02-select-1440.png e 31-hud-1920.png
- **Impacto:** Em monitor de desktop a 1080p ou mais, o HUD e os menus ficam difíceis de ler e o HUD ocupa uma fatia mínima da tela. Na escolha de classe o jogador não consegue ler o que as skills fazem.
- **O que fazer:** 1) Escala única: em main.js syncViewportSize, `stageEl.style.setProperty('--ui', clamp(1, innerHeight/820, 1.6))` e no CSS `.hud-overlay, [aria-modal="true"] > div { zoom: var(--ui); }` (Chrome suporta zoom). 2) Em .kit-desc/.skill-row-desc, tirar nowrap/ellipsis e limitar a 2 linhas com `-webkit-line-clamp: 2`, adicionando `title="${desc}"` em hud.js:1051/1082. 3) Piso de 11px: substituir os ~40 valores por 4 tokens (--fs-xs 11px, --fs-sm 12px, --fs-md 14px, --fs-lg 18px).
- **Revisor:** Conferido no código: styles.css:2262-2270 tem `.kit-desc, .skill-row-desc { font-size: clamp(8px, 0.66vw, 8.8px); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }`. hud.js:1051/1082/1089 renderiza essas descrições sem `title`. O arquivo tem 139 declarações font-size. As medições de tela são plausíveis: os clamps atingem o teto já em ~1330px de largura. Ressalva na recomendação 1: `zoom` em `.hud-overlay` também escala o canvas do minimapa (fica borrado), e regras com vh/max-height dentro dos modais com zoom podem estourar a 900px de altura. É preciso validar visualmente ou aplicar o zoom só aos painéis.

#### UX5 · Comparação de equipamento nunca aparece (stats em `bonuses` não são lidos)
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/ui/hud.js:1444` · **Esforço:** 1.5 h · medido · ajustado pelo revisor
- **Evidência:** hud.js:1444 `const src = item.stats && typeof item.stats === 'object' ... ? item.stats : item;`. Os itens reais (rollLootItem) guardam `bonuses: {dmgMult:1.08, maxHp:8, critBonus, cooldownMult, armorMitigation, lifesteal, speed}` e STAT_LABELS não tem dmgmult/critbonus/cooldownmult. Resultado: o map fica vazio e cai no fallback `item.desc`. Medido: com uma arma equipada e 2 armas na mochila, 0 `span[style]` de diff renderizados. Captura 18-inventory-equipped.png
- **Impacto:** O código de diff verde/vermelho (formatItemStatsHtml) é código morto. O jogador compara de cabeça '+10% Damage, +3% Crit' com '+24% Damage, +6% Lifesteal' em textos de 8,5px, e equipar vira tentativa e erro.
- **O que fazer:** Em extractItemStatsMap: `const src = item.stats ?? item.bonuses ?? item`, convertendo os multiplicadores antes de somar: dmgMult→dmgpct (v-1), cooldownMult→cdr (1-v), critBonus→crit, armorMitigation→armor (%), lifesteal, speed→movespeed, maxHp→hp. Pular os valores neutros (1 e 0). Adicionar 'armor' ao PERCENT_STAT_KEYS quando vier de armorMitigation.
- **Revisor:** O fato está correto. extractItemStatsMap (hud.js:1441-1470) lê `item.stats ?? item`. Os itens vêm de buildTemplate (inventory.js:117-129), com campos só em `bonuses` normalizados (dmgMult, maxHp, speed, critBonus, cooldownMult, armorMitigation, lifesteal; inventory.js:96-105). No topo do item não há chave numérica que case com STAT_LABELS, então o map fica vazio e o diff nunca aparece. A severidade baixa para média porque a informação existe: o fallback mostra item.desc, que tem os números ('+10% Damage, +3% Crit Chance'). O que falta é a comparação, e isso continua sendo ruim. As conversões propostas batem com computeGearStats (dmgMult ≥ 1 em todos os templates; cooldownMult entre 0,84 e 1). O 'armor' com valor < 1 já sai como % pela heurística de formatStatValue (hud.js:1473), então mexer em PERCENT_STAT_KEYS é opcional.

#### UX6 · Salvar e Fundir destroem itens com 1 clique, sem confirmação
- **Severidade:** médio · **Tipo:** ux · **Onde:** `src/ui/hud.js:1610` · **Esforço:** 1 h · leitura de código · ajustado pelo revisor
- **Evidência:** hud.js:1610 `<button ... class="hud-btn item-btn" data-inv-action="salvage">+${salvageGold}g</button>`, colado ao EQUIP e com o mesmo peso visual. main.js:1007 onSalvageItem chama `player.salvageItem` direto, sem confirmação nem desfazer. Fuse ('FUSE 3 → 1', hud.js:1877) consome 3 itens também com 1 clique. Na captura 17-inventory.png, o lendário 'Sovereign Eternal R…' tem só '+110G' ao lado do EQUIP.
- **Impacto:** Um clique errado de mouse destrói um lendário para sempre. O rótulo '+110G' nem diz que é venda ou desmanche.
- **O que fazer:** Confirmação em 2 cliques, só para raro ou melhor: no 1º clique trocar o texto para 'CONFIRMAR?' e guardar `data-armed` com timeout de 2 s; o 2º clique executa. Rótulo 'Vender +Xg' com estilo de perigo (borda vermelha). Mesmo padrão no botão FUSE.
- **Revisor:** Salvar procede. hud.js:1610 tem o botão '+Xg' ao lado do EQUIP, e onSalvageItem (main.js:1041-1049) chama player.salvageItem sem confirmação. O Fundir está exagerado: não é 1 clique. Exige escolher 3 itens da mesma raridade (ou AUTO-PICK) e depois FUSE, não funde lendários ('CANNOT FUSE LEGENDARY ITEMS', main.js ~1088) e o resultado sobe de raridade. A severidade cai para média: é risco de clique errado, não uma falha sistêmica. A recomendação está boa para o Salvar (raro ou melhor). No Fuse, confirmar é opcional.

#### UX9 · Mensagens de erro e feedback ficam atrás dos modais e disputam 1 slot
- **Severidade:** médio · **Tipo:** ux · **Onde:** `src/ui/hud.js:4810` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** #hud-banner fica dentro de #hud-overlay (z-index 10), e os overlays usam z-index 30 (styles.css:1570). showBanner faz `clearTimeout(bannerTimer)`: a mensagem nova apaga a anterior. São 70 chamadas a showBanner em 9 arquivos (loot, erros de loja, quest, morte). Medido: 'FALTA: 2X FRAGMENTO ÓSSEO' renderizado sob o dim do modal do Ferreiro. 'NOT ENOUGH GOLD', 'SELECT 3 ITEMS OF SAME RARITY' e 'NEED 80 GOLD TO ENCHANT' (main.js:1025-1053) caem no mesmo lugar.
- **Impacto:** Dentro de loja, inventário ou Fuse, o motivo da falha fica quase invisível. Em combate, um pickup sobrescreve um aviso importante (portal aberto, boss).
- **O que fazer:** Quando houver overlay aberto, mostrar o erro dentro dele: em hud.showBanner, se `document.querySelector('[aria-modal="true"].is-open .map-footer .mouse-hint')` existir, escrever ali por durationMs (salvar e restaurar o texto). Fora dos modais, manter o banner. Não precisa de fila nova.
- **Revisor:** Confirmado. #hud-banner (index.html:188) fica dentro de #hud-overlay (index.html:15), que tem `position:absolute; z-index:10` (styles.css:123-131) e por isso cria um contexto de empilhamento. O z-index 15 do banner não escapa desse contexto, e os overlays usam z-index 30 com fundo de 0,86-0,94 de opacidade (styles.css:1560-1576). showBanner faz clearTimeout e sobrescreve a mensagem (hud.js:4810-4826). São 69 chamadas em 9 arquivos, não 70. A recomendação funciona: map, inventário, NPC e baú têm `.map-footer .mouse-hint` (index.html:1217/1258/1294/1339).

#### UX10 · Navegação por teclado nos menus quebrada (Tab bloqueado, 42 blur())
- **Severidade:** médio · **Tipo:** ux · **Onde:** `src/game/input.js:220` · **Esforço:** 2 h · medido · confirmado
- **Evidência:** input.js:220 `if (MOVE_CODES.has(canon) || canon === 'Tab') { e.preventDefault(); }` vale globalmente, inclusive com modal aberto. hud.js tem 42 `.blur()` (um por botão clicado) e 1 `.focus()`. Nenhum overlay foca o primeiro controle ao abrir. Medido: no inventário, com foco em EQUIP#0, Tab deixou o foco em EQUIP#0. Com o dock de level-up aberto, '1' ataca em vez de escolher.
- **Impacto:** Teclado sozinho não opera inventário, lojas, mapa nem cartas. Também impede reaproveitar o foco nativo para o gamepad (UX4). O `aria-modal` declarado não corresponde ao comportamento.
- **O que fazer:** input.js onKeyDown: `if (document.querySelector('[aria-modal="true"].is-open')) return;` antes de processar Tab, deixando os modais usarem o foco nativo. Em cada openX() do hud.js, focar o primeiro `.npc-action-btn:not([disabled])` ou `[data-inv-action]` (1 linha cada). Remover os blur() dos botões dentro de modais e manter só nos do HUD in-game.
- **Revisor:** Confirmado. input.js:220 faz preventDefault do Tab sem checar se há modal aberto. hud.js tem 42 `.blur()` e 0 `.focus()` (não 1, diferença pequena). O keydown de captura do hud (hud.js:4930-4990) devolve as teclas que não são Escape/I/M com o modal aberto, então o input.js recebe o Tab e o bloqueia. A recomendação é segura: os modais pausam o jogo, e um return antecipado no input.js só desliga atalhos que já não fazem nada nesses modos (o F de tela cheia passa a não funcionar com modal aberto, o que é aceitável).

#### UX11 · Idioma misturado na mesma tela (~85% EN / 15% pt-BR)
- **Severidade:** médio · **Tipo:** content · **Onde:** `index.html:456` · **Esforço:** 4 h · medido · confirmado
- **Evidência:** Heurística sobre os nós de texto de index.html: 229 EN vs 42 pt-BR. Exemplos na mesma tela: 'Choose Your Champion' (index.html:456) + 'Passo 1 · Escolha a Classe'. Aba 'Mouse' em inglês ('Left Click', 'Escape or Done saves…') e aba Xbox em pt-BR ('Aperte um botão…'). Rastreador de quest 'OBJETIVO' + 'Reward: 100g · 90 XP'. Alquimista 'Crimson Vial (HP)' + '+1 Poção de HP'. Banners 'FALLEN — REVIVING AT HEARTH' ao lado de 'Falta: 2x Fragmento Ósseo'. Material 'Osso x0' no topo e 'Fragmento Ósseo' no erro.
- **Impacto:** Parece inacabado e confunde termos (o mesmo material aparece com dois nomes; 'Reward' e 'Recompensa' coexistem).
- **O que fazer:** Escolher pt-BR e traduzir no lugar: index.html, as strings literais de hud.js (rótulos EQUIP/BUY/FORGE/TRAVEL/LOCKED, 'Reward:', 'Empty Slot'…) e as 70 chamadas a showBanner. Usar o nome completo do material (FARM_MATERIALS.name) em todo lugar. Um dicionário de i18n só vale se houver plano de mais idiomas.
- **Revisor:** Os exemplos batem: 'Choose Your Champion' (index.html:456) + 'Passo 1 · Escolha a Classe' (index.html:468); 'OBJETIVO' (index.html:91) + 'Reward: 100g' (index.html:99); 'Crimson Vial (HP)' + '+1 Poção de HP' (inventory.js:1009-1010); material 'Bone Shard'/'Osso' (hud.js:661) contra 'Fragmento Ósseo' no banner. 'Menu do Jogo' (index.html:1356) aparece ao lado de títulos em inglês. Não recontei a heurística 229/42.

#### UX12 · Sem onboarding; a dica da quest contradiz a seta
- **Severidade:** médio · **Tipo:** ux · **Onde:** `index.html:438` · **Esforço:** 2 h · medido · confirmado
- **Evidência:** Os controles aparecem só no rodapé do título, numa linha de ~10px (index.html:438: 'WASD/Arrows Move · … · Tab Switch Hero'), e no MENU (antes desligado). Não existe tutorial nem flag de primeira execução (grep tutorial/onboard = 0). Medido: player em (2081,1485), já dentro de Emerald Crossing, guia em (1775,1450). O HUD mostra a seta '←' e o texto fixo 'Siga para Leste → Emerald Crossing e derrote 6 inimigos'. Captura 31-hud-1920.png
- **Impacto:** O jogador novo não aprende Q/C/V/X/E, defesa no RMB, postura nem onde farmar material. A dica de objetivo diz 'Leste' enquanto a seta aponta Oeste.
- **O que fazer:** 1) Cartão de primeira execução: 6 controles e o objetivo, mostrado uma vez (localStorage 'genesis_rpg_onboarded_v1'), reaproveitando .menu-controls-legend. 2) Em hud.js, ao montar hintText, quando a zona atual for a zona do objetivo, trocar actionHint por 'Derrote X inimigos aqui (n/6)'.
- **Revisor:** Confirmado. O rodapé do título (index.html:438) não cita Q/C/V/X/R/I nem a defesa no RMB, e grep de tutorial/onboard não encontra nada. A contradição da quest tem base no código: a quest 1 tem actionHint fixo 'Siga para Leste → Emerald Crossing…' (inventory.js:1185) e guideWx/guideWz = 1775/1450 (inventory.js:1182-1183). computeQuestCompassArrow (hud.js:4325) aponta para esse ponto, então qualquer posição a leste de x=1775 dá seta '←' com o texto 'Leste'. O rodapé ainda diz 'Tab Switch Hero' e não menciona o Esc/Menu.

#### UX13 · Sem tela de morte nem resumo; o recorde 'BEST WAVE' sobrou do modo arena
- **Severidade:** médio · **Tipo:** ux · **Onde:** `src/main.js:1660` · **Esforço:** 2 h · medido · confirmado
- **Evidência:** Morte = banner 'FALLEN — REVIVING AT HEARTH' (main.js:1660) de 1,75 s, no topo, abaixo do painel de alvo. Depois o revive restaura a vida no campfire. Medido: hp 0 → revive com 148/148, ouro e XP inalterados (30/0). Não há causa da morte, tempo nem saldo. O título mostra 'BEST WAVE' (index.html:407) num jogo de mundo aberto. Capturas 29-death.png e 30-revived.png
- **Impacto:** A morte não tem peso nem informação: o jogador não sabe o que o matou nem o que perdeu (nada). Os recordes do título medem métricas que o jogo atual não destaca.
- **O que fazer:** Usar o reviveTimer existente (1,8 s) para mostrar um cartão central reaproveitando .hud-banner com classe 'is-death' maior: nome do último atacante (guardar em player.lastHitBy no dano), zona e 'Revivendo em <campfire>'. Trocar 'BEST WAVE' por 'MAIOR NÍVEL' (records.bestLevel já existe em storage.js).
- **Revisor:** Confirmado, mas a linha mudou: o banner 'FALLEN — REVIVING AT HEARTH' agora está em main.js:1806 (reviveTimer = 1.8; banner de 1750 ms). player.revive() (heroes.js:1533) só restaura hp e recurso, sem custo. 'BEST WAVE' está em index.html:407, e records.bestLevel existe (storage.js:13/246). player.lastHitBy não existe hoje: a recomendação exige gravá-lo no dano, como ela mesma diz.

#### UX15 · Mapa-múndi subaproveitado: canvas pequeno, sem níveis, viagem só pela lista
- **Severidade:** médio · **Tipo:** ux · **Onde:** `src/ui/hud.js:3145` · **Esforço:** 3 h · medido · confirmado
- **Evidência:** Medido: o canvas do mapa ocupa 476×357 CSS px (480×360) num modal de ~880×880. A metade inferior da coluna esquerda fica vazia. As linhas de região mostram só 'REGION'/'DUNGEON', sem faixa de nível, embora zoneHint tenha 'Nv. 1–4'. A viagem rápida só funciona pela lista, não clicando no campfire do mapa. Rótulos do canvas em `bold 10px monospace`. Captura 26-worldmap.png
- **Impacto:** O mapa não responde 'para onde vou agora?': não indica nível por região nem objetivo, e a viagem exige achar o nome na lista.
- **O que fazer:** CSS: o canvas com width 100% da coluna (manter o aspect ratio) e o canvas.width em 2x. Em renderMapRegionsHtml, mostrar `r.levelRange` no lugar de 'REGION'. Clique no canvas: converter as coords com o inverso de toPx e, se cair a ≤ 8px de um campfire desbloqueado, chamar o mesmo handler de onFastTravel.
- **Revisor:** Confirmado. O canvas é 480×360 (index.html:1193), e não existe listener de click em dom.worldMapCanvas (só render em hud.js:3484). renderMapRegionsHtml mostra 'REGION'/'DUNGEON' (hud.js:1284/1296), embora regiões e masmorras já tenham levelRange (overworld.js:33, dungeons.js:26/84/141/203). O rodapé do mapa diz 'Click an unlocked Campfire to Fast Travel' (index.html:1218), o que dá a entender que o clique no mapa funciona.

#### UXM1 · Tecla R (respawn) apaga o loot do chão e reseta a zona com 1 toque, sem confirmação
- **Severidade:** médio · **Tipo:** ux · **Onde:** `src/main.js:450` · **Esforço:** 0.5 h · leitura de código · achado pelo revisor
- **Evidência:** input.js:265 `canon === 'KeyR'` → actionQueue 'respawn' → respawnCurrentZone (main.js:450-467) → monsterManager.syncWithScene(), que faz `manager.pickups.length = 0` (monsters.js:1286). Os pickups incluem gear (spawnPickup('gear', …), monsters.js:1147), cores (1151) e materiais (1155). No overworld, R também zera `scene._campCooldowns` (main.js:455): todos os acampamentos reaparecem na hora. Na masmorra, reseta os inimigos vivos ('DUNGEON ENEMIES RESET'). R fica ao lado de E (interagir) e não há confirmação; o menu anuncia 'Respawn Acampamentos [R]' (index.html:1373).
- **Impacto:** Um toque errado no R logo depois de um elite cair apaga o equipamento, os Crystal Cores e os materiais que ainda estão no chão. Em combate na masmorra, os inimigos e a luta voltam ao início. Ao mesmo tempo, o atalho permite farmar acampamentos sem cooldown.
- **O que fazer:** Em respawnCurrentZone, preservar o loot: `const kept = monsterManager.pickups.slice(); monsterManager.syncWithScene(...); monsterManager.pickups.push(...kept);`. Tirar o R do input.js e deixar a ação só no botão do menu, ou exigir segurar R por 1 s.

#### UX14 · Estado 'sem ouro' só com opacidade; o custo não indica o que falta
- **Severidade:** baixo · **Tipo:** ux · **Onde:** `styles.css:3598` · **Esforço:** 0.5 h · medido · ajustado pelo revisor
- **Evidência:** Medido no Alquimista com 30g: BUY desabilitado = opacity 0.45, mesma cor e fundo do habilitado (rgb(23,27,44)), `title` vazio. O texto 'Cost: 40g' não muda de cor; só o custo em material ganhou is-missing vermelho na versão nova. Captura 23-alchemist.png
- **Impacto:** O jogador precisa comparar números para saber por que não pode comprar, e o habilitado mal se distingue do desabilitado em fundo escuro.
- **O que fazer:** Em renderNpcContentHtml e renderBlacksmithPanelHtml, envolver o ouro em `<span class="npc-mat-req ${gold>=cost?'is-ready':'is-missing'}">${cost}g</span>` (reaproveita as classes existentes) e no botão `title="Faltam ${cost-gold}g"`. Opcional: o botão habilitado com borda dourada.
- **Revisor:** O fato está correto: `.npc-action-btn:disabled { opacity: 0.45; cursor: not-allowed; }` (styles.css:3598-3601) e as classes npc-mat-req/is-missing/is-ready existem (styles.css:3282+). Mas opacidade 0,45 é a convenção comum de botão desabilitado, e o custo aparece ao lado do botão. É polimento, não algo que bloqueie o jogador: baixo, não médio. A recomendação continua válida e barata.

#### UX16 · Maestria (escolha permanente) não nomeia a skill nem avisa que é permanente
- **Severidade:** baixo · **Tipo:** ux · **Onde:** `src/ui/hud.js:1204` · **Esforço:** 0.5 h · medido · ajustado pelo revisor
- **Evidência:** Medido: as cartas de maestria dizem 'Evolves Skill 5: Calls down a radiant judgment hammer…' / 'Evolves Skill 5: Shatters the earth…', sem o nome atual (Ground Pound) e sem comparação. Aparecem no mesmo dock de 268px dos upgrades comuns, com o eyebrow 'SKILL MASTERY · LVL 5!'. Depois da escolha, o slot 5 vira 'Holy Smite' sem aviso. Captura 16-mastery.png
- **Impacto:** O jogador escolhe às cegas uma evolução definitiva da skill principal.
- **O que fazer:** Em renderUpgradeCardsMarkup, quando isMastery for verdadeiro, usar os campos que a carta já tem: título `${card.replaces} → ${title}` e a linha 'Skill ${card.skillKey} · permanente nesta run'. Não usar activeSlotsMeta[4].
- **Revisor:** O problema procede: renderUpgradeCardsMarkup (hud.js:1204-1230) mostra só nome e desc, sem a skill substituída e sem aviso de que é permanente. A recomendação tem um erro: `activeSlotsMeta[4].name` fixa o slot 5, mas as maestrias evoluem as skills 3, 4 ou 5 conforme o tier (ex.: mage tier 5 → skillKey '3', upgrades.js:272-276). As 24 maestrias já trazem `replaces` e `skillKey`, então não é preciso passar argumento novo.

#### UX17 · Encantar e Fundir sem prévia do resultado nem aviso de sobrescrita
- **Severidade:** baixo · **Tipo:** ux · **Onde:** `src/ui/hud.js:1728` · **Esforço:** 1.5 h · leitura de código · ajustado pelo revisor
- **Evidência:** Aba Enchant: os botões FIRE/ICE/LIGHTNING/BLOOD não descrevem o efeito, e ao escolher a Bloodmoon Fangblade (já com 'Blood Aura') não há aviso de que a aura atual será trocada. Aba Fuse: 'Select 3 Matching Items (3/3) → Rare' sem prévia de stats nem de slot do item resultante. A altura do modal muda entre abas (Forge ~386px, Enchant ~520px) e o botão LEAVE muda de lugar. Capturas 21-blacksmith-enchant.png e 22-blacksmith-fuse.png
- **Impacto:** Gasto de 80g + 1 Core ou de 3 itens sem saber o resultado; o encantamento pode apagar uma aura melhor.
- **O que fazer:** Copiar o texto `summary` (inventory.js:1526 etc., ex.: '+8% Dmg, +2% Crit, Fire Aura') para cada entrada do array local ENCHANT_ELEMENTS de hud.js:1649 e mostrá-lo no botão ou no title. Alternativa: passar os summaries pelo estado do NPC. Os demais itens (rótulo 'SUBSTITUIR AURA', prévia do Fuse, min-height do .npc-tab-panel) ficam como estão.
- **Revisor:** O problema procede. Os botões de elemento mostram só `el.label` (hud.js:1775-1783). enchantItem sobrescreve gearVisuals.auraElement e remove o bônus do encantamento anterior (inventory.js:1629-1650). A aba Fuse só diz '→ Rare'. Erro de detalhe na recomendação: hud.js não tem nenhum import e define o próprio `const ENCHANT_ELEMENTS` em array (hud.js:1649). Importar o objeto de inventory.js com o mesmo nome causaria colisão.

#### UX18 · Textos desatualizados ou internos visíveis ao jogador
- **Severidade:** baixo · **Tipo:** content · **Onde:** `index.html:1340` · **Esforço:** 0.3 h · leitura de código · confirmado
- **Evidência:** index.html:1340 'Items in the Account Stash are shared across Knight, Warlock & Ranger' (são 6 heróis). index.html:372 eyebrow '2.5D PIXEL ACTION RPG // PIXELFX + PLINKFX' (nomes das libs internas). O nome do jogo varia: 'GENESIS ARENA' (h1), 'Genesis ARPG' (<title>), 'Genesis RPG' (projeto). index.html:438 'Tab Switch Hero'. Records 'BEST WAVE' (index.html:407).
- **Impacto:** Passa impressão de produto inacabado e informa errado quais heróis usam o baú.
- **O que fazer:** Editar as 5 strings: 'compartilhados entre todos os heróis', remover o eyebrow técnico, unificar o nome do jogo e atualizar o rodapé do título (Esc = Menu depois do UX1).
- **Revisor:** Confirmado: index.html:1340 'shared across Knight, Warlock & Ranger'; index.html:372 '2.5D PIXEL ACTION RPG // PIXELFX + PLINKFX'; h1 'GENESIS ARENA' (373), <title> 'Genesis ARPG' (6), eyebrow da seleção 'GENESIS ARENA // …' (455); 'Tab Switch Hero' (438); 'BEST WAVE' (407).

#### UX20 · updateState reescreve ~44 atributos e textos por frame mesmo parado
- **Severidade:** baixo · **Tipo:** code-quality · **Onde:** `src/ui/hud.js:4280` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** MutationObserver em #hud-overlay: 5238 mutations em 120 frames (43,6/frame) com o jogador parado na cidade. As maiores: `data-action-key` e `title` dos 5 slots (595 cada), aria-valuemax/now das barras (238), `classList.add('is-hidden')` repetido em combo-badge e day-pill, textContent de hp-text/resource-text/xp-text sem checagem de igualdade. Custo medido: ~0,15 ms/frame (updateHud + layout forçado, headless e GL por software).
- **Impacto:** O custo de CPU é baixo hoje, mas a reescrita do `title` a cada frame reinicia o tooltip nativo dos slots (o hover nunca mostra a descrição) e gera trabalho de estilo à toa.
- **O que fazer:** Aplicar o padrão de comparação que o arquivo já usa (`if (el.textContent !== x)`) em hpText/resourceText/xpText, nos aria-* e em `slotDom.el.title`/`dataset.actionKey`; trocar `classList.add/remove` de estado fixo por `toggle(cls, cond)` só quando mudar.
- **Revisor:** Código conferido: no loop dos slots, hud.js:4638-4639 faz `slotDom.el.dataset.actionKey = slot.key; slotDom.el.title = slot.desc || slot.name;` sem comparar antes. hp-text/resource-text/xp-text são escritos sem checagem (hud.js:4201/4220/4230), assim como os aria-valuenow (4205/4223/4233). A contagem de mutations medida é plausível. A afirmação de que reescrever o title reinicia o tooltip nativo é inferência, não foi medida.

<details><summary>Refutados (3)</summary>

- ~~UX1 Esc abre a Seleção de Herói, e o MENU não pausa o jogo~~ — Era real na hora das capturas (08:50), mas o main.js foi alterado às 09:03 e o problema não existe mais no código atual. main.js:1234 tem onOpenMenu(isOpen) → toggleMenu(), que guarda modeBeforeMenu e faz mode='menu'. main.js:1261-1278 adiciona onEscapeCapture (keydown em capture): com mode==='playing', Esc chama toggleMenu(true) e para a propagação, então o input.js não chega a emitir toggleSelect. Com mode 'menu', o tick cai no ramo pausado `mode !== 'playing'` (main.js ~1770). O botão MENU (hud.js:5439 → openMenu(true) → callbacks.onOpenMenu) também pausa. Sobra só o Tab, que ainda abre a Seleção, e essa tela também pausa. Não há o que fazer aqui.
- ~~UX7 Custo em material do Ferreiro invisível: botão ativo, compra falha em silêncio~~ — Já corrigido no código atual (main.js modificado às 09:03, depois da captura 20 das 08:52). buildNpcModalState usa `base.offers = getBlacksmithOffers(player)` (main.js:612) e inclui `materials: { ...player.materials }` (main.js:604). getBlacksmithOffers devolve materialCost {materialId, count}. extractOfferMaterialCosts (hud.js:716-727) lê `mc.count`, e checkOfferMaterialsAffordable desabilita o FORGE (hud.js:1901-1925). Não há o que fazer aqui.
- ~~UX19 Painel de alvo fixo no 'TRAINING DUMMY' e topo-centro empilhado~~ — Já corrigido no código atual. updateHud (main.js:1568-1574) só mostra o alvo quando ele não é 'dummy' ou quando `monsterManager.lastTargetId === rawTarget.id && lastTargetTimer > 0`. markTarget define um timer de 5 s (monsters.js:1131-1134). É exatamente a variante 'só se atingido nos últimos segundos' que a recomendação sugeria. O empilhamento no topo-centro é opinião de layout e não justifica um achado próprio.

</details>

---

<a id="world"></a>
## Mundo, mapas e dungeons

O mundo é tecnicamente sólido. O overworld tem 3840×2560 px e é 100% conectado, o fundo é pré-renderizado e custa menos de 0,25 ms por frame, e a colisão no passo normal não falhou em 100.000 testes. O desenho de progressão, por outro lado, não fecha. A região Storm Citadel (Nv. 13–16) fica a 17–18 s do spawn, no caminho natural, enquanto a Frostwatch (Nv. 9–12) fica a 25–29 s. Todo o conteúdo único (baús, dungeons e quests) leva o jogador só até ~Nv. 9–10, então as faixas 13–18 exigem ~9 varreduras completas dos mesmos 28 monstros. Os problemas mais graves são exploits de loop. A tecla R ressuscita na hora os campos de elite, que dropam gear rare+ em todo kill. A fogueira [E] e o fast travel curam 100% sem cooldown, inclusive no meio da luta. Há também bugs de estado: o progresso dentro de uma dungeon some no reload, NEW RUN apaga o save sem aviso e 3 de 7 monstros com leash ficam presos para sempre na volta para casa. As dungeons são o mesmo mapa com ~90% das paredes idênticas, não podem ser rejogadas e não recebem Torment, e Scorched Dunes e Toxic Mire não têm dungeon nem quest. A maior oportunidade está em trocar as faixas de nível de Storm e Frostwatch, escalar o XP por região, fechar os exploits de R e de cura e dar rejogabilidade às dungeons com Torment. Isso transforma o mapa atual numa campanha com ritmo, sem precisar de assets novos.

**Pontos fortes (não quebrar):**
- Mundo 100% conectado. O flood fill (4 vizinhos) confirmou que todos os 5817 tiles andáveis de 9600 são alcançáveis, com estradas e pontes feitas à mão ligando as 7 regiões.
- Fundo do overworld pré-renderizado (bake único de 35,9 ms). O blit custa 0,07 ms por frame em 800×450 e 0,22 ms em 1280×720. O minimapa custa 0,057 ms e getNearbyInteractable 1,7 µs, então o mundo quase não pesa no frame.
- Colisão estável no movimento normal. Em 100.000 passos de até 4 px por cena (overworld e 3 dungeons), nenhum terminou dentro de parede, porque o resolveRectPush/resolveCirclePush em 3 passadas funciona.
- Conteúdo data-driven. As dungeons são grids ASCII (S, K, C, M, U, P, ^, alavancas e placas), e a tabela campSpawns tem aggro, leash, respawn e levelScale por spawn. Dá para criar e ajustar conteúdo sem mexer em lógica.
- Boa base de persistência e navegação. Baús abertos, fogueiras e dungeons concluídas ficam salvos, as cenas de dungeon ficam em cache na sessão e há transições diamond-wipe/burn. O mapa mundial tem lista de fast travel, e o tracker de objetivo tem seta guia no overworld.
- IA de campo com aggro 150 / leash 310, patrulha e alerta entre aliados do mesmo campo, o que dá aos grupos um comportamento de acampamento crível.

<details><summary>Números medidos/calculados</summary>

### Tamanho e layout do overworld (medido em Node com createOverworld)
- Grade de 120×80 tiles de 32 px, ou 3840×2560 px.
- 5817 de 9600 tiles andáveis, ≈ 16,5 telas de 800×450.
- 134 colliders (105 círculos, 29 retângulos) e 188 props.

| Região | Faixa | Telas andáveis | Props/tela | Campos |
|---|---|---|---|---|
| Bastion Haven | segura | 3,4 | 12,2 | 0 |
| Emerald Crossing | Nv. 1–4 | 3,2 | 16,3 | 6 |
| Ashen Outpost | Nv. 5–8 | 2,3 | 8,3 | 5 |
| Frostwatch Ridge | Nv. 9–12 | 2,3 | 8,6 | 5 |
| Scorched Dunes | Nv. 12–15 | 2,1 | 7,7 | 4 |
| Storm Citadel | Nv. 13–16 | 1,3 | 12,7 | 4 |
| Toxic Mire | Nv. 15–18 | 2,0 | 11,9 | 4 |

### Caminhada a partir do spawn (Dijkstra no grid de colisão, knight a 86 px/s)

| Destino | Distância | Tempo |
|---|---|---|
| cf_ashen | 493 px | 6 s |
| Crypt (Nv. 6–9) | 1019 px | 12 s |
| cf_emerald | 1357 px | 16 s |
| cf_storm | — | 17 s |
| **Storm Sanctum (Nv. 14–17)** | **1590 px** | **18 s** |
| Santuário do boss rush | — | 19 s |
| cf_frostwatch | — | 25 s |
| **Frozen Catacombs (Nv. 10–13)** | **2502 px** | **29 s** |
| cf_desert / cf_bog | — | 35 / 36 s |
| Ponto andável mais distante | 3797 px | 44 s |

### Oferta de XP x curva (soma dos dados + xpRequiredForLevel)

| Fonte | XP |
|---|---|
| 1 volta em todos os campos (28 monstros) | 722 |
| Baús do overworld (único) | 1191 |
| Crypt / Frozen / Storm (vanguardas + baús + boss 78) | 488 / 638 / 829 |
| Quests (4) | 820 |
| **Todo o conteúdo único** | **≈ 3966 (≈ Nv. 9–10)** |
| XP acumulado para Nv. 7 / 11 / 15 / 18 | 1795 / 5065 / 10591 / 16524 |

Para chegar ao Nv. 15 faltam ≈ 6,6k XP, ou ≈ 9 voltas completas nos campos.

### Custos (browser headless, com os assets carregados)

| Item | Custo |
|---|---|
| createOverworld + bake | 4,2 ms + 35,9 ms, buffer de 37,5 MB (até 3× no boot) |
| Bake das dungeons | 7,4 / 5,9 / 5,3 ms (4,9 MB cada); boss_rush 3,6 ms (3,3 MB) |
| fillBackground por frame | 0,07 ms (800×450) / 0,22 ms (1280×720) |
| getMinimapData / drawMinimap | 3,5 µs / 0,057 ms |
| clampPos / isWalkBlocked (Node) | 1,63 µs / 0,39 µs |

### Dungeons
- Máscaras de parede idênticas em 91,7% (crypt × frozen), 91,0% e 88,7%.
- Cada dungeon tem 4–5 vanguardas, 4 baús, 5–7 espinhos (dano 12/16/21) e 2 placas.

### Simulações e sondas
- **Leash/volta para casa (probe7):** 3 de 7 monstros ficam presos para sempre (fr_1a, sd_3a, sc_2a).
- **Tecla R (probe12):** o elite ao_2a, morto com cooldown de 42 s, volta vivo na hora. Os pickups no chão vão de 1 para 0.
- **Save/load (probe8):** dungeonStates e bossRushCleared somem. Depois do load, gateUnlocked, puzzleSolved e spikesDisabled voltam a false.
- **Fuzz de colisão (probe13/14):**
  - Passos ≤4 px: 0 de 100k terminam em parede.
  - Saltos ≤40 px: 0,49–0,95% terminam em parede.
  - Pontos aleatórios após clampPos: 24–36% continuam em sólido.
- **Fogueiras com campo dentro de 374 px (leash + 64):** 6 de 7. cf_storm tem elites a 168, 233 e 280 px.
- **Browser, dentro do crypt:**
  - O badge mostra "Nv. 1–4" (o correto é "Nv. 6–9").
  - O minimapa mostra losangos fantasmas e o guia de "Emerald Crossing".

**Não verificado:** não joguei uma run completa ao vivo (balanço medido por soma de dados). O auto-complete dos eventos e a revive via fast travel foram deduzidos do código, sem reprodução.

</details>

| ID | Sev. | Título | Onde | Esforço |
|---|---|---|---|---|
| WD01 | alto | Tecla R ressuscita os campos na hora: farm infinito de elites e loot do chão apagado | `src/main.js:450` | 1.5 h |
| WD03 | alto | NEW RUN apaga a campanha salva sem nenhum aviso | `src/main.js:831` | 1.5 h |
| WD05 | alto | Monstros que passam do leash ficam presos para sempre voltando para casa | `src/game/monsters.js:2922` | 3 h |
| WD02 | médio | Fogueira [E] e fast travel curam 100% sem cooldown, inclusive no meio da luta | `src/world/sceneManager.js:686` | 3 h |
| WD04 | médio | O progresso dentro da dungeon e o boss rush concluído somem no reload | `src/game/storage.js:456` | 2 h |
| WD06 | médio | O XP disponível não alcança as faixas de nível das regiões e dungeons altas | `src/world/dungeons.js:141` | 4 h |
| WD07 | médio | Geografia contra a progressão: a zona Nv. 13–16 fica no caminho natural do iniciante | `src/world/overworld.js:75` | 4 h |
| WD08 | médio | Dungeons não podem ser rejogadas e o Torment não chega nelas | `src/game/monsters.js:1380` | 5 h |
| WD09 | médio | Scorched Dunes e Toxic Mire não têm dungeon, quest nem boss | `src/game/inventory.js:1171` | 8 h |
| WD10 | médio | Dentro da dungeon o HUD mostra dados do overworld: dungeons fantasmas, guia errado e badge 'Nv. 1–4' | `src/world/sceneManager.js:911` | 1 h |
| WD12 | médio | As três dungeons são ~90% o mesmo mapa e os espinhos do crypt podem ser contornados | `src/world/dungeons.js:75` | 6 h |
| WD13 | médio | O santuário do boss rush no mundo não tem gate (o botão do título tem) | `src/world/sceneManager.js:643` | 1 h |
| WDM1 | médio | Tecla R dentro da dungeon recria o boss com HP cheio no meio da luta e apaga os drops do chão | `src/main.js:459` | 0.5 h |
| WDM2 | médio | Morrer não custa nada: revive com HP e recurso cheios e progresso intacto | `src/main.js:1798` | 2 h |
| WD11 | baixo | Sem orientação de objetivo dentro da dungeon (alavancas, placas, chave e baús fora do minimapa) | `src/main.js:1496` | 3 h |
| WD14 | baixo | Fast travel com o herói morto revive com HP cheio e pula o fluxo de morte | `src/world/sceneManager.js:604` | 0.5 h |
| WD15 | baixo | Eventos dinâmicos sem recompensa, com nível fixo, longe do jogador e que podem se completar sozinhos | `src/world/sceneManager.js:864` | 3 h |
| WD16 | baixo | O ponto de respawn muda sem aviso ao passar perto de qualquer fogueira | `src/world/sceneManager.js:838` | 0.5 h |
| WD17 | baixo | As 'ondas' de vanguarda são cronometradas desde a entrada, não disparadas pelas salas | `src/world/dungeons.js:764` | 3 h |
| WD18 | baixo | Minimapa sem fogueiras e eventos, com proporção distorcida, e mapa mundial sem faixas de nível | `src/engine/renderer.js:4150` | 2 h |
| WD19 | baixo | O overworld é recriado e re-baked até 3 vezes no boot (37,5 MB cada) | `src/world/sceneManager.js:117` | 3 h |
| WD20 | baixo | O modo arena/ondas é código morto, mas a identidade 'GENESIS ARENA / BEST WAVE' continua | `src/engine/arena.js:677` | 3 h |
| WD21 | baixo | clampPos não tira de dentro da parede em deslocamentos grandes, e baús e NPCs não têm colisão | `src/world/overworld.js:1935` | 2 h |
| WD22 | baixo | Regiões altas com poucos props e sem identidade de bioma | `src/world/overworld.js:216` | 4 h |
| WD23 | baixo | As ovelhas da vila teletransportam em vez de andar | `src/world/overworld.js:2110` | 0.5 h |
| WD24 | baixo | Constantes e comentários do mundo desatualizados | `src/engine/camera.js:7` | 0.5 h |

#### WD01 · Tecla R ressuscita os campos na hora: farm infinito de elites e loot do chão apagado
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/main.js:450` · **Esforço:** 1.5 h · medido · confirmado
- **Evidência:** main.js:450 respawnCurrentZone: `if (sceneManager.isOverworld) { scene._campCooldowns?.clear?.(); monsterManager.syncWithScene(scene, combatCtx, player); ...` ligado a KeyR (input.js:266). Elites dropam `spawnGearDrop(..., 'rare+')` em todo kill (monsters.js:2351). Medido em Node (probe12): o elite ao_2a, morto com cooldown de 42 s, volta vivo depois do R. Os pickups no chão vão de 1 para 0, porque syncWithScene faz `manager.pickups.length = 0` (monsters.js:1286).
- **Impacto:** O jogador mata os elites de Storm Citadel, aperta R e repete sem esperar os 38–44 s de respawn. Isso dá gear rare+, cores e XP ilimitados e anula a curva de progressão. Quem aperta R por engano perde o loot que ainda estava no chão.
- **O que fazer:** Deixar o R e o btn-respawn só em modo debug (ex.: ?debug), cobrindo também o branch de dungeon (ver WDM1). Só tirar o clear() não basta: syncWithScene continuaria apagando pickups e curando monstros feridos.
- **Revisor:** Conferido: main.js:450-458 limpa scene._campCooldowns e chama syncWithScene. A ação vem de KeyR (input.js:266 → main.js:1478) e do botão 'Respawn Acampamentos [R]' (index.html:1372 → hud.js:5481). syncWithScene zera monsters e pickups (monsters.js:1283-1286) e respawna todos os campos sem cooldown (1322-1324). Elite dropa 'rare+', core e material em todo kill (monsters.js:2350-2358). O farm infinito e a perda do loot no chão estão corretos. Efeitos extras: o R também reseta, com HP cheio, monstros feridos no meio da luta e conclui o evento dinâmico ativo (_sawMonsters && alive===0). O R fica colado no E (interagir).

#### WD03 · NEW RUN apaga a campanha salva sem nenhum aviso
- **Severidade:** alto · **Tipo:** ux · **Onde:** `src/main.js:831` · **Esforço:** 1.5 h · leitura de código · confirmado
- **Evidência:** hud.js:4839 btnPlay → onStartGame → openHeroSelect (main.js:946). Ao confirmar o herói, main.js:825–835 roda `if (isFirstEntry) { ... clearCampaignRun(); sceneManager.reset(...)`. Um grep por 'confirm(' / 'overwrite' em hud.js não encontra nada.
- **Impacto:** Com um save existente, NEW RUN seguido da escolha de herói apaga nível, gear, fogueiras e dungeons concluídas sem pedir confirmação. É perda de save em dois cliques.
- **O que fazer:** No listener de btnPlay (hud.js:4839): se lastSavedRun existir, abrir um modal 'Isto apaga sua run (herói X, Nv. Y). Continuar?' antes de chamar onStartGame. Como rede de segurança, copiar o save para uma chave `_backup` antes do clearCampaignRun.
- **Revisor:** Conferido: btnPlay ('NEW RUN', index.html:383) → onStartGame → openHeroSelect. Ao confirmar o herói com isFirstEntry, main.js:825-835 chama clearCampaignRun() e sceneManager.reset sem nenhum prompt. Não existe confirm/overwrite em hud.js, main.js nem index.html. O save é perdido em dois cliques.

#### WD05 · Monstros que passam do leash ficam presos para sempre voltando para casa
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/game/monsters.js:2922` · **Esforço:** 3 h · medido · confirmado
- **Evidência:** monsters.js:2922 `if (m.returningHome && m.homeWx !== undefined)`: o monstro anda em linha reta, sem stepChaseWithSlide e sem timeout. Ele regenera 14% do maxHp/s e o branch retorna antes do aggro, e levar golpes não cancela o estado. Simulação de 7 casos de leash (probe7): 3 ficam presos indefinidamente, fr_1a em (2342, 811), sd_3a em (3320, 555) e sc_2a em (1381, 715). Os casos de ilha e ponte voltam em 5–10 s.
- **Impacto:** O monstro fica colado na parede, ignora o jogador e se cura, o que parece bug. O campo não respawna porque o monstro continua vivo, e dá para bater nele de longe sem revide.
- **O que fazer:** No branch returningHome: mover com stepChaseWithSlide e teleportar para casa (com poof) se não chegar em ~4 s ou não progredir por 1 s. Em vez de reaggro, suspender a regen enquanto lastHitAge < 2 s.
- **Revisor:** Conferido em monsters.js:2922-2941. O branch returningHome anda em linha reta (m.wx += ...) e depois é empurrado pelo clampPosSafe (2455-2457), o que explica o bloqueio em paredes. Regenera 14% do maxHp/s, não tem timeout, e nenhum ponto do código zera returningHome ao levar dano (só 1184 no spawn e 2930 ao chegar). Os casos travados medidos são plausíveis pelo código. A recomendação de reaggro-on-hit é falha: o check de leash em 3018 devolve o monstro para returningHome no frame seguinte, causando flip-flop.

#### WD02 · Fogueira [E] e fast travel curam 100% sem cooldown, inclusive no meio da luta
- **Severidade:** médio · **Tipo:** balance · **Onde:** `src/world/sceneManager.js:686` · **Esforço:** 3 h · medido · ajustado pelo revisor
- **Evidência:** sceneManager.js:686–692: `if (hit.kind === 'campfire') { ... player.hp = player.maxHp; player.resource = player.maxResource;` não tem cooldown nem checagem de combate. fastTravel (sceneManager.js:604) faz o mesmo. main.js:538 toggleWorldMap e main.js:1009 onFastTravel não checam aggro. Medido (distâncias em Node): 6 de 7 fogueiras têm campos a até 374 px. cf_storm tem sc_1a (elite) a 168 px, sc_1b a 184 px, sc_2b (elite) a 233 px e sc_2a (elite) a 280 px. Há ainda regen passiva de 14 HP/s no raio de 82 px (heroes.js ~1246).
- **Impacto:** Lutar perto de fogueira não tem risco: basta apertar E, ou abrir o mapa (M) e viajar, para voltar com HP e stamina cheios. Os elites perdem a tensão e as poções ficam quase inúteis.
- **O que fazer:** Bloquear o [E] da fogueira e o fast travel quando houver monstro com aggro a menos de 300 px (reusar a lista monsterManager.monsters e o flag de aggro). Dar à cura total um cooldown de 60 s por fogueira. O fast travel não deve curar (remover as linhas 604–605). Desligar a regen passiva se o player tomou dano nos últimos 5 s.
- **Revisor:** Os fatos estão certos. sceneManager.js:684-692: o [E] da fogueira dá HP e recurso cheios sem cooldown nem checagem de aggro. fastTravel cura em 604-605. A regen passiva é de 14 HP/s em healRadius 82 (heroes.js:1251). Ressalva: o fast travel fica desabilitado dentro de dungeon (hud.js renderFastTravelHtml, canTravel = unlocked && !inDungeon), então o abuso vale só no overworld. Baixei para medium: é exploit de balanceamento, não quebra progressão, e a morte já não tem custo (WDM2).

#### WD04 · O progresso dentro da dungeon e o boss rush concluído somem no reload
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/storage.js:456` · **Esforço:** 2 h · medido · ajustado pelo revisor
- **Evidência:** storage.js:456 sanitizeCampaignRun reconstrói `const worldState = { activeId, clearedDungeons, unlockedCampfires, openedChests, lastCampfire, playerPos, unlockedTorment, tormentLevel }`. Faltam dungeonStates e bossRushCleared, embora sceneManager.exportWorldState os exporte e restoreWorldState os leia. Medido (probe8, Node com shim de localStorage): depois de save e load, gateUnlocked=false, puzzleSolved=false e spikesDisabled=false.
- **Impacto:** Quem fecha o jogo no meio de uma dungeon volta com o portão fechado, o puzzle resetado e os espinhos ativos. O registro de boss rush concluído também se perde.
- **O que fazer:** Em sanitizeCampaignRun, incluir dungeonStates restrito aos ids de DUNGEON_DEFS e aos campos que exportWorldState realmente emite: gateUnlocked, puzzleSolved, spikesDisabled e exitActive como booleans, e pressedButtons como lista de strings limitada. Para persistir as vanguardas mortas, adicionar killedVanguardIds no exportWorldState e no applyPendingDungeonState também. bossRushCleared pode ficar de fora.
- **Revisor:** Real: o worldState em storage.js:456-465 descarta dungeonStates e bossRushCleared, que exportWorldState (sceneManager.js:1066-1100) produz. Correções: - bossRushCleared não tem nenhum consumidor fora do sceneManager (aparece só no getMinimapData, que o HUD não lê), então a perda dele não tem efeito visível. - exportWorldState não exporta bossDefeated nem _killedVanguardIds. Sanitizar esses campos não adianta nada. - Efeito extra que o analista não citou: com save dentro da sala do boss depois de abrir o portão, o reload deixa o jogador preso atrás do portão fechado com o boss passivo (monsters.js:2947), e ele precisa lutar ou morrer para sair. - As vanguardas mortas voltam após o reload, inclusive em dungeon já concluída. Não impede a progressão (dá para puxar a alavanca de novo), por isso medium.

#### WD06 · O XP disponível não alcança as faixas de nível das regiões e dungeons altas
- **Severidade:** médio · **Tipo:** balance · **Onde:** `src/world/dungeons.js:141` · **Esforço:** 4 h · medido · ajustado pelo revisor
- **Evidência:** Medido em Node, somando campSpawns, baús, defs de dungeon e QUEST_CHAIN: todo o conteúdo único dá ≈ 3966 XP, o que leva a ~Nv. 9–10. A conta é baús 1191 + dungeons 488/638/829 (boss fixo em 78) + quests 820. A curva 100+(l-1)*65+4*(l-1)^2 pede 10591 XP acumulados para o Nv. 15 (Storm Sanctum é 'Nv. 14–17', dungeons.js:141) e 16524 para o Nv. 18. Uma volta completa nos 28 monstros dá 722 XP, então faltam ~9 voltas.
- **Impacto:** A segunda metade do mapa (Storm, Dunes e Mire, Nv. 13–18) só é alcançável com um grind longo dos mesmos campos, ou com o exploit do R (WD01). O ritmo da campanha quebra depois da Frozen.
- **O que fazer:** Primeiro decidir se o rótulo ou a curva está errado. O mais barato é achatar a curva (coeficiente 4 → ~1.5) ou reetiquetar os levelRange para o nível alcançado de fato. Não aplicar levelScale² ao XP de mob sem considerar que o XP já multiplica por damageMult, que inclui o elite e o torment.
- **Revisor:** A conta confere. Curva em upgrades.js:703: soma até o Nv. 15 = 10591 e até o Nv. 18 = 16524. O boss dá 3×26 = 78 XP fixo (monsters.js:2257). As quests somam 820 XP (inventory.js:1171+). O XP de mob escala com damageMult (levelScale × 1.22 do elite × torment). Ressalvas: - O levelRange é só rótulo. Os monstros não têm nível, e a dificuldade real vem do levelScale contra o poder do herói, que também cresce com gear epic/legendary de boss e quest. - Que Storm 'só é alcançável com grind' é inferido, não medido. - Os eventos dinâmicos se repetem a cada ~36 s com um elite garantido, uma fonte de XP que não entra no 'conteúdo único'. Por isso medium.

#### WD07 · Geografia contra a progressão: a zona Nv. 13–16 fica no caminho natural do iniciante
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/world/overworld.js:75` · **Esforço:** 4 h · medido · ajustado pelo revisor
- **Evidência:** overworld.js:75–78: storm_citadel ('Nv. 13–16') fica entre Ashen (5–8) e Frostwatch (9–12). Medido (Dijkstra, 86 px/s): - cf_storm fica a 17 s do spawn. - Storm Sanctum ('Nv. 14–17') fica a 1590 px (18 s). - Frozen Catacombs ('Nv. 10–13') fica mais longe, a 2502 px (29 s). A estrada norte (`paintRect(17, 27, 18, 44, T_SAND)`, linha 331) passa a ~51 px do campo de arqueiros ao_1a/ao_1b (linha 1500). O zoneHint de inventory.js:1272, 'Storm Citadel · Nv. 12–15', não bate nem com a região (13–16) nem com a dungeon (14–17). Não existe gate de nível em nenhum ponto.
- **Impacto:** Um jogador Nv. 1–4 que segue a estrada chega à zona Nv. 13–16 sem aviso nem bloqueio. As quests apontam para leste e a estrada para norte, o que gera mortes injustas e a sensação de mapa sem ordem.
- **O que fazer:** Preferir bloquear a Bridge 2 (cols 47-48, rows 26-29) com uma porta-collider, como as portas de dungeon, aberta após crypt_courtyard em clearedDungeons ou Nv. ≥ 10, e corrigir o zoneHint. Trocar as faixas Storm/Frostwatch exige trocar também os bosses (lich/overlord e o drop legendary), a ordem da quest 'conqueror', os materiais e os levelScale de campos e dungeons: alto risco.
- **Revisor:** O núcleo procede: storm_citadel 'Nv. 13–16' fica entre Ashen e Frostwatch (overworld.js:75-88), não há gate de nível, e o zoneHint 'Storm Citadel · Nv. 12–15' (inventory.js:1272) bate com nada. A evidência de estrada está errada: - paintRect(17,27,18,44) (l.331) é a estrada Bastion→Ashen, e ao_1a/ao_1b são campos de Ashen (levelScale 1.25), irrelevantes para Storm. - O acesso real é a estrada norte de Emerald, paintRect(47,30,48,46) (l.350), mais a Bridge 2 (l.372). Ela sai logo depois da Bridge 1, no caminho da quest 1. Avisos: o badge mostra 'Nv. 13–16' com classe is-danger (hud.js:4396-4401), mas recommendedLevel nunca é comparado com o nível do jogador. A morte não tem custo e o fast travel tira o jogador de lá, então o efeito é frustração, não quebra. Por isso medium.

#### WD08 · Dungeons não podem ser rejogadas e o Torment não chega nelas
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/game/monsters.js:1380` · **Esforço:** 5 h · leitura de código · ajustado pelo revisor
- **Evidência:** monsters.js:1380 `if (!scene.bossDefeated && scene.bossSpawn)`: o boss nunca volta depois da vitória, e as vanguardas em _killedVanguardIds também não. applyTormentScaling (monsters.js:780, +45% HP e +30% dano por tier) só é aplicado aos campos do overworld e ao boss rush. Não existe nenhum caminho de reset de dungeon.
- **Impacto:** Cada dungeon é jogada uma única vez. O endgame com Torment fica restrito aos mesmos 28 monstros abertos e ao boss rush, então há pouca rejogabilidade.
- **O que fazer:** Na entrada de uma dungeon já concluída, oferecer '[E] Reabrir (Torment N)'. Isso recria a cena com createDungeonScene sem os baús já abertos e sem o secret U, aplica applyTormentScaling ao boss e às vanguardas e dá um baú de boss escalado pelo tier.
- **Revisor:** Procede que o boss nunca volta depois da vitória (monsters.js:1380, e activateExitPortal faz bossDefeated=true em dungeons.js:1314) e que não existe reset de dungeon. Erro factual: applyTormentScaling É aplicado ao boss da dungeon (monsters.js:1384) e às vanguardas, via spawnFromCampSpec (1194). Como records.unlockedTorment passa de uma run para outra (main.js:832-834 e 1307), numa NEW RUN pós-conclusão as dungeons já vêm escaladas por Torment. Detalhe extra: após reload, dungeons concluídas voltam com as vanguardas e sem o boss, porque _killedVanguardIds e vanguardCleared não são persistidos.

#### WD09 · Scorched Dunes e Toxic Mire não têm dungeon, quest nem boss
- **Severidade:** médio · **Tipo:** content · **Onde:** `src/game/inventory.js:1171` · **Esforço:** 8 h · medido · confirmado
- **Evidência:** Só existem 3 dungeonEntrances (crypt, frozen e storm). QUEST_CHAIN (inventory.js:1171) tem 4 quests, nenhuma em Dunes (Nv. 12–15) ou Mire (Nv. 15–18). Cada uma dessas regiões tem 4 campos, 1 fogueira (cf_desert / cf_bog) e baús. Medido: 2,1 e 2,0 telas andáveis, a 35–36 s de caminhada do spawn.
- **Impacto:** As duas regiões de nível mais alto não têm objetivo: o jogador chega, limpa 4 grupos e não tem por que voltar.
- **O que fazer:** Curto prazo: uma quest por região (matar o elite + abrir o baú da região) e um miniboss fixo reaproveitando makeBoss, com recompensa epic. Médio prazo: uma 4ª dungeon no template ASCII, com layout novo.
- **Revisor:** Conferido: só 3 dungeons em DUNGEON_DEFS fora o boss_rush. QUEST_CHAIN (inventory.js:1171) tem 4 quests: Emerald, Ashen, crypt e 'conqueror' (as 3 dungeons), nenhuma em Dunes ou Mire. Cada uma dessas regiões tem 2 grupos de campos e uma fogueira (cf_desert/cf_bog). A medição de distância é plausível.

#### WD10 · Dentro da dungeon o HUD mostra dados do overworld: dungeons fantasmas, guia errado e badge 'Nv. 1–4'
- **Severidade:** médio · **Tipo:** ux · **Onde:** `src/world/sceneManager.js:911` · **Esforço:** 1 h · medido · ajustado pelo revisor
- **Evidência:** Medido no browser, em crypt_courtyard (scratch dungeon.png e dungeon2.png): - O minimapa mostra losangos roxos de dungeons do overworld: um dentro da parede esquerda e outro preso na borda direita. - O minimapa mostra o guia 'Emerald Crossing · Nv…' com o alvo preso no canto e uma seta. - zone-level-badge = 'Nv. 1–4', mas a def diz 'Nv. 6–9'. Causas: - sceneManager.js:911 `const dungeonList = overworld.dungeonEntrances.map(...)` roda sempre, em qualquer cena. - hud.js:4271 `const qGuide = snapshot.questGuide ?? snapshot.minimapGuide ?? null` dá prioridade ao guia do overworld. - O badge só é atualizado no branch inOverworld (hud.js ~4392).
- **Impacto:** O minimapa aponta para lugares que não existem na dungeon e o badge informa o nível errado, o que confunde a navegação justamente onde ela mais importa.
- **O que fazer:** 1) Em getMinimapData: dungeons: activeId === 'overworld' ? dungeonList : []. 2) Em hud.js ~4285: quando snapshot.minimapGuide vier definido (inclusive null), usar ele para latestMinimapGuide em vez de rawQuest.guideWx. 3) O badge não precisa de mudança.
- **Revisor:** Minimapa confirmado: getMinimapData manda sempre overworld.dungeonEntrances (sceneManager.js:911), e drawMinimap faz clamp das coordenadas para as bordas da dungeon. Badge refutado: #zone-level-badge fica dentro de #zone-banner-pill (index.html:105-109), que recebe is-hidden fora do overworld (hud.js:4381-4382). O texto 'Nv. 1–4' é resíduo no DOM e o jogador não o vê. A correção 2 do analista não basta: main.js:1513-1522 já calcula minimapGuide certo (null ou portal de saída), mas hud.js:4285 usa rawQuest.guideWx (a def da quest ativa) antes de qualquer outra coisa.

#### WD12 · As três dungeons são ~90% o mesmo mapa e os espinhos do crypt podem ser contornados
- **Severidade:** médio · **Tipo:** content · **Onde:** `src/world/dungeons.js:75` · **Esforço:** 6 h · medido · confirmado
- **Evidência:** Medido em Node, comparando as máscaras de parede 45×28: crypt × frozen 91,7% idênticas, as outras comparações 91,0% e 88,7%. Todas têm 4–5 vanguardas, 4 baús, 5–7 espinhos (12×levelScale = 12/16/21 de dano) e 2 placas. No crypt, a linha 25 é um corredor aberto (dungeons.js:75 `'###.......................................###'`) que desvia das portas com espinhos.
- **Impacto:** As dungeons parecem a mesma sala com outra paleta, e a armadilha principal do crypt pode ser ignorada.
- **O que fazer:** Redesenhar os grids de frozen (anel com salas laterais) e de storm (corredores verticais e ponte) e fechar com '#' as colunas da linha 25 do crypt que ficam alinhadas com os espinhos. Dar a cada dungeon uma mecânica própria reaproveitando os props existentes (ice-crystal: piso escorregadio; tesla-coil: pulso elétrico periódico).
- **Revisor:** Conferido: os layouts de crypt e frozen (dungeons.js:49-76 e 105-132) têm a mesma partição: 3 salas inferiores com paredes nas colunas 16-18 e 26-28, porta DDD nas colunas 21-23 e salão do boss em cima. No crypt, os espinhos ficam nas passagens entre salas (colunas 16 e 28, linhas 18-19), e a linha 25 (dungeons.js:75) é um corredor aberto que liga as três salas e desvia deles. Espinho = 12×levelScale (l.610), o que dá 12/16/21.

#### WD13 · O santuário do boss rush no mundo não tem gate (o botão do título tem)
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/world/sceneManager.js:643` · **Esforço:** 1 h · leitura de código · confirmado
- **Evidência:** sceneManager.js:643 `if (hit.kind === 'boss_shrine')` chama ctx.requestEnterBossRush(hit.ref) sem checar desbloqueio, e main.js:378 requestEnterBossRush também não checa. O santuário fica em (1592, 448), a 19 s de caminhada do spawn (medido por Dijkstra).
- **Impacto:** Um herói Nv. 1 entra no boss rush e morre logo, ou um jogador forte pula a campanha inteira. O bloqueio do título fica inconsistente.
- **O que fazer:** Reusar exatamente a regra do título (sceneManager.unlockedTorment >= 3 || clearedDungeons.size >= 3 || records.unlockedTorment >= 3), não só clearedDungeons.length >= 3. Assim, quem está em NG+ com Torment desbloqueado continua usando o santuário. Fora disso, trocar o prompt por uma mensagem de bloqueio.
- **Revisor:** Conferido: o boss_shrine (overworld.js:1094, em 1592,448 dentro de Storm) entra no getNearbyInteractable sem condição (sceneManager.js:330-345). interact (643) e requestEnterBossRush (main.js:378) não checam desbloqueio. O título bloqueia com a regra de main.js:1621-1624.

#### WDM1 · Tecla R dentro da dungeon recria o boss com HP cheio no meio da luta e apaga os drops do chão
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/main.js:459` · **Esforço:** 0.5 h · leitura de código · achado pelo revisor
- **Evidência:** main.js:459 `} else if (!scene.bossDefeated) { monsterManager.syncWithScene(scene, combatCtx, player); ... 'DUNGEON ENEMIES RESET'`. Em monsters.js, syncWithScene faz `manager.monsters.length = 0; manager.pickups.length = 0; manager.timedEvents.length = 0` (1283-1290) e depois recria o boss com makeBoss, HP cheio e `boss.aggroed = Boolean(scene.gateUnlocked)` (1380-1390). O R (input.js:266) fica ao lado do E (interagir) e do Q (poção).
- **Impacto:** Um R por engano no meio da luta contra o boss volta o boss a 100% e à posição inicial, e some com hearts, mana e drops das vanguardas que estavam no chão. Também serve para fugir de uma luta perdida, porque reposiciona todos os inimigos.
- **O que fazer:** Na mesma correção do WD01, deixar respawnCurrentZone só em modo debug. Se ficar acessível, retornar cedo no branch de dungeon quando houver boss com aggro ou hp < maxHp.

#### WDM2 · Morrer não custa nada: revive com HP e recurso cheios e progresso intacto
- **Severidade:** médio · **Tipo:** gameplay · **Onde:** `src/main.js:1798` · **Esforço:** 2 h · leitura de código · achado pelo revisor
- **Evidência:** main.js:1798-1830: depois de 1,8 s chama player.revive() e teleporta para lastCampfire. revive() (heroes.js:1533-1552) define hp = maxHp e resource = maxResource e dá invulnTimer de 1,6 s. Um grep por deathPenalty, perda de gold ou onPlayerDeath em heroes.js, main.js e monsters.js não acha nada. Na dungeon, exitDungeon mantém o portão, as vanguardas mortas e os baús no Map `dungeons` da sessão.
- **Impacto:** Somado à cura grátis da fogueira (WD02), o mundo não tem risco. Zonas e elites acima do nível podem ser vencidos por atrito, morrendo e voltando, e isso esvazia a faixa de nível e as poções.
- **O que fazer:** Adicionar uma penalidade leve em main.js no branch de morte. Por exemplo, deixar 10-15% do gold carregado num pickup 'túmulo' no local da morte, recuperável uma vez e perdido se morrer de novo, ou aplicar um debuff 'Enfraquecido' (-15% de dano por 60 s).

#### WD11 · Sem orientação de objetivo dentro da dungeon (alavancas, placas, chave e baús fora do minimapa)
- **Severidade:** baixo · **Tipo:** ux · **Onde:** `src/main.js:1496` · **Esforço:** 3 h · medido · ajustado pelo revisor
- **Evidência:** main.js ~1496 buildQuestGuideState só gera guia no overworld ou quando o portal de saída está ativo. drawMinimap (renderer.js:4150) desenha dungeons, portal, NPCs, bosses, player e guia, mas não desenha levers, buttons (placas), chests nem a chave K. Screenshot do crypt: nenhum marcador de puzzle.
- **Impacto:** O ciclo da dungeon (achar a alavanca ou as placas, abrir o portão, chegar ao boss) não tem nenhuma pista, e o jogador vaga até tropeçar na peça certa.
- **O que fazer:** Em getMinimapData da dungeon, mandar levers, buttons, chests e doors e desenhá-los em drawMinimap com 3 cores. Em buildQuestGuideState, na dungeon, apontar para a próxima alavanca ou placa não ativada, depois para a porta e por fim para o boss.
- **Revisor:** Os fatos procedem. buildQuestGuideState (main.js:1496-1525) só guia no overworld ou para o portal de saída, e drawMinimap (renderer.js:4150-4340) não desenha alavancas, placas, baús nem chave. Mas a dungeon tem 45×28 tiles de 32 px (1440×896, ~2×2 telas de 800×450), a alavanca tem prompt '[E] Pull Gate Lever' a 54 px e é um sprite visível. 'Vagar até tropeçar' é exagero para um mapa desse tamanho, por isso low.

#### WD14 · Fast travel com o herói morto revive com HP cheio e pula o fluxo de morte
- **Severidade:** baixo · **Tipo:** bug · **Onde:** `src/world/sceneManager.js:604` · **Esforço:** 0.5 h · leitura de código · ajustado pelo revisor
- **Evidência:** main.js:1721 processSystemAndQueueActions roda antes do branch de morte (main.js:1798) e trata 'toggleMap' sem olhar player.hp. toggleWorldMap (main.js:538) não bloqueia morte, onFastTravel (main.js:1009) inicia a viagem e sceneManager.js:604 faz `player.hp = player.maxHp`. O reviveTimer (1,8 s) continua > 0 depois da viagem.
- **Impacto:** Morto no overworld, o jogador abre o mapa e viaja, e revive cheio sem penalidade. O reviveTimer residual pode encurtar o fluxo da próxima morte.
- **O que fazer:** Adicionar `if (player.hp <= 0) return;` no início de toggleWorldMap e onFastTravel, e zerar o reviveTimer ao concluir a transição fastTravel.
- **Revisor:** O caminho existe: 'toggleMap' é tratado antes de olhar o modo e o hp (main.js:1426), toggleWorldMap não checa morte, e fastTravel faz hp = maxHp (sceneManager.js:604). O reviveTimer residual encurta a próxima morte, que pula o banner, o som e o persist. Mas 'revive cheio sem penalidade' também vale para a morte normal: player.revive() (heroes.js:1533) devolve HP e recurso cheios, sem nenhuma perda. O único ganho real é escolher em qual fogueira renascer. Por isso low.

#### WD15 · Eventos dinâmicos sem recompensa, com nível fixo, longe do jogador e que podem se completar sozinhos
- **Severidade:** baixo · **Tipo:** gameplay · **Onde:** `src/world/sceneManager.js:864` · **Esforço:** 3 h · leitura de código · ajustado pelo revisor
- **Evidência:** DYNAMIC_EVENT_INTERVAL=36 e DURATION=75, com 6 pontos fixos em round-robin que ignoram a região do jogador. O spawn é feito em sceneManager.js:864–865, e monsters.js:1247 usa `levelScale: 1.3` fixo. onDynamicEventCompleted só persiste, sem dar recompensa. A conclusão usa `_sawMonsters && alive === 0`, então um syncWithScene (R ou troca de cena) que limpa os monstros pode concluir o evento sem luta (inferido do código, não reproduzido). Medido: evt_ashen_rift fica a 101 px de cf_ashen e evt_dunes_caravan a 128 px de cf_desert.
- **Impacto:** Os eventos aparecem longe de onde o jogador está, são duros no Nv. 1 e triviais no fim, e não pagam nada, então ninguém tem motivo para ir até eles.
- **O que fazer:** Sortear o ponto entre os da região atual do jogador e usar como levelScale o da região. Ao concluir, spawnar um baú temporário (coins e XP ×2, 25% de chance de rare). Quando os monstros somem por sync, marcar o evento como falha, não como sucesso.
- **Revisor:** Procede: são 6 spots em round-robin (sceneManager.js:13-60, 740), o levelScale é fixo em 1.3 (monsters.js:1247), onDynamicEventCompleted só persiste (main.js:430), e um sync que remove os monstros conclui o evento. Erro: 'não pagam nada' é falso. Todo evento tem um elite (Rift Weaver ou Raider Captain, monsters.js:1216/1221), e todo elite dropa gear rare+, core e material (2350-2358). A quest crystal_cores manda justamente buscar cores de 'Elites/Rifts'. Concluir o evento não dá bônus próprio, mas o evento tem recompensa. A 'conclusão sem luta' por sync não rende nada, porque a conclusão não paga.

#### WD16 · O ponto de respawn muda sem aviso ao passar perto de qualquer fogueira
- **Severidade:** baixo · **Tipo:** ux · **Onde:** `src/world/sceneManager.js:838` · **Esforço:** 0.5 h · leitura de código · ajustado pelo revisor
- **Evidência:** sceneManager.js:838–841, rodando todo frame: `if (dist2D(player.wx, player.wz, cf.wx, cf.wz) <= 98) { const res = unlockCampfire(cf.id); ... lastCampfire = { id: cf.id, ... }`. A revive (main.js ~1798–1830) teleporta para lastCampfire.
- **Impacto:** Um herói Nv. 3 que passa a 98 px de cf_storm (com elites a 168–280 px) passa a renascer ali sem saber, o que pode gerar um loop de morte.
- **O que fazer:** Basta mostrar 'Respawn: <nome>' quando lastCampfire mudar de id. Não é preciso mover a troca para o [E].
- **Revisor:** Procede: sceneManager.js:836-846 troca lastCampfire a cada frame quando o jogador está a ≤98 px de qualquer fogueira, e o banner só aparece no primeiro unlock. O loop de morte não se sustenta: o revive cai em (1440,792), e sc_1a, sc_1b, sc_2b e sc_2a ficam a 206/217/274/320 px, todos fora do aggroRadius 150. Além disso, ao morrer os monstros voltam para casa e o revive dá 1,6 s de invulnerabilidade. Renascer na última fogueira visitada é a convenção do gênero. Sobra o problema de UX (falta aviso).

#### WD17 · As 'ondas' de vanguarda são cronometradas desde a entrada, não disparadas pelas salas
- **Severidade:** baixo · **Tipo:** gameplay · **Onde:** `src/world/dungeons.js:764` · **Esforço:** 3 h · medido · ajustado pelo revisor
- **Evidência:** dungeons.js:764 `spawnDelaySec: (waveIndex - 1) * waveInterval` conta a partir da entrada na cena. Medido no browser: uma Crypt Skull nasce a ~192 px do ponto S logo na entrada (scratch dungeon2.png), com encounterMaxActive 2–3.
- **Impacto:** As ondas chegam por relógio, não por exploração: quem anda devagar é alcançado no corredor e quem corre acha salas vazias. As salas não têm ritmo.
- **O que fazer:** Dar a cada vanguarda um triggerRadius (~220 px) a partir do seu ponto, ou um id de sala, e só fazer o spawn quando o player entrar nele. Manter spawnDelaySec apenas como fallback.
- **Revisor:** Procede: spawnDelaySec = (waveIndex-1)×interval conta desde o syncWithScene (dungeons.js:764, monsters.js:1355-1370). Mas cada vanguarda nasce parada no próprio ponto do mapa, sem aggro (aggroRadius 175-185) e sem leash. No crypt, as 4 vanguardas estão todas postas em 4,5 s, e o jogador leva ~10 s para chegar à sala direita. Então 'quem corre acha salas vazias' não acontece, e 'é alcançado no corredor' também não, porque elas não caçam ninguém. O problema real é outro: encounterMaxActive sugere um limite de inimigos ativos, mas o código só escalona pelo índice, sem limite nenhum.

#### WD18 · Minimapa sem fogueiras e eventos, com proporção distorcida, e mapa mundial sem faixas de nível
- **Severidade:** baixo · **Tipo:** ux · **Onde:** `src/engine/renderer.js:4150` · **Esforço:** 2 h · medido · ajustado pelo revisor
- **Evidência:** drawMinimap (renderer.js:4150) não desenha fogueiras, eventos, baús nem stash. O mapa grande (hud.js renderMapCanvas, 3224 baús, 3359 monstros) desenha tudo. O mundo 3840×2560 (3:2) é desenhado em 160×120 (4:3), com escala X 0,0417 contra Z 0,0469, ou +12,5% de esticamento vertical. Screenshot map.png: os rótulos de região mostram só o nome, sem levelRange.
- **Impacto:** O minimapa não ajuda a achar cura e respawn nem eventos ativos, distorce distâncias, e o mapa mundial não diz quais regiões são perigosas.
- **O que fazer:** Em drawMinimap, usar uma escala única min(w/W, h/H) com letterbox e desenhar fogueiras (laranja) e o activeEvent (pulsando). No mapa mundial, acrescentar ' · Nv. X–Y' ao rótulo de cada região.
- **Revisor:** Fatos confirmados: - drawMinimap (renderer.js:4150-4340) não desenha fogueiras, evento, baús nem stash, embora getMinimapData mande campfires. - O mundo de 3840×2560 é desenhado em canvas 160×120 (index.html:214), com escalas 0,0417 contra 0,0469 (+12,5% na vertical). - A lista de regiões do mapa mundial (hud.js:1289-1299) mostra nome e subtitle, sem levelRange. Baixei para low: o mapa grande [M] já mostra tudo, inclusive a lista de fast travel.

#### WD19 · O overworld é recriado e re-baked até 3 vezes no boot (37,5 MB cada)
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/world/sceneManager.js:117` · **Esforço:** 3 h · medido · ajustado pelo revisor
- **Evidência:** Medido no browser headless com os assets carregados: createOverworld 4,2 ms + bake 35,9 ms, com buffer de 37,5 MB. createOverworld é chamado em sceneManager.js:117 (criação), 1106 (reset) e 1220 (restoreWorldState). main.js:1316 faz reset no boot, main.js:832 no primeiro enter, e continueSavedRun chama restoreWorldState.
- **Impacto:** São ~40 ms bloqueando a main thread a cada recriação (até ~120 ms no total) e ~112 MB alocados, dos quais 2 buffers viram lixo, o que causa engasgo e pico de GC na entrada da run.
- **O que fazer:** Cachear em nível de módulo só o bgBuffer assado (ele é determinístico a partir de tileGrid/terrain), junto com o flag bgBakedWithAssets, e reaproveitá-lo nas instâncias novas. Continuar recriando o resto com createOverworld().
- **Revisor:** Procede: createOverworld é chamado em sceneManager.js:117 (assado em main.js:67), no reset do boot (main.js:1316), no reset da NEW RUN (main.js:832) e no restoreWorldState. O bake é preguiçoso (ensureBgBuffer, overworld.js:1934) e o buffer tem 3840×2560×4 = 37,5 MiB, então os ~3 bakes por sessão batem. Mas acontecem só no boot e na entrada da run (atrás de tela de título ou transição), nunca no meio do gameplay. Por isso low. A recomendação de reaproveitar o objeto overworld é arriscada: createOverworld monta props, destructibles, baús, ovelhas, fx e NPCs mutáveis, e é fácil vazar estado de uma run para outra.

#### WD20 · O modo arena/ondas é código morto, mas a identidade 'GENESIS ARENA / BEST WAVE' continua
- **Severidade:** baixo · **Tipo:** code-quality · **Onde:** `src/engine/arena.js:677` · **Esforço:** 3 h · leitura de código · confirmado
- **Evidência:** arena.js:677 `export function createArena` não é importado em lugar nenhum: só BIOMES e WORLD_BOUNDS são usados. monsters.js:1572 spawnWave e resetArena (~1717) somam 162 linhas inalcançáveis. Resquícios na interface: - index.html:373 'GENESIS ARENA'. - index.html:407 'BEST WAVE'. - main.js:224 `Math.max(records.bestWave || 0, clearedList.length + 1)`. - main.js:278 'BLESSING OF THE ARENA'.
- **Impacto:** O título vende uma arena de ondas para um RPG de mundo aberto, e o recorde 'BEST WAVE' não mede nada real. Os devs carregam ~900 linhas mortas.
- **O que fazer:** Mover BIOMES e WORLD_BOUNDS para um módulo pequeno e apagar createArena e os branches `mode === 'arena'` de monsters.js. Trocar os recordes do título por métricas da campanha (dungeons limpas, Torment máximo, nível).
- **Revisor:** Conferido: createArena (arena.js:677) não é importado. skills.js importa só WORLD_BOUNDS (usado como fallback em getWorldBounds, l.496) e monsters.js só BIOMES. O modo 'arena' só existe no valor inicial (monsters.js:1111) e em spawnWave (1573), que nunca é chamado fora de branches de arena. Os textos 'GENESIS ARENA' (index.html:373), 'BEST WAVE' (407), main.js:224 e main.js:278 estão como citados. Ajuste menor: o código morto soma ~700 linhas (arena.js 199-746 mais ~160 em monsters.js), não ~900. Ao remover, trocar o mode inicial para 'overworld' e manter WORLD_BOUNDS.

#### WD21 · clampPos não tira de dentro da parede em deslocamentos grandes, e baús e NPCs não têm colisão
- **Severidade:** baixo · **Tipo:** bug · **Onde:** `src/world/overworld.js:1935` · **Esforço:** 2 h · medido · confirmado
- **Evidência:** Fuzz em Node: - probe14, a partir de pontos andáveis: passos ≤4 px terminam em sólido 0 de 100.000 vezes. Saltos de até 40 px terminam em sólido 0,49% das vezes (overworld) a 0,95% (storm_sanctum). - probe13, pontos aleatórios: depois de clampPos, 24–36% continuam dentro de sólido. - Colliders: 0 de 12 baús e 0 de 3 NPCs do overworld têm collider.
- **Impacto:** Andar é seguro, mas um knockback ou teleporte sem subpassos pode prender o jogador ou um monstro na parede. O jogador atravessa baús e NPCs.
- **O que fazer:** Em clampPos, se ainda estiver bloqueado depois das 3 passadas, procurar em espiral (até 3 tiles) o centro de tile andável mais próximo. Todo knockback maior que 16 px deve usar subpassos, como o dash em skills.js:1895. Adicionar um collider circular de r=12 aos baús e NPCs.
- **Revisor:** Conferido: clampPos (overworld.js:1945-2005) faz 3 passadas de push contra tiles e colliders, sem busca de fallback. Os colliders do overworld são de árvore, campfire, stash, boss_shrine e retângulos, e baús e NPCs não têm collider. O knockback de monstro integra vx×dt e passa por clamp a cada frame (monsters.js:2435-2457), então o risco prático é baixo, como o próprio analista diz. O fuzz é plausível.

#### WD22 · Regiões altas com poucos props e sem identidade de bioma
- **Severidade:** baixo · **Tipo:** content · **Onde:** `src/world/overworld.js:216` · **Esforço:** 4 h · medido · confirmado
- **Evidência:** Medido em Node (props por região): 188 props no total. A densidade vai de 7,7 props por tela 800×450 (Dunes) e 8,3 (Ashen) a 16,3 (Emerald), com 9 a 18 visuais distintos por região. O pinheiro é a única árvore em todas as regiões, e o deserto não tem nenhum prop próprio.
- **Impacto:** As regiões de nível alto parecem vazias e repetidas, e o deserto parece grama tingida.
- **O que fazer:** Adicionar 3–4 props por bioma (deserto: cacto, ossada, rocha de arenito; pântano: tronco podre, cogumelo) e subir Dunes e Ashen para ~12 props por tela, fora das estradas.
- **Revisor:** Medição de props não refeita. A plausibilidade bate: só emeraldFoliage (l.870) e mireFoliage (l.957) têm listas próprias de vegetação, e não existe nenhum prop de deserto (grep 'cactus' sem resultado).

#### WD23 · As ovelhas da vila teletransportam em vez de andar
- **Severidade:** baixo · **Tipo:** visual · **Onde:** `src/world/overworld.js:2110` · **Esforço:** 0.5 h · leitura de código · ajustado pelo revisor
- **Evidência:** overworld.js:2110–2120: a cada 2,2–4,6 s o código faz `p.wx = nextX; p.wz = nextZ;`, um salto instantâneo de até 24 px.
- **Impacto:** A vila inicial, primeira impressão do jogo, mostra ovelhas piscando de posição.
- **O que fazer:** Guardar o alvo (tx, tz) e interpolar a ~20 px/s no update(), trocando frame e flip só durante o movimento.
- **Revisor:** Procede: overworld.js:2110-2120 faz p.wx = nextX em salto instantâneo a cada 2,2-4,6 s. Correção da evidência: o alvo é um ponto numa elipse 24×14 em volta da casa, e entre dois pontos dessa elipse o salto chega a ~48 px na horizontal, não 24.

#### WD24 · Constantes e comentários do mundo desatualizados
- **Severidade:** baixo · **Tipo:** code-quality · **Onde:** `src/engine/camera.js:7` · **Esforço:** 0.5 h · leitura de código · confirmado
- **Evidência:** camera.js:7 tem `export const OPEN_WORLD_WIDTH = 3072;`, mas o mundo real é 120×32 = 3840 por 80×32 = 2560. O comentário em overworld.js:1921 diz 'Create the persistent 3072x2304 Open World scene with 5 named regions', mas são 7 regiões.
- **Impacto:** Quem usar essas constantes calcula limites de câmera ou mapa errados, e o comentário engana na leitura.
- **O que fazer:** Derivar as constantes de OVERWORLD_COLS*TILE_SIZE e OVERWORLD_ROWS*TILE_SIZE, ou apagá-las se não forem usadas (verificar com grep), e corrigir o comentário.
- **Revisor:** Conferido: camera.js:7-8 usa 3072×2304, só como default. main.js:69 cria a câmera com initialScene.worldWidth/Height, e setWorldSize corrige a cada troca de cena, então não há efeito em runtime. O comentário de overworld.js:1921 ('3072x2304 … 5 named regions') está desatualizado: são 3840×2560 e 7 regiões.

---

<a id="architecture"></a>
## Arquitetura e qualidade de código

A arquitetura tem uma base melhor do que o tamanho dos arquivos sugere. O grafo de 150 módulos ESM não tem ciclos, a lógica (game/world) não importa renderer nem HUD, os 19 módulos de src importam no Node sem DOM, e 30 combinações herói×cena rodaram 81 mil frames headless sem nenhuma exceção. O maior risco não está no jogador, está no projeto: não há git nem testes, e durante a auditoria o main.js passou de 1741 para 1888 linhas e o dist/ foi reconstruído por outra pessoa, sem ponto de retorno. Do lado do jogador, há três caminhos que levam a perda de progresso ou travamento: o tick do rAF não tem try/catch, NEW RUN (Enter no título) apaga a campanha sem confirmação e o formato de save tem whitelists duplicadas que descartam em silêncio campos novos (medido). A coesão é o custo crônico. updatePlayerAction tem 2.486 linhas numa única cadeia de if, createHUD tem 3.491, o combatCtx tem 33 membros com aliases e 7 callbacks que os módulos chamam mas ninguém fornece, e o hud.js carrega cópias dos dados do jogo com 83 de 148 campos já divergentes. Há cerca de 1.000 linhas mortas do antigo modo arena. A maior oportunidade é barata. Git com tag de base mais uma suíte node --test (protótipo com 7 testes, verde em 0,17 s) mais um link-check do grafo ESM criam a rede de segurança. A partir dela, a ordem de refatoração de menor risco é: apagar o código morto, centralizar regras e constantes, trocar os fallbacks do hud por imports estáticos e quebrar o skills.js com uma tabela de despacho por herói.

**Pontos fortes (não quebrar):**
- Grafo de módulos acíclico e em camadas. game/ e world/ nunca importam renderer.js nem hud.js, o hud.js não tem nenhum import estático e conversa só por callbacks, e os 19 módulos de src importam no Node sem DOM (medido). Isso permite testes headless baratos sem mock de navegador.
- Boa higiene de listeners e timers. input.js registra 15 listeners com um único AbortController, hud.js passa tudo por listen() com cleanups e destroy(), main.js remove tudo no beforeunload, o setInterval do preview de seleção se auto-cancela e os caches (DESTR_CACHE, GRID_POOL, PREVIEW_BG_CACHE) são limitados por chave. Não encontrei vazamento.
- Leitura de save defensiva. Todo load tem try/catch e passa por um sanitizer. 5 entradas corrompidas ('{', 'null', '[]', herói inválido, tipos errados) não lançam (medido), e o round-trip exportRunData, saveCampaignRun, loadCampaignRun e restoreRunData não perde nada para os 6 heróis com mochila cheia (~10 KB por save).
- A lógica de jogo é robusta. A simulação headless com o código real (6 heróis × 5 cenas × 45 s, ações aleatórias, level 13-14 com upgrades e maestrias) não gerou nenhuma exceção. A lógica custa em média 0,1 a 0,7 ms por frame no Node e os arrays de FX ficam limitados (worldFx no máximo 22).
- Os arrays de entidades do monsterManager (monsters, projectiles, pickups, worldFx...) nunca são reatribuídos, só zerados com length = 0. Por isso as referências capturadas no combatCtx e passadas ao renderer continuam válidas, e esse invariante precisa ser preservado.
- O build.mjs já valida o manifest de assets (todos os arquivos existem), a sintaxe de todo JS com node --check e a existência dos imports relativos. É uma boa base para acrescentar o link-check e os testes.

<details><summary>Números medidos/calculados</summary>

### Tamanho e coesão (medido com um script que casa chaves, em /private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/architecture/fnsize.mjs)
| Função | Arquivo:linha | Linhas |
|---|---|---|
| createHUD | src/ui/hud.js:2053 | 3.491 |
| updatePlayerAction (43 ramos if, ~45 action ids) | src/game/skills.js:3360 | 2.486 |
| boot (closure com todo o estado) | src/main.js:54 | ~1.830 |
| createMonsterManager | src/game/monsters.js:1100 | 1.575 |
| createSceneManager | src/world/sceneManager.js:116 | 1.240 |
| createPlayer | src/game/heroes.js:640 | 1.056 |
| manager.update | src/game/monsters.js:1735 | 936 |
| updateMonsterAI | src/game/monsters.js:2918 | 778 |
| renderer.render | src/engine/renderer.js:4461 | 745 |
| hud.updateState | src/ui/hud.js:4142 | 667 |
São 30 funções com mais de 150 linhas e 15 com mais de 300. O src tem ~38.000 linhas no total.

### Acoplamento
| Métrica | Valor |
|---|---|
| Membros do combatCtx | 33, com 4 pares de alias e 1 callback morto |
| Callbacks chamados via ctx?.x?.() e nunca fornecidos | 7 |
| Operadores `?.` em src | 1.622 (sceneManager.js: 13,3 a cada 100 linhas) |
| Escritas em `player.*` fora de heroes.js | 304 em 8 arquivos (skills 180, sceneManager 44, upgrades 26, inventory 23, monsters 13, main 11) |
| Escritas diretas em `player.hp` fora de heroes.js | 26; o idioma de cura `Math.min(player.maxHp, player.hp + X)` aparece 21 vezes |
| Comparações `id === '<herói>'` | ~160 (skills 62, heroes 55, hud 29) |
| Literais numéricos (exceto 0/1/2/0,5) | skills.js 1.736, renderer.js 2.073, monsters.js 965 |

### Duplicação e drift (medido)
- Janelas exatas de 8 linhas duplicadas: 1.372 de 38.032 linhas (3,6%).
- Fallbacks do hud.js comparados com os módulos do jogo: **83 de 148 campos diferem** (custos e cooldowns de skills, maxRank da forja 5 vs 10, poção 35g vs 40g, '45% Max HP' vs +65 fixo, salvage 12/28/55/110 vs 18/38/78/155).
- Regra de stance repetida em 6 lugares, regra de desbloqueio do Torment (≥3 dungeons) em 7, matriz BAYER em 4.

### Código morto
- Modo "arena" legado: ~230 linhas em monsters.js mais o arena.js inteiro (746 linhas, só alcançado por caminhos mortos ou de fallback).
- 6 exports nunca referenciados: createArena, scaleBufferNearest, getManifest, upgradeBlacksmithRank, DUNGEON_WIDTH, DUNGEON_HEIGHT.

### Build, dist e vendor
| Item | Valor |
|---|---|
| Grafo ESM a partir de main.js | 150 módulos, 4 níveis de waterfall, 2,57 MB de JS sem minificar, link OK |
| pixelfx | 128 de 287 módulos usados (1,13 de 2,32 MB); o dist/ envia os 159 restantes |
| Tokenizer do build | 4 de 8 casos de teste perdidos (import() dinâmico, regex após `)`, `/` após comentário de linha, regex após `of`) |
| Named export inexistente | passa no build; o link via vm.SourceTextModule pega |
| dist/ às 08:57 | 10 de 19 módulos e o index.html diferentes do src (hud.js: 502 linhas de diff); reconstruído às 09:03 por terceiros |
| serve.mjs | cai com `GET /%E0%A4%A` |

### Saves (Node, storage em memória)
| Item | Valor |
|---|---|
| Tamanho do save | 10,2 a 10,5 KB, 37 chaves de topo com duplicatas (playerPos, clearedDungeons e torment repetidos dentro de worldState) |
| saveCampaignRun | 0,12 a 0,54 ms por chamada |
| `version: 99` | carregado como version 1, sem checagem |
| Rank novo 'vigor' e material novo 'void_dust' | descartados no save |
| 1 PNG de 55 falhando | loadAllAssets rejeita tudo: 0 de 104 sprites e 0 de 9 tilesets |

### Robustez (simulação headless da lógica real)
- 30 execuções (6 heróis × 5 cenas × 45 s, 81.000 frames): 0 exceções.
- Lógica média de 0,09 a 0,70 ms por frame. Picos de até 20 ms ocorreram com o JIT ainda frio; não usar como número de performance.

### Protótipo da rede de segurança
- `node --test` com 7 testes (curva de XP, overflow de level, rollLootItem 4.800 itens, round-trip dos 6 heróis, saves corrompidos, constantes, link do grafo): 7 de 7 verdes em 0,17 s.
- Arquivos em /private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/architecture/proto-tests/

</details>

| ID | Sev. | Título | Onde | Esforço |
|---|---|---|---|---|
| AR1 | alto | Sem rede de segurança: nenhum repositório git e nenhum teste, com o código mudando durante a auditoria | `package.json:6` | 3 h |
| AR2 | alto | Uma exceção no tick congela o jogo para sempre e uma falha no boot deixa o título com botões mortos | `src/main.js:1855` | 1.5 h |
| AR3 | alto | NEW RUN apaga a campanha salva sem confirmação, e Enter no título dispara NEW RUN | `src/main.js:831` | 1 h |
| ARM1 | alto | O build não verifica a sintaxe do jogo: `node --check` em lote só checa o primeiro arquivo de cada lote de 64 | `scripts/build.mjs:383` | 0.5 h |
| AR4 | médio | Save sem versionamento real e com whitelists duplicadas que descartam em silêncio campos novos | `src/game/storage.js:468` | 3 h |
| AR6 | médio | Regras e constantes copiadas em vários módulos (stance ×6, desbloqueio do Torment ×7, colisão ×2) | `src/main.js:774` | 3 h |
| AR7 | médio | Contrato implícito do combatCtx: 33 membros, aliases, callbacks fantasmas e cadeias de fallback | `src/main.js:312` | 3 h |
| AR8 | médio | O objeto player é mutado a partir de 8 arquivos, sem helpers de cura ou ouro | `src/game/skills.js:1563` | 2.5 h |
| AR9 | médio | Funções gigantes em vez de arquivos coesos: updatePlayerAction tem 2.486 linhas numa só cadeia de if | `src/game/skills.js:3360` | 16 h |
| AR11 | médio | O build verifica imports só pela existência do arquivo, com um tokenizer caseiro que deixa casos passar | `scripts/build.mjs:398` | 1.5 h |
| AR13 | médio | Máquina de modos e modais copiada: 7 variáveis modeBefore*, 6 ternários de restauração e listas de guarda | `src/main.js:497` | 2 h |
| AR5 | baixo | O hud.js carrega cópias dos dados do jogo, já divergentes em 83 de 148 campos | `src/ui/hud.js:234` | 3 h |
| AR10 | baixo | Cerca de 1.000 linhas mortas do modo arena legado, que é também o modo inicial do monsterManager | `src/game/monsters.js:1572` | 2 h |
| AR12 | baixo | Carregamento de assets tudo-ou-nada: um PNG ausente derruba os 55 em silêncio | `src/engine/assets.js:364` | 0.75 h |
| AR14 | baixo | O dist/ é uma cópia manual que diverge do src e embarca mockups e 159 módulos de vendor não usados | `scripts/build.mjs:273` | 1 h |
| AR15 | baixo | serve.mjs cai com uma URL malformada e faz cache de JS sem cache-busting | `scripts/serve.mjs:38` | 0.25 h |
| AR16 | baixo | Erros engolidos em silêncio, incluindo falha ao gravar o save | `src/game/storage.js:556` | 1 h |
| AR17 | baixo | Persistência acoplada ao frame: duas escritas síncronas por kill ou pickup e gravação dupla a cada 3 s | `src/main.js:1842` | 1 h |
| AR18 | baixo | Números de gameplay espalhados em ternários por herói em vez de tabelas de dados | `src/game/heroes.js:1227` | 3 h |
| AR19 | baixo | Trabalho repetido a cada frame entre render e HUD | `src/main.js:1661` | 0.5 h |
| ARM2 | baixo | O total de ouro da conta deixa de contar o ouro ganho depois de qualquer gasto | `src/main.js:207` | 0.5 h |

#### AR1 · Sem rede de segurança: nenhum repositório git e nenhum teste, com o código mudando durante a auditoria
- **Severidade:** alto · **Tipo:** code-quality · **Onde:** `package.json:6` · **Esforço:** 3 h · medido · confirmado
- **Evidência:** O diretório não é um repositório git. O package.json só tem os scripts "build" e "start", sem "test". Durante a auditoria o src/main.js passou de 1741 para 1888 linhas (mtime 09:02-09:03) e o dist/ foi reconstruído às 09:03 por outra pessoa. Um protótipo de node --test com 7 testes (XP, loot, round-trip de save, saves corrompidos, link do grafo ESM) rodou verde em 0,17 s.
- **Impacto:** Uma edição ruim (de uma pessoa ou de um agente) não tem volta. Não existe versão boa conhecida para fazer rollback, regressões de save ou balanceamento só aparecem jogando, e refatorar os arquivos de 4-6 mil linhas é arriscado sem testes.
- **O que fazer:** 1) `git init`, um .gitignore com dist/, `git add -A`, um commit 'chore: baseline' e `git tag -a v1.0.0 -m 'Baseline antes da refatoração'` (versão do package.json). 2) Criar test/ com node:test (sem dependências): upgrades.test.mjs (curva monotônica, overflow de vários níveis, maestria nos níveis 5 e 10), inventory.test.mjs (rollLootItem válido para 6 heróis × torment 0-3, fuse e enchant debitam o custo, stash conserva a contagem), storage.test.mjs (round-trip dos 6 heróis, entradas corrompidas não lançam, constantes iguais às de inventory), link.test.mjs (vm.SourceTextModule a partir de src/main.js) e smoke.test.mjs (simulação headless de 6 heróis × 5 cenas × 10 s sem exceção). 3) Scripts "test": "node --test test/" e "check": "npm test && npm run build". Os protótipos estão em /private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/architecture/proto-tests/ e sim.mjs.
- **Revisor:** Conferi: `git status` falha com 'not a git repository' (nenhum diretório pai é repo), o package.json só tem build/start e não existe test/. O main.js tem 1888 linhas agora, o que bate com a mudança relatada. A recomendação é sólida e o package.json já está em 1.0.0, o que vale para a tag. Um porém: o 'build verde' hoje não garante sintaxe (ver ARM1), então o `check` só vale depois de consertar o build.

#### AR2 · Uma exceção no tick congela o jogo para sempre e uma falha no boot deixa o título com botões mortos
- **Severidade:** alto · **Tipo:** bug · **Onde:** `src/main.js:1855` · **Esforço:** 1.5 h · leitura de código · ajustado pelo revisor
- **Evidência:** O tick (main.js:1700-1856) não tem try/catch e só reagenda no fim: `renderCurrentFrame(); updateHud(); rafId = requestAnimationFrame(tick);`. O boot é chamado sem catch: `boot();` (main.js:1887) e `addEventListener('DOMContentLoaded', boot)`. O index.html:352-353 já abre o título visível (`class="title-overlay is-open"`). Fora o aviso de assets (main.js:62), src não tem nenhum console.error nem handler de 'error' ou 'unhandledrejection'.
- **Impacto:** Qualquer throw no update, no render ou no HUD (um campo undefined num item salvo, uma skill nova) para o loop. A tela congela sem mensagem e o autosave de 3 s para. Se o boot falhar (por exemplo, um named import errado), o jogador vê o título com NEW RUN e CONTINUE que não fazem nada. A simulação de 81 mil frames não achou throws, então o risco é latente, mas o efeito é total.
- **O que fazer:** 1) No index.html, antes da linha 1400, pôr um <script> clássico inline que registra window 'error' e 'unhandledrejection' e mostra um overlay mínimo com a mensagem. Só ele pega erros de parse e de link do grafo ESM. 2) Em main.js, envolver o corpo do tick em try/catch, reagendar o rAF no finally (ou no início), contar os erros seguidos, chamar persistRunStats({force:true}) uma vez e mostrar o banner depois de 3 erros. 3) Usar `boot().catch(showFatal)` para erros de runtime no boot.
- **Revisor:** Os fatos conferem. O tick (main.js:1700-1856) não tem try/catch e só reagenda o rAF na linha 1855. O boot é chamado sem catch (1885/1887), o título já abre visível no HTML (index.html:352-353) e não há handler de error nem de unhandledrejection. A recomendação, porém, tem um furo. No exemplo do próprio achado, um named import errado é erro de link: o main.js nunca executa, então nem `boot().catch` nem um `addEventListener('error')` registrado dentro do main.js rodam. Esse handler precisa ficar num <script> clássico inline no index.html, antes do <script type=module> da linha 1400.

#### AR3 · NEW RUN apaga a campanha salva sem confirmação, e Enter no título dispara NEW RUN
- **Severidade:** alto · **Tipo:** ux · **Onde:** `src/main.js:831` · **Esforço:** 1 h · leitura de código · confirmado
- **Evidência:** Em enterWithHero (primeira entrada), main.js:831 faz `clearCampaignRun();`, que é um storage.removeItem(RUN_SAVE_KEY) (storage.js:577-586). No título, hud.js:4995 faz `if (e.key === 'Enter' && document.activeElement !== dom.btnContinue) { ... callbacks.onStartGame?.(); }`. Nenhum .focus() leva o foco ao Continue e não existe confirm nem backup.
- **Impacto:** Com uma campanha salva, Enter seguido da escolha de um herói destrói horas de progresso (nível, gear, maestrias, quests, mapa), sem aviso e sem recuperação.
- **O que fazer:** Em main.js, antes de clearCampaignRun, quando loadCampaignRun() existir, pedir confirmação (um modal simples do HUD ou window.confirm como primeiro passo) e copiar o save atual para 'genesis_rpg_run_save_v1_prev' em vez de só remover. No hud.js showTitle, focar dom.btnContinue quando houver save e fazer o Enter acionar o Continue nesse caso.
- **Revisor:** Conferi: na primeira entrada, main.js:831 faz clearCampaignRun() (storage.js:577-586, um removeItem), sem confirm e sem backup. hud.js:4995 manda o Enter para onStartGame quando o foco não está no Continue, e não existe nenhum .focus() no btnContinue. O Enter sozinho só abre a seleção de herói, que tem volta (closeHeroSelect, main.js:520). A perda acontece quando o jogador escolhe herói e modelo e entra na arena, sem nenhum aviso de que a campanha de slot único será sobrescrita. Detalhe para a correção: mesmo sem o clearCampaignRun, o persistRunStats({force:true}) em main.js:837 sobrescreve o save na hora, então o backup '_prev' precisa ser feito antes da linha 831.

#### ARM1 · O build não verifica a sintaxe do jogo: `node --check` em lote só checa o primeiro arquivo de cada lote de 64
- **Severidade:** alto · **Tipo:** bug · **Onde:** `scripts/build.mjs:383` · **Esforço:** 0.5 h · medido · achado pelo revisor
- **Evidência:** build.mjs:380-383: `const checkBatchSize = 64; ... spawnSync(process.execPath, ['--check', ...batch])`. O Node trata só o primeiro caminho como script e os demais como argv. Medido no scratch com Node v20.20.2: `node --check ok.mjs bad.mjs` → exit 0 (o bad.mjs tem erro de sintaxe), e `node --check bad.mjs ok.mjs` → exit 1. Repliquei o walkFiles do build sobre o dist/ atual: 314 arquivos JS, e os únicos checados são mockups/cleric-variants.js e 4 fx do vendor (snake, ricochet, power-star, poisoned). Nenhum dos 20 arquivos de src/ é checado, e mesmo assim o log diz '314 JS modules verified'.
- **Impacto:** Um erro de sintaxe em qualquer módulo do jogo (hud.js, skills.js...) passa no `npm run build` com mensagem de sucesso e só aparece no navegador como a tela de título morta do AR2. É a única verificação automática do projeto (não há testes), e a regra 'green before commit' vira falsa segurança.
- **O que fazer:** Em build.mjs:380-388, rodar `node --check` um arquivo por vez (spawnSync por arquivo, ~314 × 30 ms), ou trocar o passo inteiro pelo link check real do AR11, que também detecta sintaxe. Por exemplo: um script que faz `await import(pathToFileURL('dist/src/main.js'))` com stub mínimo de document e window, falhando em SyntaxError.

#### AR4 · Save sem versionamento real e com whitelists duplicadas que descartam em silêncio campos novos
- **Severidade:** médio · **Tipo:** bug · **Onde:** `src/game/storage.js:468` · **Esforço:** 3 h · medido · ajustado pelo revisor
- **Evidência:** O save grava `version: 1` (storage.js:468) e nada lê esse campo. As listas permitidas estão copiadas: VALID_MATERIAL_IDS (storage.js:372) repete VALID_FARM_MATERIAL_IDS (inventory.js:16), e os ranks temper/fortify/celerity estão fixos em storage.js:486-490, heroes.js:713, heroes.js:1063-1067, heroes.js:1108-1112 e inventory.js:942. Medido: um save com `version: 99` é aceito como version 1, e o rank 'vigor' e o material 'void_dust' somem depois do save. JSON truncado vira null, o Continue some e o próximo NEW RUN remove o texto bruto.
- **Impacto:** O conteúdo é adicionado com frequência (já entraram brew_hp_pack e materiais). Basta acrescentar uma oferta de forja, um material ou um slot e esquecer uma das 3-5 cópias para que o progresso dos jogadores seja apagado no próximo load, sem erro. Um save corrompido também é perdido de vez.
- **O que fazer:** Igual à original, mas derivar as whitelists de um módulo folha sem imports (por exemplo src/game/rules.js, com MATERIAL_IDS, BLACKSMITH_KEYS, MAX_BACKPACK_SIZE e MAX_STASH_SIZE), importado por storage.js, inventory.js e heroes.js, em vez de fazer o storage.js importar o inventory.js.
- **Revisor:** Os fatos conferem: `version: 1` em storage.js:468 e nada lê esse campo. VALID_MATERIAL_IDS (storage.js:372) é cópia de inventory.js:16, os ranks temper/fortify/celerity estão fixos em storage.js:486-490 e em heroes.js:713/1063-1067/1108-1112, e o parse falho vira null em loadCampaignRun. Hoje, porém, todas as cópias batem (exportRunData não grava nenhum campo que o sanitizer descarte), então nenhum dado se perde agora. É um risco latente para quando entrar conteúdo novo, por isso medium e não high. A recomendação é sólida e não cria ciclo (inventory→upgrades→vendor). Ainda assim, ler as constantes de um módulo folha sem imports (o rules.js do AR6) é melhor que importar o inventory.js inteiro, com os fx do pixelfx, dentro do storage.js, que o gamepad.js também importa.

#### AR6 · Regras e constantes copiadas em vários módulos (stance ×6, desbloqueio do Torment ×7, colisão ×2)
- **Severidade:** médio · **Tipo:** code-quality · **Onde:** `src/main.js:774` · **Esforço:** 3 h · medido · confirmado
- **Evidência:** Config de stance em main.js:774 (`const STANCE_CONFIG_BY_HERO`), storage.js:357, heroes.js:719-726, 757-763, 863-882 e 1130-1136. Regra '≥3 dungeons ⇒ torment 3' em storage.js:193, 233 e 433, main.js:1313, 1335 e 1622-1624, e hud.js:3412. MAX_STASH_SIZE em storage.js:7 e inventory.js:11. Mochila de 16 em inventory.js:10, storage.js:420 e main.js:582 e 706. TORMENT_NAMES em main.js:1135 e hud.js:1662. resolveCirclePush e resolveRectPush em overworld.js:1883/1894 e dungeons.js:265/276. buildActorFromPose (skills.js:365) é copiado como buildFallbackActor (upgrades.js:836). Rasterização do minimapa em renderer.js:4150 e hud.js:3393. BAYER em 4 arquivos. O scanner achou 1.372 linhas (3,6%) em blocos idênticos de 8 linhas.
- **Impacto:** Mudar uma regra (uma 3ª stance, um 4º tier de Torment, uma mochila de 20) exige achar até 7 cópias. Esquecer uma dá bug sutil: stance resetada no load, Boss Rush liberado num lugar e bloqueado em outro, item cortado no save.
- **O que fazer:** Criar src/game/rules.js (dados puros, sem imports) com STANCES = {paladin:{valid,default},...}, isTormentUnlocked(cleared, unlocked), TORMENT_NAMES, MAX_BACKPACK_SIZE e MAX_STASH_SIZE, e trocar as cópias por imports. Mover resolveCirclePush e resolveRectPush para src/world/collision.js. Fazer upgrades.js receber o actor builder por parâmetro ou mover buildActorFromPose para um módulo folha (por exemplo src/engine/actor.js) que skills.js e upgrades.js importem.
- **Revisor:** Conferi STANCE_CONFIG_BY_HERO em main.js:774 e storage.js:357, os ternários de stance em heroes.js:871-880/1130-1136, a regra '≥3 ⇒ 3' em storage.js:193/233/433 e main.js:1310/407/1622-1624, MAX_STASH_SIZE em storage.js:7 e inventory.js:11, a mochila de 16 em storage.js:420 e main.js:582/706, resolveCirclePush e resolveRectPush duplicados em overworld.js:1883/1894 e dungeons.js:265/276, e buildFallbackActor em upgrades.js:836. Algumas linhas do main.js deslocaram uns 3 (o arquivo mudou durante a auditoria): os tierNames ficam em main.js:1135, com outro nome. O conteúdo confere.

#### AR7 · Contrato implícito do combatCtx: 33 membros, aliases, callbacks fantasmas e cadeias de fallback
- **Severidade:** médio · **Tipo:** code-quality · **Onde:** `src/main.js:312` · **Esforço:** 3 h · medido · confirmado
- **Evidência:** O combatCtx (main.js:312-448) tem 33 membros e 4 pares de alias: `get scene()`/`get arena()`, `monsterManager`/`mgr: monsterManager`, onTalkNpc/openNpcModal e openStashModal/onOpenStash. onWaveCleared (:423) está morto. Sete callbacks são chamados e nunca fornecidos: `ctx?.onTormentChanged?.()` (sceneManager.js:163), `ctx?.onMimicAmbush` (:432), onEnterDungeon (:629), onExitDungeon (:639), onEnterBossRush (:649), onDynamicEventSpawned (:773) e `if (ctx?.onEnterPortal)` (monsters.js:2564). clampPosSafe (skills.js:499) tenta 4 formatos de ctx e cai no WORLD_BOUNDS legado de 1440×450 (arena.js:9). O src tem 1.622 usos de `?.`.
- **Impacto:** Um typo ou um membro faltando no ctx nunca quebra: vira no-op ou fallback silencioso (por exemplo, a posição presa nos limites da arena antiga). Ninguém sabe qual nome usar (scene ou arena, mgr ou monsterManager), e cada módulo novo acumula mais `?.` defensivos.
- **O que fazer:** Criar src/game/ctx.js com `/** @typedef {Object} CombatCtx ... */` e uma função createCombatCtx(deps) que main.js passa a usar. Remover os aliases: arena e mgr, e onTalkNpc em favor de openNpcModal. Apagar ou ligar os 7 callbacks fantasmas. Pôr `// @ts-check` no topo de skills.js, monsters.js e sceneManager.js para o editor apontar membros inexistentes (sem build e sem dependência nova).
- **Revisor:** Conferi o combatCtx em main.js:312-448: os aliases scene/arena, monsterManager/mgr, onTalkNpc/openNpcModal e openStashModal/onOpenStash, e o onWaveCleared, que só é chamado pelo ramo morto 'arena' (monsters.js:2660). Os callbacks fantasmas conferem: sceneManager.js:163, 432, 629, 639, 649 e 773, e monsters.js:2564. Os de 629/639/649 ficam em ramos de fallback inalcançáveis, porque o ctx sempre tem requestEnterDungeon, requestExitDungeon e requestEnterBossRush. clampPosSafe (skills.js:499) cai no WORLD_BOUNDS de arena.js:9. Contei 1.656 `?.` (o arquivo cresceu). As referências de array capturadas (monsters: monsterManager.monsters...) estão seguras: nenhuma reatribuição em monsters.js.

#### AR8 · O objeto player é mutado a partir de 8 arquivos, sem helpers de cura ou ouro
- **Severidade:** médio · **Tipo:** code-quality · **Onde:** `src/game/skills.js:1563` · **Esforço:** 2.5 h · medido · confirmado
- **Evidência:** Há 304 escritas em `player.*` fora de heroes.js (skills 180, sceneManager 44, upgrades 26, inventory 23, monsters 13, main 11, overworld 6, dungeons 1). `player.hp` é escrito diretamente 26 vezes fora de heroes.js, e o idioma `player.hp = Math.min(player.maxHp, player.hp + X)` se repete 21 vezes (skills.js:1052, 1060, 1563, 1571, 1749, 1937, 2780, ...; sceneManager.js:473; monsters.js:1887; upgrades.js:970). `player.gold` é alterado em 4 arquivos (inventory.js:848, 972, 1104, 1469; monsters.js:1873; sceneManager.js:466).
- **Impacto:** Não há um ponto único para regras transversais como anti-cura de afixo elite, texto flutuante de cura, estatística de cura total ou um multiplicador de ouro do Torment. Cada mecânica nova exige caçar 20 ou mais sites e deixa inconsistências entre as skills.
- **O que fazer:** Adicionar em heroes.js (ou num módulo folha) `healPlayer(player, amount, ctx, source)` e `addGold(player, amount, ctx, source)`, e substituir os 21 sites de cura e as 6 somas de ouro. Manter o dano no resolvePlayerDefense (skills.js:6268), que já é o ponto único.
- **Revisor:** Grep confirma: 21 ocorrências de `player.hp = Math.min(player.maxHp, player.hp + ...`, 26 escritas em player.hp fora do heroes.js e player.gold alterado em inventory.js (848, 972, 1104, 1469, 1618, 1724), monsters.js:1873 e sceneManager.js:466. A recomendação de healPlayer e addGold é sólida e não quebra saves.

#### AR9 · Funções gigantes em vez de arquivos coesos: updatePlayerAction tem 2.486 linhas numa só cadeia de if
- **Severidade:** médio · **Tipo:** code-quality · **Onde:** `src/game/skills.js:3360` · **Esforço:** 16 h · medido · confirmado
- **Evidência:** `export function updatePlayerAction(player, dt, ctx) { ... if (act.id === 'sword-slash') {` vai de skills.js:3360 a cerca de 5846, com 43 ramos if e ~45 action ids. Também medi createHUD (3.491 linhas, hud.js:2053), createMonsterManager (1.575, monsters.js:1100) com update (936) e updateMonsterAI (778), renderer.render (745, renderer.js:4461) e hud.updateState (667). São 30 funções com mais de 150 linhas e 15 com mais de 300.
- **Impacto:** Qualquer ajuste numa magia exige navegar 2.500 linhas, e conflitos de edição simultânea (já observados nesta sessão) ficam prováveis. Não dá para testar uma skill isolada, e os diffs de balanceamento ficam enormes.
- **O que fazer:** Ordem incremental, cada passo com commit e o smoke test do AR1: (1) skills.js: trocar a cadeia por `const ACTION_UPDATERS = { 'sword-slash': updateSwordSlash, ... }` e mover cada ramo, sem alterar o corpo, para src/game/skills/<herói>.js. Os ramos são independentes, então é a extração mais segura e a mais tocada no balanceamento. (2) hud.js: extrair os modais (npc, stash, inventory, binds, map) para src/ui/<modal>.js recebendo (dom, callbacks, listen). (3) monsters.js: a IA por tipo vira uma tabela de handlers. (4) renderer.js por último, por ser sensível a performance.
- **Revisor:** updatePlayerAction começa em skills.js:3360, e a próxima função (spawnMageProjectile) está em 5847, então são ~2.486 linhas. Há 43 `act.id === '...'`. createHUD em hud.js:2053, createMonsterManager em monsters.js:1100, updateMonsterAI em 2918 e render em renderer.js:4461 conferem. A ordem incremental de extração é sensata.

#### AR11 · O build verifica imports só pela existência do arquivo, com um tokenizer caseiro que deixa casos passar
- **Severidade:** médio · **Tipo:** code-quality · **Onde:** `scripts/build.mjs:398` · **Esforço:** 1.5 h · medido · confirmado
- **Evidência:** build.mjs:398-401 faz `const target = resolve(dirname(file), spec); if (!existsSync(target)) brokenImports.push(...)`. Medido: (a) `import { nope } from './b.js'`, com b.js existente, passa no node --check e no tokenizer, mas o link falha com 'does not provide an export named nope'. (b) collectModuleSpecifiers (build.mjs:47) não pegou 4 de 8 casos de teste: import() dinâmico, regex com aspas depois de `)`, `/` depois de comentário de linha e regex depois de `of`. Os 5 import() do hud.js (2442-2454) não são verificados.
- **Impacto:** A classe de erro que mais derruba ES modules (um named export renomeado) passa no build e só aparece como tela de título morta no navegador (ver AR2).
- **O que fazer:** Substituir o passo 4 do build.mjs (o tokenizer e o existsSync) por um link real: `new vm.SourceTextModule(src,{identifier})` mais `link()` recursivo a partir de dist/src/main.js, rodado com `node --experimental-vm-modules`. São cerca de 20 linhas (protótipo em linkcheck.mjs) e levam ~100 ms para 150 módulos. Para cobrir os import() dinâmicos, transformá-los em estáticos (AR5) ou listá-los como entradas extras.
- **Revisor:** build.mjs:398-401 só checa existsSync do alvo, e collectModuleSpecifiers ignora import() por desenho (comentário da linha 44: 'top-level static'). Um named export errado passa no build. A recomendação é válida. Uma alternativa mais simples que o vm.SourceTextModule: um `await import(dist/src/main.js)` no Node, com stub mínimo de document e window. O link é resolvido antes da avaliação, então 'does not provide an export named' aparece mesmo se o boot depois falhar por falta de DOM. Só que há um problema maior no mesmo passo 4, que o analista não viu: ver ARM1.

#### AR13 · Máquina de modos e modais copiada: 7 variáveis modeBefore*, 6 ternários de restauração e listas de guarda
- **Severidade:** médio · **Tipo:** code-quality · **Onde:** `src/main.js:497` · **Esforço:** 2 h · leitura de código · confirmado
- **Evidência:** main.js:95-100 declara `let modeBeforeMenu ... let modeBeforeStash`. O ternário `hasEnteredArena && modeBeforeX === 'playing' ? 'playing' : hasEnteredArena ? modeBeforeX : 'title'` se repete em 497, 567, 666, 694, 730 e 1251. Listas de guarda `mode === 'menu' || mode === 'mouse' || ...` aparecem em toggleMenu (468-481), toggleWorldMap (539-549), toggleInventory e processSystemAndQueueActions. Durante a auditoria, a inclusão do modo 'menu' exigiu editar 4 guardas e um caso especial em 1251.
- **Impacto:** Cada modal novo exige editar N funções. Esquecer uma guarda deixa dois modais abertos ou faz o jogo voltar ao modo errado (por exemplo, combate rodando atrás de um modal).
- **O que fazer:** Trocar as variáveis por uma pilha `const modalStack = []` com openModal(name, {onClose}), closeModal(name) e `isModalOpen = () => modalStack.length > 0`. O modo de jogo passa a ser derivado ('title' | 'select' | 'playing') e toda guarda vira `if (isModalOpen() || transitionState) return;`.
- **Revisor:** Conferi as variáveis modeBefore* (main.js:95-100), o ternário em 497/567/666/694/730 e a variante com 'menu' em 1251, além da guarda longa em toggleMenu (468-481). Aliás, `hasEnteredArena && X === 'playing' ? 'playing' : hasEnteredArena ? X : 'title'` equivale a `hasEnteredArena ? X : 'title'`. A pilha de modais é uma recomendação sensata.

#### AR5 · O hud.js carrega cópias dos dados do jogo, já divergentes em 83 de 148 campos
- **Severidade:** baixo · **Tipo:** code-quality · **Onde:** `src/ui/hud.js:234` · **Esforço:** 3 h · medido · ajustado pelo revisor
- **Evidência:** hud.js:234 tem `const DEFAULT_HEROES = {` (~335 linhas). Há também FALLBACK_GAMEPAD_BINDS (:589), FALLBACK_GAMEPAD_BUTTON_LABELS (:604), FALLBACK_FARM_MATERIALS (:659), SALVAGE_DEFAULTS (:1345), DEFAULT_BLACKSMITH_OFFERS (:1396, maxRank 5 contra 10 no jogo) e DEFAULT_ALCHEMIST_OFFERS (:1402, custo 35 e texto 'Restores 45% Max HP' contra 40 e +65 fixo no jogo). A causa: os módulos reais são carregados por `import('../game/heroes.js').catch(() => null)` (hud.js:2442-2454). O script drift.mjs comparou e encontrou 83 de 148 campos diferentes.
- **Impacto:** Cada mudança de balanceamento precisa ser feita em dois ou três lugares (heroes.js, hud.js e index.html). Quando um campo falta no jogo, o HUD mostra custos, cooldowns e textos antigos sem nenhum aviso, e o `.catch(() => null)` esconde falhas de import. São cerca de 450 linhas de dados mortos ou divergentes.
- **O que fazer:** Trocar os import() dinâmicos por estáticos (o grafo é acíclico) e apagar DEFAULT_HEROES, os FALLBACK_*, SALVAGE_DEFAULTS e DEFAULT_*_OFFERS. Antes, mover defaultStance para HEROES (heroes.js já tem weaponStance por herói nas linhas 271/333/395) e fazer hud.js:2384 ler HEROES[hId].weaponStance.
- **Revisor:** As cópias existem (DEFAULT_HEROES em hud.js:234, os offers em 1396/1402, os FALLBACK_*) e divergem. Mas rodei um script em Node que compara as chaves: todos os campos de DEFAULT_HEROES, de topo e aninhados (attack, defense, skills[]), existem em HEROES do heroes.js, e normalizeHeroMeta (hud.js:862) sempre dá prioridade ao dado do jogo. Na prática a única leitura viva é DEFAULT_HEROES[hId].defaultStance (hud.js:2384) para necromancer e cleric. Os offers padrão só entram se state.offers faltar, e main.js:612-614 sempre preenche. Então hoje o HUD não mostra dado velho e o balanceamento só precisa mudar no heroes.js. O `.catch(() => null)` também não esconde nada, porque o main.js importa os mesmos módulos de forma estática: se um falhar, o HUD nem chega a existir. Na prática são ~450 linhas de dado morto, que vale apagar, mas a gravidade é baixa.

#### AR10 · Cerca de 1.000 linhas mortas do modo arena legado, que é também o modo inicial do monsterManager
- **Severidade:** baixo · **Tipo:** code-quality · **Onde:** `src/game/monsters.js:1572` · **Esforço:** 2 h · medido · ajustado pelo revisor
- **Evidência:** spawnWave (monsters.js:1572, 145 linhas) só é chamado por resetArena (:1717, sem chamadores) e por ramos `manager.mode === 'arena'` (:2555-2574 e :2625-2668), e esse modo só é ativado pelo próprio spawnWave. getBiomeForWave (:104), o arena.js inteiro (746 linhas, com createArena em :677 nunca importado) e main.js onWaveCleared (:423) também são mortos. O manager nasce em `mode: 'arena'` (:1111) e só sai dele por `ctx?.monsterManager?.syncWithScene?.(overworld, ...)` (sceneManager.js:1263). Exports mortos: upgradeBlacksmithRank (inventory.js:1003), scaleBufferNearest (assets.js:206), getManifest (assets.js:432), DUNGEON_WIDTH e DUNGEON_HEIGHT (dungeons.js:13-14).
- **Impacto:** É superfície que precisa ser lida, buscada e mantida sem nunca rodar. Pior: se algum caminho (um teste, uma refatoração) chamar update antes do syncWithScene, o jogo passa a gerar ondas e portais do modo antigo.
- **O que fazer:** Depois do checkpoint git e do smoke test: apagar spawnWave, resetArena, os dois ramos 'arena', getBiomeForWave, onWaveCleared e os 6 exports mortos. Mover BIOMES (se ainda for usado) e WORLD_BOUNDS para onde são consumidos e apagar arena.js. Mudar o modo inicial para 'idle' (update sai cedo).
- **Revisor:** O código morto é real: spawnWave (monsters.js:1572) só é chamado por resetArena (1717, sem chamadores externos) e pelos ramos 'arena' (2555 e 2625), e getBiomeForWave (104), createArena (arena.js:677) e os exports upgradeBlacksmithRank, scaleBufferNearest, getManifest e DUNGEON_WIDTH/HEIGHT não têm uso. Duas correções. (1) O arena.js não é inteiro morto: BIOMES é importado em monsters.js:75 (usado só no ramo morto da linha 2656) e WORLD_BOUNDS em skills.js:81/496. (2) O cenário 'pior' é inalcançável: o boot chama sceneManager.reset (main.js:1316) → syncWithScene antes do primeiro rAF. Por ser código que nunca roda, sem efeito no jogador, a gravidade é low.

#### AR12 · Carregamento de assets tudo-ou-nada: um PNG ausente derruba os 55 em silêncio
- **Severidade:** baixo · **Tipo:** bug · **Onde:** `src/engine/assets.js:364` · **Esforço:** 0.75 h · medido · ajustado pelo revisor
- **Evidência:** assets.js:364 faz `await Promise.all(Array.from(neededFiles).map(async (relFile) => { const raw = await loader(url, relFile); ...`. Em main.js:59-63 a falha só gera `console.warn('Asset preload warning:', err)`. Medido com loader falso: com tudo OK, 104 sprites e 9 tilesets; com 1 de 55 arquivos falhando, 'REJECTED: 404 assets/dungeon/dungeon-02.png' e state.loaded fica false, então 0 sprites.
- **Impacto:** Um 404, uma extensão bloqueando ou um PNG renomeado fazem o jogo inteiro cair no visual procedural (overworld.js:1710 `assetsOk ? getTile(...) : null`) sem aviso nenhum. Parece regressão visual e não erro.
- **O que fazer:** Em loadAllAssets, usar `Promise.allSettled` (ou try/catch por arquivo), guardar as falhas em `state.missing` e montar os sprites e tilesets das folhas que carregaram. Marcar `state.loaded = true` se ao menos uma carregou. Em main.js, se `missing.length`, mostrar um banner curto com a contagem.
- **Revisor:** O código confere: Promise.all em assets.js:364 rejeita no primeiro erro, state.loaded fica false e main.js:59-63 só dá console.warn. As linhas seguintes já lidam com sheet ausente (`if (!sheet) continue`), então o allSettled é trivial. A probabilidade, porém, é baixa: build.mjs:300-320 verifica que todo arquivo do manifest existe em dist/ e aborta o build se faltar um PNG. Sobram falha de rede ou de decode em runtime. Por isso low.

#### AR14 · O dist/ é uma cópia manual que diverge do src e embarca mockups e 159 módulos de vendor não usados
- **Severidade:** baixo · **Tipo:** code-quality · **Onde:** `scripts/build.mjs:273` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** Às 08:57, `diff -rq src dist/src` mostrava 10 de 19 módulos e o index.html diferentes (hud.js 502 linhas de diff, inventory.js 384); o dist foi reconstruído às 09:03. O build copia mockups/ (256 KB, build.mjs:345-355) e todo o vendor/pixelfx/src, mas o grafo usa 128 de 287 módulos (1,13 de 2,32 MB). `rmSync(DIST, ...)` (build.mjs:273) roda antes das verificações, então uma falha deixa um dist/ pela metade.
- **Impacto:** Quem testa ou serve o dist/ pode estar rodando código de horas atrás. Páginas de conceito e 1,2 MB de código morto vão para o deploy, e um build falho deixa o servidor com um site quebrado.
- **O que fazer:** Pôr dist/ no .gitignore (AR1). Gerar em dist.tmp/ e trocar com renameSync só depois de passar nas verificações. Copiar mockups só com a flag `--with-mockups`. Copiar de vendor só os arquivos do grafo calculado pelo link-check do AR11.
- **Revisor:** Agora o `diff -rq src dist/src` está limpo (dist reconstruído às 09:03:12). A divergência é inerente a um build manual, e o que pesa é que serve.mjs:7 serve só o dist/. Recalculei o grafo a partir de src/main.js: 150 módulos, 128 de 287 do pixelfx, 1.126.495 de 2.324.537 bytes, o que bate. O rmSync(DIST) na linha 273, antes de qualquer verificação, confere. mockups/ tem 256 KB e é copiado (345-355).

#### AR15 · serve.mjs cai com uma URL malformada e faz cache de JS sem cache-busting
- **Severidade:** baixo · **Tipo:** bug · **Onde:** `scripts/serve.mjs:38` · **Esforço:** 0.25 h · medido · ajustado pelo revisor
- **Evidência:** serve.mjs:38 faz `let relPath = decodeURIComponent(rawUrl);` sem try/catch. Medido numa cópia no scratch: `GET /%E0%A4%A` derrubou o processo (URIError não tratado) e o request seguinte não teve resposta (000). A linha 61 define `'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300'` para módulos sem hash no nome.
- **Impacto:** Qualquer request estranho derruba o servidor local. Depois de um rebuild, o navegador pode misturar módulos ESM velhos e novos por até 5 minutos, o que causa erros de 'export not found' difíceis de reproduzir.
- **O que fazer:** Envolver o decodeURIComponent em try/catch e responder 400. Para .js/.mjs/.css, usar 'no-cache' e adicionar `Last-Modified: stat.mtime.toUTCString()`, respondendo 304 quando `If-Modified-Since` >= mtime. Ou simplesmente 'no-store' em dev.
- **Revisor:** O crash confere: decodeURIComponent na linha 38, sem try/catch, dentro do handler síncrono derruba o processo. O max-age=300 para .js confere (linha 61). A recomendação está errada num ponto: serve.mjs não emite ETag nem Last-Modified e não trata If-None-Match, então não existe 304 para 'cuidar do custo'. Com no-cache, cada load baixa tudo de novo (aceitável num servidor local em 127.0.0.1).

#### AR16 · Erros engolidos em silêncio, incluindo falha ao gravar o save
- **Severidade:** baixo · **Tipo:** code-quality · **Onde:** `src/game/storage.js:556` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** Há cerca de 45 blocos catch vazios ou silenciosos (storage.js 15, music.js 10, audio.js 9, hud.js 9) e src tem apenas um console.* (main.js:62). Em saveCampaignRun (storage.js:556-559), `try { storage.setItem(RUN_SAVE_KEY, ...) } catch { // Ignore quota / security errors }` e mesmo assim `return sanitized;`, como se tivesse gravado.
- **Impacto:** Se o localStorage estiver cheio ou bloqueado (perfil restrito, política do navegador), o jogador joga achando que salva e perde tudo ao fechar. Em depuração, falhas de áudio e de UI não deixam rastro.
- **O que fazer:** Criar um `reportError(tag, err)` mínimo (console.warn uma vez por tag mais um contador). Fazer saveCampaignRun e saveRunProgress retornarem `{ok:false}` (ou lançar) quando o setItem falhar, e main.js mostrar o banner 'SAVE FALHOU' uma vez por sessão.
- **Revisor:** saveCampaignRun (storage.js:556-561) engole o erro do setItem e retorna `sanitized` como se tivesse gravado. Contei catches por arquivo: storage 15, music 10, audio 8, hud 9. O único console.* do src é main.js:62.

#### AR17 · Persistência acoplada ao frame: duas escritas síncronas por kill ou pickup e gravação dupla a cada 3 s
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/main.js:1842` · **Esforço:** 1 h · medido · confirmado
- **Evidência:** persistRunStats() roda em todo frame de jogo (main.js:1845). Quando kills ou ouro mudam, ele chama saveRunProgress (loadRecords com parse, depois setItem) e saveCurrentCampaign (~10,2-10,5 KB medidos). A cada 3 s, main.js:1842-1843 faz `persistRunStats({ force: ... }); saveCurrentCampaign();`, o que grava a campanha duas vezes quando force é true. saveCampaignRun leva 0,12-0,54 ms no Node com storage em memória; o localStorage real acrescenta I/O síncrono.
- **Impacto:** Em lutas com muitos kills e pickups são várias escritas síncronas de 10 KB por segundo na main thread, com risco de micro-travadas. Com duas abas abertas vale o último que escreve, e o stash da conta pode duplicar ou perder itens.
- **O que fazer:** Trocar por uma flag `dirty` mais um flush com debounce de 1 s no tick. Manter o flush imediato em transições, drafts, NPC e beforeunload, e remover a chamada duplicada em 1843. Opcional: ouvir o evento 'storage' para recarregar o stash quando outra aba gravar.
- **Revisor:** persistRunStats() roda em todo frame de 'playing' (main.js:1845). Sempre que kills, ouro, nível ou combo mudam, ele chama saveRunProgress e saveCurrentCampaign (main.js:217-238). No frame dos 3 s, as linhas 1842-1843 gravam a campanha de novo sempre que o persistRunStats também gravou, com force ou com mudança. A recomendação de dirty flag com debounce é sólida.

#### AR18 · Números de gameplay espalhados em ternários por herói em vez de tabelas de dados
- **Severidade:** baixo · **Tipo:** balance · **Onde:** `src/game/heroes.js:1227` · **Esforço:** 3 h · medido · confirmado
- **Evidência:** heroes.js:1227-1242 define `const baseRegen = id === 'knight' ? player.defending ? 3.5 : 8.5 : id === 'paladin' || id === 'cleric' ? ...`. skills.js:1842-1858 calcula custo, cooldown e distância do blink por herói em ternários. A poção dá `player.hp + 65` (heroes.js:917, 936) e o texto repete '+65 HP' à mão (inventory.js:1010, 1017). A cura de level-up é `player.maxHp * 0.2` (upgrades.js:1020) e a fogueira cura 14 e 18 por segundo (heroes.js:1251-1252). Há ~160 comparações `id === '<herói>'` e 1.736 literais numéricos só no skills.js.
- **Impacto:** Balancear um herói exige caçar números em 3-4 arquivos. Textos de UI e valores reais divergem (ver AR5) e não dá para ter uma tabela de balanceamento revisável.
- **O que fazer:** Acrescentar em HEROES[id] um bloco `tuning: { regen, regenDefending, blink: {cost, cd, dist} }` e ler esses valores em heroes.js e skills.js. Criar `POTION_HEAL = 65` em inventory.js e montar a descrição com template string a partir dela. Mover os percentuais de level-up e da fogueira para constantes exportadas em upgrades.js e heroes.js.
- **Revisor:** baseRegen em heroes.js:1226-1241, a poção +65 em heroes.js:917/936 e no texto de inventory.js:1010/1017, a cura de level-up `maxHp * 0.2` em upgrades.js:1020 e a fogueira (14 HP/s e 18 de recurso/s, heroes.js:1251-1252) conferem. Opinião de design com base factual correta.

#### AR19 · Trabalho repetido a cada frame entre render e HUD
- **Severidade:** baixo · **Tipo:** performance · **Onde:** `src/main.js:1661` · **Esforço:** 0.5 h · leitura de código · confirmado
- **Evidência:** buildQuestGuideState() (que chama getQuestSnapshot) roda duas vezes por frame, em updateHud (main.js:1588) e em renderCurrentFrame (main.js:1661). getNearbyInteractable também roda duas vezes (1566 e 1659), assim como getRegionAt (1531 e 1652). Com o stash aberto, `stashModal: mode === 'stash' ? buildStashModalState() : null` (1629) copia os arrays em todo frame.
- **Impacto:** O custo atual é pequeno, mas o padrão de recalcular tudo duas vezes por frame cresce a cada sistema novo e esconde de onde vem o custo do frame.
- **O que fazer:** No tick, calcular uma vez um `frameInfo = { nearby, region, questGuide }` e passá-lo para renderCurrentFrame(frameInfo) e updateHud(frameInfo). Montar o stashModal só quando o stash mudar, já que onStashStore e onStashTake devolvem o estado.
- **Revisor:** buildQuestGuideState roda em updateHud (main.js:1588) e em renderCurrentFrame (1661), getNearbyInteractable em 1566 e 1659, e getRegionAt em 1531 e 1652. O stashModal é montado por frame com o stash aberto (1629). O custo é pequeno, como o próprio achado admite.

#### ARM2 · O total de ouro da conta deixa de contar o ouro ganho depois de qualquer gasto
- **Severidade:** baixo · **Tipo:** bug · **Onde:** `src/main.js:207` · **Esforço:** 0.5 h · leitura de código · achado pelo revisor
- **Evidência:** main.js:207 `const goldDelta = Math.max(0, gold - persistedRunGold);` e :220 `persistedRunGold += goldDelta;`. persistedRunGold só sobe. Depois de um gasto (inventory.js:972/1104/1618/1724 fazem `player.gold -= cost`), o ouro fica abaixo do pico e os ganhos seguintes dão delta 0 até passar o pico. Exemplo: ganha 600 (conta 600), gasta 500 no ferreiro, ganha 450 (delta 0) e mais 100 (delta 50), ou seja, 550 ganhos e 50 contados em records.totalGold (storage.js:264-266), que aparece no título (hud.js:3881). Nessa janela o pickup de ouro também não marca `changed`, então o save da campanha fica só com o timer de 3 s.
- **Impacto:** A estatística 'Total Gold' da tela de título fica bem abaixo do real para quem usa ferreiro, alquimista, enchant ou fuse, ou seja, para todo jogador que progride.
- **O que fazer:** Em persistRunStats, contar ganhos a partir do último valor visto e não do pico: `const goldDelta = Math.max(0, gold - lastSeenGold); lastSeenGold = gold;`, atualizando lastSeenGold em todo frame, mesmo sem gravar. O melhor é somar no addGold do AR8, que é o ponto único de ganho de ouro.
