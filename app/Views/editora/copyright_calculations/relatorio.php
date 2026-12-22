<?php /* Janela do relatório de itens apurados (dist/js/editora/copyright_calculations/relatorio.js). */ ?>
<div class="modal fade" id="modal_itens_apurados" tabindex="-1" role="dialog" aria-labelledby="titulo_itens_apurados" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_itens_apurados">Relatório de itens apurados</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-row">
                    <div class="form-group col-md-6"><?= parcial('editora/periodo', ['nome' => 'rel_apuracao', 'rotulo' => 'Apurados em']) ?></div>
                    <div class="form-group col-md-6"><?= parcial('editora/periodo', ['nome' => 'rel_emissao', 'rotulo' => 'Notas emitidas em']) ?></div>
                    <div class="form-group col-md-6"><?= parcial('param/mailing/campo_busca', ['nome' => 'rel_autor', 'rotulo' => 'Autor', 'vazio' => 'Todos os autores']) ?></div>
                    <div class="form-group col-md-6"><?= parcial('param/mailing/campo_busca', ['nome' => 'rel_produto', 'rotulo' => 'Produto', 'vazio' => 'Todos os produtos']) ?></div>
                    <div class="form-group col-md-6"><?= parcial('param/mailing/campo_busca', ['nome' => 'rel_cliente', 'rotulo' => 'Cliente', 'vazio' => 'Todos os clientes']) ?></div>
                    <div class="form-group col-md-6">
                        <label for="filtro_rel_apuracao">Código da apuração</label>
                        <input type="number" min="1" step="1" id="filtro_rel_apuracao" class="form-control" placeholder="Todas">
                    </div>
                    <div class="form-group col-12">
                        <?= parcial('editora/seletor', ['nome' => 'rel_agrupar', 'rotulo' => 'Agrupar por', 'opcoes' => ['nenhum' => 'Sem grupo', 'autor' => 'Autor', 'cliente' => 'Cliente', 'emissao' => 'Data de emissão'], 'segmentos' => true]) ?>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary mr-auto" data-dismiss="modal">Fechar</button>
                <button type="button" class="btn btn-outline-secondary" data-relatorio="csv"><i class="fas fa-file-csv mr-1"></i> CSV</button>
                <button type="button" class="btn btn-outline-secondary" data-relatorio="xlsx"><i class="fas fa-file-excel mr-1"></i> Excel</button>
                <button type="button" class="btn btn-primary" data-relatorio="pdf"><i class="fas fa-file-pdf mr-1"></i> PDF</button>
            </div>
        </div>
    </div>
</div>
