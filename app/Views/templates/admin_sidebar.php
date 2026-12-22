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
	<ul class="nav nav-pills nav-sidebar flex-column nav-child-indent" data-widget="treeview" role="menu" data-accordion="false">
		<!-- Módulo principal -->
		<li class="nav-item <?= ($controller == "\App\Controllers\Modulos") ? 'menu-open' : '' ?>">
			<a href="<?= base_url('modulos') ?>" class="nav-link <?= ($controller == "\App\Controllers\Modulos") ? 'active' : '' ?>">
				<i class="nav-icon fa fa-th"></i>
				<p>Todos os módulos</p>
			</a>
		</li>

		<?php if (session()->get('modulo') == 1): // VENDA 
		?>
			<!-- Tela Inicial -->
			<li class="nav-item <?= in_array($controller, ["\App\Controllers\Sales\Dashboard", "\App\Controllers\Sales\Home"]) ? 'menu-open' : '' ?>">
				<a href="<?= base_url('sales/home') ?>" class="nav-link <?= in_array($controller, ["\App\Controllers\Sales\Dashboard", "\App\Controllers\Sales\Home"]) ? 'active' : '' ?>">
					<i class="nav-icon fas fa-home"></i>
					<p>Tela Inicial</p>
				</a>
			</li>

			<!-- Dashboards Vendas -->
			<?php 
			$menu_open = in_array($controller, [
				"\App\Controllers\Sales\Dashboard_sellers",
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
						<a href="<?= base_url('sales/dashboard_sellers') ?>" <?= bloqueio_permissao('721.01') ?> class="nav-link <?= ($controller == "\App\Controllers\Sales\Dashboard_sellers") ? 'active' : '' ?>">
							<i class="fas fa-users nav-icon"></i>
							<p>Dashboard Vendedores</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Cadastros -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\General\Collaborators",
				"\App\Controllers\General\Order_types",
				"\App\Controllers\General\Os_types",
				"\App\Controllers\General\User_groups",
				"\App\Controllers\General\Providers",
				"\App\Controllers\General\Devices",
				"\App\Controllers\General\Device_model",
				"\App\Controllers\General\Status",
				"\App\Controllers\General\Drivers",
				"\App\Controllers\General\Vehicles_brands",
				"\App\Controllers\General\Vehicle_types",
				"\App\Controllers\General\Vehicles_models",
				"\App\Controllers\General\Vehicles",
				"\App\Controllers\General\Transactions",
				"\App\Controllers\General\Series",
				"\App\Controllers\General\Insurers",
				"\App\Controllers\General\Distribution_centers",
				"\App\Controllers\General\Boxes",
				"\App\Controllers\General\Commission_rules",
				"\App\Controllers\General\Discount_rules",
				"\App\Controllers\General\Sale_block_exceptions",
				"\App\Controllers\General\Sale_block_parameters",
				"\App\Controllers\General\Other_expenses",
				"\App\Controllers\General\Sales_goals",
				"\App\Controllers\General\Localities",
			]) && !($controller == "\App\Controllers\General\Sales_goals" && ($method ?? '') == 'dashboard');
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
					<!-- Fornecedores e Dispositivos -->
					<li class="nav-item">
						<a <?= bloqueio_permissao('002.01') ?> href="<?= base_url('general/providers') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Providers") ? 'active' : '' ?>">
							<i class="fas fa-id-card-alt nav-icon"></i>
							<p>Fornecedores</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/devices') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Devices") ? 'active' : '' ?>">
							<i class="fas fa-mobile-alt nav-icon"></i>
							<p>Dispositivos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/device_model/') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Device_model") ? 'active' : '' ?>">
							<i class="fas fa-mobile nav-icon"></i>
							<p>Modelo de Dispositivos</p>
						</a>
					</li>

					<!-- Configurações -->
					<li class="nav-item">
						<a <?= bloqueio_permissao('1004.01') ?> href="<?= base_url('general/status') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Status") ? 'active' : '' ?>">
							<i class="nav-icon fas fa-grip-horizontal"></i>
							<p>Status</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('488.01') ?> href="<?= base_url('general/os_status_flow') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Os_status_flow") ? 'active' : '' ?>">
							<i class="nav-icon fas fa-project-diagram"></i>
							<p>Status da ordem de serviço</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('432.01') ?> href="<?= base_url('general/order_types') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Order_types") ? 'active' : '' ?>">
							<i class="fa fa-clipboard nav-icon"></i>
							<p>Tipos de pedido</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('058.01') ?> href="<?= base_url('general/os_types') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Os_types") ? 'active' : '' ?>">
							<i class="fas fa-tools nav-icon"></i>
							<p>Tipos de OS</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('360.01') ?> href="<?= base_url('general/commission_rules') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Commission_rules") ? 'active' : '' ?>">
							<i class="fas fa-percent nav-icon"></i>
							<p>Regras de comissão</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('487.01') ?> href="<?= base_url('general/discount_rules') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Discount_rules") ? 'active' : '' ?>">
							<i class="fas fa-tags nav-icon"></i>
							<p>Regras de desconto</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('361.01') ?> href="<?= base_url('general/sale_block_exceptions') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sale_block_exceptions") ? 'active' : '' ?>">
							<i class="fas fa-unlock-alt nav-icon"></i>
							<p>Exceções de bloqueio de vendas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('362.01') ?> href="<?= base_url('general/sale_block_parameters') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sale_block_parameters") ? 'active' : '' ?>">
							<i class="fas fa-user-lock nav-icon"></i>
							<p>Parâmetros de bloqueio de vendas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('353.01') ?> href="<?= base_url('general/other_expenses') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Other_expenses") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Composição de outras despesas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('393.01') ?> href="<?= base_url('general/sales_goals') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sales_goals" && ($method ?? '') != 'dashboard') ? 'active' : '' ?>">
							<i class="fas fa-bullseye nav-icon"></i>
							<p>Metas de vendas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('369.01') ?> href="<?= base_url('general/localities') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Localities") ? 'active' : '' ?>">
							<i class="fas fa-map-marker-alt nav-icon"></i>
							<p>Localidades</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('407.01') ?> href="<?= base_url('general/user_groups') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\User_groups") ? 'active' : '' ?>">
							<i class="fas fa-user-friends nav-icon"></i>
							<p>Grupos de usuários</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1001.01') ?> href="<?= base_url('general/boxes') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Boxes") ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Caixas / carrinhos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1036.01') ?> href="<?= base_url('general/standard_boxes') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Standard_boxes") ? 'active' : '' ?>">
							<i class="fas fa-box nav-icon"></i>
							<p>Caixas padronizadas</p>
						</a>
					</li>

					<!-- Veículos -->
					<li class="nav-item">
						<a <?= bloqueio_permissao('1000.01') ?> href="<?= base_url('general/drivers') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Drivers") ? 'active' : '' ?>">
							<i class="fas fa-user-tie nav-icon"></i>
							<p>Motoristas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('007.01') ?> href="<?= base_url('general/vehicles_brands') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Vehicles_brands") ? 'active' : '' ?>">
							<i class="fas fa-car-alt nav-icon"></i>
							<p>Marcas de veículos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('008.01') ?> href="<?= base_url('general/vehicles_models') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Vehicles_models") ? 'active' : '' ?>">
							<i class="fas fa-car-side nav-icon"></i>
							<p>Modelos de veículos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/vehicle_types') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Vehicle_types") ? 'active' : '' ?>">
							<i class="fas fa-truck-moving nav-icon"></i>
							<p>Tipos de veículo</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('006.01') ?> href="<?= base_url('general/vehicles') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Vehicles") ? 'active' : '' ?>">
							<i class="fas fa-car nav-icon"></i>
							<p>Veículos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('035.01') ?> href="<?= base_url('general/transactions') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Transactions") ? 'active' : '' ?>">
							<i class="fa fa-exchange-alt nav-icon"></i>
							<p>Transações</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('037.01') ?> href="<?= base_url('general/series') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Series") ? 'active' : '' ?>">
							<i class="fas fa-list-ol nav-icon"></i>
							<p>Séries</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1018.01') ?> href="<?= base_url('general/insurers') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Insurers") ? 'active' : '' ?>">
							<i class="fas fa-file-contract nav-icon"></i>
							<p>Seguradoras</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1019.01') ?> href="<?= base_url('general/distribution_centers') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Distribution_centers") ? 'active' : '' ?>">
							<i class="fas fa-warehouse nav-icon"></i>
							<p>Centros de distribuição</p>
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
					"\App\Controllers\General\Subregions",
					"\App\Controllers\General\Regions"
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
							<a <?= bloqueio_permissao('348.01') ?> href="<?= base_url('general/subregions') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Subregions") ? 'active' : '' ?>">
								<i class="fas fa-map-marker-alt nav-icon"></i>
								<p>Sub-regiões</p>
							</a>
						</li>
						<li class="nav-item">
							<a <?= bloqueio_permissao('347.01') ?> href="<?= base_url('general/regions') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Regions") ? 'active' : '' ?>">
								<i class="fas fa-globe-americas nav-icon"></i>
								<p>Regiões</p>
							</a>
						</li>
					</ul>
				</li>

			<!-- Produtos -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\General\Groups",
				"\App\Controllers\General\Subgroups",
				"\App\Controllers\General\Categories",
				"\App\Controllers\General\Unit_measurement",
				"\App\Controllers\General\Environments",
				"\App\Controllers\General\Warranties",
				"\App\Controllers\General\Brands",
				"\App\Controllers\General\Products",
				"\App\Controllers\General\Characteristics",
				"\App\Controllers\General\Product_classifications",
				"\App\Controllers\General\Product_labels",
				"\App\Controllers\General\Product_models",
				"\App\Controllers\General\Products_bulk",
				"\App\Controllers\General\Standard_kits",
				"\App\Controllers\General\Grades",
				"\App\Controllers\General\Grade_characteristics"
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-cubes"></i>
					<p>
						Produtos
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('009.01') ?> href="<?= base_url('general/products') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Products") ? 'active' : '' ?>">
							<i class="fas fa-box nav-icon"></i>
							<p>Produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('015.01') ?> href="<?= base_url('general/standard_kits') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Standard_kits") ? 'active' : '' ?>">
							<i class="fas fa-cubes nav-icon"></i>
							<p>Padronizados</p>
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
					<li class="nav-item">
						<a <?= bloqueio_permissao('079.01') ?> href="<?= base_url('general/characteristics') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Characteristics") ? 'active' : '' ?>">
							<i class="fas fa-ruler-combined nav-icon"></i>
							<p>Características</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('009.41') ?> href="<?= base_url('general/product_classifications') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Product_classifications") ? 'active' : '' ?>">
							<i class="fas fa-sitemap nav-icon"></i>
							<p>Classificação de produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('009.01') ?> href="<?= base_url('general/product_labels') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Product_labels") ? 'active' : '' ?>">
							<i class="fas fa-tags nav-icon"></i>
							<p>Etiquetas do produto</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('009.01') ?> href="<?= base_url('general/product_models') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Product_models") ? 'active' : '' ?>">
							<i class="fas fa-shapes nav-icon"></i>
							<p>Modelos de produto</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('363.01') ?> href="<?= base_url('general/products_bulk') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Products_bulk") ? 'active' : '' ?>">
							<i class="fas fa-layer-group nav-icon"></i>
							<p>Alteração dinâmica de produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('010.01') ?> href="<?= base_url('general/brands') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Brands") ? 'active' : '' ?>">
							<i class="far fa-copyright nav-icon"></i>
							<p><?= nome_tela_marcas() ?></p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('011.01') ?> href="<?= base_url('general/groups') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Groups") ? 'active' : '' ?>">
							<i class="fas fa-object-group nav-icon"></i>
							<p>Grupos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('012.01') ?> href="<?= base_url('general/subgroups') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Subgroups") ? 'active' : '' ?>">
							<i class="fas fa-object-ungroup nav-icon"></i>
							<p>Subgrupos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1002.01') ?> href="<?= base_url('general/categories') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Categories") ? 'active' : '' ?>">
							<i class="fas fa-tags nav-icon"></i>
							<p>Categorias</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1003.01') ?> href="<?= base_url('general/unit_measurement') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Unit_measurement") ? 'active' : '' ?>">
							<i class="fas fa-ruler-combined nav-icon"></i>
							<p>Unidades de medida</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1015.01') ?> href="<?= base_url('general/environments') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Environments") ? 'active' : '' ?>">
							<i class="fas fa-couch nav-icon"></i>
							<p>Ambientes</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1016.01') ?> href="<?= base_url('general/warranties') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Warranties") ? 'active' : '' ?>">
							<i class="fas fa-shield-alt nav-icon"></i>
							<p>Garantias</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Serviços -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\General\Services",
				"\App\Controllers\General\Service_kits",
				"\App\Controllers\General\Service_groups",
				"\App\Controllers\General\Service_types"
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-tools"></i>
					<p>
						Serviços
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('013.01') ?> href="<?= base_url('general/services') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Services") ? 'active' : '' ?>">
							<i class="fas fa-wrench nav-icon"></i>
							<p>Serviços</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('015.01') ?> href="<?= base_url('general/service_kits') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Service_kits") ? 'active' : '' ?>">
							<i class="fas fa-toolbox nav-icon"></i>
							<p>Serviços padronizados</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('014.01') ?> href="<?= base_url('general/service_groups') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Service_groups") ? 'active' : '' ?>">
							<i class="fas fa-layer-group nav-icon"></i>
							<p>Grupos de serviços</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('054.01') ?> href="<?= base_url('general/service_types') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Service_types") ? 'active' : '' ?>">
							<i class="fas fa-list-ol nav-icon"></i>
							<p>Tipos de serviços</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Tributações -->
			<?php $menu_tributacoes_open = in_array($controller, ["\App\Controllers\General\Tax_class", "\App\Controllers\General\Camex", "\App\Controllers\General\Gnre_revenues", "\App\Controllers\General\Gnre_products", "\App\Controllers\General\Gnre_details", "\App\Controllers\General\Gnre_extra_fields", "\App\Controllers\General\Gnre_documents","\App\Controllers\General\Cfop_rules", "\App\Controllers\General\Social_security_rules", "\App\Controllers\General\Icms_rules", "\App\Controllers\General\Cte_icms_rules", "\App\Controllers\General\Service_list_items", "\App\Controllers\General\Nbs_items", "\App\Controllers\General\Cte_pis_cofins_rules", "\App\Controllers\General\Iss_rules", "\App\Controllers\General\Fcp_rules", "\App\Controllers\General\Ipi_rules", "\App\Controllers\General\Cofins_rules", "\App\Controllers\General\Ibs_cbs_rules", "\App\Controllers\General\Anp_table", "\App\Controllers\General\Cest_table"]); ?>
			<li class="nav-item <?= $menu_tributacoes_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_tributacoes_open ? 'active' : '' ?>">
					<i class="fas fa-balance-scale nav-icon"></i>
					<p>
						Tributações
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('087.01') ?> href="<?= base_url('general/tax_class') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Tax_class") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Classificações Fiscais</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('473.01') ?> href="<?= base_url('general/camex') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Camex") ? 'active' : '' ?>">
							<i class="fas fa-globe-americas nav-icon"></i>
							<p>Tabela Camex</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('473.01') ?> href="<?= base_url('general/cest_table') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Cest_table") ? 'active' : '' ?>">
							<i class="fas fa-barcode nav-icon"></i>
							<p>Tabela CEST</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('472.01') ?> href="<?= base_url('general/anp_table') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Anp_table") ? 'active' : '' ?>">
							<i class="fas fa-gas-pump nav-icon"></i>
							<p>Tabela ANP</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('699.01') ?> href="<?= base_url('general/gnre_revenues') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Gnre_revenues") ? 'active' : '' ?>">
							<i class="fas fa-receipt nav-icon"></i>
							<p>Receitas GNRe</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('700.01') ?> href="<?= base_url('general/gnre_products') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Gnre_products") ? 'active' : '' ?>">
							<i class="fas fa-box nav-icon"></i>
							<p>Produtos GNRe</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('711.01') ?> href="<?= base_url('general/gnre_details') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Gnre_details") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Detalhamentos GNRe</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('702.01') ?> href="<?= base_url('general/gnre_extra_fields') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Gnre_extra_fields") ? 'active' : '' ?>">
							<i class="fas fa-list-alt nav-icon"></i>
							<p>Campos extras GNRe</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('701.01') ?> href="<?= base_url('general/gnre_documents') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Gnre_documents") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice nav-icon"></i>
							<p>Documentos GNRe</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('036.01') ?> href="<?= base_url('general/cfop_rules') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Cfop_rules") ? 'active' : '' ?>">
							<i class="fas fa-list-ol nav-icon"></i>
							<p>Regras de CFOP</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('378.01') ?> href="<?= base_url('general/social_security_rules') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Social_security_rules") ? 'active' : '' ?>">
							<i class="fas fa-landmark nav-icon"></i>
							<p>Regras de previdência</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('034.01') ?> href="<?= base_url('general/icms_rules') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Icms_rules") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Regras de ICMS</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('712.01') ?> href="<?= base_url('general/cte_icms_rules') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Cte_icms_rules") ? 'active' : '' ?>">
							<i class="fas fa-truck nav-icon"></i>
							<p>Regras de ICMS do CT-e</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('713.01') ?> href="<?= base_url('general/cte_pis_cofins_rules') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Cte_pis_cofins_rules") ? 'active' : '' ?>">
							<i class="fas fa-truck-loading nav-icon"></i>
							<p>Regras de PIS/COFINS do CT-e</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('380.01') ?> href="<?= base_url('general/service_list_items') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Service_list_items") ? 'active' : '' ?>">
							<i class="fas fa-list-alt nav-icon"></i>
							<p>Itens da lista de serviços</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('380.01') ?> href="<?= base_url('general/nbs_items') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Nbs_items") ? 'active' : '' ?>">
							<i class="fas fa-sitemap nav-icon"></i>
							<p>Itens da NBS</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1020.01') ?> href="<?= base_url('general/iss_rules') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Iss_rules") ? 'active' : '' ?>">
							<i class="fas fa-percent nav-icon"></i>
							<p>Regras de ISS</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('391.01') ?> href="<?= base_url('general/fcp_rules') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Fcp_rules") ? 'active' : '' ?>">
							<i class="fas fa-hand-holding-usd nav-icon"></i>
							<p>Regras de FCP</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('357.01') ?> href="<?= base_url('general/ipi_rules') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Ipi_rules") ? 'active' : '' ?>">
							<i class="fas fa-industry nav-icon"></i>
							<p>Regras de IPI e II</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('355.01') ?> href="<?= base_url('general/cofins_rules') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Cofins_rules") ? 'active' : '' ?>">
							<i class="fas fa-percent nav-icon"></i>
							<p>Regras de Cofins, PIS/Pasep e CSLL</p>
						</a>
					</li>
<li class="nav-item">
						<a <?= bloqueio_permissao('716.01') ?> href="<?= base_url('general/ibs_cbs_rules') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Ibs_cbs_rules") ? 'active' : '' ?>">
							<i class="fas fa-balance-scale nav-icon"></i>
							<p>Regras de IBS e CBS</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Operações -->
			<?php
			$menu_vendas_controllers = [
				"\App\Controllers\General\Sales",
				"\App\Controllers\General\Mercos",
				"\App\Controllers\General\Precode",
				"\App\Controllers\General\Mailing_prelist",
				"\App\Controllers\General\Quotes",
				"\App\Controllers\General\Work_orders",
				"\App\Controllers\General\Pending_separation",
				"\App\Controllers\General\Order_control",
				"\App\Controllers\General\Order_lots",
				"\App\Controllers\General\Billing_orders",
				"\App\Controllers\General\Order_batch_print",
				"\App\Controllers\General\Billing_batch_print",
				"\App\Controllers\General\Batch_export",
				"\App\Controllers\General\Billing_separation",
				"\App\Controllers\General\Marketplace_commission_types",
				"\App\Controllers\General\Marketplace_commission_rules",
				"\App\Controllers\General\Marketplace_commissions",
				"\App\Controllers\General\Sales_cleanup",
				"\App\Controllers\General\Agenda",
				"\App\Controllers\General\Service_sheets",
				"\App\Controllers\General\Product_import",
				"\App\Controllers\General\Weighing"
			];
			$menu_vendas_open = in_array($controller, $menu_vendas_controllers)
				|| ($controller == "\App\Controllers\General\Sales_goals" && ($method ?? '') == 'dashboard'); // Dashboard de metas fica em Vendas
			?>
			<li class="nav-item <?= $menu_vendas_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_vendas_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-shopping-cart"></i>
					<p>
						Vendas
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= has_permission('019.03') || has_permission('019.04') ? '' : bloqueio_permissao('019.03') ?> href="<?= base_url('general/sales') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sales") ? 'active' : '' ?>">
							<i class="fas fa-shopping-cart nav-icon"></i>
							<p>Pedidos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('017.03') ?> href="<?= base_url('general/quotes') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Quotes") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Orçamentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('017.04') ?> href="<?= base_url('general/work_orders') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Work_orders") ? 'active' : '' ?>">
							<i class="fas fa-clipboard-list nav-icon"></i>
							<p>Ordens de serviço</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= has_permission('017.01') || has_permission('019.01') ? '' : bloqueio_permissao('017.01') ?> href="<?= base_url('general/sales_contracts') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sales_contracts") ? 'active' : '' ?>">
							<i class="fas fa-file-contract nav-icon"></i>
							<p>Contratos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/pending_separation') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Pending_separation") ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Separação Pendentes</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= has_permission('019.03') || has_permission('019.04') ? '' : bloqueio_permissao('019.03') ?> href="<?= base_url('general/order_control') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Order_control") ? 'active' : '' ?>">
							<i class="fas fa-shopping-basket nav-icon"></i>
							<p>Controle de pedidos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('331.01') ?> href="<?= base_url('general/order_lots') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Order_lots") ? 'active' : '' ?>">
							<i class="fas fa-layer-group nav-icon"></i>
							<p>Formar lote</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('330.01') ?> href="<?= base_url('general/billing_orders') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Billing_orders") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Ordem de faturamento</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= has_permission('017.09') || has_permission('019.08') ? '' : bloqueio_permissao('017.09') ?> href="<?= base_url('general/order_batch_print') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Order_batch_print") ? 'active' : '' ?>">
							<i class="fas fa-print nav-icon"></i>
							<p>Impressão de pedidos em lote</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('073.01') ?> href="<?= base_url('general/billing_batch_print') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Billing_batch_print") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice nav-icon"></i>
							<p>Impressão em lote</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('368.01') ?> href="<?= base_url('general/batch_export') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Batch_export") ? 'active' : '' ?>">
							<i class="fas fa-file-archive nav-icon"></i>
							<p>Exportação em lote</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('370.01') ?> href="<?= base_url('general/billing_separation') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Billing_separation") ? 'active' : '' ?>">
							<i class="fas fa-dolly nav-icon"></i>
							<p>Separação de Faturamento</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('356.01') ?> href="<?= base_url('general/load_maps') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Load_maps") ? 'active' : '' ?>">
							<i class="fas fa-truck-loading nav-icon"></i>
							<p>Mapa de carga</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('433.109') ?> href="<?= base_url('general/qive_invoices') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Qive_invoices") ? 'active' : '' ?>">
							<i class="fas fa-cloud-download-alt nav-icon"></i>
							<p>Notas Fiscais Qive</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('433.116') ?> href="<?= base_url('general/qive_service_invoices') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Qive_service_invoices") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice nav-icon"></i>
							<p>Notas Fiscais de Serviço Qive</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('433.115') ?> href="<?= base_url('general/qive_transport_documents') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Qive_transport_documents") ? 'active' : '' ?>">
							<i class="fas fa-truck-moving nav-icon"></i>
							<p>Conhecimentos de Transporte Qive</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('433.11') ?> href="<?= base_url('general/mercos/produtos') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Mercos" && $method == 'produtos') ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Mercos: Produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('433.01') ?> href="<?= base_url('general/precode/transportadoras') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Precode" && $method == 'transportadoras') ? 'active' : '' ?>">
							<i class="fas fa-shipping-fast nav-icon"></i>
							<p>Precode: Transportadoras</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('433.01') ?> href="<?= base_url('general/precode/meios_pagamento') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Precode" && $method == 'meios_pagamento') ? 'active' : '' ?>">
							<i class="fas fa-money-check-alt nav-icon"></i>
							<p>Precode: Meios de Pagamento</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('433.01') ?> href="<?= base_url('general/precode/produtos') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Precode" && $method == 'produtos') ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Precode: Produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('009.01') ?> href="<?= base_url('general/precode/exportar_produtos') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Precode" && $method == 'exportar_produtos') ? 'active' : '' ?>">
							<i class="fas fa-file-export nav-icon"></i>
							<p>Precode: Exportar Produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('009.02') ?> href="<?= base_url('general/precode/importar') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Precode" && $method == 'importar') ? 'active' : '' ?>">
							<i class="fas fa-file-import nav-icon"></i>
							<p>Precode: Importar Produtos/Grades</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('433.20') ?> href="<?= base_url('general/mailing_prelist') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Mailing_prelist") ? 'active' : '' ?>">
							<i class="fas fa-shipping-fast nav-icon"></i>
							<p>Correios: Pré-Lista de Postagem</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/icms_st_guide') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Icms_st_guide") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Guia ICMS-ST</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('464.01') ?> href="<?= base_url('general/seller_current_account') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Seller_current_account") ? 'active' : '' ?>">
							<i class="fas fa-wallet nav-icon"></i>
							<p>Conta Corrente do Vendedor</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('394.01') ?> href="<?= base_url('general/sales_ranking') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sales_ranking" && ($method ?? '') != 'tempo_real') ? 'active' : '' ?>">
							<i class="fas fa-trophy nav-icon"></i>
							<p>Ranqueamento de Vendas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('394.01') ?> href="<?= base_url('general/sales_ranking/tempo_real') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sales_ranking" && ($method ?? '') == 'tempo_real') ? 'active' : '' ?>">
							<i class="fas fa-tv nav-icon"></i>
							<p>Ranqueamento em Tempo Real</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('393.06') ?> href="<?= base_url('general/sales_goals/dashboard') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sales_goals" && ($method ?? '') == 'dashboard') ? 'active' : '' ?>">
							<i class="fas fa-chart-line nav-icon"></i>
							<p>Dashboard de metas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('718.01') ?> href="<?= base_url('general/scrap_control') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Scrap_control") ? 'active' : '' ?>">
							<i class="fas fa-recycle nav-icon"></i>
							<p>Controle de Sucata</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/street_sale_settlements') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Street_sale_settlements") ? 'active' : '' ?>">
							<i class="fas fa-shuttle-van nav-icon"></i>
							<p>Acerto de Venda Ambulante</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/xkey_marketplace/categorias') ?>" class="nav-link <?= url_is('general/xkey_marketplace/categorias*') ? 'active' : '' ?>">
							<i class="fas fa-sitemap nav-icon"></i>
							<p>Categorias Xkey Marketplace</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/xkey_marketplace/subcategorias') ?>" class="nav-link <?= url_is('general/xkey_marketplace/subcategorias*') ? 'active' : '' ?>">
							<i class="fas fa-stream nav-icon"></i>
							<p>SubCategorias Xkey Marketplace</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('489.01') ?> href="<?= base_url('general/xkey_marketplace/canais') ?>" class="nav-link <?= url_is('general/xkey_marketplace/canais*') ? 'active' : '' ?>">
							<i class="fas fa-store nav-icon"></i>
							<p>Canais Vendas Xkey Marketplace</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('697.01') ?> href="<?= base_url('general/marketplace_commission_types') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Marketplace_commission_types") ? 'active' : '' ?>">
							<i class="fas fa-percentage nav-icon"></i>
							<p>Tipos Lançamentos Comissão Marketplace</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('695.01') ?> href="<?= base_url('general/marketplace_commission_rules') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Marketplace_commission_rules") ? 'active' : '' ?>">
							<i class="fas fa-hand-holding-usd nav-icon"></i>
							<p>Regras Comissão Marketplace</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('696.01') ?> href="<?= base_url('general/marketplace_commissions') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Marketplace_commissions") ? 'active' : '' ?>">
							<i class="fas fa-coins nav-icon"></i>
							<p>Gerenciador de Comissão Marketplace</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('316.01') ?> href="<?= base_url('general/sales_cleanup/quotes') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sales_cleanup" && $method == 'quotes') ? 'active' : '' ?>">
							<i class="fas fa-broom nav-icon"></i>
							<p>Otimiza Orçamento</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('317.01') ?> href="<?= base_url('general/sales_cleanup/orders') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sales_cleanup" && $method == 'orders') ? 'active' : '' ?>">
							<i class="fas fa-broom nav-icon"></i>
							<p>Otimiza Pedido de Venda</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('384.01') ?> href="<?= base_url('general/sales_cleanup/invoices') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sales_cleanup" && $method == 'invoices') ? 'active' : '' ?>">
							<i class="fas fa-broom nav-icon"></i>
							<p>Otimiza Faturamento</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('578.01') ?> href="<?= base_url('general/agenda') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Agenda") ? 'active' : '' ?>">
							<i class="fas fa-calendar-alt nav-icon"></i>
							<p>Agenda</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('019.04') ?> href="<?= base_url('general/service_sheets') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Service_sheets") ? 'active' : '' ?>">
							<i class="fas fa-file-import nav-icon"></i>
							<p>Importação Planilha de Serviços</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('009.02') ?> href="<?= base_url('general/product_import') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Product_import") ? 'active' : '' ?>">
							<i class="fas fa-file-upload nav-icon"></i>
							<p>Importação de Produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('203.01') ?> href="<?= base_url('general/weighing') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Weighing") ? 'active' : '' ?>">
							<i class="fas fa-weight nav-icon"></i>
							<p>Pesagem (Balança)</p>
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
			<li class="nav-item">
				<a <?= bloqueio_permissao('1053.01') ?> href="<?= base_url('sales/nota_debito_antecipacao') ?>" class="nav-link <?= ($controller == "\App\Controllers\Sales\Nota_debito_antecipacao") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-file-invoice-dollar"></i>
					<p>Notas de débito de antecipações</p>
				</a>
			</li>
			<li class="nav-item">
				<a <?= (has_permission('1043.01') || has_permission('033.20') || has_permission('485.01')) ? '' : bloqueio_permissao('1043.01') ?> href="<?= base_url('sales/received_documents') ?>" class="nav-link <?= ($controller == "\App\Controllers\Sales\Received_documents") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-inbox"></i>
					<p>Documentos recebidos</p>
				</a>
			</li>
			<li class="nav-item">
				<a <?= bloqueio_permissao('033.01') ?> href="<?= base_url('sales/mdfe') ?>" class="nav-link <?= ($controller == "\App\Controllers\Sales\Mdfe") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-truck-moving"></i>
					<p>MDF-e</p>
				</a>
			</li>
			<li class="nav-item">
				<a <?= bloqueio_permissao('033.01') ?> href="<?= base_url('general/cte_consultation') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Cte_consultation") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-shipping-fast"></i>
					<p>CT-e</p>
				</a>
			</li>
			<li class="nav-item">
				<a <?= bloqueio_permissao('356.01') ?> href="<?= base_url('general/expeditions') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Expeditions") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-truck"></i>
					<p>Expedição</p>
				</a>
			</li>
			<?php /* Entregas do responsável (tela antiga general/expedition: as expedições em que o usuário é o responsável) */ ?>
			<li class="nav-item">
				<a href="<?= base_url('general/expedition') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Expedition") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-shipping-fast"></i>
					<p>Minhas entregas</p>
				</a>
			</li>
			<?php $menu_comissoes_open = in_array($controller, ["\App\Controllers\Sales\Commissions", "\App\Controllers\Sales\Commission_generator"], true); ?>
			<li class="nav-item <?= $menu_comissoes_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_comissoes_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-percentage"></i>
					<p>
						Comissões
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('072.01') ?> href="<?= base_url('sales/commissions') ?>" class="nav-link <?= $controller == "\App\Controllers\Sales\Commissions" ? 'active' : '' ?>">
							<i class="fas fa-hand-holding-usd nav-icon"></i>
							<p>Gerenciador de comissões</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('344.01') ?> href="<?= base_url('sales/commission_generator') ?>" class="nav-link <?= $controller == "\App\Controllers\Sales\Commission_generator" ? 'active' : '' ?>">
							<i class="fas fa-calculator nav-icon"></i>
							<p>Gerador de comissões</p>
						</a>
					</li>
				</ul>
			</li>
			<?php $menu_gestao_vendas_open = $controller == "\App\Controllers\General\Sales_management"; ?>
			<li class="nav-item <?= $menu_gestao_vendas_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_gestao_vendas_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-briefcase"></i>
					<p>
						Gestão de Vendas
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a <?= bloqueio_permissao('483.01') ?> href="<?= base_url('general/sales_management/dashboard') ?>" class="nav-link <?= ($menu_gestao_vendas_open && $method == 'dashboard') ? 'active' : '' ?>">
							<i class="fas fa-tachometer-alt nav-icon"></i>
							<p>Dashboard</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('479.01') ?> href="<?= base_url('general/sales_management/catalogos') ?>" class="nav-link <?= ($menu_gestao_vendas_open && $method == 'catalogos') ? 'active' : '' ?>">
							<i class="fas fa-book-open nav-icon"></i>
							<p>Catálogos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('480.01') ?> href="<?= base_url('general/sales_management/lotes') ?>" class="nav-link <?= ($menu_gestao_vendas_open && $method == 'lotes') ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Catálogos - Lotes</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('481.01') ?> href="<?= base_url('general/sales_management/frotas') ?>" class="nav-link <?= ($menu_gestao_vendas_open && $method == 'frotas') ? 'active' : '' ?>">
							<i class="fas fa-truck nav-icon"></i>
							<p>Frotas</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('484.01') ?> href="<?= base_url('general/sales_management/modelos') ?>" class="nav-link <?= ($menu_gestao_vendas_open && $method == 'modelos') ? 'active' : '' ?>">
							<i class="fas fa-envelope-open-text nav-icon"></i>
							<p>Configuração de Email</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('477.03') ?> href="<?= base_url('general/sales_management/email') ?>" class="nav-link <?= ($menu_gestao_vendas_open && $method == 'email') ? 'active' : '' ?>">
							<i class="fas fa-paper-plane nav-icon"></i>
							<p>Enviar Email Personalizado</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('482.05') ?> href="<?= base_url('general/sales_management/contatos_efetuados') ?>" class="nav-link <?= ($menu_gestao_vendas_open && $method == 'contatos_efetuados') ? 'active' : '' ?>">
							<i class="fas fa-headset nav-icon"></i>
							<p>Relatório Contatos Efetuados</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('709.01') ?> href="<?= base_url('general/sales_management/parametros') ?>" class="nav-link <?= ($menu_gestao_vendas_open && $method == 'parametros') ? 'active' : '' ?>">
							<i class="fas fa-sliders-h nav-icon"></i>
							<p>Parâmetros</p>
						</a>
					</li>
				</ul>
			</li>
			<!-- Ocorrências de entrega (arquivo OCOREN das transportadoras; no desktop, Compra > Arquivos Transportadora > 486) -->
			<li class="nav-item">
				<a <?= has_permission('486.01') || has_permission('486.02') ? '' : bloqueio_permissao('486.02') ?> href="<?= base_url('sales/delivery_occurrences') ?>" class="nav-link <?= ($controller == "\App\Controllers\Sales\Delivery_occurrences") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-route"></i>
					<p>Ocorrências de entrega</p>
				</a>
			</li>
			<?php $menu_relatorios_vendas_open = in_array($controller, ["\App\Controllers\Sales\Separation_occurrences", "\App\Controllers\General\Cte_report", "\App\Controllers\General\Billing_report", "\App\Controllers\General\Mdfe_report", "\App\Controllers\Sales\Orders_by_product", "\App\Controllers\Sales\Rented_products", "\App\Controllers\Sales\Pending_products", "\App\Controllers\Sales\Products_without_movement", "\App\Controllers\Sales\Billing_summary", "\App\Controllers\Sales\Sales_cost_profit", "\App\Controllers\Sales\Commission_report"], true) || ($controller == "\App\Controllers\Purchase\Mpt_adjustments" && service('request')->getGet('relatorio') === '1'); ?>
			<li class="nav-item <?= $menu_relatorios_vendas_open ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= $menu_relatorios_vendas_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-chart-bar"></i>
					<p>
						Relatórios gerenciais
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a href="<?= base_url('general/cte_report') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Cte_report") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice nav-icon"></i>
							<p>Relatório de CT-e</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('325.01') ?> href="<?= base_url('purchase/mpt_adjustments?relatorio=1') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Mpt_adjustments" && service('request')->getGet('relatorio') === '1') ? 'active' : '' ?>">
							<i class="fas fa-exchange-alt nav-icon"></i>
							<p>Movimentação de saldo/R.M.A.</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('033.05') ?> href="<?= base_url('general/billing_report') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Billing_report") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Gerenciador de faturamento</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('033.01') ?> href="<?= base_url('general/mdfe_report') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Mdfe_report") ? 'active' : '' ?>">
							<i class="fas fa-truck-loading nav-icon"></i>
							<p>Relatórios MDF-e</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1017.01') ?> href="<?= base_url('sales/separation_occurrences') ?>" class="nav-link <?= ($controller == "\App\Controllers\Sales\Separation_occurrences") ? 'active' : '' ?>">
							<i class="fas fa-barcode nav-icon"></i>
							<p>Ocorrências da separação</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('026.01') ?> href="<?= base_url('sales/orders_by_product') ?>" class="nav-link <?= ($controller == "\App\Controllers\Sales\Orders_by_product") ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Pedidos por produto</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1042.01') ?> href="<?= base_url('sales/rented_products') ?>" class="nav-link <?= ($controller == "\App\Controllers\Sales\Rented_products") ? 'active' : '' ?>">
							<i class="fas fa-people-carry nav-icon"></i>
							<p>Produtos locados</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('025.01') ?> href="<?= base_url('sales/pending_products') ?>" class="nav-link <?= $controller == "\App\Controllers\Sales\Pending_products" ? 'active' : '' ?>">
							<i class="fas fa-hourglass-half nav-icon"></i>
							<p>Produtos pendentes</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('1044.01') ?> href="<?= base_url('sales/products_without_movement') ?>" class="nav-link <?= $controller == "\App\Controllers\Sales\Products_without_movement" ? 'active' : '' ?>">
							<i class="fas fa-archive nav-icon"></i>
							<p>Produtos sem movimentação</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('342.01') ?> href="<?= base_url('sales/billing_summary') ?>" class="nav-link <?= $controller == "\App\Controllers\Sales\Billing_summary" ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Resumo de faturamentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= has_permission('321.01') || has_permission('337.01') ? '' : bloqueio_permissao('321.01') ?> href="<?= base_url('sales/sales_cost_profit') ?>" class="nav-link <?= ($controller == "\App\Controllers\Sales\Sales_cost_profit") ? 'active' : '' ?>">
							<i class="fas fa-balance-scale nav-icon"></i>
							<p>Vendas, custos e lucros</p>
						</a>
					</li>
					<li class="nav-item">
						<a <?= bloqueio_permissao('365.01') ?> href="<?= base_url('sales/commission_report') ?>" class="nav-link <?= ($controller == "\App\Controllers\Sales\Commission_report") ? 'active' : '' ?>">
							<i class="fas fa-percentage nav-icon"></i>
							<p>Comissões</p>
						</a>
					</li>
				</ul>
			</li>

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
					['Consulta CIAP', 'fa-search'],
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
					['Contrato', 'fa-file-signature'],
					['Orçamento', 'fa-file-alt', 'general/quotes', '017.03', '\App\Controllers\General\Quotes'],
					['Pedido', 'fa-file-invoice', 'general/sales', '019.03', '\App\Controllers\General\Sales'],
				]],
				['Custos e preços', 'fa-dollar-sign', [
					['Tabelas de preços', 'fa-table', 'purchase/price_tables', '024.01', '\App\Controllers\Purchase\Price_tables'],
				]],
				['Direitos autorais', 'fa-copyright', [
					['Apuração de direitos autorais', 'fa-calculator'],
					['Comissão de direitos autorais', 'fa-percent'],
				]],
				['Relatórios', 'fa-chart-bar', [
					['Relatórios de contrato', 'fa-file-alt'],
					['Exportar contratos', 'fa-file-export'],
					['Panorama financeiro', 'fa-chart-line'],
				]],
				['Parâmetros', 'fa-sliders-h', [
					['Parâmetros gerais', 'fa-cog'],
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
					['Extras', 'fa-plus-circle'],
					['Ordens de faturamento', 'fa-file-invoice'],
					['Ordens de chamada de capital', 'fa-hand-holding-usd'],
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
			<li class="nav-item <?= ($controller == "\App\Controllers\Ppcp\ProductionOrders") ? 'menu-open' : '' ?>">
				<a <?= bloqueio_permissao('424.01') ?> href="<?= base_url('ppcp/production_orders') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\ProductionOrders") ? 'active' : '' ?>">
					<i class="fas fa-clipboard-list nav-icon"></i>
					<p>Ordens de produção</p>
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
