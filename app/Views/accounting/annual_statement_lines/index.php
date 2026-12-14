<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Linhas do demonstrativo anual</h1>
                <p>As linhas do demonstrativo anual, na ordem em que aparecem: contas, líquidos, subtotais e linhas informativas.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-linhas-do-demonstrativo-anual', 'as linhas do demonstrativo anual') ?>
                <a class="btn btn-outline-secondary" href="<?= base_url('accounting/annual_statement') ?>" <?= bloqueio_permissao('169.02') ?>>
                    <i class="fas fa-file-alt mr-1"></i> Ver o demonstrativo
                </a>
                <button type="button" class="btn btn-primary" id="btnNovaLinha"><i class="fas fa-plus mr-1"></i> Nova linha</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-linha-inicial="<?= (int) $linha ?>" <?= bloqueio_permissao('169.03', 'data-aviso-configurar') ?>>
    <div class="container-fluid">
        <div class="row">
            <div class="col-12 col-lg-5 mb-3">
                <div class="card h-100">
                    <div class="card-header d-flex justify-content-between align-items-center">
                        <h2 class="h6 mb-0">Linhas em ordem</h2>
                        <small class="text-muted" id="linhas_total"></small>
                    </div>
                    <div class="card-body p-0">
                        <ol class="list-group list-group-flush mb-0" id="lista_linhas" aria-label="Linhas do demonstrativo"></ol>
                        <div class="p-3 text-muted d-none" id="linhas_vazio">
                            Nenhuma linha ainda. Clique em <strong>Nova linha</strong> para criar a primeira (por exemplo: Energia elétrica, com a conta de energia).
                        </div>
                    </div>
                    <div class="card-footer small text-muted">
                        <p class="mb-1"><strong>Tipos de linha:</strong></p>
                        <ul class="pl-3 mb-1">
                            <li><strong>Contas</strong>: o movimento de uma conta ou de várias somadas (conta sintética soma as analíticas abaixo dela).</li>
                            <li><strong>Líquido</strong>: soma das linhas de contas logo acima (ex.: energia − energia recuperada).</li>
                            <li><strong>Subtotal</strong>: soma de todas as linhas de contas acima dele.</li>
                            <li><strong>Informativa</strong>: aparece depois do total geral, sem entrar nele (ex.: a receita do ano).</li>
                        </ul>
                        <p class="mb-0">Cada conta analítica entra uma vez só, na linha da conta configurada mais próxima dela no plano.</p>
                    </div>
                </div>
            </div>

            <div class="col-12 col-lg-7 mb-3">
                <form id="form-linha" class="d-none" novalidate onsubmit="return false">
                    <div class="card">
                        <div class="card-header d-flex justify-content-between align-items-center">
                            <h2 class="h6 mb-0" id="titulo_form">Linha</h2>
                            <button type="button" class="btn btn-sm btn-outline-danger" id="btnExcluirLinha"><i class="fas fa-trash-alt mr-1"></i> Excluir linha</button>
                        </div>
                        <div class="card-body">
                            <div class="form-row">
                                <div class="form-group col-12">
                                    <label for="linha_tipo" class="obrigatorio">Tipo</label>
                                    <select id="linha_tipo" class="form-control" data-segmentos>
                                        <option value="C" data-rotulo="Contas">Contas</option>
                                        <option value="L" data-rotulo="Líquido">Líquido</option>
                                        <option value="S" data-rotulo="Subtotal">Subtotal</option>
                                        <option value="I" data-rotulo="Informativa">Informativa</option>
                                    </select>
                                    <small class="ajuda" id="ajuda_tipo"></small>
                                </div>
                                <div class="form-group col-md-8">
                                    <label for="linha_nome" id="rotulo_nome">Nome da linha</label>
                                    <input type="text" id="linha_nome" class="form-control" maxlength="80" autocomplete="off">
                                    <small class="ajuda" id="ajuda_nome"></small>
                                    <div class="campo-alerta d-none" id="alerta_nome"></div>
                                </div>
                                <div class="form-group col-md-4 campo-liquido">
                                    <label for="linha_qtde" class="obrigatorio">Linhas de contas acima</label>
                                    <input type="number" id="linha_qtde" class="form-control" min="1" max="20" step="1" inputmode="numeric">
                                    <small class="ajuda">Quantas linhas de contas logo acima o líquido soma.</small>
                                    <div class="campo-alerta d-none" id="alerta_qtde"></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="card campo-contas">
                        <div class="card-header d-flex justify-content-between align-items-center">
                            <h2 class="h6 mb-0">Contas da linha <small class="text-muted" id="contas_total"></small></h2>
                            <button type="button" class="btn btn-sm btn-outline-secondary" id="btnAdicionarConta"><i class="fas fa-plus mr-1"></i> Adicionar conta</button>
                        </div>
                        <div class="card-body p-0">
                            <table class="table grid-padrao mb-0">
                                <thead><tr><th>Conta</th><th class="text-right" style="width: 1%"></th></tr></thead>
                                <tbody id="lista_contas"></tbody>
                            </table>
                            <p class="text-muted small px-3 py-2 mb-0">Uma conta só pode estar em uma linha. Conta sintética soma as analíticas abaixo dela, menos as que têm linha própria.</p>
                        </div>
                    </div>

                    <div class="secoes-recolhiveis mt-3" id="secao_historico_linha">
                        <?= $this->include('includes/historico_alteracoes') ?>
                    </div>

                    <div class="barra-acoes">
                        <button type="button" class="btn btn-outline-secondary" id="btnCancelarLinha">Cancelar</button>
                        <button type="button" class="btn btn-primary" id="btnSalvarLinha"><i class="fas fa-save mr-1"></i> Salvar</button>
                    </div>
                </form>
                <div class="card d-none" id="sem_selecao">
                    <div class="card-body text-muted">Escolha uma linha na lista para alterar, ou crie uma nova.</div>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
