<?php
/**
 * Monitor interno da CBS (Auth::monitorCbs), aberto pelo botão "Monitor da CBS" na escolha da empresa do Acesso restrito:
 * a saúde da integração com a Apuração Assistida da CBS em todas as empresas atendidas pela API central, só com dados
 * técnicos (sem valores). Página própria, fora do login das empresas (sem menu nem módulo), no visual das telas
 * (telas.css + telas_nova.css). Os dados vêm de auth/restrito/monitor_cbs/carregar (dist/js/pages/monitor_cbs.js).
 * Decisões e contrato da API: api/docs/fiscal/monitor_cbs.md.
 */
$versaoJs = @filemtime(FCPATH . 'dist/js/pages/monitor_cbs.js');
$versaoCss = @filemtime(FCPATH . 'dist/css/monitor_cbs.css');
$situacoes = [
    'ACAO_XKEY' => ['Ação da MaestriaTech', 'fa-tools'],
    'ACAO_CLIENTE' => ['Ação do cliente', 'fa-user-clock'],
    'OK' => ['OK', 'fa-check-circle'],
    'NAO_USA' => ['Não usa', 'fa-minus-circle'],
    'NAO_MONITORADA' => ['Não monitorada', 'fa-server'],
    'ERRO' => ['Erro', 'fa-exclamation-triangle'],
];
?>
<!doctype html>
<html lang="pt-br" style="font-size:<?= tamanho_fonte_percentual() ?>%">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#1e1d3f">
    <?= $this->include('includes/tema_escuro') ?>
    <link rel="icon" href="<?= base_url('maestriatech-icone.png') ?>">
    <title>Monitor da CBS · Maestria ERP</title>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Poppins:400,500,600&display=swap">
    <link rel="stylesheet" href="<?= base_url('plugins/fontawesome-free/css/all.min.css') ?>">
    <link rel="stylesheet" href="<?= base_url('dist/css/adminlte.min.css') ?>">
    <link rel="stylesheet" href="<?= base_url('dist/css/telas.css') ?>?<?= @filemtime(FCPATH . 'dist/css/telas.css') ?>">
    <link rel="stylesheet" href="<?= base_url('dist/css/telas_nova.css') ?>?<?= @filemtime(FCPATH . 'dist/css/telas_nova.css') ?>">
    <link rel="stylesheet" href="<?= base_url('dist/css/monitor_cbs.css') ?>?<?= $versaoCss ?>">
</head>
<body class="tela-nova mcb-pagina">

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Monitor da CBS</h1>
                <p>Integração com a Apuração Assistida da CBS em todas as empresas<?php if ($usuario !== '') : ?> · acesso restrito como <strong><?= esc($usuario) ?></strong><?php endif ?></p>
            </div>
            <div class="tela-acoes">
                <a class="btn btn-outline-secondary" href="<?= base_url('auth') ?>">
                    <i class="fas fa-arrow-left mr-1" aria-hidden="true"></i> Escolha da empresa
                </a>
                <div class="btn-group tn-exportar">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="mcbExportar" disabled>
                        <i class="fas fa-file-export mr-1" aria-hidden="true"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item mcb-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2" aria-hidden="true"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item mcb-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2" aria-hidden="true"></i>CSV</a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary" id="mcbAtualizar" title="Lê de novo todas as empresas, sem usar o resultado guardado (pode levar alguns minutos)">
                    <i class="fas fa-sync-alt mr-1" aria-hidden="true"></i> Atualizar
                </button>
            </div>
        </header>
    </div>
</div>

<div class="content tela" id="mcbTela"
     data-url-entrar="<?= esc(base_url('auth/restrito/monitor_cbs/entrar'), 'attr') ?>"
     data-url-carregar="<?= esc(base_url('auth/restrito/monitor_cbs/carregar'), 'attr') ?>"
     data-url-exportar="<?= esc(base_url('auth/restrito/monitor_cbs/exportar'), 'attr') ?>"
     data-url-empresa="<?= esc(base_url('auth/restrito/empresa'), 'attr') ?>"
     data-url-restrito="<?= esc(base_url('auth/restrito'), 'attr') ?>"
     data-tem-chave="<?= $tem_chave ? '1' : '0' ?>"
     data-escolha-ativa="<?= $escolha_ativa ? '1' : '0' ?>"
     data-empresas-escolha="<?= esc(json_encode(array_values($empresas_escolha)), 'attr') ?>">
    <div class="container-fluid">

        <p class="mcb-gerado" id="mcbGerado" aria-live="polite">Carregando…</p>
        <div class="mcb-aviso mcb-aviso-erro" id="mcbErro" role="alert" hidden></div>
        <div id="mcbInstabilidade" role="alert" hidden></div>

        <!-- Resumo: cada quadro filtra a lista pela situação (clique de novo para tirar o filtro) -->
        <section class="mcb-resumo" id="mcbResumo" aria-label="Resumo por situação">
            <?php foreach ($situacoes as $codigo => [$rotulo, $icone]) : ?>
                <button type="button" class="mcb-quadro mcb-sit-<?= strtolower($codigo) ?>" data-situacao="<?= $codigo ?>" aria-pressed="false">
                    <i class="fas <?= $icone ?>" aria-hidden="true"></i>
                    <strong data-total>–</strong>
                    <span><?= $rotulo ?></span>
                </button>
            <?php endforeach ?>
        </section>

        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="mcbFiltros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="mcbBusca">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="mcbBusca" class="form-control" autocomplete="off" spellcheck="false" placeholder="Nome ou CNPJ da empresa">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="mcbMostrar">Mostrar</label>
                        <!-- "Não usa" fica escondida por padrão; "Todas" mostra -->
                        <select id="mcbMostrar" class="form-control" data-segmentos>
                            <option value="" selected>Em uso</option>
                            <option value="ACAO" title="Ação da MaestriaTech, ação do cliente e erro">Com ação</option>
                            <option value="TODAS">Todas</option>
                            <option value="SEM_CONTRATO" title="Empresas com alguma raiz de CNPJ sem contrato da Apuração assistida">Sem contrato</option>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="mcbContagem" aria-live="polite"></div>
                    <div class="filtro-botoes">
                        <button type="button" class="btn btn-outline-secondary" id="mcbLimpar"><i class="fas fa-eraser mr-1" aria-hidden="true"></i> Limpar</button>
                    </div>
                </form>
            </div>
        </section>

        <section aria-labelledby="mcbTituloLista">
            <h2 class="mcb-titulo-secao" id="mcbTituloLista">Empresas</h2>
            <ul class="mcb-lista" id="mcbLista" aria-label="Empresas monitoradas"></ul>
            <p class="mcb-vazia" id="mcbVazia" hidden>Nenhuma empresa com esses filtros.</p>
        </section>

        <section class="card mcb-formatos" id="mcbFormatos" aria-labelledby="mcbTituloFormatos" hidden>
            <div class="card-body">
                <h2 class="mcb-titulo-secao" id="mcbTituloFormatos"><i class="fas fa-code-branch mr-1" aria-hidden="true"></i> Formatos novos da Receita</h2>
                <p class="ajuda">Respostas da Receita com campos ou estruturas que a integração ainda não conhece. Precisam de ajuste pela MaestriaTech.</p>
                <div class="mcb-tabela-rolagem">
                    <table class="table grid-padrao mcb-tabela">
                        <thead><tr><th>API</th><th>Caminho</th><th class="text-right">Empresas</th><th>Primeira vez</th><th>Última vez</th></tr></thead>
                        <tbody id="mcbFormatosCorpo"></tbody>
                    </table>
                </div>
            </div>
        </section>
    </div>
</div>

<!-- "Entrar na empresa": o mesmo POST da escolha da empresa do Acesso restrito -->
<form method="post" action="<?= base_url('auth/restrito/empresa') ?>" id="mcbFormEntrar" hidden>
    <?= csrf_field() ?>
    <input type="hidden" name="cnpj" id="mcbEntrarCnpj">
</form>

<script src="<?= base_url('plugins/jquery/jquery.min.js') ?>"></script>
<script src="<?= base_url('plugins/bootstrap/js/bootstrap.bundle.min.js') ?>"></script>
<script src="<?= base_url('dist/js/helpers/segmentos.js') ?>?<?= @filemtime(FCPATH . 'dist/js/helpers/segmentos.js') ?>" type="module"></script>
<script src="<?= base_url('dist/js/pages/monitor_cbs.js') ?>?<?= $versaoJs ?>" type="module"></script>
</body>
</html>
