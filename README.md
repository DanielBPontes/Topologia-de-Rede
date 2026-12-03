# Network Studio · HT RMM

Protótipo local de documentação e edição visual de topologias físicas. O Grupo Atlas inclui 26 equipamentos, 25 conexões e cinco setores. Novais Digital e Horizonte Saúde oferecem mapas menores para demonstrar a separação entre organizações.

[Abrir a demonstração no GitHub Pages](https://danielbpontes.github.io/Topologia-de-Rede/)

## Executar

Use Node.js 20.19 ou superior. Na pasta do projeto, rode:

```powershell
npm ci
npm run dev
```

Abra o endereço `Local` exibido pelo Vite. A porta inicial é `5173`. Se estiver ocupada, o Vite usa a próxima porta disponível. Nesta entrega, a instância local está em [127.0.0.1:5174](http://127.0.0.1:5174/).

## Roteiro de apresentação

1. No Grupo Atlas, abra a porta **ETH3** do MikroTik. O cabo é destacado e os detalhes mostram a interface de destino. Clique em **Switch Core** e abra **Porta 01** para consultar o mesmo cabo pelo outro lado.
2. Em **Editar**, arraste um modelo da biblioteca, mova o equipamento e conecte as alças do canvas. Para cadastrar um cabo em uma interface específica, selecione a porta no painel e use **Criar conexão**. É possível deixar uma ponta sem porta identificada.
3. Selecione vários equipamentos com **Shift** e arraste no fundo do canvas. Use o menu de contexto para duplicar ou remover equipamentos e o menu do mapa para ativar rótulos, reorganizar ou restaurar a topologia de demonstração.
4. Use **Criar modelo** para cadastrar um equipamento global. Adicione pontos e arraste-os na vista frontal ou traseira. O modelo pode ser usado imediatamente em qualquer organização.
5. Adicione um computador ou servidor vinculado a um agente fictício e abra **RMM** para consultar métricas e alertas. Use **Descobrir dispositivos**, marque os resultados desejados e aprove a inclusão. As conexões sugeridas entram como presumidas.

O histórico de edição vale para a sessão do mapa. Os dados da topologia e as preferências de visualização são gravados automaticamente no armazenamento do navegador. **Exportar** baixa um JSON com a topologia, a organização e os modelos em uso. **Restaurar demonstração** repõe o mapa da organização ativa e preserva a biblioteca global.

## Implementação

- React, TypeScript, React Flow e Vite, com fontes locais, ícones Lucide e ilustrações SVG próprias.
- Modelos globais, dispositivos, portas, cabos e coordenadas em estruturas distintas. Cada cabo armazena dois pontos de ligação e é consultado pelas duas pontas.
- Armazenamento por organização em `localStorage`. Somente a topologia ativa é carregada na sessão do editor.
- Inventário RMM fictício por organização e descoberta por um provedor simulado. O provedor constitui o ponto de extensão para futuras fontes de descoberta.

## Validação

```powershell
npm run build
npx playwright install chromium
npm test
```

O Playwright usa uma instância local separada na porta `5176`. Os cenários cobrem o canvas, as portas físicas, o histórico, cabos pelos dois fluxos de cadastro, os modelos personalizados, organizações, vínculo RMM, descoberta, exportação e persistência.

## Publicação

O GitHub Pages serve a raiz da branch `gh-pages`. Para publicar uma atualização, gere o site com `npm run build` e atualize essa branch com o conteúdo de `dist`, preservando o arquivo `.nojekyll`.
