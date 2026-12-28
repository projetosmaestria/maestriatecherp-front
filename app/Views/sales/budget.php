<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
$usuario = session()->get('user_data');
$tecnico = ($usuario['tipo'] ?? '') == 'T';
$novo = !isset($venda);
$filial = $venda->filial ?? null;
$casasValor = $filial ? (int) $filial->decimal_prod_unit_vendas : 2;
$casasQtde = $filial ? (int) $filial->decimal_prod_qtde_vendas : 2;
$valor = fn($v) => number_format((float) $v, $casasValor, ',', '.');
$moeda = fn($v) => number_format((float) $v, 2, ',', '.');
$qtde = fn($v) => number_format((float) $v, $casasQtde, ',', '.');
$dataCadastro = $novo ? date('Y-m-d') : $venda->data_cadastro;
$horaCadastro = $novo ? date('H:i:s') : $venda->hora_cadastro;
$ocultoTecnico = $tecnico ? 'd-none' : '';
// Etapa 6 do cálculo de impostos: transação, consumidor final e presença (código da NF-e) vêm de GET /pedidos_venda/:id
// ($registro, na edição e na visualização); o GET /pedido/:id antigo traz a presença no índice do desktop (6 = 9)
$transacaoGravada = isset($registro) && !empty($registro->transacao) ? $registro->transacao : null;
$consumidorFinal = isset($registro) ? ($registro->consumidor_final ?? 'N') : ($novo ? '' : ($venda->consumidor_final ?? 'N'));
$presencaAtual = isset($registro) && isset($registro->indicador_presenca) ? $registro->indicador_presenca
    : ($novo ? null : ((int) ($venda->indicador_presenca ?? -1) === 6 ? 9 : ($venda->indicador_presenca ?? null)));

// Visualização (Sales::details_view): mesmos campos, bloqueados, com situação, ações e históricos
$ver = !empty($ver) && isset($registro);
// Formulário único: orçamento (1) ou ordem de serviço (3); pedido aprovado edita só os dados gerais
$tipoVenda = isset($registro) ? (in_array((string) $registro->tipo, ['3', '4'], true) ? (string) $registro->tipo : '1') : ($tipoVenda ?? '1');
$ehOs = $tipoVenda === '3';
// Contrato (TIPO 4): cards de contrato (sales/contrato_cards); as parcelas saem da vigência e da periodicidade
$ehContrato = $tipoVenda === '4';
$edicao = $edicao ?? 'completo';
$soDadosGerais = !$ver && $edicao === 'dados_gerais';
$nomeNovo = $ehContrato ? 'Novo contrato' : ($ehOs ? 'Nova ordem de serviço' : 'Novo orçamento');
$nomeRegistro = isset($registro) ? $registro->entidade . ' nº ' . $registro->codigo : ($novo ? $nomeNovo : 'Orçamento nº ' . ($venda->codigo ?? ''));
if ($ver) {
    $situacoes = [
        'EA' => ['Em aberto', 'warning'], 'RE' => ['Reprovado', 'danger'], 'AI' => ['Aprovado', 'success'], 'AP' => ['Aprovado parcial', 'success'],
        'FP' => ['Faturado parcial', 'info'], 'FI' => ['Faturado', 'primary'], 'BM' => ['Baixado', 'secondary'], 'CA' => ['Cancelado', 'secondary'],
    ];
    [$situacaoNome, $situacaoCor] = $situacoes[$registro->situacao] ?? [$registro->situacao_nome, 'secondary'];
    $dataBr = fn($d) => $d ? date('d/m/Y', strtotime($d)) : '';
    // Cor do status do desktop (inteiro BGR) -> #rrggbb
    $corStatus = fn($bgr) => sprintf('#%02x%02x%02x', $bgr & 0xff, ($bgr >> 8) & 0xff, ($bgr >> 16) & 0xff);
    $aberto = $registro->situacao === 'EA';
    $aprovado = in_array($registro->situacao, ['AI', 'AP'], true);
    $rotaLista = ['pedidos' => 'general/sales', 'orcamentos' => 'general/quotes', 'os' => 'general/work_orders', 'contratos' => 'general/sales_contracts'][$tela];
}

// Campo de seleção por busca: código oculto + nome exibido + botão de lupa
$campoBusca = function (string $nome, string $rotulo, $codigo, $texto, array $opcoes = []) {
    $idCampo = $opcoes['id_campo'] ?? $nome . '_id';
    $btnId = $opcoes['btn_id'] ?? $nome . '_btn';
    $avisoId = $opcoes['aviso_id'] ?? $nome . '_p';
    $obrigatorio = $opcoes['obrigatorio'] ?? false;
    $abreBusca = ($opcoes['abre_busca'] ?? false) ? 'data-abre-busca="#' . $btnId . '"' : '';
    $rotuloExtra = $opcoes['rotulo_extra'] ?? '';
    // Atributos extras (ex.: bloqueio_permissao(): o campo fica visível e o clique mostra o "Acesso Negado")
    $atributos = $opcoes['atributos'] ?? '';
    ?>
    <div class="form-group">
        <label for="<?= $btnId ?>"><?= esc($rotulo) ?><?php if ($obrigatorio): ?> <span class="text-danger">*</span><?php endif ?><?= $rotuloExtra ?></label>
        <input type="hidden" id="<?= $idCampo ?>" name="<?= $idCampo ?>" value="<?= esc((string) $codigo) ?>">
        <div class="input-group campo-busca">
            <span class="form-control span_input" id="<?= $nome ?>" data-placeholder="Buscar <?= esc(mb_strtolower($rotulo)) ?>" <?= $abreBusca ?> <?= $atributos ?>><?= esc((string) $texto) ?></span>
            <div class="input-group-append">
                <span id="<?= $nome ?>_spin" class="input-group-text bg-white" style="display:none">
                    <span class="spinner-border spinner-border-sm" role="status"></span>
                </span>
                <button type="button" id="<?= $btnId ?>" class="btn btn-outline-secondary" title="Buscar <?= esc(mb_strtolower($rotulo)) ?>" <?= $atributos ?>>
                    <i class="fa fa-search"></i>
                </button>
            </div>
        </div>
        <small id="<?= $avisoId ?>" class="text-danger"></small>
    </div>
    <?php
};
?>

<style>
    .pedido-page .card { box-shadow: 0 1px 2px rgba(16, 24, 40, .06); border: 1px solid #e5e7eb; }
    .pedido-page .card-header { background: #fff; border-bottom: 1px solid #eef0f3; }
    .pedido-page .card-title { font-size: 1rem; font-weight: 600; }
    .pedido-page .form-group { margin-bottom: .85rem; }
    .pedido-page label { font-size: .85rem; font-weight: 600; color: #4b5563; margin-bottom: .25rem; }

    .campo-busca { flex-wrap: nowrap; }
    .campo-busca .span_input {
        display: block !important; flex: 1 1 auto; width: 1%; min-width: 0;
        cursor: pointer; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; background: #fff;
    }
    .campo-busca .span_input:empty::before { content: attr(data-placeholder); color: #9ca3af; }
    .campo-busca .span_input.is-invalid { border-color: #dc3545; }

    .overlay-spinner { position: absolute; top: 50%; left: 50%; margin: -1rem 0 0 -1rem; z-index: 10; }
    .parametro_campo { display: none; }

    .itens-card .card-header { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
    .itens-card .card-header .card-title { margin-right: auto; }
    .itens-card .card-body { position: relative; }
    .itens-vazio { display: none; padding: 1.5rem 1rem; text-align: center; color: #6b7280; }
    #campo_bloco_produtos:not(:has(.produto_tr)) .itens-vazio,
    #campo_bloco_servicos:not(:has(.servico_tr)) .itens-vazio { display: block; }
    #campo_bloco_produtos:not(:has(.produto_tr)) .table-responsive,
    #campo_bloco_servicos:not(:has(.servico_tr)) .table-responsive,
    #campo_bloco_produtos:not(:has(.produto_tr)) .itens-rodape,
    #campo_bloco_servicos:not(:has(.servico_tr)) .itens-rodape { display: none; }

    .tabela-itens { margin-bottom: 0; font-size: .9rem; }
    .tabela-itens th { font-size: .75rem; text-transform: uppercase; letter-spacing: .03em; color: #6b7280; white-space: nowrap; border-top: 0; }
    .tabela-itens td { vertical-align: middle; }
    .tabela-itens .produto_img { width: 44px; height: 44px; object-fit: contain; border-radius: 6px; background: #f3f4f6; }
    .tabela-itens td:has(.produtos_qtd), .tabela-itens td:has(.produtos_preco), .tabela-itens td:has(.produtos_p_desc),
    .tabela-itens td:has(.produtos_desc), .tabela-itens td:has(.produtos_total),
    .tabela-itens td:has(.servicos_qtd), .tabela-itens td:has(.servicos_preco), .tabela-itens td:has(.servicos_p_desc),
    .tabela-itens td:has(.servicos_desc), .tabela-itens td:has(.servicos_total) { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .itens-rodape { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: .25rem 1.5rem; padding: .6rem 1rem; background: #f9fafb; border-top: 1px solid #eef0f3; font-size: .9rem; color: #6b7280; }
    .itens-rodape strong { color: #111827; font-variant-numeric: tabular-nums; }

    .card:has(.tabela-parcelas tbody tr) .parcelas-vazio,
    .card:not(:has(.tabela-parcelas tbody tr)) .tabela-parcelas { display: none; }

    .resumo-pedido { position: sticky; top: 1rem; }
    .resumo-pedido .form-group { margin-bottom: .6rem; }
    .resumo-pedido input { text-align: right; font-variant-numeric: tabular-nums; }
    .resumo-pedido .resumo-grupo { font-size: .75rem; text-transform: uppercase; letter-spacing: .04em; color: #6b7280; font-weight: 700; margin: .25rem 0 .5rem; }
    .resumo-pedido .total-geral input { font-size: 1.25rem; font-weight: 700; color: #111827; background: #f0f7ff; }

    .pedido-acoes {
        position: sticky; bottom: 0; z-index: 1030; display: flex; flex-wrap: wrap; align-items: center; gap: .5rem;
        margin: 1rem -7.5px 0; padding: .75rem 1rem; padding-bottom: calc(.75rem + env(safe-area-inset-bottom, 0px));
        background: #fff; border-top: 1px solid #e5e7eb; box-shadow: 0 -4px 12px rgba(16, 24, 40, .06);
    }
    .pedido-acoes .pedido-total { margin-right: auto; line-height: 1.1; }
    .pedido-acoes .pedido-total small { display: block; color: #6b7280; font-size: .75rem; text-transform: uppercase; letter-spacing: .04em; }
    .pedido-acoes .pedido-total strong { font-size: 1.25rem; font-variant-numeric: tabular-nums; }

    /* Visualização: campos bloqueados, sem botões de inclusão, busca e ações dos itens */
    fieldset.campos-pedido { min-width: 0; border: 0; padding: 0; margin: 0; }
    .modo-ver #btnModalProduto, .modo-ver #btnModalPadronizado, .modo-ver #btnModalServico,
    .modo-ver .campo-busca .input-group-append, .modo-ver .itens-card .card-header .btn-group,
    .modo-ver #servicosComprasCliente, .modo-ver .tabela-itens td:last-child, .modo-ver .tabela-itens th:last-child { display: none !important; }
    .modo-ver .campo-busca .span_input { cursor: default; background: #e9ecef; }
    .modo-ver .campo-busca .span_input:empty::before { content: "—"; }
    .modo-ver .parcelas-vazio { display: none; }
    .modo-ver .itens-vazio { font-size: 0; }
    .modo-ver .itens-vazio::after { content: "Nenhum item."; font-size: .9rem; }
    /* Pedido aprovado (019.05): só os dados gerais; itens, pagamento e buscas bloqueados */
    .modo-dados-gerais #btnModalProduto, .modo-dados-gerais #btnModalPadronizado, .modo-dados-gerais #btnModalServico,
    .modo-dados-gerais .tabela-itens td:last-child, .modo-dados-gerais .tabela-itens th:last-child,
    .modo-dados-gerais .campo-bloqueado .input-group-append { display: none !important; }
    .modo-dados-gerais .campo-bloqueado .span_input { pointer-events: none; background: #e9ecef; }
    .situacao-venda dl { display: grid; grid-template-columns: auto 1fr; gap: .25rem .75rem; margin: 0; font-size: .875rem; }
    .situacao-venda dt { color: #6b7280; font-weight: 600; }
    .situacao-venda dd { margin: 0; text-align: right; }
    .historico-status-lista { list-style: none; padding: 0; margin: 0; }
    .historico-status-lista li { padding: .5rem 0; border-bottom: 1px solid #eef0f3; font-size: .875rem; }
    .historico-status-lista li:last-child { border-bottom: 0; }
    .accordion-pedido .card-header a { display: flex; align-items: center; justify-content: space-between; color: #111827; font-weight: 600; text-decoration: none; }

    #caminho_fotos { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 10px; }
    #caminho_fotos .grid-item { border-radius: 8px; overflow: hidden; background: #f5f5f5; aspect-ratio: 1; }
    #caminho_fotos .grid-item img { width: 100%; height: 100%; object-fit: contain; }
    #caminho_fotos .grid-item { position: relative; }
    #caminho_fotos .foto-os-remover { position: absolute; top: 4px; right: 4px; padding: .1rem .4rem; line-height: 1.2; }
    .modo-ver #btn_fotos_os, .modo-ver #fotos_os_ajuda, .modo-ver .foto-os-remover,
    .modo-dados-gerais #btn_fotos_os, .modo-dados-gerais #fotos_os_ajuda, .modo-dados-gerais .foto-os-remover { display: none !important; }

    @media (max-width: 767.98px) {
        .content-header { padding: .75rem .5rem .25rem; }
        .pedido-page .container-fluid { padding-left: .5rem; padding-right: .5rem; }
        .pedido-page .card-body { padding: .85rem; }
        .itens-card .card-header .btn { flex: 1 1 auto; }
        .pedido-acoes { margin: 1rem -.5rem 0; padding-left: .75rem; padding-right: .75rem; }
        .pedido-acoes .btn { flex: 1 1 40%; }
        .pedido-acoes .pedido-total { flex: 1 1 100%; display: flex; align-items: baseline; justify-content: space-between; }

        /* Itens viram cartões: foto, descrição e ações em cima; quantidade, valores e total embaixo */
        .tabela-itens thead { display: none; }
        .tabela-itens, .tabela-itens tbody { display: block; }
        .tabela-itens tbody tr {
            display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); column-gap: .5rem; row-gap: .15rem;
            padding: .75rem; border-bottom: 1px solid #e5e7eb; background: #fff !important;
        }
        .tabela-itens tbody td { border: 0; padding: 0; text-align: left !important; }
        .tabela-itens tbody td[data-label]::before { content: attr(data-label); display: block; font-size: .7rem; color: #6b7280; text-transform: uppercase; }

        #tabela-produtos tbody td:nth-child(1) { grid-column: 1 / 3; grid-row: 1 / 3; }
        #tabela-produtos tbody td:nth-child(2), #tabela-produtos tbody td:nth-child(6), #tabela-produtos tbody td:nth-child(8) { display: none; }
        #tabela-produtos tbody td:nth-child(3) { grid-column: 3 / 12; grid-row: 2; font-size: .8rem; color: #6b7280; }
        #tabela-produtos tbody td:nth-child(4) { grid-column: 3 / 12; grid-row: 1; font-weight: 600; }
        #tabela-produtos tbody td:nth-child(5) { grid-column: 1 / 4; grid-row: 3; }
        #tabela-produtos tbody td:nth-child(7) { grid-column: 4 / 7; grid-row: 3; }
        #tabela-produtos tbody td:nth-child(9) { grid-column: 7 / 10; grid-row: 3; }
        #tabela-produtos tbody td:nth-child(10) { grid-column: 10 / 13; grid-row: 3; font-weight: 700; }
        #tabela-produtos tbody td:nth-child(11) { grid-column: 12 / 13; grid-row: 1 / 3; justify-self: end; }
        #tabela-produtos tbody td:nth-child(5)::before { content: "Qtd."; }
        #tabela-produtos tbody td:nth-child(7)::before { content: "Unit."; }
        #tabela-produtos tbody td:nth-child(9)::before { content: "Desc."; }
        #tabela-produtos tbody td:nth-child(10)::before { content: "Total"; }

        #tabela-servicos tbody td:nth-child(1), #tabela-servicos tbody td:nth-child(6) { display: none; }
        #tabela-servicos tbody td:nth-child(2) { grid-column: 1 / 12; grid-row: 2; font-size: .8rem; color: #6b7280; }
        #tabela-servicos tbody td:nth-child(3) { grid-column: 1 / 12; grid-row: 1; font-weight: 600; }
        #tabela-servicos tbody td:nth-child(4) { grid-column: 1 / 4; grid-row: 3; }
        #tabela-servicos tbody td:nth-child(5) { grid-column: 4 / 7; grid-row: 3; }
        #tabela-servicos tbody td:nth-child(7) { grid-column: 7 / 10; grid-row: 3; }
        #tabela-servicos tbody td:nth-child(8) { grid-column: 10 / 13; grid-row: 3; font-weight: 700; }
        #tabela-servicos tbody td:nth-child(9) { grid-column: 12 / 13; grid-row: 1 / 3; justify-self: end; }
        #tabela-servicos tbody td:nth-child(4)::before { content: "Qtd."; }
        #tabela-servicos tbody td:nth-child(5)::before { content: "Unit."; }
        #tabela-servicos tbody td:nth-child(7)::before { content: "Desc."; }
        #tabela-servicos tbody td:nth-child(8)::before { content: "Total"; }

        .tabela-itens tbody td::before { display: block; font-size: .7rem; color: #6b7280; text-transform: uppercase; font-weight: 400; }

        .tabela-parcelas thead { display: none; }
        .tabela-parcelas, .tabela-parcelas tbody { display: block; }
        .tabela-parcelas tbody tr { display: grid; grid-template-columns: 1fr 1fr; gap: .4rem .5rem; padding: .6rem 0; border-bottom: 1px solid #e5e7eb; }
        .tabela-parcelas tbody td { border: 0; padding: 0; }
        .tabela-parcelas tbody td:nth-child(1) { grid-column: 1 / 3; font-weight: 600; }
        .tabela-parcelas tbody td:nth-child(1)::before { content: "Parcela "; }
        .tabela-parcelas tbody td:nth-child(4), .tabela-parcelas tbody td:nth-child(5) { font-size: .8rem; color: #6b7280; }
        .tabela-parcelas tbody td:nth-child(5)::before { content: "Prazo: "; }
        .tabela-parcelas tbody td:nth-child(5)::after { content: " dias"; }
        .tabela-parcelas tbody td:nth-child(6) { grid-column: 1 / 3; }
    }

    @media (min-width: 768px) and (max-width: 1199.98px) {
        #tabela-produtos th:nth-child(2), #tabela-produtos td:nth-child(2),
        #tabela-produtos th:nth-child(6), #tabela-produtos td:nth-child(6),
        #tabela-produtos th:nth-child(8), #tabela-produtos td:nth-child(8),
        #tabela-servicos th:nth-child(1), #tabela-servicos td:nth-child(1),
        #tabela-servicos th:nth-child(6), #tabela-servicos td:nth-child(6) { display: none; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="d-flex flex-wrap align-items-center justify-content-between" style="gap: .5rem">
            <div>
                <?php if ($ver): ?>
                    <h1 class="m-0 h3">
                        <?= esc($registro->entidade) ?> nº <?= esc($registro->codigo) ?>
                        <span class="badge badge-<?= $situacaoCor ?> align-middle ml-1" style="font-size: .8rem"><?= esc($situacaoNome) ?></span>
                        <?php if ($tela === 'pedidos' && (string) $registro->tipo === '3'): ?><span class="badge badge-light border align-middle" style="font-size: .8rem">Origem OS</span><?php endif ?>
                        <?php // Marcações do "Mais ações", com os mesmos selos da prévia da listagem ?>
                        <?php if (($registro->destacar ?? 'N') === 'S'): ?><span class="badge badge-warning align-middle" style="font-size: .8rem">Destacado</span><?php endif ?>
                        <?php if (($registro->pronta_entrega ?? 'N') === 'S'): ?><span class="badge badge-info align-middle" style="font-size: .8rem">Pronta-entrega</span><?php endif ?>
                        <?php if (!empty($registro->aprovado_cliente_em)): ?><span class="badge badge-success align-middle" style="font-size: .8rem">Aprovado pelo cliente em <?= esc($dataBr($registro->aprovado_cliente_em)) ?></span><?php endif ?>
                    </h1>
                    <small class="text-muted">
                        Cadastro em <?= $dataBr($registro->data_cadastro) ?> às <?= substr((string) $registro->hora_cadastro, 0, 5) ?>
                        <?php if ($registro->status_nome): ?>
                            · <i class="fas fa-circle" style="color: <?= $corStatus((int) $registro->status_cor) ?>" aria-hidden="true"></i> <?= esc($registro->status_nome) ?>
                        <?php endif ?>
                    </small>
                <?php else: ?>
                    <h1 class="m-0 h3"><?= esc($nomeRegistro) ?></h1>
                    <small class="text-muted">
                        Cadastro em <?= date('d/m/Y', strtotime($dataCadastro)) ?> às <?= substr((string) $horaCadastro, 0, 5) ?>
                    </small>
                <?php endif ?>
                <?php // Oportunidade do CRM que gerou o registro (cad_orca.CRM): só leitura; a gravação mantém o vínculo ?>
                <?php if (isset($registro) && !empty($registro->crm)): ?>
                    <div class="small mt-1" id="vinculo_oportunidade">
                        <i class="fas fa-handshake text-muted mr-1" aria-hidden="true"></i>
                        <a href="<?= base_url('crm/oportunidades/view/' . (int) $registro->crm) ?>" title="Abrir a oportunidade do CRM">Oportunidade nº <?= (int) $registro->crm ?></a><?php if (!empty($registro->crm_descricao)): ?>
                            <span class="text-muted">· <?= esc(mb_strimwidth((string) $registro->crm_descricao, 0, 120, '…')) ?></span><?php endif ?>
                    </div>
                <?php endif ?>
            </div>
            <?php if (!$novo && !$tecnico && !$ver): ?>
                <button type="button" id="btnEnviarDetalhes" class="btn btn-sm btn-outline-success">
                    <i class="fas fa-envelope mr-1"></i> Enviar ao cliente
                </button>
            <?php endif ?>
        </div>
    </div>
</div>

<div class="content pedido-page<?= $ver ? ' modo-ver' : '' ?><?= $soDadosGerais ? ' modo-dados-gerais' : '' ?>">
    <div class="container-fluid">
        <?php // Crédito aprovado na conta corrente do vendedor (464.11): mudar os itens tira a aprovação ?>
        <?php if (!$novo && !$ver && !$soDadosGerais && ($registro->credito_conta_corrente ?? 0) > 0): ?>
            <div class="alert alert-warning py-2 small" id="aviso_credito_conta_corrente" role="status">
                <i class="fas fa-exclamation-triangle mr-1" aria-hidden="true"></i>
                Este registro tem R$ <?= number_format((float) $registro->credito_conta_corrente, 2, ',', '.') ?> de crédito aprovado na conta corrente do vendedor.
                Se você mudar produto, quantidade, preço ou desconto, a aprovação é retirada ao salvar.
            </div>
        <?php endif ?>
        <form id="desc-form" class="needs-validation" onsubmit="return false" novalidate>
            <fieldset class="campos-pedido" <?= $ver ? 'disabled' : '' ?>>

            <?php if ($tecnico): ?>
                <input type="hidden" id="status" value="4">
                <input type="hidden" id="tecnico_id" value="<?= esc($usuario['id']) ?>">
            <?php endif ?>

            <input type="hidden" id="codigo" name="codigo" value="<?= $novo ? '' : esc($venda->codigo) ?>">
            <input type="hidden" id="tipo_venda" value="<?= $tipoVenda ?>">
            <input type="hidden" id="modo_edicao" value="<?= $soDadosGerais ? 'dados_gerais' : 'completo' ?>">
            <?php /* Versão do registro (GET /pedidos_venda/:id): vai no PUT para a API recusar se outra pessoa alterou */ ?>
            <input type="hidden" id="versao" value="<?= esc($registro->versao ?? '') ?>">
            <input type="hidden" id="data_cadastro" name="data_cadastro" value="<?= esc($dataCadastro) ?>">
            <input type="hidden" id="hora_cadastro" name="hora_cadastro" value="<?= esc($horaCadastro) ?>">
            <input type="hidden" id="decimal_prod_unit" value="<?= $filial ? $filial->decimal_prod_unit : '2' ?>">
            <input type="hidden" id="decimal_prod_qtde" value="<?= $filial ? $filial->decimal_prod_qtde : '1' ?>">
            <input type="hidden" id="decimal_prod_unit_compras" value="<?= $filial ? $filial->decimal_prod_unit_compras : '2' ?>">
            <input type="hidden" id="decimal_prod_qtde_compras" value="<?= $filial ? $filial->decimal_prod_qtde_compras : '1' ?>">
            <input type="hidden" id="decimal_prod_unit_vendas" value="<?= $filial ? $filial->decimal_prod_unit_vendas : '2' ?>">
            <input type="hidden" id="decimal_prod_qtde_vendas" value="<?= $filial ? $filial->decimal_prod_qtde_vendas : '1' ?>">
            <input type="hidden" id="cobranca_frete" value="<?= $filial ? $filial->cobranca_frete : '1' ?>">

            <div class="row">
                <div class="<?= $tecnico ? 'col-12' : 'col-lg-8 col-xl-9' ?>">

                    <!-- Dados do orçamento -->
                    <div class="card <?= $ocultoTecnico ?>">
                        <div class="card-header">
                            <h2 class="card-title"><?= $ver ? ['pedidos' => 'Dados do pedido', 'orcamentos' => 'Dados do orçamento', 'os' => 'Dados da ordem de serviço', 'contratos' => 'Dados do contrato'][$tela] : ($ehContrato ? 'Dados do contrato' : ($ehOs ? 'Dados da ordem de serviço' : 'Dados do orçamento')) ?></h2>
                            <?php if ($soDadosGerais): ?>
                                <p class="ajuda mb-0">Pedido aprovado: só os dados gerais (contato, previsão de entrega, observações, frete e transporte) podem ser alterados. Para mudar itens ou pagamento, estorne o pedido.</p>
                            <?php endif ?>
                        </div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-8">
                                    <?php $campoBusca('cliente', 'Cliente', $venda->cliente->codigo ?? '', $venda->cliente->nome ?? '', ['obrigatorio' => true, 'abre_busca' => true]) ?>
                                </div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="contato">Contato</label>
                                        <input type="text" class="form-control" id="contato" name="contato" value="<?= $novo ? '' : esc($venda->contato) ?>">
                                    </div>
                                </div>

                                <div class="col-12 col-md-6 col-xl-4">
                                    <?php $campoBusca(
                                        'vendedor',
                                        'Vendedor',
                                        $venda->vendedor->codigo ?? (($usuario['tipo'] ?? '') == 'V' ? $usuario['id'] : ''),
                                        $venda->vendedor->apelido ?? (($usuario['tipo'] ?? '') == 'V' ? $usuario['nome'] : ''),
                                        ['obrigatorio' => true, 'abre_busca' => true]
                                    ) ?>
                                </div>
                                <div class="col-12 col-md-6 col-xl-4">
                                    <?php $campoBusca('filial', 'Empresa', $venda->filial->codigo ?? '', $venda->filial->razao_social ?? '', ['obrigatorio' => true, 'abre_busca' => true, 'aviso_id' => 'empresa_p']) ?>
                                </div>
                                <div class="col-12 col-md-6 col-xl-4">
                                    <?php $campoBusca('setor', 'Setor de estoque', $venda->setor->codigo ?? '', $venda->setor->nome ?? '', ['obrigatorio' => true, 'abre_busca' => true]) ?>
                                </div>
                                <div class="col-12 col-md-6 col-xl-4">
                                    <?php /* Trocar a tabela do orçamento exige 017.36 (como o desktop); a padrão vem do cliente, do usuário ou da empresa */ ?>
                                    <?php $campoBusca('tabela', 'Tabela de preços', $venda->tabela->codigo ?? '', $venda->tabela->descricao ?? '', ['atributos' => bloqueio_permissao('017.36')]) ?>
                                </div>
                                <div class="col-12 col-md-6 col-xl-4<?= $ver && !$transacaoGravada ? ' d-none' : '' ?>" id="grupo_transacao">
                                    <div class="form-group">
                                        <label for="transacao">Transação</label>
                                        <select class="form-control" id="transacao">
                                            <option value=""><?= $ver ? 'Sem transação' : 'Sem transação (escolha antes de finalizar)' ?></option>
                                            <?php if ($transacaoGravada): ?>
                                                <option value="<?= (int) $transacaoGravada->codigo ?>" selected><?= esc($transacaoGravada->codigo . ' - ' . $transacaoGravada->nome) ?></option>
                                            <?php endif ?>
                                        </select>
                                        <input type="hidden" id="transacao_parametro" value="">
                                        <input type="hidden" id="transacao_gravada" value="<?= $transacaoGravada ? (int) $transacaoGravada->codigo : '' ?>" data-nome="<?= esc($transacaoGravada->nome ?? '') ?>">
                                        <input type="hidden" id="filial_gravada" value="<?= $novo ? '' : esc((string) ($venda->filial->codigo ?? '')) ?>">
                                        <small class="ajuda d-block" id="transacao_ajuda"></small>
                                    </div>
                                </div>
                                <?php /* Contrato: sem previsão de entrega (no desktop ela só serve de data base das condições de parcelamento por item, que o Maestria ERP não usa); o campo segue no formulário, oculto, para a gravação não mudar */ ?>
                                <div class="col-6 col-md-6 col-xl-4<?= $ehContrato ? ' d-none' : '' ?>">
                                    <div class="form-group">
                                        <label for="previsao_entrega">Previsão de entrega</label>
                                        <input type="date" class="form-control" id="previsao_entrega" name="previsao_entrega" value="<?= !$novo && ($venda->previsao_entrega ?? '') > '1900-01-01' ? esc($venda->previsao_entrega) : '' ?>">
                                    </div>
                                </div>
                                <?php /* Validade só do orçamento: a padrão é cadastro + dias da empresa (formulario_venda.js); mudar exige 017.66 */ ?>
                                <?php if (!in_array((string) ($tipoVenda ?? '1'), ['3', '4'], true)): ?>
                                <?php $semValidade = $ver ? '' : bloqueio_permissao('017.66') ?>
                                <div class="col-6 col-md-6 col-xl-4">
                                    <div class="form-group">
                                        <label for="data_validade">Validade</label>
                                        <input type="date" class="form-control" id="data_validade" name="data_validade" value="<?= !$novo && ($venda->data_validade ?? '') > '1900-01-01' ? esc($venda->data_validade) : '' ?>" <?= $semValidade ? 'readonly ' . $semValidade : '' ?>>
                                    </div>
                                </div>
                                <?php endif ?>
                                <div class="col-6 col-md-6 col-xl-4">
                                    <div class="form-group">
                                        <label for="id_interna">Id. interna</label>
                                        <input type="text" class="form-control" id="id_interna" name="id_interna" value="<?= $novo ? '' : esc($venda->id_interna) ?>">
                                    </div>
                                </div>

                                <div class="col-12 col-md-6 col-xl-4 parametro_campo" id="campo_centro_custo">
                                    <?php $campoBusca('centro_custo', 'Centro de custo', $venda->centro_custo->codigo ?? '', $venda->centro_custo->nome ?? '', ['abre_busca' => true]) ?>
                                </div>
                                <?php /* Projeto e atividade: só com o módulo Projetos liberado (GET /pedidos_venda/parametros, projeto_ativo), ou quando o registro já tem projeto; obrigatórios no orçamento pelos parâmetros da empresa */ ?>
                                <?php $temProjeto = !empty($venda->projeto) && is_object($venda->projeto); ?>
                                <div class="col-12 col-md-6 col-xl-4<?= $temProjeto ? '' : ' d-none' ?>" id="campo_projeto">
                                    <?php $campoBusca('projeto', 'Projeto', $temProjeto ? $venda->projeto->codigo : '', $temProjeto ? $venda->projeto->codigo . ' - ' . $venda->projeto->descricao : '', ['abre_busca' => true, 'rotulo_extra' => ' <span class="text-danger d-none" id="projeto_obrigatorio">*</span>']) ?>
                                </div>
                                <?php $temAtividade = !empty($venda->atividade) && is_object($venda->atividade); ?>
                                <div class="col-12 col-md-6 col-xl-4<?= $temProjeto ? '' : ' d-none' ?>" id="campo_atividade">
                                    <?php $campoBusca('atividade', 'Atividade do projeto', $temAtividade ? $venda->atividade->codigo : '', $temAtividade ? $venda->atividade->codigo . ' - ' . $venda->atividade->descricao : '', ['abre_busca' => true, 'rotulo_extra' => ' <span class="text-danger d-none" id="atividade_obrigatoria">*</span>']) ?>
                                </div>
                                <div class="col-12 col-md-6 col-xl-4 parametro_campo" id="campo_tipo_pedido">
                                    <?php $campoBusca('tipo_pedido', 'Tipo de pedido', $venda->tipo_pedido->codigo ?? '', $venda->tipo_pedido->tipo ?? '', ['abre_busca' => true]) ?>
                                </div>
                                <div class="col-12 col-md-6 col-xl-4 parametro_campo" id="campo_serie">
                                    <div class="form-group">
                                        <label for="serie">Série</label>
                                        <select class="form-control" id="serie"></select>
                                        <input type="hidden" id="serie_selecionada" value="<?= $novo ? '' : esc($venda->serie_id ?? '') ?>">
                                    </div>
                                </div>
                                <?php if (!$ehContrato): ?><div class="col-12"><?= view('sales/includes/endereco_entrega', ['registro' => $registro ?? null, 'tipoVenda' => $tipoVenda ?? '1', 'edicao' => $edicao ?? 'completo', 'ver' => $ver]) ?></div><?php endif ?>
                                <div class="col-12 col-xl-8 parametro_campo" id="campo_complemento">
                                    <div class="form-group">
                                        <label for="complemento">Dados complementares</label>
                                        <input type="text" class="form-control" id="complemento" value="<?= $novo ? '' : esc($venda->complemento) ?>">
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <?php if ($ehContrato): ?>
                        <?= $this->include('sales/contrato_cards') ?>
                    <?php endif ?>

                    <?php if ($ver && (string) $registro->tipo === '3'): ?>
                        <!-- Ordem de serviço -->
                        <div class="card">
                            <div class="card-header">
                                <h2 class="card-title">Ordem de serviço</h2>
                            </div>
                            <div class="card-body pb-1">
                                <div class="row">
                                    <?php foreach ([
                                        'Local' => ['E' => 'Externa (no cliente)', 'I' => 'Interna'][$registro->os_local] ?? '',
                                        'Tipo de OS' => $registro->tipo_os_nome,
                                        'Técnico do orçamento' => $registro->tecnico_orcamento_nome,
                                        'Técnico da execução' => $registro->tecnico_execucao_nome,
                                        'Início do serviço' => $dataBr($registro->data_inicio),
                                        'Término do serviço' => $dataBr($registro->data_termino),
                                    ] as $rotulo => $texto): ?>
                                        <div class="col-6 col-md-4 col-xl-2">
                                            <div class="form-group">
                                                <label><?= $rotulo ?></label>
                                                <div class="form-control-plaintext py-0"><?= $texto ? esc($texto) : '<span class="text-muted">—</span>' ?></div>
                                            </div>
                                        </div>
                                    <?php endforeach ?>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>

                    <?php if (!$ver && $ehOs):
                        $r = $registro ?? null;
                        $local = $r->os_local ?? 'I';
                    ?>
                        <!-- Ordem de serviço (editável) -->
                        <div class="card" id="secao_os">
                            <div class="card-header">
                                <h2 class="card-title">Ordem de serviço</h2>
                            </div>
                            <div class="card-body pb-1">
                                <div class="row">
                                    <div class="col-12 col-md-4">
                                        <div class="form-group">
                                            <label class="d-block">Atendimento</label>
                                            <div class="btn-group btn-group-toggle w-100" data-toggle="buttons">
                                                <label class="btn btn-outline-secondary <?= $local === 'I' ? 'active' : '' ?>">
                                                    <input type="radio" name="os_ext_int" value="I" <?= $local === 'I' ? 'checked' : '' ?>> Interno
                                                </label>
                                                <label class="btn btn-outline-secondary <?= $local === 'E' ? 'active' : '' ?>">
                                                    <input type="radio" name="os_ext_int" value="E" <?= $local === 'E' ? 'checked' : '' ?>> Externo (no cliente)
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="col-12 col-md-8">
                                        <?php $campoBusca('os_tipo', 'Tipo de OS', $r->tipo_os_codigo ?? '', ($r->tipo_os_codigo ?? 0) ? $r->tipo_os_codigo . ' / ' . $r->tipo_os_nome : '') ?>
                                    </div>
                                    <div class="col-12 col-md-6">
                                        <?php $campoBusca('os_tecnico_orcamento', 'Técnico do orçamento', $r->tecnico_orcamento_codigo ?? '', ($r->tecnico_orcamento_codigo ?? 0) ? $r->tecnico_orcamento_codigo . ' / ' . $r->tecnico_orcamento_nome : '') ?>
                                    </div>
                                    <div class="col-12 col-md-6">
                                        <?php $campoBusca('os_tecnico_execucao', 'Técnico da execução', $r->tecnico_execucao_codigo ?? '', ($r->tecnico_execucao_codigo ?? 0) ? $r->tecnico_execucao_codigo . ' / ' . $r->tecnico_execucao_nome : '') ?>
                                    </div>
                                    <div class="col-12 col-md-6">
                                        <?php $campoBusca('os_produto_cliente', 'Produto do cliente', $venda->cod_prod_os ?? '', !empty($venda->prod_clie) ? $venda->prod_clie->codigo . ' / ' . $venda->prod_clie->descricao : '') ?>
                                        <p class="ajuda mt-n2">Equipamento do cliente atendido (cadastro de produtos do cliente).</p>
                                    </div>
                                    <div class="col-6 col-md-3">
                                        <div class="form-group">
                                            <label for="os_data_inicio">Início do serviço</label>
                                            <input type="date" class="form-control" id="os_data_inicio" value="<?= esc($r->data_inicio ?? date('Y-m-d')) ?>">
                                        </div>
                                    </div>
                                    <div class="col-6 col-md-3">
                                        <div class="form-group">
                                            <label for="os_hora_inicio">Hora</label>
                                            <input type="time" class="form-control" id="os_hora_inicio" value="<?= esc(substr((string) ($venda->hora_inicio ?? date('H:i')), 0, 5)) ?>">
                                        </div>
                                    </div>
                                    <div class="col-6 col-md-3 offset-md-6">
                                        <div class="form-group">
                                            <label for="os_data_termino">Término do serviço</label>
                                            <input type="date" class="form-control" id="os_data_termino" value="<?= esc($r->data_termino ?? '') ?>">
                                        </div>
                                    </div>
                                    <div class="col-6 col-md-3">
                                        <div class="form-group">
                                            <label for="os_hora_termino">Hora</label>
                                            <input type="time" class="form-control" id="os_hora_termino" value="<?= esc(($r->data_termino ?? null) ? substr((string) ($venda->hora_termino ?? ''), 0, 5) : '') ?>">
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    <?php endif ?>

                    <!-- Produtos -->
                    <div class="card itens-card parametro_campo" id="campo_bloco_produtos">
                        <div class="card-header">
                            <h2 class="card-title">Produtos <span class="badge badge-light border ml-1" id="itens_produtos_count"><?= count($venda->produtos ?? []) ?></span></h2>
                            <button type="button" id="btnModalProduto" class="btn btn-sm btn-primary">
                                <i class="fas fa-plus mr-1"></i> Produto
                            </button>
                            <button type="button" id="btnModalPadronizado" class="btn btn-sm btn-outline-primary">
                                <i class="fas fa-plus mr-1"></i> Padronizado
                            </button>
                            <div class="btn-group">
                                <button type="button" class="btn btn-sm btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                                    <i class="fas fa-history mr-1"></i> Histórico
                                </button>
                                <div class="dropdown-menu dropdown-menu-right">
                                    <button type="button" class="dropdown-item" id="produtosComprasCliente">Compras do cliente</button>
                                    <button type="button" class="dropdown-item" id="produtosComprasRede">Compras da rede</button>
                                </div>
                            </div>
                        </div>
                        <div class="card-body p-0">
                            <div class="itens-vazio">
                                <i class="fas fa-box-open fa-2x mb-2 d-block"></i>
                                Nenhum produto adicionado. Use <strong>+ Produto</strong> para incluir o primeiro item.
                            </div>
                            <div class="table-responsive">
                                <table class="table table-sm table-hover tabela-itens" id="tabela-produtos">
                                    <thead>
                                        <tr>
                                            <th></th>
                                            <th>Seq.</th>
                                            <th>Código</th>
                                            <th>Descrição</th>
                                            <th class="text-right">Qtd.</th>
                                            <th>Unid.</th>
                                            <th class="text-right">Unitário</th>
                                            <th class="text-right">% Desc.</th>
                                            <th class="text-right">Desc. unit.</th>
                                            <th class="text-right">Total</th>
                                            <th></th>
                                        </tr>
                                    </thead>
                                    <tbody id="datatable-produtos"><?php
                                        $totalDescontoProdutos = 0;
                                        $totalProdutos = 0;
                                        foreach ($venda->produtos ?? [] as $produto):
                                            $codigoProduto = $produto->produto->codigo ?? $produto->codigo;
                                            $descontoUnitario = $produto->quantidade > 0 ? $produto->desconto / $produto->quantidade : 0;
                                            $percentualDesconto = $produto->unitario > 0 ? $descontoUnitario / $produto->unitario * 100 : 0;
                                            $totalItem = $produto->unitario * $produto->quantidade - $produto->desconto;
                                            $totalDescontoProdutos += $produto->desconto;
                                            $totalProdutos += $totalItem;
                                        ?>
                                        <tr class="produto_tr" id="<?= esc($codigoProduto) ?>">
                                            <td><img class="produto_img" src="<?= $baseURI ?>/produto/foto/<?= esc($codigoProduto) ?>" alt="" onerror="this.onerror=null; this.src='<?= base_url('dist/img/no-image.png') ?>';"></td>
                                            <td class="produto_sequencia"><?= esc($produto->sequencia) ?></td>
                                            <td>
                                                <input type="hidden" class="produtos_id" value="<?= esc($codigoProduto) ?>">
                                                <input type="hidden" class="produtos_seq" value="<?= esc($produto->sequencia) ?>">
                                                <input type="hidden" class="produtos_item_unid" value="<?= (int) ($produto->item_unid ?? 0) ?: '' ?>" data-gravada="1">
                                                <span class="produto_span"><?= esc($codigoProduto) ?></span>
                                            </td>
                                            <td><?= esc($produto->produto->descricao ?? '') ?></td>
                                            <td><span class="produtos_qtd"><?= $qtde($produto->quantidade) ?></span></td>
                                            <td><span class="produtos_unidade"><?= esc($produto->unidade) ?></span></td>
                                            <td><span class="produtos_preco"><?= $valor($produto->unitario) ?></span></td>
                                            <td><span class="produtos_p_desc"><?= number_format($percentualDesconto, 2, ',', '.') ?></span></td>
                                            <td><span class="produtos_desc"><?= $valor($descontoUnitario) ?></span></td>
                                            <td><span class="produtos_total"><?= $moeda($totalItem) ?></span></td>
                                            <td class="text-right">
                                                <div class="btn-group">
                                                    <button type="button" class="btn btn-sm btn-light dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-label="Ações do item"></button>
                                                    <div class="dropdown-menu dropdown-menu-right" role="menu">
                                                        <a class="dropdown-item editar_produto text-primary" href="javascript:void(0)" id="editar_produto_<?= esc($codigoProduto) ?>">Editar</a>
                                                        <a class="dropdown-item impostos_produto text-primary" href="javascript:void(0)" id="impostos_produto_<?= esc($codigoProduto) ?>">Impostos</a>
                                                        <a class="dropdown-item remover_produto text-danger" href="javascript:void(0)" id="remover_produto_<?= esc($codigoProduto) ?>">Excluir</a>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    <?php endforeach ?></tbody>
                                </table>
                            </div>
                            <div class="itens-rodape">
                                <span>Desconto <strong>R$ <span id="produtos_desc"><?= $moeda($totalDescontoProdutos) ?></span></strong></span>
                                <span>Total <strong>R$ <span id="produtos_total"><?= $moeda($totalProdutos) ?></span></strong></span>
                            </div>
                        </div>
                    </div>

                    <!-- Serviços -->
                    <div class="card itens-card parametro_campo" id="campo_bloco_servicos">
                        <div class="card-header">
                            <h2 class="card-title">Serviços <span class="badge badge-light border ml-1" id="itens_servicos_count"><?= count($venda->servicos ?? []) ?></span></h2>
                            <button type="button" id="btnModalServico" class="btn btn-sm btn-primary">
                                <i class="fas fa-plus mr-1"></i> Serviço
                            </button>
                            <button type="button" class="btn btn-sm btn-outline-secondary" id="servicosComprasCliente">
                                <i class="fas fa-history mr-1"></i> Compras do cliente
                            </button>
                        </div>
                        <div class="card-body p-0">
                            <div class="itens-vazio">
                                <i class="fas fa-tools fa-2x mb-2 d-block"></i>
                                Nenhum serviço adicionado.
                            </div>
                            <div class="table-responsive">
                                <table class="table table-sm table-hover tabela-itens" id="tabela-servicos">
                                    <thead>
                                        <tr>
                                            <th>Seq.</th>
                                            <th>Código</th>
                                            <th>Descrição</th>
                                            <th class="text-right">Qtd.</th>
                                            <th class="text-right">Unitário</th>
                                            <th class="text-right">% Desc.</th>
                                            <th class="text-right">Desc. unit.</th>
                                            <th class="text-right">Total</th>
                                            <th></th>
                                        </tr>
                                    </thead>
                                    <tbody id="datatable-servicos"><?php
                                        $totalDescontoServicos = 0;
                                        $totalServicos = 0;
                                        foreach ($venda->servicos ?? [] as $servico):
                                            $descontoUnitario = $servico->quantidade > 0 ? $servico->desconto / $servico->quantidade : 0;
                                            $percentualDesconto = $servico->unitario > 0 ? $descontoUnitario / $servico->unitario * 100 : 0;
                                            $totalItem = $servico->unitario * $servico->quantidade - $servico->desconto;
                                            $totalDescontoServicos += $servico->desconto;
                                            $totalServicos += $totalItem;
                                        ?>
                                        <tr class="servico_tr" id="<?= esc($servico->sequencia) ?>">
                                            <td class="servico_sequencia"><?= esc($servico->sequencia) ?></td>
                                            <td>
                                                <input type="hidden" class="servicos_id" value="<?= esc($servico->servico->codigo) ?>">
                                                <input type="hidden" class="servicos_seq" value="<?= esc($servico->sequencia) ?>">
                                                <?= esc($servico->codigo) ?>
                                            </td>
                                            <td><?= esc($servico->servico->aplicacao ?? '') ?></td>
                                            <td><span class="servicos_qtd"><?= $qtde($servico->quantidade) ?></span></td>
                                            <td><span class="servicos_preco"><?= $valor($servico->unitario) ?></span></td>
                                            <td><span class="servicos_p_desc"><?= number_format($percentualDesconto, 2, ',', '.') ?></span></td>
                                            <td><span class="servicos_desc"><?= $valor($descontoUnitario) ?></span></td>
                                            <td><span class="servicos_total"><?= $moeda($totalItem) ?></span></td>
                                            <td class="text-right">
                                                <div class="btn-group">
                                                    <button type="button" class="btn btn-sm btn-light dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-label="Ações do item"></button>
                                                    <div class="dropdown-menu dropdown-menu-right" role="menu">
                                                        <a class="dropdown-item editar_servico text-primary" href="javascript:void(0)" id="editar_servico_<?= esc($servico->sequencia) ?>">Editar</a>
                                                        <a class="dropdown-item remover_servico text-danger" href="javascript:void(0)" id="remover_servico_<?= esc($servico->sequencia) ?>">Excluir</a>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    <?php endforeach ?></tbody>
                                </table>
                            </div>
                            <div class="itens-rodape">
                                <span>Desconto <strong>R$ <span id="servicos_desc"><?= $moeda($totalDescontoServicos) ?></span></strong></span>
                                <span>Total <strong>R$ <span id="servicos_total"><?= $moeda($totalServicos) ?></span></strong></span>
                            </div>
                        </div>
                    </div>

                    <div class="<?= $ocultoTecnico ?>">
                        <!-- Pagamento -->
                        <div class="card">
                            <div class="card-header">
                                <h2 class="card-title">Pagamento</h2>
                            </div>
                            <div class="card-body">
                                <?php if ($ehContrato): ?>
                                    <p class="text-muted small mb-2">Contrato: as parcelas são geradas pela vigência e pela periodicidade (botão "Gerar parcelas" no card Vigência e cobrança). Cada parcela tem o valor do contrato, salvo com a parcela proporcional.</p>
                                <?php endif ?>
                                <?php if (!$tecnico && !$ehContrato): ?>
                                    <div class="row">
                                        <div class="col-12 col-md-8 col-xl-6">
                                            <?php $campoBusca('forma_pagamento', 'Forma de pagamento', $venda->forma_pagamento->codigo ?? '', $venda->forma_pagamento->descricao ?? '', ['obrigatorio' => true]) ?>
                                        </div>
                                    </div>
                                <?php endif ?>
                                <p class="parcelas-vazio text-muted small mb-0"><?= $ehContrato ? 'As parcelas aparecem depois de "Gerar parcelas".' : 'As parcelas aparecem depois de escolher a forma de pagamento.' ?></p>
                                <div class="table-responsive">
                                    <table class="table table-sm tabela-parcelas mb-0">
                                        <thead>
                                            <tr>
                                                <th>Parcela</th>
                                                <th>Valor</th>
                                                <th>Vencimento</th>
                                                <th>Dia</th>
                                                <th>Prazo</th>
                                                <th>Tipo de recebimento</th>
                                            </tr>
                                        </thead>
                                        <tbody id="tb_parcelas"><?php
                                            $semana = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
                                            $hoje = new DateTime(date('Y-m-d'));
                                            foreach (($novo ? [] : ($venda->parcelas ?? [])) as $cnt => $parcela):
                                                $prazo = $hoje->diff(new DateTime($parcela->vencimento))->days + 1;
                                            ?>
                                            <tr>
                                                <td>
                                                    <input type="hidden" id="parcela_tp_receb_<?= esc($parcela->parcela) ?>" value="<?= esc($parcela->tipo_receb->codigo) ?>">
                                                    <input type="hidden" class="parcelas_seq" value="<?= esc($parcela->parcela) ?>">
                                                    <?= esc($parcela->parcela) ?>
                                                </td>
                                                <td><input id="valor_parcela_<?= $cnt ?>" class="form-control form-control-sm decimalMoeda parcelas_valor" inputmode="decimal" value="<?= $moeda($parcela->valor) ?>"></td>
                                                <td><input id="parcela_vencimento_<?= $cnt ?>" type="date" class="form-control form-control-sm parcelas_vencimento" value="<?= esc($parcela->vencimento) ?>"></td>
                                                <td><span id="parcela_semana_<?= $cnt ?>"><?= $semana[date('w', strtotime($parcela->vencimento))] ?></span></td>
                                                <td><span id="parcela_span_<?= $cnt ?>"><?= $prazo ?></span></td>
                                                <td>
                                                    <select id="parcela_tipo_recebimento_<?= $cnt ?>" class="form-control form-control-sm parcelas_tipo_recebimento">
                                                        <option value="<?= esc($parcela->tipo_receb->codigo) ?>"><?= esc($parcela->tipo_receb->nome) ?></option>
                                                    </select>
                                                </td>
                                            </tr>
                                        <?php endforeach ?></tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        <!-- Seções complementares (fechadas por padrão) -->
                        <div class="accordion-pedido">
                            <div class="card">
                                <div class="card-header">
                                    <a data-toggle="collapse" href="#collapseObservacoes" role="button" aria-expanded="false" aria-controls="collapseObservacoes">
                                        Observações, consumidor final e presença <span id="iColObservacoes"><i class="fas fa-angle-down"></i></span>
                                    </a>
                                </div>
                                <div id="collapseObservacoes" class="collapse">
                                    <div class="card-body">
                                        <div class="row">
                                            <div class="col-12 col-md-6">
                                                <div class="form-group">
                                                    <label for="observacoes">Observação 1</label>
                                                    <textarea class="form-control" id="observacoes" rows="3"><?= $novo ? '' : esc($venda->observacoes) ?></textarea>
                                                </div>
                                            </div>
                                            <div class="col-12 col-md-6">
                                                <div class="form-group">
                                                    <label for="observacoes2">Observação 2</label>
                                                    <textarea class="form-control" id="observacoes2" rows="3"><?= $novo ? '' : esc($venda->observacoes2) ?></textarea>
                                                </div>
                                            </div>
                                            <div class="col-12 col-md-6 col-xl-4">
                                                <div class="form-group">
                                                    <label for="indicador_presenca">Indicador de presença do comprador</label>
                                                    <select class="form-control" id="indicador_presenca">
                                                        <?php
                                                        $indicadores = [
                                                            0 => '0 - Não se aplica',
                                                            1 => '1 - Operação presencial',
                                                            2 => '2 - Operação não presencial, pela internet',
                                                            3 => '3 - Operação não presencial, teleatendimento',
                                                            4 => '4 - NFC-e em operação com entrega a domicílio',
                                                            5 => '5 - Operação presencial, fora do estabelecimento',
                                                            9 => '9 - Operação não presencial, outros',
                                                        ];
                                                        foreach ($indicadores as $codigoIndicador => $descricaoIndicador): ?>
                                                            <option value="<?= $codigoIndicador ?>" <?= ($presencaAtual !== null && (int) $presencaAtual === $codigoIndicador) ? 'selected' : '' ?>><?= $descricaoIndicador ?></option>
                                                        <?php endforeach ?>
                                                    </select>
                                                </div>
                                            </div>
                                            <div class="col-12 col-md-6 col-xl-4">
                                                <div class="form-group">
                                                    <label for="consumidor_final">Consumidor final</label>
                                                    <select class="form-control" id="consumidor_final" data-segmentos>
                                                        <option value="S" <?= $consumidorFinal === 'S' ? 'selected' : '' ?>>Sim</option>
                                                        <option value="N" <?= $consumidorFinal !== 'S' ? 'selected' : '' ?>>Não</option>
                                                    </select>
                                                    <small class="ajuda d-block">Vem do cadastro do cliente. Muda o cálculo dos impostos (ex.: IPI na base do ICMS, DIFAL).</small>
                                                </div>
                                            </div>
                                            <div class="col-12 col-md-6 col-xl-4 parametro_campo" id="campo_intermediador_marketplace">
                                                <?php $campoBusca('intermediador_marketplace', 'Marketplace/Intermediador', $venda->intermediador_marketplace->codigo ?? '', $venda->intermediador_marketplace->nome_fantasia ?? '', [
                                                    'rotulo_extra' => ' <span id="intermediador_marketplace_span" class="text-danger" style="display:none">*</span>',
                                                ]) ?>
                                            </div>
                                            <div class="col-12 col-md-6 col-xl-4 parametro_campo" id="campo_intermediador_pagamento">
                                                <?php $campoBusca('intermediador_pagamento', 'Intermediador de pagamentos', $venda->intermediador_pagamento->codigo ?? '', $venda->intermediador_pagamento->nome_fantasia ?? '', [
                                                    'rotulo_extra' => ' <span id="intermediador_pagamentos_span" class="text-danger" style="display:none">*</span>',
                                                ]) ?>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div class="card">
                                <div class="card-header">
                                    <a data-toggle="collapse" href="#collapseFrete" role="button" aria-expanded="false" aria-controls="collapseFrete">
                                        Frete e transporte <span id="iColFrete"><i class="fas fa-angle-down"></i></span>
                                    </a>
                                </div>
                                <div id="collapseFrete" class="collapse">
                                    <div class="card-body">
                                        <div class="row">
                                            <div class="col-12 col-md-5 col-xl-4">
                                                <div class="form-group">
                                                    <label for="frete">Modalidade do frete</label>
                                                    <select class="form-control" id="frete">
                                                        <?php
                                                        $modalidades = [
                                                            'S' => 'Sem frete',
                                                            'C' => 'Por conta do emitente (CIF)',
                                                            'F' => 'Por conta do destinatário (FOB)',
                                                            'T' => 'Por conta de terceiros',
                                                            'R' => 'Pelo próprio remetente',
                                                            'D' => 'Pelo próprio destinatário',
                                                        ];
                                                        $freteAtual = $novo ? 'S' : $venda->frete;
                                                        foreach ($modalidades as $codigoFrete => $descricaoFrete): ?>
                                                            <option value="<?= $codigoFrete ?>" <?= $freteAtual == $codigoFrete ? 'selected' : '' ?>><?= $descricaoFrete ?></option>
                                                        <?php endforeach ?>
                                                    </select>
                                                </div>
                                            </div>
                                            <div class="col-12 col-md-7 col-xl-8">
                                                <?php $campoBusca('transportadora', 'Transportadora', $venda->transportadora->codigo ?? '', $venda->transportadora->nome_fantasia ?? '') ?>
                                                <?php /* Cotação na Datafrete (general/sales/utils/cotacao_datafrete.js): o botão só aparece com a integração ativa */ ?>
                                                <input type="hidden" id="cotacao_datafrete_id" value="<?= $novo ? '' : esc((string) ($venda->cotacao_datafrete_id ?? '')) ?>">
                                                <input type="hidden" id="valor_frete_api" value="<?= $novo ? '' : esc((string) ($venda->valor_frete_api ?? '')) ?>">
                                                <div id="grupo_cotar_frete" class="d-none flex-wrap align-items-center mb-3" style="gap:.5rem;margin-top:-.5rem">
                                                    <button type="button" id="btnCotarFrete" class="btn btn-outline-secondary btn-sm" data-livre-aprovado="1"><i class="fas fa-truck mr-1" aria-hidden="true"></i>Cotar frete</button>
                                                    <?php if (!$novo): ?><button type="button" id="btnCotacaoVolumes" class="btn btn-outline-secondary btn-sm" data-livre-aprovado="1" title="Volumes do pedido (peso e medidas de cada caixa) e cotação pela Datafrete ou manual"><i class="fas fa-boxes mr-1" aria-hidden="true"></i>Cotação por volumes</button><?php endif; ?>
                                                    <small class="ajuda" id="cotacao_datafrete_info"></small>
                                                    <button type="button" id="btnRemoverCotacao" class="btn btn-link btn-sm p-0 d-none" data-livre-aprovado="1">Remover cotação</button>
                                                </div>
                                            </div>
                                            <div class="col-6 col-md-3">
                                                <div class="form-group">
                                                    <label for="valor_frete">Valor do frete</label>
                                                    <input type="text" inputmode="decimal" class="form-control decimalMoeda frete_seguro" id="valor_frete" value="<?= $novo ? '0,00' : $moeda($venda->valor_frete) ?>">
                                                </div>
                                            </div>
                                            <div class="col-6 col-md-3">
                                                <div class="form-group">
                                                    <label for="valor_seguro">Valor do seguro</label>
                                                    <input type="text" inputmode="decimal" class="form-control decimalMoeda frete_seguro" id="valor_seguro" value="<?= $novo ? '0,00' : $moeda($venda->valor_seguro) ?>">
                                                </div>
                                            </div>
                                            <div class="col-6 col-md-3">
                                                <div class="form-group">
                                                    <label for="quantidade">Volumes</label>
                                                    <input type="number" inputmode="numeric" class="form-control" id="quantidade" value="<?= $novo ? '' : esc($venda->quantidade) ?>">
                                                </div>
                                            </div>
                                            <div class="col-6 col-md-3">
                                                <div class="form-group">
                                                    <label for="quantidade_fiscal">Qtd. fiscal</label>
                                                    <input type="number" inputmode="numeric" class="form-control" id="quantidade_fiscal" value="<?= $novo ? '' : esc($venda->quantidade_fiscal) ?>">
                                                </div>
                                            </div>
                                            <div class="col-12 col-md-4">
                                                <div class="form-group">
                                                    <label for="especie">Espécie</label>
                                                    <input type="text" class="form-control" id="especie" value="<?= $novo ? '' : esc($venda->especie) ?>">
                                                </div>
                                            </div>
                                            <div class="col-6 col-md-4">
                                                <div class="form-group">
                                                    <label for="marca">Marca</label>
                                                    <input type="text" class="form-control" id="marca" value="<?= $novo ? '' : esc($venda->marca) ?>">
                                                </div>
                                            </div>
                                            <div class="col-6 col-md-4">
                                                <div class="form-group">
                                                    <label for="numero">Numeração</label>
                                                    <input type="text" class="form-control" id="numero" value="<?= $novo ? '' : esc($venda->numero) ?>">
                                                </div>
                                            </div>
                                        </div>

                                        <label class="d-block mt-1">Veículo e reboques</label>
                                        <div class="table-responsive">
                                            <table class="table table-sm table-borderless mb-0" style="min-width: 420px">
                                                <thead>
                                                    <tr class="text-muted small">
                                                        <th></th>
                                                        <th>Placa</th>
                                                        <th>UF</th>
                                                        <th>RNTC (ANTT)</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <?php
                                                    $veiculos = [
                                                        ['Veículo', 'placa_veiculo', 'estado_veiculo', 'rntc_veiculo'],
                                                        ['Reboque 1', 'placa_reboque_1', 'estado_reboque_1', 'rntc_reboque_1'],
                                                        ['Reboque 2', 'placa_reboque_2', 'estado_reboque_2', 'rntc_reboque_2'],
                                                    ];
                                                    foreach ($veiculos as [$rotuloVeiculo, $campoPlaca, $campoEstado, $campoRntc]): ?>
                                                        <tr>
                                                            <td class="align-middle small text-muted text-nowrap"><?= $rotuloVeiculo ?></td>
                                                            <td><input type="text" id="<?= $campoPlaca ?>" value="<?= $novo ? '' : esc($venda->$campoPlaca) ?>" placeholder="Placa" class="form-control form-control-sm" aria-label="Placa <?= $rotuloVeiculo ?>"></td>
                                                            <td>
                                                                <select id="<?= $campoEstado ?>" class="form-control form-control-sm" aria-label="UF <?= $rotuloVeiculo ?>">
                                                                    <?= get_uf_option($novo ? '' : $venda->$campoEstado) ?>
                                                                </select>
                                                            </td>
                                                            <td><input type="text" id="<?= $campoRntc ?>" value="<?= $novo ? '' : esc($venda->$campoRntc) ?>" placeholder="RNTC" class="form-control form-control-sm" aria-label="RNTC <?= $rotuloVeiculo ?>"></td>
                                                        </tr>
                                                    <?php endforeach ?>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <?php
                            // Previsão de viagem (chamado 51693): só no orçamento, com o parâmetro "Previsão de viagens" ligado ou
                            // com previsão gravada; sem a 017.80 o card fica só para consulta (general/sales/previsao_viagem.js)
                            $previsaoViagem = $previsaoViagem ?? null;
                            if (!$ehOs && !$ehContrato && $previsaoViagem && ($previsaoViagem['ativa'] || !empty($previsaoViagem['gravada']))): ?>
                            <div class="card" id="card_previsao_viagem"
                                 data-previsao="<?= esc(json_encode($previsaoViagem['gravada'] ?? null), 'attr') ?>"
                                 data-ver="<?= $ver ? 1 : 0 ?>" data-com-cte="<?= !empty($previsaoViagem['com_cte']) ? 1 : 0 ?>"
                                 data-permitido="<?= has_permission('017.80') ? 1 : 0 ?>"
                                 data-aviso-previsao="<?= esc(aviso_permissao('017.80'), 'attr') ?>">
                                <div class="card-header">
                                    <a data-toggle="collapse" href="#collapsePrevisaoViagem" role="button" aria-expanded="<?= !empty($previsaoViagem['gravada']) ? 'true' : 'false' ?>" aria-controls="collapsePrevisaoViagem" class="card-header-link">
                                        Previsão de viagem <span class="text-muted small font-weight-normal">(frete por tipo de veículo)</span> <i class="fas fa-angle-down"></i>
                                    </a>
                                </div>
                                <div id="collapsePrevisaoViagem" class="collapse<?= !empty($previsaoViagem['gravada']) ? ' show' : '' ?>">
                                    <div class="card-body"></div>
                                </div>
                            </div>
                            <?php endif ?>

                            <div class="card">
                                <div class="card-header">
                                    <a data-toggle="collapse" href="#collapseTotais" role="button" aria-expanded="false" aria-controls="collapseTotais">
                                        Tributos <span id="iColTotais"><i class="fas fa-angle-down"></i></span>
                                    </a>
                                </div>
                                <div id="collapseTotais" class="collapse">
                                    <div class="card-body">
                                        <div class="custom-control custom-switch mb-3">
                                            <input class="custom-control-input" type="checkbox" id="tributos" <?= ($novo || $venda->tributos == 'S') ? 'checked' : '' ?>>
                                            <label for="tributos" class="custom-control-label">Calcular tributos</label>
                                        </div>
                                        <div id="dvTributos">
                                            <?php
                                            // Valores calculados pela API (POST /fiscal/impostos); na gravação ela recalcula e ignora o que a tela mandar
                                            $campoValor = function (string $id, string $rotulo, $conteudo, string $extra = 'readonly') use ($moeda, $novo) { ?>
                                                <div class="col-6 col-md-4 col-xl-3">
                                                    <div class="form-group">
                                                        <label for="<?= $id ?>"><?= $rotulo ?></label>
                                                        <input type="text" inputmode="decimal" class="form-control decimalMoeda" id="<?= $id ?>" value="<?= $novo || $conteudo === null ? '0,00' : $moeda($conteudo) ?>" <?= $extra ?>>
                                                    </div>
                                                </div>
                                            <?php };
                                            ?>
                                            <p class="ajuda">Calculados pela transação, pelo cliente e pelos produtos a cada alteração. Ao gravar, os impostos são calculados de novo.</p>
                                            <h3 class="h6 text-muted">Federais</h3>
                                            <div class="row">
                                                <?php $campoValor('base_ipi', 'Base de IPI', $venda->base_ipi ?? 0) ?>
                                                <?php $campoValor('total_ipi', 'Valor de IPI', $venda->total_ipi ?? 0) ?>
                                                <?php $campoValor('confins_dest', 'Valor de COFINS', $venda->confins_dest ?? 0) ?>
                                                <?php $campoValor('pis_dest', 'Valor de PIS/PASEP', $venda->pis_dest ?? 0) ?>
                                                <?php $campoValor('csll_dest', 'Total de CSLL', $venda->csll_dest ?? 0) ?>
                                                <?php $campoValor('valor_ibs', 'IBS', 0) ?>
                                                <?php $campoValor('valor_cbs', 'CBS', 0) ?>
                                                <div class="col-6 col-md-4 col-xl-3">
                                                    <div class="form-group">
                                                        <div class="custom-control custom-checkbox">
                                                            <input class="custom-control-input" type="checkbox" id="subtr_irff" <?= (!$novo && $venda->subtr_irff == 'S') ? 'checked' : '' ?>>
                                                            <label for="subtr_irff" class="custom-control-label">Subtrair IRRF</label>
                                                        </div>
                                                        <input type="text" inputmode="decimal" class="form-control decimalMoeda" id="irrf" aria-label="Total de IRRF" value="<?= $novo ? '0,00' : $moeda($venda->irrf) ?>" readonly>
                                                    </div>
                                                </div>
                                                <div class="col-6 col-md-4 col-xl-3">
                                                    <div class="form-group">
                                                        <div class="custom-control custom-checkbox">
                                                            <input class="custom-control-input" type="checkbox" id="subtr_inss" <?= (!$novo && $venda->subtr_inss == 'S') ? 'checked' : '' ?>>
                                                            <label for="subtr_inss" class="custom-control-label">Subtrair INSS</label>
                                                        </div>
                                                        <input type="text" inputmode="decimal" class="form-control decimalMoeda" id="inss" aria-label="Total de INSS" value="<?= $novo ? '0,00' : $moeda($venda->inss) ?>" readonly>
                                                    </div>
                                                </div>
                                            </div>
                                            <h3 class="h6 text-muted">Estaduais</h3>
                                            <div class="row">
                                                <?php $campoValor('base_icms', 'Base de ICMS', 0) ?>
                                                <?php $campoValor('valor_icms', 'Valor de ICMS', 0) ?>
                                                <?php $campoValor('base_icms_sub', 'Base de ICMS ST', $venda->base_icms_sub ?? 0) ?>
                                                <?php $campoValor('valor_icms_sub', 'Valor de ICMS ST', $venda->valor_icms_sub ?? 0) ?>
                                                <?php $campoValor('valor_icms_rec', 'ICMS recolhimento', $venda->valor_icms_rec ?? 0) ?>
                                                <?php $campoValor('base_fcp', 'Base de FCP', $venda->base_fcp ?? 0) ?>
                                                <?php $campoValor('valor_fcp', 'Valor de FCP', $venda->valor_fcp ?? 0) ?>
                                                <?php $campoValor('base_fcpst', 'Base de FCP-ST', $venda->base_fcpst ?? 0) ?>
                                                <?php $campoValor('valor_fcpst', 'Valor de FCP-ST', $venda->valor_fcpst ?? 0) ?>
                                                <?php $campoValor('valor_difal', 'DIFAL', 0) ?>
                                            </div>
                                            <h3 class="h6 text-muted">Municipais</h3>
                                            <div class="row">
                                                <?php $campoValor('base_issqn', 'Base de ISSQN', $venda->base_issqn ?? 0) ?>
                                                <?php $campoValor('issqn', 'Total de ISSQN', $venda->issqn ?? 0) ?>
                                                <?php $campoValor('issqn_retido', 'ISSQN retido', $venda->issqn_retido ?? 0) ?>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <?php if ($ver): ?>
                            <div class="secoes-recolhiveis">
                                <div class="card">
                                    <div class="card-header">
                                        <a data-toggle="collapse" href="#secao_historico_status" role="button" aria-expanded="false" aria-controls="secao_historico_status">
                                            <span>Histórico de status <small>· <?= count($registro->historico_status) ?> <?= count($registro->historico_status) === 1 ? 'alteração' : 'alterações' ?></small></span>
                                            <i class="fas fa-angle-down"></i>
                                        </a>
                                    </div>
                                    <div id="secao_historico_status" class="collapse">
                                        <div class="card-body">
                                            <?php if (!$registro->historico_status): ?>
                                                <p class="text-muted mb-0">Nenhuma troca de status registrada.</p>
                                            <?php else: ?>
                                                <ul class="historico-status-lista">
                                                    <?php foreach ($registro->historico_status as $h): ?>
                                                        <li>
                                                            <i class="fas fa-circle mr-1" style="color: <?= $corStatus((int) $h->status_cor) ?>" aria-hidden="true"></i>
                                                            <strong><?= esc($h->status_nome ?: 'Status ' . $h->status_codigo) ?></strong>
                                                            <span class="text-muted d-block d-md-inline ml-md-2">
                                                                <?= $dataBr($h->data) ?> às <?= substr((string) $h->hora, 0, 5) ?> · <?= esc($h->usuario) ?><?= $h->computador ? ' · ' . esc($h->computador) : '' ?>
                                                            </span>
                                                        </li>
                                                    <?php endforeach ?>
                                                </ul>
                                            <?php endif ?>
                                        </div>
                                    </div>
                                </div>
                                <?php if ($registro->observacoes_adicionais): ?>
                                    <div class="card">
                                        <div class="card-header">
                                            <a data-toggle="collapse" href="#secao_motivos" role="button" aria-expanded="false" aria-controls="secao_motivos">
                                                <span>Motivos e observações registrados <small>· reprovação, estorno, cancelamento</small></span>
                                                <i class="fas fa-angle-down"></i>
                                            </a>
                                        </div>
                                        <div id="secao_motivos" class="collapse">
                                            <div class="card-body">
                                                <ul class="historico-status-lista">
                                                    <?php foreach ($registro->observacoes_adicionais as $o): ?>
                                                        <li>
                                                            <span class="text-muted d-block"><?= $dataBr($o->data) ?> às <?= substr((string) $o->hora, 0, 5) ?><?= $o->usuario ? ' · ' . esc($o->usuario) : '' ?></span>
                                                            <?= nl2br(esc(trim((string) $o->texto))) ?>
                                                        </li>
                                                    <?php endforeach ?>
                                                </ul>
                                            </div>
                                        </div>
                                    </div>
                                <?php endif ?>
                                <?= $this->include('includes/historico_alteracoes') ?>
                            </div>
                        <?php endif ?>

                        <!-- Fotos (apenas ordens de serviço; o contrato não tem fotos) -->
                        <?php if (!$ehContrato): ?>
                        <div class="card" id="div_fotos" style="display:none">
                            <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                                <h2 class="card-title">Fotos da ordem de serviço</h2>
                                <label class="btn btn-outline-primary btn-sm mb-0 ml-auto" id="btn_fotos_os">
                                    <i class="fas fa-camera mr-1"></i> Adicionar fotos
                                    <input type="file" id="fotos_os_arquivos" accept="image/jpeg,image/png" multiple hidden>
                                </label>
                            </div>
                            <div class="card-body">
                                <p class="ajuda mb-2" id="fotos_os_ajuda">Fotos em JPEG ou PNG (no celular, abre a câmera). Elas são gravadas junto com a OS ao clicar em Salvar.</p>
                                <div id="caminho_fotos"></div>
                            </div>
                        </div>
                        <?php endif ?>
                    </div>
                </div>

                <!-- Resumo -->
                <div class="col-lg-4 col-xl-3 <?= $ocultoTecnico ?>">
                    <div class="resumo-pedido">
                        <?php if ($ver): ?>
                            <div class="card situacao-venda">
                                <div class="card-header">
                                    <h2 class="card-title">Situação</h2>
                                </div>
                                <div class="card-body">
                                    <dl>
                                        <dt>Situação</dt><dd><span class="badge badge-<?= $situacaoCor ?>"><?= esc($situacaoNome) ?></span></dd>
                                        <dt>Status</dt><dd><?= $registro->status_nome ? esc($registro->status_nome) : '<span class="text-muted">—</span>' ?></dd>
                                        <?php if ($tela === 'pedidos'): ?>
                                            <dt>Origem</dt><dd><?= (string) $registro->tipo === '3' ? 'Ordem de serviço' : 'Orçamento' ?></dd>
                                        <?php endif ?>
                                        <?php foreach ([
                                            'Pedido em' => $registro->data_pedido, 'Validade' => $tela !== 'pedidos' ? $registro->data_validade : null,
                                            'Previsão de entrega' => $ehContrato ? null : $registro->previsao_entrega, 'Cancelado em' => $registro->data_cancelamento,
                                        ] as $rotulo => $data): ?>
                                            <?php if ($data): ?><dt><?= $rotulo ?></dt><dd><?= $dataBr($data) ?></dd><?php endif ?>
                                        <?php endforeach ?>
                                        <?php if ($tela === 'pedidos'): ?>
                                            <dt>Separação</dt><dd><?= ['N' => 'Não separado', 'P' => 'Parcial', 'I' => 'Separado'][$registro->separacao] ?? '—' ?></dd>
                                            <dt>Faturamento</dt><dd><?= $registro->faturado ? 'Com itens faturados' : 'Nada faturado' ?></dd>
                                        <?php endif ?>
                                    </dl>
                                </div>
                            </div>
                        <?php endif ?>
                        <div class="card">
                            <div class="card-header">
                                <h2 class="card-title">Resumo</h2>
                            </div>
                            <div class="card-body">
                                <div class="resumo-grupo">Produtos</div>
                                <div class="row">
                                    <div class="col-6">
                                        <div class="form-group">
                                            <label for="qtde_produtos">Quantidade</label>
                                            <input type="text" class="form-control form-control-sm decimalQtdeVendas" id="qtde_produtos" readonly>
                                        </div>
                                    </div>
                                    <div class="col-6">
                                        <div class="form-group">
                                            <label for="total_produtos">Total bruto</label>
                                            <input type="text" class="form-control form-control-sm decimalMoeda" id="total_produtos" value="<?= $novo ? '0,00' : $moeda($venda->total_produtos) ?>" readonly>
                                        </div>
                                    </div>
                                    <div class="col-6">
                                        <div class="form-group">
                                            <label for="per_desconto_produto">% desconto</label>
                                            <input type="text" inputmode="decimal" class="form-control form-control-sm decimalMoeda" id="per_desconto_produto" value="<?= $novo ? '0,00' : $moeda($venda->per_desconto_produto) ?>">
                                        </div>
                                    </div>
                                    <div class="col-6">
                                        <div class="form-group">
                                            <label for="desconto_produto">Desconto</label>
                                            <input type="text" inputmode="decimal" class="form-control form-control-sm decimalMoeda total_geral" id="desconto_produto" value="<?= $novo ? '0,00' : $moeda($venda->desconto_produto) ?>">
                                        </div>
                                    </div>
                                </div>
                                <small class="per_desc_max text-muted d-block mb-2"></small>

                                <div class="resumo-grupo">Serviços</div>
                                <div class="row">
                                    <div class="col-6">
                                        <div class="form-group">
                                            <label for="qtde_servicos">Quantidade</label>
                                            <input type="text" class="form-control form-control-sm decimalQtdeVendas" id="qtde_servicos" readonly>
                                        </div>
                                    </div>
                                    <div class="col-6">
                                        <div class="form-group">
                                            <label for="total_servico">Total bruto</label>
                                            <input type="text" class="form-control form-control-sm decimalMoeda" id="total_servico" value="<?= $novo ? '0,00' : $moeda($venda->total_servico) ?>" readonly>
                                        </div>
                                    </div>
                                    <div class="col-6">
                                        <div class="form-group">
                                            <label for="per_desconto_servico">% desconto</label>
                                            <input type="text" inputmode="decimal" class="form-control form-control-sm decimalMoeda" id="per_desconto_servico" value="<?= $novo ? '0,00' : $moeda($venda->per_desconto_servico) ?>">
                                        </div>
                                    </div>
                                    <div class="col-6">
                                        <div class="form-group">
                                            <label for="desconto_servico">Desconto</label>
                                            <input type="text" inputmode="decimal" class="form-control form-control-sm decimalMoeda total_geral" id="desconto_servico" value="<?= $novo ? '0,00' : $moeda($venda->desconto_servico) ?>">
                                        </div>
                                    </div>
                                </div>

                                <div class="resumo-grupo">Despesas</div>
                                <div class="row">
                                    <div class="col-6">
                                        <div class="form-group">
                                            <label for="frete_seguro">Frete + seguro</label>
                                            <input type="text" class="form-control form-control-sm decimalMoeda" id="frete_seguro" value="<?= $novo ? '0,00' : $moeda($venda->valor_frete + $venda->valor_seguro) ?>" readonly>
                                        </div>
                                    </div>
                                    <div class="col-6">
                                        <div class="form-group">
                                            <label for="outras_despesas">Outras</label>
                                            <input type="text" inputmode="decimal" class="form-control form-control-sm decimalMoeda total_geral" id="outras_despesas" value="<?= $novo ? '0,00' : $moeda($venda->outras_despesas) ?>">
                                        </div>
                                    </div>
                                    <div class="col-12">
                                        <div class="form-group">
                                            <label for="adic_financeiro">Adicional financeiro</label>
                                            <input type="text" inputmode="decimal" class="form-control form-control-sm decimalMoeda total_geral" id="adic_financeiro" value="<?= $novo ? '0,00' : $moeda($venda->adic_financeiro) ?>">
                                        </div>
                                    </div>
                                </div>

                                <div class="form-group">
                                    <label for="impostos_total">Impostos e retenções no total</label>
                                    <input type="text" class="form-control form-control-sm decimalMoeda" id="impostos_total" value="0,00" readonly>
                                    <small class="ajuda d-block">IPI, ICMS ST, FCP-ST e ICMS recolhido somados; retenções descontadas.</small>
                                </div>
                                <div id="avisos_impostos" class="alert alert-warning small d-none" role="status" aria-live="polite"></div>

                                <div class="form-group total-geral mb-0">
                                    <label for="total_geral">Total<?= $ehContrato ? ' do contrato' : ($ver && $tela !== 'orcamentos' ? '' : ' do orçamento') ?></label>
                                    <input type="text" class="form-control decimalMoeda" id="total_geral" value="<?= $novo ? '0,00' : $moeda($venda->total_geral) ?>" readonly>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            </fieldset>

            <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
            <div class="pedido-acoes">
                <div class="pedido-total <?= $ocultoTecnico ?>">
                    <small>Total</small>
                    <strong>R$ <span id="total_geral_barra"><?= $novo ? '0,00' : $moeda($venda->total_geral) ?></span></strong>
                </div>
                <?php if ($tecnico && !$novo): ?>
                    <div class="custom-control custom-checkbox mr-auto">
                        <input class="custom-control-input" type="checkbox" name="imprimir" id="imprimir" checked>
                        <label for="imprimir" class="custom-control-label">Imprimir via</label>
                    </div>
                <?php endif ?>
                <?php if ($ver): ?>
                    <a href="<?= base_url($rotaLista) ?>" class="btn btn-light border"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                            <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
                        </button>
                        <div class="dropdown-menu dropdown-menu-right">
                            <?php if ($ehContrato): ?>
                                <a class="dropdown-item" href="<?= base_url('general/sales_contracts/pdf/' . $registro->codigo) ?>" target="_blank" rel="noopener" <?= has_permission('017.08') || has_permission('019.07') ? '' : bloqueio_permissao('017.08') ?>><i class="fas fa-file-pdf fa-fw mr-2"></i>Imprimir contrato (PDF)</a>
                                <a class="dropdown-item" href="<?= base_url('general/sales_contracts') ?>"><i class="fas fa-list fa-fw mr-2"></i>Aprovar, cancelar, adendo, reajuste, renovação e assinatura: em Contratos &gt; Mais ações</a>
                                <div class="dropdown-divider"></div>
                            <?php endif ?>
                            <?php
                            // Imprimir e enviar por e-mail: permissão de impressão do desktop (FuncaoImprimirOrca): 019.08 quando já é pedido, senão 017.09
                            $jaPedido = in_array($registro->situacao, ['AI', 'AP', 'FP', 'FI', 'BM'], true) || ($registro->situacao === 'CA' && !empty($registro->data_pedido));
                            $semImprimir = bloqueio_permissao($jaPedido ? '019.08' : '017.09');
                            ?>
                            <a class="dropdown-item" href="#" id="btnImprimir" <?= $semImprimir ?>><i class="fas fa-print fa-fw mr-2"></i>Imprimir / enviar por WhatsApp</a>
                            <a class="dropdown-item" href="#" id="btnEnviarEmail" <?= $semImprimir ?>><i class="fas fa-envelope fa-fw mr-2"></i>Enviar por e-mail</a>
                            <?php /* Anexos (anexo_pedido do desktop): consultar é livre; incluir/remover pede 017.77 (em aberto) ou 019.38 (pedido) */ ?>
                            <a class="dropdown-item" href="#" id="btnAnexos"><i class="fas fa-paperclip fa-fw mr-2"></i>Anexos</a>
                            <?php if (!$ehContrato): ?>
                                <?php /* Produtos e serviços em planilha (botão Excel do desktop): 017.64 em orçamentos, 017.08 na OS, 019.07 no pedido */ ?>
                                <?php $semPlanilha = bloqueio_permissao($tela === 'pedidos' ? '019.07' : ($tela === 'os' ? '017.08' : '017.64')); ?>
                                <a class="dropdown-item" href="#" data-exportar-itens="xlsx" <?= $semPlanilha ?>><i class="fas fa-file-excel fa-fw mr-2"></i>Produtos em planilha (XLSX)</a>
                                <a class="dropdown-item" href="#" data-exportar-itens="csv" <?= $semPlanilha ?>><i class="fas fa-file-csv fa-fw mr-2"></i>Produtos em CSV</a>
                            <?php endif ?>
                            <?php if ($aberto && !$ehContrato): ?>
                                <a class="dropdown-item" href="#" id="btnAtualizarValores" <?= bloqueio_permissao('017.70') ?>><i class="fas fa-sync-alt fa-fw mr-2"></i>Atualizar custos e valores</a>
                            <?php endif ?>
                            <?php $semEtiqueta = has_permission('322.01') || has_permission('017.27') ? '' : bloqueio_permissao('017.27'); /* etiquetas: 322.01 ou 017.27 */ ?>
                            <?php if ($tela === 'os'): ?><a class="dropdown-item" href="#" id="btnEtiquetaOs" <?= bloqueio_permissao('017.27') ?>><i class="fas fa-tools fa-fw mr-2"></i>Etiqueta da ordem de serviço</a><?php endif ?>
                            <a class="dropdown-item" href="#" id="btnEtiquetas" <?= $semEtiqueta ?>><i class="fas fa-tags fa-fw mr-2"></i><?= $tela === 'os' ? 'Etiquetas com modelo de pedido' : 'Imprimir etiquetas' ?></a>
                            <?php if ($tela === 'pedidos'): ?><a class="dropdown-item" href="#" id="btnEtiquetasCaixas" <?= $semEtiqueta ?>><i class="fas fa-box fa-fw mr-2"></i>Etiquetas das caixas da separação</a><?php endif ?>
                            <?php if ($registro->situacao !== 'CA'): ?>
                                <a class="dropdown-item" href="#" data-acao="status" <?= bloqueio_permissao($ehContrato ? '017.56' : '017.53') ?>><i class="fas fa-tag fa-fw mr-2"></i>Alterar status</a>
                            <?php endif ?>
                            <?php if ($aberto): ?>
                                <div class="dropdown-divider"></div>
                                <?php if (!$ehContrato): ?>
                                    <?php /* Solicitar / Cancelar solicitação de aprovação (017.81 / 017.82), como o menu da consulta de orçamentos do desktop */ ?>
                                    <?php if (($registro->aguardando_aprovacao ?? 'N') === 'S'): ?>
                                        <a class="dropdown-item" href="#" data-acao="cancelar_solicitacao" <?= bloqueio_permissao('017.82') ?>><i class="fas fa-hourglass-end fa-fw mr-2"></i>Cancelar solicitação de aprovação</a>
                                    <?php else: ?>
                                        <a class="dropdown-item" href="#" data-acao="solicitar_aprovacao" <?= bloqueio_permissao('017.81') ?>><i class="fas fa-hourglass-start fa-fw mr-2"></i>Solicitar aprovação</a>
                                    <?php endif ?>
                                <?php endif ?>
                                <a class="dropdown-item text-danger" href="#" data-acao="reprovar" <?= bloqueio_permissao('017.10') ?>><i class="fas fa-times fa-fw mr-2"></i>Reprovar</a>
                            <?php endif ?>
                            <?php if ($aprovado): ?>
                                <div class="dropdown-divider"></div>
                                <a class="dropdown-item" href="#" data-acao="estornar" <?= bloqueio_permissao('019.06') ?>><i class="fas fa-undo fa-fw mr-2"></i>Estornar (voltar a <?= (string) $registro->tipo === '3' ? 'OS' : 'orçamento' ?>)</a>
                                <?php if (!$ehContrato): ?><a class="dropdown-item text-danger" href="#" data-acao="cancelar" <?= bloqueio_permissao('019.25') ?>><i class="fas fa-ban fa-fw mr-2"></i>Cancelar pedido</a><?php endif ?>
                            <?php endif ?>
                        </div>
                    </div>
                    <?php if ($aprovado): ?>
                        <a href="<?= base_url('sales/details/' . $registro->codigo) ?>" class="btn btn-outline-primary" <?= bloqueio_permissao('019.05') ?> title="Pedido aprovado: altera só os dados gerais"><i class="fas fa-pen mr-1"></i> Editar</a>
                        <?php $semSeparar = bloqueio_permissao('019.18') ?>
                        <button type="button" class="btn btn-outline-primary" <?= $semSeparar ?: 'data-toggle="modal" data-target="#modalSepProdutos" data-id="' . esc($registro->codigo) . '"' ?>>
                            <i class="fas fa-boxes mr-1"></i> Separar produtos
                        </button>
                    <?php endif ?>
                    <?php if ($ver && in_array($registro->situacao, ['AI', 'AP', 'FP'], true) && !$ehContrato): ?>
                        <?php /* Faturar (019.16): gera a nota de saída do pedido (general/sales/utils/faturar_pedido.js) */ ?>
                        <button type="button" class="btn btn-primary" data-acao="faturar" <?= bloqueio_permissao('019.16') ?>><i class="fas fa-file-invoice mr-1"></i> Faturar</button>
                    <?php endif ?>
                    <?php if ($aberto): ?>
                        <a href="<?= base_url('sales/details/' . $registro->codigo) ?>" class="btn btn-outline-primary" <?= bloqueio_permissao('017.06') ?>><i class="fas fa-pen mr-1"></i> Editar</a>
                        <button type="button" class="btn btn-success" data-acao="aprovar" <?= bloqueio_permissao('017.11') ?>><i class="fas fa-check mr-1"></i> <?= $ehContrato ? 'Finalizar (converter em pedido)' : 'Finalizar (virar pedido)' ?></button>
                        <?php if (!$ehContrato): ?>
                            <?php /* Finalizar e faturar (017.11 + 019.16): finaliza e abre a janela de faturar (faturamento de saída, etapa 3) */ ?>
                            <button type="button" class="btn btn-primary" data-acao="finalizar_faturar" <?= bloqueio_permissao(['017.11', '019.16']) ?>><i class="fas fa-file-invoice mr-1"></i> Finalizar e faturar</button>
                        <?php endif ?>
                    <?php endif ?>
                <?php else: ?>
                    <a href="<?= $novo ? base_url($ehContrato ? 'general/sales_contracts' : ($ehOs ? 'general/work_orders' : 'general/quotes')) : base_url('sales/details_view/' . $venda->codigo) ?>" class="btn btn-light border" id="cancelar_btn">
                        <i class="fas fa-times mr-1"></i> Cancelar
                    </a>
                    <button type="button" id="salvar_btn" class="btn <?= $tecnico || $soDadosGerais || !has_permission('017.11') ? 'btn-primary' : 'btn-outline-primary' ?>">
                        <i class="fas fa-save mr-1"></i> Salvar
                    </button>
                    <?php // como no aplicativo: sem 017.11 o botão não aparece ?>
                    <?php if (!$tecnico && !$soDadosGerais && has_permission('017.11')): ?>
                        <button type="button" id="salvar_finalizar_btn" class="btn btn-primary">
                            <i class="fas fa-check mr-1"></i> Salvar e finalizar
                        </button>
                        <?php if (!$ehContrato): ?>
                            <?php // Salvar, finalizar e faturar (019.16): some sem a 017.11 como o "Salvar e finalizar"; sem a 019.16 mostra o aviso ?>
                            <button type="button" id="salvar_faturar_btn" class="btn btn-primary" <?= bloqueio_permissao('019.16') ?>>
                                <i class="fas fa-file-invoice mr-1"></i> Salvar, finalizar e faturar
                            </button>
                        <?php endif ?>
                    <?php endif ?>
                <?php endif ?>
            </div>
        </form>

        <!-- Lightbox das fotos -->
        <div id="lightbox" style="display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.8); justify-content: center; align-items: center; z-index: 99999;">
            <div style="position: relative;">
                <button type="button" id="close-lightbox" aria-label="Fechar" style="position: absolute; top: 10px; right: 10px; background: rgba(0, 0, 0, 0.5); border: none; font-size: 1.5625rem; color: white; border-radius: 50%; width: 35px; height: 35px; display: flex; align-items: center; justify-content: center;"><i class="bi bi-x"></i></button>
                <img id="lightbox-img" src="" alt="Foto ampliada" style="max-width: 95vw; max-height: 95vh; border: 5px solid white; display: block;">
            </div>
        </div>
    </div>
</div>

<!-- Empresas -->
<div class="modal fade" id="modal-empresa" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Empresas</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-empresa" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasía</th>
                            <th>CPF/CNPJ</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Alterar Cliente -->
<div class="modal fade" id="modal-edit_cliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel"
    aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Alteração de Clientes </h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cliente_codigo">Código do Cliente</label>
                            <div class="input-group">
                                <input type="text" class="form-control" id="cliente_codigo" name="cliente_codigo" readonly>
                            </div>
                        </div>

                    </div>

                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_f" type="radio" name="cliente_tipo" value="F" required
                                    <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_f">Físico</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" id="tipo_j" type="radio" name="cliente_tipo" value="J" checked
                                    required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <label class="form-check-label" for="tipo_j">Jurídico</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-2">&nbsp;</div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" type="radio" name="cliente_ativo" id="ativo" value="S">
                                <label class="form-check-label" for="ativo">Ativo</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-1">
                        <div class="form-group">
                            <label for="codigo">&nbsp;</label>
                            <div class="form-check">
                                <input class="form-check-input" type="radio" name="cliente_ativo" id="inativo" value="N">
                                <label class="form-check-label" for="inativo">Inativo</label>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="doc">Documento <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="doc" name="cliente_doc" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="nome">Nome <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="nome" name="cliente_nome" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="apelido">Apelido</label>
                            <input type="text" class="form-control" id="apelido" name="cliente_apelido" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="telefone">Telefone <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="telefone" name="cliente_telefone" value="" required
                                data-inputmask="'mask': ['(99) 9999-9999', '(99) 99999-9999']" data-mask
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="email">E-Mail <span class="text-danger font-weight-bold">*</span></label>
                            <input type="email" class="form-control" id="email" name="cliente_email" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="rg">RG</label>
                            <input type="text" class="form-control" id="rg" name="cliente_rg" value="" <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cep">CEP <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cep" name="cliente_cep" value=""
                                required data-inputmask='"mask": "99999-999"'
                                data-mask <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-6">
                        <div class="form-group">
                            <label for="logradouro">Logradouro <span
                                    class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="logradouro" name="cliente_endereco" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cliente_numero">Número <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cliente_numero" name="cliente_numero" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="cliente_complemento">Complemento</label>
                            <input type="text" class="form-control" id="cliente_complemento" name="cliente_complemento" value=""
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="bairro">Bairro <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="bairro" name="cliente_bairro" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-5">
                        <div class="form-group">
                            <label for="cidade">Cidade <span class="text-danger font-weight-bold">*</span></label>
                            <input type="text" class="form-control" id="cidade" name="cliente_cidade" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                    <div class="col-sm-2">
                        <div class="form-group">
                            <label for="estado">Estado <span class="text-danger font-weight-bold">*</span></label>
                            <select id="estado" name="cliente_estado" class="form-control" required <?= ($method == "view") ? 'disabled' : '' ?>>
                                <option value="">Selecione</option>
                                <?php foreach ($estados as $sigla => $nome): ?>
                                    <option value="<?= $sigla ?>"><?= $nome ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                    </div>
                    <div class="col-sm-5" hidden>
                        <div class="form-group">
                            <label for="cidade">Código IBGE</label>
                            <input type="text" class="form-control" id="cod_cidade_ibge" name="cliente_codibge" value="" required
                                <?= ($method == "view") ? 'disabled' : '' ?>>
                        </div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="submit" class="btn btn-primary" id="editClie_btn">Salvar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Vendedor -->
<div class="modal fade" id="modal-vendedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Vendedor</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-vendedor" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Nome</th>
                            <th>Apelido</th>
                            <th>Cidade</th>
                            <th>Estado</th>
                            <th>Tipo</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Setor de estoque -->
<div class="modal fade" id="modal-setEstoque" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <input type="hidden" name="sales_id" id="sale_id" value="">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="overlay d-none">
                <i class="fas fa-3x fa-sync fa-spin"></i>
            </div>
            <div class="modal-header">
                <h5 class="modal-title"></h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-dt_setEstoque" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Filial</th>
                            <th>Descrição</th>
                            <th>Data Cadastro</th>
                            <th>Ativo</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Centro de custo -->
<div class="modal fade" id="modal-centro_custo" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Centro de custo</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-centro_custo" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Ativo</th>
                            <th>Data de cadastro</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Tipo pedido -->
<div class="modal fade" id="modal-tipo_pedido" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Tipo de pedido</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-tipo_pedido" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descricao</th>
                            <th>Ativo</th>
                            <th>Compras</th>
                            <th>Vendas</th>
                            <th>Data de cadastro</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Produto -->
<div class="modal fade" id="modal-produto" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true" data-aviso-unitario="<?= esc(aviso_permissao('017.61'), 'attr') ?>" data-aviso-tabela="<?= esc(aviso_permissao('017.36'), 'attr') ?>" data-aviso-unidade="<?= esc(aviso_permissao('017.65'), 'attr') ?>">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Produto</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-12">
                        <div class="form-group has-error">
                            <label for="tabela_ref">Tabela de Preços</label>
                            <div class="row">
                                <div class="col-sm-2" hidden>
                                    <div class="input-group">
                                        <input type="text" id="m_tabela" class="form-control" value="<?= (isset($venda->tabela)) ? $venda->tabela->codigo : '' ?>">
                                        <div id="m_tabela_spin" class="input-group-append" style="display:none">
                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-sm-12">
                                    <div class="input-group">
                                        <span class="form-control span_input" id="tabela_ref"><?= (isset($venda->tabela)) ? $venda->tabela->descricao : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="m_tabela_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="m_tabela_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <label for="m_produto">Produto</label>
                            <div class="row">
                                <div class="col-sm-12">
                                    <div class="input-group">
                                        <input type="text" id="produto_id" class="form-control">
                                        <div class="input-group-append">
                                            <button type="button" id="produto_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="produto_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_quantidade">Quantidade</label>
                            <input type="text" class="form-control modalProdutoInput" id="m_quantidade" name="m_quantidade" placeholder="Quantidade" min="1">
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_unidade">Unidade</label>
                            <select class="form-control" id="m_unidade" disabled></select>
                            <small class="ajuda d-block" id="m_unidade_ajuda"></small>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_preco">Preço</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_preco" name="m_preco" placeholder="Preço">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_per_desc">% de desc</label>
                            <div class="input-group">
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_per_desc" name="m_per_desc" placeholder="% de desconto">
                                <div class="input-group-prepend">
                                    <span class="input-group-text">%</span>
                                </div>
                            </div>
                            <span class="per_desc_max"></span>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_desconto">Desc. Unit.</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_desconto" name="m_desconto" placeholder="Desconto">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_total">Total</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_total" name="m_total" placeholder="Total" readonly>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-2">
                        <img id="produto_img" src="" width="100%">
                    </div>
                    <div class="col-sm-10">
                        <p id="produto_ref"></p>
                        <p id="preco_ref"></p>
                        <!-- Preço para o cliente: de onde veio, mínimo e desconto máximo (preco_venda.js) -->
                        <div id="preco_origem"></div>
                        <div id="preco_alerta" class="alert alert-danger py-2 px-3 small mb-2" role="alert" style="display:none"></div>
                        <p id="estoque_real_ref"></p>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <input type="hidden" id="position">
                <button type="button" id="btnProdutoAdd" class="btn btn-primary">Adicionar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Produto Impostos -->
<div class="modal fade" id="modal-impostos" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Impostos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">

                <!-- Tributos Federais -->
                <div class="card">
                    <div class="card-header">
                        Tributos Federais
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de IPI</label>
                                    <span id="m_base_ipi"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de IPI</label>
                                    <span id="m_valor_ipi"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Regra PIS / CONFINS</label>
                                    <span id="m_regra_pis_cofins"></span>
                                </div>
                            </div>

                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de PIS</label>
                                    <span id="m_aliquota_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de PIS</label>
                                    <span id="m_incidencia_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de PIS</label>
                                    <span id="m_base_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de PIS</label>
                                    <span id="m_valor_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>CST PIS</label>
                                    <span id="m_cst_pis"></span>
                                </div>
                            </div>


                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de COFINS</label>
                                    <span id="m_aliquota_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de COFINS</label>
                                    <span id="m_incidencia_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de COFINS</label>
                                    <span id="m_base_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de COFINS</label>
                                    <span id="m_valor_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>CST COFINS</label>
                                    <span id="m_cst_cofins"></span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Tributos Estaduais -->
                <div class="card">
                    <div class="card-header">
                        Tributos Estaduais
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Regra ICMS</label>
                                    <span id="m_regra_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de ICMS</label>
                                    <span id="m_aliquota_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de ICMS</label>
                                    <span id="m_incidencia_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de ICMS</label>
                                    <span id="m_base_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de ICMS</label>
                                    <span id="m_valor_icms"></span>
                                </div>
                            </div>

                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de ICMS Subtração</label>
                                    <span id="m_aliquota_icms_subtracao"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de ICMS Subtração</label>
                                    <span id="m_incidencia_icms_subtracao"></span>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de ICMS ST</label>
                                    <span id="m_aliquota_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de ICMS ST</label>
                                    <span id="m_incidencia_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Margem de ICMS ST</label>
                                    <span id="m_margem_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Pauta de ICMS ST</label>
                                    <span id="m_pauta_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de ICMS ST</label>
                                    <span id="m_base_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de ICMS ST</label>
                                    <span id="m_valor_icmsst"></span>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Regra FCP</label>
                                    <span id="m_regra_fcp"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de FCP</label>
                                    <span id="m_aliquota_fcp"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de FCP</label>
                                    <span id="m_base_fcp"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de FCP</label>
                                    <span id="m_valor_fcp"></span>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label>Alíquota de DIFAL</label>
                                    <span id="m_aliquota_difal"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label>Base de DIFAL</label>
                                    <span id="m_base_difal"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label>Valor de DIFAL</label>
                                    <span id="m_valor_difal"></span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>


            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Padronizado -->
<div class="modal fade" id="modal-padronizado" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Padronizado</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <!-- <div class="row">
                    <div class="col-sm-12">
                        <div class="form-group has-error">
                            <label for="tabela_ref">Tabela de Preços</label>
                            <div class="row">
                                <div class="col-sm-2">
                                    <div class="input-group">
                                        <input type="text" id="mp_tabela" class="form-control" value="<?= (isset($venda->tabela)) ? $venda->tabela->codigo : '' ?>">
                                        <div id="mp_tabela_spin" class="input-group-append" style="display:none">
                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-sm-10">
                                    <div class="input-group">
                                        <span class="form-control span_input" id="mp_tabela_ref"><?= (isset($venda->tabela)) ? $venda->tabela->descricao : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="mp_tabela_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="mp_tabela_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                </div> -->

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <label for="mp_padronizado">Padronizado</label>
                            <div class="row">
                                <div class="col-sm-12">
                                    <div class="input-group">
                                        <input type="text" id="padronizado_id" class="form-control">
                                        <div class="input-group-append">
                                            <button type="button" id="padronizado_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                    <div id="padronizado_spin" class="input-group-append" style="display:none">
                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                    </div>
                                </div>
                            </div>
                            <p id="padronizado_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="mp_quantidade">Quantidade</label>
                            <input type="text" class="form-control modalPadronizadoInput decimalQtdeVendas" id="mp_quantidade" name="mp_quantidade" placeholder="Quantidade" min="1">
                        </div>
                    </div>
                </div>

                <!-- <div class="row">
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_preco">Preço</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_preco" name="mp_preco" placeholder="Preço">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_per_desc">% de desc</label>
                            <div class="input-group">
                            <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_per_desc" name="mp_per_desc" placeholder="% de desconto">
                                <div class="input-group-prepend">
                                    <span class="input-group-text">%</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_desconto">Desconto</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_desconto" name="mp_desconto" placeholder="Desconto">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_total">Total</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_total" name="mp_total" placeholder="Total" readonly>
                            </div>
                        </div>
                    </div>
                </div> -->

                <div class="row">
                    <div class="col-sm-12">
                        <p id="padronizado_ref"></p>
                        <p id="mp_preco_ref"></p>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" id="btnPadronizadoAdd" class="btn btn-primary">Adicionar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Servico -->
<div class="modal fade" id="modal-servico" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-lg" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Serviço</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <label for="m_servico">Serviço</label>
                            <div class="input-group">
                                <input type="text" id="servico_id" class="form-control">
                                <div class="input-group-append">
                                    <button type="button" id="servico_btn" class="btn btn-default">
                                        <i class="fa fa-search"></i>
                                    </button>
                                </div>
                            </div>
                            <p id="servico_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_qtd">Quantidade</label>
                            <input type="text" class="form-control modalProdutoInput decimalQtdeVendas" id="m_servico_qtd" placeholder="Quantidade">
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_preco">Preço</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_servico_preco" placeholder="Preço">
                            </div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_per_desc">% de desc</label>
                            <div class="input-group">
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_servico_per_desc" placeholder="% de desconto">
                                <div class="input-group-prepend">
                                    <span class="input-group-text">%</span>
                                </div>
                            </div>
                            <span class="per_desc_max"></span>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_desconto">Desconto</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_servico_desconto" placeholder="Desconto">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_total">Total</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_servico_total" placeholder="Total" readonly>
                            </div>
                        </div>
                    </div>
                </div>

                <p id="servico_ref"></p>
                <p id="servico_preco_ref"></p>
            </div>
            <div class="modal-footer">
                <button type="button" id="btnServicoAdd" class="btn btn-primary">Adicionar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Produtos/Serviços das ultimas compras -->
<div class="modal fade" id="modal-produtos_servicos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modal_title-produtos_servicos">Produtos comprados pelo cliente</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-produtos_servicos" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Pedido</th>
                            <th>Data</th>
                            <th>Quantidade</th>
                        </tr>
                    </thead>
                    <tbody></tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Tabela de preços -->
<div class="modal fade" id="modal-tabela_precos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Tabela de preços</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-tabela_precos" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Padrão</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Marketplace Intermediador -->
<div class="modal fade" id="modal-marketplace" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Intermediador/Marketplace</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-marketplace" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasía</th>
                            <th>Tipo</th>
                            <th>Para o consumo</th>
                            <th>Contribuinte</th>
                            <th>Ativo</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Intermediador de pagamento -->
<div class="modal fade" id="modal-inter_pagamento" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Intermediador de pagamento</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-inter_pagamento" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasía</th>
                            <th>Tipo</th>
                            <th>Para o consumo</th>
                            <th>Contribuinte</th>
                            <th>Ativo</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Transportadora -->
<div class="modal fade" id="modal-transportadora" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Transportadora</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-transportadora" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Razão social</th>
                            <th>Nome fantasía</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Forma de pagamento -->
<div class="modal fade" id="modal-forma_pagamento" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Forma de pagamento</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-forma_pagamento" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Descrição</th>
                            <th>Prazo médio</th>
                            <th>Acréscimo</th>
                            <th>Desconto</th>
                            <th>Desc. máximo</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Add Produtos -->
<div class="modal fade" id="modalAddProduct" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Produtos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="alert alert-info py-2 px-3 mb-2 small">
                    <i class="fas fa-info-circle mr-1"></i> Busca por código, descrição, código de barras, código interno ou marca. Para busca exata, digite o código seguido de caractere especial (ex: <code>10.</code> ou <code>10#</code>).
                </div>
                <table id="datatable-add_product" class="table table-hover table-striped align-middle" style="cursor:pointer; width: 100%;">
                    <thead>
                        <tr>
                            <th style="width: 50px;">Foto</th>
                            <th style="width: 80px;">Cód.</th>
                            <th>Descrição</th>
                            <th>Marca</th>
                            <th style="width: 90px;">Estoque</th>
                            <th style="width: 100px;">Preço</th>
                            <th style="width: 90px;">Fracionável</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Add Padronizados -->
<div class="modal fade" id="modalAddPadronizado" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Padronizado</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-add_padronizado" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Preço</th>
                        </tr>
                    </thead>
                    <tbody></tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Add Servicos -->
<div class="modal fade" id="modalAddServico" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Serviço</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-add_servico" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Grade</th>
                            <th>Preço</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- <script type="module" src='/dist/js/pages/sales_new.js?v=0.1'></script> -->

<?php if ($ver): ?>
    <script type="application/json" id="dados_visualizacao"><?= json_encode([
        'codigo' => $registro->codigo, 'tela' => $tela, 'tipo' => (string) $registro->tipo, 'entidade' => $registro->entidade, 'filial' => $registro->filial ?? 0,
        'cliente_email' => $registro->cliente_email ?? '', 'lista' => $rotaLista,
    ], JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE) ?></script>
    <?php if ($aprovado): ?>
        <?= $this->include('includes/modals/separacao_pedido') ?>
    <?php endif ?>
<?php endif ?>

<script>
    window.userId = <?= json_encode(session('user_data')['id'] ?? null) ?>;
    window.getSalesRedirectUrl = function(subpath) {
        subpath = (subpath !== undefined && subpath !== null ? String(subpath) : 'general/sales').replace(/^\/+/, '');
        var origin = window.location.origin;
        var pathname = window.location.pathname || '';
        var match = pathname.match(/^(.*?)(?:\/general)?\/sales(?:\/|$)/i);
        if (match && typeof match[1] === 'string') {
            var prefix = match[1].replace(/\/+$/, '');
            return origin + (prefix ? prefix : '') + (subpath ? '/' + subpath : '');
        }
        var segments = pathname.replace(/^\/+|\/+$/g, '').split('/');
        var systemRoutes = ['sales', 'general', 'auth', 'admin', 'financial', 'purchase', 'products', 'dashboard', 'ppcp', 'param'];
        if (segments.length > 0 && segments[0] && systemRoutes.indexOf(segments[0].toLowerCase()) === -1) {
            return origin + '/' + segments[0] + (subpath ? '/' + subpath : '');
        }
        return origin + (subpath ? '/' + subpath : '');
    };
    window.salesRedirectUrl = window.getSalesRedirectUrl('general/sales');
    window.salesWorkOrderRedirectUrl = window.getSalesRedirectUrl('general/sales/work_order');
    window.appBaseUrl = window.getSalesRedirectUrl('').replace(/\/+$/, '') + '/';
</script>
<?= $this->endSection() ?>