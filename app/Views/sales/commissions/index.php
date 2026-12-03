<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Gerenciador de comissões</h1>
                <p>Comissões dos vendedores e indicações geradas no faturamento: conferir, liberar, ajustar e gerar o pagamento no contas a pagar</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-gerenciador-de-comissoes', 'o gerenciador de comissões') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btnAcoesSelecionadas"
                        title="Liberar, bloquear ou ajustar as comissões marcadas na grid">
                        <i class="fas fa-tasks mr-1"></i> <span class="rotulo-selecionadas">Selecionadas</span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com as comissões marcadas</h6>
                        <a class="dropdown-item" href="#" <?= bloqueio_permissao(['072.03', '072.04']) ?: 'data-lote="liberar"' ?>><i class="fas fa-unlock fa-fw mr-2 text-success"></i>Liberar</a>
                        <a class="dropdown-item" href="#" <?= bloqueio_permissao(['072.03', '072.04']) ?: 'data-lote="bloquear"' ?>><i class="fas fa-lock fa-fw mr-2 text-secondary"></i>Bloquear</a>
                        <a class="dropdown-item" href="#" <?= bloqueio_permissao(['072.03', '072.04']) ?: 'data-lote="ajustar"' ?>><i class="fas fa-percentage fa-fw mr-2 text-muted"></i>Ajustar % / valor</a>
                        <a class="dropdown-item" href="#" <?= bloqueio_permissao('344.01') ?: 'data-lote="recalcular"' ?> title="Calcula de novo pelas regras de hoje (Gerador de comissões), mostra a diferença e grava depois da confirmação"><i class="fas fa-calculator fa-fw mr-2 text-primary"></i>Recalcular pelo gerador</a>
                        <div class="dropdown-divider"></div>
                        <a class="dropdown-item" href="#" data-lote="limpar-selecao"><i class="fas fa-times fa-fw mr-2 text-muted"></i>Desmarcar todas</a>
                    </div>
                </div>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" <?= bloqueio_permissao('072.08') ?> data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" <?= bloqueio_permissao('072.08') ?> data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" <?= bloqueio_permissao('365.01') ?> data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório de comissões (PDF, por vendedor)</a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary" <?= bloqueio_permissao('072.03') ?: 'id="btnGerarPagamento" disabled' ?>
                    title="Gerar no contas a pagar o pagamento das comissões liberadas marcadas (um vendedor por vez)">
                    <i class="fas fa-money-check-alt mr-1"></i> <span class="rotulo-pagamento">Gerar pagamento</span>
                </button>
            </div>
        </header>
    </div>
</div>

<?php
// Ações da linha, da prévia e dos modais: sem a permissão o item aparece e o clique mostra o aviso
$avisosAcoes = [
    'liberar' => ['072.03', '072.04'], 'bloquear' => ['072.03', '072.04'], 'ajustar' => ['072.03', '072.04'],
    'pagar' => '072.03', 'estornar' => ['072.03', '115.04'],
    // Comissões por item: ver exige os dados restritos; gravar, também a 072.03
    'itens' => '072.04', 'itens_gravar' => ['072.03', '072.04'],
    'faturamento' => '033.01', 'receber' => '102.01', 'pagar_titulo' => '115.01',
    // Opção "Contas a receber do vendedor" do relatório e da planilha: dados restritos e consultar o contas a receber
    'contas_receber' => ['072.04', '102.01'],
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
$hoje = date('Y-m-d');
?>
<div class="content tela" <?= $atributosAvisos ?>
    data-restritos="<?= $restritos ? 1 : 0 ?>" data-base-efetiva="<?= $base_efetiva ? 1 : 0 ?>" data-outros-vendedores="<?= $outros_vendedores ? 1 : 0 ?>"
    data-historico="<?= has_permission('065.01') ? 1 : 0 ?>" data-itens-relatorio="<?= !empty($itens_relatorio) ? 1 : 0 ?>" data-usuario="<?= (int) $usuario['codigo'] ?>" data-usuario-nome="<?= esc($usuario['nome'], 'attr') ?>"
    data-aviso-vendedor="<?= $outros_vendedores ? '' : esc(aviso_permissao('072.02'), 'attr') ?>" data-hoje="<?= $hoje ?>">
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="<?= $restritos ? 'Cliente (nome, fantasia ou código) ou nº do faturamento' : 'Cliente (nome, fantasia ou código)' ?>">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor_texto">Vendedor/indicação</label>
                        <div class="input-group">
                            <input type="text" id="filtro_vendedor_texto" class="form-control" readonly placeholder="Todos">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-default" id="btnFiltroVendedor" title="Escolher o vendedor ou a indicação"
                                    <?= $outros_vendedores ? '' : bloqueio_permissao('072.02') ?>><i class="fa fa-search"></i></button>
                            </div>
                        </div>
                        <input type="hidden" id="filtro_vendedor">
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control">
                            <option value="">Todas</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_liberado">Liberadas</label>
                        <select id="filtro_liberado" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="S">Sim</option>
                            <option value="N">Não</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_pago">Pagas</label>
                        <select id="filtro_pago" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <option value="S">Sim</option>
                            <option value="N">Não</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_tipo_data">Período por</label>
                        <select id="filtro_tipo_data" class="form-control">
                            <?php foreach ($tipos_data as $valor => $rotulo): ?>
                                <option value="<?= esc($valor, 'attr') ?>"><?= esc($rotulo) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_inicial">De</label>
                        <input type="date" id="filtro_data_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_data_final">Até</label>
                        <input type="date" id="filtro_data_final" class="form-control">
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_faturamento">Faturamento</label>
                        <input type="text" inputmode="numeric" id="filtro_faturamento" class="form-control" autocomplete="off" placeholder="Nº"
                            <?= $restritos ? '' : 'disabled title="O filtro pelo número do faturamento exige a permissão de dados restritos (072.04)"' ?>>
                    </div>
                    <div class="form-group filtro-curto">
                        <label for="filtro_parcela">Parcela</label>
                        <input type="text" inputmode="numeric" id="filtro_parcela" class="form-control" autocomplete="off" placeholder="Nº">
                    </div>
                    <div class="form-group">
                        <label for="filtro_base">Base exibida</label>
                        <select id="filtro_base" class="form-control" data-segmentos <?= $base_efetiva ? '' : 'disabled title="A base efetiva exige a permissão 072.05"' ?>>
                            <?php if ($base_efetiva): ?><option value="efetiva">Base efetiva</option><?php endif ?>
                            <option value="venda">Venda/parcela</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer informação da comissão, do faturamento, do cliente ou do título a receber">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros (volta ao cadastro do mês corrente)">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <div class="alert alert-warning d-none" id="aviso_comissoes" role="status"></div>
        <div class="painel-indicadores" id="totais_filtrados" aria-live="polite" aria-label="Totais das comissões filtradas"></div>

        <section class="card tn-card-grid" aria-label="Comissões">
            <div class="card-body">
                <div class="tela-resumo mt-0 mb-2" id="resumo_selecionadas" aria-live="polite"></div>
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
