<div class="form-group"><?= parcial('editora/seletor', ['nome' => 'situacao', 'rotulo' => 'Situação', 'vazio' => 'Todas', 'opcoes' => ['ABERTA' => 'Não finalizadas', 'A_PAGAR' => 'A pagar', 'PAGA' => 'Pagas'], 'segmentos' => true]) ?></div>
<div class="form-group">
    <label for="filtro_lote">Lote</label>
    <input type="number" min="1" step="1" id="filtro_lote" class="form-control" placeholder="Todos">
</div>
<div class="form-group"><?= parcial('param/mailing/campo_busca', ['nome' => 'autor', 'rotulo' => 'Autor', 'vazio' => 'Todos']) ?></div>
<div class="form-group"><?= parcial('editora/seletor', ['nome' => 'empresa', 'rotulo' => 'Empresa', 'vazio' => 'Todas']) ?></div>
