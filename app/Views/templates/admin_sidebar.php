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
	  <li class="nav-item <?= ($controller == "\App\Controllers\Modulos") ? 'menu-open' : '' ?>">
	    <a href="<?= base_url('modulos') ?>" class="nav-link <?= ($controller == "\App\Controllers\Modulos") ? 'active' : '' ?>">
	      <i class="nav-icon fa fa-th"></i>
	      <p>Módulos</p>
	    </a>
	  </li>  

	  <li class="nav-item <?= ($controller == "\App\Controllers\Dashboard") ? 'menu-open' : '' ?>">
	    <a href="<?= base_url('dashboard') ?>" class="nav-link <?= ($controller == "\App\Controllers\Dashboard") ? 'active' : '' ?>">
	      <i class="nav-icon fas fa-tachometer-alt"></i>
	      <p>Dashboard</p>
	    </a>
	  </li>

	  <?php
	  	$menu_open = false;
	  	if($controller == "\App\Controllers\General\Clients")
	  		$menu_open = true;
	  ?>
	  <li class="nav-item <?= ($menu_open) ? 'menu-open' : '' ?>">
	    <a href="<?= base_url('clientes') ?>" class="nav-link <?= ($menu_open) ? 'active' : '' ?>">
	      <i class="nav-icon fa fa-users"></i>
	      <p>
	      	Clientes
	      		<i class="right fas fa-angle-left"></i>
	      </p>
	    </a>
	    <ul class="nav nav-treeview">
	      <li class="nav-item">
	        <a href="<?= base_url('general/clients') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Clients") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Listar Clientes</p>
	        </a>
	      </li>
	      <!--<li class="nav-item">
	        <a href="<?= base_url('client') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "create") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Prospectados</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "create") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Redes e Grupos</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "create") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Regiões</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "create") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Sub-Regiões</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "create") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Atividades e Profissões</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "create") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Aniversariantes</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "create") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Posição do cliente</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "create") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Alterações Dinâmicas</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "create") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Regras de Comissões</p>
	        </a>
	      </li>-->
	    </ul>
	  </li>

	  <!--<li class="nav-item <?= ($controller == "\App\Controllers") ? 'menu-open' : '' ?>">
	    <a href="<?= base_url('') ?>" class="nav-link <?= ($controller == "\App\Controllers") ? 'active' : '' ?>">
	      <i class="nav-icon fa fa-plus-square"></i>
	      <p>
	      	Cadastros
	      		<i class="right fas fa-angle-left"></i>
	      </p>
	    </a>
	    <ul class="nav nav-treeview">
	    	<li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Fornecedores</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Colaboradores</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Localidades</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Status da Ordem de Serviço</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Atividades</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Ambientes</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Serviços</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Serviços Padronizados</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Grupos de Serviços</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Tipo de OS</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Tipo de Pedidos</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Veículos</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Marcas de Veículos</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Modelos de Veículos</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Séries</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Transações</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Regras de Comissão</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Regras de Desconto</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Composição de Venda Ambulante</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Exceções de Bloqueio de Vendas</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Parâmetros de Bloqueio de Venda</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Condições de Parcelamento</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Grupos de Usuários</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Departamentos</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Seguradoras</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('client/create') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Centros de Distribuição</p>
	        </a>
	      </li>
	    </ul>
	  </li>-->

	<!--<li class="nav-item <?= ($controller == "\App\Controllers") ? 'menu-open' : '' ?>">
	    <a href="<?= base_url('') ?>" class="nav-link <?= ($controller == "\App\Controllers") ? 'active' : '' ?>">
	      <i class="nav-icon fa fa-balance-scale"></i>
	      <p>
	      	Tributações
	      		<i class="right fas fa-angle-left"></i>
	      </p>
	    </a>
	    <ul class="nav nav-treeview">
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Classificações Fiscais</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Regras CFOP</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Regras Cofins/PIS/Pasep/CSLL</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Regras IPI</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Tipos de Serviços</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Regras Previdência</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Consulta Regras ICMS</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Itens de Serviço</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Regras ISS</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Regras FCP</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Tabela ANP</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Tabela Camex</p>
	        </a>
	      </li>
	      <li class="nav-item">
	        <a href="<?= base_url('costs_center') ?>" class="nav-link <?= ($controller == "\App\Controllers\CostsCenter" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Info. Guia Recolhimento ICMS/ST</p>
	        </a>
	      </li>
	    </ul>  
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
	  </li>-->

	  <?php
	  	$menu_open = false;
	  	if($controller == "\App\Controllers\General\Groups" || 
	  		$controller == "\App\Controllers\General\Subgroups" ||
	  		$controller == "\App\Controllers\General\Brands")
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
	     <!--<li class="nav-item">
	        <a href="<?= base_url('products') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Listar Produtos</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Cadastro Massivo</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Grades</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Padronizados</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Características</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Características de Grade</p>
	        </a>
	     </li>-->
	     <li class="nav-item">
	        <a href="<?= base_url('general/brands') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Brands") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Marcas</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('general/groups') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Groups") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Grupos</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('general/subgroups') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Subgroups") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Subgrupos</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('general/categories') ?>" class="nav-link <?= ($controller == "\App\Controllers\Categories") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Categorias</p>
	        </a>
	     </li>
	     <!--<li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Unidade de Medida</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Etiquetas</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Cores</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Família de Cores</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Gêneros</p>
	        </a>
	     </li><li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Garantia</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Variação</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Estilo</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Lavagem</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Material</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Tamanho</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Decote</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Tipo de Lavagem</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Tecido</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Cor de Armação</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Cor Secundária dos Braços</p>
	        </a>
	     </li>
	     <li class="nav-item">
	        <a href="<?= base_url('products/mass') ?>" class="nav-link <?= ($controller == "\App\Controllers\Products" && $method == "mass") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Material Adicional</p>
	        </a>
	     </li>-->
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

	  <?php
	  	$menu_open = false;
	  	if($controller == "\App\Controllers\General\Companies")
	  		$menu_open = true;
	  ?>
	  <li class="nav-item <?= ($menu_open) ? 'menu-open' : '' ?>">
	    <a href="<?= base_url('clientes') ?>" class="nav-link <?= ($menu_open) ? 'active' : '' ?>">
	      <i class="nav-icon fas fa-tools"></i>
	      <p>
	      	Parâmetros
	      		<i class="right fas fa-angle-left"></i>
	      </p>
	    </a>
	    <ul class="nav nav-treeview">
	      <li class="nav-item">
	        <a href="<?= base_url('general/companies') ?>" class="nav-link <?= ($controller == "\App\Controllers\General\Companies") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Listar Empresas</p>
	        </a>
	      </li>
	    </ul>
	  </li>

	  <!--<li class="nav-item">
	    <a href="<?= base_url('purchases') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchases") ? 'active' : '' ?>">
	      <i class="nav-icon fas fa-chart-bar"></i>
	      <p>
	        Compras
	      </p>
	    </a>
	    <ul class="nav nav-treeview">
	      <li class="nav-item">
	        <a href="<?= base_url('purchases') ?>" class="nav-link <?= ($controller == "\App\Controllers\Purchases" && $method == "index") ? 'active' : '' ?>">
	          <i class="far fa-circle nav-icon"></i>
	          <p>Listar Compras</p>
	        </a>
	      </li>
	    </ul>
	  </li>-->
	</ul>
</nav>
<!-- /.sidebar-menu -->