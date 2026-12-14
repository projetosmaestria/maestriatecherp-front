<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Planejamento e realização em publicidade</h1>
                <p>Receitas e despesas das contas da publicidade, mês a mês, com o saldo do mês e o acumulado desde o saldo anterior.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-planejamento-e-realizacao-em-publicidade', 'o planejamento e realização em publicidade') ?>
                <button type="button" class="btn btn-outline-secondary" id="btnContas" <?= bloqueio_permissao('169.01') ?>>
                    <i class="fas fa-tasks mr-1"></i> Contas da publicidade
                </button>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('166.01', 'data-aviso-razao') ?> <?= bloqueio_permissao('169.01', 'data-aviso-gravar') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-publicidade" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_filial" class="obrigatorio">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_exercicio" class="obrigatorio">Ano</label>
                        <input type="number" id="filtro_exercicio" class="form-control" min="1901" max="2099" step="1" inputmode="numeric">
                    </div>
                    <div class="form-group">
                        <label for="filtro_ate" class="obrigatorio">Até a competência</label>
                        <select id="filtro_ate" class="form-control" title="Mostra de janeiro até este mês; vem com a última competência encerrada">
                            <option value="1">Janeiro</option><option value="2">Fevereiro</option><option value="3">Março</option>
                            <option value="4">Abril</option><option value="5">Maio</option><option value="6">Junho</option>
                            <option value="7">Julho</option><option value="8">Agosto</option><option value="9">Setembro</option>
                            <option value="10">Outubro</option><option value="11">Novembro</option><option value="12">Dezembro</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_contas">Contas</label>
                        <select id="filtro_contas" class="form-control" data-segmentos>
                            <option value="todas">Todas</option>
                            <option value="totalizadoras" data-rotulo="Totalizadoras">Totalizadoras (sintéticas)</option>
                            <option value="operacionais" data-rotulo="Operacionais">Operacionais (analíticas)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_zeradas">Contas zeradas</label>
                        <select id="filtro_zeradas" class="form-control" data-segmentos title="Contas marcadas sem movimento no período">
                            <option value="N">Ocultar</option>
                            <option value="S">Mostrar</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_reduzido">Código reduzido</label>
                        <select id="filtro_reduzido" class="form-control" data-segmentos>
                            <option value="S">Mostrar</option>
                            <option value="N">Ocultar</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar conta</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código reduzido, parte do código contábil ou do nome" title="Mostra as contas encontradas; os totais continuam sendo os do relatório inteiro">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <div class="alert alert-warning d-none mb-3" id="alerta_publicidade" role="alert"></div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="row mb-2 mx-0 px-2 pt-3">
                    <div class="col-12 col-lg-4 mb-2">
                        <div class="text-muted small">Período</div>
                        <div id="pb_periodo">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small" id="pb_rotulo_anterior">Saldo anterior</div>
                        <div class="d-flex align-items-center flex-wrap">
                            <span id="pb_anterior" class="grid-numero mr-2">—</span>
                            <button type="button" class="btn btn-link btn-sm p-0" id="btnSaldoAnterior" title="Alterar o saldo acumulado anterior">
                                <i class="fas fa-pen mr-1"></i>Alterar
                            </button>
                        </div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small" id="pb_rotulo_receitas">Receitas no ano</div>
                        <div id="pb_receitas" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small">Despesas no ano</div>
                        <div id="pb_despesas" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small">Saldo acumulado</div>
                        <div id="pb_acumulado" class="grid-numero font-weight-bold">—</div>
                    </div>
                </div>
                <div id="datatable-publicidade"></div>
                <div class="small text-muted px-2 mt-2">
                    Realizado pelos lançamentos contábeis de janeiro até a competência, sem os lotes de abertura e de encerramento,
                    do lado natural da conta (receita = crédito, despesa = débito); negativo = do lado contrário.
                    Clique numa conta para ver o razão dela no ano.
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><h3 class="card-title">Saldo do mês e acumulado</h3></div>
            <div class="card-body p-0 table-responsive">
                <table class="table table-sm mb-0 text-nowrap" id="tabela_totais">
                    <thead></thead>
                    <tbody></tbody>
                </table>
            </div>
        </div>

        <div class="secoes-recolhiveis" id="area_historico">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>
    </div>
</div>

<div class="modal fade" id="modal_contas" tabindex="-1" role="dialog" aria-labelledby="titulo_modal_contas" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="titulo_modal_contas">Contas da publicidade</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
                <p class="ajuda mb-2" id="contas_empresa"></p>
                <p class="ajuda mb-3">
                    Marque as contas de receita e de despesa que entram no relatório desta empresa. Uma receita marcada como
                    <strong>recuperação de despesa</strong> aparece no bloco das despesas e soma no saldo do mês.
                    Marcar uma conta sintética traz o total dela; as analíticas abaixo dela não são somadas de novo.
                </p>
                <div class="campo-busca-icone mb-3">
                    <i class="fas fa-search" aria-hidden="true"></i>
                    <input type="search" id="contas_busca" class="form-control" autocomplete="off" placeholder="Buscar conta pelo código ou pelo nome">
                </div>
                <div class="row">
                    <div class="col-12 col-lg-6 mb-3">
                        <h6 class="mb-2">Receitas <small class="text-muted" id="contas_qtd_R"></small></h6>
                        <div class="lista-contas border rounded" id="contas_R"></div>
                    </div>
                    <div class="col-12 col-lg-6 mb-3">
                        <h6 class="mb-2">Despesas <small class="text-muted" id="contas_qtd_D"></small></h6>
                        <div class="lista-contas border rounded" id="contas_D"></div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-primary" id="btnGravarContas"><i class="fas fa-check mr-1"></i> Salvar</button>
            </div>
        </div>
    </div>
</div>

<style>
    /* Listas de contas do modal "Contas da publicidade" (exclusivas desta tela) */
    #modal_contas .lista-contas { max-height: 22rem; overflow-y: auto; }
    #modal_contas .item-conta { display: flex; align-items: flex-start; gap: .5rem; padding: .4rem .6rem; border-bottom: 1px solid #eef1f4; }
    #modal_contas .item-conta:last-child { border-bottom: 0; }
    #modal_contas .item-conta label { margin: 0; font-weight: normal; flex: 1; cursor: pointer; }
    #modal_contas .item-conta .recuperacao { white-space: nowrap; font-size: .8rem; }
</style>

<?= $this->endSection() ?>
