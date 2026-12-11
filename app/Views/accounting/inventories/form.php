<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Novo inventário</h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('096.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('088.01', 'data-aviso-balancos') ?>>
    <div class="container-fluid">
        <form id="form-inventario" novalidate onsubmit="return false">
            <div class="alert alert-warning d-none" id="alerta_bloqueios" role="alert"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Inventário</h2></div>
                <div class="card-body pb-1">
                    <div class="form-group">
                        <label for="origem">Gerar a partir de</label>
                        <select class="form-control" id="origem" name="origem" data-segmentos>
                            <option value="movimento" data-rotulo="Movimento fiscal">Movimento fiscal (inventário anterior + notas do período)</option>
                            <option value="balancos" data-rotulo="Balanços encerrados">Balanços encerrados (contagem do estoque)</option>
                        </select>
                        <div class="ajuda" id="ajuda_origem">O estoque de cada produto é calculado pelo inventário anterior da empresa e pelas notas fiscais do período.</div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" name="filial">
                                    <option value="">Selecione a empresa</option>
                                </select>
                                <div class="ajuda">Só aparecem as empresas liberadas para você (Colaboradores &gt; Liberação de filial). Cada empresa tem um inventário aberto por vez.</div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-4 col-lg-2">
                            <div class="form-group">
                                <label for="data_cadastro">Data de cadastro</label>
                                <input type="date" class="form-control" id="data_cadastro" name="data_cadastro" readonly>
                            </div>
                        </div>
                        <div class="col-6 col-sm-4 col-lg-2">
                            <div class="form-group">
                                <label for="data_inicial" id="rotulo_data_inicial">Data inicial</label>
                                <input type="date" class="form-control" id="data_inicial" name="data_inicial" min="1901-01-01" max="2099-12-31" readonly>
                            </div>
                        </div>
                        <div class="col-6 col-sm-4 col-lg-2">
                            <div class="form-group">
                                <label for="data_final" class="obrigatorio">Data final</label>
                                <input type="date" class="form-control" id="data_final" name="data_final" min="1901-01-01" max="2099-12-31">
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="ajuda mb-3" id="ajuda_periodo">Escolha a empresa e a data final: o estoque de cada produto é calculado nessa data, a partir do inventário anterior da empresa e dos movimentos do período.</div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card d-none" id="card_balancos">
                <div class="card-header"><h2 class="card-title">Balanços encerrados</h2></div>
                <div class="card-body pb-1">
                    <div class="ajuda mb-2">Marque os balanços da empresa (o mesmo produto não pode estar em dois balanços do mesmo setor). Entra a quantidade que valeu no encerramento de cada um (a recontagem, quando houve), somada por produto; produtos não contados ficam fora do inventário.</div>
                    <div id="lista_balancos" role="group" aria-label="Balanços encerrados da empresa"><p class="text-muted mb-3">Escolha a empresa para ver os balanços encerrados dela.</p></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Produtos e custo</h2></div>
                <div class="card-body pb-1">
                    <div class="form-group" id="grupo_tipos">
                        <label class="obrigatorio" id="rotulo_tipos">Tipos de produto</label>
                        <div class="row" id="tipos_produto" role="group" aria-labelledby="rotulo_tipos"></div>
                        <div class="ajuda">Entram no inventário os produtos dos tipos marcados com estoque diferente de zero na data final.
                            <a href="#" id="btn_tipos_padrao">Voltar aos tipos padrão</a> ·
                            <a href="#" id="btn_tipos_todos">Marcar todos</a> ·
                            <a href="#" id="btn_tipos_nenhum">Desmarcar todos</a></div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-7">
                            <div class="form-group">
                                <label class="obrigatorio" id="rotulo_custo">Custo base</label>
                                <div role="radiogroup" aria-labelledby="rotulo_custo">
                                    <div class="custom-control custom-radio d-none" id="opcao_custo_b">
                                        <input type="radio" class="custom-control-input" id="tipo_custo_b" name="tipo_custo" value="B">
                                        <label class="custom-control-label" for="tipo_custo_b">Custo do balanço (custo médio do produto quando o balanço foi aberto)</label>
                                    </div>
                                    <div class="custom-control custom-radio">
                                        <input type="radio" class="custom-control-input" id="tipo_custo_m" name="tipo_custo" value="M" checked>
                                        <label class="custom-control-label" for="tipo_custo_m">Custo médio na data final</label>
                                    </div>
                                    <div class="custom-control custom-radio">
                                        <input type="radio" class="custom-control-input" id="tipo_custo_u" name="tipo_custo" value="U">
                                        <label class="custom-control-label" for="tipo_custo_u">Último custo de compra na data final</label>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="multiplicador" class="obrigatorio">Multiplicador do custo</label>
                                <input type="text" class="form-control text-right" id="multiplicador" name="multiplicador" inputmode="decimal" autocomplete="off" value="1">
                                <div class="ajuda">1 mantém o custo calculado; 0,9 grava 90% dele, por exemplo.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card d-none" id="card_anterior">
                <div class="card-header"><h2 class="card-title">Inventário anterior da empresa</h2></div>
                <div class="card-body" id="info_anterior"></div>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('accounting/inventories') ?>" class="btn btn-outline-secondary">Cancelar</a>
                <button type="button" id="btn_gerar" class="btn btn-primary"><i class="fas fa-cogs mr-1"></i> Gerar inventário</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
