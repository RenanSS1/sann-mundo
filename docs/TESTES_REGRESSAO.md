# Protocolo de Testes de Regressão — SannMundo

Este documento estabelece o protocolo obrigatório de qualidade e prevenção de regressões para qualquer alteração no código do **SannMundo**.

---

## Regra de Ouro

> **Toda IA (ou pessoa desenvolvedora) que modificar este código DEVE ler [`docs/REGRAS.md`](./REGRAS.md) e [`docs/TESTES_REGRESSAO.md`](./TESTES_REGRESSAO.md) antes de começar qualquer alteração, e validar todo o checklist abaixo antes de concluir a tarefa.**

---

## Checklist de Regressão Obrigatório

Antes de finalizar qualquer entrega ou commit, verifique todos os itens:

### Fase 1 — Núcleo Visual 2.5D e Movimentação
- [ ] **Compilação limpa:** Sem erros de TypeScript ou build (`npm run build`).
- [ ] **Câmera e Nitidez Pixel Art:** Câmera isométrica mantém ângulo ortográfico fixo e todas as texturas usam `THREE.NearestFilter` (sem borrão).
- [ ] **Movimentação e Colisão:** Movimentação por clique no chão e WASD respeita colisões sem prender o personagem.
- [ ] **Sincronia Paper Doll:** As 6 camadas do sprite Paper Doll permanecem sincronizadas nas 8 direções e em todas as animações.
- [ ] **Fallbacks de Assets:** Fallbacks visuais funcionam normalmente mesmo se as pastas em `public/assets/` ainda estiverem vazias.

### Fase 2 — Coleta, Progressão, Crafting, Inventário e Diário
- [ ] **Coleta & Respawn na Clareira:** Nós no chão (Pedra Bruta, Graveto Longo, Graveto Seco, Fibra Vegetal, Erva Silvestre) coletam sem ferramenta e fazem respawn suave; Árvores Jovens exigem Machado de Pedra Lascada e Afloramentos Rochosos exigem Picareta de Pedra Pontuda, exibindo aviso flutuante quando ausentes ou inutilizáveis.
- [ ] **Progressão XP & Cadência 1:2:** As 5 vocações ativas iniciam no Lv 0 (meta 240 XP para Lv 1) e alimentam o XP Geral 1:1 (+10 HP máximo por nível, base 50 HP). Modo Ativo (60s + brilho de foco `-10s`) e Modo AFK (120s) respeitam o seletor `1x (Real) | 30x (Teste)`.
- [ ] **Inventário, Equipamentos e Durabilidade:** Inventário real de 20 slots e Paper Doll equipam/desequipam atualizando o sprite 64x96 em tempo real; ferramentas têm 60 de durabilidade, gastam 1 por ciclo de corte/mineração, ficam Inutilizáveis em 0 e podem ser reparadas na Bancada com 1 Pedra Bruta.
- [ ] **Crafting Primitivo:** Bancada Primitiva e Fogueira abrem janela limpa com abas por vocação e opções `1x (Ativo)` e `Em Série (AFK)` para todas as receitas Lv 0–1 (Trabalho Lítico, Carpintaria e Alquimia & Culinária).
- [ ] **Diário do Conhecimento (Wiki Viva):** Tecla `J` ou botão na HUD abre as 4 abas; 1ª interação gera aviso dourado e revela receitas do nível; Maestria (60 ciclos em recursos, 30 unidades em receitas) ativa micro-bônus permanente.
- [ ] **Persistência Local:** Progresso é salvo automaticamente no `localStorage` e restaurado ao recarregar, com botão funcional de "Resetar Save".

### Fase 3A — Perícias de Armas e Boneco de Treino
- [ ] **4 Famílias de Armas no Estado do Jogador:** Lanças & Hastes, Arcos & Projéteis, Espadas & Lâminas Curtas e Clavas & Cajados iniciam no Lv 0 com 0 XP; XP de arma alimenta o XP Geral 1:1 (+10 HP máximo por nível geral, base 50 HP).
- [ ] **HUD Superior — Alternar Vocações/Armas:** Botão compacto na HUD alterna a exibição das barras entre "Vocações (7)" e "Armas (4)", mantendo a tela limpa.
- [ ] **Boneco de Treino na Clareira:** 1 Boneco de Palha posicionado perto da bancada primitiva na cena 3D isométrica, com colisão e visual pixel art nítido.
- [ ] **Caminhada até o Alcance da Arma:** Clicar no boneco faz o personagem caminhar até 2 células (Lança) ou 1 célula (corpo a corpo / mãos livres) e iniciar treino contínuo.
- [ ] **Animação de Golpe e Dano Flutuante:** Personagem executa animação de golpe a cada 2,5s, exibindo dano flutuante de 4 a 8 e rastro visual de partículas de palha.
- [ ] **XP de Treino:** +1 XP a cada 60s (Ativo) ou 120s (AFK) na família da arma equipada (ou Clavas & Cajados se desarmado), respeitando o seletor `1x (Real) | 30x (Teste)`, até atingir Lv 1.
- [ ] **Consumo de Durabilidade:** Treinar consome 1 ponto de durabilidade da arma equipada por ciclo de XP; ferramentas (machado/picareta) não permitem treino.
- [ ] **Persistência de Perícias de Armas:** Novas perícias salvas no `localStorage` com compatibilidade total com saves antigos (sem weaponFamilies).
- [ ] **4 Armas Iniciais na Bancada Primitiva:** Lança Primitiva (Carpintaria), Adaga de Sílex (Ferraria/Trabalho Lítico), Funda de Fibra (Carpintaria) e Clava de Madeira (Carpintaria) aparecem visíveis na Bancada com seus materiais necessários, mesmo antes de o jogador coletá-los.
- [ ] **Campo weaponFamily explícito:** Todas as 4 armas primitivas possuem o campo `weaponFamily` definido no catálogo, e a função `weaponFamilyForMainhand()` lê desse campo para garantir o ganho de XP correto no treino.

---

## Histórico de Bugs Resolvidos

Registre abaixo todo bug encontrado e corrigido durante o desenvolvimento para evitar reincidência.

| Data | Bug Ocorrido | Causa Raiz | Regra de Prevenção |
| :--- | :--- | :--- | :--- |
| 30/11/2026 | Tarefas de treino no Boneco eram canceladas pelo bloco de crafting antes de executar o ganho de XP | O bloco de crafting em `completeOneCycle` não era guardado por `task.kind === 'craft'`, então tarefas `train` caíam no `RECIPES.find(recipeId === undefined)` e eram anuladas | Sempre guardar blocos de tipo de tarefa com `if (task.kind === '...')` explícito antes de acessar campos específicos do tipo |
| 30/11/2026 | Função `weaponFamilyForMainhand()` usava lógica hardcoded que não reconhecia as 3 novas armas (Adaga de Sílex, Funda de Fibra, Clava de Madeira) | O mapeamento de item para família de arma não lia do campo `weaponFamily` do `ItemDef`, dependendo de comparações diretas de `itemId` | Adicionar campo `weaponFamily` à interface `ItemDef` e fazer `weaponFamilyForMainhand()` ler desse campo com fallback para `'clubs'` |
| | | | |
