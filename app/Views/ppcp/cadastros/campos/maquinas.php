<?php /* Máquinas (maquinas + maquinas_ferramentas + maquinas_conjunto): campos do formulário de app/Views/ppcp/cadastros/form.php */ ?>
<div class="card">
    <div class="card-header"><h2 class="card-title">Identificação</h2></div>
    <div class="card-body pb-1">
        <div class="row">
            <div class="col-12 col-md-6">
                <div class="form-group">
                    <label for="descricao" class="obrigatorio">Descrição</label>
                    <input type="text" class="form-control" id="descricao" maxlength="50" autocomplete="off" placeholder="Ex.: Dobradeira manual 2 m" <?= $bloqueio ?>>
                    <div class="ajuda">Não pode repetir a descrição de outra máquina.</div>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <?= $busca('celula_trab', 'Célula de trabalho', true) ?>
            </div>
            <div class="col-6 col-md-3">
                <div class="form-group">
                    <label for="n_operacao" class="obrigatorio">Nº da operação</label>
                    <input type="number" class="form-control" id="n_operacao" min="1" max="99999" step="1" inputmode="numeric" <?= $bloqueio ?>>
                </div>
            </div>
            <div class="col-6 col-md-3">
                <div class="form-group">
                    <label for="n_operadores" class="obrigatorio">Nº de operadores</label>
                    <input type="number" class="form-control" id="n_operadores" min="1" max="999" step="1" inputmode="numeric" <?= $bloqueio ?>>
                </div>
            </div>
            <div class="col-12 col-md-6">
                <div class="form-group pt-md-4">
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input" id="exige_ferramenta" <?= $bloqueio ?>>
                        <label class="custom-control-label" for="exige_ferramenta">Exige ferramenta</label>
                    </div>
                    <div class="ajuda">Indica que a máquina só trabalha com uma das ferramentas da lista abaixo.</div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-header"><h2 class="card-title">Ferramentas</h2></div>
    <div class="card-body">
        <p class="ajuda mt-0">A ordem da lista é a prioridade de uso (a primeira é a preferida). Use as setas para mudar a ordem.</p>
        <?= $lista('ferramentas', 'Adicionar ferramenta') ?>
    </div>
</div>

<div class="card">
    <div class="card-header"><h2 class="card-title">Conjuntos</h2></div>
    <div class="card-body">
        <p class="ajuda mt-0">Conjuntos de ferramentas usados na máquina, também em ordem de prioridade.</p>
        <?= $lista('conjuntos', 'Adicionar conjunto') ?>
    </div>
</div>
