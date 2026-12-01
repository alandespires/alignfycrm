# Redesign "filosofia Apple" do CRM — evolução, não reconstrução

Preserva todas as rotas, dados, permissões, integrações e regras existentes. Execução em fases, cada uma verificada (typecheck, testes, telas no navegador).

## Fase 1 — Fundação visual
- Novos tokens: superfícies neutras, grafite, uma cor de destaque (verde-limão atual), bordas finas, raios moderados, sombras suaves, escala tipográfica e de espaçamento, foco visível.
- Remover glassmorphism, brilhos e gradientes decorativos do painel lateral, barra lateral, cards e cabeçalho.
- Tema claro e escuro conforme a escolha feita na pergunta.
- Padronizar Botão, campos, selects, badges de status (com ícone + texto, não só cor), estados vazios, erro e carregamento.

## Fase 2 — Navegação
- Barra lateral agrupada em: Início, Clientes (Leads, Clientes, Empresas, Contatos), Oportunidades (Funil, Propostas), Atividades (Tarefas, Agenda, Follow-up), Resultados (Relatórios, Financeiro, Metas), Configurações.
- Módulos operacionais (Projetos, Prospecção, Marketing, etc.) permanecem, reagrupados.
- Botão global "Criar" (Lead, Tarefa, Proposta, Projeto) ao lado da busca ⌘K.

## Fase 3 — Início como central de comando
- Cabeçalho: saudação, data, Criar.
- "Prioridades de hoje": tarefas atrasadas/de hoje, propostas sem resposta, negócios parados (≥7d), previsões de fechamento vencidas — tudo com dados reais.
- 4 indicadores: pipeline, receita fechada no mês, oportunidades ativas, conversão.
- Atividade recente da linha do tempo.

## Fase 4 — Fichas e Funil
- Ficha do lead/cliente reorganizada: Identificação, Situação comercial, Próxima ação em destaque, Histórico unificado.
- Cards do Kanban mais enxutos: nome, valor, próxima ação, sinal de parado; busca e ordenação rápidas.

## Fase 5 — Validação
- Typecheck, testes, verificação no navegador em desktop e celular dos fluxos principais.

## Fora do escopo
- Nenhuma mudança no banco, regras de negócio ou IA fictícia; a IA existente (Launch) continua sob demanda.
