<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Relatório personalizado de orçamentos e de ordens de serviço (botão Imprimir da consulta do SAX desktop, TFRM_RelatorioOrcamentos):
 * App\Libraries\RelatorioOrcamentos::pagina(). $tela, $t (configuração), $listagem (filtros trazidos da grid),
 * $limite (na hora × segundo plano), $usuario (codigo, nome).
 */
use App\Libraries\ListagemVendas;
use App\Libraries\RelatorioOrcamentos;

$faltaOutros = RelatorioOrcamentos::permissaoQueFalta($t, 'outros');
$faltaMargem = RelatorioOrcamentos::permissaoQueFalta($t, 'margem');
$podeOutros = $faltaOutros === '';
$ajuda = ListagemVendas::TELAS[$tela]['ajuda'];
// Campo de busca (modal compartilhado): texto visível + código no campo oculto que vai para a API
$busca = fn(string $nome, string $rotulo, string $vazio = 'Todos', string $extra = '') => '<div class="form-group"><label for="' . $nome . '_texto">' . $rotulo . '</label>'
    . '<div class="input-group"><input type="text" class="form-control rel-busca-texto" id="' . $nome . '_texto" readonly placeholder="' . $vazio . '" data-busca="' . $nome . '" ' . $extra . '>'
    . '<input type="hidden" name="' . $nome . '" id="' . $nome . '">'
    . '<div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="' . $nome . '" ' . $extra . ' aria-label="Buscar ' . mb_strtolower($rotulo) . '"><i class="fas fa-search"></i></button>'
    . '<button type="button" class="btn btn-outline-secondary rel-limpar-busca" data-limpar="' . $nome . '" ' . $extra . ' aria-label="Remover ' . mb_strtolower($rotulo) . '"><i class="fas fa-times"></i></button></div></div></div>';
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= esc($t['titulo']) ?></h1>
                <small class="text-muted">Os filtros e as opções do botão Imprimir do SAX desktop, em PDF, planilha ou CSV.</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda($ajuda[0], $ajuda[1]) ?>
                <a href="<?= base_url($t['rota']) ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-tela="<?= esc($tela) ?>" data-rota="<?= esc($t['rota']) ?>" data-plural="<?= esc($t['plural']) ?>" data-singular="<?= esc($t['singular']) ?>"
    <?= bloqueio_permissao($faltaOutros ?: $t['outros'], 'data-aviso-outros') ?> <?= bloqueio_permissao($faltaMargem ?: $t['margem'], 'data-aviso-margem') ?>>
    <div class="container-fluid">
        <form id="form-relatorio" novalidate onsubmit="return false" data-limite="<?= (int) $limite ?>">
            <script type="application/json" id="rel_dados"><?= json_encode(['listagem' => $listagem, 'usuario' => $usuario, 'pode_outros' => $podeOutros], JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE) ?></script>

            <div class="alert alert-light border d-none" id="rel_listagem">
                <div class="d-flex flex-wrap align-items-center" style="gap: .5rem">
                    <i class="fas fa-filter text-primary"></i>
                    <div class="flex-grow-1"><strong>Filtros trazidos da listagem:</strong> <span id="rel_listagem_texto"></span></div>
                    <button type="button" class="btn btn-sm btn-outline-secondary" id="rel_listagem_remover"><i class="fas fa-times mr-1"></i>Remover</button>
                </div>
            </div>

            <!-- Tipo e apresentação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Tipo de relatório</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="tipo">Tipo</label>
                                <select class="form-control" id="tipo" name="tipo" data-segmentos>
                                    <option value="analitico">Analítico</option>
                                    <option value="sintetico">Sintético</option>
                                </select>
                                <small class="ajuda" id="dica_tipo"></small>
                            </div>
                        </div>
                        <div class="col-6 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="agrupar">Agrupar por</label>
                                <select class="form-control" id="agrupar" name="agrupar">
                                    <option value="nenhum">Não agrupar</option>
                                    <option value="cliente">Cliente</option>
                                    <option value="vendedor">Vendedor</option>
                                    <option value="status">Status</option>
                                    <option value="empresa">Empresa</option>
                                    <option value="tipo_pedido">Tipo de pedido</option>
                                    <option value="estado">Estado do cliente</option>
                                    <?php if ($tela === 'os'): ?><option value="tipo_os">Tipo de OS</option><?php endif ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="ordem">Ordenar por</label>
                                <select class="form-control" id="ordem" name="ordem">
                                    <option value="codigo">Número</option>
                                    <option value="data">Data de cadastro</option>
                                    <option value="cliente">Cliente</option>
                                    <option value="vendedor">Vendedor</option>
                                    <option value="total">Maior total</option>
                                </select>
                                <small class="ajuda">Com agrupamento, a ordem vale dentro de cada grupo.</small>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="exibir_nome">Nome do cliente</label>
                                <select class="form-control" id="exibir_nome" name="exibir_nome">
                                    <option value="razao">Razão social / nome</option>
                                    <option value="fantasia">Nome fantasia / apelido</option>
                                    <option value="razao_fantasia">Razão social / fantasia</option>
                                    <option value="fantasia_razao">Fantasia / razão social</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="data_exibir">Data exibida</label>
                                <select class="form-control" id="data_exibir" name="data_exibir" data-segmentos>
                                    <option value="validade">Validade</option>
                                    <option value="previsao" data-rotulo="Previsão">Previsão de entrega</option>
                                    <option value="aprovacao">Aprovação</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-xl-8" id="opcoes_exibir">
                            <label class="d-block">Exibir</label>
                            <div class="d-flex flex-wrap" style="gap: .25rem 1.5rem">
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="exibir_produtos" name="exibir_produtos">
                                    <label class="custom-control-label" for="exibir_produtos">Produtos de cada registro</label>
                                </div>
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="exibir_servicos" name="exibir_servicos">
                                    <label class="custom-control-label" for="exibir_servicos">Serviços de cada registro</label>
                                </div>
                                <div class="custom-control custom-checkbox" <?= bloqueio_permissao($faltaMargem ?: $t['margem']) ?>>
                                    <input type="checkbox" class="custom-control-input" id="margem" name="margem" <?= $faltaMargem === '' ? '' : 'disabled' ?>>
                                    <label class="custom-control-label" for="margem">Custo e margem</label>
                                </div>
                            </div>
                            <small class="ajuda d-block mb-3">Produtos e serviços só no analítico. A margem usa o custo médio gravado em cada item (produtos + serviços − descontos − custo).</small>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Filtros principais -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Filtros</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="situacao">Situação</label>
                                <select class="form-control" id="situacao" name="situacao">
                                    <?php foreach ($t['situacoes'] as $valor => $nome): ?>
                                        <option value="<?= esc($valor) ?>" <?= $valor === $t['padrao'] ? 'selected' : '' ?>><?= esc($nome) ?></option>
                                    <?php endforeach ?>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="data_tipo">Período de</label>
                                <select class="form-control" id="data_tipo" name="data_tipo">
                                    <option value="cadastro">Cadastro</option>
                                    <?php if ($tela === 'pedidos'): ?><option value="pedido">Pedido (aprovação)</option><?php endif ?>
                                    <option value="entrega">Previsão de entrega</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-6 col-xl-3"><div class="form-group"><label for="data_inicio">De</label><input type="date" class="form-control" id="data_inicio" name="data_inicio"></div></div>
                        <div class="col-6 col-md-6 col-xl-3"><div class="form-group"><label for="data_fim">até</label><input type="date" class="form-control" id="data_fim" name="data_fim"></div></div>
                        <div class="col-12 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="filial">Empresa</label>
                                <select class="form-control" id="filial" name="filial"><option value="">Todas</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-3">
                            <div class="form-group">
                                <label for="status">Status</label>
                                <select class="form-control" id="status" name="status"><option value="">Todos</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-3"><?= $busca('cliente', 'Cliente') ?></div>
                        <div class="col-12 col-md-6 col-xl-3">
                            <?= $busca('vendedor', 'Vendedor / técnico', $podeOutros ? 'Todos' : '', $podeOutros ? '' : bloqueio_permissao($faltaOutros)) ?>
                            <?php if (!$podeOutros): ?><small class="ajuda d-block mt-n2 mb-3">Só os seus registros: ver os de outros vendedores exige a permissão <?= esc($faltaOutros) ?>.</small><?php endif ?>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Filtros do desktop (recolhidos) -->
            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_mais_filtros" role="button" aria-expanded="false" aria-controls="secao_mais_filtros">
                            <span>Mais filtros <small class="d-none d-md-inline">· produto, grupo, transportadora, centro de custo, tipo de pedido, itens, destacados</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_mais_filtros" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6 col-xl-4"><?= $busca('produto', 'Produto') ?></div>
                                <div class="col-12 col-md-6 col-xl-4"><?= $busca('grupo', 'Grupo do produto') ?></div>
                                <div class="col-12 col-md-6 col-xl-4"><?= $busca('transportadora', 'Transportadora', 'Todas') ?></div>
                                <div class="col-12 col-md-6 col-xl-4"><?= $busca('centro_custo', 'Centro de custo') ?></div>
                                <div class="col-12 col-md-6 col-xl-4">
                                    <div class="form-group">
                                        <label for="tipo_pedido">Tipo de pedido</label>
                                        <select class="form-control" id="tipo_pedido" name="tipo_pedido"><option value="">Todos</option></select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-6 col-xl-4">
                                    <div class="form-group">
                                        <label for="itens">Considerar apenas itens</label>
                                        <select class="form-control" id="itens" name="itens">
                                            <option value="">Todos</option>
                                            <option value="faturados">Faturados</option>
                                            <option value="nao_faturados">Não faturados</option>
                                            <option value="separados">Separados</option>
                                            <option value="nao_separados">Não separados</option>
                                        </select>
                                        <small class="ajuda">Entram só os registros com algum item assim; com "Produtos" marcado, só esses itens aparecem.</small>
                                    </div>
                                </div>
                            </div>
                            <div class="d-flex flex-wrap mb-3" style="gap: .25rem 1.5rem">
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="destacados" name="destacados">
                                    <label class="custom-control-label" for="destacados">Somente destacados</label>
                                </div>
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="pronta_entrega" name="pronta_entrega">
                                    <label class="custom-control-label" for="pronta_entrega">Somente pronta-entrega</label>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="tela-resumo mb-2" id="rel_resumo" aria-live="polite"></div>

            <div class="barra-acoes">
                <a href="<?= base_url($t['rota']) ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                <button type="button" class="btn btn-outline-secondary" id="btn_limpar"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                <div class="btn-group dropup">
                    <button type="button" class="btn btn-primary btn-gerar" data-formato="pdf"><i class="fas fa-file-pdf mr-1"></i> Gerar PDF</button>
                    <button type="button" class="btn btn-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" aria-label="Outros formatos"></button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item btn-gerar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-gerar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                    </div>
                </div>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
