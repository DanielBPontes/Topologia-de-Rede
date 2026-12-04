# Network Studio · HT RMM

Protótipo funcional do módulo de **topologia de rede** do RMM: edição livre no estilo Draw.io, painéis físicos interativos no estilo UniFi, documentação de portas e cabos no estilo NetBox e integração **simulada** com o monitoramento do RMM.

Todos os dados são fictícios. Nenhuma varredura, SSH, SNMP ou chamada a agentes é executada.

## Executar

Requer Node.js 20.19 ou superior.

```powershell
npm ci
npm run dev
```

Endereço local: **http://127.0.0.1:5180**

**Para a apresentação, use `npm run demo`.** Ele gera a build otimizada e a serve no mesmo endereço. Em modo de desenvolvimento (`npm run dev`), o React faz verificações extras que deixam o arraste cerca de 3× mais pesado.

Para gerar só a versão estática: `npm run build` (saída em `dist/`).

## Roteiro sugerido para a apresentação (≈ 5 min)

1. **Mapa físico.** O Grupo Atlas abre com 26 equipamentos em 5 setores, dois links de internet, 26 cabos e equipamentos offline ou em atenção, vindos do "RMM".
2. **Portas UniFi.** O MikroTik já vem selecionado. Clique em **ETH3**: o cabo é destacado com animação e as portas aparecem nas duas pontas. O cartão mostra destino, porta, IP, MAC, velocidade negociada, status e origem da informação. A ETH2 mostra a falha simulada do link backup.
3. **Navegação.** Clique em **Switch Core** no cartão: o mapa centraliza o switch e a sidebar mostra o painel de 24 portas + 2 SFP. A **Porta 01** mostra a mesma conexão vista do outro lado (o cabo é gravado uma única vez).
4. **Documentação manual.** No switch core, as portas 12, 13 e 17 aparecem em âmbar: o switch informa link ativo, mas não há cabo documentado. Clique numa delas e documente o destino ali mesmo. No **Switch ADM** (não gerenciável), a porta livre informa que o equipamento não reporta o estado de link.
5. **Monitoramento.** Selecione o **Dell PowerEdge** › *Monitoramento*: latência em tempo real, dados do agente RMM, alertas e ações demonstrativas. Use **Simular queda** para mostrar o reflexo no mapa.
6. **Descoberta.** **Descobrir dispositivos** percorre ARP, DHCP, SNMP, LLDP, MNDP, tabelas MAC, API RouterOS e agentes RMM. Aprove os itens: eles entram no agrupamento *Descobertos* com conexões **presumidas**.
7. **Edição.** Arraste modelos da biblioteca, conecte pelas alças, selecione vários com Shift e use a barra de alinhamento. **Ctrl+K** abre a busca. **Ctrl+Z / Ctrl+Y** desfazem e refazem.
8. **Organizações.** Troque para *Filial Rio · Loja* (DVR com cabo coaxial e VPN) ou para outra organização. A biblioteca é compartilhada e os mapas são independentes.

## Funcionalidades

| Área | O que está implementado |
| --- | --- |
| Interface | Barra superior com organização, topologia, busca, descoberta, exportação, tema e tela cheia. Biblioteca recolhível, canvas pontilhado, sidebar redimensionável que não cobre o mapa, minimapa, zoom, legenda, barra de status com filtro por disponibilidade. Tema claro/escuro. Layout ajustado para 1280–2560 px. |
| Editor | Arrastar da biblioteca, mover, seleção múltipla (Shift + arrastar), alinhar e distribuir, alinhar à grade, duplicar, renomear (duplo clique / F2), excluir, agrupamentos redimensionáveis com cor, anotações, organização automática, menus de contexto, desfazer/refazer com histórico de alterações nomeado. |
| Conexões | 10 tipos (RJ45, fibra, Wi-Fi, RJ11, telefonia IP, VPN, coaxial, USB, energia, genérica), cada um com cor e traço próprios. Traçado ortogonal, curvo ou reto, cor, identificação, velocidade, observações e portas. Criação pelo canvas ou pela sidebar, com ponta sem porta identificada. Classificação *detectada / confirmada / presumida / não identificada* com traço, ícone e etiqueta. Destaque do cabo, das conexões do equipamento e do caminho até a internet. |
| Equipamentos | 39 modelos (MikroTik, TP-Link, Ubiquiti, Intelbras, Cisco, Dell, HP, Lenovo, APC, Synology…) em todas as categorias pedidas, com ilustrações SVG próprias. Painel frontal gerado na disposição real das portas (ímpares em cima, blocos de 12, SFP à direita) e painel traseiro de E/S com RJ45, SFP, USB, energia, BNC e Wi-Fi. |
| Sidebar | Abas *Visão geral*, *Portas e conexões*, *Monitoramento* e *Configurações*. Painel frente/traseira, cartão da porta, tabela de interfaces, lista de conexões navegável e edição do cadastro. |
| Modelos personalizados | Fabricante, modelo, categoria, dimensões, gerenciável, imagens frontal/traseira, quantidade e propriedades das portas, editor visual com marcadores arrastáveis em coordenadas relativas (%). Entram na biblioteca global imediatamente. |
| RMM simulado | Ao adicionar computador, notebook ou servidor: escolher entre vínculo com o RMM (busca por hostname, IP e usuário) ou cadastro manual. Hostname, SO, IP, MAC, status, última comunicação, CPU, memória, armazenamento, alertas e botões demonstrativos. |
| Descoberta simulada | Progresso por fonte, IP, MAC, fabricante provável (OUI), categoria provável, correspondência com o RMM, possível porta de conexão, nível de confiança por evidências e aprovação seletiva. |
| Persistência | `localStorage` por organização e topologia, com salvamento automático e manual. Importação e exportação em JSON, exportação em PNG. Restauração da topologia atual ou de todos os dados demonstrativos. |

## Arquitetura

```
src/
  domain.ts        Tipos e catálogo: Model (global) · Device (instância) · Port · Wire · layout · organizações/topologias
  monitoring.ts    MonitoringProvider: disponibilidade e estado de portas SEPARADOS da topologia (implementação simulada)
  integrations.ts  DiscoverySource por fonte (ARP, DHCP, SNMP, LLDP, MNDP, tabela MAC, SSH, API RouterOS, agente RMM) + correlacionador
  Graph.tsx        Nós e cabos do React Flow, estilos por meio físico, cálculo do caminho até a internet
  Faceplate.tsx    Painéis físicos frente/traseira e portas posicionadas manualmente
  Inspector.tsx    Sidebar contextual, cartão de porta, criação de conexão, monitoramento, formulários
  Dialogs.tsx      Editor de modelos, inclusão com vínculo ao RMM, descoberta
  App.tsx          Estado da área de trabalho, histórico, atalhos, exportação/importação
```

- **Dados separados:** modelos (globais), instâncias, portas (no modelo), conexões (registro único, consultado pelas duas pontas), posições (`layout`), monitoramento (camada própria e simulações em chave separada), organizações/topologias (índice por organização) e histórico (por topologia).
- **Carregamento sob demanda:** somente a topologia aberta é lida do armazenamento. Trocar de organização ou topologia remonta o editor com a chave correspondente.
- **Cabos:** roteados a partir das posições ao vivo (acompanham o equipamento durante o arraste). Cabos que saem do mesmo lado são distribuídos ao longo da borda, ordenados pelo destino, e as dobras são escalonadas para que trechos paralelos não se sobreponham. Os cabos comuns passam por baixo dos títulos dos agrupamentos.
- **Canvas isolado:** a posição dos nós vive no componente do canvas, então arrastar não re-renderiza sidebar, biblioteca ou painéis (~5 ms de JS por movimento na build de produção, com 14 cabos ligados ao equipamento arrastado).
- **Desempenho:** os dados de cada nó são reaproveitados quando não mudam, a leitura do zoom não re-renderiza a tela e mapas com mais de 120 equipamentos renderizam só o que está visível. Medido com 300 equipamentos: carga em < 1 s e ~50 fps durante zoom contínuo.
- **Pontos de integração futura:** trocar `simulatedMonitoring` por um adaptador do backend do RMM, as `discoverySources` por coletores reais e o `localStorage` por uma API. As interfaces já estão tipadas.

Dependências de execução: React 19, @xyflow/react (MIT), lucide-react (ISC), html-to-image (MIT) e fontes Inter/Manrope (OFL). Não há serviços externos.

## Testes

```powershell
npx playwright install chromium
npm test
```

O Playwright sobe uma instância própria na porta 5176. Os 9 cenários seguem os critérios de aceite: topologia inicial, portas e navegação bidirecional, adicionar/mover/remover com desfazer e persistência, conexões pela sidebar e pelo canvas, modelos personalizados, organizações e topologias, vínculo RMM e simulação de queda, descoberta, alinhamento/agrupamentos/restauração, busca, exportações, tema e console sem erros.

## Atalhos

`Ctrl+K` buscar · `Shift`+arrastar seleção · setas movem a seleção · `Ctrl+Z`/`Ctrl+Y` · `Ctrl+D` duplicar · `F2` renomear · `Del` excluir · `Ctrl+A` selecionar todos · `Ctrl+S` salvar · `F` centralizar · `E`/`V` editar/visualizar · `Esc` fechar.
