<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Blocos do resumo do balancete</h1>
                <p>Os grupos de contas do resumo do balancete, na ordem em que aparecem, e como cada um entra no resultado.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-resumo-do-balancete', 'o resumo do balancete') ?>
                <a class="btn btn-outline-secondary" href="<?= base_url('accounting/trial_balance_summary') ?>" <?= bloqueio_permissao('167.02') ?>>
                    <i class="fas fa-file-alt mr-1"></i> Ver o resumo
                </a>
                <button type="button" class="btn btn-primary" id="btnNovoBloco"><i class="fas fa-plus mr-1"></i> Novo bloco</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-bloco-inicial="<?= (int) $bloco ?>" <?= bloqueio_permissao('167.03', 'data-aviso-configurar') ?>>
    <div class="container-fluid">
        <div class="row">
            <div class="col-12 col-lg-5 mb-3">
                <div class="card h-100">
                    <div class="card-header d-flex justify-content-between align-items-center">
                        <h2 class="h6 mb-0">Blocos em ordem</h2>
                        <small class="text-muted" id="blocos_total"></small>
                    </div>
                    <div class="card-body p-0">
                        <ol class="list-group list-group-flush mb-0" id="lista_blocos" aria-label="Blocos do resumo"></ol>
                        <div class="p-3 text-muted d-none" id="blocos_vazio">
                            Nenhum bloco ainda. Clique em <strong>Novo bloco</strong> para criar o primeiro (por exemplo: Disponível, com as contas de caixa e bancos).
                        </div>
                    </div>
                    <div class="card-footer small text-muted">
                        <p class="mb-1"><strong>Como o resultado é calculado:</strong> cada bloco soma (+), subtrai (−) ou não entra no resultado. Depois do bloco que tiver uma <em>linha de diferença</em>, o resumo mostra o resultado acumulado até ele.</p>
                        <p class="mb-0">Exemplo: Disponível (+), Depósitos judiciais (+) e Provisões (−) com a linha "Diferença I" mostram Disponível + Depósitos − Provisões.</p>
                    </div>
                </div>
            </div>

            <div class="col-12 col-lg-7 mb-3">
                <form id="form-bloco" class="d-none" novalidate onsubmit="return false">
                    <div class="card">
                        <div class="card-header d-flex justify-content-between align-items-center">
                            <h2 class="h6 mb-0" id="titulo_form">Bloco</h2>
                            <button type="button" class="btn btn-sm btn-outline-danger" id="btnExcluirBloco"><i class="fas fa-trash-alt mr-1"></i> Excluir bloco</button>
                        </div>
                        <div class="card-body">
                            <div class="form-row">
                                <div class="form-group col-md-6">
                                    <label for="bloco_nome" class="obrigatorio">Nome do bloco</label>
                                    <input type="text" id="bloco_nome" class="form-control" maxlength="50" autocomplete="off">
                                    <div class="campo-alerta d-none" id="alerta_nome"></div>
                                </div>
                                <div class="form-group col-md-6">
                                    <label for="bloco_operacao">No resultado</label>
                                    <select id="bloco_operacao" class="form-control" data-segmentos>
                                        <option value="+" data-rotulo="Soma">Soma no resultado</option>
                                        <option value="-" data-rotulo="Subtrai">Subtrai do resultado</option>
                                        <option value="N" data-rotulo="Não entra">Não entra no resultado</option>
                                    </select>
                                </div>
                                <div class="form-group col-12">
                                    <label for="bloco_diferenca">Linha de diferença depois do bloco</label>
                                    <input type="text" id="bloco_diferenca" class="form-control" maxlength="80" autocomplete="off" placeholder="Vazio = sem linha (ex.: Diferença I = disponível + depósitos − provisões)">
                                    <small class="ajuda">Mostra, depois deste bloco, o resultado acumulado dos blocos até aqui.</small>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="card">
                        <div class="card-header d-flex justify-content-between align-items-center">
                            <h2 class="h6 mb-0">Contas do bloco <small class="text-muted" id="contas_total"></small></h2>
                            <button type="button" class="btn btn-sm btn-outline-secondary" id="btnAdicionarConta"><i class="fas fa-plus mr-1"></i> Adicionar conta</button>
                        </div>
                        <div class="card-body p-0">
                            <table class="table grid-padrao mb-0">
                                <thead><tr><th>Conta</th><th class="text-right" style="width: 1%"></th></tr></thead>
                                <tbody id="lista_contas"></tbody>
                            </table>
                            <p class="text-muted small px-3 py-2 mb-0">Conta sintética soma todas as analíticas abaixo dela no plano contábil. No total do bloco, cada conta analítica é somada uma vez só, mesmo que apareça em mais de uma linha.</p>
                        </div>
                    </div>

                    <div class="secoes-recolhiveis mt-3" id="secao_historico_bloco">
                        <?= $this->include('includes/historico_alteracoes') ?>
                    </div>

                    <div class="barra-acoes">
                        <button type="button" class="btn btn-outline-secondary" id="btnCancelarBloco">Cancelar</button>
                        <button type="button" class="btn btn-primary" id="btnSalvarBloco"><i class="fas fa-save mr-1"></i> Salvar</button>
                    </div>
                </form>
                <div class="card d-none" id="sem_selecao">
                    <div class="card-body text-muted">Escolha um bloco na lista para alterar, ou crie um novo.</div>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
