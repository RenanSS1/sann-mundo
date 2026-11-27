# Direção de Arte e Pacotes Oficiais de Assets — SannMundo

Este documento cataloga os pacotes oficiais de arte definidos para o **SannMundo**, sua organização em `public/assets/` e as regras técnicas de renderização e fallback.

---

## 1. Pacotes Oficiais (itch.io)

| Categoria | Pacote Oficial | Autor | Resolução / Formato | Pasta de Destino |
| :--- | :--- | :--- | :--- | :--- |
| **Ícones de UI** | *Pixel Art Icon Pack - RPG* | Cainos | `32x32 px` (PNG) | [`public/assets/icons/`](../public/assets/icons/README.txt) |
| **Terreno e Natureza** | *Isometric Fantasy* | Raou | Pixel Art Isométrico | [`public/assets/tiles/`](../public/assets/tiles/README.txt) |
| **Terreno e Natureza** | *Natural RPG Pixel Art Style Isometric Tileset* | Raptor_Reece | Pixel Art Isométrico | [`public/assets/tiles/`](../public/assets/tiles/README.txt) |
| **Personagens (Paper Doll)** | Molde próprio SannMundo | — | `64x96 px` (PNG, 6 camadas) | [`public/assets/paperdoll/`](../public/assets/paperdoll/README.txt) |

---

## 2. Regras Técnicas por Categoria

### 2.1 Ícones de UI (`public/assets/icons/`)
- Padrão **32x32 px** para slots de inventário, equipamentos, vocações, habilidades e entradas do Diário do Conhecimento.
- Renderização na interface com `image-rendering: pixelated` para evitar suavização.

### 2.2 Terreno e Natureza (`public/assets/tiles/`)
- Texturas aplicadas à geometria 3D low-poly do Three.js.
- **Obrigatório:** Configurar `texture.magFilter = THREE.NearestFilter`, `texture.minFilter = THREE.NearestFilter` e `texture.generateMipmaps = false` em todas as texturas pixel art.

### 2.3 Personagens Paper Doll (`public/assets/paperdoll/`)
- **Molde:** Quadro de **64x96 px** por frame.
- **6 Camadas Sincronizadas (ordem de desenho):**
  1. Capa / Mochila
  2. Corpo Base
  3. Armadura
  4. Cabeça / Elmo
  5. Mão Secundária
  6. Mão Principal
- **Direções:** **5 direções espelhadas** (cobrindo 8 direções totais no mundo isométrico).
- **Protótipo e Substituição Automática:**
  - Durante a fase de protótipo (ou enquanto `public/assets/paperdoll/` estiver vazia), os sprites 64x96 das 6 camadas são **gerados proceduralmente** em canvas/memória.
  - O carregador de assets deve verificar a existência dos arquivos PNG correspondentes em `public/assets/paperdoll/` e substituí-los automaticamente sem exigir alteração na lógica do jogo.

---

## 3. Política de Fallback

O jogo **nunca** deve quebrar, travar o carregamento ou exibir texturas ausentes (quadrados pretos/rosas) caso qualquer pasta dentro de `public/assets/` esteja vazia. Todo asset externo deve possuir um fallback procedural válido e coerente com a paleta do SannMundo.
