# 🍄 Bosque dos Esporos — Fazenda de Fungos

Um jogo web de gerenciamento e aventura ambientado em uma **floresta secreta**, onde você administra a fazenda de fungos de um **gnomo autônomo** que vive na Aldeia dos Gnomos. Você não controla o movimento do personagem — apenas gerencia plantações, alquimia, pedidos, pets e descidas ao Poço enquanto assiste o gnomo caminhar pela vila executando cada tarefa.

---

## ✨ Principais Mecânicas

### 🌱 Fazenda de Fungos em Tempo Real
- **Cultivo unificado**: cada fungo plantado gera **2 fungos** ao ser colhido.
- **Crescimento em tempo real** (continua progredindo mesmo com a aba fechada via `localStorage`):
  - **Cogumelo-Brilho**: 1 min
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
- **Resgate no Balde vs. Derrota**: peça socorro (`🪣 Balde`) para sair mantendo **100% do loot**; se cair em combate, retorna à superfície perdendo **20% do loot**.
- **Status & Habilidades**: melhore *Vitalidade*, *Potência do Cachimbo*, *Defesa de Musgo* e *Fôlego* com ouro, e aprenda habilidades do cachimbo (*Anel de Fumaça*, *Brasa do Cachimbo*, *Névoa Protetora* e *Sopro de Esporos*) com Pontos de Habilidade. Fora do poço, fume o cachimbo para recuperar vida.

### 🐾 Companheiros Animais & Incubadora
- Chefes a partir do **Andar 20** podem dropar **Ovos de Pet** (`100%` na primeira vez, `5%` depois).
- **6 Ranks** (`D`, `C`, `B`, `A`, `S`, `SS`) com tempo de incubação de **2h a 12h** (+2h por rank).
- **Incubadora** comprável com **2 espaços fixos**. Pets equipados concedem bônus diretos de **ATQ** e **HP**.

### 📜 Pedidos de Criaturas
- Criaturas da floresta (*Coruja Mercadora*, *Sapo Alquimista*, *Texugo Fumeiro*, *Fada das Raízes*, *Goblin Colecionador* e *Elfo Errante*) enviam pedidos com recompensas em **ouro**, **fungos** e **buffs temporários**.

---

## 🚀 Como Executar Localmente

O projeto é construído com **HTML5, Vanilla CSS e JavaScript (ES Modules)**, sem necessidade de build ou dependências externas.

```bash
# Clone o repositório
git clone https://github.com/MateusKrelling/fazenda-de-fungos.git
cd fazenda-de-fungos

# Inicie um servidor HTTP local (ex.: Python)
python3 -m http.server 4173
```

Depois, abra `http://localhost:4173` no navegador.

---

## 📁 Estrutura do Projeto

```text
├── index.html      # Estrutura da viewport, HUD flutuante, dock de menus e modais
├── styles.css      # Design system da floresta secreta (glassmorphism e tema escuro)
└── js/
    ├── data.js     # Catálogo de fungos, receitas, habilidades, inimigos e pets
    ├── state.js    # Estado do jogo, salvamento local, buffs e cálculos de status
    ├── world.js    # Engine Canvas 2D da Aldeia dos Gnomos, câmera e NPCs
    ├── dungeon.js  # Exploração visual da Masmorra do Poço, chefes, baús e balde
    ├── mortar.js   # Animação interativa do Pilão & Almofariz para maceração
    ├── ui.js       # Renderização dos menus com toggle e HUD
    └── main.js     # Loop principal, fila de tarefas do gnomo e ações
```
