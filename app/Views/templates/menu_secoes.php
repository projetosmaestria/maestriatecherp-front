<?php
/**
 * Menu lateral em seções (todos os módulos do Maestria ERP): $secoes_menu = seção => grupos [título, ícone, telas].
 * O grupo da tela aberta abre sozinho. Recebe também $controller e $metodo da página.
 * Tela: [título, ícone, rota, permissão, controller, método, integração]
 *  - permissão: com "|" basta uma delas (o aviso mostra a primeira); vazia = só o login;
 *    regra própria da tela: o atributo de bloqueio já pronto (data-sem-permissao="...")
 *  - método: "x" só no método x, "!x" em todos menos o x, "?a=b" pelo parâmetro da URL, "url" pelo começo da rota,
 *    true/false quando o menu já calculou se é a tela aberta
 *  - integração: a tela só aparece com ela ativa em alguma empresa liberada ao usuário (Integracoes::ativaNoMenu)
 * Tela que ainda só existe no SAX desktop: [título, ícone, null, caminho no menu do desktop] (o clique avisa onde fica)
 */
$tela_aberta = static function (array $item) use ($controller, $metodo): bool {
	if ($item[2] === null) {
		return false;
	}
	$quando = $item[5] ?? '';
	if ($controller !== '\App\Controllers\\' . $item[4]) {
		return false;
	}
	if (is_bool($quando)) {
		return $quando;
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
foreach ($secoes_menu as $secao => $grupos):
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
			if ($item[2] === null): ?>
			<li class="nav-item">
				<a href="#" class="nav-link so-desktop" data-so-desktop="<?= esc($item[3], 'attr') ?>">
					<i class="fas <?= $item[1] ?> nav-icon"></i>
					<p><?= $item[0] ?> <span class="badge badge-secondary right">desktop</span></p>
				</a>
			</li>
		<?php continue; endif;
			$bloqueio = $item[3];
			if (strpos($bloqueio, 'data-') !== 0) {
				$permissoes = array_filter(explode('|', $bloqueio));
				$bloqueio = $permissoes ? \App\Controllers\Param\Integracoes::bloqueioAlguma($permissoes) : '';
			}
		?>
			<li class="nav-item">
				<a <?= $bloqueio ?> href="<?= base_url($item[2]) ?>" class="nav-link <?= $tela_aberta($item) ? 'active' : '' ?>">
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
