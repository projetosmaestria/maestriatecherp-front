<?php /* Janela "Nova apuração" (dist/js/editora/copyright_calculations/nova.js). */ ?>
<div class="modal fade" id="modal_apuracao" tabindex="-1" role="dialog" aria-labelledby="titulo_apuracao" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_apuracao">Nova apuração</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-row">
                    <div class="form-group col-md-4">
                        <label for="ap_empresa" class="obrigatorio">Empresa</label>
                        <select id="ap_empresa" class="form-control ap-filtro"></select>
                    </div>
                    <div class="form-group col-6 col-md-2">
                        <label for="ap_inicio" class="obrigatorio">Notas emitidas de</label>
                        <input type="date" id="ap_inicio" class="form-control ap-filtro">
                    </div>
                    <div class="form-group col-6 col-md-2">
                        <label for="ap_fim" class="obrigatorio">até</label>
                        <input type="date" id="ap_fim" class="form-control ap-filtro">
                    </div>
                    <div class="form-group col-md-4"><?= parcial('param/mailing/campo_busca', ['nome' => 'ap_produto', 'rotulo' => 'Produto', 'vazio' => 'Todos os produtos']) ?></div>
                </div>
                <div class="form-group">
                    <label for="ap_descricao">Descrição</label>
                    <input type="text" id="ap_descricao" class="form-control" maxlength="100" autocomplete="off" placeholder="Em branco, fica o período">
                </div>
                <button type="button" class="btn btn-outline-primary" id="ap_calcular"><i class="fas fa-calculator mr-1"></i> Calcular</button>
                <span class="ajuda ml-2">Mostra o que entra na apuração, sem gravar.</span>
                <div id="ap_resultado" class="mt-3" aria-live="polite"></div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="ap_gravar" disabled><i class="fas fa-save mr-1"></i> Gravar apuração</button>
            </div>
        </div>
    </div>
</div>
