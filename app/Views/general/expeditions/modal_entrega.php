<?php /* Entrega da expedição (TForm_ExpedicoesPendentes do desktop): notas entregues, pendentes, data da entrega e confirmação. Ver utils/entrega.js */ ?>
<style>
    #modal_entrega .lista-entrega { max-height: 16rem; overflow: auto; }
    #modal_entrega .lista-entrega td { vertical-align: middle; }
    #modal_entrega .contagem { font-variant-numeric: tabular-nums; }
</style>
<div class="modal fade" id="modal_entrega" tabindex="-1" role="dialog" aria-labelledby="titulo_entrega" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_entrega">Marcar a expedição como entregue</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <p class="mb-2" id="entrega_resumo"></p>
                <div class="alert alert-info small d-none" id="entrega_sem_caixas">A empresa exige separar as caixas antes da entrega, mas as notas desta expedição não têm nenhuma caixa. A entrega está liberada.</div>
                <h6 class="mt-2">Notas com a entrega informada <span class="badge badge-success contagem" id="entrega_qtd_entregues">0</span></h6>
                <div class="table-responsive lista-entrega mb-3">
                    <table class="table table-sm mb-0">
                        <thead><tr><th>Nota</th><th>Emissão</th><th>Entrega</th><th>Cliente</th><th class="text-right">Total</th></tr></thead>
                        <tbody id="entrega_entregues"></tbody>
                    </table>
                </div>
                <h6>Notas pendentes de entrega <span class="badge badge-warning contagem" id="entrega_qtd_pendentes">0</span></h6>
                <div class="table-responsive lista-entrega mb-2">
                    <table class="table table-sm mb-0">
                        <thead><tr>
                            <th style="width:2.5rem"><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="entrega_marcar_todas"><label class="custom-control-label" for="entrega_marcar_todas"><span class="sr-only">Marcar todas</span></label></div></th>
                            <th>Nota</th><th>Emissão</th><th>Cliente</th><th class="text-right">Total</th>
                        </tr></thead>
                        <tbody id="entrega_pendentes"></tbody>
                    </table>
                </div>
                <div class="row align-items-end" id="entrega_grupo_data">
                    <div class="col-12 col-md-4"><div class="form-group mb-2">
                        <label for="entrega_data">Data da entrega das notas marcadas</label>
                        <input type="date" id="entrega_data" class="form-control">
                    </div></div>
                    <div class="col-12 col-md-8"><p class="ajuda mb-2">Marque as notas pendentes que foram entregues e informe a data (o "Entregar todos" do SAX desktop). Elas recebem a data da entrega no rastreio.</p></div>
                </div>
                <div class="alert alert-warning mb-0 d-none" id="entrega_aviso_pendentes" role="alert">
                    <div class="custom-control custom-checkbox">
                        <input type="checkbox" class="custom-control-input" id="entrega_retirar">
                        <label class="custom-control-label" for="entrega_retirar"><span id="entrega_texto_retirar"></span></label>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Voltar</button>
                <button type="button" class="btn btn-success" id="btn_confirmar_entrega"><i class="fas fa-truck-loading mr-1"></i> Marcar como entregue</button>
            </div>
        </div>
    </div>
</div>
