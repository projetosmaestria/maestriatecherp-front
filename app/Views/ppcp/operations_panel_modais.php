<?php
/*
 * Modais de PPCP > Operações/Apontamentos (incluídos por ppcp/operations_panel.php): apontamento em lote (início, pausa,
 * fim com perda e retalho), engenharia do produto com o estoque por setor, solicitação de transferência e substituição
 * de componente. Comportamento em public/dist/js/ppcp/operations_panel/utils/apontamento_lote.js e engenharia.js;
 * o CSS exclusivo fica em public/dist/css/ppcp_operacoes.css.
 */
?>
<!-- Apontamento em lote das operações marcadas -->
<div class="modal fade" id="modal_apontamento_lote" tabindex="-1" role="dialog" aria-labelledby="titulo_apontamento_lote" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <div>
                    <h5 class="modal-title" id="titulo_apontamento_lote">Apontar operações selecionadas</h5>
                    <div class="grid-subtitulo">Confira as operações e, se preciso, a máquina de cada uma (a máquina troca só o recurso desta operação).</div>
                </div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="table-responsive op-modal-tabela mb-3">
                    <table class="table table-sm grid-padrao mb-0">
                        <thead>
                            <tr>
                                <th>Ordem</th>
                                <th>Operação</th>
                                <th>Situação</th>
                                <th class="op-col-maquina">Máquina</th>
                            </tr>
                        </thead>
                        <tbody id="modal-ops-list"></tbody>
                    </table>
                </div>
                <div class="form-row">
                    <div class="form-group col-md-6">
                        <label for="modal-tipo" class="obrigatorio">Apontamento</label>
                        <select id="modal-tipo" class="form-control">
                            <option value="INICIO">Início</option>
                            <option value="PAUSA">Pausa</option>
                            <option value="FIM">Fim (conclusão)</option>
                        </select>
                        <div class="ajuda" id="modal-tipo-ajuda"></div>
                    </div>
                    <div class="form-group col-md-6 op-motivo-parada" style="display: none;">
                        <label for="modal-motivo-parada">Motivo da pausa</label>
                        <select id="modal-motivo-parada" class="form-control">
                            <option value="">Sem motivo</option>
                        </select>
                    </div>
                    <div class="form-group col-12">
                        <label for="modal-obs">Observação</label>
                        <textarea id="modal-obs" class="form-control" rows="2" maxlength="1000" placeholder="Opcional: fica gravada no apontamento"></textarea>
                    </div>
                </div>

                <!-- Fim: perda e retalho -->
                <div id="modal-fim-options-wrap" class="border rounded p-2 mb-3" style="display: none;">
                    <div class="d-flex align-items-center flex-wrap op-gap">
                        <span class="small text-muted">Ao finalizar, informar também:</span>
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input" id="chk-informar-perda">
                            <label class="custom-control-label" for="chk-informar-perda"><i class="fas fa-exclamation-triangle text-danger mr-1"></i>Perda de componentes</label>
                        </div>
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input" id="chk-informar-retalho">
                            <label class="custom-control-label" for="chk-informar-retalho"><i class="fas fa-cut text-warning mr-1"></i>Retalho</label>
                        </div>
                    </div>
                </div>

                <section id="container-informar-perda" class="card mb-3" style="display: none;" aria-label="Perda de componentes">
                    <div class="card-header d-flex align-items-center justify-content-between flex-wrap op-gap">
                        <strong>Perda de componentes da engenharia</strong>
                        <div class="d-flex flex-wrap op-gap">
                            <button type="button" class="btn btn-sm btn-outline-danger" id="btn-perder-tudo" title="Preenche a quantidade necessária da OP como perda em todos os componentes">
                                <i class="fas fa-fire mr-1"></i> Perdeu tudo
                            </button>
                            <button type="button" class="btn btn-sm btn-light border" id="btn-limpar-perdas"><i class="fas fa-undo mr-1"></i> Limpar</button>
                        </div>
                    </div>
                    <div class="card-body p-2">
                        <div class="d-flex align-items-center flex-wrap op-gap mb-2">
                            <label for="select-motivo-perda-global" class="small text-muted mb-0">Motivo para todos</label>
                            <select id="select-motivo-perda-global" class="form-control form-control-sm op-select-curto"></select>
                            <button type="button" class="btn btn-sm btn-light border" id="btn-aplicar-motivo-todos">Aplicar a todos</button>
                        </div>
                        <div id="modal-perda-loading" class="text-muted small py-2" style="display: none;"><span class="spinner-border spinner-border-sm mr-1"></span> Carregando a engenharia…</div>
                        <div class="table-responsive op-modal-tabela">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead>
                                    <tr>
                                        <th>Cód.</th>
                                        <th>Componente</th>
                                        <th class="text-center">Un.</th>
                                        <th class="text-right">Necessário na OP</th>
                                        <th class="text-center">Perdido</th>
                                        <th>Motivo</th>
                                    </tr>
                                </thead>
                                <tbody id="modal-perda-engenharia-list"></tbody>
                            </table>
                        </div>
                        <div id="modal-perda-empty" class="text-muted small py-2" style="display: none;">Nenhum componente na engenharia das ordens selecionadas.</div>
                        <p class="ajuda mb-0 mt-2">A perda baixa o estoque do componente no setor da ordem (rotina de estoque do sistema).</p>
                    </div>
                </section>

                <section id="container-informar-retalho" class="card mb-3" style="display: none;" aria-label="Retalho">
                    <div class="card-header d-flex align-items-center justify-content-between flex-wrap op-gap">
                        <strong>Retalho (sobra aproveitável de um componente)</strong>
                        <button type="button" class="btn btn-sm btn-outline-secondary" id="btn-add-retalho-row"><i class="fas fa-plus mr-1"></i> Adicionar retalho</button>
                    </div>
                    <div class="card-body p-2">
                        <p class="ajuda mb-2">Escolha o componente de origem, a quantidade ou as dimensões e, se quiser, o complemento do nome (padrão "- Retalho"). O sistema cria o produto do retalho, dá entrada no estoque e oferece a etiqueta.</p>
                        <div id="modal-retalho-loading" class="text-muted small py-2" style="display: none;"><span class="spinner-border spinner-border-sm mr-1"></span> Carregando os componentes…</div>
                        <div class="table-responsive op-modal-tabela">
                            <table class="table table-sm grid-padrao mb-0">
                                <thead>
                                    <tr>
                                        <th>Componente de origem</th>
                                        <th class="text-center">Quantidade</th>
                                        <th>Dimensões</th>
                                        <th>Complemento do nome</th>
                                        <th>Observação</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody id="modal-retalho-engenharia-list"></tbody>
                            </table>
                        </div>
                        <div id="modal-retalho-empty" class="text-muted small py-2" style="display: none;">Nenhum componente na engenharia para servir de origem do retalho.</div>
                    </div>
                </section>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btn-confirm-bulk"><i class="fas fa-check mr-1"></i> Confirmar apontamento</button>
            </div>
        </div>
    </div>
</div>

<!-- Engenharia do produto e estoque por setor -->
<div class="modal fade" id="modal_engenharia" tabindex="-1" role="dialog" aria-labelledby="titulo_engenharia" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <div class="op-min0">
                    <h5 class="modal-title" id="titulo_engenharia">Engenharia do produto</h5>
                    <div class="grid-subtitulo"><span id="modal-eng-prod-desc"></span> <span id="modal-eng-prod-code"></span></div>
                    <div class="d-flex flex-wrap op-gap mt-1">
                        <span class="badge badge-info" id="modal-eng-op"></span>
                        <span class="badge badge-light border" id="modal-eng-pedido"></span>
                        <span class="badge badge-light border" id="modal-eng-qtd-op"></span>
                        <span class="badge badge-light border" id="modal-eng-celula" style="display: none;"></span>
                    </div>
                </div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="d-flex align-items-end flex-wrap op-gap mb-2">
                    <div class="form-group mb-0 op-setor">
                        <label for="modal-eng-setor-select">Setor de estoque</label>
                        <select id="modal-eng-setor-select" class="form-control"></select>
                        <span id="modal-eng-setor-badge" class="badge badge-primary" style="display: none;"></span>
                    </div>
                    <div id="modal-eng-status-resumo" class="small"></div>
                </div>
                <div id="modal-eng-loading" class="text-muted py-4 text-center" style="display: none;"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando a estrutura e os estoques…</div>
                <div class="table-responsive" id="modal-eng-content-wrap">
                    <table class="table table-sm grid-padrao mb-0">
                        <thead>
                            <tr>
                                <th class="text-center">#</th>
                                <th>Cód.</th>
                                <th>Componente</th>
                                <th class="text-center">Un.</th>
                                <th class="text-right">Qtd. estrutura</th>
                                <th class="text-right">Necessário na OP</th>
                                <th class="text-right">Estoque no setor</th>
                                <th class="text-right">Saldo</th>
                                <th class="text-center">Situação</th>
                                <th>Local</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody id="modal-eng-tbody"></tbody>
                    </table>
                </div>
                <div id="modal-eng-empty" class="text-muted py-3" style="display: none;">Nenhum componente cadastrado na engenharia deste produto.</div>
            </div>
            <div class="modal-footer justify-content-between">
                <button type="button" class="btn btn-outline-primary" id="btn-abrir-solicitacao-transf"><i class="fas fa-dolly mr-1"></i> Solicitar transferência</button>
                <button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Solicitação de transferência dos componentes para o setor da produção -->
<div class="modal fade" id="modal_transferencia" tabindex="-1" role="dialog" aria-labelledby="titulo_transferencia" aria-hidden="true" data-backdrop="static">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <div class="op-min0">
                    <h5 class="modal-title" id="titulo_transferencia">Solicitar transferência (pendência)</h5>
                    <div class="grid-subtitulo"><span id="modal-transf-op-badge" class="badge badge-info mr-1"></span><span id="modal-transf-prod-desc"></span></div>
                </div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="form-row">
                    <div class="form-group col-md-6">
                        <label for="modal-transf-setor-origem" class="obrigatorio">Setor de origem</label>
                        <select id="modal-transf-setor-origem" class="form-control"></select>
                    </div>
                    <div class="form-group col-md-6">
                        <label for="modal-transf-setor-destino" id="modal-transf-destino-label" class="obrigatorio">Setor de destino (produção)</label>
                        <select id="modal-transf-setor-destino" class="form-control"></select>
                    </div>
                </div>
                <div class="d-flex align-items-center justify-content-between flex-wrap op-gap mb-2">
                    <span class="small text-muted">Marque os componentes e as quantidades a transferir.</span>
                    <div class="d-flex flex-wrap op-gap">
                        <button type="button" class="btn btn-sm btn-light border" id="btn-transf-marcar-todos">Marcar todos</button>
                        <button type="button" class="btn btn-sm btn-light border" id="btn-transf-marcar-falta">Só os em falta</button>
                    </div>
                </div>
                <div class="table-responsive">
                    <table class="table table-sm grid-padrao mb-0">
                        <thead>
                            <tr>
                                <th class="text-center"><input type="checkbox" id="chk-transf-select-all" checked aria-label="Marcar todos"></th>
                                <th>Cód.</th>
                                <th>Componente</th>
                                <th class="text-center">Un.</th>
                                <th class="text-right">Qtd. na OP</th>
                                <th class="text-right" title="Estoque atual no setor de origem">Estoque origem</th>
                                <th class="text-right" title="Saldo do setor de origem depois da transferência">Saldo origem</th>
                                <th class="text-right">Transferir</th>
                            </tr>
                        </thead>
                        <tbody id="modal-transf-tbody"></tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer justify-content-between">
                <span id="modal-transf-selected-count" class="small text-muted"></span>
                <div>
                    <button type="button" class="btn btn-light border" data-dismiss="modal">Voltar</button>
                    <button type="button" class="btn btn-primary" id="btn-confirmar-transf"><i class="fas fa-check mr-1"></i> Gravar transferência</button>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Substituição de componente na ordem de produção -->
<div class="modal fade" id="modal_substituir" tabindex="-1" role="dialog" aria-labelledby="titulo_substituir" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <div class="op-min0">
                    <h5 class="modal-title" id="titulo_substituir">Substituir componente na ordem</h5>
                    <div class="grid-subtitulo">Sai: <strong id="modal-subst-orig-desc"></strong> <span id="modal-subst-orig-cod" class="badge badge-light border"></span></div>
                    <div class="small text-muted mt-1"><span class="badge badge-warning" id="modal-subst-grupo-badge"></span> só produtos do mesmo grupo</div>
                </div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <div class="campo-busca-icone mb-2">
                    <i class="fas fa-search" aria-hidden="true"></i>
                    <input type="search" id="modal-subst-busca" class="form-control" autocomplete="off" placeholder="Código, descrição ou referência no grupo">
                </div>
                <div id="modal-subst-loading" class="text-muted py-3" style="display: none;"><span class="spinner-border spinner-border-sm mr-2"></span>Buscando os produtos do grupo…</div>
                <div class="table-responsive" id="modal-subst-table-wrap">
                    <table class="table table-sm grid-padrao mb-0">
                        <thead>
                            <tr>
                                <th>Cód.</th>
                                <th>Descrição</th>
                                <th>Referência</th>
                                <th class="text-center">Un.</th>
                                <th class="text-right">Estoque no setor</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody id="modal-subst-tbody"></tbody>
                    </table>
                </div>
                <div id="modal-subst-empty" class="text-muted py-3" style="display: none;">Nenhum outro produto encontrado neste grupo.</div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-dismiss="modal">Voltar</button>
            </div>
        </div>
    </div>
</div>

<!-- Relatórios do desktop (u_relOperacoes): filtros e geração do PDF (utils/relatorios.js) -->
<div class="modal fade" id="modal_relatorios" tabindex="-1" role="dialog" aria-labelledby="titulo_relatorios" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <div>
                    <h5 class="modal-title" id="titulo_relatorios">Relatórios de operações</h5>
                    <div class="grid-subtitulo">Os mesmos relatórios do SAX desktop, em PDF.</div>
                </div>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <form id="form_relatorio" onsubmit="return false">
                    <div class="form-group">
                        <label for="rel_tipo" class="obrigatorio">Relatório</label>
                        <select id="rel_tipo" class="form-control">
                            <option value="operacoes">Relatório de operações</option>
                            <option value="producao_final">Relatório de produção final</option>
                            <option value="externa_pendente">Produção externa pendente</option>
                            <option value="externa_pagamentos">Produção externa com dados financeiros</option>
                        </select>
                        <div class="ajuda" id="rel_ajuda"></div>
                    </div>
                    <div class="form-row">
                        <div class="form-group col-md-6" data-rel="todos">
                            <label for="rel_filial">Empresa</label>
                            <select id="rel_filial" class="form-control"><option value="">Todas as liberadas</option></select>
                        </div>
                        <div class="form-group col-md-6" data-rel="todos">
                            <label for="rel_tipo_celula">Tipo de célula</label>
                            <select id="rel_tipo_celula" class="form-control" data-segmentos>
                                <option value="" selected>Todas</option>
                                <option value="I">Interna</option>
                                <option value="E">Externa</option>
                            </select>
                        </div>
                        <div class="form-group col-md-6" data-rel="operacoes externa">
                            <label for="rel_celula">Célula de trabalho</label>
                            <select id="rel_celula" class="form-control"><option value="">Todas</option></select>
                        </div>
                        <div class="form-group col-md-6" data-rel="operacoes externa">
                            <label for="rel_producao">Ordem de produção</label>
                            <input type="number" min="1" id="rel_producao" class="form-control" placeholder="Todas">
                        </div>
                        <div class="form-group col-md-6" data-rel="operacoes externa">
                            <label for="rel_situacao_op">Situação da ordem</label>
                            <select id="rel_situacao_op" class="form-control" data-segmentos>
                                <option value="" selected>Todas</option>
                                <option value="A">Aberta</option>
                                <option value="E">Encerrada</option>
                            </select>
                        </div>
                        <div class="form-group col-md-6" data-rel="operacoes externa">
                            <label for="rel_situacao_operacao">Situação da operação</label>
                            <select id="rel_situacao_operacao" class="form-control">
                                <option value="">Todas</option>
                                <option value="NAO INICIADA">Não iniciada</option>
                                <option value="EM ANDAMENTO">Em andamento</option>
                                <option value="PAUSADA">Pausada</option>
                                <option value="FINALIZADO">Finalizada</option>
                            </select>
                        </div>
                        <div class="form-group col-md-6" data-rel="todos">
                            <label for="rel_fornecedor_texto" id="rel_fornecedor_rotulo">Fornecedor</label>
                            <div class="input-group">
                                <input type="text" id="rel_fornecedor_texto" class="form-control" readonly placeholder="Todos">
                                <input type="hidden" id="rel_fornecedor">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="rel_btn_fornecedor" aria-label="Escolher o fornecedor"><i class="fas fa-search"></i></button></div>
                            </div>
                        </div>
                        <div class="form-group col-md-6" data-rel="operacoes externa">
                            <label for="rel_tipo_apontamento">Tipo de apontamento</label>
                            <select id="rel_tipo_apontamento" class="form-control" data-segmentos>
                                <option value="" selected>Todos</option>
                                <option value="entrada">Entrada</option>
                                <option value="saida">Saída</option>
                            </select>
                        </div>
                        <div class="form-group col-6 col-md-3" data-rel="operacoes externa">
                            <label for="rel_apon_inicio">Apontamento de</label>
                            <input type="date" id="rel_apon_inicio" class="form-control">
                        </div>
                        <div class="form-group col-6 col-md-3" data-rel="operacoes externa">
                            <label for="rel_apon_fim">até</label>
                            <input type="date" id="rel_apon_fim" class="form-control">
                        </div>
                        <div class="form-group col-6 col-md-3" data-rel="todos">
                            <label for="rel_prod_inicio" id="rel_prod_rotulo">Produção de</label>
                            <input type="date" id="rel_prod_inicio" class="form-control">
                        </div>
                        <div class="form-group col-6 col-md-3" data-rel="todos">
                            <label for="rel_prod_fim">até</label>
                            <input type="date" id="rel_prod_fim" class="form-control">
                        </div>
                        <div class="form-group col-md-6" data-rel="todos">
                            <label for="rel_produto_texto">Produto</label>
                            <div class="input-group">
                                <input type="text" id="rel_produto_texto" class="form-control" readonly placeholder="Todos">
                                <input type="hidden" id="rel_produto">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="rel_btn_produto" aria-label="Escolher o produto"><i class="fas fa-search"></i></button></div>
                            </div>
                        </div>
                        <div class="form-group col-md-6" data-rel="todos">
                            <label for="rel_recurso_texto">Recurso</label>
                            <div class="input-group">
                                <input type="text" id="rel_recurso_texto" class="form-control" readonly placeholder="Todos">
                                <input type="hidden" id="rel_recurso">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="rel_btn_recurso" aria-label="Escolher o recurso"><i class="fas fa-search"></i></button></div>
                            </div>
                        </div>
                        <div class="form-group col-md-6" data-rel="todos">
                            <label for="rel_contrato_pedido">Contrato / pedido</label>
                            <input type="text" id="rel_contrato_pedido" class="form-control" maxlength="60" placeholder="Número do pedido ou contrato">
                        </div>
                    </div>
                </form>
            </div>
            <div class="modal-footer justify-content-between">
                <button type="button" class="btn btn-light border" id="rel_limpar"><i class="fas fa-eraser mr-1"></i>Limpar</button>
                <div>
                    <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
                    <button type="button" class="btn btn-primary" id="rel_gerar"><i class="fas fa-file-pdf mr-1"></i>Gerar PDF</button>
                </div>
            </div>
        </div>
    </div>
</div>
