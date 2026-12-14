<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Previsão e realização trimestral</h1>
                <p>Previsto no cenário × realizado na contabilidade em até três meses, conta a conta, com o acumulado do ano.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-previsao-e-realizacao-trimestral', 'a previsão e realização trimestral') ?>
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
                <form id="filtros-trimestral" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_filial" class="obrigatorio">Empresa</label>
                        <select id="filtro_filial" class="form-control"></select>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_exercicio" class="obrigatorio">Ano</label>
                        <input type="number" id="filtro_exercicio" class="form-control" min="1901" max="2099" step="1" inputmode="numeric">
                    </div>
                    <div class="form-group">
                        <label for="filtro_trimestre">Trimestre</label>
                        <select id="filtro_trimestre" class="form-control" data-segmentos title="Atalho para o mês inicial de cada trimestre">
                            <option value="1">1º</option>
                            <option value="4">2º</option>
                            <option value="7">3º</option>
                            <option value="10">4º</option>
                            <option value="" data-rotulo="Outro">Outro mês inicial</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_mes_inicial" class="obrigatorio">Mês inicial</label>
                        <select id="filtro_mes_inicial" class="form-control" title="Mostra até 3 meses a partir dele, sem passar de dezembro">
                            <option value="1">Janeiro</option><option value="2">Fevereiro</option><option value="3">Março</option>
                            <option value="4">Abril</option><option value="5">Maio</option><option value="6">Junho</option>
                            <option value="7">Julho</option><option value="8">Agosto</option><option value="9">Setembro</option>
                            <option value="10">Outubro</option><option value="11">Novembro</option><option value="12">Dezembro</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="filtro_cenario" class="obrigatorio">Cenário</label>
                        <select id="filtro_cenario" class="form-control" title="Ao trocar a empresa ou o ano, vem o último cenário do ano"></select>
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
                        <select id="filtro_zeradas" class="form-control" data-segmentos title="Contas sem previsto e sem realizado no período e no ano">
                            <option value="N">Ocultar</option>
                            <option value="S">Mostrar</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_todos">Previsto das sintéticas</label>
                        <select id="filtro_todos" class="form-control" data-segmentos title="&quot;Todos os itens&quot; soma também os itens da previsão que o plano financeiro marca para não totalizar no resultado">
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
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar conta</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Código reduzido, parte do código contábil ou do nome" title="Mostra as contas encontradas e as sintéticas acima delas; os totais continuam sendo os do relatório inteiro">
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

        <div class="alert alert-warning d-none mb-3" id="alerta_trimestral" role="alert"></div>

        <div class="card tn-card-grid">
            <div class="card-body">
                <div class="row mb-2 mx-0 px-2 pt-3">
                    <div class="col-12 col-lg-4 mb-2">
                        <div class="text-muted small">Período</div>
                        <div id="tr_periodo">—</div>
                        <div class="grid-subtitulo" id="tr_cenario"></div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small" id="tr_rotulo_ano">Resultado previsto no ano</div>
                        <div id="tr_previsto" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small">Resultado realizado no ano</div>
                        <div id="tr_realizado" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small">Diferença</div>
                        <div id="tr_diferenca" class="grid-numero">—</div>
                    </div>
                    <div class="col-6 col-lg-2 mb-2">
                        <div class="text-muted small">% realizado</div>
                        <div id="tr_percentual" class="grid-numero">—</div>
                    </div>
                </div>
                <div id="datatable-trimestral"></div>
                <div class="small text-muted px-2 mt-2">
                    Valores do lado natural da conta (despesa = débito, receita = crédito); negativo = do lado contrário.
                    Diferença: despesa = previsto − realizado; receita = realizado − previsto. <span class="text-success">Positivo = favorável</span>, <span class="text-danger">negativo = desfavorável</span>.
                    O acumulado vai de janeiro até o último mês mostrado.
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><h3 class="card-title">Totais</h3></div>
            <div class="card-body p-0 table-responsive">
                <table class="table table-sm mb-0 text-nowrap" id="tabela_totais">
                    <thead></thead>
                    <tbody></tbody>
                </table>
            </div>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
