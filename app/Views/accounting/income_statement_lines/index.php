<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Linhas do DRE contábil</h1>
                <p>As linhas do DRE, na ordem em que aparecem, e as contas de cada uma. Valem para todas as empresas.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-dre-contabil', 'as linhas do DRE contábil') ?>
                <a class="btn btn-outline-secondary" href="<?= base_url('accounting/income_statement') ?>" <?= bloqueio_permissao('167.05') ?>>
                    <i class="fas fa-file-alt mr-1"></i> Ver o DRE
                </a>
                <button type="button" class="btn btn-primary" id="btnNovaLinha"><i class="fas fa-plus mr-1"></i> Nova linha</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-linha-inicial="<?= (int) $linha ?>" <?= bloqueio_permissao('167.06', 'data-aviso-configurar') ?>>
    <div class="container-fluid">
        <div class="row">
            <div class="col-12 col-lg-5 mb-3">
                <div class="card h-100">
                    <div class="card-header d-flex justify-content-between align-items-center">
                        <h2 class="h6 mb-0">Linhas em ordem</h2>
                        <small class="text-muted ml-auto" id="linhas_total"></small>
                    </div>
                    <div class="card-body p-0">
                        <ol class="list-group list-group-flush mb-0" id="lista_linhas" aria-label="Linhas do DRE"></ol>
                        <div class="p-3 text-muted d-none" id="linhas_vazio">
                            <p>Nenhuma linha ainda. O modelo pronto cria as linhas da receita bruta ao lucro líquido; depois é só ligar as contas do seu plano a cada uma.</p>
                            <button type="button" class="btn btn-primary" id="btnModelo"><i class="fas fa-magic mr-1"></i> Usar o modelo pronto</button>
                        </div>
                    </div>
                    <div class="card-footer small text-muted">
                        <p class="mb-1"><strong>Contas</strong>: soma o valor das contas da linha. Receita entra positiva e despesa, negativa.</p>
                        <p class="mb-1"><strong>Subtotal</strong>: soma todas as linhas de contas acima dele.</p>
                        <p class="mb-0">Cada conta analítica entra uma vez só, na linha da conta configurada mais próxima dela no plano.</p>
                    </div>
                </div>
            </div>

            <div class="col-12 col-lg-7 mb-3">
                <form id="form-linha" class="d-none" novalidate onsubmit="return false">
                    <div class="card">
                        <div class="card-header d-flex justify-content-between align-items-center">
                            <h2 class="h6 mb-0" id="titulo_form">Linha</h2>
                            <button type="button" class="btn btn-sm btn-outline-danger ml-auto" id="btnExcluirLinha"><i class="fas fa-trash-alt mr-1"></i> Excluir linha</button>
                        </div>
                        <div class="card-body">
                            <div class="form-row">
                                <div class="form-group col-12">
                                    <label for="linha_tipo" class="obrigatorio">Tipo</label>
                                    <select id="linha_tipo" class="form-control" data-segmentos>
                                        <option value="CONTAS">Contas</option>
                                        <option value="SUBTOTAL">Subtotal</option>
                                    </select>
                                    <small class="ajuda" id="ajuda_tipo"></small>
                                </div>
                                <div class="form-group col-12">
                                    <label for="linha_nome" class="obrigatorio">Nome da linha</label>
                                    <input type="text" id="linha_nome" class="form-control" maxlength="120" autocomplete="off">
                                    <div class="campo-alerta d-none" id="alerta_nome"></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="card campo-contas">
                        <div class="card-header d-flex justify-content-between align-items-center">
                            <h2 class="h6 mb-0">Contas da linha <small class="text-muted" id="contas_total"></small></h2>
                            <button type="button" class="btn btn-sm btn-outline-secondary ml-auto" id="btnAdicionarConta"><i class="fas fa-plus mr-1"></i> Adicionar conta</button>
                        </div>
                        <div class="card-body p-0">
                            <table class="table grid-padrao mb-0">
                                <thead><tr><th>Conta</th><th class="text-right" style="width: 1%"></th></tr></thead>
                                <tbody id="lista_contas"></tbody>
                            </table>
                            <p class="text-muted small px-3 py-2 mb-0">Só contas de resultado. Uma conta só pode estar em uma linha. Conta sintética soma as analíticas abaixo dela, menos as que têm linha própria.</p>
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
                <div class="card d-none" id="card_livres">
                    <div class="card-header"><h2 class="h6 mb-0">Contas de resultado sem linha <small class="text-muted" id="livres_total"></small></h2></div>
                    <div class="card-body">
                        <p class="text-muted small">Se uma delas tiver lançamento, o valor fica fora do resultado do DRE, e a tela do DRE avisa.</p>
                        <ul class="list-unstyled mb-0 small" id="lista_livres" style="max-height: 22rem; overflow-y: auto"></ul>
                    </div>
                </div>
                <div class="card d-none" id="sem_selecao">
                    <div class="card-body text-muted">Escolha uma linha na lista para alterar, ou crie uma nova.</div>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
