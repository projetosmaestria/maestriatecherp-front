<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Balancete</h1>
                <p>Saldo anterior, débitos, créditos e saldo atual de cada conta do plano contábil na competência, ou o saldo de cada mês do exercício. Clique numa conta analítica para ver o razão dela.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-balancete', 'o balancete') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Balancete em PDF</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('166.01', 'data-aviso-razao') ?> <?= bloqueio_permissao('164.01', 'data-aviso-lancamentos') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-balancete" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_filial" class="obrigatorio">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_modo">Fechamento</label>
                        <select id="filtro_modo" class="form-control" data-segmentos>
                            <option value="mensal">Mensal</option>
                            <option value="anual">Anual</option>
                        </select>
                    </div>
                    <div class="form-group campo-mensal">
                        <label for="filtro_competencia" class="obrigatorio">Competência</label>
                        <input type="month" id="filtro_competencia" class="form-control" min="1901-01" max="2099-12">
                    </div>
                    <div class="form-group campo-anual filtro-curto">
                        <label for="filtro_exercicio" class="obrigatorio">Exercício</label>
                        <input type="number" id="filtro_exercicio" class="form-control" min="1901" max="2099" step="1" inputmode="numeric">
                    </div>
                    <div class="form-group">
                        <label for="filtro_nivel">Contas</label>
                        <select id="filtro_nivel" class="form-control" data-segmentos title="Sintético mostra só as contas sintéticas (os totais de cada grupo)">
                            <option value="analitico" data-rotulo="Analítico">Analítico (todas)</option>
                            <option value="sintetico" data-rotulo="Sintético">Sintético (só as sintéticas)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo_conta">Tipo de conta</label>
                        <select id="filtro_tipo_conta" class="form-control">
                            <option value="todas">Todas</option>
                            <option value="A">Ativo</option>
                            <option value="P">Passivo</option>
                            <option value="L">Patrimônio líquido</option>
                            <option value="patrimoniais">Patrimoniais (ativo, passivo e patrimônio líquido)</option>
                            <option value="R">Resultado</option>
                            <option value="C">Compensação</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_zeradas">Contas zeradas</label>
                        <select id="filtro_zeradas" class="form-control" data-segmentos title="Contas sem saldo e sem movimento no período">
                            <option value="N">Ocultar</option>
                            <option value="S">Mostrar</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_resultado">Contas de resultado</label>
                        <select id="filtro_resultado" class="form-control" data-segmentos title="Partir do zero (como o relatório do desktop) ou acumular o saldo anterior (o &quot;Ignorar lançamentos da apuração&quot; do desktop)">
                            <option value="N" data-rotulo="Do zero">Partir do zero</option>
                            <option value="S" data-rotulo="Acumular">Acumular o saldo</option>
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
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código reduzido, parte do código contábil ou do nome" title="Mostra as contas encontradas e as sintéticas acima delas; os totais continuam sendo os do balancete inteiro">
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

        <div class="alert alert-warning d-none mb-3" id="alerta_balancete" role="alert"></div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="row mb-2 mx-0 px-2 pt-3" id="cabecalho_balancete">
                    <div class="col-12 col-lg-4 mb-2">
                        <div class="text-muted small">Período</div>
                        <div id="bal_periodo">—</div>
                        <div class="grid-subtitulo" id="bal_base"></div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small">Contas</div>
                        <div id="bal_contas" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2 so-mensal">
                        <div class="text-muted small">Total de débitos</div>
                        <div id="bal_debitos" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2 so-mensal">
                        <div class="text-muted small">Total de créditos</div>
                        <div id="bal_creditos" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2 so-mensal">
                        <div class="text-muted small">Diferença</div>
                        <div id="bal_diferenca" class="grid-numero">—</div>
                    </div>
                </div>
                <div id="datatable-balancete"></div>
                <div class="small text-muted px-2 mt-2 d-none" id="nota_anual">
                    Anual: saldo de cada conta no fim do mês; valor negativo = saldo devedor, positivo = credor. O total é o saldo do último mês.
                    Meses marcados com <i class="fas fa-lock-open"></i> estão com a competência em aberto (ou não cadastrada): o saldo é calculado pelos lançamentos e pode mudar.
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
