<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Parâmetros do sistema</h1>
                <small class="text-muted">Os mesmos parâmetros do SAX desktop: alterar aqui vale também lá.</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-parametros-do-sistema', 'os parâmetros do sistema') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela"
    <?= bloqueio_permissao($permissoes['sistema'], 'data-aviso-sistema') ?>
    <?= bloqueio_permissao($permissoes['empresa'], 'data-aviso-empresa') ?>>
    <div class="container-fluid">
        <div class="tela-filtros mb-3">
            <div class="filtro-largo">
                <label for="busca_parametro">Buscar parâmetro</label>
                <div class="campo-busca-icone">
                    <i class="fas fa-search" aria-hidden="true"></i>
                    <input type="search" id="busca_parametro" class="form-control" autocomplete="off" placeholder="Ex.: vendedor, crédito, CPF, endereço">
                </div>
            </div>
        </div>
        <p class="text-muted" id="parametros_status">Carregando…</p>
        <p class="text-muted d-none" id="busca_vazia">Nenhum parâmetro encontrado com essa busca.</p>

        <form id="form-parametros" novalidate onsubmit="return false" class="d-none">
            <!-- Clientes: todas as empresas -->
            <div class="card bloco-parametros">
                <div class="card-header">
                    <h2 class="card-title"><i class="fas fa-users mr-2 text-muted"></i>Clientes · para todas as empresas</h2>
                </div>
                <div class="card-body pb-1">
                    <p class="ajuda mt-0">Valem para o sistema inteiro. Alterar exige a permissão Parâmetros do sistema (076.01).</p>
                    <div id="lista_sistema"></div>
                </div>
            </div>

            <!-- Clientes: por empresa -->
            <div class="card bloco-parametros">
                <div class="card-header">
                    <h2 class="card-title"><i class="fas fa-building mr-2 text-muted"></i>Clientes · por empresa</h2>
                </div>
                <div class="card-body pb-1">
                    <div class="row align-items-end">
                        <div class="col-12 col-md-6">
                            <div class="form-group">
                                <label for="empresa">Empresa</label>
                                <select class="form-control" id="empresa"></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6">
                            <p class="ajuda" id="empresa_login"></p>
                        </div>
                    </div>
                    <p class="ajuda mt-0">Cada empresa (filial) tem os seus valores. No SAX desktop vale a empresa escolhida ao entrar; no SAX Web, a empresa do CNPJ usado no login (ou a primeira ativa). Alterar exige a permissão Empresas &gt; Alterar (315.03).</p>
                    <div id="lista_empresa"></div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>

            <div class="barra-acoes">
                <button type="button" class="btn btn-outline-secondary" id="btn_desfazer"><i class="fas fa-undo mr-1"></i> Desfazer</button>
                <button type="button" class="btn btn-primary" id="btn_salvar"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
