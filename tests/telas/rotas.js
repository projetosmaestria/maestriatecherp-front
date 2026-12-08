// Telas de listagem percorridas pelo teste genérico (listagens.spec.js).
//
// OBRIGATÓRIO: ao criar ou refazer uma listagem, acrescente a tela aqui (ver README.md).
//
// Como a lista foi levantada (13/11/2026): o menu lateral de cada módulo (App\Libraries\MapaTelas, a mesma
// fonte da busca da tela inicial; todas as rotas estão em app/Config/Routes.php) foi aberto tela a tela no
// ambiente de demonstração, e entrou o que tem <div class="content tela"> e uma <table class="grid-padrao">
// (a grid é criada pelo JS da tela, por isso o grep nas views não basta). `node levantar.js` refaz esse
// levantamento e mostra o que está no menu e falta aqui.
//
// Campos de cada tela:
//   rota    caminho depois do endereço base (ex.: 'general/providers')
//   modulo  módulo que precisa estar selecionado na sessão: 1 Venda e Faturamento, 2 Compra e Estoque,
//           3 Financeiro, 6 CRM e BI, 7 Projetos, 8 Imobiliária, 9 PPCP, 11 Parâmetros e Configurações
//   nome    nome da tela no menu (aparece no relatório)
//
// Marcações opcionais, só para o que NÃO SE APLICA à tela (sempre com o motivo, que aparece no relatório).
// Não use para esconder pendência: recurso obrigatório que ainda falta deve continuar falhando.
//   semBusca: 'motivo'            a tela não tem campo de busca por texto
//   semLimpar: 'motivo'           a tela não tem o botão "Limpar"
//   semColunas: 'motivo'          a tela não tem o botão "Colunas"
//   semFiltroAvancado: 'motivo'   a tela não tem "Filtro avançado"
//   semExportar: 'motivo'         a tela não tem o menu "Exportar"
//   semSelecao: 'motivo'          a grid não tem a coluna de caixas de seleção
//   semBaixarCsv: 'motivo'        não baixar o CSV nesta tela (os itens do menu continuam conferidos)
//
// Preparação opcional (não é marcação de pendência):
//   sessionStorage: { chave: 'valor' }  gravado na aba antes de abrir a tela (ex.: abrir na visão em lista quando a tela
//                                       começa por outra visão, como o quadro do Controle de pedidos)
//
// Hoje só três telas têm marcação (semBaixarCsv: alterações dinâmicas e desbloqueio de produtos); o resto do padrão é cobrado de todas.

const ROTAS = [

  // ---- Módulo 1 · Venda e Faturamento ----
  { rota: 'financial/billings', modulo: 1, nome: 'Faturamentos' },
  { rota: 'general/activities', modulo: 1, nome: 'Atividades e profissões' },
  { rota: 'general/anp_table', modulo: 1, nome: 'Tabela ANP' },
  { rota: 'general/birthdays', modulo: 1, nome: 'Aniversariantes' },
  { rota: 'general/boxes', modulo: 1, nome: 'Caixas / carrinhos' },
  { rota: 'general/standard_boxes', modulo: 1, nome: 'Caixas padronizadas' },
  { rota: 'general/brands', modulo: 1, nome: 'Marcas' },
  { rota: 'general/camex', modulo: 1, nome: 'Tabela Camex' },
  { rota: 'general/categories', modulo: 1, nome: 'Categorias' },
  { rota: 'general/cest_table', modulo: 1, nome: 'Tabela CEST' },
  { rota: 'general/characteristics', modulo: 1, nome: 'Características' },
  { rota: 'general/clients', modulo: 1, nome: 'Clientes' },
  { rota: 'general/clients_bulk', modulo: 1, nome: 'Alterações dinâmicas',
    semBaixarCsv: 'o menu Exportar desta tela exporta a prévia da alteração (de → para), que só existe depois de "Ver prévia"' },
  { rota: 'general/collaborators', modulo: 1, nome: 'Colaboradores' },
  { rota: 'general/commission_rules', modulo: 1, nome: 'Regras de comissão' },
  { rota: 'general/discount_rules', modulo: 1, nome: 'Regras de desconto' },
  { rota: 'general/distribution_centers', modulo: 1, nome: 'Centros de distribuição' },
  { rota: 'general/drivers', modulo: 1, nome: 'Motoristas' },
  { rota: 'general/environments', modulo: 1, nome: 'Ambientes' },
  { rota: 'general/fcp_rules', modulo: 1, nome: 'Regras de FCP' },
  { rota: 'general/gnre_details', modulo: 1, nome: 'Detalhamentos GNRe' },
  { rota: 'general/gnre_documents', modulo: 1, nome: 'Documentos GNRe' },
  { rota: 'general/gnre_extra_fields', modulo: 1, nome: 'Campos extras GNRe' },
  { rota: 'general/gnre_products', modulo: 1, nome: 'Produtos GNRe' },
  { rota: 'general/gnre_revenues', modulo: 1, nome: 'Receitas GNRe' },
  { rota: 'general/grade_characteristics', modulo: 1, nome: 'Características de grade' },
  { rota: 'general/grades', modulo: 1, nome: 'Grades' },
  { rota: 'general/group_mesh', modulo: 1, nome: 'Rede e Grupos' },
  { rota: 'general/groups', modulo: 1, nome: 'Grupos' },
  { rota: 'general/insurers', modulo: 1, nome: 'Seguradoras' },
  { rota: 'general/ipi_rules', modulo: 1, nome: 'Regras de IPI e II' },
  { rota: 'general/iss_rules', modulo: 1, nome: 'Regras de ISS' },
  { rota: 'general/localities', modulo: 1, nome: 'Localidades' },
  { rota: 'general/other_expenses', modulo: 1, nome: 'Composição de outras despesas' },
  { rota: 'general/order_lots', modulo: 1, nome: 'Formar lote (lotes de pedidos)' },
  { rota: 'general/order_types', modulo: 1, nome: 'Tipos de pedido' },
  { rota: 'general/os_types', modulo: 1, nome: 'Tipos de OS' },
  { rota: 'general/product_classifications', modulo: 1, nome: 'Classificação de produtos' },
  { rota: 'general/product_labels', modulo: 1, nome: 'Etiquetas do produto' },
  { rota: 'general/product_models', modulo: 1, nome: 'Modelos de produto' },
  { rota: 'general/products', modulo: 1, nome: 'Produtos' },
  { rota: 'general/products_bulk', modulo: 1, nome: 'Alteração dinâmica de produtos',
    semBaixarCsv: 'o menu Exportar desta tela exporta a prévia da alteração (de → para), que só existe depois de "Ver prévia"' },
  { rota: 'general/providers', modulo: 1, nome: 'Fornecedores' },
  { rota: 'general/quotes', modulo: 1, nome: 'Orçamentos' },
  { rota: 'general/regions', modulo: 1, nome: 'Regiões' },
  { rota: 'general/sale_block_exceptions', modulo: 1, nome: 'Exceções de bloqueio de vendas' },
  { rota: 'general/sales', modulo: 1, nome: 'Pedidos' },
  { rota: 'general/order_control', modulo: 1, nome: 'Controle de pedidos',
    sessionStorage: { controle_pedidos_filtros: JSON.stringify({ visao: 'lista' }) } },
  { rota: 'general/sales_management/dashboard', modulo: 1, nome: 'Gestão de Vendas: Dashboard (carteira)' },
  { rota: 'general/sales_goals', modulo: 1, nome: 'Metas de vendas' },
  { rota: 'general/sales_goals/dashboard', modulo: 1, nome: 'Dashboard de metas' },
  { rota: 'general/sales_ranking', modulo: 1, nome: 'Ranqueamento de Vendas' },
  { rota: 'general/sales_ranking/tempo_real', modulo: 1, nome: 'Ranqueamento em Tempo Real' },
  { rota: 'general/scrap_control', modulo: 1, nome: 'Controle de Sucata' },
  { rota: 'general/series', modulo: 1, nome: 'Séries' },
  { rota: 'general/service_groups', modulo: 1, nome: 'Grupos de serviços' },
  { rota: 'general/service_kits', modulo: 1, nome: 'Serviços padronizados' },
  { rota: 'general/service_types', modulo: 1, nome: 'Tipos de serviços' },
  { rota: 'general/services', modulo: 1, nome: 'Serviços' },
  { rota: 'general/standard_kits', modulo: 1, nome: 'Padronizados' },
  { rota: 'general/status', modulo: 1, nome: 'Status' },
  { rota: 'crm/midias', modulo: 6, nome: 'Mídias' },
  { rota: 'crm/campanhas', modulo: 6, nome: 'Campanhas' },
  { rota: 'crm/eventos', modulo: 6, nome: 'Eventos' },
  { rota: 'general/subgroups', modulo: 1, nome: 'Subgrupos' },
  { rota: 'general/subregions', modulo: 1, nome: 'Sub-regiões' },
  { rota: 'general/tax_class', modulo: 1, nome: 'Classificações Fiscais' },
  { rota: 'general/transactions', modulo: 1, nome: 'Transações' },
  { rota: 'general/unit_measurement', modulo: 1, nome: 'Unidades de medida' },
  { rota: 'general/user_groups', modulo: 1, nome: 'Grupos de usuários' },
  { rota: 'general/vehicle_types', modulo: 1, nome: 'Tipos de veículo' },
  { rota: 'general/vehicles', modulo: 1, nome: 'Veículos' },
  { rota: 'general/vehicles_brands', modulo: 1, nome: 'Marcas de veículos' },
  { rota: 'general/vehicles_models', modulo: 1, nome: 'Modelos de veículos' },
  { rota: 'general/warranties', modulo: 1, nome: 'Garantias' },
  { rota: 'general/work_orders', modulo: 1, nome: 'Ordens de serviço' },
  { rota: 'general/sales_contracts', modulo: 1, nome: 'Contratos' },
  { rota: 'sales/commissions', modulo: 1, nome: 'Gerenciador de comissões' },
  { rota: 'sales/commission_generator', modulo: 1, nome: 'Gerador de comissões',
    semColunas: 'tela de processamento (como o Gerador do desktop): a grid é a lista fixa dos faturamentos a gerar',
    semFiltroAvancado: 'tela de processamento: os filtros são os do Gerador do desktop (período, vendedor, empresa)' },
  { rota: 'sales/mdfe', modulo: 1, nome: 'MDF-e' },
  { rota: 'sales/received_documents', modulo: 1, nome: 'Documentos fiscais recebidos' },
  { rota: 'sales/separation_occurrences', modulo: 1, nome: 'Ocorrências da separação' },
  { rota: 'sales/sales_cost_profit', modulo: 1, nome: 'Vendas, custos e lucros' },
  { rota: 'sales/delivery_occurrences', modulo: 1, nome: 'Ocorrências de entrega' },
  { rota: 'sales/orders_by_product', modulo: 1, nome: 'Pedidos por produto' },
  { rota: 'sales/rented_products', modulo: 1, nome: 'Produtos locados' },
  { rota: 'sales/pending_products', modulo: 1, nome: 'Produtos pendentes' },
  { rota: 'sales/products_without_movement', modulo: 1, nome: 'Produtos sem movimentação' },
  { rota: 'sales/billing_summary', modulo: 1, nome: 'Resumo de faturamentos' },

  // ---- Módulo 2 · Compra e Estoque ----
  { rota: 'purchase/additional_margins', modulo: 2, nome: 'Margens adicionais' },
  { rota: 'purchase/addressing', modulo: 2, nome: 'Endereços' },
  { rota: 'purchase/addressing_area', modulo: 2, nome: 'Áreas de endereçamento' },
  { rota: 'purchase/addressing_sector', modulo: 2, nome: 'Setores de endereçamento' },
  { rota: 'purchase/departaments', modulo: 2, nome: 'Departamentos' },
  { rota: 'purchase/lot_series', modulo: 2, nome: 'Lotes e séries' },
  { rota: 'purchase/margin_levels', modulo: 2, nome: 'Níveis de margem' },
  { rota: 'purchase/price_tables', modulo: 2, nome: 'Tabelas de preços' },
  { rota: 'purchase/product_unlock', modulo: 2, nome: 'Desbloqueio de produtos',
    semBaixarCsv: 'a exportação desta tela pergunta antes se é dos produtos marcados ou de todos os filtrados' },
  { rota: 'purchase/purchase_needs', modulo: 2, nome: 'Necessidade de compra' },
  { rota: 'purchase/purchase_orders', modulo: 2, nome: 'Pedidos de compra' },
  { rota: 'purchase/purchase_quotes', modulo: 2, nome: 'Orçamentos de compra' },
  { rota: 'purchase/purchase_requests', modulo: 2, nome: 'Solicitações de compra' },
  { rota: 'purchase/quotations', modulo: 2, nome: 'Cotações' },
  { rota: 'purchase/sectors', modulo: 2, nome: 'Setores de Estoque' },
  { rota: 'purchase/stock_adjustments', modulo: 2, nome: 'Acertos de estoque' },
  { rota: 'purchase/stock_movement', modulo: 2, nome: 'Movimentação de estoque' },
  { rota: 'purchase/stock_sheet', modulo: 2, nome: 'Planilha do estoque geral' },
  { rota: 'purchase/stock_requisitions', modulo: 2, nome: 'Requisições' },
  { rota: 'purchase/supplier_rating', modulo: 2, nome: 'Avaliação de fornecedores' },
  { rota: 'purchase/supplier_occurrences', modulo: 2, nome: 'Ocorrências de fornecedor' },
  { rota: 'purchase/stock_transfers', modulo: 2, nome: 'Transferências entre setores' },
  { rota: 'purchase/assembly_batch', modulo: 2, nome: 'Lotes de montagem' },
  { rota: 'purchase/assembly_needs', modulo: 2, nome: 'Necessidades de montagem' },

  // ---- Módulo 3 · Financeiro ----
  { rota: 'financial/banks', modulo: 3, nome: 'Bancos' },
  { rota: 'financial/bill_discounts', modulo: 3, nome: 'Descontos de duplicatas' },
  { rota: 'financial/card_brands', modulo: 3, nome: 'Redes e bandeiras' },
  { rota: 'financial/cash_summary', modulo: 3, nome: 'Resumo de caixa' },
  { rota: 'financial/client_credits', modulo: 3, nome: 'Créditos de clientes' },
  { rota: 'financial/collections', modulo: 3, nome: 'Cobranças' },
  { rota: 'financial/collection_letters', modulo: 3, nome: 'Modelos de carta de cobrança' },
  { rota: 'financial/costs_center', modulo: 3, nome: 'Centro de Custo' },
  { rota: 'financial/dre_models', modulo: 3, nome: 'Modelos de DRE' },
  { rota: 'financial/dre_variables', modulo: 3, nome: 'Variáveis do DRE' },
  { rota: 'financial/financial_indexes', modulo: 3, nome: 'Índice financeiro' },
  { rota: 'financial/financial_plan', modulo: 3, nome: 'Plano Financeiro' },
  { rota: 'financial/holidays', modulo: 3, nome: 'Feriados' },
  { rota: 'financial/issued_checks', modulo: 3, nome: 'Cheques emitidos' },
  { rota: 'financial/received_checks', modulo: 3, nome: 'Cheques recebidos' },
  { rota: 'financial/check_deposits', modulo: 3, nome: 'Depósitos de cheques' },
  { rota: 'financial/scenarios', modulo: 3, nome: 'Cenários' },
  { rota: 'financial/check_discounts', modulo: 3, nome: 'Descontos de cheques' },
  { rota: 'financial/movement_accounts', modulo: 3, nome: 'Contas Movimento' },
  { rota: 'financial/payment_form', modulo: 3, nome: 'Formas de pagamento' },
  { rota: 'financial/payment_links', modulo: 3, nome: 'Links de pagamento' },
  { rota: 'financial/payment_remittance', modulo: 3, nome: 'Pagamentos por remessa' },
  { rota: 'financial/collection_remittance', modulo: 3, nome: 'Remessas de cobrança' },
  { rota: 'financial/payments', modulo: 3, nome: 'Pagamentos' },
  { rota: 'financial/payments/alteracao_dinamica', modulo: 3, nome: 'Alteração dinâmica (pagamentos)' },
  { rota: 'financial/project_activities', modulo: 3, nome: 'Atividades do projeto' },
  { rota: 'financial/projects', modulo: 3, nome: 'Projetos' },
  { rota: 'project/projects', modulo: 7, nome: 'Projetos (módulo Projetos)' },
  { rota: 'project/project_activities', modulo: 7, nome: 'Atividades (módulo Projetos)' },
  { rota: 'project/projects_summary', modulo: 7, nome: 'Resumo dos projetos' },
  { rota: 'project/tasks', modulo: 7, nome: 'Tarefas dos projetos' },
  { rota: 'project/my_tasks', modulo: 7, nome: 'Minhas tarefas' },
  { rota: 'project/home', modulo: 7, nome: 'Tela inicial de Projetos', telaInicial: 'tela inicial (carteira de projetos): sem grid; confere abertura, cabeçalho com Ajuda, erros e o celular' },
  { rota: 'project/project_panel', modulo: 7, nome: 'Painel do projeto', telaInicial: 'painel de um projeto (consulta no visual das telas iniciais): sem grid; confere abertura, cabeçalho com Ajuda, erros e o celular' },
  { rota: 'financial/provider_credits', modulo: 3, nome: 'Créditos de fornecedores' },
  { rota: 'financial/corporate_cards', modulo: 3, nome: 'Cartões corporativos' },
  { rota: 'financial/corporate_card_purchases', modulo: 3, nome: 'Compras no cartão corporativo' },
  { rota: 'financial/corporate_card_invoices', modulo: 3, nome: 'Faturas do cartão corporativo' },
  { rota: 'financial/receipt_type', modulo: 3, nome: 'Tipo de Pag./Receb.' },
  { rota: 'financial/receipts', modulo: 3, nome: 'Recebimentos' },
  { rota: 'financial/receipts/alteracao_dinamica', modulo: 3, nome: 'Alteração dinâmica (recebimentos)' },
  { rota: 'financial/scrap_quotes', modulo: 3, nome: 'Cotação de sucata' },
  { rota: 'financial/travel_expenses', modulo: 3, nome: 'Despesas de viagem' },

  // ---- Módulo 8 · Imobiliária ----
  { rota: 'realty/activity_branches', modulo: 8, nome: 'Ramos de atividade' },
  { rota: 'realty/administration_contracts', modulo: 8, nome: 'Lista de contratos de administração' },
  { rota: 'realty/administration_extras', modulo: 8, nome: 'Lançamentos extras do proprietário' },
  { rota: 'realty/administration_types', modulo: 8, nome: 'Tipos de administração' },
  { rota: 'realty/income_tax_reductions', modulo: 8, nome: 'Tabela de isenção e redução do IR' },
  { rota: 'realty/income_tax_tables', modulo: 8, nome: 'Tabela do imposto de renda - pessoa física' },
  { rota: 'realty/properties', modulo: 8, nome: 'Imóveis' },
  { rota: 'realty/expired_leases', modulo: 8, nome: 'Contratos de locação vencidos' },
  { rota: 'realty/store_billings', modulo: 8, nome: 'Faturamento de loja' },
  { rota: 'realty/lease_orders', modulo: 8, nome: 'Ordens de faturamento de aluguel' },
  { rota: 'realty/transfer_orders', modulo: 8, nome: 'Ordens de faturamento de repasse' },
  { rota: 'realty/owner_receipts', modulo: 8, nome: 'Recibos do proprietário' },
  { rota: 'realty/custom_transfers', modulo: 8, nome: 'Repasse personalizado' },
  { rota: 'realty/general_parameters', modulo: 8, nome: 'Parâmetros gerais da Imobiliária' },
  { rota: 'realty/lease_history', modulo: 8, nome: 'Histórico de locações' },
  { rota: 'realty/property_receipts', modulo: 8, nome: 'Recebimentos por imóvel' },
  { rota: 'realty/rent_movement', modulo: 8, nome: 'Movimento de aluguel por período' },
  { rota: 'realty/income_tax_orders', modulo: 8, nome: 'Consulta imposto de renda' },

  // ---- Módulo 4 · Contábil e Escrita ----
  { rota: 'accounting/accounting_plan', modulo: 4, nome: 'Plano contábil' },
  { rota: 'accounting/competences', modulo: 4, nome: 'Competências' },
  { rota: 'accounting/lots', modulo: 4, nome: 'Lote de lançamentos' },
  { rota: 'realty/dimob', modulo: 8, nome: 'Consulta Dimob' },
  { rota: 'realty/rent_adjustments', modulo: 8, nome: 'Reajuste anual de aluguel' },

  // ---- Módulo 9 · PPCP ----
  { rota: 'ppcp/cadastros/celulas', modulo: 9, nome: 'Células de trabalho' },
  { rota: 'ppcp/cadastros/conjuntos', modulo: 9, nome: 'Conjuntos' },
  { rota: 'ppcp/cadastros/ferramentas', modulo: 9, nome: 'Ferramentas' },
  { rota: 'ppcp/cadastros/horarios', modulo: 9, nome: 'Horários de trabalho' },
  { rota: 'ppcp/cadastros/maquinas', modulo: 9, nome: 'Máquinas' },
  { rota: 'ppcp/cadastros/motivos_perda', modulo: 9, nome: 'Motivos de perda' },
  { rota: 'ppcp/cadastros/operadores', modulo: 9, nome: 'Operadores' },
  { rota: 'ppcp/cadastros/recursos', modulo: 9, nome: 'Recursos' },
  { rota: 'ppcp/operations_panel', modulo: 9, nome: 'Operações/Apontamentos' },
  { rota: 'ppcp/production_orders', modulo: 9, nome: 'Ordens de produção' },
  { rota: 'ppcp/routings', modulo: 9, nome: 'Roteiros de produção' },
  { rota: 'ppcp/reworks', modulo: 9, nome: 'Retrabalhos' },

  // ---- Módulo 11 · Parâmetros e Configurações ----
  { rota: 'param/companies', modulo: 11, nome: 'Empresas' },
  { rota: 'param/label_models', modulo: 11, nome: 'Configurações de etiquetas' },
  { rota: 'param/document_models', modulo: 11, nome: 'Modelos de documentos' },
  { rota: 'param/novidades', modulo: 11, nome: 'Novidades' },
  { rota: 'param/user_log', modulo: 11, nome: 'Log de usuário' },
  { rota: 'param/integracoes/pendencias', modulo: 11, nome: 'Pendências de integração' },
  { rota: 'param/integracoes/xkeychat/envios', modulo: 11, nome: 'Envios do XKEYchat' },
  { rota: 'param/integracoes/magento2/pedidos', modulo: 11, nome: 'Pedidos do Magento 2' },
  { rota: 'param/integracoes/xkey-marketplace/pedidos', modulo: 11, nome: 'Pedidos do Xkey Marketplace' },
];

// Têm <table class="grid-padrao">, mas não são telas de listagem: ficam fora do teste, com o motivo.
const FORA_DO_TESTE = [
  { rota: 'financial/conciliations', modulo: 3, nome: 'Conciliação bancária', motivo: 'tela de operação com três abas (extrato, lançamentos e saldos); no celular o extrato vira cartões' },
  { rota: 'financial/card_reconciliation', modulo: 3, nome: 'Conciliação de cartões', motivo: 'tela de operação (prévia da conciliação dos cartões com a adquirente, montada de uma vez)' },
  { rota: 'financial/marketplace_reconciliation', modulo: 3, nome: 'Conciliação marketplace', motivo: 'tela de operação (vendas do relatório de liberações do Mercado Pago montadas de uma vez por conta e período, sem colunas escolhidas nem filtro avançado)' },
  { rota: 'financial/approval_levels', modulo: 3, nome: 'Alçadas de aprovação', motivo: 'configuração em seis abas, cada uma com a sua grid (não é uma listagem única)' },
  { rota: 'financial/cash_flow', modulo: 3, nome: 'Fluxo de caixa', motivo: 'relatório (grade montada por período, sem DataTables)' },
  { rota: 'financial/cash_movement', modulo: 3, nome: 'Movimento de caixa', motivo: 'tela de operação do caixa (lançamentos do caixa aberto)' },
  { rota: 'financial/check_books', modulo: 3, nome: 'Talões de Cheques', motivo: 'cadastro em tela única; a grid é a dos talões dentro do formulário' },
  { rota: 'financial/dre', modulo: 3, nome: 'DRE Gerencial', motivo: 'relatório (DRE Gerencial)' },
  { rota: 'financial/payables_import', modulo: 3, nome: 'Importar contas a pagar', motivo: 'utilitário de importação (a grid é a conferência do arquivo)' },
  { rota: 'financial/recalculations/accounts', modulo: 3, nome: 'Recalcular saldo das contas', motivo: 'utilitário de recálculo' },
  { rota: 'financial/recalculations/clients', modulo: 3, nome: 'Recalcular crédito dos clientes', motivo: 'utilitário de recálculo' },
  { rota: 'financial/recalculations/providers', modulo: 3, nome: 'Recalcular crédito de fornecedores', motivo: 'utilitário de recálculo' },
  { rota: 'financial/title_grouping/payments', modulo: 3, nome: 'Agrupar pagamentos', motivo: 'tela de operação (agrupar títulos), com duas grids' },
  { rota: 'financial/title_grouping/receipts', modulo: 3, nome: 'Agrupar recebimentos', motivo: 'tela de operação (agrupar títulos), com duas grids' },
  { rota: 'ppcp/loading_forecast', modulo: 9, nome: 'Previsão de carregamento', motivo: 'relatório agrupado por data, com uma grid para cada grupo' },
  { rota: 'ppcp/reworks/analysis', modulo: 9, nome: 'Análise de retrabalhos', motivo: 'painel de análise (indicadores e gráficos; as tabelas são o detalhe do painel)' },
  { rota: 'crm/cards', modulo: 6, nome: 'Cartões', motivo: 'painel do CRM e BI (indicadores e gráficos; a tabela é o detalhe do painel)' },
  { rota: 'crm/cash_flow', modulo: 6, nome: 'Fluxo de caixa realizado', motivo: 'painel do CRM e BI (indicadores e gráficos; a tabela é o detalhe do painel)' },
  { rota: 'crm/cross_sell', modulo: 6, nome: 'Cross-sell', motivo: 'painel do CRM e BI (indicadores e gráficos; a tabela é o detalhe do painel)' },
  { rota: 'crm/customers', modulo: 6, nome: 'Segmentação de clientes', motivo: 'painel do CRM e BI (indicadores e gráficos; a tabela é o detalhe do painel)' },
  { rota: 'crm/reactivation', modulo: 6, nome: 'Reativação de clientes', motivo: 'painel do CRM e BI (indicadores e gráficos; a lista de clientes para reativar é o detalhe do painel)' },
  { rota: 'crm/payables', modulo: 6, nome: 'Contas a pagar', motivo: 'painel do CRM e BI (indicadores e gráficos; a tabela é o detalhe do painel)' },
  { rota: 'crm/products', modulo: 6, nome: 'Segmentação de produtos', motivo: 'painel do CRM e BI (indicadores e gráficos; a tabela é o detalhe do painel)' },
  { rota: 'crm/grades', modulo: 6, nome: 'Segmentação de grade', motivo: 'painel do CRM e BI (indicadores e gráficos; a tabela é o detalhe do painel)' },
  { rota: 'crm/profitability', modulo: 6, nome: 'Lucratividade de pedidos', motivo: 'painel do CRM e BI (indicadores e gráficos; a tabela é o detalhe do painel)' },
  { rota: 'crm/purchase_orders', modulo: 6, nome: 'Pedidos de compra', motivo: 'painel do CRM e BI (indicadores e gráficos; a tabela é o detalhe do painel)' },
  { rota: 'crm/receivables', modulo: 6, nome: 'Contas a receber', motivo: 'painel do CRM e BI (indicadores e gráficos; a tabela é o detalhe do painel)' },
  { rota: 'crm/services', modulo: 6, nome: 'Serviços', motivo: 'painel do CRM e BI (indicadores e gráficos; a tabela é o detalhe do painel)' },
  { rota: 'crm/stock_evolution', modulo: 6, nome: 'Evolução do estoque', motivo: 'painel do CRM e BI (indicadores e gráficos; a tabela é o detalhe do painel)' },
];

// Listagens dos módulos contratados à parte instalados ao lado do front (rotas_modulos.js): sem o módulo, nada muda
ROTAS.push(...require('./rotas_modulos')());

module.exports = ROTAS;
// Telas do menu que têm grid-padrao mas não são listagens (não entram no teste); o levantar.js as ignora
module.exports.FORA_DO_TESTE = FORA_DO_TESTE;
