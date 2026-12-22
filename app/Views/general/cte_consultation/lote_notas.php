<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * CT-e em lote a partir das notas de saída (não existe no SAX desktop): a configuração que vale para todos, as notas, a
 * conferência do que será gerado e a geração, um CT-e por vez. Montada por lote_notas/principal.js; os dados e as regras vêm da
 * API (/consulta_cte/cadastro/lote/*). Não transmite: no fim, a tela oferece a transmissão em lote da Consulta CT-e.
 */
$campo = fn(string $id, string $rotulo, string $classes, string $extra = '', bool $obrigatorio = false, string $tipo = 'text') =>
    '<div class="' . $classes . '" id="grupo_' . $id . '"><div class="form-group"><label for="' . $id . '"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
    . '<input type="' . $tipo . '" id="' . $id . '" class="form-control" ' . $extra . '></div></div>';
$select = fn(string $id, string $rotulo, string $classes, bool $obrigatorio = false, string $ajuda = '') =>
    '<div class="' . $classes . '" id="grupo_' . $id . '"><div class="form-group"><label for="' . $id . '"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
    . '<select id="' . $id . '" class="custom-select"></select>' . ($ajuda ? '<small class="ajuda">' . $ajuda . '</small>' : '') . '</div></div>';
$busca = fn(string $id, string $rotulo, string $classes, bool $obrigatorio = false, string $vazio = 'Escolha pela lupa') =>
    '<div class="' . $classes . '" id="grupo_' . $id . '"><div class="form-group"><label for="' . $id . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
    . '<div class="input-group"><input type="text" id="' . $id . '_texto" class="form-control" readonly placeholder="' . $vazio . '">'
    . '<div class="input-group-append"><button type="button" class="btn btn-light border" id="btn_' . $id . '" aria-label="Escolher: ' . $rotulo . '"><i class="fas fa-search"></i></button>'
    . '<button type="button" class="btn btn-light border" id="btn_' . $id . '_limpar" aria-label="Limpar: ' . $rotulo . '"><i class="fas fa-times"></i></button></div></div></div></div>';
?>

<style>
    /* Exclusivo desta tela: a lista das notas com rolagem própria e as linhas da conferência */
    #lista_notas { max-height: 26rem; overflow-y: auto; }
    #lista_notas tr.nota-livre { cursor: pointer; }
    .cte-lote-item { border-top: 1px solid #e5e7eb; padding: .75rem 1rem; }
    .cte-lote-item.fora .row > :not(.item-situacao) { opacity: .6; }
    .cte-lote-item ul { padding-left: 1.1rem; margin-bottom: 0; }
    #progresso_lote .progress { height: .5rem; }
    /* Janela da transmissão em lote (a mesma da Consulta CT-e) */
    .lote-cte .progress { height: .5rem; }
    #modal-acao-registro.lote-cte .grid-padrao td { white-space: normal; overflow-wrap: anywhere; vertical-align: top; }
    #modal-acao-registro.lote-cte .grid-padrao td:first-child { width: 38%; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Gerar CT-e das notas</h1>
                <small class="text-muted">Vários CT-e de uma vez, a partir das notas de saída do Maestria ERP. Depois de gerar, transmita.</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-ct-e', 'a geração de CT-e das notas') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('033.02', 'data-aviso-dacte') ?> <?= bloqueio_permissao(['471.01', '471.02', '033.20'], 'data-aviso-lote-transmitir') ?>>
    <div class="container-fluid">
        <form id="form-lote" novalidate onsubmit="return false">
            <fieldset id="campos_lote">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Emissão</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('empresa', 'Empresa (transportadora)', 'col-12 col-md-6 col-xl-4', true) ?>
                        <?= $select('transacao', 'Transação', 'col-12 col-md-6 col-xl-4', true) ?>
                        <?= $select('serie', 'Série', 'col-6 col-md-3 col-xl-2', true) ?>
                        <?= $campo('rntrc', 'RNTRC', 'col-6 col-md-3 col-xl-2', 'inputmode="numeric" maxlength="8"', true) ?>
                        <?= $campo('data_emissao', 'Emissão', 'col-6 col-md-3 col-xl-2', '', true, 'date') ?>
                        <?= $campo('data_saida', 'Saída', 'col-6 col-md-3 col-xl-2', '', true, 'date') ?>
                        <?= $campo('data_previsao', 'Previsão de entrega', 'col-12 col-md-4 col-xl-2', '', false, 'date') ?>
                        <?= $busca('vendedor', 'Vendedor', 'col-12 col-md-8 col-xl-3', true) ?>
                        <?= $select('cfop', 'CFOP', 'col-12 col-md-6 col-xl-3', false, 'O 5 ou o 6 do começo sai do percurso de cada CT-e.') ?>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Frete e recebimento</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('frete_tipo', 'Como calcular o frete', 'col-12 col-md-6 col-xl-3', true) ?>
                        <?= $campo('frete_valor', 'Percentual (%)', 'col-6 col-md-3 col-xl-2', 'inputmode="decimal"', true) ?>
                        <?= $select('frete_unidade', 'Por', 'col-6 col-md-3 col-xl-2', true) ?>
                        <?= $campo('frete_minimo', 'Frete mínimo (R$)', 'col-6 col-md-3 col-xl-2', 'inputmode="decimal" placeholder="Sem mínimo"') ?>
                        <?= $campo('servico_descricao', 'Nome do serviço no CT-e', 'col-12 col-md-6 col-xl-3', 'maxlength="50" placeholder="Frete"') ?>
                    </div>
                    <div class="row">
                        <?= $select('pagador', 'Quem paga o frete', 'col-12 col-md-6 col-xl-3', true) ?>
                        <?= $busca('cliente', 'Cliente que paga', 'col-12 col-md-6 col-xl-4', true) ?>
                        <?= $select('forma', 'Forma de pagamento', 'col-12 col-md-6 col-xl-3') ?>
                        <?= $select('tipo_recebimento', 'Tipo de recebimento', 'col-12 col-md-6 col-xl-3') ?>
                    </div>
                    <p class="ajuda mb-2" id="ajuda_frete" aria-live="polite"></p>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header"><a data-toggle="collapse" href="#secao_opcoes" role="button" aria-expanded="false" aria-controls="secao_opcoes"><span>Carga, veículo e observações
                        <small class="d-none d-md-inline">· juntar notas, unidade da carga, motorista e texto do CT-e</small></span><i class="fas fa-angle-down"></i></a></div>
                    <div id="secao_opcoes" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6 col-xl-4"><div class="form-group">
                                    <label for="juntar">Notas em cada CT-e</label>
                                    <select id="juntar" class="custom-select">
                                        <option value="N">Um CT-e por nota</option>
                                        <option value="S">Juntar as do mesmo remetente e destinatário</option>
                                    </select>
                                </div></div>
                                <?= $select('unidade', 'Unidade não aceita', 'col-12 col-md-6 col-xl-4', false, 'Usada quando a unidade do produto não existe no CT-e (ex.: caixa ou saco). A quantidade não muda.') ?>
                                <div class="w-100 d-none d-xl-block"></div>
                                <?= $busca('motorista', 'Motorista', 'col-12 col-md-6 col-xl-4', false, 'Nenhum') ?>
                                <?= $busca('veiculo', 'Veículo', 'col-12 col-md-6 col-xl-4', false, 'O da nota, se houver') ?>
                                <div class="col-12"><div class="form-group">
                                    <label for="observacoes">Observações</label>
                                    <textarea id="observacoes" class="form-control" rows="2" maxlength="300" placeholder="Saem em todos os CT-e"></textarea>
                                </div></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card" id="card_notas">
                <div class="card-header"><h2 class="card-title">Notas de saída</h2></div>
                <div class="card-body pb-2">
                    <div class="tela-filtros" role="search">
                        <div class="form-group filtro-largo">
                            <label for="nota_texto">Buscar</label>
                            <div class="campo-busca-icone">
                                <i class="fas fa-search" aria-hidden="true"></i>
                                <input type="search" id="nota_texto" class="form-control" autocomplete="off" placeholder="Número, destinatário ou cidade">
                            </div>
                        </div>
                        <div class="form-group"><label for="nota_empresa">Empresa da nota</label><select id="nota_empresa" class="custom-select nota-filtro"></select></div>
                        <div class="form-group"><label for="nota_de">Emissão de</label><input type="date" id="nota_de" class="form-control nota-filtro"></div>
                        <div class="form-group"><label for="nota_ate">até</label><input type="date" id="nota_ate" class="form-control nota-filtro"></div>
                        <div class="form-group">
                            <label for="nota_com_cte">Notas</label>
                            <select id="nota_com_cte" class="form-control nota-filtro" data-segmentos>
                                <option value="N" selected>Sem CT-e</option>
                                <option value="S">Todas</option>
                            </select>
                        </div>
                        <div class="tela-resumo" id="resumo_notas" aria-live="polite"></div>
                    </div>
                </div>
                <div id="lista_notas"></div>
                <div class="card-body py-2 d-none" id="mais_notas"><button type="button" class="btn btn-light border btn-sm" id="btn_mais_notas">Carregar mais</button></div>
            </div>
            </fieldset>

            <div class="card d-none" id="card_conferencia">
                <div class="card-header"><h2 class="card-title" id="titulo_conferencia">Conferência</h2></div>
                <div class="card-body pb-2">
                    <div id="aviso_conferencia" aria-live="polite"></div>
                    <div id="progresso_lote" class="d-none"><div class="progress mb-2"><div class="progress-bar" role="progressbar" aria-valuemin="0"></div></div></div>
                    <p class="mb-0" id="resumo_conferencia" aria-live="polite"></p>
                </div>
                <div id="lista_conferencia"></div>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('general/cte_consultation') ?>" class="btn btn-outline-secondary" id="btn_voltar">Voltar</a>
                <button type="button" id="btn_parar" class="btn btn-outline-danger d-none"><i class="fas fa-stop mr-1"></i> Parar</button>
                <button type="button" id="btn_conferir" class="btn btn-primary"><i class="fas fa-check-double mr-1"></i> <span>Conferir</span></button>
                <button type="button" id="btn_gerar" class="btn btn-primary d-none"><i class="fas fa-truck mr-1"></i> <span>Gerar</span></button>
                <button type="button" id="btn_transmitir" class="btn btn-primary d-none"><i class="fas fa-paper-plane mr-1"></i> <span>Transmitir</span></button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
