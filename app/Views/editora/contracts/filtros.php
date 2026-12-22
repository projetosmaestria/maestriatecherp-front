<div class="form-group">
    <?= parcial('editora/seletor', ['nome' => 'situacao', 'rotulo' => 'Situação', 'vazio' => 'Todas', 'opcoes' => ['EA' => 'Em aberto', 'AI,AP' => 'Aprovados', 'FP' => 'Faturados em parte', 'FI,BM' => 'Faturados', 'CA,RE' => 'Cancelados e reprovados']]) ?>
</div>
<div class="form-group"><?= parcial('editora/seletor', ['nome' => 'status', 'rotulo' => 'Status', 'vazio' => 'Todos']) ?></div>
<div class="form-group"><?= parcial('editora/seletor', ['nome' => 'periodico', 'rotulo' => 'Periódico', 'vazio' => 'Todos']) ?></div>
<div class="form-group"><?= parcial('editora/seletor', ['nome' => 'empresa', 'rotulo' => 'Empresa', 'vazio' => 'Todas']) ?></div>
<div class="form-group"><?= parcial('param/mailing/campo_busca', ['nome' => 'cliente', 'rotulo' => 'Cliente', 'vazio' => 'Todos']) ?></div>
<div class="form-group"><?= parcial('editora/seletor', ['nome' => 'data_tipo', 'rotulo' => 'Período de', 'opcoes' => ['cadastro' => 'Data do contrato', 'inicio_vigencia' => 'Início da vigência', 'fim_vigencia' => 'Fim da vigência']]) ?></div>
