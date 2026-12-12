<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Previsão e realização</h1>
                <p>Previsto no cenário × realizado na contabilidade em cada conta de receita e despesa da competência, com a diferença e o % realizado.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-previsao-e-realizacao', 'a previsão e realização') ?>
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

<div class="content tela" <?= bloqueio_permissao('166.01', 'data-aviso-razao') ?>>
    <div class="container-fluid">
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-previsto" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_filial" class="obrigatorio">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_competencia" class="obrigatorio">Competência</label>
                        <input type="month" id="filtro_competencia" class="form-control" min="1901-01" max="2099-12">
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_cenario" class="obrigatorio">Cenário</label>
                        <select id="filtro_cenario" class="form-control" title="Ao trocar a empresa ou o ano, vem o último cenário do ano"></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_nivel">Contas</label>
                        <select id="filtro_nivel" class="form-control" data-segmentos title="Sintético mostra só as contas sintéticas (os totais de cada grupo)">
                            <option value="analitico" data-rotulo="Analítico">Analítico (todas)</option>
                            <option value="sintetico" data-rotulo="Sintético">Sintético (só as sintéticas)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_zeradas">Contas zeradas</label>
                        <select id="filtro_zeradas" class="form-control" data-segmentos title="Contas sem previsto e sem realizado">
                            <option value="N">Ocultar</option>
                            <option value="S">Mostrar</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_todos">Previsto das sintéticas</label>
                        <select id="filtro_todos" class="form-control" data-segmentos title="&quot;Todos os itens&quot; soma também os itens da previsão que o plano financeiro marca para não totalizar no resultado (o &quot;Listar todos os itens da previsão&quot; do desktop)">
                            <option value="N" data-rotulo="Do resultado">Só os itens do resultado</option>
                            <option value="S" data-rotulo="Todos os itens">Todos os itens da previsão</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_reduzido">Código reduzido</label>
                        <select id="filtro_reduzido" class="form-control" data-segmentos>
                            <option value="S">Mostrar</option>
                            <option value="N">Ocultar</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_codigo">Código contábil</label>
                        <select id="filtro_codigo" class="form-control" data-segmentos>
                            <option value="S">Mostrar</option>
                            <option value="N">Ocultar</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_coluna">Coluna de outro mês</label>
                        <select id="filtro_coluna" class="form-control" data-segmentos title="Acrescenta a previsão de outro mês ou cenário e o quadro do rateio (o &quot;Adicionar coluna do cenário&quot; do desktop)">
                            <option value="N">Não</option>
                            <option value="S">Sim</option>
                        </select>
                    </div>
                    <div class="form-group campo-coluna d-none">
                        <label for="filtro_coluna_mes" class="obrigatorio">Mês da coluna</label>
                        <input type="month" id="filtro_coluna_mes" class="form-control" min="1901-01" max="2099-12" title="Padrão: a competência + 2 meses">
                    </div>
                    <div class="form-group filtro-largo campo-coluna d-none">
                        <label for="filtro_coluna_cenario" class="obrigatorio">Cenário da coluna</label>
                        <select id="filtro_coluna_cenario" class="form-control" title="Padrão: o mesmo cenário quando a coluna é do mesmo ano; senão, o último cenário do ano da coluna"></select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar conta</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código reduzido, parte do código contábil ou do nome" title="Mostra as contas encontradas e as sintéticas acima delas; o saldo final continua sendo o do relatório inteiro">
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

        <div class="alert alert-warning d-none mb-3" id="alerta_previsto" role="alert"></div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="row mb-2 mx-0 px-2 pt-3" id="cabecalho_previsto">
                    <div class="col-12 col-lg-4 mb-2">
                        <div class="text-muted small">Competência</div>
                        <div id="pr_periodo">—</div>
                        <div class="grid-subtitulo" id="pr_cenario"></div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small">Resultado previsto</div>
                        <div id="pr_previsto" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small">Resultado realizado</div>
                        <div id="pr_realizado" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small">Diferença</div>
                        <div id="pr_diferenca" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small">% realizado</div>
                        <div id="pr_percentual" class="grid-numero">—</div>
                    </div>
                </div>
                <div id="datatable-previsto"></div>
                <div class="small text-muted px-2 mt-2">
                    Valores do lado natural da conta (despesa = débito, receita = crédito); negativo = do lado contrário.
                    Diferença: despesa = previsto − realizado; receita = realizado − previsto. <span class="text-success">Positivo = favorável</span>, <span class="text-danger">negativo = desfavorável</span>.
                </div>
            </div>
        </div>

        <div class="row">
            <div class="col-12 col-xl-7">
                <div class="card">
                    <div class="card-header"><h3 class="card-title">Saldo final</h3></div>
                    <div class="card-body p-0 table-responsive">
                        <table class="table table-sm mb-0" id="tabela_saldo_final">
                            <thead><tr><th></th><th class="text-right">Previsto</th><th class="text-right">Realizado</th><th class="text-right">Diferença</th><th class="text-right">% realizado</th><th class="text-right coluna-extra d-none" id="saldo_coluna_rotulo"></th></tr></thead>
                            <tbody></tbody>
                        </table>
                    </div>
                </div>
            </div>
            <div class="col-12 col-xl-5">
                <div class="card d-none" id="card_rateio">
                    <div class="card-header"><h3 class="card-title">Rateio</h3></div>
                    <div class="card-body p-0">
                        <table class="table table-sm mb-0">
                            <tbody>
                                <tr><td id="rateio_rotulo">Valor previsto</td><td class="text-right grid-numero" id="rateio_previsto">—</td></tr>
                                <tr><td title="Resultado realizado na competência">Diferença a compensar</td><td class="text-right grid-numero" id="rateio_compensar">—</td></tr>
                                <tr class="font-weight-bold"><td>Saldo a ser rateado</td><td class="text-right grid-numero" id="rateio_saldo">—</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
                <div class="card">
                    <div class="card-body">
                        <div class="form-group mb-0">
                            <label for="filtro_informacoes">Informações adicionais <small class="text-muted">(saem no fim do PDF; não são gravadas)</small></label>
                            <textarea id="filtro_informacoes" class="form-control" rows="3" maxlength="2000"></textarea>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
