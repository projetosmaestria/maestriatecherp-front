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
				<p>Módulos</p>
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
						<a href="<?= base_url('sales/dashboard_sellers') ?>" data-perm="vendedores" class="check-dashboard-perm nav-link <?= ($controller == "\App\Controllers\Sales\Dashboard_sellers") ? 'active' : '' ?>">
							<i class="fas fa-users nav-icon"></i>
							<p>Dashboard Vendedores</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Cadastros -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\General\Order_types",
				"\App\Controllers\General\User_groups",
				"\App\Controllers\General\Providers",
				"\App\Controllers\General\Devices",
				"\App\Controllers\General\Device_model",
				"\App\Controllers\General\Status",
				"\App\Controllers\General\Drivers",
				"\App\Controllers\General\Vehicles_brands",
				"\App\Controllers\General\Vehicles_models",
				"\App\Controllers\General\Vehicles",
				"\App\Controllers\General\Transactions",
				"\App\Controllers\General\Boxes",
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
					<!-- Fornecedores e Dispositivos -->
					<?php if (has_permission('002.01')): ?>
					<li class="nav-item">
						<a href="<?= base_url('general/providers') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Providers") ? 'active' : '' ?>">
							<i class="fas fa-id-card-alt nav-icon"></i>
							<p>Fornecedores</p>
						</a>
					</li>
					<?php endif ?>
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
						<a href="<?= base_url('general/status') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Status") ? 'active' : '' ?>">
							<i class="nav-icon fas fa-grip-horizontal"></i>
							<p>Status</p>
						</a>
					</li>
					<?php if (has_permission('432.01')): ?>
					<li class="nav-item">
						<a href="<?= base_url('general/order_types') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Order_types") ? 'active' : '' ?>">
							<i class="fa fa-clipboard nav-icon"></i>
							<p>Tipos de pedido</p>
						</a>
					</li>
					<?php endif ?>
					<?php if (has_permission('407.01')): ?>
					<li class="nav-item">
						<a href="<?= base_url('general/user_groups') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\User_groups") ? 'active' : '' ?>">
							<i class="fas fa-user-friends nav-icon"></i>
							<p>Grupos de usuários</p>
						</a>
					</li>
					<?php endif ?>
					<?php if (has_permission('1001.01')): ?>
					<li class="nav-item">
						<a href="<?= base_url('general/boxes') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Boxes") ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Caixas / carrinhos</p>
						</a>
					</li>
					<?php endif ?>

					<!-- Veículos -->
					<?php if (has_permission('1000.01')): ?>
					<li class="nav-item">
						<a href="<?= base_url('general/drivers') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Drivers") ? 'active' : '' ?>">
							<i class="fas fa-user-tie nav-icon"></i>
							<p>Motoristas</p>
						</a>
					</li>
					<?php endif ?>
					<?php if (has_permission('007.01')): ?>
					<li class="nav-item">
						<a href="<?= base_url('general/vehicles_brands') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Vehicles_brands") ? 'active' : '' ?>">
							<i class="fas fa-car-alt nav-icon"></i>
							<p>Marcas de veículos</p>
						</a>
					</li>
					<?php endif ?>
					<?php if (has_permission('008.01')): ?>
					<li class="nav-item">
						<a href="<?= base_url('general/vehicles_models') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Vehicles_models") ? 'active' : '' ?>">
							<i class="fas fa-car-side nav-icon"></i>
							<p>Modelos de veículos</p>
						</a>
					</li>
					<?php endif ?>
					<?php if (has_permission('006.01')): ?>
					<li class="nav-item">
						<a href="<?= base_url('general/vehicles') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Vehicles") ? 'active' : '' ?>">
							<i class="fas fa-car nav-icon"></i>
							<p>Veículos</p>
						</a>
					</li>
					<?php endif ?>
					<li class="nav-item">
						<a href="<?= base_url('general/transactions') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Transactions") ? 'active' : '' ?>">
							<i class="fa fa-exchange-alt nav-icon"></i>
							<p>Transações</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Clientes -->
			<?php
			if (has_permission('001.01')):
				$menu_open = in_array($controller, [
					"\App\Controllers\General\Clients",
					"\App\Controllers\General\Group_mesh",
					"\App\Controllers\General\Subregions"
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
							<a href="<?= base_url('general/clients') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Clients") ? 'active' : '' ?>">
								<i class="fas fa-user-plus nav-icon"></i>
								<p>Clientes</p>
							</a>
						</li>
						<li class="nav-item">
							<a href="<?= base_url('general/group_mesh') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Group_mesh") ? 'active' : '' ?>">
								<i class="fas fa-network-wired nav-icon"></i>
								<p>Rede e Grupos</p>
							</a>
						</li>
						<li class="nav-item">
							<a href="<?= base_url('general/Subregions') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Subregions") ? 'active' : '' ?>">
								<i class="fas fa-map-marker-alt nav-icon"></i>
								<p>Subregiões</p>
							</a>
						</li>
					</ul>
				</li>
			<?php endif; ?>

			<!-- Produtos -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\General\Groups",
				"\App\Controllers\General\Subgroups",
				"\App\Controllers\General\Categories",
				"\App\Controllers\General\Unit_measurement",
				"\App\Controllers\General\Brands",
				"\App\Controllers\General\Products"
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
						<a href="<?= base_url('general/products/index_simple') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Products" && $method == "index_simple") ? 'active' : '' ?>">
							<i class="fas fa-box nav-icon"></i>
							<p>Produtos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/products/index_configurable') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Products" && $method == "index_configurable") ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Grades</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/brands') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Brands") ? 'active' : '' ?>">
							<i class="far fa-copyright nav-icon"></i>
							<p>Marcas</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/groups') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Groups") ? 'active' : '' ?>">
							<i class="fas fa-object-group nav-icon"></i>
							<p>Grupos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/subgroups') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Subgroups") ? 'active' : '' ?>">
							<i class="fas fa-object-ungroup nav-icon"></i>
							<p>Subgrupos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/categories') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Categories") ? 'active' : '' ?>">
							<i class="fas fa-tags nav-icon"></i>
							<p>Categorias</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/unit_measurement') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Unit_measurement") ? 'active' : '' ?>">
							<i class="fas fa-ruler-combined nav-icon"></i>
							<p>Unidade de Medida</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Tributações -->
			<li class="nav-item <?= ($controller == "\App\Controllers\General\Tax_class") ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= ($controller == "\App\Controllers\General\Tax_class") ? 'active' : '' ?>">
					<i class="fas fa-balance-scale nav-icon"></i>
					<p>
						Tributações
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a href="<?= base_url('general/tax_class') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Tax_class") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Classificação Fiscal</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Operações -->
			<?php
			$menu_vendas_controllers = [
				"\App\Controllers\General\Sales",
				"\App\Controllers\General\Quotes",
				"\App\Controllers\General\Work_orders",
				"\App\Controllers\General\Pending_separation",
				"\App\Controllers\General\Order_control"
			];
			$menu_vendas_open = in_array($controller, $menu_vendas_controllers);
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
						<a href="<?= base_url('general/sales') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sales") ? 'active' : '' ?>">
							<i class="fas fa-shopping-cart nav-icon"></i>
							<p>Pedidos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/quotes') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Quotes") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>Orçamentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/work_orders') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Work_orders") ? 'active' : '' ?>">
							<i class="fas fa-clipboard-list nav-icon"></i>
							<p>Ordens Serviço</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/pending_separation') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Pending_separation") ? 'active' : '' ?>">
							<i class="fas fa-boxes nav-icon"></i>
							<p>Separação Pendentes</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/order_control') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Order_control") ? 'active' : '' ?>">
							<i class="fas fa-shopping-basket nav-icon"></i>
							<p>Controle de Pedidos</p>
						</a>
					</li>
				</ul>
			</li>
			<li class="nav-item <?= ($controller == "\App\Controllers\Financial\Billings") ? 'menu-open' : '' ?>">
				<a href="<?= base_url('financial/billings') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Billings") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-receipt"></i>
					<p>Faturamentos</p>
				</a>
			</li>
			<li class="nav-item <?= ($controller == "\App\Controllers\General\Expedition") ? 'menu-open' : '' ?>">
				<a href="<?= base_url('general/expedition') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Expedition") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-truck"></i>
					<p>Expedição</p>
				</a>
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

			<!-- Compras -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\Purchases",
				"\App\Controllers\Purchases\Dashboard",
				"\App\Controllers\Purchase\Departaments",
				"\App\Controllers\Purchase\Sectors",
				"\App\Controllers\Purchase\Addressing",
				"\App\Controllers\Purchase\Addressing_area",
				"\App\Controllers\Purchase\Addressing_sector",
			]);
			?>
			<li class="nav-item <?= $menu_open ? 'menu-open' : '' ?>">
				<a href="<?= base_url('#') ?>" class="nav-link <?= $menu_open ? 'active' : '' ?>">
					<i class="nav-icon fas fa-hand-holding-usd"></i>
					<p>
						Compras
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a href="<?= base_url('purchase/departaments') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Departaments") ? 'active' : '' ?>">
							<i class="fas fa-pallet nav-icon"></i>
							<p>Departamentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('purchase/sectors') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Sectors") ? 'active' : '' ?>">
							<i class="fas fa-warehouse nav-icon"></i>
							<p>Setores de Estoque</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('purchase/addressing') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Addressing") ? 'active' : '' ?>">
							<i class="fas fa-map-marked-alt nav-icon"></i>
							<p>Endereçamento</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('purchase/addressing_area') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Addressing_area") ? 'active' : '' ?>">
							<i class="fas fa-map nav-icon"></i>
							<p>Áreas de Endereçamento</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('purchase/addressing_sector') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Addressing_sector") ? 'active' : '' ?>">
							<i class="fas fa-th nav-icon"></i>
							<p>Setores de Endereçamento</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Montagem -->
			<?php if (has_permission('063.01')): ?>
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\Purchase\Assembly_batch",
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
						<a href="<?= base_url('purchase/assembly_batch') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Assembly_batch") ? 'active' : '' ?>">
							<i class="fas fa-dolly-flatbed nav-icon"></i>
							<p>Lote de Montagem</p>
						</a>
					</li>
				</ul>
			</li>
			<?php endif; ?>

			<li class="nav-item <?= ($controller == "\App\Controllers\Financial\Billings") ? 'menu-open' : '' ?>">
				<a href="<?= base_url('financial/billings') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Billings") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-receipt"></i>
					<p>Faturamentos</p>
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
						<a href="<?= base_url('financial/dashboard_financial') ?>" data-perm="financeiro" class="check-dashboard-perm nav-link <?= ($controller == "\App\Controllers\Financial\Dashboard_financial") ? 'active' : '' ?>">
							<i class="fas fa-chart-line nav-icon"></i>
							<p>Dashboard Financeiro</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/dashboard_competence') ?>" data-perm="competencia" class="check-dashboard-perm nav-link <?= ($controller == "\App\Controllers\Financial\Dashboard_competence") ? 'active' : '' ?>">
							<i class="fas fa-balance-scale nav-icon"></i>
							<p>Dahsboard Competência</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/annual_competent') ?>" data-perm="competencia_anual" class="check-dashboard-perm nav-link <?= ($controller == "\App\Controllers\Financial\Annual_competent") ? 'active' : '' ?>">
							<i class="fas fa-clipboard-check nav-icon"></i>
							<p>Competências Anuais</p>
						</a>
					</li>
					<!-- Dashboard por Caixa (mês a mês) -->
					<li class="nav-item">
						<a href="<?= base_url('financial/dashboard_cashier') ?>" data-perm="caixa" class="check-dashboard-perm nav-link <?= ($controller == "\App\Controllers\Financial\Dashboard_cashier") ? 'active' : '' ?>">
							<i class="fas fa-chart-bar nav-icon"></i>
							<p>Dahsboard Caixa</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/annual_cashier') ?>" data-perm="caixa_anual" class="check-dashboard-perm nav-link <?= ($controller == "\App\Controllers\Financial\Annual_cashier") ? 'active' : '' ?>">
							<i class="fas fa-cash-register nav-icon"></i>
							<p>Caixas Anuais</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/dre') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Dre") ? 'active' : '' ?>">
							<i class="fas fa-file-invoice-dollar nav-icon"></i>
							<p>DRE Gerencial</p>
						</a>
					</li>
				</ul>
			</li>


			<!-- Cadastros -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\Financial\Banks",
				"\App\Controllers\Financial\Movement_accounts",
				"\App\Controllers\Financial\Costs_center",
				"\App\Controllers\Financial\Financial_plan",
				"\App\Controllers\Financial\Receipt_type",
				"\App\Controllers\Financial\Payment_form",
				"\App\Controllers\Financial\Dre_models",
				"\App\Controllers\Financial\Dre_variables"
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
						<a href="<?= base_url('financial/banks') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Banks") ? 'active' : '' ?>">
							<i class="fas fa-landmark nav-icon"></i>
							<p>Bancos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/movement_accounts') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Movement_accounts") ? 'active' : '' ?>">
							<i class="fas fa-sync-alt nav-icon"></i>
							<p>Contas Movimento</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Costs_center") ? 'active' : '' ?>">
							<i class="fas fa-piggy-bank nav-icon"></i>
							<p>Centro de Custo</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/financial_plan') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Financial_plan") ? 'active' : '' ?>">
							<i class="fas fa-chart-line nav-icon"></i>
							<p>Plano Financeiro</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/receipt_type') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Receipt_type") ? 'active' : '' ?>">
							<i class="fas fa-donate nav-icon"></i>
							<p>Tipo de Pag./Receb.</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/payment_form') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Payment_form") ? 'active' : '' ?>">
							<i class="fas fa-money-check-alt nav-icon"></i>
							<p>Forma de Pagamento</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/dre_models') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Dre_models") ? 'active' : '' ?>">
							<i class="fas fa-sitemap nav-icon"></i>
							<p>Modelos de DRE</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/dre_variables') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Dre_variables") ? 'active' : '' ?>">
							<i class="fas fa-cubes nav-icon"></i>
							<p>Variáveis do DRE</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Financeiro -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\Financial\Receipts",
				"\App\Controllers\Financial\Payments",
				"\App\Controllers\Financial\Conciliations",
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
						<a href="<?= base_url('financial/receipts') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Receipts") ? 'active' : '' ?>">
							<i class="fas fa-download nav-icon"></i>
							<p>Recebimentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/payments') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Payments") ? 'active' : '' ?>">
							<i class="fas fa-upload nav-icon"></i>
							<p>Pagamentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('financial/conciliations') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Conciliations") ? 'active' : '' ?>">
							<i class="fas fa-link nav-icon"></i>
							<p>Conciliações</p>
						</a>
					</li>
				</ul>
			</li>

			<!-- Clientes -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\General\Clients",
				"\App\Controllers\General\Group_mesh"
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
						<a href="<?= base_url('general/clients') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Clients") ? 'active' : '' ?>">
							<i class="fas fa-user-plus nav-icon"></i>
							<p>Clientes</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/group_mesh') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Group_mesh") ? 'active' : '' ?>">
							<i class="fas fa-network-wired nav-icon"></i>
							<p>Rede e Grupos</p>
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

		<?php elseif (session()->get('modulo') == 9): // PPCP 
		?>
			<!-- Tela Inicial -->
			<li class="nav-item <?= ($controller == "\App\Controllers\Ppcp\Dashboard") ? 'menu-open' : '' ?>">
				<a href="<?= base_url('ppcp/home') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\Dashboard") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-home"></i>
					<p>Tela Inicial</p>
				</a>
			</li>

			<!-- Painel de Operações -->
			<li class="nav-item <?= ($controller == "\App\Controllers\Ppcp\OperationsPanel") ? 'menu-open' : '' ?>">
				<a href="<?= base_url('ppcp/operations_panel') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\OperationsPanel") ? 'active' : '' ?>">
					<i class="fas fa-th-large nav-icon"></i>
					<p>Painel de Operações</p>
				</a>
			</li>

			<!-- Cadastros -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\Ppcp\StructureImporter",
				"\App\Controllers\Ppcp\OpGenerator",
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
						<a href="<?= base_url('ppcp/structure_importer') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\StructureImporter") ? 'active' : '' ?>">
							<i class="fas fa-file-import nav-icon"></i>
							<p>Importador de Estruturas</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('ppcp/op_generator') ?>" class="nav-link <?= ($controller == "\App\Controllers\Ppcp\OpGenerator") ? 'active' : '' ?>">
							<i class="fas fa-industry nav-icon"></i>
							<p>Gerador de OPs</p>
						</a>
					</li>
				</ul>
			</li>

		<?php elseif (session()->get('modulo') == 11): // PARAMETROS 
		?>
			<!-- Parâmetros -->
			<?php
			$menu_open = in_array($controller, [
				"\App\Controllers\General\Collaborators",
				"\App\Controllers\Param\Companies",
				"\App\Controllers\Param\UserLog"
			]);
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
						<a href="<?= base_url('general/collaborators') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Collaborators") ? 'active' : '' ?>">
							<i class="fas fa-user-tie nav-icon"></i>
							<p>Colaboradores</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('param/companies') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\Companies") ? 'active' : '' ?>">
							<i class="fas fa-building nav-icon"></i>
							<p>Empresas</p>
						</a>
					</li>
					<?php if (has_permission('065.01')): ?>
					<li class="nav-item">
						<a href="<?= base_url('param/user_log') ?>" class="nav-link <?= ($controller == "\App\Controllers\Param\UserLog") ? 'active' : '' ?>">
							<i class="fas fa-history nav-icon"></i>
							<p>Log de usuário</p>
						</a>
					</li>
					<?php endif ?>
				</ul>
			</li>
		<?php endif; ?>

		<?php if (getenv('SCHEMA') == 'tagliari'): ?>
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
<script>
document.addEventListener('DOMContentLoaded', function() {
    var checkPermLinks = document.querySelectorAll('.check-dashboard-perm');
    checkPermLinks.forEach(function(link) {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            var targetHref = this.href;
            var perm = this.getAttribute('data-perm');
            
            var fetchApiUrl = '';
            try { fetchApiUrl = api_url; } catch(e) {}
            var fetchHeaders = {};
            try { fetchHeaders = headers; } catch(e) {}
            var activeToken = (typeof session_token !== 'undefined' && session_token) || (typeof window !== 'undefined' && window.session_token) || localStorage.getItem("x-access-token");
            if (activeToken && fetchHeaders) {
                try { fetchHeaders["x-access-token"] = activeToken; } catch (e) {}
            }
            var requestHeaders = Object.assign({}, fetchHeaders || {}, {
                'x-access-token': activeToken || (fetchHeaders && fetchHeaders['x-access-token']) || ''
            });
            
            if(!fetchApiUrl) {
                fetchApiUrl = location.origin + '/api';
            }

            Swal.fire({
                title: 'Verificando...',
                text: 'Aguarde enquanto verificamos sua permissão.',
                allowOutsideClick: false,
                didOpen: () => { Swal.showLoading(); }
            });

            fetch(fetchApiUrl + '/dashboard_permissoes/' + perm, { method: 'GET', headers: requestHeaders })
            .then(async (response) => {
                if (!response.ok) {
                    const data = await response.json().catch(() => ({}));
                    throw new Error(data.message || 'Sem permissão');
                }
                return response.json();
            })
            .then(() => {
                location.href = targetHref;
            })
            .catch((error) => {
                Swal.fire({ icon: 'error', title: 'Acesso Negado', html: error.message, allowOutsideClick: false })
                .then(() => {
                    var dashUrl = typeof base_url !== 'undefined' ? base_url + 'financial/home' : '/financial/home';
                    if (location.href.indexOf('financial/home') === -1) {
                        location.href = dashUrl;
                    }
                });
            });
        });
    });
});
</script>

