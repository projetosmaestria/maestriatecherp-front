<!-- Busca de menu -->
<div class="menu-busca" role="search">
	<div class="menu-busca-campo">
		<i class="fas fa-search"></i>
		<input type="text" id="menu_busca" class="form-control form-control-sm" placeholder="Buscar no menu..." autocomplete="off" aria-label="Buscar no menu">
		<button type="button" class="menu-busca-limpar" title="Limpar busca" aria-label="Limpar busca" hidden><i class="fas fa-times"></i></button>
	</div>
	<p class="menu-busca-vazio" hidden>Nenhum menu encontrado.</p>
</div>

<!-- Sidebar Menu -->
<nav class="mt-2">
	<ul class="nav nav-pills nav-sidebar flex-column nav-child-indent" data-widget="treeview" role="menu" data-accordion="<?= session()->get('modulo') == 1 ? 'true' : 'false' ?>">
		<!-- Módulo principal -->
		<li class="nav-item <?= ($controller == "\App\Controllers\Modulos") ? 'menu-open' : '' ?>">
			<a href="<?= base_url('modulos') ?>" class="nav-link <?= ($controller == "\App\Controllers\Modulos") ? 'active' : '' ?>">
				<i class="nav-icon fa fa-th"></i>
				<p>Todos os módulos</p>
			</a>
		</li>

		<?php if (session()->get('modulo') == 1): // VENDA
		?>
			<!-- Tela Inicial (sem "menu-open": ele atrapalharia fechar o grupo anterior ao abrir outro) -->
			<?php $tela_inicial = in_array($controller, ["\App\Controllers\Sales\Dashboard", "\App\Controllers\Sales\Home"], true); ?>
			<li class="nav-item">
				<a href="<?= base_url('sales/home') ?>" class="nav-link <?= $tela_inicial ? 'active' : '' ?>">
					<i class="nav-icon fas fa-home"></i>
					<p>Tela Inicial</p>
				</a>
			</li>

			<?php
			// Menu de Vendas: seção => grupos [título, ícone, telas]. O grupo da tela aberta abre sozinho.
			// Tela: [título, ícone, rota, permissão, controller, método, integração]
			//  - permissão: com "|" basta uma delas (o aviso mostra a primeira); vazia = só o login
			//  - método: "x" só no método x, "!x" em todos menos o x, "?a=b" pelo parâmetro da URL, "url" pelo começo da rota
			//  - integração: a tela só aparece com ela ativa em alguma empresa liberada ao usuário (Integracoes::ativaNoMenu)
			// Tela nova: no grupo do assunto (até umas 12 por grupo), nunca solta no primeiro nível.
			$menu_vendas = [
				'Vender e entregar' => [
					['Vendas', 'fa-shopping-cart', [
						['Orçamentos', 'fa-file-invoice-dollar', 'general/quotes', '017.03', 'General\Quotes'],
						['Pedidos', 'fa-shopping-cart', 'general/sales', '019.03|019.04', 'General\Sales'],
						['Contratos', 'fa-file-contract', 'general/sales_contracts', '017.01|019.01', 'General\Sales_contracts'],
						['Ordens de serviço', 'fa-clipboard-list', 'general/work_orders', '017.04', 'General\Work_orders'],
						['Controle de pedidos', 'fa-shopping-basket', 'general/order_control', '019.03|019.04', 'General\Order_control'],
						['Agenda', 'fa-calendar-alt', 'general/agenda', '578.01', 'General\Agenda'],
						['Acerto de venda ambulante', 'fa-shuttle-van', 'general/street_sale_settlements', '', 'General\Street_sale_settlements'],
						['Controle de sucata', 'fa-recycle', 'general/scrap_control', '718.01', 'General\Scrap_control'],
						['Impressão de pedidos em lote', 'fa-print', 'general/order_batch_print', '017.09|019.08', 'General\Order_batch_print'],
					]],
					['Separação e entrega', 'fa-dolly', [
						['Formar lote de pedidos', 'fa-layer-group', 'general/order_lots', '331.01', 'General\Order_lots'],
						['Separações pendentes', 'fa-boxes', 'general/pending_separation', '', 'General\Pending_separation'],
						['Separação de faturamento', 'fa-dolly', 'general/billing_separation', '370.01', 'General\Billing_separation'],
						['Pesagem (balança)', 'fa-weight', 'general/weighing', '203.01', 'General\Weighing'],
						['Mapa de carga', 'fa-truck-loading', 'general/load_maps', '356.01', 'General\Load_maps'],
						['Expedição', 'fa-truck', 'general/expeditions', '356.01', 'General\Expeditions'],
						['Minhas entregas', 'fa-shipping-fast', 'general/expedition', '', 'General\Expedition'],
						['Ocorrências de entrega', 'fa-route', 'sales/delivery_occurrences', '486.02|486.01', 'Sales\Delivery_occurrences'],
					]],
					['Faturamento', 'fa-file-invoice-dollar', [
						['Ordem de faturamento', 'fa-file-invoice-dollar', 'general/billing_orders', '330.01', 'General\Billing_orders'],
						['Faturamentos', 'fa-receipt', 'financial/billings', '033.01', 'Financial\Billings', '!type_note'],
						['Nova nota', 'fa-file-invoice', 'financial/billings/type_note', '', 'Financial\Billings', 'type_note'],
						['CT-e', 'fa-shipping-fast', 'general/cte_consultation', '033.01', 'General\Cte_consultation'],
						['MDF-e', 'fa-truck-moving', 'sales/mdfe', '033.01', 'Sales\Mdfe'],
						['Documentos recebidos', 'fa-inbox', 'sales/received_documents', '1043.01|033.20|485.01', 'Sales\Received_documents'],
						['Notas de débito de antecipações', 'fa-file-invoice-dollar', 'sales/nota_debito_antecipacao', '1053.01', 'Sales\Nota_debito_antecipacao'],
						['Guia ICMS-ST', 'fa-file-invoice-dollar', 'general/icms_st_guide', '', 'General\Icms_st_guide'],
						['Impressão de notas em lote', 'fa-file-invoice', 'general/billing_batch_print', '073.01', 'General\Billing_batch_print'],
						['Exportação de XML e PDF em lote', 'fa-file-archive', 'general/batch_export', '368.01', 'General\Batch_export'],
					]],
				],
				'Acompanhar' => [
					['Metas e comissões', 'fa-bullseye', [
						['Dashboard de vendedores', 'fa-users', 'sales/dashboard_sellers', '721.01', 'Sales\Dashboard_sellers'],
						['Dashboard de metas', 'fa-chart-line', 'general/sales_goals/dashboard', '393.06', 'General\Sales_goals', 'dashboard'],
						['Metas de vendas', 'fa-bullseye', 'general/sales_goals', '393.01', 'General\Sales_goals', '!dashboard'],
						['Ranqueamento de vendas', 'fa-trophy', 'general/sales_ranking', '394.01', 'General\Sales_ranking', '!tempo_real'],
						['Ranqueamento em tempo real', 'fa-tv', 'general/sales_ranking/tempo_real', '394.01', 'General\Sales_ranking', 'tempo_real'],
						['Gerenciador de comissões', 'fa-hand-holding-usd', 'sales/commissions', '072.01', 'Sales\Commissions'],
						['Gerador de comissões', 'fa-calculator', 'sales/commission_generator', '344.01', 'Sales\Commission_generator'],
						['Regras de comissão', 'fa-percent', 'general/commission_rules', '360.01', 'General\Commission_rules'],
						['Conta corrente do vendedor', 'fa-wallet', 'general/seller_current_account', '464.01', 'General\Seller_current_account'],
					]],
					['Gestão de Vendas', 'fa-chart-line', [
						['Dashboard', 'fa-tachometer-alt', 'general/sales_management/dashboard', '483.01', 'General\Sales_management', 'dashboard'],
						['Catálogos', 'fa-book-open', 'general/sales_management/catalogos', '479.01', 'General\Sales_management', 'catalogos'],
						['Lotes de catálogos', 'fa-boxes', 'general/sales_management/lotes', '480.01', 'General\Sales_management', 'lotes'],
						['Frotas', 'fa-truck', 'general/sales_management/frotas', '481.01', 'General\Sales_management', 'frotas'],
						['Enviar e-mail personalizado', 'fa-paper-plane', 'general/sales_management/email', '477.03', 'General\Sales_management', 'email'],
						['Relatório de contatos efetuados', 'fa-headset', 'general/sales_management/contatos_efetuados', '482.05', 'General\Sales_management', 'contatos_efetuados'],
						['Configuração de e-mail', 'fa-envelope-open-text', 'general/sales_management/modelos', '484.01', 'General\Sales_management', 'modelos'],
						['Parâmetros', 'fa-sliders-h', 'general/sales_management/parametros', '709.01', 'General\Sales_management', 'parametros'],
					]],
					['Relatórios gerenciais', 'fa-chart-bar', [
						['Relatório de CT-e', 'fa-file-invoice', 'general/cte_report', '', 'General\Cte_report'],
						['Movimentação de saldo/R.M.A.', 'fa-exchange-alt', 'purchase/mpt_adjustments?relatorio=1', '325.01', 'Purchase\Mpt_adjustments', '?relatorio=1'],
						['Gerenciador de faturamento', 'fa-file-invoice-dollar', 'general/billing_report', '033.05', 'General\Billing_report'],
						['Relatórios MDF-e', 'fa-truck-loading', 'general/mdfe_report', '033.01', 'General\Mdfe_report'],
						['Ocorrências da separação', 'fa-barcode', 'sales/separation_occurrences', '1017.01', 'Sales\Separation_occurrences'],
						['Pedidos por produto', 'fa-boxes', 'sales/orders_by_product', '026.01', 'Sales\Orders_by_product'],
						['Produtos locados', 'fa-people-carry', 'sales/rented_products', '1042.01', 'Sales\Rented_products'],
						['Produtos pendentes', 'fa-hourglass-half', 'sales/pending_products', '025.01', 'Sales\Pending_products'],
						['Produtos sem movimentação', 'fa-archive', 'sales/products_without_movement', '1044.01', 'Sales\Products_without_movement'],
						['Resumo de faturamentos', 'fa-file-invoice-dollar', 'sales/billing_summary', '342.01', 'Sales\Billing_summary'],
						['Vendas, custos e lucros', 'fa-balance-scale', 'sales/sales_cost_profit', '321.01|337.01', 'Sales\Sales_cost_profit'],
						['Comissões', 'fa-percentage', 'sales/commission_report', '365.01', 'Sales\Commission_report'],
					]],
				],
				'Cadastros' => [
					['Clientes', 'fa-address-book', [
						['Clientes', 'fa-user-plus', 'general/clients', '001.01', 'General\Clients'],
						['Redes e grupos', 'fa-network-wired', 'general/group_mesh', '351.01', 'General\Group_mesh'],
						['Regiões', 'fa-globe-americas', 'general/regions', '347.01', 'General\Regions'],
						['Sub-regiões', 'fa-map-marker-alt', 'general/subregions', '348.01', 'General\Subregions'],
						['Localidades', 'fa-map-marker-alt', 'general/localities', '369.01', 'General\Localities'],
						['Atividades e profissões', 'fa-briefcase', 'general/activities', '005.01', 'General\Activities'],
						['Aniversariantes', 'fa-birthday-cake', 'general/birthdays', '070.01', 'General\Birthdays'],
						['Alterações dinâmicas', 'fa-users-cog', 'general/clients_bulk', '1012.01', 'General\Clients_bulk'],
					]],
					['Produtos', 'fa-cubes', [
						['Produtos', 'fa-box', 'general/products', '009.01', 'General\Products'],
						['Produtos padronizados', 'fa-cubes', 'general/standard_kits', '015.01', 'General\Standard_kits'],
						['Grades', 'fa-boxes', 'general/grades', '300.01', 'General\Grades'],
						['Características de grade', 'fa-swatchbook', 'general/grade_characteristics', '057.01', 'General\Grade_characteristics'],
						['Modelos de produto', 'fa-shapes', 'general/product_models', '009.01', 'General\Product_models'],
						['Etiquetas do produto', 'fa-tags', 'general/product_labels', '009.01', 'General\Product_labels'],
						['Alteração dinâmica de produtos', 'fa-layer-group', 'general/products_bulk', '363.01', 'General\Products_bulk'],
					]],
					['Classificação de produtos', 'fa-sitemap', [
						[nome_tela_marcas(), 'far fa-copyright', 'general/brands', '010.01', 'General\Brands'],
						['Grupos', 'fa-object-group', 'general/groups', '011.01', 'General\Groups'],
						['Subgrupos', 'fa-object-ungroup', 'general/subgroups', '012.01', 'General\Subgroups'],
						['Categorias', 'fa-tags', 'general/categories', '1002.01', 'General\Categories'],
						['Classificação de produtos', 'fa-sitemap', 'general/product_classifications', '009.41', 'General\Product_classifications'],
						['Características', 'fa-ruler-combined', 'general/characteristics', '079.01', 'General\Characteristics'],
						['Unidades de medida', 'fa-ruler-combined', 'general/unit_measurement', '1003.01', 'General\Unit_measurement'],
						['Ambientes', 'fa-couch', 'general/environments', '1015.01', 'General\Environments'],
						['Garantias', 'fa-shield-alt', 'general/warranties', '1016.01', 'General\Warranties'],
					]],
					['Serviços', 'fa-tools', [
						['Serviços', 'fa-wrench', 'general/services', '013.01', 'General\Services'],
						['Serviços padronizados', 'fa-toolbox', 'general/service_kits', '015.01', 'General\Service_kits'],
						['Grupos de serviços', 'fa-layer-group', 'general/service_groups', '014.01', 'General\Service_groups'],
						['Tipos de serviços', 'fa-list-ol', 'general/service_types', '054.01', 'General\Service_types'],
						['Tipos de OS', 'fa-tools', 'general/os_types', '058.01', 'General\Os_types'],
						['Status da ordem de serviço', 'fa-project-diagram', 'general/os_status_flow', '488.01', 'General\Os_status_flow'],
					]],
					['Transporte e logística', 'fa-truck', [
						['Veículos', 'fa-car', 'general/vehicles', '006.01', 'General\Vehicles'],
						['Marcas de veículos', 'fa-car-alt', 'general/vehicles_brands', '007.01', 'General\Vehicles_brands'],
						['Modelos de veículos', 'fa-car-side', 'general/vehicles_models', '008.01', 'General\Vehicles_models'],
						['Tipos de veículo', 'fa-truck-moving', 'general/vehicle_types', '', 'General\Vehicle_types'],
						['Motoristas', 'fa-user-tie', 'general/drivers', '1000.01', 'General\Drivers'],
						['Seguradoras', 'fa-file-contract', 'general/insurers', '1018.01', 'General\Insurers'],
						['Centros de distribuição', 'fa-warehouse', 'general/distribution_centers', '1019.01', 'General\Distribution_centers'],
						['Caixas / carrinhos', 'fa-boxes', 'general/boxes', '1001.01', 'General\Boxes'],
						['Caixas padronizadas', 'fa-box', 'general/standard_boxes', '1036.01', 'General\Standard_boxes'],
					]],
					['Cadastros gerais', 'fa-book-open', [
						['Colaboradores', 'fa-user-tie', 'general/collaborators', '003.01', 'General\Collaborators'],
						['Fornecedores', 'fa-id-card-alt', 'general/providers', '002.01', 'General\Providers'],
						['Grupos de usuários', 'fa-user-friends', 'general/user_groups', '407.01', 'General\User_groups'],
						['Tipos de pedido', 'fa fa-clipboard', 'general/order_types', '432.01', 'General\Order_types'],
						['Status', 'fa-grip-horizontal', 'general/status', '1004.01', 'General\Status'],
						['Regras de desconto', 'fa-tags', 'general/discount_rules', '487.01', 'General\Discount_rules'],
						['Parâmetros de bloqueio de vendas', 'fa-user-lock', 'general/sale_block_parameters', '362.01', 'General\Sale_block_parameters'],
						['Exceções de bloqueio de vendas', 'fa-unlock-alt', 'general/sale_block_exceptions', '361.01', 'General\Sale_block_exceptions'],
						['Composição de outras despesas', 'fa-file-invoice-dollar', 'general/other_expenses', '353.01', 'General\Other_expenses'],
						['Dispositivos', 'fa-mobile-alt', 'general/devices', '', 'General\Devices'],
						['Modelos de dispositivos', 'fa-mobile', 'general/device_model', '', 'General\Device_model'],
					]],
				],
				'Fiscal e integrações' => [
					['Regras de tributação', 'fa-balance-scale', [
						['Transações', 'fa fa-exchange-alt', 'general/transactions', '035.01', 'General\Transactions'],
						['Séries', 'fa-list-ol', 'general/series', '037.01', 'General\Series'],
						['Regras de CFOP', 'fa-list-ol', 'general/cfop_rules', '036.01', 'General\Cfop_rules'],
						['Regras de ICMS', 'fa-file-invoice-dollar', 'general/icms_rules', '034.01', 'General\Icms_rules'],
						['Regras de IPI e II', 'fa-industry', 'general/ipi_rules', '357.01', 'General\Ipi_rules'],
						['Regras de Cofins, PIS/Pasep e CSLL', 'fa-percent', 'general/cofins_rules', '355.01', 'General\Cofins_rules'],
						['Regras de IBS e CBS', 'fa-balance-scale', 'general/ibs_cbs_rules', '716.01', 'General\Ibs_cbs_rules'],
						['Regras de FCP', 'fa-hand-holding-usd', 'general/fcp_rules', '391.01', 'General\Fcp_rules'],
						['Regras de ISS', 'fa-percent', 'general/iss_rules', '1020.01', 'General\Iss_rules'],
						['Regras de previdência', 'fa-landmark', 'general/social_security_rules', '378.01', 'General\Social_security_rules'],
						['Regras de ICMS do CT-e', 'fa-truck', 'general/cte_icms_rules', '712.01', 'General\Cte_icms_rules'],
						['Regras de PIS/COFINS do CT-e', 'fa-truck-loading', 'general/cte_pis_cofins_rules', '713.01', 'General\Cte_pis_cofins_rules'],
					]],
					['Tabelas fiscais e GNRe', 'fa-table', [
						['Classificações fiscais', 'fa-file-invoice-dollar', 'general/tax_class', '087.01', 'General\Tax_class'],
						['Tabela Camex', 'fa-globe-americas', 'general/camex', '473.01', 'General\Camex'],
						['Tabela CEST', 'fa-barcode', 'general/cest_table', '473.01', 'General\Cest_table'],
						['Tabela ANP', 'fa-gas-pump', 'general/anp_table', '472.01', 'General\Anp_table'],
						['Itens da lista de serviços', 'fa-list-alt', 'general/service_list_items', '380.01', 'General\Service_list_items'],
						['Itens da NBS', 'fa-sitemap', 'general/nbs_items', '380.01', 'General\Nbs_items'],
						['Receitas GNRe', 'fa-receipt', 'general/gnre_revenues', '699.01', 'General\Gnre_revenues'],
						['Produtos GNRe', 'fa-box', 'general/gnre_products', '700.01', 'General\Gnre_products'],
						['Detalhamentos GNRe', 'fa-file-invoice-dollar', 'general/gnre_details', '711.01', 'General\Gnre_details'],
						['Campos extras GNRe', 'fa-list-alt', 'general/gnre_extra_fields', '702.01', 'General\Gnre_extra_fields'],
						['Documentos GNRe', 'fa-file-invoice', 'general/gnre_documents', '701.01', 'General\Gnre_documents'],
					]],
					['Marketplace', 'fa-store', [
						['Canais de venda', 'fa-store', 'general/xkey_marketplace/canais', '489.01', 'General\Xkey_marketplace', 'url', 'plug4market'],
						['Categorias do marketplace', 'fa-sitemap', 'general/xkey_marketplace/categorias', '', 'General\Xkey_marketplace', 'url', 'plug4market'],
						['Subcategorias do marketplace', 'fa-stream', 'general/xkey_marketplace/subcategorias', '', 'General\Xkey_marketplace', 'url', 'plug4market'],
						['Gerenciador de comissões', 'fa-coins', 'general/marketplace_commissions', '696.01', 'General\Marketplace_commissions'],
						['Regras de comissão do marketplace', 'fa-hand-holding-usd', 'general/marketplace_commission_rules', '695.01', 'General\Marketplace_commission_rules'],
						['Tipos de lançamento de comissão', 'fa-percentage', 'general/marketplace_commission_types', '697.01', 'General\Marketplace_commission_types'],
					]],
					['Integrações', 'fa-plug', [
						['Notas Fiscais Qive', 'fa-cloud-download-alt', 'general/qive_invoices', '433.109', 'General\Qive_invoices', '', 'qive'],
						['Notas Fiscais de Serviço Qive', 'fa-file-invoice', 'general/qive_service_invoices', '433.116', 'General\Qive_service_invoices', '', 'qive'],
						['Conhecimentos de Transporte Qive', 'fa-truck-moving', 'general/qive_transport_documents', '433.115', 'General\Qive_transport_documents', '', 'qive'],
						['Correios: Pré-Lista de Postagem', 'fa-shipping-fast', 'general/mailing_prelist', '433.20', 'General\Mailing_prelist', '', 'correios'],
						['Mercos: Produtos', 'fa-boxes', 'general/mercos/produtos', '433.11', 'General\Mercos', 'produtos', 'mercos'],
						['Precode: Produtos', 'fa-boxes', 'general/precode/produtos', '433.01', 'General\Precode', 'produtos', 'precode'],
						['Precode: Exportar Produtos', 'fa-file-export', 'general/precode/exportar_produtos', '009.01', 'General\Precode', 'exportar_produtos', 'precode'],
						['Precode: Importar Produtos/Grades', 'fa-file-import', 'general/precode/importar', '009.02', 'General\Precode', 'importar', 'precode'],
						['Precode: Transportadoras', 'fa-shipping-fast', 'general/precode/transportadoras', '433.01', 'General\Precode', 'transportadoras', 'precode'],
						['Precode: Meios de Pagamento', 'fa-money-check-alt', 'general/precode/meios_pagamento', '433.01', 'General\Precode', 'meios_pagamento', 'precode'],
					]],
					['Utilitários', 'fa-wrench', [
						['Importação de produtos', 'fa-file-upload', 'general/product_import', '009.02', 'General\Product_import'],
						['Importação de planilha de serviços', 'fa-file-import', 'general/service_sheets', '019.04', 'General\Service_sheets'],
						['Otimizar orçamentos', 'fa-broom', 'general/sales_cleanup/quotes', '316.01', 'General\Sales_cleanup', 'quotes'],
						['Otimizar pedidos de venda', 'fa-broom', 'general/sales_cleanup/orders', '317.01', 'General\Sales_cleanup', 'orders'],
						['Otimizar faturamentos', 'fa-broom', 'general/sales_cleanup/invoices', '384.01', 'General\Sales_cleanup', 'invoices'],
					]],
				],
			];
			$metodo = $method ?? '';
			$tela_aberta = static function (array $item) use ($controller, $metodo): bool {
				$quando = $item[5] ?? '';
				if ($controller !== '\App\Controllers\\' . $item[4]) {
					return false;
				}
				if ($quando === '') {
					return true;
				}
				if ($quando === 'url') {
					return url_is($item[2] . '*');
				}
				if ($quando[0] === '?') {
					[$parametro, $valor] = explode('=', substr($quando, 1));
					return service('request')->getGet($parametro) === $valor;
				}
				return $quando[0] === '!' ? $metodo !== substr($quando, 1) : $metodo === $quando;
			};
			foreach ($menu_vendas as $secao => $grupos):
			?>
			<li class="nav-header menu-secao"><?= $secao ?></li>
			<?php
				foreach ($grupos as [$grupo, $icone_grupo, $itens]):
					$itens = array_filter($itens, static fn (array $item): bool => \App\Controllers\Param\Integracoes::ativaNoMenu($item[6] ?? ''));
					if (!$itens) {
						continue;
					}
					$menu_open = (bool) array_filter($itens, $tela_aberta);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas <?= $icone_grupo ?>"></i>
					<p>
						<?= $grupo ?>
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<?php foreach ($itens as $item):
						$permissoes = array_filter(explode('|', $item[3]));
					?>
						<li class="nav-item">
							<a <?= $permissoes ? \App\Controllers\Param\Integracoes::bloqueioAlguma($permissoes) : '' ?> href="<?= base_url($item[2]) ?>" class="nav-link <?= $tela_aberta($item) ? 'active' : '' ?>">
								<i class="<?= strpos($item[1], ' ') ? $item[1] : 'fas ' . $item[1] ?> nav-icon"></i>
								<p><?= $item[0] ?></p>
							</a>
						</li>
					<?php endforeach; ?>
				</ul>
			</li>
			<?php
				endforeach;
			endforeach;
			?>
		<?php elseif (session()->get('modulo') == 2): // COMPRA 
		?>

			<!-- Tela Inicial -->
			<li class="nav-item <?= in_array($controller, ["\App\Controllers\Purchase\Dashboard", "\App\Controllers\Purchase\Home"]) ? 'menu-open' : '' ?>">
				<a href="<?= base_url('purchase/home') ?>" class="nav-link <?= in_array($controller, ["\App\Controllers\Purchase\Dashboard", "\App\Controllers\Purchase\Home"]) ? 'active' : '' ?>">
					<i class="nav-icon fas fa-home"></i>
					<p>Tela Inicial</p>
				</a>
			</li>			

			<!-- Cadastros -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\General\Collaborators",
				"\App\Controllers\Purchase\Departaments",
				"\App\Controllers\Purchase\Sectors",
				"\App\Controllers\General\Activities",
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-book-open"></i>
					<p>
						Cadastros
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('003.01') ?> href="<?= base_url('general/collaborators') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Collaborators") ? 'active' : '' ?>">
							<i class="fas fa-user-tie nav-icon"></i>
							<p>Colaboradores</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('409.01') ?> href="<?= base_url('purchase/departaments') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Departaments") ? 'active' : '' ?>">
							<i class="fas fa-pallet nav-icon"></i>
							<p>Departamentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('050.01') ?> href="<?= base_url('purchase/sectors') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Sectors") ? 'active' : '' ?>">
							<i class="fas fa-warehouse nav-icon"></i>
							<p>Setores de Estoque</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('005.01') ?> href="<?= base_url('general/activities') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Activities") ? 'active' : '' ?>">
							<i class="fas fa-briefcase nav-icon"></i>
							<p>Atividades e profissões</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Fornecedores -->
			<?php $menu_open = in_array($controller, [
				"\App\Controllers\General\Providers",
				"\App\Controllers\Purchase\Supplier_rating",
				"\App\Controllers\Purchase\Supplier_occurrences",
				"\App\Controllers\Purchase\Supplier_rating_settings",
			]); ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-truck"></i>
					<p>
						Fornecedores
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('002.01') ?> href="<?= base_url('general/providers') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Providers") ? 'active' : '' ?>">
							<i class="fas fa-id-card-alt nav-icon"></i>
							<p>Fornecedores</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1029.01') ?> href="<?= base_url('purchase/supplier_rating') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Supplier_rating") ? 'active' : '' ?>">
							<i class="fas fa-medal nav-icon"></i>
							<p>Avaliação de fornecedores</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1030.01') ?> href="<?= base_url('purchase/supplier_occurrences') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Supplier_occurrences") ? 'active' : '' ?>">
							<i class="fas fa-exclamation-triangle nav-icon"></i>
							<p>Ocorrências de fornecedor</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1031.01') ?> href="<?= base_url('purchase/supplier_rating_settings') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Supplier_rating_settings") ? 'active' : '' ?>">
							<i class="fas fa-sliders-h nav-icon"></i>
							<p>Parametrização da avaliação</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Compras -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\Purchase\Quotations",
				"\App\Controllers\Purchase\Purchase_quotes",
				"\App\Controllers\Purchase\Purchase_orders",
				"\App\Controllers\Purchase\Purchase_requests",
				"\App\Controllers\Purchase\Conemb_import",
				"\App\Controllers\Purchase\Doccob_import",
				"\App\Controllers\Purchase\Notfis",
				"\App\Controllers\Purchase\Freight_crossing",
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-hand-holding-usd"></i>
					<p>
						Compras
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<?php // Ordem do desktop: Cotações, Orçamentos, Pedidos e Solicitações de compra (orçamentos e pedidos em telas separadas, 027 e 028) ?>
					<li class="nav-item">
						<a <?= bloqueio_permissao('029.01') ?> href="<?= base_url('purchase/quotations') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Quotations") ? 'active' : '' ?>">
							<i class="fas fa-balance-scale nav-icon"></i>
							<p>Cotações</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('027.01') ?> href="<?= base_url('purchase/purchase_quotes') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Purchase_quotes") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Orçamentos de compra</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('028.01') ?> href="<?= base_url('purchase/purchase_orders') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Purchase_orders") ? 'active' : '' ?>">
							<i class="fas fa-truck-loading nav-icon"></i>
							<p>Pedidos de compra</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('028.09') ?> href="<?= base_url('purchase/receiving_check') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Receiving_check") ? 'active' : '' ?>">
							<i class="fas fa-barcode nav-icon"></i>
							<p>Conferência do recebimento</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('343.01') ?> href="<?= base_url('purchase/purchase_requests') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Purchase_requests") ? 'active' : '' ?>">
							<i class="fas fa-clipboard-list nav-icon"></i>
							<p>Solicitações de compra</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('060.01') ?> href="<?= base_url('purchase/purchase_needs') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Purchase_needs") ? 'active' : '' ?>">
							<i class="fas fa-cart-arrow-down nav-icon"></i>
							<p>Necessidade de compra</p>
						</a>
					</li>
					<?php // No desktop: Compras > Compras > Necessidade de Compra para Produção (só com o módulo PPCP; a API confere) ?>
					<li class="nav-item">
						<a <?= bloqueio_permissao('060.01') ?> href="<?= base_url('purchase/production_purchase_needs') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Production_purchase_needs") ? 'active' : '' ?>">
							<i class="fas fa-industry nav-icon"></i>
							<p>Necessidade para produção</p>
						</a>
					</li>
					<?php // No desktop: Compras > Arquivos Transportadora > Importação do arquivo CONEMB (466) ?>
					<li class="nav-item">
						<a <?= bloqueio_permissao('466.01') ?> href="<?= base_url('purchase/conemb_import') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Conemb_import") ? 'active' : '' ?>">
							<i class="fas fa-file-import nav-icon"></i>
							<p>Importar arquivo CONEMB</p>
						</a>
					</li>
					<?php // No desktop: Compras > Arquivos Transportadora > Importação de Arquivo DOCCOB (491) ?>
					<li class="nav-item">
						<a <?= bloqueio_permissao('491.01') ?> href="<?= base_url('purchase/doccob_import') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Doccob_import") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice nav-icon"></i>
							<p>Importar arquivo DOCCOB</p>
						</a>
					</li>
					<?php // No desktop: Compras > Arquivos Transportadora > Arquivo NOTFIS (694) ?>
					<li class="nav-item">
						<a <?= bloqueio_permissao('694.01') ?> href="<?= base_url('purchase/notfis') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Notfis") ? 'active' : '' ?>">
							<i class="fas fa-file-export nav-icon"></i>
							<p>Gerar arquivo NOTFIS</p>
						</a>
					</li>
					<?php // No desktop: Compras > Arquivos Transportadora > Relatório Cruzamento de Frete (sem permissão lá; aqui 486.04, Relatórios do Arquivo OCORREN) ?>
					<li class="nav-item">
						<a <?= bloqueio_permissao('486.04') ?> href="<?= base_url('purchase/freight_crossing') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Freight_crossing") ? 'active' : '' ?>">
							<i class="fas fa-balance-scale-right nav-icon"></i>
							<p>Cruzamento de frete</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Estoque -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\Purchase\Stock_movement",
				"\App\Controllers\Purchase\Stock_sheet",
				"\App\Controllers\Purchase\Products_by_sector",
				"\App\Controllers\Purchase\Sector_comparison",
				"\App\Controllers\Purchase\Future_delivery_stock",
				"\App\Controllers\Purchase\Products_report",
				"\App\Controllers\Purchase\Stock_adjustments",
				"\App\Controllers\Purchase\Mpt_adjustments",
				"\App\Controllers\Purchase\Stock_corrector",
				"\App\Controllers\Purchase\Stock_transfers",
				"\App\Controllers\Purchase\Stock_requisitions",
				"\App\Controllers\Purchase\Transfer_report",
				"\App\Controllers\Purchase\Lot_series",
				"\App\Controllers\Purchase\Lot_corrector",
				"\App\Controllers\Purchase\Addressing",
				"\App\Controllers\Purchase\Addressing_area",
				"\App\Controllers\Purchase\Addressing_sector",
				"\App\Controllers\General\Grades",
				"\App\Controllers\General\Grade_characteristics",
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-warehouse"></i>
					<p>
						Estoque
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('051.01') ?> href="<?= base_url('purchase/stock_movement') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Stock_movement") ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Movimentação de Estoque</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('061.01') ?> href="<?= base_url('purchase/stock_sheet') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Stock_sheet") ? 'active' : '' ?>">
							<i class="fas fa-table nav-icon"></i>
							<p>Planilha do estoque geral</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('051.02') ?> href="<?= base_url('purchase/products_by_sector') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Products_by_sector") ? 'active' : '' ?>">
							<i class="fas fa-layer-group nav-icon"></i>
							<p>Produtos nos setores</p>
						</a>
					</li>
					<?php // No desktop: Compras > Relatórios > Produtos e o botão Relatório do cadastro de produtos (009.05) ?>
					<li class="nav-item">
						<a <?= bloqueio_permissao('009.05') ?> href="<?= base_url('purchase/products_report') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Products_report") ? 'active' : '' ?>">
							<i class="fas fa-clipboard-list nav-icon"></i>
							<p>Relatório de produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('051.02') ?> href="<?= base_url('purchase/sector_comparison') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Sector_comparison") ? 'active' : '' ?>">
							<i class="fas fa-exchange-alt nav-icon"></i>
							<p>Comparativo entre setores</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('051.02') ?> href="<?= base_url('purchase/future_delivery_stock') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Future_delivery_stock") ? 'active' : '' ?>">
							<i class="fas fa-truck-loading nav-icon"></i>
							<p>Estoque e entrega futura</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('059.01') ?> href="<?= base_url('purchase/product_statement') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Product_statement") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice nav-icon"></i>
							<p>Extrato de produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('059.01') ?> href="<?= base_url('purchase/product_movement') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Product_movement") ? 'active' : '' ?>">
							<i class="fas fa-exchange-alt nav-icon"></i>
							<p>Movimentação de produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('030.01') ?> href="<?= base_url('purchase/interval_movement') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Interval_movement") ? 'active' : '' ?>">
							<i class="fas fa-calendar-week nav-icon"></i>
							<p>Movimentação por intervalo</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('049.01') ?> href="<?= base_url('purchase/stock_adjustments') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Stock_adjustments") ? 'active' : '' ?>">
							<i class="fas fa-balance-scale-right nav-icon"></i>
							<p>Acertos de estoque</p>
						</a>
					</li>
					<?php
					// Acertos MPT: uma tela com Clientes/Fornecedores; cada item do menu abre já no lado dele (?tipo=C/F)
					$mptAtivo = $controller == "\App\Controllers\Purchase\Mpt_adjustments";
					$mptTipo = strtoupper((string) service('request')->getGet('tipo')) === 'F' ? 'F' : 'C';
					// 325 (Movimentação de saldo/R.M.A.) abre a mesma tela na visão do relatório (?relatorio=1)
					$mptRelatorio = $mptAtivo && service('request')->getGet('relatorio') === '1';
					?>
					<li class="nav-item">
						<a <?= bloqueio_permissao('324.01') ?> href="<?= base_url('purchase/mpt_adjustments?tipo=C') ?>" class="nav-link <?= ($mptAtivo && !$mptRelatorio && $mptTipo == 'C') ? 'active' : '' ?>">
							<i class="fas fa-people-carry nav-icon"></i>
							<p>Acertos MPT de clientes</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('324.01') ?> href="<?= base_url('purchase/mpt_adjustments?tipo=F') ?>" class="nav-link <?= ($mptAtivo && !$mptRelatorio && $mptTipo == 'F') ? 'active' : '' ?>">
							<i class="fas fa-truck-loading nav-icon"></i>
							<p>Acertos MPT de fornecedores</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('325.01') ?> href="<?= base_url('purchase/mpt_adjustments?relatorio=1') ?>" class="nav-link <?= $mptRelatorio ? 'active' : '' ?>">
							<i class="fas fa-exchange-alt nav-icon"></i>
							<p>Movimentação de saldo/R.M.A.</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('088.01') ?> href="<?= base_url('purchase/inventory_counts') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Inventory_counts") ? 'active' : '' ?>">
							<i class="fas fa-clipboard-check nav-icon"></i>
							<p>Balanços</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('379.01') ?> href="<?= base_url('purchase/stock_corrector') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Stock_corrector") ? 'active' : '' ?>">
							<i class="fas fa-tools nav-icon"></i>
							<p>Corretor de estoque</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('053.01') ?> href="<?= base_url('purchase/stock_transfers') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Stock_transfers") ? 'active' : '' ?>">
							<i class="fas fa-exchange-alt nav-icon"></i>
							<p>Transferências entre setores</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('053.01') ?> href="<?= base_url('purchase/stock_requisitions') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Stock_requisitions") ? 'active' : '' ?>">
							<i class="fas fa-dolly nav-icon"></i>
							<p>Requisições</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('052.01') ?> href="<?= base_url('purchase/transfer_report') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Transfer_report") ? 'active' : '' ?>">
							<i class="fas fa-file-alt nav-icon"></i>
							<p>Relatório de transferências</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('051.03') ?> href="<?= base_url('purchase/lot_series') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Lot_series") ? 'active' : '' ?>">
							<i class="fas fa-layer-group nav-icon"></i>
							<p>Lotes e séries</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('379.01') ?> href="<?= base_url('purchase/lot_corrector') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Lot_corrector") ? 'active' : '' ?>">
							<i class="fas fa-wrench nav-icon"></i>
							<p>Corretor de lotes/séries</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1039.01') ?> href="<?= base_url('purchase/addressing') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Addressing") ? 'active' : '' ?>">
							<i class="fas fa-map-marked-alt nav-icon"></i>
							<p>Endereços</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1040.01') ?> href="<?= base_url('purchase/addressing_area') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Addressing_area") ? 'active' : '' ?>">
							<i class="fas fa-map nav-icon"></i>
							<p>Áreas de endereçamento</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1041.01') ?> href="<?= base_url('purchase/addressing_sector') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Addressing_sector") ? 'active' : '' ?>">
							<i class="fas fa-th nav-icon"></i>
							<p>Setores de endereçamento</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('300.01') ?> href="<?= base_url('general/grades') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Grades") ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Grades</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('057.01') ?> href="<?= base_url('general/grade_characteristics') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Grade_characteristics") ? 'active' : '' ?>">
							<i class="fas fa-swatchbook nav-icon"></i>
							<p>Características de grade</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Custos e preços -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\Purchase\Margin_levels",
				"\App\Controllers\Purchase\Additional_margins",
				"\App\Controllers\Purchase\Price_tables",
				"\App\Controllers\Purchase\Product_unlock",
				"\App\Controllers\Purchase\Price_adjustment",
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-tags"></i>
					<p>
						Custos e preços
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('372.01') ?> href="<?= base_url('purchase/margin_levels') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Margin_levels") ? 'active' : '' ?>">
							<i class="fas fa-layer-group nav-icon"></i>
							<p>Níveis de margem</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('339.01') ?> href="<?= base_url('purchase/additional_margins') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Additional_margins") ? 'active' : '' ?>">
							<i class="fas fa-percentage nav-icon"></i>
							<p>Margens adicionais</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('024.01') ?> href="<?= base_url('purchase/price_tables') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Price_tables") ? 'active' : '' ?>">
							<i class="fas fa-tags nav-icon"></i>
							<p>Tabelas de preços</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('302.01') ?> href="<?= base_url('purchase/product_unlock') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Product_unlock") ? 'active' : '' ?>">
							<i class="fas fa-unlock-alt nav-icon"></i>
							<p>Desbloqueio de produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('055.01') ?> href="<?= base_url('purchase/price_adjustment') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Price_adjustment") ? 'active' : '' ?>">
							<i class="fas fa-percent nav-icon"></i>
							<p>Reajuste de preços</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Montagem -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\Purchase\Assembly_batch",
				"\App\Controllers\Purchase\Assembly_needs",
				"\App\Controllers\Purchase\Assembly_commission",
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-project-diagram"></i>
					<p>
						Montagem
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('063.01') ?> href="<?= base_url('purchase/assembly_batch') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Assembly_batch") ? 'active' : '' ?>">
							<i class="fas fa-dolly-flatbed nav-icon"></i>
							<p>Lotes de montagem</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('335.01') ?> href="<?= base_url('purchase/assembly_needs') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Assembly_needs") ? 'active' : '' ?>">
							<i class="fas fa-tasks nav-icon"></i>
							<p>Necessidades de montagem</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('063.05') ?> href="<?= base_url('purchase/assembly_commission') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Assembly_commission") ? 'active' : '' ?>">
							<i class="fas fa-hand-holding-usd nav-icon"></i>
							<p>Comissão sobre montagem</p>
						</a>
					</li>
				</ul>
			</li>

			<li class="nav-item <?= ($controller == "\App\Controllers\Financial\Billings") ? 'menu-open' : '' ?>">
				<a <?= bloqueio_permissao('033.01') ?> href="<?= base_url('financial/billings') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Billings") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-receipt"></i>
					<p>Faturamentos</p>
				</a>
			</li>
			<li class="nav-item">
				<a href="<?= base_url('financial/billings/type_note') ?>" class="nav-link">
					<i class="nav-icon fas fa-file-invoice"></i>
					<p>Nova nota</p>
				</a>
			</li>

		<?php elseif (session()->get('modulo') == 3): // FINANCEIRO 
		?>	
			<!-- Tela Inicial -->
			<li class="nav-item <?= in_array($controller, ["\App\Controllers\Financial\Dashboard", "\App\Controllers\Financial\Home"]) ? 'menu-open' : '' ?>">
				<a href="<?= base_url('financial/home') ?>" class="nav-link <?= in_array($controller, ["\App\Controllers\Financial\Dashboard", "\App\Controllers\Financial\Home"]) ? 'active' : '' ?>">
					<i class="nav-icon fas fa-home"></i>
					<p>Tela Inicial</p>
				</a>
			</li>

			<!-- Dashboards -->
			<?php 
			$menu_open = in_array($controller, [
				"\App\Controllers\Financial\Dashboard_financial",
				"\App\Controllers\Financial\Dashboard_competence",
				"\App\Controllers\Financial\Annual_competent",
				"\App\Controllers\Financial\Dashboard_cashier",
				"\App\Controllers\Financial\Annual_cashier",
				"\App\Controllers\Financial\Dre",
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="<?= base_url('dashboard') ?>" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-tachometer-alt"></i>
					<p>
						Dashboards
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a href="<?= base_url('financial/dashboard_financial') ?>" <?= bloqueio_permissao('720.01') ?> class="nav-link <?= ($controller == "\App\Controllers\Financial\Dashboard_financial") ? 'active' : '' ?>">
							<i class="fas fa-chart-line nav-icon"></i>
							<p>Dashboard Financeiro</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/dashboard_competence') ?>" <?= bloqueio_permissao('722.01') ?> class="nav-link <?= ($controller == "\App\Controllers\Financial\Dashboard_competence") ? 'active' : '' ?>">
							<i class="fas fa-balance-scale nav-icon"></i>
							<p>Dashboard Competência</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/annual_competent') ?>" <?= bloqueio_permissao('723.01') ?> class="nav-link <?= ($controller == "\App\Controllers\Financial\Annual_competent") ? 'active' : '' ?>">
							<i class="fas fa-clipboard-check nav-icon"></i>
							<p>Dashboard Competência Anual</p>
						</a>
					</li>
					<!-- Dashboard Caixa (período) e Dashboard Caixa Anual: extrato conciliado das contas por plano -->
					<li class="nav-item">
						<a href="<?= base_url('financial/dashboard_cashier') ?>" <?= bloqueio_permissao('724.01') ?> class="nav-link <?= ($controller == "\App\Controllers\Financial\Dashboard_cashier") ? 'active' : '' ?>">
							<i class="fas fa-chart-bar nav-icon"></i>
							<p>Dashboard Caixa</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/annual_cashier') ?>" <?= bloqueio_permissao('725.01') ?> class="nav-link <?= ($controller == "\App\Controllers\Financial\Annual_cashier") ? 'active' : '' ?>">
							<i class="fas fa-cash-register nav-icon"></i>
							<p>Dashboard Caixa Anual</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('149.01') ?> href="<?= base_url('financial/dre') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Dre") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>DRE Gerencial</p>
						</a>
					</li>
				</ul>
			</li>


			<!-- Cadastros -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\General\Collaborators",
				"\App\Controllers\Financial\Banks",
				"\App\Controllers\Financial\Movement_accounts",
				"\App\Controllers\Financial\Check_books",
				"\App\Controllers\Financial\Costs_center",
				"\App\Controllers\Financial\Projects",
				"\App\Controllers\Financial\ProjectActivities",
				"\App\Controllers\Financial\Financial_plan",
				"\App\Controllers\Financial\Receipt_type",
				"\App\Controllers\Financial\Payment_form",
				"\App\Controllers\Financial\Dre_models",
				"\App\Controllers\Financial\Dre_variables",
				"\App\Controllers\Financial\Approval_levels",
				"\App\Controllers\Financial\Financial_indexes",
				"\App\Controllers\Financial\Travel_expenses",
				"\App\Controllers\Financial\Payroll_systems",
				"\App\Controllers\Financial\Payroll_items",
				"\App\Controllers\Financial\Holidays",
				"\App\Controllers\Financial\Scrap_quotes",
				"\App\Controllers\Financial\Card_brands"
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-book-open"></i>
					<p>
						Cadastros
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('003.01') ?> href="<?= base_url('general/collaborators') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Collaborators") ? 'active' : '' ?>">
							<i class="fas fa-user-tie nav-icon"></i>
							<p>Colaboradores</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('114.01') ?> href="<?= base_url('financial/banks') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Banks") ? 'active' : '' ?>">
							<i class="fas fa-landmark nav-icon"></i>
							<p>Bancos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('122.01') ?> href="<?= base_url('financial/movement_accounts') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Movement_accounts") ? 'active' : '' ?>">
							<i class="fas fa-sync-alt nav-icon"></i>
							<p>Contas Movimento</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('109.01') ?> href="<?= base_url('financial/check_books') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Check_books") ? 'active' : '' ?>">
							<i class="fas fa-money-check nav-icon"></i>
							<p>Talões de Cheques</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('146.01') ?> href="<?= base_url('financial/costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Costs_center") ? 'active' : '' ?>">
							<i class="fas fa-piggy-bank nav-icon"></i>
							<p>Centro de Custo</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1023.01') ?> href="<?= base_url('financial/projects') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Projects") ? 'active' : '' ?>">
							<i class="fas fa-hard-hat nav-icon"></i>
							<p>Projetos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1033.01') ?> href="<?= base_url('financial/project_activities') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\ProjectActivities") ? 'active' : '' ?>">
							<i class="fas fa-tasks nav-icon"></i>
							<p>Atividades do projeto</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('064.01') ?> href="<?= base_url('financial/financial_plan') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Financial_plan") ? 'active' : '' ?>">
							<i class="fas fa-chart-line nav-icon"></i>
							<p>Plano Financeiro</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('101.01') ?> href="<?= base_url('financial/receipt_type') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Receipt_type") ? 'active' : '' ?>">
							<i class="fas fa-donate nav-icon"></i>
							<p>Tipo de Pag./Receb.</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/payment_form') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Payment_form") ? 'active' : '' ?>">
							<i class="fas fa-money-check-alt nav-icon"></i>
							<p>Formas de pagamento</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1005.01') ?> href="<?= base_url('financial/dre_models') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Dre_models") ? 'active' : '' ?>">
							<i class="fas fa-sitemap nav-icon"></i>
							<p>Modelos de DRE</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1006.01') ?> href="<?= base_url('financial/dre_variables') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Dre_variables") ? 'active' : '' ?>">
							<i class="fas fa-cubes nav-icon"></i>
							<p>Variáveis do DRE</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1021.01') ?> href="<?= base_url('financial/approval_levels') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Approval_levels") ? 'active' : '' ?>">
							<i class="fas fa-user-check nav-icon"></i>
							<p>Alçadas de aprovação</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('066.01') ?> href="<?= base_url('financial/financial_indexes') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Financial_indexes") ? 'active' : '' ?>">
							<i class="fas fa-percentage nav-icon"></i>
							<p>Índice financeiro</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/travel_expenses') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Travel_expenses") ? 'active' : '' ?>">
							<i class="fas fa-suitcase-rolling nav-icon"></i>
							<p>Despesas de viagem</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/payroll_systems') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Payroll_systems") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Sistemas de folha</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('139.01') ?> href="<?= base_url('financial/payroll_items') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Payroll_items") ? 'active' : '' ?>">
							<i class="fas fa-list-ol nav-icon"></i>
							<p>Vencimentos/descontos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1026.01') ?> href="<?= base_url('financial/holidays') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Holidays") ? 'active' : '' ?>">
							<i class="fas fa-calendar-day nav-icon"></i>
							<p>Feriados</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('717.01') ?> href="<?= base_url('financial/scrap_quotes') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Scrap_quotes") ? 'active' : '' ?>">
							<i class="fas fa-recycle nav-icon"></i>
							<p>Cotação de sucata</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1025.01') ?> href="<?= base_url('financial/card_brands') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Card_brands") ? 'active' : '' ?>">
							<i class="fas fa-credit-card nav-icon"></i>
							<p>Redes e bandeiras</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Financeiro -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\Financial\Receipts",
				"\App\Controllers\Financial\Payments",
				"\App\Controllers\Financial\Issued_checks",
				"\App\Controllers\Financial\Received_checks",
				"\App\Controllers\Financial\Check_deposits",
				"\App\Controllers\Financial\Scenarios",
				"\App\Controllers\Financial\Planned_actual",
				"\App\Controllers\Financial\Check_discounts",
				"\App\Controllers\Financial\Cash_summary",
				"\App\Controllers\Financial\Cash_movement",
				"\App\Controllers\Financial\Cash_flow",
				"\App\Controllers\Financial\Account_transfers",
				"\App\Controllers\Financial\Plan_transfer",
				"\App\Controllers\Financial\Payslips_import",
				"\App\Controllers\Financial\Account_entries",
				"\App\Controllers\Financial\Conciliations",
				"\App\Controllers\Financial\Card_reconciliation",
				"\App\Controllers\Financial\Received_cards",
				"\App\Controllers\Financial\Marketplace_reconciliation",
				"\App\Controllers\Financial\Title_grouping",
				"\App\Controllers\Financial\Payment_receipt_transactions",
				"\App\Controllers\Financial\Loans",
				"\App\Controllers\Financial\Collections",
				"\App\Controllers\Financial\Collection_letters",
				"\App\Controllers\Financial"
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="<?= base_url('financeiro') ?>" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-hand-holding-usd"></i>
					<p>
						Financeiro
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a href="<?= base_url('financial/receipts') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Receipts" && $method != 'alteracaoDinamica') ? 'active' : '' ?>">
							<i class="fas fa-download nav-icon"></i>
							<p>Recebimentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('153.01') ?> href="<?= base_url('financial/receipts/alteracao_dinamica') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Receipts" && $method == 'alteracaoDinamica') ? 'active' : '' ?>">
							<i class="fas fa-random nav-icon"></i>
							<p>Alteração dinâmica</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('103.01') ?> href="<?= base_url('financial/received_checks') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Received_checks") ? 'active' : '' ?>">
							<i class="fas fa-money-check nav-icon"></i>
							<p>Cheques recebidos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('126.01') ?> href="<?= base_url('financial/check_deposits') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Check_deposits") ? 'active' : '' ?>">
							<i class="fas fa-university nav-icon"></i>
							<p>Depósitos de cheques</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('128.01') ?> href="<?= base_url('financial/check_discounts') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Check_discounts") ? 'active' : '' ?>">
							<i class="fas fa-hand-holding-usd nav-icon"></i>
							<p>Descontos de cheques</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('113.01') ?> href="<?= base_url('financial/collections') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Collections") ? 'active' : '' ?>">
							<i class="fas fa-envelope-open-text nav-icon"></i>
							<p>Cobranças</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('113.01') ?> href="<?= base_url('financial/collection_remittance') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Collection_remittance") ? 'active' : '' ?>">
							<i class="fas fa-exchange-alt nav-icon"></i>
							<p>Remessas de cobrança</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('110.01') ?> href="<?= base_url('financial/collection_letters') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Collection_letters") ? 'active' : '' ?>">
							<i class="fas fa-file-signature nav-icon"></i>
							<p>Modelos de carta de cobrança</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1027.01') ?> href="<?= base_url('financial/payment_links') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Payment_links") ? 'active' : '' ?>">
							<i class="fas fa-link nav-icon"></i>
							<p>Links de pagamento</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('129.01') ?> href="<?= base_url('financial/bill_discounts') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Bill_discounts") ? 'active' : '' ?>">
							<i class="fas fa-percent nav-icon"></i>
							<p>Descontos de duplicatas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('124.01') ?> href="<?= base_url('financial/loans') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Loans") ? 'active' : '' ?>">
							<i class="fas fa-hand-holding-usd nav-icon"></i>
							<p>Financiamentos e empréstimos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/travel_requests') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Travel_requests") ? 'active' : '' ?>">
							<i class="fas fa-plane-departure nav-icon"></i>
							<p>Solicitação de viagem</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/payments') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Payments" && $method != 'alteracaoDinamica') ? 'active' : '' ?>">
							<i class="fas fa-upload nav-icon"></i>
							<p>Pagamentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('152.01') ?> href="<?= base_url('financial/payments/alteracao_dinamica') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Payments" && $method == 'alteracaoDinamica') ? 'active' : '' ?>">
							<i class="fas fa-random nav-icon"></i>
							<p>Alteração dinâmica</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1024.01') ?> href="<?= base_url('financial/payment_remittance') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Payment_remittance") ? 'active' : '' ?>">
							<i class="fas fa-university nav-icon"></i>
							<p>Pagamentos por remessa</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('117.01') ?> href="<?= base_url('financial/issued_checks') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Issued_checks") ? 'active' : '' ?>">
							<i class="fas fa-money-check-alt nav-icon"></i>
							<p>Cheques emitidos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('204.01') ?> href="<?= base_url('financial/vacations') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Vacations") ? 'active' : '' ?>">
							<i class="fas fa-umbrella-beach nav-icon"></i>
							<p>Controle de férias</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('138.01') ?> href="<?= base_url('financial/payslips') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Payslips") ? 'active' : '' ?>">
							<i class="fas fa-money-check nav-icon"></i>
							<p>Holerites</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('138.02') ?> href="<?= base_url('financial/payslips_import') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Payslips_import") ? 'active' : '' ?>">
							<i class="fas fa-file-import nav-icon"></i>
							<p>Importar holerites</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('135.01') ?> href="<?= base_url('financial/title_grouping/receipts') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Title_grouping" && $method == 'receipts') ? 'active' : '' ?>">
							<i class="fas fa-object-group nav-icon"></i>
							<p>Agrupar recebimentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('136.01') ?> href="<?= base_url('financial/title_grouping/payments') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Title_grouping" && $method == 'payments') ? 'active' : '' ?>">
							<i class="fas fa-object-ungroup nav-icon"></i>
							<p>Agrupar pagamentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= \App\Controllers\Financial\Payment_receipt_transactions::liberada() ? '' : bloqueio_permissao(\App\Controllers\Financial\Payment_receipt_transactions::PERMISSOES) ?> href="<?= base_url('financial/payment_receipt_transactions') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Payment_receipt_transactions") ? 'active' : '' ?>">
							<i class="fas fa-exchange-alt nav-icon"></i>
							<p>Transação com recebimentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('156.01') ?> href="<?= base_url('financial/cash_movement') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Cash_movement") ? 'active' : '' ?>">
							<i class="fas fa-cash-register nav-icon"></i>
							<p>Movimento de caixa</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('155.01') ?> href="<?= base_url('financial/cash_summary') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Cash_summary") ? 'active' : '' ?>">
							<i class="fas fa-calculator nav-icon"></i>
							<p>Resumo de caixa</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('150.01') ?> href="<?= base_url('financial/cash_flow') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Cash_flow") ? 'active' : '' ?>">
							<i class="fas fa-water nav-icon"></i>
							<p>Fluxo de caixa</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('168.01') ?> href="<?= base_url('financial/scenarios') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Scenarios") ? 'active' : '' ?>">
							<i class="fas fa-chart-area nav-icon"></i>
							<p>Cenários</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= has_permission('169.02') || has_permission('170.01') ? '' : bloqueio_permissao('169.02') ?> href="<?= base_url('financial/planned_actual') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Planned_actual") ? 'active' : '' ?>">
							<i class="fas fa-balance-scale-left nav-icon"></i>
							<p>Previsto x realizado</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('125.01') ?> href="<?= base_url('financial/account_transfers') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Account_transfers") ? 'active' : '' ?>">
							<i class="fas fa-exchange-alt nav-icon"></i>
							<p>Transferência entre contas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('125.01') ?> href="<?= base_url('financial/plan_transfer') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Plan_transfer") ? 'active' : '' ?>">
							<i class="fas fa-random nav-icon"></i>
							<p>Transferir plano financeiro</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('120.02') ?> href="<?= base_url('financial/account_entries') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Account_entries") ? 'active' : '' ?>">
							<i class="fas fa-plus-circle nav-icon"></i>
							<p>Novo lançamento em conta</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('120.01') ?> href="<?= base_url('financial/conciliations') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Conciliations") ? 'active' : '' ?>">
							<i class="fas fa-university nav-icon"></i>
							<p>Conciliação bancária</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('159.01') ?> href="<?= base_url('financial/received_cards') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Received_cards" && ($method ?? '') != 'conciliar') ? 'active' : '' ?>">
							<i class="far fa-credit-card nav-icon"></i>
							<p>Cartões recebidos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('158.01') ?> href="<?= base_url('financial/received_cards/conciliar') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Received_cards" && ($method ?? '') == 'conciliar') ? 'active' : '' ?>">
							<i class="fas fa-check-double nav-icon"></i>
							<p>Conciliar cartões recebidos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('157.01') ?> href="<?= base_url('financial/card_advances') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Card_advances") ? 'active' : '' ?>">
							<i class="fas fa-forward nav-icon"></i>
							<p>Antecipação de cartões</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('433.87') ?> href="<?= base_url('financial/card_reconciliation') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Card_reconciliation") ? 'active' : '' ?>">
							<i class="fas fa-credit-card nav-icon"></i>
							<p>Conciliação de cartões <span class="badge badge-success right d-none" id="aviso_conciliadora"></span></p>
						</a>
						<?php if (has_permission('433.87')): ?>
							<script type="module" src="<?= base_url() ?>/dist/js/financial/card_reconciliation/aviso_menu.js"></script>
						<?php endif ?>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('465.01') ?> href="<?= base_url('financial/marketplace_reconciliation') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Marketplace_reconciliation") ? 'active' : '' ?>">
							<i class="fas fa-store nav-icon"></i>
							<p>Conciliação marketplace</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Clientes -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\General\Clients",
				"\App\Controllers\General\Clients_bulk",
				"\App\Controllers\General\Group_mesh",
				"\App\Controllers\General\Activities",
				"\App\Controllers\General\Birthdays",
				"\App\Controllers\Financial\Client_credits"
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="<?= base_url('clientes') ?>" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-address-book"></i>
					<p>
						Clientes
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('001.01') ?> href="<?= base_url('general/clients') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Clients") ? 'active' : '' ?>">
							<i class="fas fa-user-plus nav-icon"></i>
							<p>Clientes</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('351.01') ?> href="<?= base_url('general/group_mesh') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Group_mesh") ? 'active' : '' ?>">
							<i class="fas fa-network-wired nav-icon"></i>
							<p>Rede e Grupos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1012.01') ?> href="<?= base_url('general/clients_bulk') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Clients_bulk") ? 'active' : '' ?>">
							<i class="fas fa-users-cog nav-icon"></i>
							<p>Alterações dinâmicas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('005.01') ?> href="<?= base_url('general/activities') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Activities") ? 'active' : '' ?>">
							<i class="fas fa-briefcase nav-icon"></i>
							<p>Atividades e profissões</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('070.01') ?> href="<?= base_url('general/birthdays') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Birthdays") ? 'active' : '' ?>">
							<i class="fas fa-birthday-cake nav-icon"></i>
							<p>Aniversariantes</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('123.01') ?> href="<?= base_url('financial/client_credits') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Client_credits") ? 'active' : '' ?>">
							<i class="fas fa-hand-holding-usd nav-icon"></i>
							<p>Créditos de clientes</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Fornecedores -->
			<?php $menu_open = in_array($controller, [
				"\App\Controllers\General\Providers",
				"\App\Controllers\Financial\Provider_credits",
			]); ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-truck"></i>
					<p>
						Fornecedores
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('002.01') ?> href="<?= base_url('general/providers') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Providers") ? 'active' : '' ?>">
							<i class="fas fa-id-card-alt nav-icon"></i>
							<p>Fornecedores</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('111.01') ?> href="<?= base_url('financial/provider_credits') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Provider_credits") ? 'active' : '' ?>">
							<i class="fas fa-hand-holding-usd nav-icon"></i>
							<p>Créditos de fornecedores</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Cartões corporativos (cartão de crédito da empresa, a pagar; permissão 1035) -->
			<?php $menu_open = in_array($controller, [
				"\App\Controllers\Financial\Corporate_cards",
				"\App\Controllers\Financial\Corporate_card_purchases",
				"\App\Controllers\Financial\Corporate_card_invoices",
			]); ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-credit-card"></i>
					<p>
						Cartões corporativos
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('1035.01') ?> href="<?= base_url('financial/corporate_cards') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Corporate_cards") ? 'active' : '' ?>">
							<i class="far fa-credit-card nav-icon"></i>
							<p>Cartões</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1035.01') ?> href="<?= base_url('financial/corporate_card_purchases') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Corporate_card_purchases") ? 'active' : '' ?>">
							<i class="fas fa-shopping-bag nav-icon"></i>
							<p>Compras</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1035.01') ?> href="<?= base_url('financial/corporate_card_invoices') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Corporate_card_invoices") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Faturas</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Relatórios gerenciais (Financeiro > Relatório Gerencial do desktop) -->
			<?php $menu_open = in_array($controller, ["\App\Controllers\Financial\Receipts_report", "\App\Controllers\Financial\Payments_report", "\App\Controllers\Financial\Apportionment_report", "\App\Controllers\Financial\Cost_center_analysis"]); ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-chart-bar"></i>
					<p>
						Relatórios gerenciais
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('375.01') ?> href="<?= base_url('financial/receipts_report') ?>" class="nav-link <?= $controller == "\App\Controllers\Financial\Receipts_report" ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Relatório de recebimentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('386.01') ?> href="<?= base_url('financial/payments_report') ?>" class="nav-link <?= $controller == "\App\Controllers\Financial\Payments_report" ? 'active' : '' ?>">
							<i class="fas fa-file-invoice nav-icon"></i>
							<p>Relatório de pagamentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= \App\Controllers\Financial\Apportionment_report::liberada() ? '' : bloqueio_permissao('102.33') ?> href="<?= base_url('financial/apportionment_report') ?>" class="nav-link <?= $controller == "\App\Controllers\Financial\Apportionment_report" ? 'active' : '' ?>">
							<i class="fas fa-percentage nav-icon"></i>
							<p>Relatório de rateios</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= \App\Controllers\Financial\Cost_center_analysis::liberada() ? '' : bloqueio_permissao('375.01') ?> href="<?= base_url('financial/cost_center_analysis') ?>" class="nav-link <?= $controller == "\App\Controllers\Financial\Cost_center_analysis" ? 'active' : '' ?>">
							<i class="fas fa-balance-scale-left nav-icon"></i>
							<p>Análise por centro de custo</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Utilitários (Financeiro > Utilitários do desktop) -->
			<?php
			$utilitarios = [
				['financial/recalculations/clients', 'Recalculations', 'clients', '132.01', 'fa-user-check', 'Recalcular crédito dos clientes'],
				['financial/recalculations/providers', 'Recalculations', 'providers', '133.01', 'fa-truck-loading', 'Recalcular crédito de fornecedores'],
				['financial/recalculations/accounts', 'Recalculations', 'accounts', '131.01', 'fa-balance-scale', 'Recalcular saldo das contas'],
				['financial/receipt_issue', 'Receipt_issue', 'index', '071.01', 'fa-receipt', 'Emissão de recibo'],
				['financial/payables_import', 'Payables_import', 'index', '115.18', 'fa-file-import', 'Importar contas a pagar'],
			];
			$menu_open = in_array($controller, ["\App\Controllers\Financial\Recalculations", "\App\Controllers\Financial\Receipt_issue", "\App\Controllers\Financial\Payables_import"]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-tools"></i>
					<p>
						Utilitários
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<?php foreach ($utilitarios as [$rota, $classe, $metodo, $permissao, $icone, $rotulo]): ?>
						<li class="nav-item">
							<a <?= bloqueio_permissao($permissao) ?> href="<?= base_url($rota) ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\\" . $classe && $method == $metodo) ? 'active' : '' ?>">
								<i class="fas <?= $icone ?> nav-icon"></i>
								<p><?= $rotulo ?></p>
							</a>
						</li>
					<?php endforeach ?>
				</ul>
			</li>

		<?php elseif (session()->get('modulo') == 5): // PEDAGOGIA
		?>
			<?php
			// Menu do desktop (u_menupedagogico), na mesma ordem. Item com rota abre a tela do SAX Web; sem rota ainda só
			// existe no desktop: aparece com a marca "desktop" e o clique avisa onde fica.
			// "Novo pacote", "Novo sub-pacote", "Novo cadastro de disciplina" e "Novo cadastro de sala" do desktop são o botão Novo das listagens.
			// Item: [título, ícone, rota, permissão, cadastro, controller] (permissão [] = sem permissão própria)
			$menu_pedagogia = [
				['Tela inicial', 'fa-home', [
					['Dashboard', 'fa-tachometer-alt', 'pedagogia/home', [], null, '\App\Controllers\Pedagogia\Dashboard'],
				]],
				['Vendas', 'fa-file-signature', [
					['Contratos', 'fa-file-contract', 'general/sales_contracts', has_permission('019.01') ? [] : '017.01', null, '\App\Controllers\General\Sales_contracts'],
				]],
				['Cursos', 'fa-graduation-cap', [
					['Cursos', 'fa-graduation-cap', 'pedagogia/cadastros/cursos', '1055.01', 'cursos'],
					['Pacotes', 'fa-box-open', 'pedagogia/cadastros/pacotes', '1056.01', 'pacotes'],
					['Sub-pacotes', 'fa-layer-group', 'pedagogia/cadastros/sub_pacotes', '1056.01', 'sub_pacotes'],
				]],
				['Disciplinas', 'fa-book', [
					['Disciplinas', 'fa-book', 'pedagogia/cadastros/disciplinas', '1057.01', 'disciplinas'],
					['Aulas / conteúdos', 'fa-chalkboard', 'pedagogia/cadastros/disciplinas', '1057.01', 'aulas_conteudos'],
				]],
				['Salas de aula', 'fa-door-open', [
					['Salas', 'fa-door-open', 'pedagogia/cadastros/salas', '1058.01', 'salas'],
				]],
				['Turmas', 'fa-users', [
					['Turmas', 'fa-users', 'pedagogia/cadastros/turmas', '434.01', 'turmas'],
					['Pautas de chamada', 'fa-clipboard-list', 'pedagogia/cadastros/pautas', '1059.01', 'pautas'],
					['Transferências', 'fa-exchange-alt', 'pedagogia/cadastros/transferencias', '1062.01', 'transferencias'],
					['Avaliações', 'fa-star-half-alt', 'pedagogia/cadastros/avaliacoes', '1061.01', 'avaliacoes'],
					['Aluno x presença', 'fa-user-check', 'pedagogia/cadastros/presencas', '1059.01', 'presencas'],
				]],
				['Atividade extra classe', 'fa-running', [
					['Atividades', 'fa-running', 'pedagogia/cadastros/extra_classes', '463.01', 'extra_classes'],
					['Matrículas', 'fa-id-card', 'pedagogia/cadastros/extra_matriculas', '463.01', 'extra_matriculas'],
				]],
				['Agendamentos', 'fa-calendar-alt', [
					['Feriados', 'fa-calendar-day', 'financial/holidays', '1026.01', null, '\App\Controllers\Financial\Holidays'],
					['Reposições', 'fa-redo', 'pedagogia/cadastros/reposicoes', '1059.01', 'reposicoes'],
				]],
				['Parâmetros gerais', 'fa-sliders-h', [
					['Parâmetros gerais', 'fa-sliders-h', 'pedagogia/parametros_gerais', '315.01', null, '\App\Controllers\Param\Companies'],
				]],
			];
			// Cadastro aberto: o segmento da rota (pedagogia/cadastros/<cadastro>) marca o item ativo
			// (a chamada da aula, em Pedagogia\Pautas, marca "Pautas de chamada")
			$cadastro_pedagogia = $controller == '\App\Controllers\Pedagogia\Cadastros' ? (string) service('uri')->getSegment(3)
				: ($controller == '\App\Controllers\Pedagogia\Pautas' ? 'pautas' : '');
			$item_ativo = static fn (array $item): bool => (isset($item[4]) && $item[4] !== null && $cadastro_pedagogia === $item[4]) || (isset($item[5]) && $controller == $item[5]);
			foreach ($menu_pedagogia as [$grupo, $icone_grupo, $itens]):
				$menu_open = (bool) array_filter($itens, $item_ativo);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas <?= $icone_grupo ?>"></i>
					<p>
						<?= $grupo ?>
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<?php foreach ($itens as $item): ?>
						<li class="nav-item">
							<?php if (isset($item[2])): ?>
								<a <?= bloqueio_permissao($item[3]) ?> href="<?= base_url($item[2]) ?>" class="nav-link <?= $item_ativo($item) ? 'active' : '' ?>">
									<i class="fas <?= $item[1] ?> nav-icon"></i>
									<p><?= $item[0] ?></p>
								</a>
							<?php else: ?>
								<a href="#" class="nav-link so-desktop" data-so-desktop="<?= esc('Pedagogia > ' . $grupo . ' > ' . $item[0], 'attr') ?>">
									<i class="fas <?= $item[1] ?> nav-icon"></i>
									<p><?= $item[0] ?> <span class="badge badge-secondary right">desktop</span></p>
								</a>
							<?php endif; ?>
						</li>
					<?php endforeach; ?>
				</ul>
			</li>
			<?php endforeach; ?>

		<?php elseif (session()->get('modulo') == 6): // CRM E BI
		?>
			<!-- Vendas e Faturamento -->
			<?php $menu_open = in_array($controller, ["\App\Controllers\Crm\Sales_dashboard", "\App\Controllers\Crm\Sellers_dashboard", "\App\Controllers\Crm\Profitability", "\App\Controllers\Crm\Customers", "\App\Controllers\Crm\Reactivation", "\App\Controllers\Crm\Products", "\App\Controllers\Crm\Regions", "\App\Controllers\Crm\Cross_sell", "\App\Controllers\Crm\Services"]); ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-chart-line"></i>
					<p>
						Vendas e Faturamento
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('394.01') ?> href="<?= base_url('crm/sales_dashboard') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Sales_dashboard") ? 'active' : '' ?>">
							<i class="fas fa-tachometer-alt nav-icon"></i>
							<p>Dashboard de vendas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('721.01') ?> href="<?= base_url('crm/sellers_dashboard') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Sellers_dashboard") ? 'active' : '' ?>">
							<i class="fas fa-users nav-icon"></i>
							<p>Dashboard de vendedores</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao(['394.01', '394.04']) ?> href="<?= base_url('crm/profitability') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Profitability") ? 'active' : '' ?>">
							<i class="fas fa-percentage nav-icon"></i>
							<p>Lucratividade de pedidos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('394.01') ?> href="<?= base_url('crm/customers') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Customers") ? 'active' : '' ?>">
							<i class="fas fa-user-tag nav-icon"></i>
							<p>Segmentação de clientes</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('394.01') ?> href="<?= base_url('crm/reactivation') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Reactivation") ? 'active' : '' ?>">
							<i class="fas fa-user-clock nav-icon"></i>
							<p>Reativação de clientes</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('394.01') ?> href="<?= base_url('crm/products') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Products") ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Segmentação de produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('394.01') ?> href="<?= base_url('crm/grades') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Grades") ? 'active' : '' ?>">
							<i class="fas fa-th nav-icon"></i>
							<p>Segmentação de grade</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('394.01') ?> href="<?= base_url('crm/regions') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Regions") ? 'active' : '' ?>">
							<i class="fas fa-map-marked-alt nav-icon"></i>
							<p>Vendas por região</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('394.01') ?> href="<?= base_url('crm/cross_sell') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Cross_sell") ? 'active' : '' ?>">
							<i class="fas fa-shopping-basket nav-icon"></i>
							<p>Cross-sell</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('394.01') ?> href="<?= base_url('crm/services') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Services") ? 'active' : '' ?>">
							<i class="fas fa-tools nav-icon"></i>
							<p>Serviços</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Compras e Estoque -->
			<?php $menu_open = in_array($controller, ["\App\Controllers\Crm\Stock_evolution", "\App\Controllers\Crm\Purchase_orders"]); ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-warehouse"></i>
					<p>
						Compras e Estoque
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('051.01') ?> href="<?= base_url('crm/stock_evolution') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Stock_evolution") ? 'active' : '' ?>">
							<i class="fas fa-chart-area nav-icon"></i>
							<p>Evolução do estoque</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('027.01') ?> href="<?= base_url('crm/purchase_orders') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Purchase_orders") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Pedidos de compra</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Financeiro -->
			<?php $menu_open = in_array($controller, ["\App\Controllers\Crm\Cash_flow", "\App\Controllers\Crm\Receivables", "\App\Controllers\Crm\Payables", "\App\Controllers\Crm\Cards"]); ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-coins"></i>
					<p>
						Financeiro
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('150.01') ?> href="<?= base_url('crm/cash_flow') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Cash_flow") ? 'active' : '' ?>">
							<i class="fas fa-exchange-alt nav-icon"></i>
							<p>Fluxo de caixa realizado</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('102.01') ?> href="<?= base_url('crm/receivables') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Receivables") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Contas a receber</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('115.01') ?> href="<?= base_url('crm/payables') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Payables") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice nav-icon"></i>
							<p>Contas a pagar</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('158.01') ?> href="<?= base_url('crm/cards') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Cards") ? 'active' : '' ?>">
							<i class="fas fa-credit-card nav-icon"></i>
							<p>Cartões</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- PPCP -->
			<?php $menu_open = in_array($controller, ["\App\Controllers\Crm\Production_orders"]); ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-industry"></i>
					<p>
						PPCP
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('424.01') ?> href="<?= base_url('crm/production_orders') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Production_orders") ? 'active' : '' ?>">
							<i class="fas fa-clipboard-list nav-icon"></i>
							<p>Ordens de produção</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Leads (191), Funil de leads (191.01), Oportunidades (190), Funil de vendas (190.07) e Minhas tarefas (tarefas de projeto e do CRM) -->
			<?php $crm_funil = strpos(current_url(), '/crm/oportunidades/funil') !== false; ?>
			<?php $crm_funil_leads = strpos(current_url(), '/crm/leads/funil') !== false; ?>
			<li class="nav-item">
				<a <?= bloqueio_permissao('191.01') ?> href="<?= base_url('crm/leads') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Leads" && !$crm_funil_leads) ? 'active' : '' ?>">
					<i class="nav-icon fas fa-user-plus"></i>
					<p>Leads</p>
				</a>
			</li>
			<li class="nav-item">
				<a <?= bloqueio_permissao('443.01') ?> href="<?= base_url('crm/leads_historico') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\LeadsHistorico") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-history"></i>
					<p>Histórico de leads</p>
				</a>
			</li>
			<li class="nav-item">
				<a <?= bloqueio_permissao('191.01') ?> href="<?= base_url('crm/leads/funil') ?>" class="nav-link <?= $crm_funil_leads ? 'active' : '' ?>">
					<i class="nav-icon fas fa-funnel-dollar"></i>
					<p>Funil de leads</p>
				</a>
			</li>
			<li class="nav-item">
				<a <?= bloqueio_permissao('190.01') ?> href="<?= base_url('crm/oportunidades') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Oportunidades" && !$crm_funil) ? 'active' : '' ?>">
					<i class="nav-icon fas fa-handshake"></i>
					<p>Oportunidades</p>
				</a>
			</li>
			<li class="nav-item">
				<a <?= bloqueio_permissao('190.07') ?> href="<?= base_url('crm/oportunidades/funil') ?>" class="nav-link <?= $crm_funil ? 'active' : '' ?>">
					<i class="nav-icon fas fa-filter"></i>
					<p>Funil de vendas</p>
				</a>
			</li>
			<li class="nav-item">
				<a href="<?= base_url('project/my_tasks') ?>" class="nav-link">
					<i class="nav-icon fas fa-tasks"></i>
					<p>Minhas tarefas</p>
				</a>
			</li>

			<!-- Cadastros -->
			<?php $menu_open = in_array($controller, [
				"\App\Controllers\General\Collaborators",
				"\App\Controllers\Crm\Midias",
				"\App\Controllers\Crm\Campanhas",
				"\App\Controllers\Crm\Eventos",
				"\App\Controllers\Crm\Estrategias",
			]); ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-book-open"></i>
					<p>
						Cadastros
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('003.01') ?> href="<?= base_url('general/collaborators') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Collaborators") ? 'active' : '' ?>">
							<i class="fas fa-user-tie nav-icon"></i>
							<p>Colaboradores</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('197.01') ?> href="<?= base_url('crm/midias') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Midias") ? 'active' : '' ?>">
							<i class="fas fa-bullhorn nav-icon"></i>
							<p>Mídias</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('196.01') ?> href="<?= base_url('crm/campanhas') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Campanhas") ? 'active' : '' ?>">
							<i class="fas fa-flag nav-icon"></i>
							<p>Campanhas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('195.01') ?> href="<?= base_url('crm/eventos') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Eventos") ? 'active' : '' ?>">
							<i class="fas fa-calendar-check nav-icon"></i>
							<p>Eventos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('194.01') ?> href="<?= base_url('crm/estrategias') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\Estrategias") ? 'active' : '' ?>">
							<i class="fas fa-route nav-icon"></i>
							<p>Estratégias</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Configurações do CRM -->
			<?php $menu_open = in_array($controller, ["\App\Controllers\Crm\StatusOportunidades"]); ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-cogs"></i>
					<p>
						Configurações
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('1049.01') ?> href="<?= base_url('crm/status_oportunidades') ?>" class="nav-link <?= ($controller == "\App\Controllers\Crm\StatusOportunidades") ? 'active' : '' ?>">
							<i class="fas fa-tags nav-icon"></i>
							<p>Status de oportunidades</p>
						</a>
					</li>
				</ul>
			</li>

		<?php elseif (session()->get('modulo') == 7): // Gerenciamento de Projetos
		?>
			<!-- Tela Inicial -->
			<li class="nav-item <?= in_array($controller, ["\App\Controllers\Project\ProjectDashboard", "\App\Controllers\Project\Home"]) ? 'menu-open' : '' ?>">
				<a href="<?= base_url('project/home') ?>" class="nav-link <?= in_array($controller, ["\App\Controllers\Project\ProjectDashboard", "\App\Controllers\Project\Home"]) ? 'active' : '' ?>">
					<i class="nav-icon fas fa-home"></i>
					<p>Tela Inicial</p>
				</a>
			</li>

			<!-- Tarefas (1045): minhas, as dos projetos de que participo e o cronograma (Gantt) do projeto -->
			<?php $menu_open = in_array($controller, ["\App\Controllers\Project\Tasks", "\App\Controllers\Project\Schedule"]); ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-tasks"></i>
					<p>
						Tarefas
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('1045.01') ?> href="<?= base_url('project/my_tasks') ?>" class="nav-link <?= $menu_open && service('router')->methodName() == 'minhas' ? 'active' : '' ?>">
							<i class="fas fa-user-check nav-icon"></i>
							<p>Minhas tarefas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1045.01') ?> href="<?= base_url('project/tasks') ?>" class="nav-link <?= $controller == "\App\Controllers\Project\Tasks" && service('router')->methodName() != 'minhas' ? 'active' : '' ?>">
							<i class="fas fa-stream nav-icon"></i>
							<p>Tarefas dos projetos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1045.01') ?> href="<?= base_url('project/schedule') ?>" class="nav-link <?= $controller == "\App\Controllers\Project\Schedule" ? 'active' : '' ?>">
							<i class="fas fa-project-diagram nav-icon"></i>
							<p>Cronograma</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Horas (1046 e 1047): apontamentos, minhas horas, custo/hora, capacidade e carga de trabalho da equipe -->
			<?php $menu_open = in_array($controller, ["\App\Controllers\Project\Timesheet", "\App\Controllers\Project\HourlyCost", "\App\Controllers\Project\Capacity", "\App\Controllers\Project\Workload"]); ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-stopwatch"></i>
					<p>
						Horas
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('1046.01') ?> href="<?= base_url('project/timesheet/week') ?>" class="nav-link <?= $controller == "\App\Controllers\Project\Timesheet" && service('router')->methodName() == 'semana' ? 'active' : '' ?>">
							<i class="fas fa-calendar-week nav-icon"></i>
							<p>Minhas horas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= has_permission('1046.01') || has_permission('1046.02') || has_permission('1046.03') || has_permission('1046.04') ? '' : bloqueio_permissao('1046.01') ?> href="<?= base_url('project/timesheet') ?>" class="nav-link <?= $controller == "\App\Controllers\Project\Timesheet" && service('router')->methodName() != 'semana' ? 'active' : '' ?>">
							<i class="fas fa-list-alt nav-icon"></i>
							<p>Apontamentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1047.01') ?> href="<?= base_url('project/hourly_cost') ?>" class="nav-link <?= $controller == "\App\Controllers\Project\HourlyCost" ? 'active' : '' ?>">
							<i class="fas fa-hand-holding-usd nav-icon"></i>
							<p>Custo/hora da equipe</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1047.01') ?> href="<?= base_url('project/capacity') ?>" class="nav-link <?= $controller == "\App\Controllers\Project\Capacity" ? 'active' : '' ?>">
							<i class="fas fa-user-clock nav-icon"></i>
							<p>Capacidade da equipe</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1047.01') ?> href="<?= base_url('project/workload') ?>" class="nav-link <?= $controller == "\App\Controllers\Project\Workload" ? 'active' : '' ?>">
							<i class="fas fa-th nav-icon"></i>
							<p>Carga de trabalho</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Cadastros -->
			<?php $menu_open = in_array($controller, [
				"\App\Controllers\General\Collaborators",
			]); ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-book-open"></i>
					<p>
						Cadastros
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('003.01') ?> href="<?= base_url('general/collaborators') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Collaborators") ? 'active' : '' ?>">
							<i class="fas fa-user-tie nav-icon"></i>
							<p>Colaboradores</p>
						</a>
					</li>
					<!-- Mesmas telas de Financeiro > Cadastros, pelas rotas project/* (o menu do módulo fica marcado) -->
					<li class="nav-item">
						<a <?= bloqueio_permissao('1023.01') ?> href="<?= base_url('project/projects') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Projects") ? 'active' : '' ?>">
							<i class="fas fa-hard-hat nav-icon"></i>
							<p>Projetos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1033.01') ?> href="<?= base_url('project/project_activities') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\ProjectActivities") ? 'active' : '' ?>">
							<i class="fas fa-tasks nav-icon"></i>
							<p>Atividades</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Consultas (no desktop, menu Projetos > Resumo dos Projetos) -->
			<?php $menu_open = $controller == "\App\Controllers\Project\ProjectsSummary"; ?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-search"></i>
					<p>
						Consultas
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('1023.01') ?> href="<?= base_url('project/projects_summary') ?>" class="nav-link <?= $menu_open ? 'active' : '' ?>">
							<i class="fas fa-table nav-icon"></i>
							<p>Resumo dos projetos (portfólio)</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1023.01') ?> href="<?= base_url('project/project_panel') ?>" class="nav-link <?= ($controller == "\App\Controllers\Project\ProjectPanel") ? 'active' : '' ?>">
							<i class="fas fa-chart-line nav-icon"></i>
							<p>Painel do projeto</p>
						</a>
					</li>
				</ul>
			</li>

		<?php elseif (session()->get('modulo') == 4): // CONTÁBIL E ESCRITA
		?>
			<?php
			// Menu do desktop (u_menucontabil), na mesma ordem. Item com rota abre a tela do SAX Web (as de outros módulos
			// abrem a mesma tela); sem rota ainda só existe no desktop: aparece com a marca "desktop" e o clique avisa onde fica.
			// Itens ocultos no desktop (Dashboard gerencial, Parâmetros para integração, Recalcular saldos, EBS, Ledger,
			// Multifiltros, Domínio) e o "Novo cadastro de cliente" (é o botão Novo de Clientes) ficam de fora.
			// Item: [título, ícone, rota, permissão, controller, método]
			$menu_contabil = [
				['Movimentações de clientes', 'fa-user-friends', [
					['Clientes', 'fa-users', 'general/clients', '001.01', '\App\Controllers\General\Clients', 'index'],
					['Redes e grupos', 'fa-sitemap', 'general/group_mesh', '351.01', '\App\Controllers\General\Group_mesh'],
					['Regiões', 'fa-map', 'general/regions', '347.01', '\App\Controllers\General\Regions'],
					['Sub-regiões', 'fa-map-marked', 'general/subregions', '348.01', '\App\Controllers\General\Subregions'],
					['Atividades e profissões', 'fa-briefcase', 'general/activities', '005.01', '\App\Controllers\General\Activities'],
					['Aniversariantes', 'fa-birthday-cake', 'general/birthdays', '070.01', '\App\Controllers\General\Birthdays'],
					['Alterações dinâmicas', 'fa-random', 'general/clients_bulk', '1012.01', '\App\Controllers\General\Clients_bulk'],
				]],
				['Cadastros', 'fa-book-open', [
					['Colaboradores', 'fa-user-tie', 'general/collaborators', '003.01', '\App\Controllers\General\Collaborators'],
					['Plano contábil', 'fa-list-ol', 'accounting/accounting_plan', '064.01', '\App\Controllers\Accounting\Accounting_plan'],
					['Centros de custo', 'fa-project-diagram', 'financial/costs_center', '146.01', '\App\Controllers\Financial\Costs_center'],
					['Transações', 'fa-exchange-alt', 'general/transactions', '035.01', '\App\Controllers\General\Transactions'],
					['Séries', 'fa-hashtag', 'general/series', '037.01', '\App\Controllers\General\Series'],
					['Plano contábil Receita Federal', 'fa-list-ol', 'accounting/referential_plan', '064.01', '\App\Controllers\Accounting\Referential_plan'],
				]],
				['Inventário', 'fa-boxes', [
					['Inventários', 'fa-clipboard-list', 'accounting/inventories', '096.01', '\App\Controllers\Accounting\Inventories'],
					['Correção inventário SPED', 'fa-tools', 'accounting/inventory_corrections', '096.01', '\App\Controllers\Accounting\Inventory_corrections'],
				]],
				['Contabilidade', 'fa-calculator', [
					['Competências', 'fa-calendar-alt', 'accounting/competences', '163.01', '\App\Controllers\Accounting\Competences'],
					['Lote de lançamentos', 'fa-layer-group', 'accounting/lots', '164.01', '\App\Controllers\Accounting\Lots'],
					['Lançamentos contábeis', 'fa-search-dollar', 'accounting/entries', '164.01', '\App\Controllers\Accounting\Entries'],
					['Histórico contábil', 'fa-comment-alt', 'accounting/histories', '172.01', '\App\Controllers\Accounting\Histories'],
					['Relatório razão', 'fa-file-alt', 'accounting/ledger', '166.01', '\App\Controllers\Accounting\Ledger'],
					['Relatório diário', 'fa-file-alt', 'accounting/journal', '165.01', '\App\Controllers\Accounting\Journal'],
					['Balancete', 'fa-balance-scale', 'accounting/trial_balance', '167.01', '\App\Controllers\Accounting\Trial_balance'],
					['Previsão e realização', 'fa-chart-line', 'accounting/forecast_actual', '169.02', '\App\Controllers\Accounting\Forecast_actual'],
					['Previsão e realização trimestral', 'fa-calendar-alt', 'accounting/forecast_actual_quarterly', '169.02', '\App\Controllers\Accounting\Forecast_actual_quarterly'],
					['Linhas do demonstrativo anual', 'fa-stream', 'accounting/annual_statement_lines', '169.03', '\App\Controllers\Accounting\Annual_statement_lines'],
					['Demonstrativo anual', 'fa-file-alt', 'accounting/annual_statement', '169.02', '\App\Controllers\Accounting\Annual_statement'],
					['Planejamento e realização em publicidade', 'fa-bullhorn', 'accounting/advertising_fund', '169.02', '\App\Controllers\Accounting\Advertising_fund'],
					['Taxa de inadimplência', 'fa-percent', 'accounting/delinquency_rate', '169.02', '\App\Controllers\Accounting\Delinquency_rate'],
					['Blocos do resumo do balancete', 'fa-list', 'accounting/trial_balance_blocks', '167.03', '\App\Controllers\Accounting\Trial_balance_blocks'],
					['Resumo do balancete', 'fa-file-alt', 'accounting/trial_balance_summary', '167.02', '\App\Controllers\Accounting\Trial_balance_summary'],
					['Condomínio e publicidade a receber', 'fa-file-invoice-dollar'],
				]],
				['Livro fiscal', 'fa-book', [
					['Termos abertura/encerramento', 'fa-file-signature', 'accounting/fiscal_book_term', '067.01', '\App\Controllers\Accounting\Fiscal_book_term'],
					['Registros de entrada', 'fa-sign-in-alt', 'accounting/fiscal_book/entradas', '069.01', '\App\Controllers\Accounting\Fiscal_book', 'entradas'],
					['Registros de saída', 'fa-sign-out-alt', 'accounting/fiscal_book/saidas', '097.01', '\App\Controllers\Accounting\Fiscal_book', 'saidas'],
				]],
				['SPED', 'fa-file-code', [
					['Gerar SPED Fiscal', 'fa-file-export', 'accounting/sped_fiscal', '383.01', '\App\Controllers\Accounting\Sped_fiscal'],
					['Gerar SPED Contribuições', 'fa-file-export'],
					['Espelho fiscal', 'fa-clone', 'accounting/tax_mirror', '382.01', '\App\Controllers\Accounting\Tax_mirror'],
					['Créditos de ICMS, ICMS ST e IPI', 'fa-hand-holding-usd', 'accounting/sped_credits', '692.01', '\App\Controllers\Accounting\Sped_credits'],
					['Indicador de benefício', 'fa-tags', 'accounting/sped_benefits', '692.01', '\App\Controllers\Accounting\Sped_benefits'],
					['CIAP', 'fa-industry', 'accounting/ciap', '398.01', '\App\Controllers\Accounting\Ciap'],
					['Consulta DIME', 'fa-search'],
				]],
				['Exportação', 'fa-file-export', [
					['ADE COFIS 25/2010', 'fa-file-export'],
					['ISS Fácil', 'fa-file-export'],
					['Gerar Sintegra', 'fa-file-export'],
					['NF-S 21/22 (Comunicação e Telecomunicação)', 'fa-file-export'],
					['Cordilheira', 'fa-file-export'],
					['Notas de produtor rural', 'fa-tractor'],
				]],
				['Documentos', 'fa-file-alt', [
					['Declaração simples', 'fa-file-alt'],
				]],
				['ECF', 'fa-cash-register', [
					['Testes ECF', 'fa-vial'],
				]],
				['Utilitários', 'fa-tools', [
					['Renumerar plano financeiro', 'fa-sort-numeric-down'],
				]],
				['Relatórios gerenciais', 'fa-chart-bar', [
					['Faturamento detalhado', 'fa-file-alt'],
					['Apuração do ICMS', 'fa-file-alt', 'accounting/icms_assessment', '313.01', '\App\Controllers\Accounting\Icms_assessment'],
					['Apuração do NCM', 'fa-file-alt', 'accounting/ncm_assessment', '1050.01', '\App\Controllers\Accounting\Ncm_assessment'],
					['Apuração do PIS/PASEP e da COFINS', 'fa-file-alt', 'accounting/pis_cofins_assessment', '1051.01', '\App\Controllers\Accounting\Pis_cofins_assessment'],
					['Créditos de CBS/IBS', 'fa-percentage', 'accounting/ibs_cbs_credits', '1052.01', '\App\Controllers\Accounting\Ibs_cbs_credits'],
					['Débitos de CBS', 'fa-file-invoice-dollar', 'accounting/cbs_debits', '1060.01', '\App\Controllers\Accounting\Cbs_debits'],
					['Pagamentos de CBS', 'fa-receipt', 'accounting/cbs_payments', '1063.01', '\App\Controllers\Accounting\Cbs_payments'],
					['Painel da CBS', 'fa-traffic-light', 'accounting/cbs_panel', '1064.01', '\App\Controllers\Accounting\Cbs_panel'],
					['Posição do estoque inventariado', 'fa-file-alt', 'accounting/inventory_position', '096.05', '\App\Controllers\Accounting\Inventory_position'],
					['Movimentação de produtos do inventário', 'fa-file-alt', 'accounting/inventory_movement', '096.05', '\App\Controllers\Accounting\Inventory_movement'],
				]],
				['Parâmetros gerais', 'fa-sliders-h', [
					['Relatório previsão contábil', 'fa-file-alt'],
					['Configurar declaração simples', 'fa-cog'],
					['Configurar cores do sistema', 'fa-palette'],
				]],
			];
			$item_ativo_contabil = static fn (array $item): bool => isset($item[4]) && $controller == $item[4] && (!isset($item[5]) || $method == $item[5]);
			foreach ($menu_contabil as [$grupo, $icone_grupo, $itens]):
				$menu_open = (bool) array_filter($itens, $item_ativo_contabil);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas <?= $icone_grupo ?>"></i>
					<p>
						<?= $grupo ?>
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<?php foreach ($itens as $item): ?>
						<li class="nav-item">
							<?php if (isset($item[2])): ?>
								<a <?= bloqueio_permissao($item[3]) ?> href="<?= base_url($item[2]) ?>" class="nav-link <?= $item_ativo_contabil($item) ? 'active' : '' ?>">
									<i class="fas <?= $item[1] ?> nav-icon"></i>
									<p><?= $item[0] ?></p>
								</a>
							<?php else: ?>
								<a href="#" class="nav-link so-desktop" data-so-desktop="<?= esc('Contábil e Escrita > ' . $grupo . ' > ' . $item[0], 'attr') ?>">
									<i class="fas <?= $item[1] ?> nav-icon"></i>
									<p><?= $item[0] ?> <span class="badge badge-secondary right">desktop</span></p>
								</a>
							<?php endif; ?>
						</li>
					<?php endforeach; ?>
				</ul>
			</li>
			<?php endforeach; ?>

		<?php elseif (session()->get('modulo') == 8): // IMOBILIÁRIA
		?>
			<?php
			// Menu do desktop (u_menuimobiliaria), na mesma ordem. Item com rota abre a tela do SAX Web;
			// sem rota ainda só existe no desktop: aparece com a marca "desktop" e o clique avisa onde fica.
			// Itens ocultos no desktop (Sub-box, Valores dos índices, Provisão de aluguéis, Corretor de arquivos) ficam de fora.
			// Item: [título, ícone, rota, permissão, controller, método]
			$menu_imobiliaria = [
				['Movimentações de clientes', 'fa-user-friends', [
					['Locatários (clientes)', 'fa-users', 'general/clients', '001.01', '\App\Controllers\General\Clients', 'index'],
				]],
				['Movimentações de fornecedores', 'fa-truck', [
					['Proprietários (fornecedores)', 'fa-user-tie', 'general/providers', '002.01', '\App\Controllers\General\Providers'],
				]],
				['Cadastros', 'fa-book-open', [
					['Tipos de administração', 'fa-key', 'realty/administration_types', '444.01', '\App\Controllers\Realty\Administration_types'],
					['Imóveis', 'fa-building', 'realty/properties', '445.01|704.01', '\App\Controllers\Realty\Properties'],
					['Ramos de atividade', 'fa-tags', 'realty/activity_branches', '446.01', '\App\Controllers\Realty\Activity_branches'],
					['Tabela do imposto de renda - pessoa física', 'fa-table', 'realty/income_tax_tables', '447.01', '\App\Controllers\Realty\Income_tax_tables'],
					['Índice financeiro', 'fa-percent'],
					['Tabela de isenção e redução do IR', 'fa-table', 'realty/income_tax_reductions', '447.01', '\App\Controllers\Realty\Income_tax_reductions'],
				]],
				['Contratos de administração', 'fa-file-signature', [
					['Lista de contratos de administração', 'fa-list', 'realty/administration_contracts', '448.01', '\App\Controllers\Realty\Administration_contracts'],
					['Lançamentos extras do proprietário', 'fa-plus-circle', 'realty/administration_extras', '450.01', '\App\Controllers\Realty\Administration_extras'],
				]],
				['Contratos de locação', 'fa-file-contract', [
					['Lista de locações', 'fa-list', 'realty/leases', '449.01', '\App\Controllers\Realty\Leases'],
					['Lançamentos extras da locação', 'fa-plus-circle', 'realty/lease_extras', '451.01', '\App\Controllers\Realty\Lease_extras'],
					['Faturamento de loja', 'fa-store', 'realty/store_billings', '452.01', '\App\Controllers\Realty\Store_billings'],
					['Contratos de locação vencidos', 'fa-calendar-times', 'realty/expired_leases', '453.01', '\App\Controllers\Realty\Expired_leases'],
					['Reajuste anual de aluguel', 'fa-chart-line', 'realty/rent_adjustments', '454.01', '\App\Controllers\Realty\Rent_adjustments'],
				]],
				['Ordens de faturamento', 'fa-file-invoice-dollar', [
					['Aluguéis', 'fa-home', 'realty/lease_orders', '455.01', '\App\Controllers\Realty\Lease_orders'],
					['Repasse', 'fa-exchange-alt', 'realty/transfer_orders', '456.01', '\App\Controllers\Realty\Transfer_orders'],
				]],
				['Recibos', 'fa-receipt', [
					['Consulta recibos do proprietário', 'fa-search', 'realty/owner_receipts', '457.01', '\App\Controllers\Realty\Owner_receipts'],
					['Relatório recibo do proprietário', 'fa-print', 'realty/owner_receipt_report', '457.01', '\App\Controllers\Realty\Owner_receipt_report'],
				]],
				['Relatórios gerenciais', 'fa-chart-bar', [
					['Recebimentos por imóvel', 'fa-file-alt', 'realty/property_receipts', '457.01', '\App\Controllers\Realty\Property_receipts'],
					['Movimento de aluguel por período', 'fa-file-alt', 'realty/rent_movement', '457.01', '\App\Controllers\Realty\Rent_movement'],
					['Repasse personalizado', 'fa-file-invoice-dollar', 'realty/custom_transfers', '457.01', '\App\Controllers\Realty\Custom_transfers'],
				]],
				['Imposto de renda', 'fa-landmark', [
					['Consulta imposto de renda', 'fa-search-dollar', 'realty/income_tax_orders', '458.01', '\App\Controllers\Realty\Income_tax_orders'],
					['Consulta Dimob', 'fa-search', 'realty/dimob', '461.01', '\App\Controllers\Realty\Dimob'],
					['Dimob', 'fa-file-export', 'realty/dimob_file', '461.01', '\App\Controllers\Realty\Dimob_file'],
					['Informe de rendimentos', 'fa-file-invoice', 'realty/income_reports', '462.01', '\App\Controllers\Realty\Income_reports'],
				]],
				['Parâmetros gerais', 'fa-sliders-h', [
					['Parâmetros gerais', 'fa-cog', 'realty/general_parameters', '460.01', '\App\Controllers\Realty\General_parameters'],
				]],
				['Auditoria', 'fa-clipboard-check', [
					['Histórico de locações', 'fa-user-check', 'realty/lease_history', '459.01', '\App\Controllers\Realty\Lease_history'],
				]],
			];
			$item_ativo = static fn (array $item): bool => isset($item[4]) && $controller == $item[4] && (!isset($item[5]) || $method == $item[5]);
			foreach ($menu_imobiliaria as [$grupo, $icone_grupo, $itens]):
				$menu_open = (bool) array_filter($itens, $item_ativo);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas <?= $icone_grupo ?>"></i>
					<p>
						<?= $grupo ?>
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<?php foreach ($itens as $item): ?>
						<li class="nav-item">
							<?php if (isset($item[2])): ?>
								<a <?= bloqueio_permissao($item[3]) ?> href="<?= base_url($item[2]) ?>" class="nav-link <?= $item_ativo($item) ? 'active' : '' ?>">
									<i class="fas <?= $item[1] ?> nav-icon"></i>
									<p><?= $item[0] ?></p>
								</a>
							<?php else: ?>
								<a href="#" class="nav-link so-desktop" data-so-desktop="<?= esc('Imobiliária > ' . $grupo . ' > ' . $item[0], 'attr') ?>">
									<i class="fas <?= $item[1] ?> nav-icon"></i>
									<p><?= $item[0] ?> <span class="badge badge-secondary right">desktop</span></p>
								</a>
							<?php endif; ?>
						</li>
					<?php endforeach; ?>
				</ul>
			</li>
			<?php endforeach; ?>

		<?php elseif (session()->get('modulo') == 10): // EDITORA
		?>
			<?php
			// Menu do desktop (u_menueditora), na mesma ordem. Item com rota abre a tela do SAX Web (as de outros módulos
			// abrem a mesma tela); sem rota ainda só existe no desktop: aparece com a marca "desktop" e o clique avisa onde fica.
			// Itens ocultos no desktop (Dashboard gerencial, Planos de assinatura) ficam de fora.
			// Item: [título, ícone, rota, permissão, controller, método]
			$menu_editora = [
				['Clientes', 'fa-user-friends', [
					['Clientes', 'fa-users', 'general/clients', '001.01', '\App\Controllers\General\Clients', 'index'],
					['Redes e grupos', 'fa-sitemap', 'general/group_mesh', '351.01', '\App\Controllers\General\Group_mesh'],
					['Regiões', 'fa-map', 'general/regions', '347.01', '\App\Controllers\General\Regions'],
					['Sub-regiões', 'fa-map-marked', 'general/subregions', '348.01', '\App\Controllers\General\Subregions'],
					['Atividades e profissões', 'fa-briefcase', 'general/activities', '005.01', '\App\Controllers\General\Activities'],
					['Aniversariantes', 'fa-birthday-cake', 'general/birthdays', '070.01', '\App\Controllers\General\Birthdays'],
					['Alterações dinâmicas', 'fa-edit', 'general/clients_bulk', '1012.01', '\App\Controllers\General\Clients_bulk'],
				]],
				['Cadastro', 'fa-book-open', [
					['Produtos', 'fa-box', 'general/products', '009.01', '\App\Controllers\General\Products'],
					['Tipos de periódico', 'fa-tags', 'general/periodical_types', '401.01', '\App\Controllers\General\Periodical_types'],
					['Periodicidades', 'fa-calendar-alt', 'general/periodicities', '402.01', '\App\Controllers\General\Periodicities'],
					['Periódicos', 'fa-newspaper', 'general/periodicals', '403.01', '\App\Controllers\General\Periodicals'],
					['Edições', 'fa-layer-group'],
					['Mídias', 'fa-photo-video', 'general/periodical_media', '404.01', '\App\Controllers\General\Periodical_media'],
					['Condição de parcelamento', 'fa-money-check'],
					['Lotes de envio', 'fa-shipping-fast'],
					['Pendências de envio e faturamento', 'fa-tasks'],
					['Especialidades', 'fa-graduation-cap', 'editora/specialties', '423.01', '\App\Controllers\Editora\Specialties'],
					['Projetos', 'fa-project-diagram', 'financial/projects', '1023.01', '\App\Controllers\Financial\Projects'],
				]],
				['Vendas', 'fa-shopping-cart', [
					['Contrato', 'fa-file-signature', 'editora/contracts', '017.01|019.01', '\App\Controllers\Editora\Contracts'],
					['Orçamento', 'fa-file-alt', 'general/quotes', '017.03', '\App\Controllers\General\Quotes'],
					['Pedido', 'fa-file-invoice', 'general/sales', '019.03', '\App\Controllers\General\Sales'],
				]],
				['Custos e preços', 'fa-dollar-sign', [
					['Tabelas de preços', 'fa-table', 'purchase/price_tables', '024.01', '\App\Controllers\Purchase\Price_tables'],
				]],
				['Direitos autorais', 'fa-copyright', [
					['Apuração de direitos autorais', 'fa-calculator', 'editora/copyright_calculations', '475.01', '\App\Controllers\Editora\Copyright_calculations'],
					['Comissão de direitos autorais', 'fa-percent', 'editora/copyright_commissions', '476.01', '\App\Controllers\Editora\Copyright_commissions'],
				]],
				['Relatórios', 'fa-chart-bar', [
					['Relatórios de contrato', 'fa-file-alt', 'editora/contract_reports', '017.08', '\App\Controllers\Editora\Contract_reports'],
					['Exportar contratos', 'fa-file-export', 'editora/contract_export', '017.64', '\App\Controllers\Editora\Contract_export'],
				]],
				['Parâmetros', 'fa-sliders-h', [
					['Parâmetros gerais', 'fa-cog', 'editora/parameters', '460.01', '\App\Controllers\Editora\Parameters'],
				]],
			];
			$item_ativo = static fn (array $item): bool => isset($item[4]) && $controller == $item[4] && (!isset($item[5]) || $method == $item[5]);
			foreach ($menu_editora as [$grupo, $icone_grupo, $itens]):
				$menu_open = (bool) array_filter($itens, $item_ativo);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas <?= $icone_grupo ?>"></i>
					<p>
						<?= $grupo ?>
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<?php foreach ($itens as $item): ?>
						<li class="nav-item">
							<?php if (isset($item[2])): ?>
								<a <?= bloqueio_permissao($item[3]) ?> href="<?= base_url($item[2]) ?>" class="nav-link <?= $item_ativo($item) ? 'active' : '' ?>">
									<i class="fas <?= $item[1] ?> nav-icon"></i>
									<p><?= $item[0] ?></p>
								</a>
							<?php else: ?>
								<a href="#" class="nav-link so-desktop" data-so-desktop="<?= esc('Editora > ' . $grupo . ' > ' . $item[0], 'attr') ?>">
									<i class="fas <?= $item[1] ?> nav-icon"></i>
									<p><?= $item[0] ?> <span class="badge badge-secondary right">desktop</span></p>
								</a>
							<?php endif; ?>
						</li>
					<?php endforeach; ?>
				</ul>
			</li>
			<?php endforeach; ?>

		<?php elseif (session()->get('modulo') == \App\Libraries\MapaTelas::SHOPPING): // SHOPPING (só com o módulo liberado: modulo_shopping())
		?>
			<?php
			// Menu do desktop (u_menushopping), na mesma ordem. Item com rota abre a tela do SAX Web (as de outros módulos
			// abrem a mesma tela); sem rota ainda só existe no desktop: aparece com a marca "desktop" e o clique avisa onde fica.
			// Item: [título, ícone, rota, permissão, controller, método]
			$menu_shopping = [
				['Movimentações de clientes', 'fa-user-friends', [
					['Clientes', 'fa-users', 'general/clients', '001.01', '\App\Controllers\General\Clients', 'index'],
					['Redes e grupos', 'fa-sitemap', 'general/group_mesh', '351.01', '\App\Controllers\General\Group_mesh'],
					['Regiões', 'fa-map', 'general/regions', '347.01', '\App\Controllers\General\Regions'],
					['Sub-regiões', 'fa-map-marked', 'general/subregions', '348.01', '\App\Controllers\General\Subregions'],
					['Atividades e profissões', 'fa-briefcase', 'general/activities', '005.01', '\App\Controllers\General\Activities'],
					['Aniversariantes', 'fa-birthday-cake', 'general/birthdays', '070.01', '\App\Controllers\General\Birthdays'],
					['Alterações dinâmicas', 'fa-edit', 'general/clients_bulk', '1012.01', '\App\Controllers\General\Clients_bulk'],
				]],
				['Cadastros', 'fa-book-open', [
					['Proprietários (fornecedores)', 'fa-user-tie', 'general/providers', '002.01', '\App\Controllers\General\Providers'],
					['Plano financeiro', 'fa-list-alt', 'financial/financial_plan', '064.01', '\App\Controllers\Financial\Financial_plan'],
				]],
				['Boxes', 'fa-store', [
					['Boxes', 'fa-store-alt', 'realty/properties', '445.01|704.01', '\App\Controllers\Realty\Properties'],
					['Histórico de boxes', 'fa-history', 'realty/box_history', '705.01', '\App\Controllers\Realty\Box_history'],
				]],
				['Locações', 'fa-file-contract', [
					['Lista de locações', 'fa-list', 'realty/shopping_leases', '706.01', '\App\Controllers\Realty\Shopping_leases'],
				]],
				['Faturamento', 'fa-file-invoice-dollar', [
					['Extras', 'fa-plus-circle', 'realty/shopping_extras', '179.01', '\App\Controllers\Realty\Shopping_extras'],
					['Ordens de faturamento', 'fa-file-invoice', 'realty/shopping_billing_orders', '707.01', '\App\Controllers\Realty\Shopping_billing_orders'],
					['Ordens de chamada de capital', 'fa-hand-holding-usd', 'realty/shopping_capital_calls', '719.01', '\App\Controllers\Realty\Shopping_capital_calls'],
				]],
				['Previsto e realizado', 'fa-chart-line', [
					['Cenários', 'fa-layer-group', 'financial/scenarios', '168.01', '\App\Controllers\Financial\Scenarios'],
					['Previsto x realizado', 'fa-balance-scale', 'financial/planned_actual', '169.02|170.01', '\App\Controllers\Financial\Planned_actual'],
				]],
			];
			$item_ativo = static fn (array $item): bool => isset($item[4]) && $controller == $item[4] && (!isset($item[5]) || $method == $item[5]);
			foreach ($menu_shopping as [$grupo, $icone_grupo, $itens]):
				$menu_open = (bool) array_filter($itens, $item_ativo);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas <?= $icone_grupo ?>"></i>
					<p>
						<?= $grupo ?>
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<?php foreach ($itens as $item): ?>
						<li class="nav-item">
							<?php if (isset($item[2])): ?>
								<a <?= bloqueio_permissao($item[3]) ?> href="<?= base_url($item[2]) ?>" class="nav-link <?= $item_ativo($item) ? 'active' : '' ?>">
									<i class="fas <?= $item[1] ?> nav-icon"></i>
									<p><?= $item[0] ?></p>
								</a>
							<?php else: ?>
								<a href="#" class="nav-link so-desktop" data-so-desktop="<?= esc('Shopping > ' . $grupo . ' > ' . $item[0], 'attr') ?>">
									<i class="fas <?= $item[1] ?> nav-icon"></i>
									<p><?= $item[0] ?> <span class="badge badge-secondary right">desktop</span></p>
								</a>
							<?php endif; ?>
						</li>
					<?php endforeach; ?>
				</ul>
			</li>
			<?php endforeach; ?>

		<?php elseif (session()->get('modulo') == 9): // PPCP
		?>
			<!-- Tela Inicial -->
			<li class="nav-item <?= ($controller == "\App\Controllers\Ppcp\Dashboard") ? 'menu-open' : '' ?>">
				<a href="<?= base_url('ppcp/home') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\Dashboard") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-home"></i>
					<p>Tela Inicial</p>
				</a>
			</li>

			<!-- Ordens de produção -->
			<?php $relatorio_ordens = $controller == "\App\Controllers\Ppcp\ProductionOrders" && service('request')->getGet('periodo') === 'mes'; ?>
			<li class="nav-item <?= ($controller == "\App\Controllers\Ppcp\ProductionOrders") ? 'menu-open' : '' ?>">
				<a <?= bloqueio_permissao('424.01') ?> href="<?= base_url('ppcp/production_orders') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\ProductionOrders" && !$relatorio_ordens) ? 'active' : '' ?>">
					<i class="fas fa-clipboard-list nav-icon"></i>
					<p>Ordens de produção</p>
				</a>
			</li>

			<!-- Relatório de ordens: a listagem no mês atual, com todas as situações (Exportar > Relatório por período) -->
			<li class="nav-item">
				<a <?= bloqueio_permissao('424.04') ?> href="<?= base_url('ppcp/production_orders') ?>?periodo=mes" class="nav-link <?= $relatorio_ordens ? 'active' : '' ?>">
					<i class="fas fa-file-alt nav-icon"></i>
					<p>Relatório de ordens</p>
				</a>
			</li>

			<!-- Ajuste de empenho (1038): abre a busca de OP e a tela do empenho da ordem escolhida -->
			<li class="nav-item">
				<a <?= bloqueio_permissao('1038.01') ?> href="<?= base_url('ppcp/production_orders/empenho') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\AllocationAdjustment") ? 'active' : '' ?>">
					<i class="fas fa-balance-scale nav-icon"></i>
					<p>Ajuste de empenho</p>
				</a>
			</li>

			<!-- Operações/Apontamentos (visões Lista e Kanban) -->
			<li class="nav-item <?= ($controller == "\App\Controllers\Ppcp\OperationsPanel") ? 'menu-open' : '' ?>">
				<a <?= bloqueio_permissao('400.01') ?> href="<?= base_url('ppcp/operations_panel') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\OperationsPanel") ? 'active' : '' ?>">
					<i class="fas fa-th-large nav-icon"></i>
					<p>Operações/Apontamentos</p>
				</a>
			</li>

			<!-- Apontamento direto -->
			<li class="nav-item <?= ($controller == "\App\Controllers\Ppcp\OperationAppointment") ? 'menu-open' : '' ?>">
				<a <?= bloqueio_permissao('400.01') ?> href="<?= base_url('ppcp/operation_appointment') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\OperationAppointment") ? 'active' : '' ?>">
					<i class="fas fa-stopwatch nav-icon"></i>
					<p>Apontamento direto</p>
				</a>
			</li>

			<!-- Etiquetas das operações -->
			<li class="nav-item <?= ($controller == "\App\Controllers\Ppcp\OperationLabels") ? 'menu-open' : '' ?>">
				<a <?= bloqueio_permissao('400.08') ?> href="<?= base_url('ppcp/operation_labels') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\OperationLabels") ? 'active' : '' ?>">
					<i class="fas fa-tags nav-icon"></i>
					<p>Etiquetas</p>
				</a>
			</li>
			<?php if (empresa_recurso('previsao_carregamento')): ?>
			<li class="nav-item">
				<a <?= bloqueio_permissao('1028.01') ?> href="<?= base_url('ppcp/loading_forecast') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\LoadingForecast") ? 'active' : '' ?>">
					<i class="fas fa-truck-loading nav-icon"></i>
					<p>Previsão de carregamento</p>
				</a>
			</li>
			<?php endif ?>

			<!-- Retrabalhos (1048): registro, custos e análise -->
			<?php $menu_retrabalhos_open = $controller == "\App\Controllers\Ppcp\Reworks"; ?>
			<li class="nav-item <?= $menu_retrabalhos_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_retrabalhos_open ? 'active' : '' ?>">
					<i class="fas fa-redo-alt nav-icon"></i>
					<p>
						Retrabalhos
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('1048.01') ?> href="<?= base_url('ppcp/reworks') ?>" class="nav-link <?= $menu_retrabalhos_open && $method != 'analysis' ? 'active' : '' ?>">
							<i class="far fa-circle nav-icon"></i>
							<p>Registros</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1048.05') ?> href="<?= base_url('ppcp/reworks/analysis') ?>" class="nav-link <?= $menu_retrabalhos_open && $method == 'analysis' ? 'active' : '' ?>">
							<i class="far fa-circle nav-icon"></i>
							<p>Análise</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Cadastros -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\General\Collaborators",
				"\App\Controllers\Ppcp\StructureImporter",
				"\App\Controllers\Ppcp\OpGenerator",
				"\App\Controllers\Ppcp\Routings",
				"\App\Controllers\Ppcp\Cadastros",
				"\App\Controllers\General\Grades",
				"\App\Controllers\General\Grade_characteristics",
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-book-open"></i>
					<p>
						Cadastros
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('003.01') ?> href="<?= base_url('general/collaborators') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Collaborators") ? 'active' : '' ?>">
							<i class="fas fa-user-tie nav-icon"></i>
							<p>Colaboradores</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('424.02') ?> href="<?= base_url('ppcp/structure_importer') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\StructureImporter") ? 'active' : '' ?>">
							<i class="fas fa-file-import nav-icon"></i>
							<p>Importador de Estruturas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('424.02') ?> href="<?= base_url('ppcp/op_generator') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\OpGenerator") ? 'active' : '' ?>">
							<i class="fas fa-industry nav-icon"></i>
							<p>Gerador de OPs</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1007.01') ?> href="<?= base_url('ppcp/routings') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\Routings") ? 'active' : '' ?>">
							<i class="fas fa-route nav-icon"></i>
							<p>Roteiros de produção</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('300.01') ?> href="<?= base_url('general/grades') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Grades") ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Grades</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('057.01') ?> href="<?= base_url('general/grade_characteristics') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Grade_characteristics") ? 'active' : '' ?>">
							<i class="fas fa-swatchbook nav-icon"></i>
							<p>Características de grade</p>
						</a>
					</li>
					<?php // Cadastros auxiliares (App\Controllers\Ppcp\Cadastros::CADASTROS)
					foreach (\App\Controllers\Ppcp\Cadastros::CADASTROS as $chaveCadastro => $cad):
						$cadAtivo = $controller == "\App\Controllers\Ppcp\Cadastros" && (service('router')->params()[0] ?? '') === $chaveCadastro; ?>
						<li class="nav-item">
							<a <?= bloqueio_permissao($cad['item'] . '.01') ?> href="<?= base_url('ppcp/cadastros/' . $chaveCadastro) ?>" class="nav-link <?= $cadAtivo ? 'active' : '' ?>">
								<i class="fas <?= $cad['icone'] ?> nav-icon"></i>
								<p><?= esc($cad['titulo']) ?></p>
							</a>
						</li>
					<?php endforeach ?>
				</ul>
			</li>

		<?php elseif (session()->get('modulo') == 11): // PARAMETROS 
		?>
			<!-- Parâmetros -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\Param\Companies",
				"\App\Controllers\Param\UserLog",
				"\App\Controllers\Param\Print_events",
				"\App\Controllers\Param\Cost_events",
				"\App\Controllers\Param\Logged_users",
				"\App\Controllers\Param\Sales_ranking_settings",
				"\App\Controllers\Param\Company_groups",
				"\App\Controllers\Param\Company_activation",
				"\App\Controllers\Param\Mirror_tables",
				"\App\Controllers\Param\Label_models",
				"\App\Controllers\Param\Declaration_text",
				"\App\Controllers\Param\Receipt_text",
				"\App\Controllers\Param\Fiscal_term_text",
				"\App\Controllers\Param\Payslip_text",
				"\App\Controllers\Param\Product_index",
				"\App\Controllers\Param\Task_notifications",
				"\App\Controllers\General\Sales_management",
				"\App\Controllers\Param\Mailing_clients",
				"\App\Controllers\Param\Mailing_products",
				"\App\Controllers\Param\Mailing_invoices",
				"\App\Controllers\Param\Mailing_grids",
				"\App\Controllers\Param\Mailing_vehicles",
				"\App\Controllers\Param\Mailing_orders",
				"\App\Controllers\Param\Mailing_lots",
				"\App\Controllers\Param\Document_models",
				"\App\Controllers\Param\Api_parameters",
				"\App\Controllers\Param\Novidades"
			]) || ($controller == "\App\Controllers\Param\Integracoes" && ($method ?? '') == 'loja');
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="<?= base_url('parametros') ?>" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-tools"></i>
					<p>
						Parâmetros
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('315.01') ?> href="<?= base_url('param/companies') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Companies") ? 'active' : '' ?>">
							<i class="fas fa-building nav-icon"></i>
							<p>Empresas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('315.01') ?> href="<?= base_url('param/company_activation') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Company_activation") ? 'active' : '' ?>">
							<i class="fas fa-sync-alt nav-icon"></i>
							<p>Ativar ou atualizar empresa</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('param/parameters') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Parameters") ? 'active' : '' ?>">
							<i class="fas fa-sliders-h nav-icon"></i>
							<p>Parâmetros do sistema</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('076.01') ?> href="<?= base_url('param/sales_ranking_settings') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Sales_ranking_settings") ? 'active' : '' ?>">
							<i class="fas fa-trophy nav-icon"></i>
							<p>Parâmetros de ranque de vendas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('076.01') ?> href="<?= base_url('param/company_groups') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Company_groups") ? 'active' : '' ?>">
							<i class="fas fa-object-group nav-icon"></i>
							<p>Grupos de produtos por empresa</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('470.01') ?> href="<?= base_url('param/api_parameters') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Api_parameters") ? 'active' : '' ?>">
							<i class="fas fa-key nav-icon"></i>
							<p>Parâmetros da API</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('085.01') ?> href="<?= base_url('param/label_models') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Label_models") ? 'active' : '' ?>">
							<i class="fas fa-tags nav-icon"></i>
							<p>Configurações de etiquetas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('099.01') ?> href="<?= base_url('param/declaration_text') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Declaration_text") ? 'active' : '' ?>">
							<i class="fas fa-file-signature nav-icon"></i>
							<p>Declaração de CSLL e PIS/Pasep</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('326.01') ?> href="<?= base_url('param/receipt_text') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Receipt_text") ? 'active' : '' ?>">
							<i class="fas fa-receipt nav-icon"></i>
							<p>Configuração do recibo</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('334.01') ?> href="<?= base_url('param/fiscal_term_text') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Fiscal_term_text") ? 'active' : '' ?>">
							<i class="fas fa-book nav-icon"></i>
							<p>Termo dos livros fiscais</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('140.01') ?> href="<?= base_url('param/payslip_text') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Payslip_text") ? 'active' : '' ?>">
							<i class="fas fa-money-check-alt nav-icon"></i>
							<p>Configuração do holerite</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('066.01') ?> href="<?= base_url('param/product_index') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Product_index") ? 'active' : '' ?>">
							<i class="fas fa-percentage nav-icon"></i>
							<p>Índice dos produtos indexados</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('412.01') ?> href="<?= base_url('param/task_notifications') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Task_notifications") ? 'active' : '' ?>">
							<i class="fas fa-bell nav-icon"></i>
							<p>Notificação de tarefas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('484.01') ?> href="<?= base_url('general/sales_management/modelos') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sales_management") ? 'active' : '' ?>">
							<i class="fas fa-envelope-open-text nav-icon"></i>
							<p>Configuração de e-mail</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('086.01') ?> href="<?= base_url('param/mailing_clients') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Mailing_clients") ? 'active' : '' ?>">
							<i class="fas fa-address-card nav-icon"></i>
							<p>Mala direta de clientes</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('023.01') ?> href="<?= base_url('param/mailing_products') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Mailing_products") ? 'active' : '' ?>">
							<i class="fas fa-barcode nav-icon"></i>
							<p>Mala direta de produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('112.01') ?> href="<?= base_url('param/mailing_invoices') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Mailing_invoices") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice nav-icon"></i>
							<p>Mala direta de faturamentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('018.01') ?> href="<?= base_url('param/mailing_grids') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Mailing_grids") ? 'active' : '' ?>">
							<i class="fas fa-th nav-icon"></i>
							<p>Mala direta de grades</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('318.01') ?> href="<?= base_url('param/mailing_vehicles') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Mailing_vehicles") ? 'active' : '' ?>">
							<i class="fas fa-car nav-icon"></i>
							<p>Mala direta de veículos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('322.01') ?> href="<?= base_url('param/mailing_orders') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Mailing_orders") ? 'active' : '' ?>">
							<i class="fas fa-shopping-cart nav-icon"></i>
							<p>Mala direta de pedidos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('349.01') ?> href="<?= base_url('param/mailing_lots') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Mailing_lots") ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Mala direta de séries/lotes</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1034.01') ?> href="<?= base_url('param/document_models') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Document_models") ? 'active' : '' ?>">
							<i class="fas fa-file-signature nav-icon"></i>
							<p>Modelos de documentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= \App\Controllers\Param\Novidades::bloqueio() ?> href="<?= base_url('param/novidades') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Novidades") ? 'active' : '' ?>">
							<i class="fas fa-gift nav-icon"></i>
							<p>Novidades</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('065.01') ?> href="<?= base_url('param/user_log') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\UserLog") ? 'active' : '' ?>">
							<i class="fas fa-history nav-icon"></i>
							<p>Log de usuário</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('065.01') ?> href="<?= base_url('param/print_events') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Print_events") ? 'active' : '' ?>">
							<i class="fas fa-print nav-icon"></i>
							<p>Eventos de impressão</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('338.01') ?> href="<?= base_url('param/cost_events') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Cost_events") ? 'active' : '' ?>">
							<i class="fas fa-chart-line nav-icon"></i>
							<p>Eventos de custos e preços</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('065.01') ?> href="<?= base_url('param/logged_users') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Logged_users") ? 'active' : '' ?>">
							<i class="fas fa-users nav-icon"></i>
							<p>Usuários logados</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('715.01') ?> href="<?= base_url('param/mirror_tables') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Mirror_tables") ? 'active' : '' ?>">
							<i class="fas fa-clone nav-icon"></i>
							<p>Atualizar tabelas espelho</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1013.01') ?> href="<?= base_url('param/integracoes/loja') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Integracoes" && ($method ?? '') == 'loja') ? 'active' : '' ?>">
							<i class="fas fa-store nav-icon"></i>
							<p>Loja de integrações</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= \App\Controllers\Param\Integracoes::bloqueioAlguma(['433.108', '433.112', '1014.01']) ?> href="<?= base_url('param/integracoes/pendencias') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Integracoes" && ($method ?? '') == 'pendencias') ? 'active' : '' ?>">
							<i class="fas fa-stream nav-icon"></i>
							<p>Pendências de integração</p>
						</a>
					</li>
				</ul>
			</li>

			<?php
			// Integrações: só as refeitas no SAX Web e ativadas em alguma empresa liberada ao usuário (cache na sessão)
			$integracoesMenu = \App\Controllers\Param\Integracoes::itensMenu();
			?>
			<?php if ($integracoesMenu): ?>
				<?php $menu_open = ($controller == "\App\Controllers\Param\Integracoes" && !in_array($method ?? '', ['loja', 'pendencias'], true)) || $controller == "\App\Controllers\Param\Xkeychat" || $controller == "\App\Controllers\Param\XkeyMarketplace"; ?>
				<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>" id="menu_integracoes">
					<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
						<i class="nav-icon fas fa-plug"></i>
						<p>
							Integrações
							<i class="right fas fa-angle-left"></i>
						</p>
					</a>
					<ul class="nav nav-treeview">
						<?php foreach ($integracoesMenu as $item): ?>
							<li class="nav-item">
								<a <?= \App\Controllers\Param\Integracoes::bloqueioItem($item) ?> href="<?= base_url($item['tela']) ?>" class="nav-link <?= ($menu_open && strpos(current_url(), $item['tela']) !== false && !in_array($method ?? '', ['envios', 'pedidos'], true)) ? 'active' : '' ?>">
									<i class="fas <?= esc($item['icone'], 'attr') ?> nav-icon"></i>
									<p><?= esc($item['nome']) ?></p>
								</a>
							</li>
							<?php if ($item['chave'] === 'plug4market'): ?>
								<!-- Xkey Marketplace: pedidos lidos do marketplace (1014.01) -->
								<li class="nav-item">
									<a <?= bloqueio_permissao('1014.01') ?> href="<?= base_url('param/integracoes/xkey-marketplace/pedidos') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\XkeyMarketplace" && ($method ?? '') == 'pedidos') ? 'active' : '' ?>">
										<i class="fas fa-shopping-bag nav-icon"></i>
										<p>Pedidos do Xkey Marketplace</p>
									</a>
								</li>
							<?php endif ?>
							<?php if ($item['chave'] === 'xkeychat'): ?>
								<!-- XKEYchat: fila e histórico dos envios de WhatsApp (1032.01) -->
								<li class="nav-item">
									<a <?= bloqueio_permissao('1032.01') ?> href="<?= base_url('param/integracoes/xkeychat/envios') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Xkeychat" && ($method ?? '') == 'envios') ? 'active' : '' ?>">
										<i class="fas fa-paper-plane nav-icon"></i>
										<p>Envios do XKEYchat</p>
									</a>
								</li>
							<?php endif ?>
						<?php endforeach ?>
						<!-- Pendências de todas as integrações (também em Parâmetros) -->
						<li class="nav-item">
							<a <?= \App\Controllers\Param\Integracoes::bloqueioAlguma(['433.108', '433.112', '1014.01']) ?> href="<?= base_url('param/integracoes/pendencias') ?>" class="nav-link">
								<i class="fas fa-stream nav-icon"></i>
								<p>Pendências de integração</p>
							</a>
						</li>
					</ul>
				</li>
			<?php endif ?>
		<?php elseif (($moduloInstalado = modulo_instalado_por_id(session()->get('modulo'))) !== null): // MÓDULO CONTRATADO À PARTE (saxweb-modulos)
		?>
			<?= !empty($moduloInstalado['menu']) ? view($moduloInstalado['menu'], ['controller' => $controller ?? '', 'modulo' => $moduloInstalado], ['saveData' => false]) : '' ?>
		<?php endif; ?>

		<?php if (empresa_recurso('planilhas_tagliari')): ?>
			<!-- Tagliari -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\General\TagliariSheets",
				"\App\Controllers\General\Microregions"
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="<?= base_url('general/TagliariSheets') ?>" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon">T</i>
					<p>Tagliari</p>
				</a>
			</li>
		<?php endif; ?>
	</ul>
</nav>
<!-- /.sidebar-menu -->
<script src="<?= base_url() ?>/dist/js/helpers/busca_menu.js?<?= @filemtime(FCPATH . 'dist/js/helpers/busca_menu.js') ?>" defer></script>
