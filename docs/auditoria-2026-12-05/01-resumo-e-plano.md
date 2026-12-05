# Genesis RPG — auditoria a fundo (05/12/2026)

> Feita por 24 agentes: 11 analistas por área (2 deles rodando o jogo num Chrome headless), 11 revisores que tentaram derrubar cada achado, 1 síntese e 1 crítico de cobertura.
> **227 achados mantidos**, 7 refutados e descartados. Detalhes de cada um em [02-achados-por-area.md](02-achados-por-area.md); plano de divisão do código em [03-modularizacao.md](03-modularizacao.md).
> **Atenção:** os números de linha são do código entre 08:30 e 09:05 de 05/12. Outra ferramenta editou main.js, hud.js, inventory.js e mais 8 arquivos durante a análise; procure pelo nome da função se a linha não bater.

## Resumo executivo

**Estado geral.** O Genesis RPG já tem bastante conteúdo: 6 heróis, 18 skills, 24 maestrias, 7 regiões, 3 dungeons e Boss Rush. A base técnica é melhor do que o tamanho dos arquivos sugere: o grafo ESM é acíclico, a lógica roda headless sem DOM (81 mil frames sem exceção), o input chega em 0–1 frame, todo ataque inimigo tem telegraph e o rig 3D tem 24 direções e 46 trilhas de pose autoradas. Em menus, no overworld e em masmorra calma o jogo roda a 60 fps estáveis e não vazou memória numa sessão de 6 min.

**O que mais prejudica o jogador** são bugs que destroem a sessão ou o progresso. O Contágio do Necromante congela o jogo de vez (PL1/SK1), porque o tick não tem try/catch (PL2). Esc seguido de reconfirmar o herói cura 100%, zera os cooldowns e descarta drafts e maestrias para sempre (PG4, PGM2). NEW RUN apaga o save sem confirmação (WD03). A tecla R e a pausa viraram exploits (EN2, PS1).

Logo depois vem a dificuldade oca. Andar em círculo zera o dano de todos os inimigos (EN1), o hit-stun trava os melee (EN3), fogueira e troca de herói curam de graça, e o Necro faz 2,3× o DPS mediano enquanto o Knight faz 0,5×.

Em performance, lutas grandes caem para 20–28 fps mesmo num M3 Pro. Monstros, auras e braseiros são shaders pixelfx recalculados por pixel a cada quadro (PR1, PL3), e o composite custa 2–4 ms fixos (PR3).

Na sensação de combate, 44–49% dos cliques somem sem buffer (GF1). O herói ignora as poses autoradas (AN2) e o draft de level-up não pausa (UX3).

**O que mais prejudica o desenvolvimento** é não ter git nem testes, com o código mudando durante a própria auditoria. Além disso, o build só checa a sintaxe de 1 arquivo a cada 64 (AR1, ARM1). O custo crônico vem das funções gigantes (updatePlayerAction tem 2.486 linhas), dos números embutidos no código e das cópias que divergem (83 de 148 campos no hud.js). É daí que saem bugs de copiar e colar como o raio de AoE aplicado duas vezes (SK5).

A boa notícia é que as correções mais graves são pequenas: cerca de 15 h de quick wins fecham o crash, os exploits de pausa, R e seleção e a perda de save. A ordem proposta é esta: rede de segurança, depois estabilidade e progresso, depois performance e sensação de combate, e só no fim refatoração e conteúdo.

## Nota por área

| Área | Nota | Achados | Críticos | Altos | Por quê |
|---|---|---|---|---|---|
| Performance — renderização | **4/10** | 18 | 0 | 6 | O pipeline é simples (1 putImageData, fundo pré-assado a 57 µs, culling, caches de pose), mas todo o custo é CPU por pixel. O quadro vazio custa 3,1 ms, a luta pesada 35–51 ms (20–28 fps num M3 Pro) e há ~40 MB de lixo por quadro. Os ganhos já estão medidos: bake 7–53× e composite de 3,9 para 1,0 ms. |
| Performance — simulação, DOM e I/O | **7/10** | 16 | 0 | 0 | A simulação é barata (monstros 0,06–0,17 ms, player 0,03 ms) e não há vazamento de listeners nem de timers. Perde pontos por quatro coisas: o HUD faz 66 mutações por quadro com valores iguais, o minimapa é refeito a cada quadro, o save de campanha é gravado em dobro e as zonas de skill rodam com o jogo pausado (PS1). |
| Performance — medição ao vivo | **4/10** | 13 | 1 | 2 | Roda a 60 fps em menus, no overworld e em masmorra calma, sem vazamento em 6 min. Mas cada monstro na tela custa ~0,38 ms, a sala de chefe fica em 41,8 fps com p99 de 50 ms e um crash natural congela o loop rAF de vez (PL1). |
| Animações e sprites | **4/10** | 23 | 0 | 2 | O rig 3D com IK e as 46 trilhas poseAt são excelentes, mas não chegam ao herói: o ataque é uma senoide, as 36 skills usam o mesmo cast e não há pose de dano nem de morte. Inimigos são desenhados como clones do herói (AN1), bosses têm a mesma silhueta dos mobs e há 5 densidades de pixel na mesma cena. |
| Magias e habilidades | **4/10** | 23 | 1 | 7 | As skills têm identidade por herói e sinergias reais, e as maestrias trocam a mecânica. Por outro lado, há um crash, a AoE é aplicada duas vezes, as zonas funcionam com o jogo pausado, o Necro faz 2,3× e o Knight 0,5× da mediana, os DoTs não escalam e há modificadores que viram NaN. Tudo isso está numa cadeia de if de 2.486 linhas. |
| Progressão e economia | **3/10** | 24 | 0 | 7 | A curva de XP é suave e as maestrias de L5/L10, o fuse e o enchant são bons. Mas há perda permanente de drafts e maestrias, herança entre classes, gear vendido automaticamente, farm infinito com R, 52,6% de lendários em T3, sinks de ouro que acabam em ~1 h e níveis que não dão dano. |
| Inimigos, combate e IA | **4/10** | 20 | 0 | 5 | Há telegraph em 100% dos ataques, i-frames, nenhum dano por contato e uma IA barata. Só que andar em círculo zera o dano em qualquer tier, o hit-stun trava os melee, o summoner é XP infinito, o aviso do barrage mostra a posição errada e o pathing trava em 37% das perseguições. |
| Game feel, input e áudio | **5/10** | 25 | 0 | 6 | A latência é de 0–1 frame, a limitação de vozes da plinkfx é sólida e o rebind do pad é bom. Mas 44–49% dos cliques são descartados, 14 chamadas de som ficam mudas, a mira do pad volta para o cursor, a música tem loops de 5–10 s e os menus não funcionam no pad. |
| UI / UX | **4/10** | 18 | 0 | 4 | A barra de ações, a moldura dos modais e o CSS são bem organizados. Porém o draft não pausa, Esc abre a seleção de herói, 41 de 61 textos têm menos de 10px e não há escala de UI. A comparação de gear é código morto, um lendário é destruído com 1 clique, o idioma é misturado e não há onboarding. |
| Mundo, mapas e dungeons | **5/10** | 26 | 0 | 3 | O mundo é 100% conectado, o fundo é pré-assado, a colisão é estável e o conteúdo é data-driven. Mas a geografia vai contra a progressão (a zona de Nv. 13–16 fica a 18 s do spawn), o conteúdo único só leva até ~Nv. 9–10, as dungeons são 90% iguais e não podem ser rejogadas, e monstros ficam presos na volta do leash. |
| Arquitetura e qualidade de código | **4/10** | 21 | 0 | 4 | O grafo é acíclico, a lógica é testável headless e a higiene de listeners é boa. Mas não há git nem testes, o build dá falsa segurança (ARM1), o tick não tem try/catch, há funções de 2,5 a 3,5 mil linhas, 83 de 148 campos copiados divergem e sobram ~1.000 linhas mortas. |

## As 12 ações mais importantes

### 1. Pôr o projeto sob git com tag de base e fazer o build checar de verdade
**Impacto:** muito alto · **Esforço:** ~3.5 h · **Achados:** AR1, ARM1

Não há git nem testes, e o código mudou durante a própria auditoria (main.js foi de 1741 para 1888 linhas e o dist/ foi reconstruído por terceiros). Sem um ponto de retorno, qualquer edição ruim é irreversível. Além disso, o `npm run build` passa com erro de sintaxe porque o `node --check` em lote só checa o 1º arquivo de cada 64. Passo 1 (15 min): `git init`, .gitignore com dist/, commit 'chore: baseline' e tag anotada v1.0.0 (a versão do package.json). Passo 2: os 7 testes node:test já prototipados (verdes em 0,17 s) e `node --check` arquivo por arquivo.

### 2. Acabar com o congelamento: `fx?.stop` e tick protegido
**Impacto:** muito alto · **Esforço:** ~2 h · **Achados:** PL1, SK1, PL2, AR2

O crash foi reproduzido em jogo e de forma determinística no loop principal do Necromante: 3,5 s depois de um Contágio a tela congela, a música continua tocando e só um reload resolve. Como o tick não tem proteção, qualquer bug futuro tem o mesmo efeito. A correção são 5 trocas para `x.fx?.stop?.()` (15 min), mais try/catch por fase com o rAF no finally, reportOnce e persistRunStats({force:true}), e um overlay de erro inline no index.html para falhas de boot.

### 3. Seleção de herói deixa de ser cura grátis e lixeira de progresso
**Impacto:** muito alto · **Esforço:** ~6 h · **Achados:** PG4, GF4, UX2, PGM2, GFM2, PG1, PG2, PGM1

Esc seguido de reconfirmar o herói foi medido: HP de 12 para 140, recurso de 3 para 100 e 2 drafts descartados. Uma maestria de L5/L10 perdida assim nunca volta. Trocar de classe herda as maestrias da classe anterior e vende o gear lendário se a mochila estiver cheia. A correção: preservar a proporção de HP e recurso e os cooldowns, bloquear a troca com o herói morto ou com aggro, não zerar nem reabrir activeDraft/pendingDrafts, salvar os drafts pendentes no save, criar uma rede de segurança para masteries[5]/[10], filtrar upgrades e maestrias por classe e não vender gear na troca.

### 4. Pausa que pausa de verdade (zonas, eventos, foco e draft)
**Impacto:** muito alto · **Esforço:** ~4.5 h · **Achados:** PS1, SK2, PSM1, PSM2, PS6, UX3

Com o inventário aberto, a Consecration causa 273 de dano e cura +22 HP. Os eventos expiram enquanto o mapa está aberto, um Alt+Tab deixa o herói apanhando e o draft de level-up aberto custou −44 HP em 5 s (medido). A correção: tirar o laço de worldFx do ramo de pausa, avançar os timers de evento só com player, fazer blur chamar toggleMenu(true), silenciar o áudio no visibilitychange e tratar o draft como um modo pausado com atalhos 1/2/3.

### 5. Fechar os farms infinitos (tecla R, summoner, Boss Rush) e o atalho de lendário
**Impacto:** muito alto · **Esforço:** ~5 h · **Achados:** EN2, WD01, WDM1, PG5, GF5, UXM1, EN5, PG15, WD13, PG6

A tecla R respawna elites com rare+ e núcleo garantidos, recria o boss da dungeon com HP cheio e apaga o loot do chão. O summoner rende 648 XP/min em T3 sem risco. O santuário de Boss Rush funciona desde o Nv. 1. O atalho `0.12*t` faz 52,6% dos drops comuns virarem lendários em T3. A correção: R e btn-respawn só com ?debug, minions do summoner com XP e moedas ×0,15 e no máximo 6 invocações, gate do santuário com a mesma regra do título e pesos de raridade no lugar do atalho.

### 6. Nunca apagar progresso em silêncio
**Impacto:** alto · **Esforço:** ~5 h · **Achados:** WD03, AR3, PG3, AR16, PG7, UX6

NEW RUN (e Enter no título) apaga a campanha em 2 cliques. Um JSON corrompido ou a quota estourada fazem o título agir como se não houvesse save, e 'Novo Jogo' destrói o que restou. A recompensa de quest (a única runa lendária) e a Mystery Box são vendidas se a mochila estiver cheia, e Salvar destrói um lendário com 1 clique. A correção: confirmação e cópia para `_prev`/`_bak` antes de apagar ou gravar, saveCampaignRun devolvendo a falha com o banner 'Falha ao salvar', opts.noSalvage e confirmação em 2 cliques para itens raros ou melhores.

### 7. Consertar o que mente ao jogador (modificadores, AoE, clones, itens)
**Impacto:** alto · **Esforço:** ~7 h · **Achados:** SK5, SK11, PG11, PG10, SK15, SK17, PG18, AN1, EN7, EN16, UX5

Com 3× Titan AoE o alcance do hit vai de 110 para 410 px. Duas cartas de −10% de CD viram NaN. Cinco itens anunciam +SOUL/+GRACE que nunca é aplicado. Briar Archer e Tempest Overlord são desenhados como o Ranger e o Knight do jogador. O baú de masmorra dá item de outra classe em 2 de cada 3 aberturas, o Frostbound não faz nada e a comparação de gear nunca aparece. Cada correção leva de 0,25 a 1,5 h e mexe num ponto só.

### 8. Render: tirar o custo fixo e pôr teto nos picos (sem bake)
**Impacto:** alto · **Esforço:** ~11 h · **Achados:** PR3, PL5, PR10, PR17, PRM1, PR2, PR4, PL6, PR6, PR11, PLM1, PS4, PR5, PL13

O composite Uint32 foi medido em 3,9 ms contra 1,0 ms, sem alocação, e o ganho vale para todo quadro, inclusive em menus. A dark-explosion não tem limite e chega a 4,2 ms por instância. O rotate2d varre 512² duas vezes por golpe (+8,6 ms com 4 cleaves). Os telegrafos usam Math.hypot por pixel (418 contra 27 µs). O portal de rift vaza para sempre e o mundo é renderizado a 60 Hz atrás de menus opacos. Começar pelo overlay de perf (F3 ou ?perf=1) para medir cada passo.

### 9. Combate responsivo: buffer de input, feedback de recusa e os sons que faltam
**Impacto:** alto · **Esforço:** ~9 h · **Achados:** GF1, GF13, GF6, GF2, GF7, GF17, GF8, ANM1

Clicando no ritmo natural, 44–49% dos cliques somem: são 1,45 ataque/s contra 2,10 com um buffer de 180 ms. Uma skill em cooldown falha sem nenhum sinal. Catorze chamadas de som não tocam (skill 5 do Paladino e do Ranger, materiais). No pad, a mira volta para o cursor parado. Inimigos comuns morrem sem som e o teto do hitstop achata 25 das 44 chamadas. As cues novas reaproveitam sons que já estão na plinkfx (274 exportados, só 50 usados).

### 10. Pré-renderizar os efeitos em loop (monstros, auras, braseiros, pickups)
**Impacto:** muito alto · **Esforço:** ~14 h · **Achados:** PR1, PL3, PL4, PR12, PR8, PL10, AN19

drawFxEntry ocupa 73% do tempo de render na luta, e o flying-skull sozinho 38%. A luta pesada fica em 20–28 fps num M3 Pro e a sala de chefe em 41,8 fps com p99 de 50 ms; CPUs comuns ficam abaixo disso. No protótipo, os blits ficaram 7–53× mais rápidos. A ordem: primeiro cortar o glow grande de skull, ghost, slime e braseiro e medir; depois fazer o bake dos módulos com meta.loop, sem create, com ângulo 0 e recortados na bbox; por fim, o cache do herói orgânico.

### 11. Devolver risco ao combate e tirar as punições injustas
**Impacto:** alto · **Esforço:** ~15 h · **Achados:** EN1, EN3, EN4, EN8, GFM1, SK9, SK6, EN11, SK7, SK10

Andar em círculo zera o dano dos 7 tipos de inimigo, até no T3. Um ataque básico a cada 0,4 s impede o Skeleton de golpear, o spam de defesa dá parry permanente, o Cleric reflete tudo sem custo e o boss fica parado um terço da luta por causa de CC. Do outro lado, há punições injustas: o barrage cai fora do aviso, o Volatile explode sem aviso e levar um golpe queima a ultimate. A correção: mira com antecipação parcial e círculos que seguem o jogador por 60% do windup, imunidade a flinch, guardRearmCd, reflexo que custa Grace, resistência a CC para bosses, devolver CD e custo quando a skill é cancelada antes do efeito, e avisos de chão.

### 12. Herói animado com as poses que já existem
**Impacto:** alto · **Esforço:** ~17 h · **Achados:** AN2, AN10, AN9, AN8, AN3, AN6

As 46 trilhas poseAt com windup, golpe e recuperação não chegam ao herói. O ataque é uma senoide de 0,26 s, as 36 skills usam o mesmo 'cast' e não há pose de dano nem de morte. As diagonais aparecem em só 17% dos ângulos, o idle é estático, o walk segue o relógio de parede e o flash de dano usa a silhueta do rig. Começar pelo barato: 8 setores de direção iguais (0,75 h) e a respiração no idle (0,5 h). Depois ligar pose.sa/fx/fy ao renderer orgânico.

## Roteiro

### Ganhos rápidos (até 2 h cada)
- [ ] git init + .gitignore (dist/) + commit 'chore: baseline' + tag anotada v1.0.0 (AR1 passo 1) — 0,25 h
- [ ] node --check arquivo por arquivo no build.mjs (ARM1) — 0,5 h
- [ ] Trocar `x.fx.stop?.()` por `x.fx?.stop?.()` nas 5 expirações de status (PL1, SK1) — 0,25 h
- [ ] try/catch por fase no tick com rAF no finally + overlay de erro inline + boot().catch (PL2, AR2) — 1,5 h
- [ ] Tecla R e btn-respawn só com ?debug (EN2, WD01, WDM1, PG5, GF5, UXM1) — 1 h
- [ ] Remover o laço de worldFx do ramo de pausa (PS1, SK2) — 0,5 h
- [ ] Timers de evento dinâmico só avançam com player (PSM1) — 0,5 h
- [ ] blur → toggleMenu(true); visibilitychange silencia música e ambiente (PSM2, PS6) — 1 h
- [ ] Seleção de herói preserva proporção de HP e recurso e os cooldowns, bloqueada com herói morto ou com aggro (PG4, GF4, UX2) — 1 h
- [ ] Não descartar activeDraft/pendingDrafts na seleção e reabri-los depois (PGM2, GFM2) — 2 h
- [ ] Drafts pendentes no save + rede de segurança das maestrias 5/10 (PG1) — 1,5 h
- [ ] Troca de herói não vende gear de classe com mochila cheia (PGM1) — 1 h
- [ ] Confirmação no NEW RUN + cópia para _prev antes de apagar; Enter foca Continue (WD03, AR3) — 1,5 h
- [ ] opts.noSalvage em quest e Mystery Box (PG7) + confirmação em 2 cliques em Salvar/Fundir raro+ (UX6) — 2 h
- [ ] Remover o `* aoeRad` duplicado das 16 chamadas (SK5) — 1 h
- [ ] cooldownMult: 1 nos mods + dmgMult recalculado depois das posturas (SK11, PG11) + maxResource aplicado (PG10) — 1 h
- [ ] Baú de masmorra com player.id (PG18), Set de hitIds no Constellation (SK15), hasAffix no Swift (EN16) — 1 h
- [ ] Remover o fallback ORGANIC_HERO_IDS em blitPosed (AN1) — 0,5 h
- [ ] Gate do santuário com a regra do título e draft só no 1º clear (PG15, WD13) — 1 h
- [ ] Minions do summoner com XP e moedas ×0,15, sem coração/mana, 6 invocações (EN5) — 1 h
- [ ] Trocar o atalho 0.12*t do lendário por pesos (PG6) — 1,5 h
- [ ] Composite Uint32 local em renderer.js (PR3, PL5) — 1,5 h
- [ ] Math.sqrt + cosHalf + intervalo x por linha nos telegrafos (PR6) — 1 h
- [ ] Teto de dark-explosion 2 / small-explosion 4 em spawnWorldFx (PR2) — 2 h
- [ ] 1 hit-flash por monstro e orçamento de hit-spark por quadro (PR11, PLM1) — 1,5 h
- [ ] Portal de rift encerra com o evento (PS4) + mundo a ~15 Hz atrás de menus (PRM1) — 1 h
- [ ] Save sem gravação dupla + dirty com debounce de 1 s (PL8, PG22, PS11, AR17) — 1,5 h
- [ ] setText/setAttr com diff e classList.toggle no HUD (PS2, PL9, UX20, PS12) + remover spread do ctx (PS5) — 2 h
- [ ] 6 cues faltantes + warn único (GF6), cooldown por cue (GF17), cue 'error' (GF20) — 1,3 h
- [ ] Mira do pad não volta ao cursor parado (GF2) — 1 h
- [ ] Blink respeita cancelAt (SK10) e o dano devolve CD e custo antes do efeito (SK7) — 0,75 h
- [ ] guardRearmCd de 0,5–0,7 s para parry e reflexo (GFM1) — 1 h
- [ ] addHitstop com flag major até 0,14 s em boss kill, stagger e parry (GF8, ANM1) — 1 h
- [ ] Telegraph visível sobre pontes e espinhos (AN16) — 0,5 h
- [ ] Idle respira (AN9) + 8 setores iguais de direção (AN10) — 1,25 h
- [ ] Fast travel e mapa bloqueados com herói morto (WD14) + HUD sem dados do overworld na dungeon (WD10) — 1,5 h

### Próxima sprint (até 2 dias cada)
- [ ] Suíte node:test (upgrades, inventory, storage, link, smoke) + link check vm.SourceTextModule + dist atômico (AR1, AR11, AR14) — 5,5 h
- [ ] Draft modal pausado, centralizado, com atalhos 1/2/3 e maestria nomeando a skill (UX3, UX16) — 3 h
- [ ] Escala de UI --ui, piso de 11px e descrições de skill em 2 linhas com title (UX8) — 3 h
- [ ] Navegação de menus por teclado e pad: foco nativo, D-pad/A/B nos modais (UX10, UX4, GF3) — 12 h
- [ ] Save robusto: _bak, falha visível, xpToNext no restore, bonuses reidratados do template com rollMult (PG3, AR16, PG17) — 4 h
- [ ] Whitelists de save e regras derivadas de src/game/rules.js (AR4, AR6) — 6 h
- [ ] Buffer de input de 150–180 ms + ataque ao segurar + flashSlot/'deny' (GF1, GF13) — 4,5 h
- [ ] Antecipação parcial de mira, círculos que seguem 60% do windup e fim do hit-lock (EN1, EN3) — 6 h
- [ ] Avisos de chão: barrage mira targetWx e Volatile com 0,8 s de aviso (EN4, EN8) — 4 h
- [ ] CC de boss com ×0,5, 3 s de imunidade e super armor ≥70% + reflexo do Cleric custando Grace (EN11, SK6, SK9) — 2,5 h
- [ ] Mobilidade respeita paredes e alcance: subpassos no leap/dash e maxRange no cursor (SK8, SKM1) — 3,5 h
- [ ] Rebalance com sim_skills.mjs: DoT escala (SK4, PG12) → nerf do Necro (SK3) → Knight (SK14) → outliers (SK13) → maestrias (SK12) — 11 h
- [ ] Render: rotate2d com retângulo sujo (PR4, PL6), tint por LUT no composite (PR10, PR17), overlay de perf (PR5, PL13) — 6 h
- [ ] Bake dos efeitos em loop depois de cortar o glow grande (PL3, PL4, PR1, PR12) — 14 h
- [ ] Economia: recompensa por zona (PG8), ferreiro ×1,62 (PG13), mitigação decrescente (PG14), carta 'Treinamento' + stacks visíveis (PG9), alquimista (PG20), crit ×1,5 (PG21) — 7,5 h
- [ ] Risco real: fogueira e fast travel sem cura em combate (WD02), penalidade leve de morte (WDM2), tier destacado no NEW RUN (PG16) — 6,5 h
- [ ] Monstros presos no leash (WD05) + HP com levelScale aplicado duas vezes (EN13) — 4 h
- [ ] Áudio: sliders salvos (GF10), shakeScale (GF11), duck nos menus e música de boss (GF12), cue de telegraph (GF14) — 9 h
- [ ] Morte com peso: dano/morte do herói, morte de monstro e tela de morte (AN3, AN12, UX13) — 8 h
- [ ] Golpe inimigo com quadros intermediários e flash na pose certa (AN11, ANM2, AN13, AN7) — 7,5 h
- [ ] HUD e minimapa: terreno em cache por versão (PR13, PS3), snapshot leve (PS9, AR19), fogueiras e objetivos de dungeon (WD18, WD11) — 9 h
- [ ] Remover o modo arena e o código morto depois do smoke test (AR10, EN18, WD20) — 3 h

### Estrutural (vários dias)
- [ ] Herói com as poses autoradas: pose.sa/fx/fy, animMode 'melee', walkClock, máscara orgânica para flash e blink, cache do grid (AN2, AN8, AN6, AN19, PR8, PL10) — ~20 h
- [ ] skills.js em tabela de despacho por herói, números em HEROES/MASTERY_BRANCHES e simulador como teste de regressão (SK19, AR9, AR18) — ~24 h
- [ ] Contratos explícitos: modalStack, createCombatCtx com @ts-check, healPlayer/addGold, imports estáticos no hud.js (AR13, AR7, AR8, AR5, ARM2) — ~12 h
- [ ] IA: flow-field BFS, linha de visão em dungeon, padrões exclusivos da fase 2 dos bosses (EN6, ENM1, EN10) — ~12 h
- [ ] Dungeons com identidade e rejogáveis: layouts novos, mecânica própria, ondas por sala, mais tipos, Torment (WD12, WD17, EN12, WD08) — ~17 h
- [ ] Campanha com ritmo: portão na Bridge 2, XP e levelRange reconciliados, quests e minibosses em Dunes/Mire, bounty repetível (WD07, WD06, WD09, PG19) — ~20 h
- [ ] Coerência visual: bosses 2×, rim na dungeon, densidade 1:1, ink unificado, upscale inteiro (AN4, AN15, AN14, AN21, AN5, PR16) — ~15 h
- [ ] Texto e orientação: tudo em pt-BR, onboarding de primeira execução, mapa-múndi útil, textos internos fora (UX11, UX12, UX15, UX18) — ~9,5 h

## Causas que se repetem

### O estado de pausa e de modal não tem um dono
Cinco analistas acharam a mesma causa raiz. O jogo decide entre 'pausado' e 'jogando' com 7 variáveis modeBefore* copiadas (AR13) e um ramo `mode !== 'playing'` que continua atualizando worldFx e timers de evento. A seleção de herói faz o papel de pausa e de reset. Os drafts ficam fora do save. O resultado são zonas que causam dano e curam na pausa, eventos que expiram no mapa, cura total ao reconfirmar o herói, drafts e maestrias perdidos, um draft que não pausa e o fast travel com o herói morto. As correções pontuais (ações 3 e 4) resolvem agora, e o modalStack (AR13) evita que o problema volte a cada modal novo.

_Achados: AR13, PS1, SK2, PSM1, PSM2, UX3, PG4, GF4, UX2, PGM2, GFM2, PG1, WD14_

### Perda silenciosa de progresso
Em vários pontos o jogo destrói trabalho do jogador sem perguntar nem avisar. NEW RUN apaga o save, save corrompido ou quota estourada viram 'sem save', o setItem falha calado, recompensas e gear são vendidos com a mochila cheia, Salvar destrói um lendário com 1 clique, a tecla R apaga o loot do chão e o estado da dungeon some no reload. As whitelists duplicadas descartam campos novos em silêncio e o save não tem migração. O padrão de correção é sempre o mesmo e é barato: confirmar, guardar backup e mostrar a falha.

_Achados: PG1, PG3, WD03, AR3, AR16, PG7, PGM1, UX6, WD04, AR4, PG17, UXM1_

### Recalcular a cada quadro o que não mudou
O mesmo antipadrão aparece no render, no DOM e no I/O. Shaders pixelfx de corpos e auras são idênticos a 60 Hz mas autorados a 30 fps. O gear e o herói orgânico são reconstruídos com Map, Set e strings. O skeleton não tem cache. O HUD reescreve 66 mutações por quadro com o mesmo valor, o minimapa reenvia o terreno estático, o mundo é renderizado atrás de menus opacos e o save é gravado em dobro. O projeto já tem o remédio: posed() em cache custa 1,5 µs contra 213 µs, além do PILLAR_CACHE e do `if (el.textContent !== x)`. Basta estender esse padrão.

_Achados: PR1, PL3, PL4, PR7, PR8, AN19, PR14, PS2, PL9, PS3, PR13, PRM1, PS11_

### Números espalhados e cópias que divergem
Os números de balanço estão embutidos em closures: são ~1.395 literais só em updatePlayerAction, e as regras de stance (×6) e de Torment (×7) estão copiadas. O hud.js tem cópias dos dados com 83 de 148 campos já diferentes. Daí saem os bugs de copiar e colar (AoE em dobro, Constellation triplicado), os modificadores mortos (cooldownMult NaN, maxResource descartado, DoT que não escala) e a impossibilidade de testar o balanço. O simulador de rotação já existe no scratchpad. Mover os números para tabelas permite usá-lo como teste de regressão.

_Achados: SK19, AR18, AR5, AR6, SK5, SK15, SK11, PG11, PG10, SK4, PG12_

### Risco zero e punições injustas ao mesmo tempo
A dificuldade é oca. Andar em círculo anula todos os inimigos, o hit-stun e o CC travam bosses e melee, o parry pode ser spammado, o reflexo do Cleric é grátis, o summoner é farm infinito, fogueira, troca de herói e morte curam de graça e a mitigação aditiva deixa o T3 sem ameaça. Ao mesmo tempo, o jogador toma dano que não pode ler: barrage fora do aviso, explosão do Volatile sem aviso, hitbox maior que o telegraph, círculos atravessando paredes e ultimate queimada por um golpe. As duas metades precisam ser corrigidas juntas para o combate ficar justo.

_Achados: EN1, EN3, SK6, EN11, GFM1, SK9, EN5, WD02, WDM2, PG14, EN4, EN8, EN9, ENM1, SK7_

### O retorno do que acontece não chega ao jogador
Comandos somem sem som nem pulso no slot (até 49% dos cliques). Faltam cues de skill e de coleta, a morte do inimigo não tem som nem animação, 12 de 13 telegraphs não têm aviso sonoro e o hitstop achata os golpes pesados. O herói não mostra windup, golpe, dano nem morte, o Lich Form não muda nada na tela e as mensagens de erro ficam atrás dos modais. São camadas de feedback que já existem no código (poses, sons da plinkfx, hitstop graduado) e só não estão ligadas.

_Achados: GF1, GF13, GF6, GF7, GF14, GF8, ANM1, AN2, AN3, AN12, AN13, AN20, UX9_

### Erros invisíveis e nenhuma rede de segurança
Não há git, testes, instrumentação de performance nem relato de erros. O build diz OK com erro de sintaxe e deixa passar named exports quebrados. Uma exceção no tick congela tudo e um PNG faltando derruba todos os assets sem aviso. É isso que torna perigoso cada item das outras categorias, porque qualquer refatoração é feita às cegas. Por isso a primeira ação é a rede de segurança (git, testes, build que checa) e o overlay de perf vem antes de otimizar.

_Achados: AR1, ARM1, AR11, PL2, AR2, AR12, AR16, PR5, PL13_

## Recomendações em conflito e como resolver

- Bake de efeitos: PR1 pede cache a 30 fps com chave meta + seed + frameIdx; PL3 pede 12–15 fps, só 1–2 seeds, bbox real e cortar o glow antes. Resolução: primeiro o corte de glow do PL3, que é barato e é medido com o overlay. Depois o bake a 30 fps do PR1, porque 12–15 fps muda a animação autorada. Do PL3, ficam o limite de 1–2 seeds por módulo com offset de tempo por instância (a memória vai de 1,7 a 10 MB por variante) e o recorte na bbox real, ponto em que os dois concordam.
- Tecla R: EN2, WD01 e WDM1 pedem deixá-la só em debug; PG5 propõe cooldown de 90 s; GF5 e UXM1 propõem segurar 1 s e preservar o loot. Resolução: só em debug. É o menor diff e fecha de uma vez o farm, a fuga, o reset do boss e o loot apagado. Se a tecla voltar um dia, seguir as regras do EN2: só no overworld, sem aggro, respeitando _campCooldowns e sem limpar pickups.
- Hitstop: ANM1 propõe comprimir globalmente com teto de 0,12–0,14; GF8 propõe manter 0,065 nos hits comuns com uma flag major; AN12 pede 0,15 na morte do boss. Resolução: a flag major do GF8 (teto de 0,14 em boss kill, stagger e parry). Ela preserva o ritmo dos hits comuns e cobre o AN12. Alinhar a duração do rumble ao valor efetivo.
- CC de boss: SK6 propõe frozen→chilled ou ×0,3, stun ×0,3 e 5 s de imunidade; EN11 propõe ×0,5, 3 s, super armor com telegraph ≥70% e aiCooldown reposto. Resolução: a estrutura do EN11, que cobre o retorno imediato do boss e o SK6 não cobre, com ×0,5 e 3 s como ponto de partida, afinado depois no simulador. O dano da Frost Nova só sobe depois disso (SK13).
- Clock do herói para o cache: PR8 diz quantizar a 30 Hz (o verificador ajustou de 12 para 30); AN19 e PL10 usam 12 fps. Resolução: 30 Hz como padrão. 12 fps só nas poses vindas de poseAt, que já seguram a 12 fps. Fazer o AN8 (relógio do jogo no lugar do relógio de parede) antes de cachear.
- Cache do minimapa: PS3 propõe invalidar pela identidade do array minimapColors; PR13 propõe um contador de versão. Resolução: o PR13. dungeons.js:1224/1260 escreve no mesmo array, então a identidade nunca muda e o cache ficaria desatualizado.
- Lendários com roll versus migração de save: PG6 sugere rolls de ±15%, enquanto PG17 e PG10 reconstroem os bonuses a partir do template no load, o que apagaria o roll. Resolução: guardar item.rollMult e reaplicá-lo na reconstrução. Fazer o PG17 antes de introduzir os rolls.
- Curva de XP: WD06 propõe achatar a curva ou reetiquetar as faixas; PG8 propõe bônus de XP por zona; EN13 corrige o HP com levelScale aplicado duas vezes. Fazer os três juntos corrigiria o mesmo desvio em dobro. Resolução: primeiro o EN13 (é bug), depois o PG8, medir de novo com metrics.mjs e só então mexer na curva ou nos rótulos.
- Geografia: WD07 cita trocar as faixas de Storm e Frostwatch ou pôr um portão na Bridge 2. Resolução: o portão (aberto após crypt_courtyard ou no Nv. 10). A troca mexe em bosses, na quest 'conqueror', em materiais e em levelScale, e o próprio verificador a marcou como de alto risco.
- Draft no pad: GF3 propõe segurar View ou LB e escolher com X/Y/B; UX3 propõe pausar o draft e usar 1/2/3, D-pad e A. Resolução: o UX3. Com o draft pausado, o D-pad e o A não colidem com o combate, e o mesmo helper de foco serve a todos os modais (UX4, UX10).
- Escala do herói: AN5 sobe o worldScale para 0,86–0,95; AN14 e AN19 pedem desenhar na resolução final, com escala 1. Resolução: adiar o AN5, que acrescenta mais uma densidade não inteira, e resolver o tamanho do herói junto com o trabalho de animação e cache (AN2, AN19).

## O que a auditoria não cobriu (crítico de cobertura)

## Lacunas da auditoria (por prioridade)

**1. Não houve uma busca sistemática por crashes. O único crash fatal apareceu por acaso.**
Por que importa: o PL2/AR2 mostra que qualquer exceção no `tick()` congela o jogo para sempre. Mesmo assim, o PL1/SK1 (`poisoned` com `fx: null`) só foi achado durante uma medição ao vivo. Ninguém rodou todas as skills, maestrias e upgrades atrás de outras exceções. Há vários `.fx.update(dt)` sem `?.`: `src/game/heroes.js:1325`, `src/game/monsters.js:1946`, `1951`, `2180`, `src/world/overworld.js:2105`, `src/world/dungeons.js:1118` e `src/main.js:1778`. Além do `poisoned`, mais três status nascem com `fx: null`: `cursed` e `blighted` em `monsters.js:2222-2224` e `searing` em `skills.js:860`.
Checagem: usar o agent-browser headless com uma sessão própria e registrar `addEventListener('error')` e `unhandledrejection` num contador global. Rodar um autoplay roteirizado para cada um dos 6 heróis, de 5 a 10 minutos cada. Ele deve conjurar todas as skills, forçar a escolha de cada upgrade e maestria (o pool inteiro), entrar nas 3 dungeons e no boss rush e ativar Torment III. Relatar quantas exceções houve e as stack traces. Em paralelo, confirmar que nenhum push em `fxList`, `worldFx` ou `pickups` recebe `fx` nulo.

**2. O orçamento de frame não foi medido a 120/144 Hz nem numa CPU mais fraca.**
Por que importa: o loop é `requestAnimationFrame` sem limite de FPS (`main.js:1855`). Num MacBook com ProMotion ou num monitor gamer, o renderer, que roda inteiro na CPU, desenha 2× mais quadros com orçamento de 8,3 ms. Só o `composite()` já gasta 3–4 ms (PR3/PL5). Além disso, o `dt` é limitado em 0,05 (`main.js:1703`), então abaixo de 20 fps o jogo entra em câmera lenta em vez de pular quadros. Nenhum achado cita a taxa de atualização nem testa hardware abaixo do Mac de desenvolvimento.
Checagem: (a) medir a taxa real do rAF no display do usuário com um contador de quadros por 1 s. (b) Fazer um trace de performance da luta pesada do PR5 com throttle de CPU de 4× e de 6×, anotando a média, o p95 e quantos frames batem no clamp de 0,05. (c) Comparar os custos já medidos com 8,3 ms. Daí sai a decisão sobre limitar a 60 fps ou usar timestep fixo.

**3. Ninguém fez um teste de sessão longa (soak).**
Por que importa: vários achados descrevem crescimento sem limite: PS4 (portal fica para sempre), PSM3 (pickups nunca expiram), PLM1 (FX de impacto sem teto), PR9/AN18 (cache do rig zera a cada 6.000 entradas) e PS11/PL8 (gravações a cada 3 s). As medições foram curtas, e nada mostra a tendência em 30–60 minutos: heap, frame time, aquecimento do notebook.
Checagem: autoplay headless de 30 minutos numa zona densa, com eventos de rift ligados. A cada 60 s, amostrar `performance.memory.usedJSHeapSize`, `worldFx.length`, `pickups.length`, a soma de `m.fxList.length`, o tamanho do cache de poses e o frame time médio e p95. Tirar heap snapshots aos 0, 15 e 30 minutos e comparar os retentores.

**4. Ninguém testou duas abas abertas ao mesmo tempo: os saves se sobrescrevem e dá para duplicar itens do stash.**
Por que importa: não existe listener do evento `storage` nem `BroadcastChannel` em `src/`. O stash da conta (`genesis_rpg_stash_v1`) e o run save (`genesis_rpg_run_save_v1`, gravado a cada 3 s) seguem a regra "o último que grava ganha". Duas abas apagam o progresso uma da outra, e mover um item do stash nas duas abas o duplica. Os achados de save (PG3, PG17, AR4) só cobrem corrupção, quota e versão.
Checagem: abrir duas abas na mesma origem. Na aba A, tirar um item lendário do stash para a mochila. Na aba B, que ainda tem o stash antigo, fazer o mesmo. Esperar 3 s, recarregar e contar as cópias. Depois jogar 1 minuto na A, voltar à B e ver qual progresso sobrevive no reload.

**5. O balanceamento só mediu dano. Sobrevivência por herói e companions ficaram de fora.**
Por que importa: SK3, SK13 e SK14 são simulações de DPS. Ninguém mediu dano recebido, EHP, cura própria, bloqueio ou parry por herói contra um pack padrão ou um boss. É isso que define se o Knight, o mais fraco em DPS, compensa na defesa, e o quanto o GFM1/SK9 (parry grátis) quebra Cleric e Paladin. Os companions (`skills.js:976-1075`) só foram vistos em performance (PR19) e em divergência do design (SK20). O efeito real deles é de 2 de dano ou 4 de HP/recurso a cada ~14 s, e o corvo soma +1 s em todos os DoTs a cada ataque. Ninguém avaliou se eles importam.
Checagem: simulação headless de 60 s para cada herói, nos níveis 5, 10 e 20 e nos tiers T0 e T3, contra o pack padrão de cada região e contra um boss, com input fixo (andar em círculos e atacar). Medir o dano recebido, a cura, o tempo até morrer e a contribuição do companion.

**6. Nada foi testado fora do Chrome, e o gamepad fora do padrão Xbox também não.**
Por que importa: os números de performance e de áudio parecem vir todos do Chrome. Firefox e Safari no desktop se comportam diferente em `putImageData`/`Uint8ClampedArray` (o caminho do PR3/PL5), no desbloqueio do `AudioContext` e no mapping do gamepad. Em `gamepad.js:77-80`, um controle sem mapping `standard` é aceito como fallback, mas os binds usam os índices do Xbox. Um DualSense no Firefox do macOS provavelmente fica com os botões trocados.
Checagem: rodar no Playwright, em `firefox` e `webkit`, o boot e 60 s de luta roteirizada, registrando erros de console, frame time médio e p95 e se o áudio toca. Com um DualSense conectado, ler `navigator.getGamepads()[i].mapping` no Firefox e no Safari e conferir se o A/X dispara a ação certa.

**7. Ninguém cronometrou a primeira sessão com um perfil limpo.**
Por que importa: WD06, WD07, PG13 e UX12 falam de ritmo e onboarding, mas parecem estáticos ou simulados. Ninguém mediu o caminho real de um jogador novo: quanto tempo até o primeiro level-up, o primeiro item, a primeira morte, o L5 (primeira maestria) e a primeira dungeon.
Checagem: rodar o agent-browser headless numa sessão nova (localStorage vazio) e jogar ou fazer autoplay dos primeiros 15 minutos. Registrar o timestamp de cada marco e onde o jogador ficou parado sem saber o que fazer. Comparar com a curva de XP de `upgrades.js`.

**8. Os 3 modelos visuais do herói nunca foram comparados entre si.**
Por que importa: `hd_tactics`, `snes_compact` e `tiny_sturdy` aparecem 32 vezes no `hud.js` e a escolha fica salva em `genesis_rpg_hero_visual_styles_v1`, mas os achados AN2, AN5, AN8, AN9, AN10 e PR8 tratam o `organicSprites.js` como um sprite só. Ninguém disse qual modelo foi medido, se a escala e a legibilidade (AN5, AN15) valem para os 3, nem quanto cada um custa.
Checagem: gerar uma folha de contato com 6 heróis × 3 modelos × 8 direções × (idle, walk, ataque, cast) ao lado de um mob comum e de um prop. Medir em microssegundos o custo de desenho por modelo, como foi feito no PR7.

**9. Faltam opções de acessibilidade além de áudio e shake.**
Por que importa: só existem binds de mouse e gamepad (`storage.js:2-3`). O teclado não pode ser remapeado. Não há modo para daltônicos nos telegraphs, nas auras de elite nem para separar os projéteis inimigos dos do jogador (SK16 usa a mesma paleta), e não há redução de movimento. GF10 e GF11 cobrem só volume e shake.
Checagem: passar screenshots de telegraphs (os 13 tipos de ataque), auras de elite e projéteis por uma simulação de deuteranopia e protanopia e listar os pares que ficam indistinguíveis. Confirmar com grep que nenhuma tecla de ação passa por um mapa configurável.

**10. Os sprites não têm licença nem créditos registrados.**
Por que importa: `vendor/pixelfx` e `vendor/plinkfx` trazem LICENSE, mas `assets/tiny-swords/` e `assets/dungeon/` não têm LICENSE, CREDITS nem campo de origem no `assets/manifest.json`. Isso importa se o jogo for publicado ou distribuído: o build copia tudo para `dist/`.
Checagem: identificar a origem de cada PNG (o Tiny Swords parece ser do Pixel Frog; a fonte do tileset de dungeon 16px é desconhecida), ler a licença de cada pacote (uso comercial, redistribuição, crédito obrigatório) e conferir se `dist/` embarca algo que a licença proíbe redistribuir.

Não verifiquei se as medições da auditoria rodaram mesmo só no Chrome e a 60 Hz: os itens 2 e 6 partem do fato de que nenhum achado diz o contrário.
