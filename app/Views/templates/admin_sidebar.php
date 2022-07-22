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
	<ul class="nav nav-pills nav-sidebar flex-column" data-widget="treeview" role="menu" data-accordion="false">
	  <!-- Add icons to the links using the .nav-icon class
	       with font-awesome or any other icon font library -->
	  <li class="nav-item <?= ($controller == "\App\Controllers\Dashboard") ? 'menu-open' : '' ?>">
	    <a href="<?= base_url('dashboard') ?>" class="nav-link <?= ($controller == "\App\Controllers\Dashboard") ? 'active' : '' ?>">
	      <i class="nav-icon fas fa-tachometer-alt"></i>
	      <p>Dashboard</p>
	    </a>
	  </li>
	  <li class="nav-item <?= ($controller == "\App\Controllers\CostsCenter") ? 'menu-open' : '' ?>">
	    <a href="#" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter") ? 'active' : '' ?>">
	      <i class="nav-icon fas fa-dollar-sign"></i>
	      <p>
	      	Centro de Custos
	      	<i class="right fas fa-angle-left"></i>
	      </p>
	    </a>
	    <ul class="nav nav-treeview">
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Alterações de Custo</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "create") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Novo Custo</p>
	        </a>
	      </li>
	    </ul>
	  </li>
	  <li class="nav-item <?= ($controller == "\App\Controllers\Products") ? 'menu-open' : '' ?>">
	    <a href="#" class="nav-link <?= ($controller == "\App\Controllers\Products") ? 'active' : '' ?>">
	      <i class="nav-icon fas fa-cubes"></i>
	      <p>
	        Produtos
	        <i class="right fas fa-angle-left"></i>
	      </p>
	    </a>
	    <ul class="nav nav-treeview">
	      <li class="nav-item">
	        <a href="<?= base_url('products') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Listar Produtos</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('products/type') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && ($method == "type" || $method == "create_simple" || $method == "create_configurable")) ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Novo Produto</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Cadastro Massivo</p>
	        </a>
	      </li>
	    </ul>
	  </li>
	  <li class="nav-item <?= ($controller == "\App\Controllers\Sales") ? 'menu-open' : '' ?>">
	    <a href="<?= base_url('sales') ?>" class="nav-link <?= ($controller == "\App\Controllers\Sales") ? 'active' : '' ?>">
	      <i class="nav-icon fas fa-chart-line"></i>
	      <p>
	        Vendas
	        <i class="right fas fa-angle-left"></i>
	      </p>
	    </a>
	    <ul class="nav nav-treeview">
	    	<li class="nav-item">
		        <a href="<?= base_url('sales') ?>" class="nav-link <?= ($controller == "\App\Controllers\Sales" && $method == "index") ? 'active' : '' ?>">
		          <i class="far fa-circle nav-icon"></i>
		          <p>Listar Vendas</p>
		        </a>
	      	</li>
	    	<li class="nav-item">
		        <a href="<?= base_url('sales/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\Sales" && $method == "create") ? 'active' : '' ?>">
		          <i class="far fa-circle nav-icon"></i>
		          <p>Nova Venda</p>
		        </a>
	      	</li>
	    </ul>
	  </li>
	  <li class="nav-item">
	    <a href="<?= base_url('purchases') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchases") ? 'active' : '' ?>">
	      <i class="nav-icon fas fa-chart-bar"></i>
	      <p>
	        Compras
	      </p>
	    </a>
	    <!--<ul class="nav nav-treeview">
	      <li class="nav-item">
	        <a href="<?= base_url('purchases') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchases" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Listar Compras</p>
	        </a>
	      </li>
	    </ul>-->
	  </li>
	</ul>
</nav>
<!-- /.sidebar-menu -->