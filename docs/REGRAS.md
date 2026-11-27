# Regras Fixas do Projeto — SannMundo

Este documento define a arquitetura, os pilares de design e as regras imutáveis do **SannMundo**, um MMORPG 2.5D para navegador. Toda alteração de código ou adição de funcionalidade deve respeitar integralmente estas diretrizes.

---

## 1. Stack Tecnológica e Padrões de Código

- **Stack Principal:** Vite + React + TypeScript + Three.js.
- **Câmera:** Câmera **ortográfica isométrica fixa** (sem rotação livre pelo jogador, mantendo enquadramento e ângulo constantes).
- **Organização de Código:**
  - Código estritamente modular e desacoplado.
  - Arquivos pequenos e focados em uma única responsabilidade.
  - Comentários e documentação interna escritos em **português**, explicando decisões não óbvias.

---

## 2. Direção Visual 2.5D (Estilo Ragnarok)

- **Cenário 3D Low-Poly:** Construído em Three.js com texturas pixel art configuradas obrigatoriamente com `THREE.NearestFilter` (tanto `magFilter` quanto `minFilter`, sem mipmaps borrados) para manter pixels nítidos.
- **Personagens 2D Billboard:** Sprites de **64x96 px** renderizados como billboards orientados para a câmera.
- **Sistema Paper Doll de 6 Camadas Sincronizadas:**
  1. **Camada 1:** Capa / Mochila
  2. **Camada 2:** Corpo Base
  3. **Camada 3:** Armadura
  4. **Camada 4:** Cabeça / Elmo
  5. **Camada 5:** Mão Secundária
  6. **Camada 6:** Mão Principal
- **Direções:** **5 direções espelhadas** (Sul, Sudeste, Leste, Nordeste, Norte), que por espelhamento horizontal cobrem todas as **8 direções** do mundo isométrico. Todas as 6 camadas devem compartilhar exatamente o mesmo frame e direção a cada instante.

---

## 3. Progressão Cadenciada (Números Pequenos)

- **Nível Inicial:** Todos os personagens começam no **Lv 0**.
- **Taxa de Ganho de XP:**
  - **Ativo:** `1 min Ativo = +1 XP`
  - **AFK:** `2 min AFK = +1 XP`
- **Curva Inicial:** `Lv 0 -> Lv 1` exige **240 XP** (equivalente a **4 horas ativo** ou **8 horas AFK**).
- **XP Geral do Personagem:** Alimentado na proporção **1:1** pelo XP ganho nas **7 Vocações** e nas **4 Famílias de Armas**:
  - **7 Vocações:**
    1. Mineração
    2. Corte & Extração
    3. Caça & Esfola
    4. Ferraria & Metalurgia
    5. Carpintaria & Curtume
    6. Alquimia & Culinária
    7. Arcanismo
  - **4 Famílias de Armas:**
    1. Lanças
    2. Arcos
    3. Espadas
    4. Clavas / Cajados

---

## 4. Sistema de Especialização (Lv 3+)

Ao atingir o **Lv 3**, o jogador desbloqueia a escolha de especialização entre dois modelos:

1. **Foco Exclusivo:**
   - Escolha de **1 Vocação + 1 Família de Arma**.
   - Recebe **100% do bônus**: **+10% de velocidade / XP** e **+5% de qualidade / precisão**.
2. **Foco Dividido:**
   - Escolha de uma combinação **Principal (60%)** e **Secundária (40%)**, repartindo proporcionalmente o bônus base entre elas.

---

## 5. Crafting Híbrido, Qualidade e Reparo

- **Dois Modos de Produção:**
  - **Produção em Massa AFK:** Voltada para insumos básicos e consumíveis.
  - **Montagem Peça a Peça:** Voltada para a criação de equipamentos.
- **Minigame de Obra-Prima:**
  - Minigame ativo de **3 etapas** com duração aproximada de **10 a 15 segundos**.
  - Exclusivo para tentar forjar equipamentos de qualidade **Obra-Prima**.
  - Uma Obra-Prima recebe a **assinatura do artesão** e permite **nome personalizado**.
  - **Regra de Segurança:** Falhar no minigame **não perde materiais** (apenas resulta em item padrão/sem bônus de Obra-Prima).
- **Durabilidade e Reparo:**
  - Quando a durabilidade chega a **0**, o item torna-se **inutilizável** (mas não é destruído).
  - O reparo pode ser feito com **1 material do mesmo tier + Cobres**, ou utilizando um **Kit de Reparo portátil**.

---

## 6. Economia em Cobres e Mundo

- **Moeda Única — Cobre:**
  - Todos os valores utilizam números inteiros baixos.
  - **Monstros não dropam Cobres.**
  - **Escoamento de Excedentes:** NPCs compram excedentes comuns por **2 a 3 Cobres** até o limite de **30 itens por dia**; após atingir o limite diário, compram por **1 Cobre ilimitado**.
- **Diário do Conhecimento:**
  - Registro de criaturas, recursos, receitas e regiões com **descoberta na 1ª interação** e **maestria fixa** por entrada.
- **Estrutura de Mundo:**
  - **Zonas Conectadas em JSON:** Mapas, portais/transições e dados de terreno são definidos em arquivos JSON declarativos.
- **Housing Instanciado (estilo New World):**
  - Casas instanciadas com **compra única** e manutenção via **imposto semanal** em Cobres.
