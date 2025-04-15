<!-- SidebarSearch Form -->
<!-- <div class="form-inline mt-2">
	<div class="input-group" data-widget="sidebar-search">
	  	<input class="form-control form-control-sidebar" type="search" placeholder="Busca" aria-label="Busca">
	  	<div class="input-group-append">
	    	<button class="btn btn-sidebar">
	      		<i class="fas fa-search fa-fw"></i>
	    	</button>
	  	</div>
	</div>
</div> -->

<!-- Sidebar Menu -->
<nav class="mt-2">
	<ul class="nav nav-pills nav-sidebar flex-column nav-child-indent" data-widget="treeview" role="menu" data-accordion="false">
		<!-- Add icons to the links using the .nav-icon class
	       with font-awesome or any other icon font library -->
		<li class="nav-item <?= ($controller == "\App\Controllers\Modulos") ? 'menu-open' : '' ?>">
			<a href="<?= base_url('modulos') ?>" class="nav-link <?= ($controller == "\App\Controllers\Modulos") ? 'active' : '' ?>">
				<i class="nav-icon fa fa-th"></i>
				<p>Módulos</p>
			</a>
		</li>

		<?php
		//VENDA
		if (session()->get('modulo') == 1) {
		?>
			<li class="nav-item <?= ($controller == "\App\Controllers\Sales\Dashboard") ? 'menu-open' : '' ?>">
				<a href="<?= base_url('sales/dashboard') ?>" class="nav-link <?= ($controller == "\App\Controllers\Sales\Dashboard") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-tachometer-alt"></i>
					<p>Dashboard</p>
				</a>
			</li>
			<li class="nav-item <?= ($controller == "\App\Controllers\General\Sales") ? 'menu-open' : '' ?>">
				<a href="<?= base_url('general/sales') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Sales") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-shopping-cart"></i>
					<p>Vendas</p>
				</a>
			</li>
			<li class="nav-item <?= ($controller == "\App\Controllers\Expedition") ? 'menu-open' : '' ?>">
				<a href="<?= base_url('expedition') ?>" class="nav-link <?= ($controller == "\App\Controllers\Expedition") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-truck"></i>
					<p>Expedição</p>
				</a>
			</li>

			<?php
			$menu_open = false;
			if (
				$controller == "\App\Controllers\General\Order_types" ||
				$controller == "\App\Controllers\General\User_groups" ||
				$controller == "\App\Controllers\General\Providers" ||
				$controller == "\App\Controllers\General\Tax_class" ||
				$controller == "\App\Controllers\General\Groups" ||
				$controller == "\App\Controllers\General\Devices" ||
				$controller == "\App\Controllers\General\Device_model" ||
				$controller == "\App\Controllers\General\Drivers" ||
				$controller == "\App\Controllers\General\Vehicles_Brands" ||
				$controller == "\App\Controllers\General\Vehicles_Models" ||
				$controller == "\App\Controllers\General\Vehicles" ||
				$controller == "\App\Controllers\General\Vehicles_history"
			)
				$menu_open = true;
			?>
			<li class="nav-item <?= ($menu_open) ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= ($menu_open) ? 'active' : '' ?>">
					<i class="nav-icon fas fa-book-open"></i>
					<p>
						Cadastros
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a href="<?= base_url('general/providers') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Providers") ? 'active' : '' ?>">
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
					<li class="nav-item <?= ($controller == "\App\Controllers\General\Status") ? 'menu-open' : '' ?>">
						<a href="<?= base_url('general/status') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Status") ? 'active' : '' ?>">
							<i class="nav-icon fas fa-grip-horizontal"></i>
							<p>Status</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/order_types') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Order_types") ? 'active' : '' ?>">
							<i class="fa fa-clipboard nav-icon"></i>
							<p>Tipos de Pedido</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/user_groups') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\User_groups") ? 'active' : '' ?>">
							<i class="fas fa-user-friends nav-icon"></i>
							<p>Grupos de Usuário</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/drivers') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Drivers") ? 'active' : '' ?>">
							<i class="fas fa-user-tie nav-icon"></i>
							<p>Motoristas</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/vehicles_brands') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Vehicles_Brands") ? 'active' : '' ?>">
							<i class="fas fa-car-alt nav-icon"></i>
							<p>Marca de Veículos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/vehicles_models') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Vehicles_Models") ? 'active' : '' ?>">
							<i class="fas fa-car-side nav-icon"></i>
							<p>Modelo de Veículos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('general/vehicles') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Vehicles") ? 'active' : '' ?>">
							<i class="fas fa-car nav-icon"></i>
							<p>Veículos</p>
						</a>
					</li>
				</ul>
			</li>

			<?php
			$menu_open = false;
			if (
				$controller == "\App\Controllers\General\Clients" ||
				$controller == "\App\Controllers\General\Group_mesh" ||
				$controller == "\App\Controllers\General\Subregions"
			)
				$menu_open = true;
			?>
			<li class="nav-item <?= ($menu_open) ? 'menu-open' : '' ?>">
				<a href="<?= base_url('clientes') ?>" class="nav-link <?= ($menu_open) ? 'active' : '' ?>">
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

			<?php
			$menu_open = false;
			if (
				$controller == "\App\Controllers\General\Groups" ||
				$controller == "\App\Controllers\General\Subgroups" ||
				$controller == "\App\Controllers\General\Categories" ||
				$controller == "\App\Controllers\General\Unit_measurement" ||
				$controller == "\App\Controllers\General\Brands" ||
				$controller == "\App\Controllers\General\Products"
			)
				$menu_open = true;
			?>
			<li class="nav-item <?= ($menu_open) ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= ($menu_open) ? 'active' : '' ?>">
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

			<?php
			$menu_open = false;
			if (
				$controller == "\App\Controllers\General\Tax_class"
			)
				$menu_open = true;
			?>
			<li class="nav-item <?= ($menu_open) ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= ($menu_open) ? 'active' : '' ?>">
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
			<li class="nav-item">
				<a href="<?= base_url('general/vehicles_history') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Vehicles_History") ? 'active' : '' ?>">
					<i class="fas fa-clipboard-list nav-icon"></i>
					<p>Histórico de Veículos</p>
				</a>
			</li>
		<?php } ?>

		<?php
		//COMPRA 
		if (session()->get('modulo') == 2) {

			$menu_open = false;
			if (
				$controller == "\App\Controllers\Purchase\Departaments" ||
				$controller == "\App\Controllers\Purchase\Sectors" ||
				$controller == "\App\Controllers\Purchases"
			)
				$menu_open = true;
		?>
			<li class="nav-item <?= ($menu_open) ? 'menu-open' : '' ?>">
				<a href="#" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Departaments") ? 'active' : '' ?>">
					<i class="nav-icon fas fa-store"></i>
					<p>
						Compras
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a href="<?= base_url('purchase/departaments') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Departaments" && $method == "index") ? 'active' : '' ?>">
							<i class="fas fa-pallet nav-icon"></i>
							<p>Departamentos</p>
						</a>
					</li>
					<li class="nav-item">
						<a href="<?= base_url('purchase/sectors') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchase\Sectors" && $method == "index") ? 'active' : '' ?>">
							<i class="fas fa-dolly-flatbed nav-icon"></i>
							<p>Setores de Estoque</p>
						</a>
					</li>
				</ul>
			</li>
		<?php } ?>

		<?php
		//FINANCEIRO
		if (session()->get('modulo') == 3) {

			$menu_open = false;
			if (
				$controller == "\App\Controllers\Financial\Costs_center" ||
				$controller == "\App\Controllers\Financial\Financial_plan" ||
				$controller == "\App\Controllers\Financial\Payment_form" ||
				$controller == "\App\Controllers\Financial\Receipt_type" ||
				$controller == "\App\Controllers\Financial\Banks" ||
				$controller == "\App\Controllers\Financial"
			)
				$menu_open = true;
		?>
			<li class="nav-item <?= ($menu_open) ? 'menu-open' : '' ?>">
				<a href="<?= base_url('financeiro') ?>" class="nav-link <?= ($menu_open) ? 'active' : '' ?>">
					<i class="nav-icon fas fa-hand-holding-usd"></i>
					<p>
						Financeiro
						<i class="right fas fa-angle-left"></i>
					</p>
				</a>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a href="<?= base_url('financial/costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Costs_center") ? 'active' : '' ?>">
							<i class="fas fa-piggy-bank nav-icon"></i>
							<p>Centro de Custo</p>
						</a>
					</li>
				</ul>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a href="<?= base_url('financial/financial_plan') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Financial_plan") ? 'active' : '' ?>">
							<i class="fas fa-chart-line nav-icon"></i>
							<p>Plano Financeiro</p>
						</a>
					</li>
				</ul>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a href="<?= base_url('financial/receipt_type') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Receipt_type") ? 'active' : '' ?>">
							<i class="fas fa-donate nav-icon"></i>
							<p>Tipo de Pag./Receb.</p>
						</a>
					</li>
				</ul>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a href="<?= base_url('financial/payment_form') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Payment_form") ? 'active' : '' ?>">
							<i class="fas fa-money-check-alt nav-icon"></i>
							<p>Forma de Pagamento</p>
						</a>
					</li>
				</ul>
				<ul class="nav nav-treeview">
					<li class="nav-item">
						<a href="<?= base_url('financial/banks') ?>" class="nav-link <?= ($controller == "\App\Controllers\Financial\Banks") ? 'active' : '' ?>">
							<i class="fas fa-landmark nav-icon"></i>
							<p>Bancos</p>
						</a>
					</li>
				</ul>
			</li>
			<?php
			$menu_open = false;
			if (
				$controller == "\App\Controllers\General\Clients" ||
				$controller == "\App\Controllers\General\Group_mesh"
			)
				$menu_open = true;
			?>
			<li class="nav-item <?= ($menu_open) ? 'menu-open' : '' ?>">
				<a href="<?= base_url('clientes') ?>" class="nav-link <?= ($menu_open) ? 'active' : '' ?>">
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
		<?php } ?>

		<?php
		//PARAMETROS
		if (session()->get('modulo') == 11) {
			$menu_open = false;
			if (
				$controller == "\App\Controllers\General\Collaborators" ||
				$controller == "\App\Controllers\Param\Companies"
			)
				$menu_open = true;
		?>
			<li class="nav-item <?= ($menu_open) ? 'menu-open' : '' ?>">
				<a href="<?= base_url('parametros') ?>" class="nav-link <?= ($menu_open) ? 'active' : '' ?>">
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
				</ul>
			</li>
		<?php } ?>


		<?php
		if (getenv('SCHEMA') == 'tagliari') {
			$menu_open = in_array(
				$controller,
				[
					"\App\Controllers\General\TagliariSheets",
					"\App\Controllers\General\Microregions"
				]
			) ? true : false;

		?>
			<li class="nav-item <?= ($menu_open) ? 'menu-open' : '' ?>">
				<a href="<?= base_url('general/TagliariSheets') ?>" class="nav-link <?= ($menu_open) ? 'active' : '' ?>">
					<i class="nav-icon">T</i>
					<p>Tagliari</p>
				</a>
			</li>
		<?php } ?>
	</ul>
</nav>
<!-- /.sidebar-menu -->