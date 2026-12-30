<?php

use CodeIgniter\Router\RouteCollection;

/**
 * Rotas do Maestria ERP. A configuração do roteador (controller padrão Modulos, auto-routing antigo ligado)
 * fica em app/Config/Routing.php, e o tipo de auto-routing em app/Config/Feature.php.
 *
 * @var RouteCollection $routes
 */

$routes->group('', ['filter'=>'auth'], function($routes) {
    // Autorização do assistente de IA (Claude, ChatGPT), aberta por ele no navegador
    $routes->get('assistente/autorizar', 'Assistente::autorizar');
    $routes->post('assistente/responder', 'Assistente::responder');
    $routes->get('assistente/endereco', 'Assistente::endereco');
    $routes->get('modulos', 'Modulos::index');
    $routes->get('modulos/(:num)', 'Modulos::index/$1');
    // Tela inicial (busca de telas, banner MaestriaTech e notificações): ir/ entra no módulo e abre a tela
    $routes->get('modulos/ir/(:num)', 'Modulos::ir/$1');
    $routes->get('modulos/trocar_empresa', 'Modulos::trocarEmpresa');
    // Supervisor ou acesso restrito assume a sessão de outro colaborador (desloga atual e loga no alvo)
    $routes->post('auth/acessar_como', 'Auth::acessarComo');
    // Sino de notificações da barra superior (arquivos gerados em segundo plano só saem por baixar/)
    $routes->get('notificacoes', 'Notificacoes::listar');
    $routes->post('notificacoes/lida/(:num)', 'Notificacoes::lida/$1');
    $routes->post('notificacoes/lidas', 'Notificacoes::lidas');
    $routes->get('notificacoes/baixar/(:num)', 'Notificacoes::baixar/$1');
    // Exportação de listagem grande em segundo plano (helpers/exportacao.js)
    $routes->post('notificacoes/exportar', 'Notificacoes::exportar');
    $routes->post('notificacoes/exportar/processar/(:num)', 'Notificacoes::processarExportacao/$1');
});

$routes->group('', ['filter'=>['auth','modulo']], function($routes) {
    $routes->group('purchases', function($routes) {
        $routes->get('', 'Purchases::index');
        $routes->post('api_get', 'Purchases::api_get');
        $routes->get('details/(:num)', 'Purchases::details/$1');
    });
    
    $routes->group('users', function($routes) {
        $routes->get('profile', 'Users::profile');
        // Foto do perfil: arquivo na pasta da empresa (cad_vend.FOTO_PERFIL guarda só o nome)
        $routes->post('foto', 'Users::enviarFoto');
        $routes->get('foto/(:num)', 'Users::foto/$1');
    });
    $routes->group('configs', function($routes) {
        $routes->get('api_get_categorias', 'Configs::api_get_categorias');
    });

    $routes->group('sales', ["namespace" => "App\Controllers\Sales"], function($routes) {
        $routes->get('home', 'Dashboard::index');
        $routes->get('dashboard', 'Dashboard::index');
        $routes->get('dashboard_sellers', 'Dashboard_sellers::index');
        $routes->get('separation_occurrences', 'Separation_occurrences::index');
        $routes->get('separation_occurrences/exportar/(:alpha)', 'Separation_occurrences::exportar/$1');
        // Relatórios gerenciais > Produtos pendentes (025; desktop VENDAS/RelProdVendidos.pas; API /produtos_pendentes)
        $routes->get('pending_products', 'Pending_products::index');
        $routes->get('pending_products/exportar/(:alpha)', 'Pending_products::exportar/$1');
        // Relatórios gerenciais > Produtos sem movimentação (1044; desktop u_relProdutosSemMovimentacao.pas; API /produtos_sem_movimento)
        $routes->get('products_without_movement', 'Products_without_movement::index');
        $routes->get('products_without_movement/exportar/(:alpha)', 'Products_without_movement::exportar/$1');

        // Relatórios gerenciais > Resumo de faturamentos (342; desktop VENDAS/RelResumoFatur.pas; API /resumo_faturamentos)
        $routes->get('billing_summary', 'Billing_summary::index');
        $routes->get('billing_summary/exportar/(:alpha)', 'Billing_summary::exportar/$1');

        // Relatórios gerenciais > Vendas, custos e lucros (321; desktop VENDAS/RelVendaCustoLucroProd.pas; API /vendas_custos_lucros)
        $routes->get('sales_cost_profit', 'Sales_cost_profit::index');
        $routes->get('sales_cost_profit/exportar/(:alpha)', 'Sales_cost_profit::exportar/$1');

        // Comissões > Gerenciador de comissões (API /comissao_gerenciador)
        $routes->get('commissions', 'Commissions::index');
        $routes->get('commissions/exportar/(:alpha)', 'Commissions::exportar/$1');
        // Comissões > Gerador de comissões (API /comissao_gerador; desktop GeradorComissao.pas, permissão 344)
        $routes->get('commission_generator', 'Commission_generator::index');
        $routes->get('commission_generator/exportar/(:alpha)', 'Commission_generator::exportar/$1');
        // Relatórios gerenciais > Comissões (365.01; desktop VENDAS/RelComiss.pas; API /relatorio_comissoes)
        $routes->get('commission_report', 'Commission_report::index');
        $routes->get('commission_report/exportar/(:alpha)/(:alpha)', 'Commission_report::exportar/$1/$2');

        // Ocorrências de entrega (arquivo OCOREN das transportadoras; API /ocorrencias_entrega)
        $routes->get('delivery_occurrences', 'Delivery_occurrences::index');
        $routes->get('delivery_occurrences/exportar/(:alpha)', 'Delivery_occurrences::exportar/$1');
        $routes->get('delivery_occurrences/relatorio/(:alpha)', 'Delivery_occurrences::relatorio/$1');

        // Relatórios gerenciais > Pedidos por produto (API /pedidos_produto; desktop PedidosProduto.pas, permissão 026)
        $routes->get('orders_by_product', 'Orders_by_product::index');
        $routes->get('orders_by_product/exportar/(:alpha)', 'Orders_by_product::exportar/$1');

        // Relatórios gerenciais > Produtos locados (API /produtos_locados; desktop RelProdutosLocados.pas, permissão 1042)
        $routes->get('rented_products', 'Rented_products::index');
        $routes->get('rented_products/exportar/(:alpha)', 'Rented_products::exportar/$1');

        $routes->get('mdfe', 'Mdfe::index');
        $routes->get('mdfe/view/(:num)', 'Mdfe::view/$1');
        $routes->get('mdfe/damdfe/(:num)', 'Mdfe::damdfe/$1');
        $routes->get('mdfe/create', 'Mdfe::create');
        $routes->get('mdfe/edit/(:num)', 'Mdfe::edit/$1');
        $routes->get('mdfe/exportar/(:alpha)', 'Mdfe::exportar/$1');

        // Documentos fiscais recebidos (MD-e e Distribuição DF-e de NF-e e CT-e; API /dfe)
        $routes->get('received_documents', 'Received_documents::index');
        $routes->get('received_documents/configuracao', 'Received_documents::configuracao');
        $routes->get('received_documents/danfe/(:num)', 'Received_documents::danfe/$1');
        $routes->get('received_documents/xml/(:num)', 'Received_documents::xml/$1');
        $routes->get('received_documents/exportar/(:alpha)', 'Received_documents::exportar/$1');

        // Notas de débito de antecipações (Reforma Tributária, 1053; API /nota_debito_antecipacao)
        $routes->get('nota_debito_antecipacao', 'Nota_debito_antecipacao::index');
        $routes->get('nota_debito_antecipacao/exportar/(:alpha)', 'Nota_debito_antecipacao::exportar/$1');
    });

    $routes->group('general', ["namespace" => "App\Controllers\General"], function($routes) {
        $routes->get('groups', 'Groups::index');
        $routes->get('groups/create', 'Groups::create');
        $routes->get('groups/edit/(:num)', 'Groups::edit/$1');
        $routes->get('groups/view/(:num)', 'Groups::view/$1');
        $routes->get('groups/exportar/(:alpha)', 'Groups::exportar/$1');
        
        $routes->get('subgroups', 'Subgroups::index');
        $routes->get('subgroups/create', 'Subgroups::create');
        $routes->get('subgroups/edit/(:num)', 'Subgroups::edit/$1');
        $routes->get('subgroups/view/(:num)', 'Subgroups::view/$1');
        $routes->get('subgroups/exportar/(:alpha)', 'Subgroups::exportar/$1');

        $routes->get('clients', 'Clients::index');
        $routes->get('clients/create', 'Clients::create');
        $routes->get('clients/edit/(:num)', 'Clients::edit/$1');
        $routes->get('clients/view/(:num)', 'Clients::view/$1');
        $routes->get('clients/posicao/(:num)', 'Clients::posicao/$1');
        $routes->get('clients/conta_corrente/(:num)/(:alpha)', 'Clients::contaCorrente/$1/$2');
        $routes->get('clients/exportar/(:alpha)', 'Clients::exportar/$1');
        $routes->get('clients/relatorio', 'Clients::relatorio');
        $routes->get('clients/relatorio/gerar/(:alpha)', 'Clients::relatorioGerar/$1');
        $routes->post('clients/relatorio/agendar', 'Clients::relatorioAgendar');
        $routes->post('clients/relatorio/processar/(:num)', 'Clients::relatorioProcessar/$1');

        // Clientes > Alterações dinâmicas (vendedor, tabela de preço, rede/grupo e situação de vários clientes)
        $routes->get('clients_bulk', 'Clients_bulk::index');
        $routes->get('clients_bulk/exportar/(:alpha)', 'Clients_bulk::exportar/$1');

        $routes->get('regions', 'Regions::index');
        $routes->get('regions/create', 'Regions::create');
        $routes->get('regions/edit/(:num)', 'Regions::edit/$1');
        $routes->get('regions/view/(:num)', 'Regions::view/$1');
        $routes->get('regions/exportar/(:alpha)', 'Regions::exportar/$1');

        // Editora > Cadastro > Tipo de periódico (401), Periodicidade (402) e Periódico (403)
        $routes->get('periodical_types', 'Periodical_types::index');
        $routes->get('periodical_types/create', 'Periodical_types::create');
        $routes->get('periodical_types/edit/(:num)', 'Periodical_types::edit/$1');
        $routes->get('periodical_types/view/(:num)', 'Periodical_types::view/$1');
        $routes->get('periodical_types/exportar/(:alpha)', 'Periodical_types::exportar/$1');
        $routes->get('periodicities', 'Periodicities::index');
        $routes->get('periodicities/create', 'Periodicities::create');
        $routes->get('periodicities/edit/(:num)', 'Periodicities::edit/$1');
        $routes->get('periodicities/view/(:num)', 'Periodicities::view/$1');
        $routes->get('periodicities/exportar/(:alpha)', 'Periodicities::exportar/$1');
        $routes->get('periodicals', 'Periodicals::index');
        $routes->get('periodicals/create', 'Periodicals::create');
        $routes->get('periodicals/edit/(:num)', 'Periodicals::edit/$1');
        $routes->get('periodicals/view/(:num)', 'Periodicals::view/$1');
        $routes->get('periodicals/exportar/(:alpha)', 'Periodicals::exportar/$1');
        $routes->get('periodical_media', 'Periodical_media::index');
        $routes->get('periodical_media/create', 'Periodical_media::create');
        $routes->get('periodical_media/edit/(:num)', 'Periodical_media::edit/$1');
        $routes->get('periodical_media/view/(:num)', 'Periodical_media::view/$1');
        $routes->get('periodical_media/exportar/(:alpha)', 'Periodical_media::exportar/$1');

        $routes->get('group_mesh', 'Group_mesh::index');
        $routes->get('group_mesh/create', 'Group_mesh::create');
        $routes->get('group_mesh/edit/(:num)', 'Group_mesh::edit/$1');
        $routes->get('group_mesh/view/(:num)', 'Group_mesh::view/$1');
        $routes->get('group_mesh/exportar/(:alpha)', 'Group_mesh::exportar/$1');
        // Logo / imagem da rede (proxy da API, que pede o token; usada também na Previsão de carregamento)
        $routes->get('group_mesh/logo/(:segment)', 'Group_mesh::logo/$1');

        $routes->get('activities', 'Activities::index');
        $routes->get('activities/create', 'Activities::create');
        $routes->get('activities/edit/(:num)', 'Activities::edit/$1');
        $routes->get('activities/view/(:num)', 'Activities::view/$1');
        $routes->get('activities/exportar/(:alpha)', 'Activities::exportar/$1');

        // Clientes > Aniversariantes (clientes, contatos e sócios)
        $routes->get('birthdays', 'Birthdays::index');
        $routes->get('birthdays/exportar/(:alpha)', 'Birthdays::exportar/$1');

        $routes->get('subregions', 'Subregions::index');
        $routes->get('subregions/create', 'Subregions::create');
        $routes->get('subregions/edit/(:num)', 'Subregions::edit/$1');
        $routes->get('subregions/view/(:num)', 'Subregions::view/$1');
        $routes->get('subregions/exportar/(:alpha)', 'Subregions::exportar/$1');

        $routes->get('brands', 'Brands::index');
        $routes->get('brands/create', 'Brands::create');
        $routes->get('brands/edit/(:num)', 'Brands::edit/$1');
        $routes->get('brands/view/(:num)', 'Brands::view/$1');
        $routes->get('brands/exportar/(:alpha)', 'Brands::exportar/$1');

        $routes->get('categories', 'Categories::index');
        $routes->get('categories/create', 'Categories::create');
        $routes->get('categories/edit/(:num)', 'Categories::edit/$1');
        $routes->get('categories/view/(:num)', 'Categories::view/$1');
        $routes->get('categories/exportar/(:alpha)', 'Categories::exportar/$1');

        $routes->get('unit_measurement', 'Unit_measurement::index');
        $routes->get('unit_measurement/create', 'Unit_measurement::create');
        $routes->get('unit_measurement/edit/(:num)', 'Unit_measurement::edit/$1');
        $routes->get('unit_measurement/view/(:num)', 'Unit_measurement::view/$1');
        $routes->get('unit_measurement/exportar/(:alpha)', 'Unit_measurement::exportar/$1');

        $routes->get('environments', 'Environments::index');
        $routes->get('environments/create', 'Environments::create');
        $routes->get('environments/edit/(:num)', 'Environments::edit/$1');
        $routes->get('environments/view/(:num)', 'Environments::view/$1');
        $routes->get('environments/exportar/(:alpha)', 'Environments::exportar/$1');

        $routes->get('warranties', 'Warranties::index');
        $routes->get('warranties/create', 'Warranties::create');
        $routes->get('warranties/edit/(:num)', 'Warranties::edit/$1');
        $routes->get('warranties/view/(:num)', 'Warranties::view/$1');
        $routes->get('warranties/exportar/(:alpha)', 'Warranties::exportar/$1');

        $routes->get('series', 'Series::index');
        $routes->get('series/create', 'Series::create');
        $routes->get('series/edit/(:num)', 'Series::edit/$1');
        $routes->get('series/view/(:num)', 'Series::view/$1');
        $routes->get('series/exportar/(:alpha)', 'Series::exportar/$1');

        $routes->get('insurers', 'Insurers::index');
        $routes->get('insurers/create', 'Insurers::create');
        $routes->get('insurers/edit/(:num)', 'Insurers::edit/$1');
        $routes->get('insurers/view/(:num)', 'Insurers::view/$1');
        $routes->get('insurers/exportar/(:alpha)', 'Insurers::exportar/$1');

        $routes->get('other_expenses', 'Other_expenses::index');
        $routes->get('other_expenses/create', 'Other_expenses::create');
        $routes->get('other_expenses/edit/(:num)', 'Other_expenses::edit/$1');
        $routes->get('other_expenses/view/(:num)', 'Other_expenses::view/$1');
        $routes->get('other_expenses/exportar/(:alpha)', 'Other_expenses::exportar/$1');

        $routes->get('distribution_centers', 'Distribution_centers::index');
        $routes->get('distribution_centers/create', 'Distribution_centers::create');
        $routes->get('distribution_centers/edit/(:num)', 'Distribution_centers::edit/$1');
        $routes->get('distribution_centers/view/(:num)', 'Distribution_centers::view/$1');
        $routes->get('distribution_centers/exportar/(:alpha)', 'Distribution_centers::exportar/$1');

        $routes->get('service_groups', 'Service_groups::index');
        $routes->get('service_groups/create', 'Service_groups::create');
        $routes->get('service_groups/edit/(:num)', 'Service_groups::edit/$1');
        $routes->get('service_groups/view/(:num)', 'Service_groups::view/$1');
        $routes->get('service_groups/exportar/(:alpha)', 'Service_groups::exportar/$1');
        $routes->get('services', 'Services::index');
        $routes->get('services/create', 'Services::create');
        $routes->get('services/edit/(:num)', 'Services::edit/$1');
        $routes->get('services/view/(:num)', 'Services::view/$1');
        $routes->get('services/exportar/(:alpha)', 'Services::exportar/$1');

        $routes->get('service_types', 'Service_types::index');
        $routes->get('service_types/create', 'Service_types::create');
        $routes->get('service_types/edit/(:num)', 'Service_types::edit/$1');
        $routes->get('service_types/view/(:num)', 'Service_types::view/$1');
        $routes->get('service_types/exportar/(:alpha)', 'Service_types::exportar/$1');

        $routes->get('products', 'Products::index');
        $routes->get('products/create', 'Products::create');
        $routes->get('products/edit/(:num)', 'Products::edit/$1');
        $routes->get('products/view/(:num)', 'Products::view/$1');
        $routes->get('standard_kits', 'Standard_kits::index');
        $routes->get('standard_kits/create', 'Standard_kits::create');
        $routes->get('standard_kits/edit/(:num)', 'Standard_kits::edit/$1');
        $routes->get('standard_kits/view/(:num)', 'Standard_kits::view/$1');
        $routes->get('standard_kits/exportar/(:alpha)', 'Standard_kits::exportar/$1');
        $routes->get('service_kits', 'Service_kits::index');
        $routes->get('service_kits/create', 'Service_kits::create');
        $routes->get('service_kits/edit/(:num)', 'Service_kits::edit/$1');
        $routes->get('service_kits/view/(:num)', 'Service_kits::view/$1');
        $routes->get('service_kits/exportar/(:alpha)', 'Service_kits::exportar/$1');
        $routes->get('commission_rules', 'Commission_rules::index');
        $routes->get('commission_rules/create', 'Commission_rules::create');
        $routes->get('commission_rules/edit/(:num)', 'Commission_rules::edit/$1');
        $routes->get('commission_rules/view/(:num)', 'Commission_rules::view/$1');
        $routes->get('commission_rules/exportar/(:alpha)', 'Commission_rules::exportar/$1');
        $routes->get('discount_rules', 'Discount_rules::index');
        $routes->get('discount_rules/create', 'Discount_rules::create');
        $routes->get('discount_rules/edit/(:num)', 'Discount_rules::edit/$1');
        $routes->get('discount_rules/view/(:num)', 'Discount_rules::view/$1');
        $routes->get('discount_rules/exportar/(:alpha)', 'Discount_rules::exportar/$1');
        $routes->get('sale_block_exceptions', 'Sale_block_exceptions::index');
        $routes->get('sale_block_exceptions/create', 'Sale_block_exceptions::create');
        $routes->get('sale_block_exceptions/edit/(:num)', 'Sale_block_exceptions::edit/$1');
        $routes->get('sale_block_exceptions/view/(:num)', 'Sale_block_exceptions::view/$1');
        $routes->get('sale_block_exceptions/exportar/(:alpha)', 'Sale_block_exceptions::exportar/$1');
        $routes->get('sale_block_parameters', 'Sale_block_parameters::index');
        // Meus relatórios (gerador de relatórios montado pelo usuário; atalho em Venda, Compra e Financeiro)
        $routes->get('custom_reports', 'Custom_reports::index');
        $routes->get('custom_reports/create', 'Custom_reports::create');
        $routes->get('custom_reports/edit/(:num)', 'Custom_reports::edit/$1');
        $routes->get('custom_reports/view/(:num)', 'Custom_reports::view/$1');
        $routes->get('custom_reports/exportar/(:alpha)', 'Custom_reports::exportar/$1');
        $routes->get('sales_goals', 'Sales_goals::index');
        $routes->get('sales_goals/create', 'Sales_goals::create');
        $routes->get('sales_goals/edit/(:num)', 'Sales_goals::edit/$1');
        $routes->get('sales_goals/view/(:num)', 'Sales_goals::view/$1');
        $routes->get('sales_goals/exportar/(:alpha)', 'Sales_goals::exportar/$1');
        $routes->get('sales_goals/dashboard', 'Sales_goals::dashboard');
        $routes->get('sales_goals/dashboard/(:num)', 'Sales_goals::dashboard/$1');
        $routes->get('sales_goals/exportar_dashboard/(:alpha)', 'Sales_goals::exportarDashboard/$1');
        // Vendas > Ranqueamento de Vendas (TFRM_DashboardRanqueamentoVendas do desktop)
        $routes->get('sales_ranking', 'Sales_ranking::index');
        $routes->get('sales_ranking/exportar/(:alpha)', 'Sales_ranking::exportar/$1');
        $routes->get('sales_ranking/tempo_real', 'Sales_ranking::tempo_real');
        $routes->get('sales_ranking/tempo_real/exportar/(:alpha)', 'Sales_ranking::exportar_tempo_real/$1');
        $routes->get('TagliariSheets', 'TagliariSheets::index');
        $routes->get('TagliariSheets/importar', 'TagliariSheets::importar');
        $routes->post('TagliariSheets/lerPlanilha', 'TagliariSheets::lerPlanilha');
        $routes->get('TagliariSheets/view/(:segment)', 'TagliariSheets::view/$1');
        $routes->get('TagliariSheets/edit/(:segment)', 'TagliariSheets::edit/$1');
        $routes->get('TagliariSheets/exportar/(:alpha)', 'TagliariSheets::exportar/$1');
        $routes->get('vehicle_types', 'Vehicle_types::index');
        $routes->get('vehicle_types/create', 'Vehicle_types::create');
        $routes->get('vehicle_types/edit/(:num)', 'Vehicle_types::edit/$1');
        $routes->get('vehicle_types/view/(:num)', 'Vehicle_types::view/$1');
        $routes->get('vehicle_types/exportar/(:alpha)', 'Vehicle_types::exportar/$1');
        $routes->get('characteristics', 'Characteristics::index');
        $routes->get('characteristics/create', 'Characteristics::create');
        $routes->get('characteristics/edit/(:num)', 'Characteristics::edit/$1');
        $routes->get('characteristics/view/(:num)', 'Characteristics::view/$1');
        $routes->get('characteristics/exportar/(:alpha)', 'Characteristics::exportar/$1');
        $routes->get('product_classifications', 'Product_classifications::index');
        $routes->get('product_classifications/create', 'Product_classifications::create');
        $routes->get('product_classifications/edit/(:num)', 'Product_classifications::edit/$1');
        $routes->get('product_classifications/view/(:num)', 'Product_classifications::view/$1');
        $routes->get('product_classifications/exportar/(:alpha)', 'Product_classifications::exportar/$1');
        $routes->get('localities', 'Localities::index');
        $routes->get('localities/create', 'Localities::create');
        $routes->get('localities/edit/(:num)', 'Localities::edit/$1');
        $routes->get('localities/view/(:num)', 'Localities::view/$1');
        $routes->get('localities/exportar/(:alpha)', 'Localities::exportar/$1');
        $routes->get('os_types', 'Os_types::index');
        $routes->get('os_types/create', 'Os_types::create');
        $routes->get('os_types/edit/(:num)', 'Os_types::edit/$1');
        $routes->get('os_types/view/(:num)', 'Os_types::view/$1');
        $routes->get('os_types/exportar/(:alpha)', 'Os_types::exportar/$1');
        $routes->get('product_labels', 'Product_labels::index');
        $routes->get('product_labels/create', 'Product_labels::create');
        $routes->get('product_labels/edit/(:num)', 'Product_labels::edit/$1');
        $routes->get('product_labels/view/(:num)', 'Product_labels::view/$1');
        $routes->get('product_labels/exportar/(:alpha)', 'Product_labels::exportar/$1');
        $routes->get('product_models', 'Product_models::index');
        $routes->get('product_models/create', 'Product_models::create');
        $routes->get('product_models/edit/(:num)', 'Product_models::edit/$1');
        $routes->get('product_models/view/(:num)', 'Product_models::view/$1');
        $routes->get('product_models/exportar/(:alpha)', 'Product_models::exportar/$1');
        $routes->get('products_bulk', 'Products_bulk::index');
        $routes->get('products_bulk/exportar/(:alpha)', 'Products_bulk::exportar/$1');
        $routes->get('products/exportar/(:alpha)', 'Products::exportar/$1');
        $routes->get('products/estrutura/(:num)/(:alpha)', 'Products::estrutura/$1/$2');
        // Endereços das telas antigas de produtos e grades
        $routes->get('products/index_simple', 'Products::index_simple');
        $routes->get('products/index_configurable', 'Products::index_configurable');
        $routes->get('products/edit_simple/(:num)', 'Products::edit_simple/$1');
        $routes->get('products/edit_configurable/(:num)', 'Products::edit_configurable/$1');

        $routes->get('grades', 'Grades::index');
        $routes->get('grades/create', 'Grades::create');
        $routes->get('grades/edit/(:num)', 'Grades::edit/$1');
        $routes->get('grades/view/(:num)', 'Grades::view/$1');
        $routes->get('grades/exportar/(:alpha)', 'Grades::exportar/$1');
        $routes->get('grades/estrutura/(:num)', 'Grades::estrutura/$1');

        $routes->get('grade_characteristics', 'Grade_characteristics::index');
        $routes->get('grade_characteristics/create', 'Grade_characteristics::create');
        $routes->get('grade_characteristics/edit/(:num)', 'Grade_characteristics::edit/$1');
        $routes->get('grade_characteristics/view/(:num)', 'Grade_characteristics::view/$1');
        $routes->get('grade_characteristics/exportar/(:alpha)', 'Grade_characteristics::exportar/$1');

        $routes->get('order_types', 'Order_types::index');
        $routes->get('order_types/create', 'Order_types::create');
        $routes->get('order_types/edit/(:num)', 'Order_types::edit/$1');
        $routes->get('order_types/view/(:num)', 'Order_types::view/$1');
        $routes->get('order_types/exportar/(:alpha)', 'Order_types::exportar/$1');

        $routes->get('user_groups', 'User_groups::index');
        $routes->get('user_groups/create', 'User_groups::create');
        $routes->get('user_groups/edit/(:num)', 'User_groups::edit/$1');
        $routes->get('user_groups/view/(:num)', 'User_groups::view/$1');
        $routes->get('user_groups/permissions/(:num)', 'User_groups::permissions/$1');
        $routes->get('user_groups/exportar/(:alpha)', 'User_groups::exportar/$1');

        $routes->get('collaborators', 'Collaborators::index');
        $routes->get('collaborators/create', 'Collaborators::create');
        $routes->get('collaborators/edit/(:num)', 'Collaborators::edit/$1');
        $routes->get('collaborators/view/(:num)', 'Collaborators::view/$1');
        $routes->get('collaborators/permissions/(:num)', 'Collaborators::permissions/$1');
        $routes->get('collaborators/relatorio_permissoes/(:num)/(:alpha)', 'Collaborators::relatorioPermissoes/$1/$2');
        $routes->get('collaborators/exportar/(:alpha)', 'Collaborators::exportar/$1');

        $routes->get('group_mesh', 'Group_mesh::index');
        $routes->get('group_mesh/create', 'Group_mesh::create');
        $routes->get('group_mesh/edit/(:num)', 'Group_mesh::edit/$1');
        $routes->get('group_mesh/view/(:num)', 'Group_mesh::view/$1');

        $routes->get('pending_separation', 'Pending_separation::index');

        $routes->get('tax_class', 'Tax_class::index');
        $routes->get('tax_class/create', 'Tax_class::create');
        $routes->get('tax_class/edit/(:num)', 'Tax_class::edit/$1');
        $routes->get('tax_class/view/(:num)', 'Tax_class::view/$1');
        $routes->get('tax_class/exportar/(:alpha)', 'Tax_class::exportar/$1');

        // Vendas > Tributações > Tabela Camex
        $routes->get('camex', 'Camex::index');
        $routes->get('camex/create', 'Camex::create');
        $routes->get('camex/edit/(:num)', 'Camex::edit/$1');
        $routes->get('camex/view/(:num)', 'Camex::view/$1');
        $routes->get('camex/exportar/(:alpha)', 'Camex::exportar/$1');

        $routes->get('gnre_revenues', 'Gnre_revenues::index');
        $routes->get('gnre_revenues/create', 'Gnre_revenues::create');
        $routes->get('gnre_revenues/edit/(:num)', 'Gnre_revenues::edit/$1');
        $routes->get('gnre_revenues/view/(:num)', 'Gnre_revenues::view/$1');
        $routes->get('gnre_revenues/exportar/(:alpha)', 'Gnre_revenues::exportar/$1');

        $routes->get('gnre_products', 'Gnre_products::index');
        $routes->get('gnre_products/create', 'Gnre_products::create');
        $routes->get('gnre_products/edit/(:num)', 'Gnre_products::edit/$1');
        $routes->get('gnre_products/view/(:num)', 'Gnre_products::view/$1');
        $routes->get('gnre_products/exportar/(:alpha)', 'Gnre_products::exportar/$1');

        $routes->get('gnre_details', 'Gnre_details::index');
        $routes->get('gnre_details/create', 'Gnre_details::create');
        $routes->get('gnre_details/edit/(:num)', 'Gnre_details::edit/$1');
        $routes->get('gnre_details/view/(:num)', 'Gnre_details::view/$1');
        $routes->get('gnre_details/exportar/(:alpha)', 'Gnre_details::exportar/$1');

        $routes->get('gnre_extra_fields', 'Gnre_extra_fields::index');
        $routes->get('gnre_extra_fields/create', 'Gnre_extra_fields::create');
        $routes->get('gnre_extra_fields/edit/(:num)', 'Gnre_extra_fields::edit/$1');
        $routes->get('gnre_extra_fields/view/(:num)', 'Gnre_extra_fields::view/$1');
        $routes->get('gnre_extra_fields/exportar/(:alpha)', 'Gnre_extra_fields::exportar/$1');

        $routes->get('gnre_documents', 'Gnre_documents::index');
        $routes->get('gnre_documents/create', 'Gnre_documents::create');
        $routes->get('gnre_documents/edit/(:num)', 'Gnre_documents::edit/$1');
        $routes->get('gnre_documents/view/(:num)', 'Gnre_documents::view/$1');
        $routes->get('gnre_documents/exportar/(:alpha)', 'Gnre_documents::exportar/$1');

        $routes->get('iss_rules', 'Iss_rules::index');
        $routes->get('iss_rules/create', 'Iss_rules::create');
        $routes->get('iss_rules/edit/(:num)', 'Iss_rules::edit/$1');
        $routes->get('iss_rules/view/(:num)', 'Iss_rules::view/$1');
        $routes->get('iss_rules/duplicate/(:num)', 'Iss_rules::duplicate/$1');
        $routes->get('iss_rules/exportar/(:alpha)', 'Iss_rules::exportar/$1');

        $routes->get('fcp_rules', 'Fcp_rules::index');
        $routes->get('fcp_rules/create', 'Fcp_rules::create');
        $routes->get('fcp_rules/edit/(:num)', 'Fcp_rules::edit/$1');
        $routes->get('fcp_rules/view/(:num)', 'Fcp_rules::view/$1');
        $routes->get('fcp_rules/duplicate/(:num)', 'Fcp_rules::duplicate/$1');
        $routes->get('fcp_rules/exportar/(:alpha)', 'Fcp_rules::exportar/$1');
        $routes->get('ipi_rules', 'Ipi_rules::index');
        $routes->get('ipi_rules/create', 'Ipi_rules::create');
        $routes->get('ipi_rules/edit/(:num)', 'Ipi_rules::edit/$1');
        $routes->get('ipi_rules/view/(:num)', 'Ipi_rules::view/$1');
        $routes->get('ipi_rules/exportar/(:alpha)', 'Ipi_rules::exportar/$1');
        $routes->get('cofins_rules', 'Cofins_rules::index');
        $routes->get('cofins_rules/create', 'Cofins_rules::create');
        $routes->get('cofins_rules/edit/(:num)', 'Cofins_rules::edit/$1');
        $routes->get('cofins_rules/view/(:num)', 'Cofins_rules::view/$1');
        $routes->get('cofins_rules/exportar/(:alpha)', 'Cofins_rules::exportar/$1');
        $routes->get('cfop_rules', 'Cfop_rules::index');
        $routes->get('cfop_rules/create', 'Cfop_rules::create');
        $routes->get('cfop_rules/edit/(:num)', 'Cfop_rules::edit/$1');
        $routes->get('cfop_rules/view/(:num)', 'Cfop_rules::view/$1');
        $routes->get('cfop_rules/exportar/(:alpha)', 'Cfop_rules::exportar/$1');
        $routes->get('social_security_rules', 'Social_security_rules::index');
        $routes->get('social_security_rules/create', 'Social_security_rules::create');
        $routes->get('social_security_rules/edit/(:num)', 'Social_security_rules::edit/$1');
        $routes->get('social_security_rules/view/(:num)', 'Social_security_rules::view/$1');
        $routes->get('social_security_rules/exportar/(:alpha)', 'Social_security_rules::exportar/$1');
        $routes->get('icms_rules', 'Icms_rules::index');
        $routes->get('icms_rules/create', 'Icms_rules::create');
        $routes->get('icms_rules/edit/(:num)', 'Icms_rules::edit/$1');
        $routes->get('icms_rules/view/(:num)', 'Icms_rules::view/$1');
        $routes->get('icms_rules/exportar/(:alpha)', 'Icms_rules::exportar/$1');
        $routes->get('cte_icms_rules', 'Cte_icms_rules::index');
        $routes->get('cte_icms_rules/create', 'Cte_icms_rules::create');
        $routes->get('cte_icms_rules/edit/(:num)', 'Cte_icms_rules::edit/$1');
        $routes->get('cte_icms_rules/view/(:num)', 'Cte_icms_rules::view/$1');
        $routes->get('cte_icms_rules/exportar/(:alpha)', 'Cte_icms_rules::exportar/$1');
        $routes->get('cte_pis_cofins_rules', 'Cte_pis_cofins_rules::index');
        $routes->get('cte_pis_cofins_rules/create', 'Cte_pis_cofins_rules::create');
        $routes->get('cte_pis_cofins_rules/edit/(:num)', 'Cte_pis_cofins_rules::edit/$1');
        $routes->get('cte_pis_cofins_rules/view/(:num)', 'Cte_pis_cofins_rules::view/$1');
        $routes->get('cte_pis_cofins_rules/exportar/(:alpha)', 'Cte_pis_cofins_rules::exportar/$1');
        $routes->get('service_list_items', 'Service_list_items::index');
        $routes->get('service_list_items/create', 'Service_list_items::create');
        $routes->get('service_list_items/edit/(:num)', 'Service_list_items::edit/$1');
        $routes->get('service_list_items/view/(:num)', 'Service_list_items::view/$1');
        $routes->get('service_list_items/exportar/(:alpha)', 'Service_list_items::exportar/$1');
        $routes->get('nbs_items', 'Nbs_items::index');
        $routes->get('nbs_items/create', 'Nbs_items::create');
        $routes->get('nbs_items/edit/(:num)', 'Nbs_items::edit/$1');
        $routes->get('nbs_items/view/(:num)', 'Nbs_items::view/$1');
        $routes->get('nbs_items/exportar/(:alpha)', 'Nbs_items::exportar/$1');
        // Vendas > Controle de pedidos (quadro e lista com a etapa da entrega)
        $routes->get('order_control', 'Order_control::index');
        $routes->get('order_control/exportar/(:alpha)', 'Order_control::exportar/$1');
        $routes->get('order_lots', 'Order_lots::index');
        $routes->get('order_lots/create', 'Order_lots::create');
        $routes->get('order_lots/edit/(:num)', 'Order_lots::edit/$1');
        $routes->get('order_lots/view/(:num)', 'Order_lots::view/$1');
        $routes->get('order_lots/imprimir/(:num)', 'Order_lots::imprimir/$1');
        $routes->get('order_lots/exportar/(:alpha)', 'Order_lots::exportar/$1');
        // Vendas > Ordem de faturamento (TForm_OrdensFatur do desktop)
        $routes->get('billing_orders', 'Billing_orders::index');
        $routes->get('billing_orders/create', 'Billing_orders::create');
        $routes->get('billing_orders/edit/(:segment)', 'Billing_orders::edit/$1');
        $routes->get('billing_orders/view/(:segment)', 'Billing_orders::view/$1');
        $routes->get('billing_orders/imprimir/(:segment)', 'Billing_orders::imprimir/$1');
        $routes->get('billing_orders/exportar/(:alpha)', 'Billing_orders::exportar/$1');
        // Vendas > Impressão de pedidos em lote (Tfrm_impressaoPedidoLote do desktop)
        $routes->get('order_batch_print', 'Order_batch_print::index');
        $routes->post('order_batch_print/imprimir', 'Order_batch_print::imprimir');
        $routes->get('order_batch_print/ambiente/(:num)', 'Order_batch_print::ambiente/$1');
        $routes->get('order_batch_print/exportar/(:alpha)', 'Order_batch_print::exportar/$1');
        // Vendas > Impressão em lote (faturamentos; TForm_ImpressaoFatur do desktop)
        $routes->get('billing_batch_print', 'Billing_batch_print::index');
        $routes->get('billing_batch_print/exportar/(:alpha)', 'Billing_batch_print::exportar/$1');
        $routes->get('batch_export', 'Batch_export::index');
        $routes->post('batch_export/planilha/(:alpha)', 'Batch_export::planilha/$1');
        $routes->post('batch_export/pacote', 'Batch_export::pacoteAgendar');
        $routes->post('batch_export/pacote/processar/(:num)', 'Batch_export::pacoteProcessar/$1');
        // Vendas > Gestão de Vendas > Parâmetros (TFRM_CadastroParametrosGestaoVendas do desktop)
        $routes->get('sales_management/parametros', 'Sales_management::parametros');
        $routes->get('sales_management/catalogos', 'Sales_management::catalogos');
        $routes->get('sales_management/frotas', 'Sales_management::frotas');
        $routes->get('sales_management/lotes', 'Sales_management::lotes');
        $routes->get('sales_management/modelos', 'Sales_management::modelos');
        $routes->get('sales_management/modelos/exportar/(:alpha)', 'Sales_management::exportar_modelos/$1');
        $routes->get('sales_management/email', 'Sales_management::email');
        // Vendas > Gestão de Vendas > Dashboard (TFRM_DashboardGestaoVendas do desktop)
        $routes->get('sales_management/dashboard', 'Sales_management::dashboard');
        $routes->get('sales_management/dashboard/exportar/(:alpha)', 'Sales_management::exportar_carteira/$1');
        $routes->get('sales_management/contatos_efetuados', 'Sales_management::contatos_efetuados');
        $routes->get('sales_management/contatos_efetuados/exportar/(:segment)', 'Sales_management::exportar_contatos/$1');
        $routes->get('sales_management/exportar/(:segment)/(:segment)', 'Sales_management::exportar/$1/$2');
        // Vendas > Separação de Faturamento (TForm_SeparacaoFatur do desktop)
        $routes->get('billing_separation', 'Billing_separation::index');
        $routes->get('billing_separation/exportar/(:alpha)', 'Billing_separation::exportar/$1');
        // Vendas > Mapa de carga (TForm_MapaCarga do desktop)
        $routes->get('load_maps', 'Load_maps::index');
        $routes->get('load_maps/create', 'Load_maps::create');
        $routes->get('load_maps/edit/(:num)', 'Load_maps::edit/$1');
        $routes->get('load_maps/view/(:num)', 'Load_maps::view/$1');
        $routes->get('load_maps/imprimir/(:num)', 'Load_maps::imprimir/$1');
        $routes->get('load_maps/relatorio', 'Load_maps::relatorio');
        $routes->get('load_maps/exportar/(:alpha)', 'Load_maps::exportar/$1');
        // Venda e Faturamento > Faturamento > Expedição (TForm_Expedicoes do desktop; general/expedition é a das entregas do responsável)
        $routes->get('expeditions', 'Expeditions::index');
        $routes->get('expeditions/create', 'Expeditions::create');
        $routes->get('expeditions/edit/(:num)', 'Expeditions::edit/$1');
        $routes->get('expeditions/view/(:num)', 'Expeditions::view/$1');
        $routes->get('expeditions/imprimir/(:num)', 'Expeditions::imprimir/$1');
        $routes->get('expeditions/canhotos/(:num)', 'Expeditions::canhotos/$1');
        $routes->get('expeditions/roteirizacao/(:num)', 'Expeditions::roteirizacao/$1');
        $routes->get('expeditions/relatorio/(:alpha)', 'Expeditions::relatorio/$1');
        $routes->get('expeditions/exportar/(:alpha)', 'Expeditions::exportar/$1');
        // Vendas > Notas Fiscais Qive (TFrmPesquisaNFeQive do desktop)
        $routes->get('qive_invoices', 'Qive_invoices::index');
        $routes->get('qive_invoices/danfe', 'Qive_invoices::danfe');
        $routes->get('qive_invoices/xml', 'Qive_invoices::xml');
        $routes->get('qive_invoices/exportar/(:alpha)', 'Qive_invoices::exportar/$1');
        $routes->get('qive_service_invoices', 'Qive_service_invoices::index');
        $routes->get('qive_service_invoices/xml', 'Qive_service_invoices::xml');
        $routes->get('qive_service_invoices/exportar/(:alpha)', 'Qive_service_invoices::exportar/$1');
        // Vendas > Conhecimentos de Transporte Qive (TFrmPesquisaCTeQive do desktop)
        $routes->get('qive_transport_documents', 'Qive_transport_documents::index');
        $routes->get('qive_transport_documents/xml', 'Qive_transport_documents::xml');
        $routes->get('qive_transport_documents/exportar/(:alpha)', 'Qive_transport_documents::exportar/$1');
        // Vendas > Integração Correios > Pré-Lista de Postagem de Objetos (TFrmConsultaPLP do desktop)
        $routes->get('mailing_prelist', 'Mailing_prelist::index');
        $routes->get('mailing_prelist/xml/(:num)', 'Mailing_prelist::xml/$1');
        $routes->get('mailing_prelist/exportar/(:alpha)', 'Mailing_prelist::exportar/$1');
        // Vendas > Integração Precode (Transportadoras, Meios de pagamento, Produtos, Exportar e Importar produtos)
        $routes->get('precode/transportadoras', 'Precode::transportadoras');
        $routes->get('precode/meios_pagamento', 'Precode::meios_pagamento');
        // Vendas > Integração Mercos > Produtos (TFrmProdutosMercos do desktop)
        $routes->get('mercos/produtos', 'Mercos::produtos');
        $routes->get('precode/produtos', 'Precode::produtos');
        $routes->get('precode/exportar_produtos', 'Precode::exportar_produtos');
        $routes->get('precode/exportar/(:alpha)', 'Precode::exportar/$1');
        $routes->get('precode/importar', 'Precode::importar');
        // Vendas > Informações p/Guia Recolhimento ICMS-ST (TFRM_CadastroItensGuiaSubstituicaoTributaria do desktop)
        $routes->get('icms_st_guide', 'Icms_st_guide::index');
        $routes->get('icms_st_guide/nota/(:num)', 'Icms_st_guide::nota/$1');
        $routes->get('icms_st_guide/exportar/(:alpha)', 'Icms_st_guide::exportar/$1');
        $routes->get('seller_current_account', 'Seller_current_account::index');
        $routes->get('seller_current_account/exportar/(:alpha)', 'Seller_current_account::exportar/$1');
        $routes->get('scrap_control', 'Scrap_control::index');
        $routes->get('scrap_control/exportar/(:alpha)', 'Scrap_control::exportar/$1');
        $routes->get('xkey_marketplace/(:alpha)', 'Xkey_marketplace::index/$1');
        $routes->get('xkey_marketplace/(:alpha)/exportar/(:alpha)', 'Xkey_marketplace::exportar/$1/$2');
        $routes->get('street_sale_settlements', 'Street_sale_settlements::index');
        $routes->get('street_sale_settlements/create', 'Street_sale_settlements::create');
        $routes->get('street_sale_settlements/edit/(:num)', 'Street_sale_settlements::edit/$1');
        $routes->get('street_sale_settlements/exportar/(:alpha)', 'Street_sale_settlements::exportar/$1');
        $routes->get('street_sale_settlements/relatorio/(:num)/(:alpha)/(:alpha)', 'Street_sale_settlements::relatorio/$1/$2/$3');
        $routes->get('cte_report', 'Cte_report::index');
        $routes->get('cte_report/exportar/(:alpha)', 'Cte_report::exportar/$1');
        // Relatórios gerenciais > Relatório Gerenciador de Faturamento (TRel_NotasFiscais do desktop)
        $routes->get('billing_report', 'Billing_report::index');
        $routes->get('billing_report/exportar/(:alpha)/(:alpha)', 'Billing_report::exportar/$1/$2');
        // Vendas > Consulta CTE (TFRM_ConsultaCTE do desktop)
        $routes->get('cte_consultation', 'Cte_consultation::index');
        $routes->get('cte_consultation/create', 'Cte_consultation::create');
        $routes->get('cte_consultation/lote_notas', 'Cte_consultation::lote_notas');
        $routes->get('cte_consultation/edit/(:num)', 'Cte_consultation::edit/$1');
        $routes->get('cte_consultation/view/(:num)', 'Cte_consultation::view/$1');
        $routes->get('cte_consultation/xml/(:num)', 'Cte_consultation::xml/$1');
        $routes->get('cte_consultation/dacte/(:num)', 'Cte_consultation::dacte/$1');
        $routes->get('cte_consultation/carta/(:num)', 'Cte_consultation::carta/$1');
        $routes->get('cte_consultation/divergencias', 'Cte_consultation::divergencias');
        $routes->get('cte_consultation/exportar/(:alpha)', 'Cte_consultation::exportar/$1');
        // Vendas > Utilitários > Agenda, Importação Planilha de Serviços e Importação de Produtos
        $routes->get('agenda', 'Agenda::index');
        $routes->get('agenda/link_endereco', 'Agenda::linkEndereco');
        $routes->get('service_sheets', 'Service_sheets::index');
        $routes->get('service_sheets/modelo', 'Service_sheets::modelo');
        $routes->post('service_sheets/ler', 'Service_sheets::ler');
        $routes->get('product_import', 'Product_import::index');
        $routes->get('product_import/modelo', 'Product_import::modelo');
        $routes->post('product_import/ler', 'Product_import::ler');
        // Vendas > Utilitários > Pesagem (Balança) (TfrmPesagem do desktop)
        $routes->get('weighing', 'Weighing::index');
        $routes->get('weighing/exportar/(:alpha)', 'Weighing::exportar/$1');
        $routes->get('mdfe_report', 'Mdfe_report::index');
        $routes->get('mdfe_report/exportar/(:alpha)', 'Mdfe_report::exportar/$1');
        $routes->get('marketplace_commission_types', 'Marketplace_commission_types::index');
        $routes->get('marketplace_commission_types/exportar/(:alpha)', 'Marketplace_commission_types::exportar/$1');
        $routes->get('marketplace_commission_rules', 'Marketplace_commission_rules::index');
        $routes->get('marketplace_commission_rules/create', 'Marketplace_commission_rules::create');
        $routes->get('marketplace_commission_rules/edit/(:num)', 'Marketplace_commission_rules::edit/$1');
        $routes->get('marketplace_commission_rules/view/(:num)', 'Marketplace_commission_rules::view/$1');
        $routes->get('marketplace_commission_rules/exportar/(:alpha)', 'Marketplace_commission_rules::exportar/$1');
        $routes->get('marketplace_commissions', 'Marketplace_commissions::index');
        $routes->get('marketplace_commissions/exportar/(:alpha)', 'Marketplace_commissions::exportar/$1');
        $routes->get('sales_cleanup/quotes', 'Sales_cleanup::quotes');
        $routes->get('sales_cleanup/orders', 'Sales_cleanup::orders');
        $routes->get('sales_cleanup/invoices', 'Sales_cleanup::invoices');
        $routes->get('ibs_cbs_rules', 'Ibs_cbs_rules::index');
        $routes->get('ibs_cbs_rules/create', 'Ibs_cbs_rules::create');
        $routes->get('ibs_cbs_rules/edit/(:num)', 'Ibs_cbs_rules::edit/$1');
        $routes->get('ibs_cbs_rules/view/(:num)', 'Ibs_cbs_rules::view/$1');
        $routes->get('ibs_cbs_rules/exportar/(:alpha)', 'Ibs_cbs_rules::exportar/$1');

        $routes->get('anp_table', 'Anp_table::index');
        $routes->get('anp_table/create', 'Anp_table::create');
        $routes->get('anp_table/edit/(:num)', 'Anp_table::edit/$1');
        $routes->get('anp_table/view/(:num)', 'Anp_table::view/$1');
        $routes->get('anp_table/exportar/(:alpha)', 'Anp_table::exportar/$1');

        $routes->get('cest_table', 'Cest_table::index');
        $routes->get('cest_table/create', 'Cest_table::create');
        $routes->get('cest_table/edit/(:num)', 'Cest_table::edit/$1');
        $routes->get('cest_table/view/(:num)', 'Cest_table::view/$1');
        $routes->get('cest_table/exportar/(:alpha)', 'Cest_table::exportar/$1');

        $routes->get('os_status_flow', 'Os_status_flow::index');

        $routes->get('sales', 'Sales::index');
        $routes->get('quotes', 'Quotes::index');
        $routes->get('work_orders', 'Work_orders::index');
        // Produtos e serviços dos registros (planilha; antes da rota genérica de exportar)
        $routes->get('sales/exportar/itens/(:alpha)', 'Sales::exportarItens/$1');
        $routes->get('quotes/exportar/itens/(:alpha)', 'Quotes::exportarItens/$1');
        $routes->get('work_orders/exportar/itens/(:alpha)', 'Work_orders::exportarItens/$1');
        $routes->get('work_orders/relatorio', 'Work_orders::relatorio');
        $routes->get('work_orders/relatorio/gerar/(:alpha)', 'Work_orders::relatorioGerar/$1');
        $routes->post('work_orders/relatorio/agendar', 'Work_orders::relatorioAgendar');
        $routes->post('work_orders/relatorio/processar/(:num)', 'Work_orders::relatorioProcessar/$1');
        // Enviar por e-mail com o PDF do modelo de documento (RELATORIO_ORCAMENTO_ANEXO_EMAIL da empresa)
        $routes->post('quotes/email_pdf/(:num)', 'Quotes::emailPdf/$1');
        $routes->post('quotes/link/(:num)', 'Quotes::link/$1');
        $routes->get('sales/exportar/(:alpha)', 'Sales::exportar/$1');
        $routes->get('sales/comissao_marketplace/pdf/(:num)', 'Sales::comissaoMarketplacePdf/$1');
        $routes->get('sales/laudo/pdf/(:num)', 'Sales::laudoPdf/$1');
        $routes->get('quotes/exportar/(:alpha)', 'Quotes::exportar/$1');
        // Vendas > Orçamentos > Relatório personalizado (botão Imprimir do desktop, 017.08)
        $routes->get('quotes/relatorio', 'Quotes::relatorio');
        $routes->get('quotes/relatorio/gerar/(:alpha)', 'Quotes::relatorioGerar/$1');
        $routes->post('quotes/relatorio/agendar', 'Quotes::relatorioAgendar');
        $routes->post('quotes/relatorio/processar/(:num)', 'Quotes::relatorioProcessar/$1');
        $routes->get('work_orders/exportar/(:alpha)', 'Work_orders::exportar/$1');
        // Vendas > Contratos (cad_orca TIPO 4): listagem, exportação, PDF do contrato e envio para assinatura eletrônica
        $routes->get('sales_contracts', 'Sales_contracts::index');
        $routes->get('sales_contracts/exportar/(:alpha)', 'Sales_contracts::exportar/$1');
        $routes->get('sales_contracts/pdf/(:num)', 'Sales_contracts::pdf/$1');
        $routes->get('sales_contracts/carne', 'Sales_contracts::carne');
        $routes->post('sales_contracts/assinatura/(:num)', 'Sales_contracts::assinatura/$1');
        // Orçamentos e pedidos: o mesmo envio (PDF pelo modelo de documento escolhido)
        $routes->post('sales/assinatura/(:num)', 'Sales_contracts::assinatura/$1');

        $routes->get('boxes', 'Boxes::index');
        $routes->get('boxes/create', 'Boxes::create');
        $routes->get('boxes/edit/(:num)', 'Boxes::edit/$1');
        $routes->get('boxes/view/(:num)', 'Boxes::view/$1');
        $routes->get('boxes/history/(:num)', 'Boxes::history/$1');
        $routes->get('boxes/exportar/(:alpha)', 'Boxes::exportar/$1');
        // Vendas > Cadastros > Caixas padronizadas (caixa de cada volume na conferência do SAX Separação; 1036)
        $routes->get('standard_boxes', 'Standard_boxes::index');
        $routes->get('standard_boxes/create', 'Standard_boxes::create');
        $routes->get('standard_boxes/edit/(:num)', 'Standard_boxes::edit/$1');
        $routes->get('standard_boxes/view/(:num)', 'Standard_boxes::view/$1');
        $routes->get('standard_boxes/exportar/(:alpha)', 'Standard_boxes::exportar/$1');
    });

    $routes->group('financial', ["namespace" => "App\Controllers\Financial"], function($routes) {
        $routes->get('home', 'Dashboard::index');
        $routes->get('dashboard', 'Dashboard::index');
        $routes->get('financial/home', 'Dashboard::index');
        $routes->get('financial/dashboard', 'Dashboard::index');
        $routes->get('financial/dashboards/dashboard', 'Dashboard::index');
        // Dashboards > Dashboard Financeiro (720), Competência (722), Competência Anual (723), Caixa (724) e Caixa Anual (725)
        $routes->get('dashboard_financial', 'Dashboard_financial::index');
        $routes->get('dashboard_financial/exportar/(:alpha)', 'Dashboard_financial::exportar/$1');
        $routes->get('dashboard_competence', 'Dashboard_competence::index');
        $routes->get('dashboard_competence/exportar/(:alpha)', 'Dashboard_competence::exportar/$1');
        $routes->get('annual_competent', 'Annual_competent::index');
        $routes->get('annual_competent/exportar/(:alpha)', 'Annual_competent::exportar/$1');
        $routes->get('dashboard_cashier', 'Dashboard_cashier::index');
        $routes->get('dashboard_cashier/exportar/(:alpha)', 'Dashboard_cashier::exportar/$1');
        $routes->get('annual_cashier', 'Annual_cashier::index');
        $routes->get('annual_cashier/exportar/(:alpha)', 'Annual_cashier::exportar/$1');

        $routes->get('costs_center', 'Costs_center::index');
        $routes->get('costs_center/create', 'Costs_center::create');
        $routes->get('costs_center/edit/(:num)', 'Costs_center::edit/$1');
        $routes->get('costs_center/view/(:num)', 'Costs_center::view/$1');
        $routes->get('costs_center/exportar/(:alpha)', 'Costs_center::exportar/$1');

        // Financeiro > Cadastros > Projetos (1023); também em project/projects (módulo 7)
        $routes->get('projects', 'Projects::index');
        $routes->get('projects/create', 'Projects::create');
        $routes->get('projects/edit/(:num)', 'Projects::edit/$1');
        $routes->get('projects/view/(:num)', 'Projects::view/$1');
        $routes->get('projects/exportar/(:alpha)', 'Projects::exportar/$1');

        // Financeiro > Cadastros > Atividades do projeto (1033)
        $routes->get('project_activities', 'ProjectActivities::index');
        $routes->get('project_activities/create', 'ProjectActivities::create');
        $routes->get('project_activities/edit/(:num)', 'ProjectActivities::edit/$1');
        $routes->get('project_activities/view/(:num)', 'ProjectActivities::view/$1');
        $routes->get('project_activities/exportar/(:alpha)', 'ProjectActivities::exportar/$1');

        // Financeiro > Clientes > Créditos de clientes
        $routes->get('client_credits', 'Client_credits::index');
        $routes->get('client_credits/create', 'Client_credits::create');
        $routes->get('client_credits/edit/(:num)', 'Client_credits::edit/$1');
        $routes->get('client_credits/view/(:num)', 'Client_credits::view/$1');
        $routes->get('client_credits/exportar/(:alpha)', 'Client_credits::exportar/$1');

        // Financeiro > Fornecedores > Créditos de fornecedores
        $routes->get('provider_credits', 'Provider_credits::index');
        $routes->get('provider_credits/create', 'Provider_credits::create');
        $routes->get('provider_credits/edit/(:num)', 'Provider_credits::edit/$1');
        $routes->get('provider_credits/view/(:num)', 'Provider_credits::view/$1');
        $routes->get('provider_credits/exportar/(:alpha)', 'Provider_credits::exportar/$1');

        // Financeiro > Cartões corporativos (1035): Cartões, Compras e Faturas
        $routes->get('corporate_cards', 'Corporate_cards::index');
        $routes->get('corporate_cards/create', 'Corporate_cards::create');
        $routes->get('corporate_cards/edit/(:num)', 'Corporate_cards::edit/$1');
        $routes->get('corporate_cards/view/(:num)', 'Corporate_cards::view/$1');
        $routes->get('corporate_cards/exportar/(:alpha)', 'Corporate_cards::exportar/$1');
        $routes->get('corporate_card_purchases', 'Corporate_card_purchases::index');
        $routes->get('corporate_card_purchases/create', 'Corporate_card_purchases::create');
        $routes->get('corporate_card_purchases/edit/(:num)', 'Corporate_card_purchases::edit/$1');
        $routes->get('corporate_card_purchases/view/(:num)', 'Corporate_card_purchases::view/$1');
        $routes->get('corporate_card_purchases/exportar/(:alpha)', 'Corporate_card_purchases::exportar/$1');
        $routes->get('corporate_card_purchases/comprovante/(:num)/(:num)', 'Corporate_card_purchases::comprovante/$1/$2');
        $routes->get('corporate_card_invoices', 'Corporate_card_invoices::index');
        $routes->get('corporate_card_invoices/view/(:num)', 'Corporate_card_invoices::view/$1');
        $routes->get('corporate_card_invoices/exportar/(:alpha)', 'Corporate_card_invoices::exportar/$1');
        $routes->get('corporate_card_invoices/pdf/(:num)', 'Corporate_card_invoices::pdf/$1');
        $routes->get('issued_checks', 'Issued_checks::index');
        $routes->get('issued_checks/create', 'Issued_checks::create');
        $routes->get('issued_checks/edit/(:num)', 'Issued_checks::edit/$1');
        $routes->get('issued_checks/view/(:num)', 'Issued_checks::view/$1');
        $routes->get('issued_checks/exportar/(:alpha)', 'Issued_checks::exportar/$1');
        $routes->get('issued_checks/relatorio', 'Issued_checks::relatorio');
        $routes->get('issued_checks/imprimir/(:num)', 'Issued_checks::imprimir/$1');
        $routes->get('received_checks', 'Received_checks::index');
        $routes->get('received_checks/create', 'Received_checks::create');
        $routes->get('received_checks/edit/(:num)', 'Received_checks::edit/$1');
        $routes->get('received_checks/view/(:num)', 'Received_checks::view/$1');
        $routes->get('received_checks/exportar/(:alpha)', 'Received_checks::exportar/$1');
        $routes->get('received_checks/relatorio', 'Received_checks::relatorio');
        $routes->post('received_checks/exportar_rgbsys', 'Received_checks::exportarRgbsys');
        $routes->get('check_deposits', 'Check_deposits::index');
        $routes->get('check_deposits/create', 'Check_deposits::create');
        $routes->get('check_deposits/edit/(:num)', 'Check_deposits::edit/$1');
        $routes->get('check_deposits/view/(:num)', 'Check_deposits::view/$1');
        $routes->get('check_deposits/exportar/(:alpha)', 'Check_deposits::exportar/$1');
        $routes->get('check_deposits/relatorio', 'Check_deposits::relatorio');
        $routes->get('scenarios', 'Scenarios::index');
        $routes->get('scenarios/create', 'Scenarios::create');
        $routes->get('scenarios/edit/(:num)', 'Scenarios::edit/$1');
        $routes->get('scenarios/view/(:num)', 'Scenarios::view/$1');
        $routes->get('scenarios/exportar/(:alpha)', 'Scenarios::exportar/$1');
        $routes->get('scenarios/previsao/(:num)/(:alpha)', 'Scenarios::exportarPrevisao/$1/$2');
        $routes->get('planned_actual', 'Planned_actual::index');
        $routes->get('planned_actual/exportar/(:alpha)', 'Planned_actual::exportar/$1');
        // Financeiro > Pagamentos > Férias > Controle de férias
        $routes->get('vacations', 'Vacations::index');
        $routes->get('vacations/create', 'Vacations::create');
        $routes->get('vacations/edit/(:num)', 'Vacations::edit/$1');
        $routes->get('vacations/exportar/(:alpha)', 'Vacations::exportar/$1');
        $routes->get('vacations/aviso/(:num)', 'Vacations::aviso/$1');
        $routes->get('check_discounts', 'Check_discounts::index');
        $routes->get('check_discounts/create', 'Check_discounts::create');
        $routes->get('check_discounts/edit/(:num)', 'Check_discounts::edit/$1');
        $routes->get('check_discounts/view/(:num)', 'Check_discounts::view/$1');
        $routes->get('check_discounts/exportar/(:alpha)', 'Check_discounts::exportar/$1');
        $routes->get('check_discounts/relatorio', 'Check_discounts::relatorio');
        $routes->get('received_cards', 'Received_cards::index');
        $routes->get('received_cards/conciliar', 'Received_cards::conciliar');
        $routes->get('received_cards/exportar/(:alpha)', 'Received_cards::exportar/$1');
        // Antecipação de cartões recebidos (157.xx, CadAntecipaCartao.pas); dados e gravação na API (/antecipacao_cartao)
        $routes->get('card_advances', 'Card_advances::index');
        $routes->get('card_advances/create', 'Card_advances::create');
        $routes->get('card_advances/edit/(:num)', 'Card_advances::edit/$1');
        $routes->get('card_advances/exportar/(:alpha)', 'Card_advances::exportar/$1');

        // Financeiro > Recebimentos / Pagamentos > Agrupar/desmembrar
        $routes->get('title_grouping/receipts', 'Title_grouping::receipts');
        $routes->get('title_grouping/payments', 'Title_grouping::payments');
        // Financeiro > Pagamentos > Transação com recebimentos (encontro de contas)
        $routes->get('payment_receipt_transactions', 'Payment_receipt_transactions::index');

        // Financeiro > Movimentação > Financiamentos e empréstimos
        $routes->get('loans', 'Loans::index');

        // Financeiro > Utilitários > Recalcular créditos e saldos
        $routes->get('recalculations/clients', 'Recalculations::clients');
        $routes->get('recalculations/providers', 'Recalculations::providers');
        $routes->get('recalculations/accounts', 'Recalculations::accounts');

        // Financeiro > Utilitários > Emissão de recibo e Importar contas a pagar
        $routes->get('receipt_issue', 'Receipt_issue::index');
        $routes->post('receipt_issue/pdf', 'Receipt_issue::pdf');
        $routes->get('payables_import', 'Payables_import::index');
        $routes->get('payables_import/modelo', 'Payables_import::modelo');
        $routes->post('payables_import/ler', 'Payables_import::ler');
        $routes->get('cash_flow', 'Cash_flow::index');
        $routes->get('cash_flow/exportar/(:alpha)', 'Cash_flow::exportar/$1');

        $routes->get('financial_plan', 'Financial_plan::index');
        $routes->get('financial_plan/create', 'Financial_plan::create');
        $routes->get('financial_plan/edit/(:num)', 'Financial_plan::edit/$1');
        $routes->get('financial_plan/view/(:num)', 'Financial_plan::view/$1');
        $routes->get('financial_plan/exportar/(:alpha)', 'Financial_plan::exportar/$1');

        $routes->get('payment_form', 'Payment_form::index');
        $routes->get('payment_form/create', 'Payment_form::create');
        $routes->get('payment_form/edit/(:num)', 'Payment_form::edit/$1');
        $routes->get('payment_form/view/(:num)', 'Payment_form::view/$1');
        $routes->get('payment_form/exportar/(:alpha)', 'Payment_form::exportar/$1');

        $routes->get('receipt_type', 'Receipt_type::index');
        $routes->get('receipt_type/create', 'Receipt_type::create');
        $routes->get('receipt_type/edit/(:num)', 'Receipt_type::edit/$1');
        $routes->get('receipt_type/view/(:num)', 'Receipt_type::view/$1');
        $routes->get('receipt_type/exportar/(:alpha)', 'Receipt_type::exportar/$1');

        $routes->get('movement_accounts', 'Movement_accounts::index');
        $routes->get('movement_accounts/create', 'Movement_accounts::create');
        $routes->get('movement_accounts/edit/(:num)', 'Movement_accounts::edit/$1');
        $routes->get('movement_accounts/view/(:num)', 'Movement_accounts::view/$1');
        $routes->get('movement_accounts/exportar/(:alpha)', 'Movement_accounts::exportar/$1');

        // Gerenciador de faturamentos (listagem, visualização com fotos e lançamento de nota de entrada)
        $routes->get('billings', 'Billings::index');
        $routes->get('billings/view/(:num)', 'Billings::view/$1');
        $routes->get('billings/taxes/(:num)', 'Billings::taxes/$1');
        $routes->get('billings/mirror_taxes/(:num)', 'Billings::mirror_taxes/$1');
        $routes->get('billings/exportar/(:alpha)', 'Billings::exportar/$1');
        $routes->get('billings/gnre_divergencias', 'Billings::gnreDivergencias');
        // Gerenciador de faturamentos: PDFs, e-mail do faturamento não fiscal e informações fiscais (Billing_documents)
        $routes->get('billing_documents/faturamento/(:num)', 'Billing_documents::faturamento/$1');
        $routes->get('billing_documents/declaracao/(:num)', 'Billing_documents::declaracao/$1');
        $routes->get('billing_documents/remessa/(:num)', 'Billing_documents::remessa/$1');
        $routes->get('billing_documents/envio/(:num)', 'Billing_documents::envio/$1');
        $routes->post('billing_documents/email/(:num)', 'Billing_documents::email/$1');
        $routes->get('billing_documents/exportar/fiscais/(:alpha)', 'Billing_documents::exportar/$1');
        $routes->get('billings/type_note', 'Billings::type_note');
        $routes->get('billings/entry_note', 'Billings::entry_note');
        $routes->get('billings/exit_note', 'Billings::exit_note');

        // Contas a receber (recebimentos)
        $routes->get('receipts', 'Receipts::index');
        $routes->get('receipts/create', 'Receipts::create');
        $routes->get('receipts/edit/(:num)', 'Receipts::edit/$1');
        $routes->get('receipts/view/(:num)', 'Receipts::view/$1');
        $routes->get('receipts/exportar/(:alpha)', 'Receipts::exportar/$1');
        $routes->get('receipts/recibo/(:num)', 'Receipts::recibo/$1');
        $routes->get('receipts/comprovante/(:num)', 'Receipts::comprovante/$1');
        $routes->get('receipts/recibo_documento/(:num)', 'Receipts::reciboDocumento/$1');
        $routes->get('receipts/demonstrativo/(:num)', 'Receipts::demonstrativo/$1');
        $routes->get('receipts/selecionados', 'Receipts::selecionados');
        $routes->post('receipts/exportar_rgbsys', 'Receipts::exportarRgbsys');
        // Contas a receber > Alteração dinâmica (153): a listagem com o painel da alteração aberto
        $routes->get('receipts/alteracao_dinamica', 'Receipts::alteracaoDinamica');
        // Relatórios gerenciais > Relatório de recebimentos (375)
        $routes->get('receipts_report', 'Receipts_report::index');
        $routes->get('receipts_report/exportar/(:alpha)', 'Receipts_report::exportar/$1');
        // Relatórios gerenciais > Relatório de pagamentos (386)
        $routes->get('payments_report', 'Payments_report::index');
        $routes->get('payments_report/exportar/(:alpha)', 'Payments_report::exportar/$1');
        // Relatórios gerenciais > Relatório de rateios (recebimentos 102.33, pagamentos 115.21)
        $routes->get('apportionment_report', 'Apportionment_report::index');
        $routes->get('apportionment_report/exportar/(:alpha)', 'Apportionment_report::exportar/$1');
        // Relatórios gerenciais > Análise por centro de custo (recebimentos 375.01, pagamentos 386.01)
        $routes->get('cost_center_analysis', 'Cost_center_analysis::index');
        $routes->get('cost_center_analysis/exportar/(:alpha)', 'Cost_center_analysis::exportar/$1');

        // Recebimentos > Cobranças (113): carta de cobrança, 2ª via do boleto, duplicata, recibo e tipo de recebimento (API /cobranca)
        $routes->get('collections', 'Collections::index');
        $routes->get('collections/exportar/(:alpha)', 'Collections::exportar/$1');
        $routes->post('collections/boleto', 'Collections::boleto');
        $routes->post('collections/duplicata', 'Collections::duplicata');
        $routes->post('collections/recibo', 'Collections::recibo');

        // Modelos de carta de cobrança (110): e-mail, WhatsApp texto e modelos aprovados do MaestriaTech Chat (API /modelo_carta)
        $routes->get('collection_letters', 'Collection_letters::index');
        $routes->get('collection_letters/create', 'Collection_letters::create');
        $routes->get('collection_letters/edit/(:num)', 'Collection_letters::edit/$1');
        $routes->get('collection_letters/view/(:num)', 'Collection_letters::view/$1');
        $routes->get('collection_letters/exportar/(:alpha)', 'Collection_letters::exportar/$1');

        // Descontos de duplicatas
        $routes->get('bill_discounts', 'Bill_discounts::index');
        $routes->get('bill_discounts/create', 'Bill_discounts::create');
        $routes->get('bill_discounts/edit/(:num)', 'Bill_discounts::edit/$1');
        $routes->get('bill_discounts/view/(:num)', 'Bill_discounts::view/$1');
        $routes->get('bill_discounts/exportar/(:alpha)', 'Bill_discounts::exportar/$1');
        $routes->get('bill_discounts/bordero/(:num)', 'Bill_discounts::bordero/$1');
        $routes->get('bill_discounts/relatorio/(:num)', 'Bill_discounts::relatorio/$1');

        // Links de pagamento (MaestriaTech Pagamentos e PIX Sicredi)
        $routes->get('payment_links', 'Payment_links::index');
        $routes->get('payment_links/exportar/(:alpha)', 'Payment_links::exportar/$1');

        // Pagamentos (contas a pagar)
        $routes->get('payments', 'Payments::index');
        $routes->get('payments/create', 'Payments::create');
        $routes->get('payments/edit/(:num)', 'Payments::edit/$1');
        $routes->get('payments/view/(:num)', 'Payments::view/$1');
        $routes->get('payments/exportar/(:alpha)', 'Payments::exportar/$1');
        $routes->get('payments/baixa/(:num)', 'Payments::baixa/$1');
        $routes->get('payments/cheques_csv/(:num)', 'Payments::chequesCsv/$1');
        // Pagamentos > Alteração dinâmica (152): a listagem com o painel da alteração aberto
        $routes->get('payments/alteracao_dinamica', 'Payments::alteracaoDinamica');

        // Pagamentos por remessa (1024): CNAB 240 a pagar (Sicredi); remessas, títulos, retorno e convênios na API (/pagamento_remessa)
        $routes->get('payment_remittance', 'Payment_remittance::index');
        $routes->get('payment_remittance/exportar/(:alpha)', 'Payment_remittance::exportar/$1');

        // Remessas de cobrança (113/145): remessas CNAB e retornos da cobrança registrada; consultas na API (/cobranca_remessas)
        $routes->get('collection_remittance', 'Collection_remittance::index');
        $routes->get('collection_remittance/exportar/(:alpha)', 'Collection_remittance::exportar/$1');

        // Resumo de caixa/balcão (155) e Movimento de caixa/balcão (156)
        $routes->get('cash_summary', 'Cash_summary::index');
        $routes->get('cash_summary/view/(:segment)', 'Cash_summary::view/$1');
        $routes->get('cash_summary/exportar/(:alpha)', 'Cash_summary::exportar/$1');
        $routes->get('cash_summary/relatorio/(:segment)/(:alpha)', 'Cash_summary::relatorio/$1/$2');
        $routes->get('cash_summary/tipo_recebimento', 'Cash_summary::tipo_recebimento');
        $routes->get('cash_movement', 'Cash_movement::index');

        // Transferência entre contas (125.01): tela e recibo em PDF
        $routes->get('account_transfers', 'Account_transfers::index');
        $routes->get('account_transfers/recibo', 'Account_transfers::recibo');
        $routes->get('plan_transfer', 'Plan_transfer::index');
        $routes->get('plan_transfer/exportar/(:alpha)', 'Plan_transfer::exportar/$1');
        // Novo lançamento em conta movimento (120.02, CADMOVCONTAS.pas); gravação na API (/lancamento_conta)
        $routes->get('account_entries', 'Account_entries::index');

        // DRE Gerencial (149.01): tela e exportação XLSX/CSV/PDF calculadas na API
        $routes->get('dre', 'Dre::index');
        $routes->get('dre/exportar/(:alpha)', 'Dre::exportar/$1');
        $routes->get('dre/exportar/titulos/(:alpha)', 'Dre::exportarTitulos/$1');

        $routes->get('dre_models', 'Dre_models::index');
        $routes->get('dre_models/create', 'Dre_models::create');
        $routes->get('dre_models/edit/(:num)', 'Dre_models::edit/$1');
        $routes->get('dre_models/view/(:num)', 'Dre_models::view/$1');
        $routes->get('dre_models/exportar/(:alpha)', 'Dre_models::exportar/$1');

        // Financeiro > Cadastros > Alçadas de aprovação (1021): uma tela com abas; cadastros na API (/alcadas)
        $routes->get('approval_levels', 'Approval_levels::index');
        $routes->get('approval_levels/exportar/(:alpha)', 'Approval_levels::exportar/$1');

        // Financeiro > Cadastros > Índice financeiro
        $routes->get('financial_indexes', 'Financial_indexes::index');
        $routes->get('financial_indexes/create', 'Financial_indexes::create');
        $routes->get('financial_indexes/edit/(:num)', 'Financial_indexes::edit/$1');
        $routes->get('financial_indexes/view/(:num)', 'Financial_indexes::view/$1');
        $routes->get('financial_indexes/exportar/(:alpha)', 'Financial_indexes::exportar/$1');

        // Financeiro > Cadastros > Despesas de viagem
        $routes->get('travel_expenses', 'Travel_expenses::index');
        $routes->get('travel_expenses/create', 'Travel_expenses::create');
        $routes->get('travel_expenses/edit/(:num)', 'Travel_expenses::edit/$1');
        $routes->get('travel_expenses/view/(:num)', 'Travel_expenses::view/$1');
        $routes->get('travel_expenses/exportar/(:alpha)', 'Travel_expenses::exportar/$1');
        $routes->get('payroll_systems', 'Payroll_systems::index');
        $routes->get('payroll_systems/create', 'Payroll_systems::create');
        $routes->get('payroll_systems/edit/(:num)', 'Payroll_systems::edit/$1');
        $routes->get('payroll_systems/view/(:num)', 'Payroll_systems::view/$1');
        $routes->get('payroll_systems/exportar/(:alpha)', 'Payroll_systems::exportar/$1');
        $routes->get('payroll_items', 'Payroll_items::index');
        $routes->get('payroll_items/create', 'Payroll_items::create');
        $routes->get('payroll_items/edit/(:num)', 'Payroll_items::edit/$1');
        $routes->get('payroll_items/view/(:num)', 'Payroll_items::view/$1');
        $routes->get('payroll_items/exportar/(:alpha)', 'Payroll_items::exportar/$1');
        // Financeiro > Pagamentos > Holerites
        $routes->get('payslips', 'Payslips::index');
        $routes->get('payslips/exportar/(:alpha)', 'Payslips::exportar/$1');
        $routes->get('payslips/imprimir/(:segment)', 'Payslips::imprimir/$1');
        $routes->get('payslips_import', 'Payslips_import::index');
        $routes->post('payslips_import/exportar/(:alpha)', 'Payslips_import::exportar/$1');

        // Financeiro > Pagamentos > Solicitação de viagem
        $routes->get('travel_requests', 'Travel_requests::index');
        $routes->get('travel_requests/create', 'Travel_requests::create');
        $routes->get('travel_requests/edit/(:num)', 'Travel_requests::edit/$1');
        $routes->get('travel_requests/view/(:num)', 'Travel_requests::view/$1');
        $routes->get('travel_requests/exportar/(:alpha)', 'Travel_requests::exportar/$1');

        // Financeiro > Cadastros > Feriados
        $routes->get('holidays', 'Holidays::index');
        $routes->get('holidays/create', 'Holidays::create');
        $routes->get('holidays/edit/(:num)', 'Holidays::edit/$1');
        $routes->get('holidays/view/(:num)', 'Holidays::view/$1');
        $routes->get('holidays/exportar/(:alpha)', 'Holidays::exportar/$1');

        // Financeiro > Cadastros > Cotação de sucata
        $routes->get('scrap_quotes', 'Scrap_quotes::index');
        $routes->get('scrap_quotes/create', 'Scrap_quotes::create');
        $routes->get('scrap_quotes/edit/(:num)', 'Scrap_quotes::edit/$1');
        $routes->get('scrap_quotes/view/(:num)', 'Scrap_quotes::view/$1');
        $routes->get('scrap_quotes/exportar/(:alpha)', 'Scrap_quotes::exportar/$1');

        // Financeiro > Cadastros > Redes e bandeiras
        $routes->get('card_brands', 'Card_brands::index');
        $routes->get('card_brands/create', 'Card_brands::create');
        $routes->get('card_brands/edit/(:num)', 'Card_brands::edit/$1');
        $routes->get('card_brands/view/(:num)', 'Card_brands::view/$1');
        $routes->get('card_brands/exportar/(:alpha)', 'Card_brands::exportar/$1');

        // Conciliação bancária (extrato OFX/Open Finance e lançamentos)
        $routes->get('conciliations', 'Conciliations::index');
        $routes->get('conciliations/exportar/(:alpha)', 'Conciliations::exportar/$1');

        // Conciliacao de cartoes (Conciliadora) - previa
        $routes->get('card_reconciliation', 'Card_reconciliation::index');
        $routes->get('card_reconciliation/exportar/(:alpha)', 'Card_reconciliation::exportar/$1');

        // Conciliação marketplace (Mercado Livre: relatório de liberações do Mercado Pago)
        $routes->get('marketplace_reconciliation', 'Marketplace_reconciliation::index');
        $routes->get('marketplace_reconciliation/exportar/(:alpha)', 'Marketplace_reconciliation::exportar/$1');

        $routes->get('dre_variables', 'Dre_variables::index');
        $routes->get('dre_variables/create', 'Dre_variables::create');
        $routes->get('dre_variables/edit/(:num)', 'Dre_variables::edit/$1');
        $routes->get('dre_variables/view/(:num)', 'Dre_variables::view/$1');
        $routes->get('dre_variables/exportar/(:alpha)', 'Dre_variables::exportar/$1');
    });

    $routes->group('purchase', ["namespace" => "App\Controllers\Purchase"], function($routes) {
        $routes->get('home', 'Dashboard::index');
        $routes->get('dashboard', 'Dashboard::index');
        $routes->get('departaments', 'Departaments::index');
        $routes->get('departaments/create', 'Departaments::create');
        $routes->get('departaments/edit/(:num)', 'Departaments::edit/$1');
        $routes->get('departaments/view/(:num)', 'Departaments::view/$1');
        $routes->get('departaments/exportar/(:alpha)', 'Departaments::exportar/$1');

        $routes->get('sectors', 'Sectors::index');
        $routes->get('sectors/create', 'Sectors::create');
        $routes->get('sectors/edit/(:num)', 'Sectors::edit/$1');
        $routes->get('sectors/view/(:num)', 'Sectors::view/$1');
        $routes->get('sectors/exportar/(:alpha)', 'Sectors::exportar/$1');

        $routes->get('purchase_quotes', 'Purchase_quotes::index');
        $routes->get('purchase_quotes/create', 'Purchase_quotes::create');
        $routes->get('purchase_quotes/edit/(:num)', 'Purchase_quotes::edit/$1');
        $routes->get('purchase_quotes/view/(:num)', 'Purchase_quotes::view/$1');
        // Pedidos de compra (028): a aba Pedidos do desktop, separada dos orçamentos (mesmo controller, tipo pedido)
        $routes->get('purchase_orders', 'Purchase_orders::index');
        $routes->get('purchase_orders/create', 'Purchase_orders::create');
        $routes->get('purchase_orders/edit/(:num)', 'Purchase_orders::edit/$1');
        $routes->get('purchase_orders/view/(:num)', 'Purchase_orders::view/$1');
        $routes->get('purchase_orders/exportar/(:alpha)', 'Purchase_orders::exportar/$1');
        // Conferência do recebimento dos pedidos de compra (028.09 Separar produtos): busca do pedido e a conferência
        $routes->get('receiving_check', 'Receiving_check::index');
        $routes->get('receiving_check/(:num)', 'Receiving_check::conferir/$1');
        // Importação do arquivo CONEMB (conhecimentos de frete da transportadora; API /conemb)
        $routes->get('conemb_import', 'Conemb_import::index');
        // Importação do arquivo DOCCOB (cobrança dos fretes da transportadora; API /doccob)
        $routes->get('doccob_import', 'Doccob_import::index');
        // Geração do arquivo NOTFIS (notas fiscais para a transportadora; API /notfis)
        $routes->get('notfis', 'Notfis::index');
        // Relatório cruzamento de frete (frete da nota × API × CT-e; API /cruzamento_frete)
        $routes->get('freight_crossing', 'Freight_crossing::index');
        $routes->get('freight_crossing/exportar/(:alpha)', 'Freight_crossing::exportar/$1');
        // Cotações de compra (029)
        $routes->get('quotations', 'Quotations::index');
        $routes->get('quotations/create', 'Quotations::create');
        $routes->get('quotations/edit/(:num)', 'Quotations::edit/$1');
        $routes->get('quotations/view/(:num)', 'Quotations::view/$1');
        $routes->get('quotations/exportar/(:alpha)', 'Quotations::exportar/$1');
        $routes->post('quotations/link/(:num)/(:num)', 'Quotations::link/$1/$2');
        // Solicitações de compra (343)
        $routes->get('purchase_requests', 'Purchase_requests::index');
        $routes->get('purchase_requests/create', 'Purchase_requests::create');
        $routes->get('purchase_requests/edit/(:num)', 'Purchase_requests::edit/$1');
        $routes->get('purchase_requests/view/(:num)', 'Purchase_requests::view/$1');
        $routes->get('purchase_requests/servico/edit/(:num)', 'Purchase_requests::editServico/$1');
        $routes->get('purchase_requests/servico/view/(:num)', 'Purchase_requests::viewServico/$1');
        $routes->get('purchase_requests/sem_cadastro/edit/(:num)', 'Purchase_requests::editSemCadastro/$1');
        $routes->get('purchase_requests/sem_cadastro/view/(:num)', 'Purchase_requests::viewSemCadastro/$1');
        $routes->get('purchase_requests/exportar/(:alpha)', 'Purchase_requests::exportar/$1');
        // Necessidade de compra (060): listagem calculada na API, prévia e ações em lote
        $routes->get('purchase_needs', 'Purchase_needs::index');
        $routes->get('purchase_needs/exportar/(:alpha)', 'Purchase_needs::exportar/$1');
        $routes->get('production_purchase_needs', 'Production_purchase_needs::index');
        $routes->get('production_purchase_needs/exportar/(:alpha)', 'Production_purchase_needs::exportar/$1');
        // Avaliação de fornecedores (IQF, 1029) e a parametrização (1031); a API manda o link do painel nas notificações do recálculo
        $routes->get('supplier_rating', 'Supplier_rating::index');
        $routes->get('supplier_rating/exportar/(:alpha)', 'Supplier_rating::exportar/$1');
        $routes->get('supplier_rating/scorecard/(:num)', 'Supplier_rating::scorecard/$1');
        $routes->get('supplier_rating_settings', 'Supplier_rating_settings::index');
        // Ocorrências de fornecedor (1030): reclamação, elogio, não conformidade, fraude e auditoria, com plano de ação
        $routes->get('supplier_occurrences', 'Supplier_occurrences::index');
        $routes->get('supplier_occurrences/create', 'Supplier_occurrences::create');
        $routes->get('supplier_occurrences/edit/(:num)', 'Supplier_occurrences::edit/$1');
        $routes->get('supplier_occurrences/view/(:num)', 'Supplier_occurrences::view/$1');
        $routes->get('supplier_occurrences/exportar/(:alpha)', 'Supplier_occurrences::exportar/$1');
        $routes->get('supplier_occurrences/imprimir/(:num)', 'Supplier_occurrences::imprimir/$1');
        // Custos e preços
        $routes->get('margin_levels', 'Margin_levels::index');
        $routes->get('margin_levels/create', 'Margin_levels::create');
        $routes->get('margin_levels/edit/(:num)', 'Margin_levels::edit/$1');
        $routes->get('margin_levels/view/(:num)', 'Margin_levels::view/$1');
        $routes->get('margin_levels/exportar/(:alpha)', 'Margin_levels::exportar/$1');

        $routes->get('additional_margins', 'Additional_margins::index');
        $routes->get('additional_margins/create', 'Additional_margins::create');
        $routes->get('additional_margins/edit/(:num)', 'Additional_margins::edit/$1');
        $routes->get('additional_margins/view/(:num)', 'Additional_margins::view/$1');
        $routes->get('additional_margins/exportar/(:alpha)', 'Additional_margins::exportar/$1');

        $routes->get('price_tables', 'Price_tables::index');
        $routes->get('price_tables/create', 'Price_tables::create');
        $routes->get('price_tables/edit/(:num)', 'Price_tables::edit/$1');
        $routes->get('price_tables/view/(:num)', 'Price_tables::view/$1');
        $routes->get('price_tables/exportar/(:alpha)', 'Price_tables::exportar/$1');

        $routes->get('product_unlock', 'Product_unlock::index');
        $routes->get('product_unlock/exportar/(:alpha)', 'Product_unlock::exportar/$1');

        $routes->get('price_adjustment', 'Price_adjustment::index');
        $routes->get('price_adjustment/exportar/(:alpha)', 'Price_adjustment::exportar/$1');
        $routes->get('price_adjustment/modelo', 'Price_adjustment::modelo');
        $routes->post('price_adjustment/estado', 'Price_adjustment::estado');
        $routes->post('price_adjustment/planilha', 'Price_adjustment::planilha');

        $routes->get('purchase_quotes/exportar/(:alpha)', 'Purchase_quotes::exportar/$1');
        $routes->get('purchase_quotes/analise', 'Purchase_quotes::analise');
        $routes->get('purchase_quotes/imprimir', 'Purchase_quotes::imprimir');
        $routes->post('purchase_quotes/email/(:num)', 'Purchase_quotes::email/$1');

        $routes->get('stock_movement', 'Stock_movement::index');
        $routes->get('stock_movement/exportar/(:alpha)/(:alpha)', 'Stock_movement::exportar/$1/$2');
        $routes->get('stock_sheet', 'Stock_sheet::index');
        $routes->get('stock_sheet/exportar/(:alpha)', 'Stock_sheet::exportar/$1');
        $routes->get('products_by_sector', 'Products_by_sector::index');
        $routes->get('products_by_sector/exportar/(:alpha)', 'Products_by_sector::exportar/$1');
        $routes->get('sector_comparison', 'Sector_comparison::index');
        $routes->get('sector_comparison/exportar/(:alpha)', 'Sector_comparison::exportar/$1');
        $routes->get('future_delivery_stock', 'Future_delivery_stock::index');
        $routes->get('future_delivery_stock/exportar/(:alpha)', 'Future_delivery_stock::exportar/$1');
        $routes->get('product_statement', 'Product_statement::index');
        $routes->get('product_statement/exportar/(:alpha)', 'Product_statement::exportar/$1');
        $routes->get('product_movement', 'Product_movement::index');
        $routes->get('product_movement/exportar/(:alpha)', 'Product_movement::exportar/$1');
        $routes->get('interval_movement', 'Interval_movement::index');
        $routes->get('interval_movement/exportar/(:alpha)', 'Interval_movement::exportar/$1');
        $routes->get('products_report', 'Products_report::index');
        $routes->get('products_report/exportar/(:alpha)', 'Products_report::exportar/$1');
        $routes->get('lot_series', 'Lot_series::index');
        $routes->get('lot_series/exportar/(:alpha)', 'Lot_series::exportar/$1');
        $routes->get('lot_corrector', 'Lot_corrector::index');
        $routes->get('lot_corrector/exportar/(:alpha)', 'Lot_corrector::exportar/$1');
        $routes->get('stock_adjustments', 'Stock_adjustments::index');
        $routes->get('stock_adjustments/create', 'Stock_adjustments::create');
        $routes->get('stock_adjustments/view/(:num)', 'Stock_adjustments::view/$1');
        $routes->get('stock_adjustments/exportar/(:alpha)', 'Stock_adjustments::exportar/$1');
        $routes->get('mpt_adjustments', 'Mpt_adjustments::index');
        $routes->get('mpt_adjustments/create', 'Mpt_adjustments::create');
        $routes->get('mpt_adjustments/view/(:num)', 'Mpt_adjustments::view/$1');
        $routes->get('mpt_adjustments/exportar/(:alpha)', 'Mpt_adjustments::exportar/$1');
        // Compra e Estoque > Estoque > Balanços (permissões 088–095)
        $routes->get('inventory_counts', 'Inventory_counts::index');
        $routes->get('inventory_counts/create', 'Inventory_counts::create');
        $routes->get('inventory_counts/view/(:num)', 'Inventory_counts::view/$1');
        $routes->get('inventory_counts/count/(:num)', 'Inventory_counts::count/$1');
        $routes->get('inventory_counts/exportar/(:alpha)', 'Inventory_counts::exportar/$1');
        $routes->get('inventory_counts/relatorio/(:num)', 'Inventory_counts::relatorio/$1');
        $routes->get('inventory_counts/faltantes', 'Inventory_counts::faltantes');
        $routes->post('inventory_counts/importar/ler', 'Inventory_counts::lerPlanilha');
        $routes->get('stock_corrector', 'Stock_corrector::index');
        $routes->get('stock_corrector/create', 'Stock_corrector::create');
        $routes->get('stock_corrector/view/(:num)', 'Stock_corrector::view/$1');
        $routes->get('stock_corrector/exportar/(:alpha)', 'Stock_corrector::exportar/$1');
        $routes->get('stock_corrector/relatorio/(:num)', 'Stock_corrector::relatorio/$1');
        $routes->get('stock_transfers', 'Stock_transfers::index');
        $routes->get('stock_transfers/create', 'Stock_transfers::create');
        $routes->get('stock_transfers/edit/(:num)', 'Stock_transfers::edit/$1');
        $routes->get('stock_transfers/view/(:num)', 'Stock_transfers::view/$1');
        $routes->get('stock_transfers/imprimir', 'Stock_transfers::imprimir');
        $routes->get('stock_transfers/exportar/(:alpha)', 'Stock_transfers::exportar/$1');
        // Compras e Estoque > Lotes de montagem (cad_lote, permissão 063)
        $routes->get('assembly_batch', 'Assembly_batch::index');
        $routes->get('assembly_batch/create', 'Assembly_batch::create');
        $routes->get('assembly_batch/edit/(:num)', 'Assembly_batch::edit/$1');
        $routes->get('assembly_batch/view/(:num)', 'Assembly_batch::view/$1');
        $routes->get('assembly_batch/imprimir', 'Assembly_batch::imprimir');
        $routes->get('assembly_batch/exportar/(:alpha)', 'Assembly_batch::exportar/$1');
        // Compras e Estoque > Montagem > Necessidades de montagem (335): itens de pedido a montar; gera ou completa lotes
        $routes->get('assembly_needs', 'Assembly_needs::index');
        $routes->get('assembly_needs/exportar/(:alpha)', 'Assembly_needs::exportar/$1');
        // Compras e Estoque > Montagem > Comissão sobre montagem (relatório, 063.05)
        $routes->get('assembly_commission', 'Assembly_commission::index');
        $routes->get('assembly_commission/exportar/(:alpha)', 'Assembly_commission::exportar/$1');
        // Compras e Estoque > Requisições (material para consumo, movinterno TIPO_MOV 'Q')
        $routes->get('stock_requisitions', 'Stock_requisitions::index');
        $routes->get('stock_requisitions/create', 'Stock_requisitions::create');
        $routes->get('stock_requisitions/edit/(:num)', 'Stock_requisitions::edit/$1');
        $routes->get('stock_requisitions/view/(:num)', 'Stock_requisitions::view/$1');
        $routes->get('stock_requisitions/abrir/(:num)', 'Stock_requisitions::abrir/$1');
        $routes->get('stock_requisitions/imprimir', 'Stock_requisitions::imprimir');
        $routes->get('stock_requisitions/exportar/(:alpha)', 'Stock_requisitions::exportar/$1');
        // Compras e Estoque > Relatório de transferências (desktop RelMvtoInterno, permissão 052.01)
        $routes->get('transfer_report', 'Transfer_report::index');
        $routes->get('transfer_report/exportar/(:alpha)', 'Transfer_report::exportar/$1');

        $routes->get('addressing', 'Addressing::index');
        $routes->get('addressing/create', 'Addressing::create');
        $routes->get('addressing/edit/(:num)', 'Addressing::edit/$1');
        $routes->get('addressing/view/(:num)', 'Addressing::view/$1');
        $routes->get('addressing/exportar/(:alpha)', 'Addressing::exportar/$1');

        $routes->get('addressing_area', 'Addressing_area::index');
        $routes->get('addressing_area/create', 'Addressing_area::create');
        $routes->get('addressing_area/edit/(:num)', 'Addressing_area::edit/$1');
        $routes->get('addressing_area/view/(:num)', 'Addressing_area::view/$1');
        $routes->get('addressing_area/exportar/(:alpha)', 'Addressing_area::exportar/$1');

        $routes->get('addressing_sector', 'Addressing_sector::index');
        $routes->get('addressing_sector/create', 'Addressing_sector::create');
        $routes->get('addressing_sector/edit/(:num)', 'Addressing_sector::edit/$1');
        $routes->get('addressing_sector/view/(:num)', 'Addressing_sector::view/$1');
        $routes->get('addressing_sector/exportar/(:alpha)', 'Addressing_sector::exportar/$1');
    });

    $routes->group('param', ["namespace" => "App\Controllers\Param"], function($routes) {
        $routes->get('companies', 'Companies::index');
        $routes->get('companies/create', 'Companies::create');
        $routes->get('companies/edit/(:num)', 'Companies::edit/$1');
        $routes->get('companies/view/(:num)', 'Companies::view/$1');
        $routes->get('companies/campos/(:num)', 'Companies::campos/$1');
        $routes->get('companies/parameters/(:num)', 'Companies::parameters/$1');
        $routes->get('companies/exportar/(:alpha)', 'Companies::exportar/$1');

        $routes->get('boxes', 'Boxes::index');
        $routes->get('boxes/create', 'Boxes::create');
        $routes->get('boxes/edit/(:num)', 'Boxes::edit/$1');
        $routes->get('boxes/history/(:num)', 'Boxes::history/$1');

        $routes->get('parameters', 'Parameters::index');
        // Parâmetros > Configurações de etiquetas (modelos e editor; 085)
        $routes->get('label_models', 'Label_models::index');
        $routes->get('label_models/create', 'Label_models::create');
        $routes->get('label_models/edit/(:num)', 'Label_models::edit/$1');
        $routes->get('label_models/view/(:num)', 'Label_models::view/$1');
        $routes->get('label_models/exportar/(:alpha)', 'Label_models::exportar/$1');
        // Parâmetros > textos dos documentos de cada empresa, índice dos produtos indexados e notificação de tarefas
        $routes->get('declaration_text', 'Declaration_text::index');
        $routes->get('receipt_text', 'Receipt_text::index');
        $routes->get('fiscal_term_text', 'Fiscal_term_text::index');
        $routes->get('payslip_text', 'Payslip_text::index');
        $routes->get('product_index', 'Product_index::index');
        // Parâmetros > Assistentes conectados (assistentes de IA; 1073)
        $routes->get('assistentes', 'Assistentes::index');
        $routes->get('assistentes/exportar/(:alpha)', 'Assistentes::exportar/$1');
        // Parâmetros > Tabela IBPT (percentuais aproximados dos tributos; 1072)
        $routes->get('ibpt', 'Ibpt::index');
        $routes->get('ibpt/exportar/(:alpha)', 'Ibpt::exportar/$1');
        $routes->get('task_notifications', 'Task_notifications::index');
        // Parâmetros > Mala direta de clientes (etiquetas de clientes, 086)
        $routes->get('mailing_clients', 'Mailing_clients::index');
        $routes->get('mailing_clients/exportar/(:alpha)', 'Mailing_clients::exportar/$1');
        $routes->get('mailing_products', 'Mailing_products::index');
        $routes->get('mailing_products/exportar/(:alpha)', 'Mailing_products::exportar/$1');
        $routes->get('mailing_invoices', 'Mailing_invoices::index');
        $routes->get('mailing_invoices/exportar/(:alpha)', 'Mailing_invoices::exportar/$1');
        $routes->get('mailing_grids', 'Mailing_grids::index');
        $routes->get('mailing_grids/exportar/(:alpha)', 'Mailing_grids::exportar/$1');
        $routes->get('mailing_vehicles', 'Mailing_vehicles::index');
        $routes->get('mailing_vehicles/exportar/(:alpha)', 'Mailing_vehicles::exportar/$1');
        $routes->get('mailing_orders', 'Mailing_orders::index');
        $routes->get('mailing_orders/exportar/(:alpha)', 'Mailing_orders::exportar/$1');
        $routes->get('mailing_lots', 'Mailing_lots::index');
        $routes->get('mailing_lots/exportar/(:alpha)', 'Mailing_lots::exportar/$1');
        // Parâmetros > Modelos de documentos (editor de orçamento, pedido e contrato de venda; 1034)
        // Parâmetros da API (470 - API Maestria ERP)
        $routes->get('api_parameters', 'Api_parameters::index');
        $routes->get('api_parameters/create', 'Api_parameters::create');
        $routes->get('api_parameters/edit/(:num)', 'Api_parameters::edit/$1');
        $routes->get('api_parameters/view/(:num)', 'Api_parameters::view/$1');
        $routes->get('api_parameters/exportar/(:alpha)', 'Api_parameters::exportar/$1');
        $routes->get('document_models', 'Document_models::index');
        $routes->get('document_models/create', 'Document_models::create');
        $routes->get('document_models/edit/(:num)', 'Document_models::edit/$1');
        $routes->get('document_models/view/(:num)', 'Document_models::view/$1');
        $routes->get('document_models/exportar/(:alpha)', 'Document_models::exportar/$1');
        $routes->post('document_models/pdf', 'Document_models::pdf');
        $routes->get('document_models/imprimir', 'Document_models::imprimir');
        // Novidades: o que aparece no modal ao entrar num módulo (só supervisor e acesso restrito)
        $routes->get('novidades', 'Novidades::index');
        $routes->get('novidades/create', 'Novidades::create');
        $routes->get('novidades/edit/(:num)', 'Novidades::edit/$1');
        $routes->get('novidades/view/(:num)', 'Novidades::view/$1');
        $routes->get('novidades/exportar/(:alpha)', 'Novidades::exportar/$1');
        $routes->get('user_log', 'UserLog::index');
        $routes->get('user_log/exportar/(:alpha)', 'UserLog::exportar/$1');
        // Telas de Configurações > Supervisor do SAX desktop
        $routes->get('print_events', 'Print_events::index');
        $routes->get('print_events/exportar/(:alpha)', 'Print_events::exportar/$1');
        $routes->get('cost_events', 'Cost_events::index');
        $routes->get('cost_events/exportar/(:alpha)', 'Cost_events::exportar/$1');
        $routes->get('logged_users', 'Logged_users::index');
        $routes->get('sales_ranking_settings', 'Sales_ranking_settings::index');
        $routes->get('company_groups', 'Company_groups::index');
        $routes->get('company_activation', 'Company_activation::index');
        $routes->get('mirror_tables', 'Mirror_tables::index');
        // Integrações > ProJuris e Pendências de integração
        $routes->post('integracoes/menu/renovar', 'Integracoes::renovarMenu');
        $routes->get('integracoes/projuris', 'Integracoes::projuris');
        $routes->get('integracoes/projuris/(:num)', 'Integracoes::projuris/$1');
        $routes->get('integracoes/balanca', 'Integracoes::balanca');
        $routes->get('integracoes/balanca/(:num)', 'Integracoes::balanca/$1');
        $routes->get('integracoes/d4sign', 'Integracoes::d4sign');
        $routes->get('integracoes/d4sign/(:num)', 'Integracoes::d4sign/$1');
        $routes->get('integracoes/pendencias', 'Integracoes::pendencias');
        $routes->get('integracoes/pendencias/exportar/(:alpha)', 'Integracoes::pendenciasExportar/$1');
        // Integrações > MaestriaTech Chat (configuração, cobrança automática e envios)
        $routes->get('integracoes/xkeychat', 'Xkeychat::index');
        $routes->get('integracoes/xkeychat/envios', 'Xkeychat::envios');
        $routes->get('integracoes/xkeychat/envios/exportar/(:alpha)', 'Xkeychat::exportar/$1');
        $routes->get('integracoes/xkeychat/(:num)', 'Xkeychat::index/$1');
        $routes->get('integracoes/magento2', 'Magento2::index');
        $routes->get('integracoes/magento2/pedidos', 'Magento2::pedidos');
        $routes->get('integracoes/magento2/pedidos/exportar/(:alpha)', 'Magento2::exportar/$1');
        $routes->get('integracoes/magento2/(:num)', 'Magento2::index/$1');
        // Integrações > Demander (configuração por empresa e pedidos lidos do portal B2B)
        $routes->get('integracoes/demander', 'Demander::index');
        $routes->get('integracoes/demander/pedidos', 'Demander::pedidos');
        $routes->get('integracoes/demander/pedidos/exportar/(:alpha)', 'Demander::exportar/$1');
        $routes->get('integracoes/demander/(:num)', 'Demander::index/$1');
        // Integrações > Loja Integrada (configuração por empresa e pedidos lidos da loja)
        $routes->get('integracoes/lojaintegrada', 'LojaIntegrada::index');
        $routes->get('integracoes/lojaintegrada/pedidos', 'LojaIntegrada::pedidos');
        $routes->get('integracoes/lojaintegrada/pedidos/exportar/(:alpha)', 'LojaIntegrada::exportar/$1');
        $routes->get('integracoes/lojaintegrada/(:num)', 'LojaIntegrada::index/$1');
        // Integrações > SIS eCommerce (configuração por empresa, canais de venda e pedidos lidos da loja)
        $routes->get('integracoes/distribuidor', 'Distribuidor::index');
        $routes->get('integracoes/distribuidor/pedidos', 'Distribuidor::pedidos');
        $routes->get('integracoes/distribuidor/pedidos/exportar/(:alpha)', 'Distribuidor::exportar/$1');
        $routes->get('integracoes/distribuidor/(:num)', 'Distribuidor::index/$1');
        $routes->get('integracoes/commerceplus', 'Commerceplus::index');
        $routes->get('integracoes/commerceplus/pedidos', 'Commerceplus::pedidos');
        $routes->get('integracoes/commerceplus/pedidos/exportar/(:alpha)', 'Commerceplus::exportar/$1');
        $routes->get('integracoes/commerceplus/(:num)', 'Commerceplus::index/$1');
        $routes->get('integracoes/sisecommerce', 'SisEcommerce::index');
        $routes->get('integracoes/sisecommerce/pedidos', 'SisEcommerce::pedidos');
        $routes->get('integracoes/sisecommerce/pedidos/exportar/(:alpha)', 'SisEcommerce::exportar/$1');
        $routes->get('integracoes/sisecommerce/(:num)', 'SisEcommerce::index/$1');
        // Integrações > Tray (configuração por empresa, fila de envio e pedidos da loja)
        $routes->get('integracoes/tray', 'Tray::index');
        $routes->get('integracoes/tray/pedidos', 'Tray::pedidos');
        $routes->get('integracoes/tray/pedidos/exportar/(:alpha)', 'Tray::exportar/$1');
        $routes->get('integracoes/tray/(:num)', 'Tray::index/$1');
        // Integrações > Wapstore (configuração por empresa, fila de envio e pedidos da loja)
        $routes->get('integracoes/wapstore', 'Wapstore::index');
        $routes->get('integracoes/wapstore/pedidos', 'Wapstore::pedidos');
        $routes->get('integracoes/wapstore/pedidos/exportar/(:alpha)', 'Wapstore::exportar/$1');
        $routes->get('integracoes/wapstore/(:num)', 'Wapstore::index/$1');
        // Integrações > Mercos (parâmetros por empresa; vínculos no Mais ações dos cadastros)
        $routes->get('integracoes/mercos', 'Mercos::index');
        $routes->get('integracoes/mercos/pedidos', 'Mercos::pedidos');
        $routes->get('integracoes/mercos/pedidos/exportar/(:alpha)', 'Mercos::exportar/$1');
        $routes->get('integracoes/mercos/(:num)', 'Mercos::index/$1');
        // Integrações > AnyMarket (configuração por empresa, fila de envio e pedidos lidos dos marketplaces)
        $routes->get('integracoes/anymarket', 'AnyMarket::index');
        $routes->get('integracoes/anymarket/pedidos', 'AnyMarket::pedidos');
        $routes->get('integracoes/anymarket/pedidos/exportar/(:alpha)', 'AnyMarket::exportar/$1');
        $routes->get('integracoes/anymarket/(:num)', 'AnyMarket::index/$1');
        // Integrações > MaestriaTech Marketplace (hub Plug4Market): configuração por empresa, canais de venda e log
        $routes->get('integracoes/xkey-pagamentos', 'Integracoes::xkeyPagamentos');
        $routes->get('integracoes/xkey-pagamentos/(:num)', 'Integracoes::xkeyPagamentos/$1');
        $routes->get('integracoes/bb-pay', 'Integracoes::bbPay');
        $routes->get('integracoes/bb-pay/(:num)', 'Integracoes::bbPay/$1');
        $routes->get('integracoes/xkey-marketplace', 'XkeyMarketplace::index');
        $routes->get('integracoes/xkey-marketplace/pedidos', 'XkeyMarketplace::pedidos');
        $routes->get('integracoes/xkey-marketplace/pedidos/exportar/(:alpha)', 'XkeyMarketplace::exportar/$1');
        $routes->get('integracoes/xkey-marketplace/(:num)', 'XkeyMarketplace::index/$1');
    });

    // Pedagogia > Cursos: cursos, pacotes e sub-pacotes (App\Controllers\Pedagogia\Cadastros)
    $routes->group('pedagogia', ["namespace" => "App\Controllers\Pedagogia"], function($routes) {
        // Dashboard, a tela inicial do módulo (App\Controllers\Pedagogia\Dashboard)
        $routes->get('home', 'Dashboard::index');
        $routes->get('cadastros/(:segment)', 'Cadastros::index/$1');
        $routes->get('cadastros/(:segment)/create', 'Cadastros::create/$1');
        $routes->get('cadastros/(:segment)/edit/(:num)', 'Cadastros::edit/$1/$2');
        $routes->get('cadastros/(:segment)/view/(:num)', 'Cadastros::view/$1/$2');
        $routes->get('cadastros/(:segment)/exportar/(:alpha)', 'Cadastros::exportar/$1/$2');
        // Parâmetros gerais: atalho para os parâmetros da empresa, no assunto Pedagógico
        $routes->get('parametros_gerais', 'Parametros::index');
        // Pautas de chamada: lançamento da chamada, relatórios e guia de reposição (App\Controllers\Pedagogia\Pautas)
        $routes->get('pautas/chamada/(:num)', 'Pautas::chamada/$1');
        $routes->get('pautas/relatorio/evasao', 'Pautas::relatorioEvasao');
        $routes->get('pautas/relatorio/pauta/(:num)', 'Pautas::relatorioPauta/$1');
        $routes->get('pautas/guia/(:num)', 'Pautas::guiaReposicao/$1');
        // Avaliações: relatório "Notas da turma" (App\Controllers\Pedagogia\Avaliacoes)
        $routes->get('avaliacoes/relatorio/notas/(:num)', 'Avaliacoes::relatorioNotas/$1');
        // Transferências: termo aditivo de transferência (App\Controllers\Pedagogia\Transferencias)
        $routes->get('transferencias/termo/([0-9-]+)', 'Transferencias::termo/$1');
        // Atividade extra classe: pauta em branco e certificados (App\Controllers\Pedagogia\ExtraClasse)
        $routes->get('extra_classe/pauta/(:num)', 'ExtraClasse::pauta/$1');
        $routes->get('extra_classe/certificados/([0-9-]+)', 'ExtraClasse::certificados/$1');
    });

    $routes->group('ppcp', ["namespace" => "App\Controllers\Ppcp"], function($routes) {
        $routes->get('home', 'Dashboard::index');
        $routes->get('dashboard', 'Dashboard::index');
        $routes->get('home/exportar/(:alpha)', 'Dashboard::exportar/$1');
        $routes->get('structure_importer', 'StructureImporter::index');
        $routes->get('op_generator', 'OpGenerator::index');
        // Cadastros auxiliares (células, máquinas, recursos, ferramentas, conjuntos, motivos de perda e operadores)
        // Loja de integrações e menu Integrações
        $routes->get('integracoes/loja', 'Integracoes::loja');
        $routes->get('integracoes/loja/(:num)', 'Integracoes::loja/$1');
        $routes->get('integracoes/conciliadora', 'Integracoes::conciliadora');
        $routes->get('integracoes/conciliadora/(:num)', 'Integracoes::conciliadora/$1');
        $routes->get('integracoes/correios', 'Integracoes::correios');
        $routes->get('integracoes/correios/(:num)', 'Integracoes::correios/$1');
        $routes->get('integracoes/datafrete', 'Integracoes::datafrete');
        $routes->get('integracoes/datafrete/(:num)', 'Integracoes::datafrete/$1');
        $routes->get('integracoes/qive', 'Integracoes::qive');
        $routes->get('integracoes/qive/(:num)', 'Integracoes::qive/$1');
        $routes->get('integracoes/nextop', 'Integracoes::nextop');
        $routes->get('integracoes/nextop/(:num)', 'Integracoes::nextop/$1');

        $routes->get('cadastros/(:segment)', 'Cadastros::index/$1');
        $routes->get('cadastros/(:segment)/create', 'Cadastros::create/$1');
        $routes->get('cadastros/(:segment)/edit/(:num)', 'Cadastros::edit/$1/$2');
        $routes->get('cadastros/(:segment)/view/(:num)', 'Cadastros::view/$1/$2');
        $routes->get('cadastros/(:segment)/exportar/(:alpha)', 'Cadastros::exportar/$1/$2');
        // Cadastros > Roteiros de produção
        $routes->get('routings', 'Routings::index');
        $routes->get('routings/create', 'Routings::create');
        $routes->get('routings/edit/(:num)', 'Routings::edit/$1');
        $routes->get('routings/view/(:num)', 'Routings::view/$1');
        $routes->get('routings/exportar/(:alpha)', 'Routings::exportar/$1');
        $routes->get('production_orders', 'ProductionOrders::index');
        $routes->get('production_orders/view/(:num)', 'ProductionOrders::view/$1');
        // Nova ordem / Editar / Duplicar (formulário nos moldes do cadastro de produção do desktop)
        $routes->get('production_orders/create', 'ProductionOrders::create');
        $routes->get('production_orders/edit/(:num)', 'ProductionOrders::edit/$1');
        $routes->get('production_orders/duplicate/(:num)', 'ProductionOrders::duplicate/$1');
        $routes->get('production_orders/exportar/(:alpha)', 'ProductionOrders::exportar/$1');
        $routes->get('production_orders/relatorio/(:num)', 'ProductionOrders::relatorio/$1');
        // PPCP > Ajuste de empenho (1038): tela de operação por OP, sem listagem própria (menu abre a busca de OP);
        // empenho/(:num) é o mesmo destino, usado pelo link do Log de usuário (tela + código do registro)
        $routes->get('production_orders/empenho', 'AllocationAdjustment::buscar');
        $routes->get('production_orders/(:num)/empenho', 'AllocationAdjustment::index/$1');
        $routes->get('production_orders/empenho/(:num)', 'AllocationAdjustment::index/$1');
        $routes->get('production_orders/empenho/relatorio/(:num)', 'AllocationAdjustment::relatorio/$1');
        // PPCP > Previsão de carregamento (1028, recurso exclusivo: Config\Empresas 'previsao_carregamento')
        $routes->get('loading_forecast', 'LoadingForecast::index');
        $routes->get('loading_forecast/exportar/carregamento/xlsx', 'LoadingForecast::planilhaCarregamento');
        $routes->get('loading_forecast/exportar/(:alpha)', 'LoadingForecast::exportar/$1');
        $routes->get('loading_forecast/checklist', 'LoadingForecast::checklist');
        // PPCP > Retrabalhos (1048; API /retrabalho): listagem, cadastro, análise, exportação e leitura da planilha para importar
        $routes->get('reworks', 'Reworks::index');
        $routes->get('reworks/create', 'Reworks::create');
        $routes->get('reworks/edit/(:num)', 'Reworks::edit/$1');
        $routes->get('reworks/view/(:num)', 'Reworks::view/$1');
        $routes->get('reworks/analysis', 'Reworks::analysis');
        $routes->get('reworks/exportar/(:alpha)', 'Reworks::exportar/$1');
        $routes->post('reworks/importar/ler', 'Reworks::lerPlanilha');
        $routes->get('production_orders/etiquetas/(:num)', 'ProductionOrders::etiquetas/$1');
        // PPCP > Operações/Apontamentos (visões Lista e Kanban)
        $routes->get('operations_panel', 'OperationsPanel::index');
        // Relatórios do desktop (u_relOperacoes) em PDF; rota no formato de exportação para a geração em segundo plano
        $routes->get('operations_panel/exportar/relatorio/pdf', 'OperationsPanel::relatorio');
        $routes->get('operations_panel/exportar/(:alpha)', 'OperationsPanel::exportar/$1');
        $routes->match(['GET', 'POST'], 'operations_panel/etiqueta_retalho', 'OperationsPanel::etiquetaRetalho');
        $routes->get('operation_appointment', 'OperationAppointment::index');
        $routes->get('operation_labels', 'OperationLabels::index');
    });

    // Alias defensivo caso venha com prefixo indevido de vendas por cache de navegador
    $routes->match(['GET', 'POST'], 'general/sales/ppcp/operations_panel/etiqueta_retalho', '\App\Controllers\Ppcp\OperationsPanel::etiquetaRetalho');

    $routes->group('project', ["namespace" => "App\Controllers\Project"], function($routes) {
        $routes->get('home', 'ProjectDashboard::index');
        // Endereço antigo da tela inicial: redireciona para project/home
        $routes->get('project_dashboard', 'ProjectDashboard::antiga');
        // Consultas > Resumo dos projetos (TFRM_ConsultaResumoProjeto do desktop)
        $routes->get('projects_summary', 'ProjectsSummary::index');
        $routes->get('projects_summary/exportar/(:alpha)', 'ProjectsSummary::exportar/$1');
        // Consultas > Painel do projeto: um projeto por vez (?projeto=ID&inicio=&fim=&empresa=), GET /projeto/:id/analise
        $routes->get('project_panel', 'ProjectPanel::index');
        // Exportação do painel: relatório do projeto em PDF e planilha XLSX (1023.05; substitui o Relatório de projetos do desktop)
        $routes->get('project_panel/exportar/(:alpha)', 'ProjectPanel::exportar/$1');
        // Portal do cliente (etapa 7a): gerar/código novo (cifra o código com o CNPJ e monta a URL), WhatsApp e e-mail (1023.08)
        $routes->post('project_panel/portal/(:num)', 'ProjectPanel::portal/$1');

        // Projetos (1023) e Atividades (1033) no menu do módulo Projetos (7): os mesmos controllers do Financeiro
        $routes->get('projects', '\App\Controllers\Financial\Projects::index');
        $routes->get('projects/create', '\App\Controllers\Financial\Projects::create');
        $routes->get('projects/edit/(:num)', '\App\Controllers\Financial\Projects::edit/$1');
        $routes->get('projects/view/(:num)', '\App\Controllers\Financial\Projects::view/$1');
        $routes->get('projects/exportar/(:alpha)', '\App\Controllers\Financial\Projects::exportar/$1');
        $routes->get('project_activities', '\App\Controllers\Financial\ProjectActivities::index');
        $routes->get('project_activities/create', '\App\Controllers\Financial\ProjectActivities::create');
        $routes->get('project_activities/edit/(:num)', '\App\Controllers\Financial\ProjectActivities::edit/$1');
        $routes->get('project_activities/view/(:num)', '\App\Controllers\Financial\ProjectActivities::view/$1');
        $routes->get('project_activities/exportar/(:alpha)', '\App\Controllers\Financial\ProjectActivities::exportar/$1');

        // Projetos > Tarefas (1045): todas as tarefas dos projetos de que o usuário participa e Minhas tarefas
        $routes->get('tasks', 'Tasks::index');
        $routes->get('my_tasks', 'Tasks::minhas');
        $routes->get('tasks/create', 'Tasks::create');
        $routes->get('tasks/edit/(:num)', 'Tasks::edit/$1');
        $routes->get('tasks/view/(:num)', 'Tasks::view/$1');
        $routes->get('tasks/exportar/(:alpha)', 'Tasks::exportar/$1');

        // Projetos > Horas (1046 e 1047): apontamentos, minhas horas (semana e cronômetro), custo/hora e capacidade da equipe
        $routes->get('timesheet', 'Timesheet::index');
        $routes->get('timesheet/week', 'Timesheet::semana');
        $routes->get('timesheet/exportar/(:alpha)', 'Timesheet::exportar/$1');
        $routes->get('hourly_cost', 'HourlyCost::index');
        $routes->get('hourly_cost/create', 'HourlyCost::create');
        $routes->get('hourly_cost/edit/(:num)', 'HourlyCost::edit/$1');
        $routes->get('hourly_cost/view/(:num)', 'HourlyCost::view/$1');
        $routes->get('hourly_cost/exportar/(:alpha)', 'HourlyCost::exportar/$1');
        $routes->get('capacity', 'Capacity::index');
        $routes->get('capacity/create', 'Capacity::create');
        $routes->get('capacity/edit/(:num)', 'Capacity::edit/$1');
        $routes->get('capacity/view/(:num)', 'Capacity::view/$1');
        $routes->get('capacity/exportar/(:alpha)', 'Capacity::exportar/$1');
        // Projetos > Horas > Carga de trabalho (pessoa × semana, todos os projetos; 1047.01)
        $routes->get('workload', 'Workload::index');
        $routes->get('workload/exportar/(:alpha)', 'Workload::exportar/$1');
        // Projetos > Tarefas > Cronograma (Gantt por tarefas e por equipe; 1045, linha de base 1023.07)
        $routes->get('schedule', 'Schedule::index');
        $routes->get('schedule/exportar/(:alpha)', 'Schedule::exportar/$1');
    });

    // BI > Planejamento estratégico: painel dos indicadores por nível de gestão (1078) e metas e indicadores (1080)
    $routes->group('bi', ["namespace" => "App\Controllers\Bi"], function($routes) {
        $routes->get('planejamento_estrategico', 'PlanejamentoEstrategico::index');
        $routes->get('planejamento_estrategico/metas', 'PlanejamentoEstrategico::metas');
        $routes->get('planejamento_estrategico/exportar/(:alpha)', 'PlanejamentoEstrategico::exportar/$1');
    });

    $routes->group('crm', ["namespace" => "App\Controllers\Crm"], function($routes) {
        $routes->get('home', 'Sales_dashboard::index');
        // Painel do CRM: tela inicial do módulo CRM (indicadores de leads, oportunidades e tarefas)
        $routes->get('painel', 'Painel::index');
        // Cadastros do CRM (Aba CRM > Cadastro do desktop): Mídias 197, Campanhas 196 e Eventos 195
        $routes->get('midias', 'Midias::index');
        $routes->get('midias/create', 'Midias::create');
        $routes->get('midias/edit/(:num)', 'Midias::edit/$1');
        $routes->get('midias/view/(:num)', 'Midias::view/$1');
        $routes->get('midias/exportar/(:alpha)', 'Midias::exportar/$1');
        $routes->get('campanhas', 'Campanhas::index');
        $routes->get('campanhas/create', 'Campanhas::create');
        $routes->get('campanhas/edit/(:num)', 'Campanhas::edit/$1');
        $routes->get('campanhas/view/(:num)', 'Campanhas::view/$1');
        $routes->get('campanhas/exportar/(:alpha)', 'Campanhas::exportar/$1');
        $routes->get('eventos', 'Eventos::index');
        $routes->get('eventos/create', 'Eventos::create');
        $routes->get('eventos/edit/(:num)', 'Eventos::edit/$1');
        $routes->get('eventos/view/(:num)', 'Eventos::view/$1');
        $routes->get('eventos/exportar/(:alpha)', 'Eventos::exportar/$1');
        // Estratégias 194 (Cadastros)
        $routes->get('estrategias', 'Estrategias::index');
        $routes->get('estrategias/create', 'Estrategias::create');
        $routes->get('estrategias/edit/(:num)', 'Estrategias::edit/$1');
        $routes->get('estrategias/view/(:num)', 'Estrategias::view/$1');
        $routes->get('estrategias/exportar/(:alpha)', 'Estrategias::exportar/$1');
        // Oportunidades 190 (Aba CRM > Cadastro > CRM Lista de Oportunidades do desktop)
        $routes->get('oportunidades', 'Oportunidades::index');
        $routes->get('oportunidades/create', 'Oportunidades::create');
        $routes->get('oportunidades/funil', 'Oportunidades::funil');
        $routes->get('oportunidades/relatorio', 'Oportunidades::relatorio');
        $routes->get('oportunidades/edit/(:num)', 'Oportunidades::edit/$1');
        $routes->get('oportunidades/view/(:num)', 'Oportunidades::view/$1');
        $routes->get('oportunidades/exportar/(:alpha)', 'Oportunidades::exportar/$1');
        // Leads 191 (Aba CRM > Cadastro > CRM Lista de Leads do desktop)
        $routes->get('leads', 'Leads::index');
        $routes->get('leads/create', 'Leads::create');
        $routes->get('leads/edit/(:num)', 'Leads::edit/$1');
        $routes->get('leads/view/(:num)', 'Leads::view/$1');
        $routes->get('leads/exportar/(:alpha)', 'Leads::exportar/$1');
        $routes->get('leads/funil', 'Leads::funil');
        $routes->get('leads/relatorio', 'Leads::relatorio');
        $routes->get('leads/importar', 'Leads::importar');
        $routes->post('leads/importar/ler', 'Leads::lerPlanilha');
        // Histórico de leads 443 (Aba CRM > Cadastro > Histórico de Leads do desktop; só consulta)
        $routes->get('leads_historico', 'LeadsHistorico::index');
        $routes->get('leads_historico/exportar/(:alpha)', 'LeadsHistorico::exportar/$1');
        // Status de oportunidades 1049 (Configurações)
        $routes->get('status_oportunidades', 'StatusOportunidades::index');
        $routes->get('status_oportunidades/create', 'StatusOportunidades::create');
        $routes->get('status_oportunidades/edit/(:num)', 'StatusOportunidades::edit/$1');
        $routes->get('status_oportunidades/view/(:num)', 'StatusOportunidades::view/$1');
        $routes->get('status_oportunidades/exportar/(:alpha)', 'StatusOportunidades::exportar/$1');
        $routes->get('sales_dashboard', 'Sales_dashboard::index');
        $routes->get('sellers_dashboard', 'Sellers_dashboard::index');
        $routes->get('profitability', 'Profitability::index');
        $routes->get('customers', 'Customers::index');
        $routes->get('products', 'Products::index');
        $routes->get('products/exportar/(:alpha)', 'Products::exportar/$1');
        $routes->get('grades', 'Grades::index');
        $routes->get('grades/exportar/(:alpha)', 'Grades::exportar/$1');
        $routes->get('customers/exportar/(:alpha)', 'Customers::exportar/$1');
        $routes->get('reactivation', 'Reactivation::index');
        $routes->get('reactivation/exportar/(:alpha)', 'Reactivation::exportar/$1');
        $routes->get('regions', 'Regions::index');
        $routes->get('regions/exportar/(:alpha)', 'Regions::exportar/$1');
        $routes->get('cross_sell', 'Cross_sell::index');
        $routes->get('cross_sell/exportar/(:alpha)', 'Cross_sell::exportar/$1');
        $routes->get('services', 'Services::index');
        $routes->get('services/exportar/(:alpha)', 'Services::exportar/$1');
        $routes->get('stock_evolution', 'Stock_evolution::index');
        $routes->get('stock_evolution/exportar/(:alpha)', 'Stock_evolution::exportar/$1');
        $routes->get('purchase_orders', 'Purchase_orders::index');
        $routes->get('purchase_orders/exportar/(:alpha)', 'Purchase_orders::exportar/$1');
        $routes->get('cash_flow', 'Cash_flow::index');
        $routes->get('cash_flow/exportar/(:alpha)', 'Cash_flow::exportar/$1');
        $routes->get('receivables', 'Receivables::index');
        $routes->get('receivables/exportar/(:alpha)', 'Receivables::exportar/$1');
        $routes->get('payables', 'Payables::index');
        $routes->get('payables/exportar/(:alpha)', 'Payables::exportar/$1');
        $routes->get('cards', 'Cards::index');
        $routes->get('cards/exportar/(:alpha)', 'Cards::exportar/$1');
        $routes->get('cards/lancamentos/exportar/(:alpha)', 'Cards::exportarLancamentos/$1');
        $routes->get('production_orders', 'Production_orders::index');
        $routes->get('production_orders/exportar/(:alpha)', 'Production_orders::exportar/$1');
        $routes->get('production_orders/lista/exportar/(:alpha)', 'Production_orders::exportarLista/$1');
        $routes->get('profitability/exportar/(:alpha)', 'Profitability::exportar/$1');
    });

    // Editora (módulo 10)
    $routes->group('editora', ["namespace" => "App\Controllers\Editora"], function($routes) {
        $routes->get('specialties', 'Specialties::index');
        $routes->get('specialties/create', 'Specialties::create');
        $routes->get('specialties/edit/(:num)', 'Specialties::edit/$1');
        $routes->get('specialties/view/(:num)', 'Specialties::view/$1');
        $routes->get('specialties/exportar/(:alpha)', 'Specialties::exportar/$1');
        $routes->get('contracts', 'Contracts::index');
        $routes->get('contracts/exportar/(:alpha)', 'Contracts::exportar/$1');
        $routes->get('copyright_calculations', 'Copyright_calculations::index');
        $routes->get('copyright_calculations/exportar/(:alpha)', 'Copyright_calculations::exportar/$1');
        $routes->get('copyright_calculations/relatorio/(:alpha)', 'Copyright_calculations::relatorio/$1');
        $routes->get('copyright_commissions', 'Copyright_commissions::index');
        $routes->get('copyright_commissions/exportar/(:alpha)', 'Copyright_commissions::exportar/$1');
        $routes->get('contract_reports', 'Contract_reports::index');
        $routes->get('contract_reports/exportar/(:alpha)', 'Contract_reports::exportar/$1');
        $routes->get('contract_export', 'Contract_export::index');
        $routes->get('contract_export/exportar/(:alpha)', 'Contract_export::exportar/$1');
        $routes->get('parameters', 'Parameters::index');
    });

    // Imobiliária (módulo 8)
    $routes->group('realty', ["namespace" => "App\Controllers\Realty"], function($routes) {
        $routes->get('administration_types', 'Administration_types::index');
        $routes->get('administration_types/create', 'Administration_types::create');
        $routes->get('administration_types/edit/(:num)', 'Administration_types::edit/$1');
        $routes->get('administration_types/view/(:num)', 'Administration_types::view/$1');
        $routes->get('administration_types/exportar/(:alpha)', 'Administration_types::exportar/$1');
        $routes->get('properties', 'Properties::index');
        $routes->get('properties/create', 'Properties::create');
        $routes->get('properties/edit/(:num)', 'Properties::edit/$1');
        $routes->get('properties/view/(:num)', 'Properties::view/$1');
        $routes->get('properties/exportar/(:alpha)', 'Properties::exportar/$1');
        $routes->get('properties/exportar/(:alpha)/(:alpha)', 'Properties::relatorio/$1/$2');
        $routes->get('administration_contracts', 'Administration_contracts::index');
        $routes->get('administration_contracts/create', 'Administration_contracts::create');
        $routes->get('administration_contracts/edit/(:num)', 'Administration_contracts::edit/$1');
        $routes->get('administration_contracts/view/(:num)', 'Administration_contracts::view/$1');
        $routes->get('administration_contracts/exportar/(:alpha)', 'Administration_contracts::exportar/$1');
        $routes->get('administration_contracts/documento/(:alpha)/(:num)', 'Administration_contracts::documento/$1/$2');
        $routes->get('administration_extras', 'Administration_extras::index');
        $routes->get('administration_extras/create', 'Administration_extras::create');
        $routes->get('administration_extras/edit/(:num)', 'Administration_extras::edit/$1');
        $routes->get('administration_extras/view/(:num)', 'Administration_extras::view/$1');
        $routes->get('administration_extras/exportar/(:alpha)', 'Administration_extras::exportar/$1');
        $routes->get('leases', 'Leases::index');
        $routes->get('leases/create', 'Leases::create');
        $routes->get('leases/edit/(:num)', 'Leases::edit/$1');
        $routes->get('leases/view/(:num)', 'Leases::view/$1');
        $routes->get('leases/parcels/(:num)', 'Leases::parcelas/$1');
        $routes->get('leases/exportar/(:alpha)', 'Leases::exportar/$1');
        $routes->get('lease_extras', 'Lease_extras::index');
        $routes->get('lease_extras/create', 'Lease_extras::create');
        $routes->get('lease_extras/edit/(:num)', 'Lease_extras::edit/$1');
        $routes->get('lease_extras/view/(:num)', 'Lease_extras::view/$1');
        $routes->get('lease_history', 'Lease_history::index');
        $routes->get('lease_history/create', 'Lease_history::create');
        $routes->get('lease_history/edit/(:alphanum)', 'Lease_history::edit/$1');
        $routes->get('lease_history/view/(:alphanum)', 'Lease_history::view/$1');
        $routes->get('lease_history/exportar/(:alpha)', 'Lease_history::exportar/$1');
        $routes->get('lease_history/relatorio/(:num)', 'Lease_history::relatorio/$1');
        $routes->get('shopping_leases', 'Shopping_leases::index');
        $routes->get('shopping_leases/create', 'Shopping_leases::create');
        $routes->get('shopping_leases/edit/(:alphanum)', 'Shopping_leases::edit/$1');
        $routes->get('shopping_leases/view/(:alphanum)', 'Shopping_leases::view/$1');
        $routes->get('shopping_leases/exportar/(:alpha)', 'Shopping_leases::exportar/$1');
        $routes->get('shopping_extras', 'Shopping_extras::index');
        $routes->get('shopping_extras/create', 'Shopping_extras::create');
        $routes->get('shopping_extras/edit/(:alphanum)', 'Shopping_extras::edit/$1');
        $routes->get('shopping_extras/view/(:alphanum)', 'Shopping_extras::view/$1');
        $routes->get('shopping_extras/exportar/(:alpha)', 'Shopping_extras::exportar/$1');
        $routes->get('shopping_billing_orders', 'Shopping_billing_orders::index');
        $routes->get('shopping_billing_orders/create', 'Shopping_billing_orders::create');
        $routes->get('shopping_billing_orders/edit/(:alphanum)', 'Shopping_billing_orders::edit/$1');
        $routes->get('shopping_billing_orders/view/(:alphanum)', 'Shopping_billing_orders::view/$1');
        $routes->get('shopping_billing_orders/exportar/(:alpha)', 'Shopping_billing_orders::exportar/$1');
        $routes->get('shopping_billing_orders/relatorio/(:alphanum)', 'Shopping_billing_orders::relatorio/$1');
        $routes->get('shopping_capital_calls', 'Shopping_capital_calls::index');
        $routes->get('shopping_capital_calls/create', 'Shopping_capital_calls::create');
        $routes->get('shopping_capital_calls/edit/(:alphanum)', 'Shopping_capital_calls::edit/$1');
        $routes->get('shopping_capital_calls/view/(:alphanum)', 'Shopping_capital_calls::view/$1');
        $routes->get('shopping_capital_calls/exportar/(:alpha)', 'Shopping_capital_calls::exportar/$1');
        $routes->get('shopping_capital_calls/relatorio/(:alphanum)', 'Shopping_capital_calls::relatorio/$1');
        $routes->get('box_history', 'Box_history::index');
        $routes->get('box_history/exportar/(:alpha)', 'Box_history::exportar/$1');
        $routes->get('store_billings', 'Store_billings::index');
        $routes->get('store_billings/create', 'Store_billings::create');
        $routes->get('store_billings/edit/(:num)', 'Store_billings::edit/$1');
        $routes->get('store_billings/view/(:num)', 'Store_billings::view/$1');
        $routes->get('store_billings/exportar/(:alpha)', 'Store_billings::exportar/$1');
        $routes->get('lease_orders', 'Lease_orders::index');
        $routes->get('lease_orders/create', 'Lease_orders::create');
        $routes->get('lease_orders/edit/(:num)', 'Lease_orders::edit/$1');
        $routes->get('lease_orders/view/(:num)', 'Lease_orders::view/$1');
        $routes->get('lease_orders/exportar/(:alpha)', 'Lease_orders::exportar/$1');
        $routes->get('lease_orders/relatorio_movimento/(:num)', 'Lease_orders::relatorioMovimento/$1');
        $routes->get('transfer_orders', 'Transfer_orders::index');
        $routes->get('transfer_orders/create', 'Transfer_orders::create');
        $routes->get('transfer_orders/edit/(:num)', 'Transfer_orders::edit/$1');
        $routes->get('transfer_orders/view/(:num)', 'Transfer_orders::view/$1');
        $routes->get('transfer_orders/exportar/(:alpha)', 'Transfer_orders::exportar/$1');
        $routes->get('transfer_orders/relatorio_movimento/(:num)', 'Transfer_orders::relatorioMovimento/$1');
        $routes->get('transfer_orders/recibo/(:num)', 'Transfer_orders::recibo/$1');
        $routes->post('transfer_orders/recibo_enviar/(:num)', 'Transfer_orders::reciboEnviar/$1');
        $routes->get('owner_receipts', 'Owner_receipts::index');
        $routes->get('owner_receipts/exportar/(:alpha)', 'Owner_receipts::exportar/$1');
        $routes->get('owner_receipts/recibo', 'Owner_receipts::recibo');
        $routes->post('owner_receipts/enviar', 'Owner_receipts::enviar');
        $routes->get('owner_receipt_report', 'Owner_receipt_report::index');
        $routes->get('owner_receipt_report/recibo/(:num)', 'Owner_receipt_report::recibo/$1');
        $routes->post('owner_receipt_report/enviar/(:num)', 'Owner_receipt_report::enviar/$1');
        $routes->get('property_receipts', 'Property_receipts::index');
        $routes->get('property_receipts/exportar/(:alpha)', 'Property_receipts::exportar/$1');
        $routes->get('rent_movement', 'Rent_movement::index');
        $routes->get('rent_movement/exportar/(:alpha)', 'Rent_movement::exportar/$1');
        $routes->get('general_parameters', 'General_parameters::index');
        $routes->get('custom_transfers', 'Custom_transfers::index');
        $routes->get('custom_transfers/create', 'Custom_transfers::create');
        $routes->get('custom_transfers/edit/(:num)', 'Custom_transfers::edit/$1');
        $routes->get('custom_transfers/view/(:num)', 'Custom_transfers::view/$1');
        $routes->get('custom_transfers/exportar/(:alpha)', 'Custom_transfers::exportar/$1');
        $routes->get('custom_transfers/itens/(:num)/(:alpha)', 'Custom_transfers::itens/$1/$2');
        $routes->get('custom_transfers/relatorio/(:num)', 'Custom_transfers::relatorio/$1');
        $routes->get('income_tax_orders', 'Income_tax_orders::index');
        $routes->get('income_tax_orders/create', 'Income_tax_orders::create');
        $routes->get('income_tax_orders/edit/(:num)', 'Income_tax_orders::edit/$1');
        $routes->get('income_tax_orders/view/(:num)', 'Income_tax_orders::view/$1');
        $routes->get('income_tax_orders/exportar/(:alpha)', 'Income_tax_orders::exportar/$1');
        $routes->get('income_reports', 'Income_reports::index');
        $routes->get('income_reports/pdf', 'Income_reports::pdf');
        $routes->post('income_reports/agendar', 'Income_reports::agendar');
        $routes->post('income_reports/processar/(:num)', 'Income_reports::processar/$1');
        $routes->get('dimob', 'Dimob::index');
        $routes->get('dimob/view/(:num)', 'Dimob::view/$1');
        $routes->get('dimob/exportar/(:alpha)', 'Dimob::exportar/$1');
        $routes->get('dimob_file', 'Dimob_file::index');
        $routes->get('lease_extras/exportar/(:alpha)', 'Lease_extras::exportar/$1');
        $routes->get('expired_leases', 'Expired_leases::index');
        $routes->get('expired_leases/exportar/(:alpha)', 'Expired_leases::exportar/$1');
        $routes->get('rent_adjustments', 'Rent_adjustments::index');
        $routes->get('rent_adjustments/create', 'Rent_adjustments::create');
        $routes->get('rent_adjustments/edit/(:num)', 'Rent_adjustments::edit/$1');
        $routes->get('rent_adjustments/view/(:num)', 'Rent_adjustments::view/$1');
        $routes->get('rent_adjustments/exportar/(:alpha)', 'Rent_adjustments::exportar/$1');
        $routes->get('rent_adjustments/relatorio/(:num)', 'Rent_adjustments::relatorio/$1');
        $routes->get('activity_branches', 'Activity_branches::index');
        $routes->get('activity_branches/create', 'Activity_branches::create');
        $routes->get('activity_branches/edit/(:num)', 'Activity_branches::edit/$1');
        $routes->get('activity_branches/view/(:num)', 'Activity_branches::view/$1');
        $routes->get('activity_branches/exportar/(:alpha)', 'Activity_branches::exportar/$1');
        $routes->get('income_tax_tables', 'Income_tax_tables::index');
        $routes->get('income_tax_tables/create', 'Income_tax_tables::create');
        $routes->get('income_tax_tables/edit/(:num)', 'Income_tax_tables::edit/$1');
        $routes->get('income_tax_tables/view/(:num)', 'Income_tax_tables::view/$1');
        $routes->get('income_tax_tables/exportar/(:alpha)', 'Income_tax_tables::exportar/$1');
        $routes->get('income_tax_reductions', 'Income_tax_reductions::index');
        $routes->get('income_tax_reductions/create', 'Income_tax_reductions::create');
        $routes->get('income_tax_reductions/edit/(:num)', 'Income_tax_reductions::edit/$1');
        $routes->get('income_tax_reductions/view/(:num)', 'Income_tax_reductions::view/$1');
        $routes->get('income_tax_reductions/exportar/(:alpha)', 'Income_tax_reductions::exportar/$1');
    });

    // Contábil e Escrita (módulo 4)
    $routes->group('accounting', ["namespace" => "App\Controllers\Accounting"], function($routes) {
        // Contábil e Escrita > Tela inicial (área do contador: situação do mês, prazos e atalhos)
        $routes->get('home', 'Home::index');
        // Contábil e Escrita > SPED e arquivos > Conferência do mês
        $routes->get('month_check', 'Month_check::index');
        // Contábil e Escrita > Cadastros > Plano contábil
        $routes->get('accounting_plan', 'Accounting_plan::index');
        $routes->get('accounting_plan/create', 'Accounting_plan::create');
        $routes->get('accounting_plan/edit/(:num)', 'Accounting_plan::edit/$1');
        $routes->get('accounting_plan/view/(:num)', 'Accounting_plan::view/$1');
        $routes->get('accounting_plan/exportar/(:alpha)', 'Accounting_plan::exportar/$1');
        // Contábil e Escrita > Cadastros > Plano contábil Receita Federal (só consulta)
        $routes->get('referential_plan', 'Referential_plan::index');
        $routes->get('referential_plan/exportar/(:alpha)', 'Referential_plan::exportar/$1');
        $routes->get('competences', 'Competences::index');
        $routes->get('competences/create', 'Competences::create');
        $routes->get('competences/edit/(:num)', 'Competences::edit/$1');
        $routes->get('competences/view/(:num)', 'Competences::view/$1');
        $routes->get('competences/exportar/(:alpha)', 'Competences::exportar/$1');
        // Contábil > Lote de lançamentos
        $routes->get('lots', 'Lots::index');
        $routes->get('lots/create', 'Lots::create');
        $routes->get('lots/edit/(:num)', 'Lots::edit/$1');
        $routes->get('lots/view/(:num)', 'Lots::view/$1');
        $routes->get('lots/exportar/(:alpha)', 'Lots::exportar/$1');
        $routes->get('lots/conferencia', 'Lots::conferencia');
        // Contábil > Lançamentos contábeis (consulta por lançamento; inclusão e exclusão pelo Lote de lançamentos)
        $routes->get('entries', 'Entries::index');
        $routes->get('entries/edit/(:num)', 'Entries::edit/$1');
        $routes->get('entries/view/(:num)', 'Entries::view/$1');
        $routes->get('entries/exportar/(:alpha)', 'Entries::exportar/$1');
        // Contábil e Escrita > Exportação > Cordilheira (lançamentos contábeis para o sistema do escritório de contabilidade)
        $routes->get('cordilheira', 'Cordilheira::index');
        $routes->get('cordilheira/view/(:num)', 'Cordilheira::view/$1');
        $routes->get('cordilheira/exportar/(:alpha)', 'Cordilheira::exportar/$1');
        // Contábil > Histórico contábil (textos padrão dos lançamentos; permissão 172.01 para tudo, como no desktop)
        $routes->get('histories', 'Histories::index');
        $routes->get('histories/create', 'Histories::create');
        $routes->get('histories/edit/(:num)', 'Histories::edit/$1');
        $routes->get('histories/view/(:num)', 'Histories::view/$1');
        $routes->get('histories/exportar/(:alpha)', 'Histories::exportar/$1');
        // Contábil > Relatório razão (resumo por conta e razão de cada conta; permissão 166.01; só leitura)
        $routes->get('ledger', 'Ledger::index');
        $routes->get('ledger/exportar/(:alpha)', 'Ledger::exportar/$1');
        // Contábil > Balancete (mensal e anual, com a árvore de contas; permissão 167.01; só leitura)
        $routes->get('trial_balance', 'Trial_balance::index');
        $routes->get('trial_balance/exportar/(:alpha)', 'Trial_balance::exportar/$1');
        // Contábil > Balanço patrimonial (posição no fim do mês e no fim do exercício anterior; permissão 167.04; só leitura)
        $routes->get('balance_sheet', 'Balance_sheet::index');
        $routes->get('balance_sheet/exportar/(:alpha)', 'Balance_sheet::exportar/$1');
        // Contábil > DRE contábil (pelos lançamentos; 167.05, só leitura) e as linhas dele (167.06)
        $routes->get('income_statement', 'Income_statement::index');
        $routes->get('income_statement/exportar/(:alpha)', 'Income_statement::exportar/$1');
        $routes->get('income_statement_lines', 'Income_statement_lines::index');
        $routes->get('income_statement_lines/(:num)', 'Income_statement_lines::index/$1');
        // Contábil > Resumo do balancete (blocos com o saldo de cada empresa ou mês; 167.02) e os blocos (167.03)
        $routes->get('trial_balance_summary', 'Trial_balance_summary::index');
        $routes->get('trial_balance_summary/exportar/(:alpha)', 'Trial_balance_summary::exportar/$1');
        $routes->get('trial_balance_blocks', 'Trial_balance_blocks::index');
        $routes->get('trial_balance_blocks/(:num)', 'Trial_balance_blocks::index/$1');
        $routes->get('annual_statement', 'Annual_statement::index');
        $routes->get('annual_statement/exportar/(:alpha)', 'Annual_statement::exportar/$1');
        $routes->get('annual_statement_lines', 'Annual_statement_lines::index');
        $routes->get('annual_statement_lines/(:num)', 'Annual_statement_lines::index/$1');
        $routes->get('delinquency_rate', 'Delinquency_rate::index');
        $routes->get('delinquency_rate/exportar/(:alpha)', 'Delinquency_rate::exportar/$1');
        $routes->get('condominium_receivable', 'Condominium_receivable::index');
        $routes->get('condominium_receivable/exportar/(:alpha)', 'Condominium_receivable::exportar/$1');
        // Contábil > Previsão e realização (previsto no cenário × realizado na competência; permissão 169.02; só leitura)
        $routes->get('forecast_actual', 'Forecast_actual::index');
        $routes->get('forecast_actual/exportar/(:alpha)', 'Forecast_actual::exportar/$1');
        $routes->get('forecast_actual_quarterly', 'Forecast_actual_quarterly::index');
        $routes->get('forecast_actual_quarterly/exportar/(:alpha)', 'Forecast_actual_quarterly::exportar/$1');
        $routes->get('advertising_fund', 'Advertising_fund::index');
        $routes->get('advertising_fund/exportar/(:alpha)', 'Advertising_fund::exportar/$1');
        // Contábil > Relatório diário (livro diário com o transporte de folha no PDF; permissão 165.01; só leitura)
        $routes->get('journal', 'Journal::index');
        $routes->get('journal/exportar/(:alpha)', 'Journal::exportar/$1');
        // Contábil e Escrita > Inventário > Inventários (edit = digitação dos itens; view = consulta dos itens)
        $routes->get('inventories', 'Inventories::index');
        $routes->get('inventories/create', 'Inventories::create');
        $routes->get('inventories/edit/(:num)', 'Inventories::edit/$1');
        $routes->get('inventories/view/(:num)', 'Inventories::view/$1');
        $routes->get('inventories/exportar/(:alpha)', 'Inventories::exportar/$1');
        $routes->get('inventories/itens/exportar/(:alpha)', 'Inventories::itensExportar/$1');
        // Link da notificação da exportação dos itens em segundo plano (a rota sem "/exportar/...") volta à listagem
        $routes->get('inventories/itens', 'Inventories::index');
        $routes->get('inventories/livro/(:num)', 'Inventories::livro/$1');
        // Contábil e Escrita > Inventário > Correção inventário SPED (lançamentos do bloco K280 feitos à mão)
        $routes->get('inventory_corrections', 'Inventory_corrections::index');
        $routes->get('inventory_corrections/create', 'Inventory_corrections::create');
        $routes->get('inventory_corrections/edit/(:num)', 'Inventory_corrections::edit/$1');
        $routes->get('inventory_corrections/view/(:num)', 'Inventory_corrections::view/$1');
        $routes->get('inventory_corrections/exportar/(:alpha)', 'Inventory_corrections::exportar/$1');
        $routes->get('tax_mirror', 'Tax_mirror::index');
        $routes->get('tax_mirror/exportar/(:alpha)', 'Tax_mirror::exportar/$1');
        // Contábil e Escrita > SPED > Gerar SPED Fiscal (histórico das gerações) e os cadastros que o arquivo usa
        $routes->get('sped_fiscal', 'Sped_fiscal::index');
        $routes->get('sped_fiscal/exportar/(:alpha)', 'Sped_fiscal::exportar/$1');
        // Contábil e Escrita > SPED e arquivos > Contador > Pendências (pedidos entre a empresa e o contador)
        $routes->get('office_panel', 'Office_panel::index');
        $routes->get('office_panel/dados', 'Office_panel::dados');
        $routes->get('office_panel/exportar/(:alpha)', 'Office_panel::exportar/$1');
        $routes->get('accountant_requests', 'Accountant_requests::index');
        $routes->get('accountant_requests/create', 'Accountant_requests::create');
        $routes->get('accountant_requests/view/(:num)', 'Accountant_requests::view/$1');
        $routes->get('accountant_requests/exportar/(:alpha)', 'Accountant_requests::exportar/$1');
        $routes->get('accountant_documents', 'Accountant_documents::index');
        $routes->get('accountant_documents/create', 'Accountant_documents::create');
        $routes->get('accountant_documents/edit/(:num)', 'Accountant_documents::edit/$1');
        $routes->get('accountant_documents/view/(:num)', 'Accountant_documents::view/$1');
        $routes->get('accountant_documents/exportar/(:alpha)', 'Accountant_documents::exportar/$1');
        // Contábil e Escrita > SPED > Gerar SPED PIS/COFINS: gerações, contas/naturezas/saldo e os lançamentos digitados
        // Contábil e Escrita > Escrita fiscal > Guias e impostos (guias do contador, até a conta a pagar)
        $routes->get('tax_guides', 'Tax_guides::index');
        $routes->get('tax_guides/create', 'Tax_guides::create');
        $routes->get('tax_guides/view/(:num)', 'Tax_guides::view/$1');
        $routes->get('tax_guides/exportar/(:alpha)', 'Tax_guides::exportar/$1');
        $routes->get('sped_contributions', 'Sped_contributions::index');
        $routes->get('sped_contributions/settings', 'Sped_contributions::settings');
        $routes->get('sped_contributions/exportar/(:alpha)', 'Sped_contributions::exportar/$1');
        $routes->get('sped_contributions_entries', 'Sped_contributions_entries::index');
        $routes->get('sped_contributions_entries/create', 'Sped_contributions_entries::create');
        $routes->get('sped_contributions_entries/edit/(:num)', 'Sped_contributions_entries::edit/$1');
        $routes->get('sped_contributions_entries/view/(:num)', 'Sped_contributions_entries::view/$1');
        $routes->get('sped_contributions_entries/exportar/(:alpha)', 'Sped_contributions_entries::exportar/$1');
        $routes->get('sped_opening_stock', 'Sped_opening_stock::index');
        $routes->get('sped_opening_stock/exportar/(:alpha)', 'Sped_opening_stock::exportar/$1');
        // Contábil e Escrita > SPED > CIAP (crédito do ICMS do ativo imobilizado)
        $routes->get('ciap', 'Ciap::index');
        $routes->get('ciap/create', 'Ciap::create');
        $routes->get('ciap/edit/(:num)', 'Ciap::edit/$1');
        $routes->get('ciap/view/(:num)', 'Ciap::view/$1');
        $routes->get('ciap/exportar/(:alpha)', 'Ciap::exportar/$1');
        // Contábil e Escrita > SPED > Estoque do bloco K (saldo dos produtos no fim do mês, por empresa)
        $routes->get('estoque_sped', 'Estoque_sped::index');
        $routes->get('estoque_sped/view/(:num)', 'Estoque_sped::view/$1');
        $routes->get('estoque_sped/exportar/(:alpha)', 'Estoque_sped::exportar/$1');
        // Contábil e Escrita > SPED > Ressarcimento de ST (ICMS ST recuperado nas vendas, por empresa e mês)
        $routes->get('ressarcimento_st', 'Ressarcimento_st::index');
        $routes->get('ressarcimento_st/view/(:num)', 'Ressarcimento_st::view/$1');
        $routes->get('ressarcimento_st/exportar/(:alpha)', 'Ressarcimento_st::exportar/$1');
        // Contábil e Escrita > SPED > Importação e antecipação (RS) (ajustes da apuração do ICMS, um lançamento por nota)
        $routes->get('icms_rs', 'Icms_rs::index');
        $routes->get('icms_rs/view/(:num)', 'Icms_rs::view/$1');
        $routes->get('icms_rs/edit/(:num)', 'Icms_rs::edit/$1');
        $routes->get('icms_rs/exportar/(:alpha)', 'Icms_rs::exportar/$1');
        $routes->get('sped_credits', 'Sped_credits::index');
        $routes->get('sped_credits/create', 'Sped_credits::create');
        $routes->get('sped_credits/edit/(:num)', 'Sped_credits::edit/$1');
        $routes->get('sped_credits/view/(:num)', 'Sped_credits::view/$1');
        $routes->get('sped_credits/exportar/(:alpha)', 'Sped_credits::exportar/$1');
        $routes->get('sped_benefits', 'Sped_benefits::index');
        $routes->get('sped_benefits/create', 'Sped_benefits::create');
        $routes->get('sped_benefits/edit/(:alphanum)', 'Sped_benefits::edit/$1');
        $routes->get('sped_benefits/view/(:alphanum)', 'Sped_benefits::view/$1');
        $routes->get('sped_benefits/exportar/(:alpha)', 'Sped_benefits::exportar/$1');
        // Contábil e Escrita > Relatórios gerenciais > Posição do estoque inventariado
        $routes->get('inventory_position', 'Inventory_position::index');
        $routes->get('inventory_position/exportar/(:alpha)', 'Inventory_position::exportar/$1');
        // Contábil e Escrita > Relatórios gerenciais > Apuração do ICMS (313.01) e Apuração do NCM (1050.01)
        $routes->get('icms_assessment', 'Icms_assessment::index');
        $routes->get('icms_assessment/exportar/(:alpha)', 'Icms_assessment::exportar/$1');
        $routes->get('ncm_assessment', 'Ncm_assessment::index');
        $routes->get('ncm_assessment/exportar/(:alpha)', 'Ncm_assessment::exportar/$1');
        $routes->get('pis_cofins_assessment', 'Pis_cofins_assessment::index');
        $routes->get('pis_cofins_assessment/exportar/(:alpha)', 'Pis_cofins_assessment::exportar/$1');
        // Contábil e Escrita > Escrita fiscal > Apurações > Faturamento detalhado (021; desktop CONTABIL/RelFaturDetalhados.pas)
        $routes->get('detailed_billing', 'Detailed_billing::index');
        $routes->get('detailed_billing/exportar/(:alpha)', 'Detailed_billing::exportar/$1');
        // Créditos de CBS/IBS (1052)
        $routes->get('ibs_cbs_credits', 'Ibs_cbs_credits::index');
        $routes->get('ibs_cbs_credits/configuracao', 'Ibs_cbs_credits::configuracao');
        $routes->get('ibs_cbs_credits/exportar/(:alpha)', 'Ibs_cbs_credits::exportar/$1');
        $routes->get('cbs_debits', 'Cbs_debits::index');
        $routes->get('cbs_debits/exportar/(:alpha)', 'Cbs_debits::exportar/$1');
        $routes->get('cbs_darf/exportar/(:alpha)', 'Cbs_darf::exportar/$1');
        $routes->get('cbs_payments', 'Cbs_payments::index');
        $routes->get('cbs_payments/exportar/(:alpha)', 'Cbs_payments::exportar/$1');
        // Painel da CBS (1064): semáforo por empresa com os motivos e os atalhos para as telas da CBS
        $routes->get('cbs_panel', 'Cbs_panel::index');
        // Livro fiscal: registros de entrada (069) e de saída (097) e o termo de abertura/encerramento (067)
        $routes->get('fiscal_book/entradas', 'Fiscal_book::entradas');
        $routes->get('fiscal_book/saidas', 'Fiscal_book::saidas');
        $routes->get('fiscal_book/exportar/(:alpha)/(:alpha)', 'Fiscal_book::exportar/$1/$2');
        $routes->get('fiscal_book_term', 'Fiscal_book_term::index');
        $routes->get('fiscal_book_term/pdf', 'Fiscal_book_term::pdf');
        // Contábil e Escrita > Relatórios gerenciais > Movimentação de produtos do inventário
        $routes->get('inventory_movement', 'Inventory_movement::index');
        $routes->get('inventory_movement/exportar/(:alpha)', 'Inventory_movement::exportar/$1');
    });

    $routes->group('api', function($routes) {
        $routes->get('measurement_unit', 'API::measurement_unit');
        $routes->post('request', 'API::request');
    });
});

// Sessão encerrada por inatividade (Helpers/Inatividade_helper.php): com ou sem login, nas exceções de app/Config/Filters.php
$routes->get('auth/retomada', 'Auth::retomada');
$routes->post('auth/atividade', 'Auth::atividade');
$routes->post('auth/inatividade', 'Auth::inatividade');

// Troca de empresa pelo cabeçalho, com login (Helpers/Empresa_troca_helper.php)
$routes->get('auth/empresas', 'Auth::empresas');
$routes->post('auth/mudar_empresa', 'Auth::mudarEmpresa');

$routes->group('', ['filter'=>'logged'], function($routes) {
    $routes->get('auth', 'Auth::index');
    // Login com várias empresas: CNPJ primeiro, guardado no navegador (Empresa_helper.php)
    $routes->post('auth/empresa', 'Auth::empresa');
    $routes->get('auth/trocar_empresa', 'Auth::trocarEmpresa');
    // Login pela conta MaestriaTech (primeiro passo): e-mail e senha da MaestriaTech, colaborador vinculado (cad_vend.XKEY_USUARIO_ID)
    $routes->post('auth/xkey', 'Auth::xkeyEntrar');
    $routes->post('auth/xkey/empresa', 'Auth::xkeyEmpresa');
    // Jeito de entrar guardado no navegador: CNPJ, usuário e senha ou a conta MaestriaTech
    $routes->get('auth/usuario_senha', 'Auth::usuarioSenha');
    $routes->get('auth/conta_xkey', 'Auth::contaXkey');
    // Acesso restrito sem CNPJ: login da MaestriaTech (e-mail e senha) e depois a escolha da empresa
    $routes->get('auth/restrito', 'Auth::restrito');
    $routes->get('auth/restrito/sair', 'Auth::restritoSair');
    $routes->post('auth/restrito', 'Auth::restritoEntrar');
    $routes->post('auth/restrito/empresa', 'Auth::restritoEmpresa');
    // Atualizar banco de dados de todas as empresas (botão na escolha da empresa do Acesso restrito)
    $routes->post('auth/restrito/atualizar_banco/iniciar', 'Auth::atualizarBancoIniciar');
    $routes->get('auth/restrito/atualizar_banco/situacao', 'Auth::atualizarBancoSituacao');
    $routes->post('auth/restrito/atualizar_banco/verificar', 'Auth::atualizarBancoVerificar');
    $routes->post('auth/restrito/atualizar_banco/parar', 'Auth::atualizarBancoParar');
    // Backup de banco de dados de uma empresa (botão abaixo do Atualizar banco de dados)
    $routes->post('auth/restrito/backup_banco/iniciar', 'Auth::backupBancoIniciar');
    $routes->get('auth/restrito/backup_banco/situacao', 'Auth::backupBancoSituacao');
    $routes->post('auth/restrito/backup_banco/cancelar', 'Auth::backupBancoCancelar');
    // Monitor interno da CBS: saúde da integração com a Receita em todas as empresas (botão abaixo do Backup)
    $routes->get('auth/restrito/monitor_cbs', 'Auth::monitorCbs');
    $routes->post('auth/restrito/monitor_cbs/entrar', 'Auth::monitorCbsEntrar');
    $routes->get('auth/restrito/monitor_cbs/carregar', 'Auth::monitorCbsCarregar');
    $routes->get('auth/restrito/monitor_cbs/exportar/(:segment)', 'Auth::monitorCbsExportar/$1');
    // Troca obrigatória da senha vencida ou em branco (primeiro acesso), antes de entrar
    $routes->post('auth/trocar_senha', 'Auth::trocarSenha');
});

// Página do fornecedor na cotação de compra, SEM login (código opaco do link; ver App\Controllers\CotacaoFornecedor).
// Fora dos grupos auth/modulo e nas exceções deles em app/Config/Filters.php. Gravações só por POST com JSON.
$routes->post('cotacao/dados', 'CotacaoFornecedor::dados');
$routes->post('cotacao/rascunho', 'CotacaoFornecedor::rascunho');
$routes->post('cotacao/enviar', 'CotacaoFornecedor::enviar');
$routes->post('cotacao/recusar', 'CotacaoFornecedor::recusar');
$routes->post('cotacao/anexo', 'CotacaoFornecedor::anexo');
$routes->post('cotacao/anexo_enviar', 'CotacaoFornecedor::anexoEnviar');
$routes->post('cotacao/anexo_excluir', 'CotacaoFornecedor::anexoExcluir');
$routes->get('cotacao/(:segment)', 'CotacaoFornecedor::index/$1');

// Orçamento online do cliente, sem login (App\Controllers\OrcamentoCliente): link gerado em Vendas > Mais ações
$routes->post('orcamento/dados', 'OrcamentoCliente::dados');
$routes->post('orcamento/pdf', 'OrcamentoCliente::pdf');
$routes->get('orcamento/(:segment)', 'OrcamentoCliente::index/$1');

// Portal do cliente do projeto, SEM login (código opaco do link; ver App\Controllers\PortalCliente). Fora dos grupos
// auth/modulo e nas exceções deles em app/Config/Filters.php. Gravações só por POST com JSON.
$routes->post('portal/dados', 'PortalCliente::dados');
$routes->post('portal/arquivo', 'PortalCliente::arquivo');
$routes->post('portal/arquivo_parte', 'PortalCliente::arquivoParte');
$routes->post('portal/comentar', 'PortalCliente::comentar');
$routes->post('portal/aprovar', 'PortalCliente::aprovar');
$routes->post('portal/ajuste', 'PortalCliente::ajuste');
$routes->get('portal/(:segment)', 'PortalCliente::index/$1');

// Link de agendamento do colaborador, SEM login (código opaco do link; ver App\Controllers\AgendaPublica). Fora dos grupos
// auth/modulo e nas exceções deles em app/Config/Filters.php. Consultas e gravações só por POST com JSON.
$routes->post('agendar/dados', 'AgendaPublica::dados');
$routes->post('agendar/horarios', 'AgendaPublica::horarios');
$routes->post('agendar/solicitar', 'AgendaPublica::solicitar');
$routes->post('agendar/cancelamento', 'AgendaPublica::consultarCancelamento');
$routes->post('agendar/cancelar', 'AgendaPublica::cancelar');
$routes->get('agendar/(:segment)/cancelar/(:segment)', 'AgendaPublica::cancelamento/$1/$2');
$routes->get('agendar/(:segment)', 'AgendaPublica::index/$1');

// Módulos contratados à parte instalados ao lado do front (App\Libraries\ModulosInstalados): os arquivos estáticos de cada
// um (JS e CSS da pasta web/public, com login e licença) e as rotas que cada módulo registra, com os filtros auth e modulo.
// Sem módulos instalados, nada é registrado aqui.
$routes->group('', ['filter' => 'auth'], function ($routes) {
    $routes->get('modulos/arquivo/(:segment)/(:any)', 'ModulosArquivo::index/$1/$2');
});
$routes->group('', ['filter' => ['auth', 'modulo']], function ($routes) {
    foreach (\App\Libraries\ModulosInstalados::lista() as $modulo) {
        if (isset($modulo['rotas']) && is_callable($modulo['rotas'])) {
            ($modulo['rotas'])($routes);
        }
    }
});
