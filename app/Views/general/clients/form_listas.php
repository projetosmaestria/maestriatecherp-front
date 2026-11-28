<?php
/*
 * Listas vinculadas ao cliente que só existiam no desktop (CADCLIENTES.pas): sócios, avalistas, especialidades,
 * descontos por produto, inscrições adicionais e transação/série por empresa. Cards recolhíveis dentro de
 * .secoes-recolhiveis do form.php; os itens são desenhados por public/dist/js/general/clients/form/listas.js.
 * Avalistas exigem 001.23 e descontos 001.12 (avisos data-aviso-avalistas/-descontos na .tela).
 */
$leituraListas = ($method ?? '') == 'view';
$bloqueioListas = $leituraListas ? 'disabled' : '';
/** Cabeçalho do card recolhível com a contagem de itens. */
$cabecalhoLista = function (string $id, string $titulo, string $dica) {
    return '<div class="card-header"><a data-toggle="collapse" href="#' . $id . '" role="button" aria-expanded="false" aria-controls="' . $id . '">'
        . '<span>' . $titulo . ' <span class="badge badge-light border d-none" id="' . $id . '_qtd"></span> <small class="d-none d-md-inline">· ' . $dica . '</small></span>'
        . '<i class="fas fa-angle-down"></i></a></div>';
};
?>
<div id="listas_cliente">
    <input type="hidden" id="listas_alteradas" value="0">

    <!-- Sócios (cli_socios) e escritório/contador, restrições e número da consulta (cad_clie) -->
    <div class="card">
        <?= $cabecalhoLista('secao_socios', 'Sócios', 'quadro societário, escritório/contador e restrições') ?>
        <div id="secao_socios" class="collapse">
            <div class="card-body pb-1">
                <div class="row">
                    <div class="col-12 col-md-5"><div class="form-group">
                        <label for="socios_contabil">Escritório / contador</label>
                        <input type="text" class="form-control" id="socios_contabil" maxlength="50" autocomplete="off" <?= $bloqueioListas ?>>
                    </div></div>
                    <div class="col-6 col-md-3"><div class="form-group">
                        <label for="socios_contabil_tel">Telefone do escritório</label>
                        <input type="text" class="form-control campo-telefone" id="socios_contabil_tel" maxlength="15" inputmode="tel" autocomplete="off" <?= $bloqueioListas ?>>
                    </div></div>
                    <div class="col-6 col-md-2"><div class="form-group">
                        <label for="socios_restricoes">Com restrições</label>
                        <select class="form-control" id="socios_restricoes" <?= $bloqueioListas ?>><option value="N">Não</option><option value="S">Sim</option></select>
                    </div></div>
                    <div class="col-12 col-md-2"><div class="form-group">
                        <label for="socios_num_consulta">Nº da consulta</label>
                        <input type="text" class="form-control" id="socios_num_consulta" maxlength="10" inputmode="numeric" autocomplete="off" <?= $bloqueioListas ?>>
                    </div></div>
                </div>
                <p class="text-muted mb-2" id="socios_vazio">Nenhum sócio cadastrado.</p>
                <div id="lista_socios"></div>
                <p class="ajuda mb-2" id="socios_soma"></p>
                <?php if (!$leituraListas): ?>
                    <button type="button" class="btn btn-sm btn-outline-secondary mb-3" id="btn_add_socio"><i class="fas fa-plus mr-1"></i> Adicionar sócio</button>
                <?php endif ?>
            </div>
        </div>
    </div>

    <!-- Avalistas (cli_aval) -->
    <div class="card">
        <?= $cabecalhoLista('secao_avalistas', 'Avalistas', 'quem garante as compras do cliente') ?>
        <div id="secao_avalistas" class="collapse">
            <div class="card-body pb-1">
                <p class="text-muted mb-2" id="avalistas_vazio">Nenhum avalista cadastrado.</p>
                <div id="lista_avalistas"></div>
                <?php if (!$leituraListas): ?>
                    <button type="button" class="btn btn-sm btn-outline-secondary mb-2" id="btn_add_avalista"><i class="fas fa-plus mr-1"></i> Adicionar avalista</button>
                    <p class="ajuda">Incluir, alterar ou remover avalistas exige a permissão Avalistas (001.23).</p>
                <?php endif ?>
            </div>
        </div>
    </div>

    <!-- Especialidades (cliente_especialidade) -->
    <div class="card">
        <?= $cabecalhoLista('secao_especialidades', 'Especialidades', 'áreas de interesse do cliente') ?>
        <div id="secao_especialidades" class="collapse">
            <div class="card-body pb-1">
                <div class="d-flex flex-wrap align-items-center mb-2" id="lista_especialidades" style="gap:.4rem"></div>
                <p class="text-muted mb-2" id="especialidades_vazio">Nenhuma especialidade.</p>
                <?php if (!$leituraListas): ?>
                    <div class="input-group input-group-sm mb-3" style="max-width:420px">
                        <select class="form-control form-control-sm" id="incluir_especialidade" aria-label="Incluir especialidade"><option value="">Incluir especialidade…</option></select>
                        <div class="input-group-append"><button type="button" class="btn btn-outline-primary" id="btn_add_especialidade" title="Incluir"><i class="fas fa-plus"></i></button></div>
                    </div>
                <?php endif ?>
            </div>
        </div>
    </div>

    <!-- Descontos especiais por produto (desc_prod) -->
    <div class="card">
        <?= $cabecalhoLista('secao_descontos', 'Descontos por produto', 'desconto especial do cliente em produtos') ?>
        <div id="secao_descontos" class="collapse">
            <div class="card-body pb-1">
                <p class="text-muted mb-2" id="descontos_vazio">Nenhum desconto especial.</p>
                <div id="lista_descontos"></div>
                <?php if (!$leituraListas): ?>
                    <button type="button" class="btn btn-sm btn-outline-secondary mb-2" id="btn_add_desconto"><i class="fas fa-plus mr-1"></i> Adicionar produto</button>
                    <p class="ajuda">Um desconto por produto, maior que 0 e até 100%. Incluir, alterar ou remover exige a permissão Descontos especiais para produtos (001.12).</p>
                <?php endif ?>
            </div>
        </div>
    </div>

    <!-- Inscrições estaduais (multiplas_inscricoes) e municipais (inscricoes_cmc) adicionais -->
    <div class="card">
        <?= $cabecalhoLista('secao_inscricoes', 'Inscrições estaduais e municipais adicionais', 'quando o cliente tem inscrição em mais de um estado ou município') ?>
        <div id="secao_inscricoes" class="collapse">
            <div class="card-body pb-1">
                <div class="row">
                    <div class="col-12 col-lg-6 mb-3">
                        <label class="d-block">Inscrições estaduais</label>
                        <p class="text-muted mb-2" id="ies_vazio">Nenhuma inscrição estadual adicional.</p>
                        <div id="lista_ies"></div>
                        <?php if (!$leituraListas): ?>
                            <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_add_ie"><i class="fas fa-plus mr-1"></i> Adicionar inscrição estadual</button>
                            <div class="ajuda">Uma inscrição ativa por UF; o número é conferido pela regra da UF.</div>
                        <?php endif ?>
                    </div>
                    <div class="col-12 col-lg-6 mb-3">
                        <label class="d-block">Inscrições municipais</label>
                        <p class="text-muted mb-2" id="cmcs_vazio">Nenhuma inscrição municipal adicional.</p>
                        <div id="lista_cmcs"></div>
                        <?php if (!$leituraListas): ?>
                            <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_add_cmc"><i class="fas fa-plus mr-1"></i> Adicionar inscrição municipal</button>
                        <?php endif ?>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Transação e série por empresa (principal.cliente_transacoes_series) -->
    <div class="card">
        <?= $cabecalhoLista('secao_transacoes', 'Transação e série por empresa', 'transação e série usadas nas vendas deste cliente') ?>
        <div id="secao_transacoes" class="collapse">
            <div class="card-body pb-1">
                <p class="text-muted mb-2" id="transacoes_vazio">Nenhuma transação vinculada.</p>
                <div id="lista_transacoes"></div>
                <p class="ajuda d-none" id="transacoes_outras"></p>
                <?php if (!$leituraListas): ?>
                    <div class="row">
                        <div class="col-12 col-md-4"><div class="form-group mb-2">
                            <label for="trans_empresa" class="small mb-0">Empresa</label>
                            <select class="form-control form-control-sm" id="trans_empresa"><option value="">Escolha…</option></select>
                        </div></div>
                        <div class="col-12 col-md-4"><div class="form-group mb-2">
                            <label for="trans_transacao" class="small mb-0">Transação</label>
                            <select class="form-control form-control-sm" id="trans_transacao" disabled><option value="">Escolha a empresa</option></select>
                        </div></div>
                        <div class="col-8 col-md-3"><div class="form-group mb-2">
                            <label for="trans_serie" class="small mb-0">Série</label>
                            <select class="form-control form-control-sm" id="trans_serie" disabled><option value="">Escolha a transação</option></select>
                        </div></div>
                        <div class="col-4 col-md-1 d-flex align-items-end">
                            <button type="button" class="btn btn-sm btn-outline-primary mb-2 w-100" id="btn_add_transacao" title="Incluir"><i class="fas fa-plus"></i></button>
                        </div>
                    </div>
                    <p class="ajuda">Só aparecem as empresas liberadas para você e as transações ativas com séries da própria empresa.</p>
                <?php endif ?>
            </div>
        </div>
    </div>
</div>
