import { test, expect, type Page } from '@playwright/test'

/*
 * Critérios de aceite (seção 17 do briefing) cobertos por cenário:
 *  1. topologia demonstrativa completa · 2. seleção e informações · 3. sidebar aberta enquanto navega
 *  4. portas físicas interativas · 5. navegação entre conectados · 6. adicionar/mover/remover
 *  7. criar/excluir conexões · 8. conexão nos dois equipamentos · 9/10. modelos personalizados na biblioteca
 *  11. vínculo RMM · 12. descoberta simulada · 13. organizações · 14. persistência · 15. console limpo
 */
const KEY = 'network-studio.v2.graph.atlas.matriz'
const node = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`)
const inspector = (page: Page) => page.getByRole('complementary', { name: 'Painel de detalhes' })
const stored = (page: Page, key = KEY) => page.evaluate(name => JSON.parse(localStorage.getItem(name)!), key)

function watchConsole(page: Page) {
  const problems: string[] = []
  page.on('pageerror', error => problems.push(error.message))
  page.on('console', message => { if (['warning', 'error'].includes(message.type())) problems.push(message.text()) })
  return problems
}

test('topologia inicial completa, portas interativas e navegação bidirecional', async ({ page }) => {
  const problems = watchConsole(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Matriz · Rede física' })).toBeVisible()
  await expect(page.locator('.react-flow__node-device')).toHaveCount(26)
  await expect(page.locator('.react-flow__edge')).toHaveCount(26)
  for (const name of ['Vivo Fibra', 'Claro Backup', 'MikroTik hEX', 'Switch Core', 'Switch ADM', 'Switch CFTV', 'Dell PowerEdge', 'NAS Backup', 'PABX Intelbras', 'NVR Segurança', 'Nobreak APC', 'Rack 01'])
    await expect(page.locator('.react-flow__node-device', { hasText: name })).toHaveCount(1)
  await expect(page.locator('.device-node.state-offline')).not.toHaveCount(0)
  await expect(inspector(page).getByRole('heading', { name: 'MikroTik hEX' })).toBeVisible()

  // A sidebar permanece aberta enquanto o canvas é arrastado.
  const canvas = (await page.getByRole('main').boundingBox())!
  await page.mouse.move(canvas.x + 260, canvas.y + 90)
  await page.mouse.down()
  await page.mouse.move(canvas.x + 330, canvas.y + 130, { steps: 6 })
  await page.mouse.up()
  await expect(inspector(page).getByRole('heading', { name: 'MikroTik hEX' })).toBeVisible()

  // Portas: ETH1..ETH5 com estados distintos (ETH2 com falha simulada).
  await expect(inspector(page).getByRole('button', { name: 'ETH2 · Falha simulada' })).toBeVisible()
  await inspector(page).getByRole('button', { name: 'ETH3 · Conexão documentada' }).click()
  const card = inspector(page).locator('.selected-port')
  await expect(card).toContainText('Switch Core')
  await expect(card).toContainText('Porta 01')
  await expect(card).toContainText('192.168.10.2')
  await expect(card).toContainText('Detectada (simulação)')
  await expect(card).toContainText('Link ativo')
  await expect(page.locator('.port-tag.active')).toHaveCount(2)

  // Navega pelo nome e confere a mesma conexão vista do outro lado.
  await card.getByRole('button', { name: /Switch Core/ }).click()
  await expect(inspector(page).getByRole('heading', { name: 'Switch Core' })).toBeVisible()
  await expect(node(page, 'core').locator('.device-node')).toHaveClass(/is-selected/)
  await inspector(page).getByRole('button', { name: 'Porta 01 · Conexão documentada' }).click()
  await expect(inspector(page).locator('.selected-port')).toContainText('MikroTik hEX')
  await expect(inspector(page).locator('.selected-port')).toContainText('ETH3')
  // Porta sem documentação mas com link detectado não é confundida com porta livre.
  await inspector(page).getByRole('button', { name: 'Porta 12 · Link ativo sem documentação' }).click()
  await expect(inspector(page).locator('.selected-port')).toContainText('nenhum cabo foi documentado')
  await inspector(page).getByRole('tab', { name: 'Portas e conexões' }).click()
  await expect(inspector(page).locator('.interface-row')).toHaveCount(26)
  // Switch não gerenciável: estado de link desconhecido.
  await node(page, 'sw-admin').click()
  await inspector(page).getByRole('button', { name: 'Porta 06 · Sem conexão documentada' }).click()
  await expect(inspector(page).locator('.selected-port')).toContainText('não informa o estado das portas')
  expect(problems).toEqual([])
})

test('adiciona, move, renomeia, duplica e remove equipamentos com histórico e persistência', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('searchbox', { name: 'Buscar equipamentos' }).fill('firewall')
  await page.getByRole('button', { name: /Firewall Cisco/ }).dragTo(page.getByRole('main'), { targetPosition: { x: 320, y: 340 } })
  const afterDrop = await stored(page)
  const item = afterDrop.devices.find((device: { name: string }) => device.name === 'Firewall Cisco')
  expect(item).toBeTruthy()
  const target = node(page, item.id)
  await expect(target).toBeVisible()
  const box = (await target.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 30, { steps: 8 })
  await page.mouse.up()
  const moved = await stored(page)
  expect(moved.layout[item.id]).not.toEqual(afterDrop.layout[item.id])
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
  expect((await stored(page)).layout[item.id]).toEqual(afterDrop.layout[item.id])
  await page.getByRole('button', { name: 'Refazer', exact: true }).click()
  expect((await stored(page)).layout[item.id]).toEqual(moved.layout[item.id])

  await target.dblclick()
  await page.getByRole('dialog', { name: 'Renomear equipamento' }).getByLabel('Novo nome').fill('Firewall da matriz')
  await page.getByRole('dialog', { name: 'Renomear equipamento' }).getByRole('button', { name: 'Renomear' }).click()
  await page.getByRole('button', { name: 'Histórico de alterações' }).click()
  await expect(page.locator('.history-list')).toContainText('Renomeado para Firewall da matriz')
  await page.reload()
  await expect(target).toContainText('Firewall da matriz')

  await target.click({ button: 'right' })
  await page.getByRole('button', { name: /^Duplicar/ }).click()
  await expect(inspector(page).getByRole('heading', { name: 'Firewall da matriz (cópia)' })).toBeVisible()
  const copy = (await stored(page)).devices.find((device: { name: string }) => device.name.includes('(cópia)'))
  await node(page, copy.id).click({ button: 'right' })
  await page.getByRole('button', { name: /Remover do mapa/ }).click()
  await expect(node(page, copy.id)).toHaveCount(0)
})

test('cria conexão pela sidebar, aparece nos dois lados, edita e exclui', async ({ page }) => {
  await page.goto('/')
  await node(page, 'core').click()
  await inspector(page).getByRole('button', { name: 'Porta 24 · Sem conexão documentada' }).click()
  const card = inspector(page).locator('.selected-port')
  await card.getByLabel('Equipamento de destino').selectOption('ap-fin')
  await card.getByLabel('Classificação da conexão').selectOption('assumed')
  await card.getByRole('button', { name: 'Criar conexão' }).click()
  await expect(card).toContainText('Presumida')
  await expect(card).toContainText('AP Financeiro')
  const wire = (await stored(page)).wires.find((item: { sourcePort: string; source: string }) => item.source === 'core' && item.sourcePort === 'p24')
  expect(wire).toMatchObject({ target: 'ap-fin', targetPort: '', origin: 'assumed' })
  expect((await stored(page)).wires.filter((item: { id: string }) => item.id === wire.id)).toHaveLength(1)

  await card.getByRole('button', { name: /AP Financeiro/ }).click()
  await expect(inspector(page).getByRole('heading', { name: 'AP Financeiro' })).toBeVisible()
  await expect(inspector(page).locator('.connection-row', { hasText: 'Switch Core' })).toHaveCount(2)
  await inspector(page).getByRole('button', { name: `Abrir cabo ${wire.cable}` }).click()
  await inspector(page).getByLabel('Velocidade').fill('100 Mbps')
  await inspector(page).getByLabel('Tipo de conexão').selectOption('Fibra óptica')
  await inspector(page).getByRole('button', { name: 'Salvar conexão' }).click()
  expect((await stored(page)).wires.find((item: { id: string }) => item.id === wire.id)).toMatchObject({ speed: '100 Mbps', medium: 'Fibra óptica' })
  await inspector(page).getByRole('button', { name: 'Excluir conexão' }).click()
  expect((await stored(page)).wires.some((item: { id: string }) => item.id === wire.id)).toBeFalsy()
})

test('cria conexão arrastando um cabo no canvas', async ({ page }) => {
  await page.goto('/')
  const from = (await node(page, 'nas').locator('.react-flow__handle-bottom').boundingBox())!
  const to = (await node(page, 'rack').locator('.react-flow__handle-top').boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 16 })
  await page.mouse.up()
  const dialog = page.getByRole('dialog', { name: 'Nova conexão' })
  await expect(dialog.getByLabel('Equipamento de origem')).toHaveValue('nas')
  await expect(dialog.getByLabel('Equipamento de destino')).toHaveValue('rack')
  await dialog.getByLabel('Porta de origem').selectOption('p2')
  await dialog.getByLabel('Tipo de conexão').selectOption('Genérica')
  await dialog.getByRole('button', { name: 'Salvar conexão' }).click()
  expect((await stored(page)).wires.find((item: { source: string; target: string }) => item.source === 'nas' && item.target === 'rack')).toMatchObject({ sourcePort: 'p2', targetPort: '', medium: 'Genérica' })
})

test('modelo personalizado com portas posicionadas fica na biblioteca global; organizações isoladas', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Criar modelo' }).click()
  const dialog = page.getByRole('dialog', { name: 'Criar modelo de equipamento' })
  await dialog.getByLabel('Nome na biblioteca').fill('Switch de bancada')
  await dialog.getByLabel('Fabricante').fill('Laboratório Atlas')
  await dialog.getByLabel('Modelo', { exact: true }).fill('ATL-S2')
  await dialog.getByLabel('Quantidade de portas').fill('2')
  await dialog.getByRole('button', { name: 'Adicionar porta' }).click()
  await dialog.getByLabel('Identificação', { exact: true }).fill('UPLINK')
  const pin = dialog.getByRole('button', { name: 'Posicionar UPLINK' })
  const pos = (await pin.boundingBox())!
  await page.mouse.move(pos.x + pos.width / 2, pos.y + pos.height / 2)
  await page.mouse.down()
  await page.mouse.move(pos.x + pos.width / 2 + 30, pos.y + pos.height / 2 + 6, { steps: 5 })
  await page.mouse.up()
  await dialog.getByRole('button', { name: 'Salvar modelo' }).click()
  const model = await page.evaluate(() => JSON.parse(localStorage.getItem('network-studio.v2.models')!)[0])
  expect(model.ports).toHaveLength(3)
  expect(model.ports[2].x).toBeGreaterThan(50)
  await page.getByRole('button', { name: /^Switch de bancada/ }).click()
  await expect(inspector(page).getByRole('heading', { name: 'Switch de bancada' })).toBeVisible()
  await expect(inspector(page).getByRole('button', { name: 'UPLINK · Sem conexão documentada' })).toBeVisible()

  for (const [organization, count] of [['Novais Digital', 7], ['Horizonte Saúde', 7], ['Grupo Atlas', 27]] as const) {
    await page.getByRole('button', { name: 'Selecionar organização' }).click()
    await page.getByRole('menuitem', { name: new RegExp(organization) }).click()
    await expect(page.getByRole('button', { name: /^Switch de bancada/ })).toBeVisible()
    await expect(page.locator('.react-flow__node-device')).toHaveCount(count)
  }
  await page.getByRole('button', { name: 'Selecionar topologia' }).click()
  await page.getByRole('menuitem', { name: /Filial Rio/ }).click()
  await expect(page.getByRole('heading', { name: 'Filial Rio · Loja' })).toBeVisible()
  await expect(page.locator('.react-flow__node-device')).toHaveCount(9)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Filial Rio · Loja' })).toBeVisible()
})

test('vincula dispositivo do RMM, exibe monitoramento demonstrativo e simula falha', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('searchbox', { name: 'Buscar equipamentos' }).fill('ThinkCentre')
  await page.getByRole('button', { name: /Desktop ThinkCentre/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Adicionar equipamento' })
  await expect(dialog.getByRole('radio', { name: /Vincular ao RMM/ })).toHaveAttribute('aria-checked', 'true')
  await dialog.getByRole('option', { name: /ATLAS-SUP03/ }).click()
  await dialog.getByRole('button', { name: 'Adicionar ao mapa' }).click()
  await expect(inspector(page).getByRole('heading', { name: 'ATLAS-SUP03' })).toBeVisible()
  await inspector(page).getByRole('tab', { name: 'Monitoramento' }).click()
  await expect(inspector(page)).toContainText('Dados demonstrativos')
  await expect(inspector(page)).toContainText('Windows 11 Pro')
  await expect(inspector(page)).toContainText('192.168.10.72')
  await inspector(page).getByRole('button', { name: 'Iniciar acesso remoto' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'ação demonstrativa' })).toBeVisible()
  await inspector(page).getByRole('button', { name: 'Simular queda' }).click()
  await expect(inspector(page).locator('.device-identity .status-badge')).toHaveText(/Offline/)
  await page.reload()
  const added = (await stored(page)).devices.find((device: { rmmId?: string }) => device.rmmId === 'rmm-new')
  await expect(node(page, added.id).locator('.device-node')).toHaveClass(/state-offline/)
})

test('descoberta simulada com fontes, confiança e aprovação', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Descobrir dispositivos' }).click()
  const discovery = page.getByRole('dialog', { name: 'Descobrir dispositivos' })
  await expect(discovery).toContainText('Descoberta concluída', { timeout: 10_000 })
  await expect(discovery.getByRole('checkbox', { name: 'Selecionar ATLAS-SRV01' })).toBeDisabled()
  await expect(discovery).toContainText('Corresponde a um dispositivo do RMM')
  await expect(discovery).toContainText('via LLDP')
  for (const name of ['ATLAS-SUP03', 'Multifuncional Diretoria', 'ATLAS-NB07']) await discovery.getByRole('checkbox', { name: `Selecionar ${name}` }).uncheck()
  await discovery.getByRole('button', { name: 'Adicionar selecionados (1)' }).click()
  await expect(inspector(page).getByRole('heading', { name: 'AP Sala de Reuniões' })).toBeVisible()
  const state = await stored(page)
  const ap = state.devices.find((device: { name: string }) => device.name === 'AP Sala de Reuniões')
  expect(state.layout[ap.id].group).toBe('discovered')
  expect(state.wires.find((wire: { target: string }) => wire.target === ap.id)).toMatchObject({ source: 'core', sourcePort: 'p12', origin: 'assumed' })
})

test('seleção múltipla, alinhamento, agrupamentos, anotações, modo visualização e restauração', async ({ page }) => {
  await page.goto('/')
  const snapshot = await stored(page)
  await node(page, 'wan-main').click()
  await node(page, 'wan-backup').click({ modifiers: ['Shift'] })
  await expect(page.locator('.react-flow__node-device.selected')).toHaveCount(2)
  await page.getByRole('button', { name: 'Alinhar ao topo' }).click()
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
  await page.getByRole('button', { name: 'Refazer', exact: true }).click()
  const aligned = (await stored(page)).layout
  expect(aligned['wan-main'].y).toBe(aligned['wan-backup'].y)

  await page.getByRole('button', { name: 'Novo agrupamento' }).click()
  await inspector(page).getByLabel('Nome do agrupamento').fill('LABORATÓRIO')
  await inspector(page).getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.locator('.zone-heading').getByText('LABORATÓRIO')).toBeVisible()
  await page.getByRole('button', { name: 'Nova anotação' }).click()
  await inspector(page).getByRole('textbox', { name: 'Texto' }).fill('Trocar patch cord na manutenção')
  await inspector(page).getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.locator('.note-node', { hasText: 'Trocar patch cord' })).toBeVisible()

  await page.getByRole('button', { name: 'Visualizar' }).click()
  await expect(page.getByRole('button', { name: 'Nova anotação' })).toBeDisabled()
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await page.getByRole('button', { name: 'Configurações do mapa' }).click()
  await page.getByRole('button', { name: 'Organizar automaticamente' }).click()
  expect((await stored(page)).layout).not.toEqual(aligned)
  await page.getByRole('button', { name: 'Configurações do mapa' }).click()
  await page.getByRole('button', { name: /Restaurar dados demonstrativos/ }).click()
  await page.getByRole('button', { name: /Somente esta topologia/ }).click()
  await expect(page.locator('.note-node', { hasText: 'Trocar patch cord' })).toHaveCount(0)
  expect((await stored(page)).layout).toEqual(snapshot.layout)
})

test('busca rápida, exportação, tema e filtro por status', async ({ page }) => {
  const problems = watchConsole(page)
  await page.goto('/')
  await page.keyboard.press('Control+k')
  await page.getByRole('dialog', { name: 'Buscar equipamento' }).getByRole('textbox').fill('192.168.10.60')
  await page.keyboard.press('Enter')
  await expect(inspector(page).getByRole('heading', { name: 'NVR Segurança' })).toBeVisible()

  await page.getByRole('button', { name: /offline/ }).click()
  await expect(page.locator('.device-node.is-dimmed')).not.toHaveCount(0)
  await page.getByRole('button', { name: /offline/ }).click()
  await expect(page.locator('.device-node.is-dimmed')).toHaveCount(0)

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar' }).click()
  await page.getByRole('menuitem', { name: /Arquivo JSON/ }).click()
  expect((await download).suggestedFilename()).toBe('network-studio-atlas-matriz.json')
  const image = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar' }).click()
  await page.getByRole('menuitem', { name: /Imagem PNG/ }).click()
  expect((await image).suggestedFilename()).toBe('network-studio-atlas-matriz.png')

  await page.getByRole('button', { name: 'Ativar tema claro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(problems).toEqual([])
})
