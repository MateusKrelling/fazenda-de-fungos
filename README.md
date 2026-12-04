# 🍄 Bosque dos Esporos — Fazenda de Fungos

Um jogo web de gerenciamento e aventura ambientado em uma **floresta secreta**, onde você administra a fazenda de fungos de um **gnomo autônomo** que vive na Aldeia dos Gnomos. Você não controla o movimento do personagem — apenas gerencia plantações, alquimia, pedidos, pets e descidas ao Poço enquanto assiste o gnomo caminhar pela vila executando cada tarefa.

> **Descrição sugerida para o GitHub**: Jogo web idle/gestão de uma fazenda mágica de fungos em HTML5, CSS e JS puro — com gnomo autônomo, alquimia no pilão, masmorra do poço e pets.
> **Tópicos sugeridos**: `game`, `html5-canvas`, `vanilla-js`, `idle-game`, `farming-game`, `es-modules`, `no-build`

---

## ✨ Principais Mecânicas

### 🌱 Fazenda de Fungos em Tempo Real
- **Cultivo unificado**: cada fungo plantado gera **2 fungos** ao ser colhido.
- **Crescimento em tempo real** (continua progredindo mesmo com a aba fechada via `localStorage`):
  - **Cogumelo-Brilho**: 3 min
  - **Chapéu-de-Musgo**: 5 min
  - **Esporo-Rubro**: 10 min
  - **Fungo-Lunar**, **Névoa-Dourada** e **Cogumelo-Sombra**: espécies raras obtidas nos baús do Poço.
- Até **9 canteiros** desbloqueáveis e opção de **Auto-colheita**.

### 🏡 Mapa Amplo da Aldeia dos Gnomos
- Cenário panorâmico interativo (`2600×1650`) com **arrastar (pan)**, **zoom** e botão de centralizar no gnomo.
- **Praça Central** ornamentada com lanternas mágicas, bancos e o **Poço da Masmorra** no centro da vila.
- **Mercado & Pedidos** na fronteira leste da aldeia, após cruzar o riacho pelas pontes.
- **Plantações e casinhas de NPCs** (*Vovô Bramble*, *Tia Lumi*, *Mestre Pipoca* e *Anciões*) com gnomos vizinhos passeando pela vila.

### ⚗️ Alquimia, Chás Especiais & Ervas de Cachimbo
- **21 receitas** divididas em **Poções**, **Chás Especiais** e **Ervas de Fumo para Cachimbo**.
- **Progressão de receitas**: comece com *Fumo-Fúngico*, *Poção de Cura Pequena* (30% HP) e *Chá Inicial de Musgo*; desbloqueie novas receitas comprando pergaminhos no Mercado e encontre **Receitas Lendárias** nos baús do Poço (`2,5%` de chance).
- **Maceração no Pilão**: clique ou segure para mexer o pilão (`5%` por clique / `12,5%/s`) antes de enviar a mistura ao caldeirão.
- **Espaços de preparo & Fila**: comece com **2 espaços** simultâneos (expansível até **10**), com fila automática de espera.

### 🕳️ Masmorra do Poço & Status do Gnomo
- **Exploração visual por andar**: o gnomo caminha pela câmara subterrânea derrotando **9 a 12 criaturas** por andar (ou **6 criaturas + 1 Chefe de Andar** a cada 5 andares) usando seu **cachimbo mágico** como arma.
- **Baús do Tesouro a cada 3 andares**: concedem **2 a 5 fungos**, **50 a 100 moedas**, itens das sombras e chance de receitas lendárias.
- **Poções automáticas**: usa *Poção de Cura Pequena* automaticamente sempre que a vida chega a `≤ 30%`.
- **Resgate no Balde vs. Derrota**: peça socorro (`🪣 Balde`) para sair mantendo **100% do loot**; se cair em combate (ou fechar a aba durante a descida), retorna à superfície mantendo **80% do loot**.
- **Status & Habilidades**: melhore *Vitalidade*, *Potência do Cachimbo*, *Defesa de Musgo* e *Fôlego* com ouro, e aprenda habilidades do cachimbo (*Anel de Fumaça*, *Brasa do Cachimbo*, *Névoa Protetora* e *Sopro de Esporos*) com Pontos de Habilidade. Fora do poço, fume o cachimbo para recuperar vida.

### 🐾 Companheiros Animais & Incubadora
- Chefes a partir do **Andar 20** podem dropar **Ovos de Pet** (`100%` na primeira vez, `5%` depois).
- **6 Ranks** (`D`, `C`, `B`, `A`, `S`, `SS`) com tempo de incubação de **2h a 12h** (+2h por rank).
- **Incubadora** comprável com **2 espaços fixos**. Pets equipados concedem bônus diretos de **ATQ** e **HP**.

### 📜 Pedidos de Criaturas
- Criaturas da floresta (*Coruja Mercadora*, *Sapo Alquimista*, *Texugo Fumeiro*, *Fada das Raízes*, *Goblin Colecionador* e *Elfo Errante*) enviam pedidos com recompensas em **ouro**, **fungos** e **buffs temporários**.

---

## 💾 Salvar, Exportar e Importar Progresso

- O progresso é salvo automaticamente no `localStorage` a cada 15s, ao trocar de aba (`visibilitychange`) e ao sair da página (`pagehide`).
- No botão **⚙️ Configurações**, você pode:
  - **Salvar agora** manualmente.
  - **Exportar save** para um arquivo `.json` com data/hora.
  - **Importar save** (validado e migrado automaticamente antes de substituir o estado atual).
  - **Reiniciar fazenda** (com modal de confirmação e opção de exportar antes).
- Caso um save salvo esteja corrompido, uma cópia bruta é preservada na chave `bosque_dos_esporos_save_corrupt_backup`.

---

## 🚀 Como Executar Localmente

O jogo roda em **HTML5, Vanilla CSS e JavaScript (ES Modules)**, **sem etapa de build e sem dependências em runtime**.

```bash
git clone https://github.com/MateusKrelling/fazenda-de-fungos.git
cd fazenda-de-fungos
python3 -m http.server 4173
```

Abra `http://localhost:4173` no navegador.

---

## 🌐 Publicação no GitHub Pages

1. Acesse o repositório no GitHub e vá em **Settings → Pages**.
2. Em **Build and deployment**, selecione **Deploy from a branch**.
3. Escolha a branch **`main`** e a pasta **`/ (root)`**, depois clique em **Save**.
4. Em poucos instantes o jogo ficará disponível em `https://<usuario>.github.io/fazenda-de-fungos/`.

---

## 🛠️ Desenvolvimento

As ferramentas de desenvolvimento (ESLint e testes com `node:test`) não afetam o runtime do navegador:

```bash
npm install     # instala apenas o ESLint como devDependency
npm test        # executa a suíte nativa node:test em tests/
npm run lint    # verifica o código com ESLint (flat config)
```

### Política de `schemaVersion` e Migrações
- O estado salvo inclui `schemaVersion` (atualmente `2`).
- Ao carregar saves antigos (sem `schemaVersion`, tratados como v1), o pipeline `MIGRATIONS` em `js/state.js` aplica as migrações em sequência e sanitiza todos os campos antes de entregar o estado ao jogo.
- Novas alterações incompatíveis de estrutura devem incrementar `CURRENT_SCHEMA_VERSION` em `js/config.js`, adicionar a função correspondente em `MIGRATIONS` e incluir uma fixture em `tests/fixtures/`.

---

## 📁 Estrutura do Projeto

```text
├── index.html                   # Viewport, HUD flutuante, dock de menus e modais
├── styles.css                   # Design system da floresta secreta com fallbacks offline
├── package.json                 # Scripts de teste (node:test) e lint (ESLint)
├── eslint.config.js             # Configuração flat do ESLint
├── .github/workflows/ci.yml     # CI rodando lint e testes em push/PR
├── js/
│   ├── config.js                # Constantes nomeadas de jogo e persistência
│   ├── data.js                  # Catálogo de fungos, receitas, habilidades, inimigos e pets
│   ├── state.js                 # Estado, migrações v1->v2, sanitização e settleExpedition
│   ├── world.js                 # Orquestrador do Canvas 2D da Aldeia dos Gnomos
│   ├── world/
│   │   ├── camera.js            # Pan, zoom e clamp da câmera
│   │   ├── npcs.js              # Casas, plantações vizinhas e NPCs autônomos
│   │   ├── tasks.js             # Movimentação e fila de tarefas do gnomo
│   │   └── scenery.js           # Renderização do cenário, praça, poço e personagens
│   ├── dungeon.js               # Masmorra do Poço ao vivo, chefes, baús e balde
│   ├── mortar.js                # Animação interativa do Pilão & Almofariz
│   ├── ui.js                    # Menus com toggle, delegação de eventos e updatePanelLive
│   ├── main.js                  # Loop principal, eventos e ações
│   └── utils/
│       └── html.js              # escapeHtml e template tag segura para HTML
└── tests/
    ├── game.test.js             # Testes automatizados (state, dados, migrações, orders)
    └── fixtures/                # Saves antigos e inválidos para testes de compatibilidade
```
