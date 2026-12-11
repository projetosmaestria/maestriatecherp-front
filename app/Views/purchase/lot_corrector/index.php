<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Corretor de lotes/séries</h1>
                <p>Acerte o saldo de cada lote no setor pelos movimentos e ligue lotes aos movimentos que ficaram sem lote</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-corretor-de-lotes-series', 'o corretor de lotes/séries') ?>
                <div class="btn-group">
                    <button <?= bloqueio_permissao('379.03') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnExportar">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Saldo dos lotes do produto</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('379.02', 'data-aviso-corrigir') ?> data-produto-inicial="<?= (int) ($produto_inicial ?? 0) ?>">
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false">
                    <div class="form-group filtro-largo">
                        <label for="filtro_produto_texto" class="obrigatorio">Produto</label>
                        <div class="input-group">
                            <input type="text" id="filtro_produto_texto" class="form-control" readonly placeholder="Escolha um produto que controla lote/série" aria-describedby="btnProduto">
                            <input type="hidden" id="filtro_produto">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btnProduto" title="Buscar produto"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas as liberadas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_setor">Setor</label>
                        <select id="filtro_setor" class="form-control">
                            <option value="">Todos os setores</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_funcao">O que corrigir</label>
                        <select id="filtro_funcao" class="form-control" data-segmentos>
                            <option value="saldos" data-rotulo="Saldo dos lotes" selected>Saldo dos lotes por setor</option>
                            <option value="movimentos" data-rotulo="Movimentos sem lote">Movimentos sem lote/série</option>
                        </select>
                    </div>
                    <div class="form-group so-movimentos d-none">
                        <label for="filtro_data_inicial">Movimento de</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group so-movimentos d-none">
                        <label for="filtro_data_final">até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group filtro-curto so-movimentos d-none">
                        <label for="filtro_ent_sai">Sentido</label>
                        <select id="filtro_ent_sai" class="form-control" data-segmentos>
                            <option value="" selected>Todos</option>
                            <option value="E">Entradas</option>
                            <option value="S">Saídas</option>
                        </select>
                    </div>
                    <div class="form-group so-movimentos d-none">
                        <label for="filtro_tipo">Tipo do movimento</label>
                        <select id="filtro_tipo" class="form-control">
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" class="btn btn-outline-secondary" id="btnLimpar"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
            </div>
        </div>

        <div class="card card-body py-3 text-muted" id="sem_produto">
            <span><i class="fas fa-info-circle mr-2"></i>Escolha o produto para ver o saldo dos lotes por setor ou os movimentos que ficaram sem lote/série.</span>
        </div>

        <!-- Saldo dos lotes por setor -->
        <div class="card tn-card-grid d-none" id="secao_saldos">
            <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                <h2 class="card-title mb-0 mr-auto">Saldo dos lotes por setor <small class="text-muted" id="qtd_saldos"></small></h2>
                <select id="filtro_situacao" class="form-control form-control-sm w-auto" data-segmentos aria-label="Mostrar">
                    <option value="corrigir" data-rotulo="Com diferença" selected>Só com diferença</option>
                    <option value="">Todos</option>
                </select>
            </div>
            <div class="card-body pb-1">
                <p class="ajuda mb-2 px-3" id="ajuda_saldos">O saldo pelos movimentos soma as entradas e tira as saídas de cada lote no setor (notas, produção, transferências, requisições, acertos, balanços e correções). Lote sem nenhum movimento fica como está.</p>
                <div id="resumo_setores" class="mb-2 px-3"></div>
                <table class="table grid-padrao w-100" id="grid_saldos">
                    <thead>
                        <tr>
                            <th></th>
                            <th>Setor</th>
                            <th>Lote / série</th>
                            <th class="text-right">Saldo atual</th>
                            <th class="text-right">Pelos movimentos</th>
                            <th class="text-right">Diferença</th>
                            <th>Situação</th>
                        </tr>
                    </thead>
                    <tbody></tbody>
                </table>
            </div>
            <div class="card-footer">
                <div class="form-row align-items-end">
                    <div class="form-group col-12 col-md mb-2 mb-md-0">
                        <label for="observacao_saldos" class="small mb-0">Observação (vai para o histórico)</label>
                        <input type="text" id="observacao_saldos" class="form-control" maxlength="200" placeholder="Ex.: conferência dos lotes depois do inventário">
                    </div>
                    <div class="form-group col-12 col-md-auto mb-0">
                        <button type="button" class="btn btn-primary btn-block" id="btnCorrigir" disabled><i class="fas fa-check mr-1"></i> Corrigir marcados</button>
                    </div>
                </div>
            </div>
        </div>

        <!-- Movimentos sem lote/série -->
        <div class="card tn-card-grid d-none" id="secao_movimentos">
            <div class="card-header">
                <h2 class="card-title mb-0">Movimentos sem lote/série <small class="text-muted" id="qtd_movimentos"></small></h2>
            </div>
            <div class="card-body pb-1">
                <p class="ajuda mb-2 px-3">Do mais antigo para o mais novo: ligue primeiro as entradas, depois as saídas (a saída só usa lote com saldo no setor). Ao ligar, o saldo do lote no setor já é ajustado.</p>
                <table class="table grid-padrao w-100" id="grid_movimentos">
                    <thead>
                        <tr>
                            <th></th>
                            <th>Data</th>
                            <th>Movimento</th>
                            <th>Setor</th>
                            <th class="text-right">Quantidade</th>
                            <th class="text-right">Ação</th>
                        </tr>
                    </thead>
                    <tbody></tbody>
                </table>
            </div>
        </div>

        <div class="secoes-recolhiveis d-none" id="secoes_produto">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
